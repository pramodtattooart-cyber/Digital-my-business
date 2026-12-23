'use client';

import React, { useMemo, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  BarChart3,
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Loader2,
  Palette,
  QrCode,
  Save,
  Search,
  Share2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useFirebase } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { PRIMARY_DOMAIN } from '@/lib/site-config';
import {
  normalizeCustomDomain,
  normalizeShareAnalytics,
  resolveVendorCatalogueUrls,
  type VendorDomainStatus,
} from '@/lib/catalogue-sharing';
import {
  CATALOGUE_COLOR_TONES,
  CATALOGUE_SURFACE_MODES,
  CATALOGUE_TEMPLATES,
  normalizeCatalogueTheme,
  resolveCatalogueThemeStyles,
  sanitizeHexColor,
  type CatalogueColorToneId,
  type CatalogueSurfaceMode,
  type CatalogueTemplateId,
  type CatalogueThemeConfig,
} from '@/lib/catalogue-themes';

interface CatalogueDomainManagerProps {
  vendors: any[];
}

export function CatalogueDomainManager({ vendors }: CatalogueDomainManagerProps) {
  const { firestore } = useFirebase();
  const { toast } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | VendorDomainStatus>('ALL');
  const [editingVendorId, setEditingVendorId] = useState<string | null>(null);
  const [domainDraft, setDomainDraft] = useState('');
  const [subdomainDraft, setSubdomainDraft] = useState('');
  const [statusDraft, setStatusDraft] = useState<VendorDomainStatus>('VERIFIED');
  const [themeDraft, setThemeDraft] = useState<CatalogueThemeConfig>(() => normalizeCatalogueTheme());
  const [savingId, setSavingId] = useState<string | null>(null);

  const enrichedVendors = useMemo(() => {
    return (Array.isArray(vendors) ? vendors : []).map((v) => {
      const biz = v.businessDetails || {};
      const resolved = resolveVendorCatalogueUrls(biz, v.id);
      const analytics = normalizeShareAnalytics(biz.catalogueShareAnalytics);
      const themeStyles = resolveCatalogueThemeStyles(biz.catalogueTheme);
      return {
        raw: v,
        id: String(v.id || ''),
        name: String(biz.name || v.displayName || 'Unnamed Vendor'),
        email: String(v.email || biz.email || ''),
        logo: String(biz.logo || ''),
        category: String(biz.category || ''),
        resolved,
        analytics,
        themeStyles,
      };
    });
  }, [vendors]);

  const filteredVendors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedVendors.filter((item) => {
      if (statusFilter !== 'ALL' && item.resolved.domainStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        item.resolved.displayHost.toLowerCase().includes(q) ||
        item.resolved.customDomain.toLowerCase().includes(q)
      );
    });
  }, [enrichedVendors, searchQuery, statusFilter]);

  const summary = useMemo(() => {
    let verifiedCustom = 0;
    let pendingDns = 0;
    let totalShares = 0;
    let totalQrDownloads = 0;

    enrichedVendors.forEach((v) => {
      if (v.resolved.domainStatus === 'VERIFIED' && v.resolved.customDomain) verifiedCustom += 1;
      if (v.resolved.domainStatus === 'PENDING_DNS') pendingDns += 1;
      totalShares += v.analytics.totalShares;
      totalQrDownloads += v.analytics.qrDownloads;
    });

    return {
      totalVendors: enrichedVendors.length,
      verifiedCustom,
      pendingDns,
      totalShares,
      totalQrDownloads,
    };
  }, [enrichedVendors]);

  const startEdit = (item: (typeof enrichedVendors)[number]) => {
    setEditingVendorId(item.id);
    setDomainDraft(item.resolved.customDomain || '');
    setSubdomainDraft(item.resolved.subdomainSlug || '');
    setStatusDraft(item.resolved.domainStatus);
    setThemeDraft(normalizeCatalogueTheme(item.themeStyles.config));
  };

  const handleSaveVendorDomain = async (item: (typeof enrichedVendors)[number]) => {
    if (!firestore) {
      toast({ variant: 'destructive', title: 'Firestore Unavailable' });
      return;
    }

    const rawCustom = domainDraft.trim();
    const cleanedCustom = rawCustom ? normalizeCustomDomain(rawCustom) : '';
    if (rawCustom && !cleanedCustom) {
      toast({
        variant: 'destructive',
        title: 'Invalid Custom Domain',
        description: 'Enter a valid hostname like www.kingtattoo.com.',
      });
      return;
    }

    const cleanedSub =
      subdomainDraft
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 36) || item.resolved.subdomainSlug;

    const nextStatus: VendorDomainStatus =
      !cleanedCustom && statusDraft !== 'SUSPENDED' ? 'SUBDOMAIN_ACTIVE' : statusDraft;

    const nextHost =
      cleanedCustom && nextStatus !== 'SUSPENDED'
        ? cleanedCustom
        : `${cleanedSub}.${PRIMARY_DOMAIN}`;

    const cleanTheme = normalizeCatalogueTheme({
      ...themeDraft,
      customAccentHex: sanitizeHexColor(themeDraft.customAccentHex),
    });
    const nextTemplateMeta =
      CATALOGUE_TEMPLATES.find((t) => t.id === cleanTheme.template) || CATALOGUE_TEMPLATES[0];

    setSavingId(item.id);
    try {
      await setDoc(
        doc(firestore, 'users', item.id),
        {
          businessDetails: {
            customDomain: cleanedCustom,
            verifiedSubdomain: cleanedSub,
            domainStatus: nextStatus,
            catalogueTheme: cleanTheme,
          },
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      await setDoc(
        doc(firestore, 'public_vendor_seo', item.id),
        {
          vendorId: item.id,
          businessName: item.name.slice(0, 180),
          customDomain: cleanedCustom,
          verifiedSubdomain: cleanedSub,
          verifiedSubdomainHost: `${cleanedSub}.${PRIMARY_DOMAIN}`,
          catalogueUrl: `https://${nextHost}/catalogue`,
          domainStatus: nextStatus,
          catalogueTheme: cleanTheme,
          isPublished: nextStatus !== 'SUSPENDED',
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );

      toast({
        title: 'Vendor Domain & Design Updated',
        description: `${item.name} -> ${nextTemplateMeta.name} (${cleanTheme.surfaceMode}) • ${nextStatus}`,
      });
      setEditingVendorId(null);
    } catch (err) {
      console.error('Admin domain update error:', err);
      toast({
        variant: 'destructive',
        title: 'Update Failed',
        description: 'Ensure you are signed in with Admin Firestore permissions.',
      });
    } finally {
      setSavingId(null);
    }
  };

  const quickToggleVerify = async (item: (typeof enrichedVendors)[number], nextStatus: VendorDomainStatus) => {
    if (!firestore) return;
    setSavingId(item.id);
    try {
      await setDoc(
        doc(firestore, 'users', item.id),
        {
          businessDetails: {
            domainStatus: nextStatus,
          },
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await setDoc(
        doc(firestore, 'public_vendor_seo', item.id),
        {
          vendorId: item.id,
          businessName: item.name.slice(0, 180),
          domainStatus: nextStatus,
          isPublished: nextStatus !== 'SUSPENDED',
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      toast({
        title: 'Domain Status Updated',
        description: `${item.name} marked as ${nextStatus}.`,
      });
    } catch {
      toast({ variant: 'destructive', title: 'Status Update Failed' });
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6 pb-20 text-left">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50 flex items-center gap-2.5">
            <QrCode className="w-6 h-6 text-amber-400" />
            Live Catalogues &amp; Custom Domains
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Manage vendor custom domains, assign unique storefront designs &amp; color tones per vendor, verify DNS status, and monitor catalogue sharing analytics.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-xl bg-[#111827] border border-slate-800 p-4">
          <p className="text-xs text-slate-400 flex items-center justify-between">
            <span>Total Catalogues</span>
            <Globe className="w-4 h-4 text-slate-500" />
          </p>
          <p className="text-2xl font-semibold font-mono text-slate-50 mt-2">{summary.totalVendors}</p>
          <p className="text-[11px] text-slate-500 mt-1">All vendor storefronts</p>
        </div>
        <div className="rounded-xl bg-[#111827] border border-slate-800 p-4">
          <p className="text-xs text-slate-400 flex items-center justify-between">
            <span>Verified Domains</span>
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </p>
          <p className="text-2xl font-semibold font-mono text-emerald-400 mt-2">{summary.verifiedCustom}</p>
          <p className="text-[11px] text-slate-500 mt-1">Custom domains live</p>
        </div>
        <div className="rounded-xl bg-[#111827] border border-slate-800 p-4">
          <p className="text-xs text-slate-400 flex items-center justify-between">
            <span>Pending DNS</span>
            <Clock className="w-4 h-4 text-amber-400" />
          </p>
          <p className="text-2xl font-semibold font-mono text-amber-400 mt-2">{summary.pendingDns}</p>
          <p className="text-[11px] text-slate-500 mt-1">Awaiting verification</p>
        </div>
        <div className="rounded-xl bg-[#111827] border border-slate-800 p-4">
          <p className="text-xs text-slate-400 flex items-center justify-between">
            <span>Total Shares</span>
            <Share2 className="w-4 h-4 text-blue-400" />
          </p>
          <p className="text-2xl font-semibold font-mono text-blue-400 mt-2">{summary.totalShares}</p>
          <p className="text-[11px] text-slate-500 mt-1">WhatsApp &amp; Social</p>
        </div>
        <div className="rounded-xl bg-[#111827] border border-slate-800 p-4">
          <p className="text-xs text-slate-400 flex items-center justify-between">
            <span>QR Downloads</span>
            <BarChart3 className="w-4 h-4 text-amber-300" />
          </p>
          <p className="text-2xl font-semibold font-mono text-amber-300 mt-2">{summary.totalQrDownloads}</p>
          <p className="text-[11px] text-slate-500 mt-1">PNG &amp; PDF standees</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search vendor name, email, or domain..."
            className="h-10 pl-9 bg-[#111827] border-slate-800 text-slate-100 text-xs rounded-lg"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['ALL', 'VERIFIED', 'PENDING_DNS', 'SUBDOMAIN_ACTIVE', 'SUSPENDED'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-[11px] font-medium border transition-colors',
                statusFilter === st
                  ? 'bg-blue-600 border-blue-500 text-white'
                  : 'bg-[#111827] border-slate-800 text-slate-400 hover:text-slate-100'
              )}
            >
              {st.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* Vendor Catalogues & Domains Table */}
      <div className="rounded-xl bg-[#111827] border border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-xs font-medium text-slate-400 bg-[#0B1120]/60">
                <th className="px-4 py-3">Vendor</th>
                <th className="px-4 py-3">Custom Domain / Active URL</th>
                <th className="px-4 py-3">Design &amp; Theme</th>
                <th className="px-4 py-3">Domain Status</th>
                <th className="px-4 py-3">Shares / QR</th>
                <th className="px-4 py-3 text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-xs">
              {filteredVendors.map((item) => {
                const isEditing = editingVendorId === item.id;
                const isBusy = savingId === item.id;

                return (
                  <tr key={item.id} className="hover:bg-slate-800/30 transition-colors align-top">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-lg bg-white border border-slate-700 overflow-hidden shrink-0 flex items-center justify-center">
                          {item.logo ? (
                            <img src={item.logo} alt={item.name} className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-[11px] font-bold text-slate-900">
                              {item.name.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-100 truncate max-w-[180px]">{item.name}</p>
                          <p className="text-[11px] text-slate-500 truncate max-w-[180px]">{item.email || item.id}</p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      {isEditing ? (
                        <div className="space-y-2 max-w-xs">
                          <Input
                            value={domainDraft}
                            onChange={(e) => setDomainDraft(e.target.value)}
                            placeholder="www.kingtattoo.com"
                            className="h-8 bg-slate-950 border-slate-700 text-xs font-mono text-white"
                          />
                          <div className="flex items-center gap-1">
                            <Input
                              value={subdomainDraft}
                              onChange={(e) => setSubdomainDraft(e.target.value)}
                              placeholder="subdomain"
                              className="h-8 bg-slate-950 border-slate-700 text-xs font-mono text-white"
                            />
                            <span className="text-[11px] font-mono text-slate-400 shrink-0">.{PRIMARY_DOMAIN}</span>
                          </div>
                          <select
                            value={statusDraft}
                            onChange={(e) => setStatusDraft(e.target.value as VendorDomainStatus)}
                            className="w-full h-8 px-2 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100"
                          >
                            <option value="VERIFIED">VERIFIED</option>
                            <option value="PENDING_DNS">PENDING_DNS</option>
                            <option value="SUBDOMAIN_ACTIVE">SUBDOMAIN_ACTIVE</option>
                            <option value="SUSPENDED">SUSPENDED</option>
                          </select>
                        </div>
                      ) : (
                        <div className="space-y-1">
                          <p className="font-mono font-semibold text-amber-300 break-all">
                            {item.resolved.catalogueUrl}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {item.resolved.mode === 'custom_domain'
                              ? `Custom Domain • Fallback: ${item.resolved.verifiedSubdomainHost}`
                              : 'Using Verified Vendor Subdomain'}
                          </p>
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3.5">
                      {isEditing ? (
                        <div className="space-y-2 min-w-[210px] max-w-[240px]">
                          <select
                            aria-label="Catalogue Design Template"
                            value={themeDraft.template}
                            onChange={(e) => {
                              const nextTemplate = e.target.value as CatalogueTemplateId;
                              const meta = CATALOGUE_TEMPLATES.find((t) => t.id === nextTemplate);
                              setThemeDraft((prev) => ({
                                ...prev,
                                template: nextTemplate,
                                cardStyle: meta ? meta.defaultCardStyle : prev.cardStyle,
                              }));
                            }}
                            className="w-full h-8 px-2 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100"
                          >
                            {CATALOGUE_TEMPLATES.map((tpl) => (
                              <option key={tpl.id} value={tpl.id}>
                                {tpl.name} ({tpl.hindiName})
                              </option>
                            ))}
                          </select>

                          <div className="grid grid-cols-2 gap-1.5">
                            <select
                              aria-label="Color Tone"
                              value={themeDraft.colorTone}
                              onChange={(e) =>
                                setThemeDraft((prev) => ({
                                  ...prev,
                                  colorTone: e.target.value as CatalogueColorToneId,
                                  customAccentHex: '',
                                }))
                              }
                              className="h-8 px-2 rounded-md bg-slate-950 border border-slate-700 text-[11px] text-slate-100"
                            >
                              {CATALOGUE_COLOR_TONES.map((tone) => (
                                <option key={tone.id} value={tone.id}>
                                  {tone.name}
                                </option>
                              ))}
                            </select>

                            <select
                              aria-label="Surface Theme Mode"
                              value={themeDraft.surfaceMode}
                              onChange={(e) =>
                                setThemeDraft((prev) => ({
                                  ...prev,
                                  surfaceMode: e.target.value as CatalogueSurfaceMode,
                                }))
                              }
                              className="h-8 px-2 rounded-md bg-slate-950 border border-slate-700 text-[11px] text-slate-100"
                            >
                              {CATALOGUE_SURFACE_MODES.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <input
                              type="color"
                              aria-label="Custom Accent Color"
                              value={sanitizeHexColor(themeDraft.customAccentHex) || resolveCatalogueThemeStyles(themeDraft).accent}
                              onChange={(e) =>
                                setThemeDraft((prev) => ({
                                  ...prev,
                                  customAccentHex: e.target.value.toUpperCase(),
                                }))
                              }
                              className="h-8 w-9 rounded bg-slate-950 border border-slate-700 cursor-pointer shrink-0 p-0.5"
                            />
                            <Input
                              value={themeDraft.customAccentHex || ''}
                              onChange={(e) =>
                                setThemeDraft((prev) => ({
                                  ...prev,
                                  customAccentHex: e.target.value,
                                }))
                              }
                              placeholder="Custom #HEX (optional)"
                              className="h-8 bg-slate-950 border-slate-700 text-[11px] font-mono text-white"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-1">
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-900 border border-slate-700 text-slate-100 font-semibold">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/40"
                              style={{ backgroundColor: item.themeStyles.accent }}
                            />
                            <span className="truncate max-w-[140px]">{item.themeStyles.templateMeta.name}</span>
                          </div>
                          <p className="text-[11px] text-slate-400 capitalize flex items-center gap-1.5">
                            <Palette className="w-3 h-3 text-slate-500" />
                            <span>
                              {item.themeStyles.config.customAccentHex
                                ? item.themeStyles.config.customAccentHex
                                : item.themeStyles.toneMeta.name}
                              {' · '}
                              {item.themeStyles.effectiveSurface}
                            </span>
                          </p>
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3.5">
                      {item.resolved.domainStatus === 'VERIFIED' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                        </span>
                      ) : item.resolved.domainStatus === 'PENDING_DNS' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-500/15 text-amber-400 border border-amber-500/30 font-semibold">
                          <Clock className="w-3.5 h-3.5" /> Pending DNS
                        </span>
                      ) : item.resolved.domainStatus === 'SUSPENDED' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-500/15 text-rose-400 border border-rose-500/30 font-semibold">
                          <ShieldAlert className="w-3.5 h-3.5" /> Suspended
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-sky-500/15 text-sky-400 border border-sky-500/30 font-semibold">
                          <Globe className="w-3.5 h-3.5" /> Subdomain Live
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3.5 font-mono">
                      <p className="text-slate-100 font-semibold">{item.analytics.totalShares} shares</p>
                      <p className="text-[11px] text-slate-400">{item.analytics.qrDownloads} QR downloads</p>
                    </td>

                    <td className="px-4 py-3.5 text-right">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        {isEditing ? (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => void handleSaveVendorDomain(item)}
                              className="h-8 px-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs"
                            >
                              {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5 mr-1" />}
                              Save
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => setEditingVendorId(null)}
                              className="h-8 px-2.5 border-slate-700 bg-slate-900 text-slate-300 text-xs"
                            >
                              Cancel
                            </Button>
                          </>
                        ) : (
                          <>
                            {item.resolved.domainStatus === 'PENDING_DNS' && (
                              <Button
                                type="button"
                                size="sm"
                                disabled={isBusy}
                                onClick={() => void quickToggleVerify(item, 'VERIFIED')}
                                className="h-8 px-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-[11px]"
                              >
                                Verify Domain
                              </Button>
                            )}
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => startEdit(item)}
                              className="h-8 px-2.5 border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-[11px]"
                            >
                              Edit Domain &amp; Style
                            </Button>
                            <a
                              href={item.resolved.previewPath}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-blue-300 text-[11px] font-medium"
                              title="Open Live Catalogue"
                            >
                              <ExternalLink className="w-3.5 h-3.5" /> Live
                            </a>
                            <a
                              href={item.resolved.ogImagePath}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-[11px] font-medium"
                              title="Inspect Dynamic OG Thumbnail PNG"
                            >
                              <ImageIcon className="w-3.5 h-3.5" /> OG
                            </a>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filteredVendors.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-xs text-slate-500">
                    No matching vendor catalogues found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
