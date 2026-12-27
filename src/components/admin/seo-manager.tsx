'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useFirebase } from '@/firebase';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import {
  Globe,
  Save,
  Loader2,
  ShieldCheck,
  FileText,
  Monitor,
  ExternalLink,
  Plus,
  Trash2,
  Edit,
  Zap,
  Activity,
  SearchCode,
  ImageIcon,
  Layers,
  Settings,
  CheckCircle2,
  ShieldAlert,
  MapPin,
  BarChart3,
  Code2,
  RefreshCw,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import Image from 'next/image';
import { logAdminAction } from '@/lib/admin-audit';
import { cn } from '@/lib/utils';

interface SeoPageEntry {
  id: string;
  name: string;
  url: string;
  title: string;
  desc: string;
  status: 'Indexed' | 'Noindex';
  score: number;
  lastSyncedAt?: string;
}

interface SeoConfigState {
  siteName: string;
  tagline: string;
  siteUrl: string;
  status: 'Live' | 'Maintenance' | 'Draft';
  metaTitle: string;
  metaDesc: string;
  keywords: string;
  favicon: string;
  mainLogo: string;
  ogImage: string;
  seoScore: number;
  technicalScore: number;
  performanceScore: number;
  warningCount: number;
  lastAuditAt: string | null;
  lastAuditSummary: string;
  robots: {
    index: boolean;
    follow: boolean;
    noindex: boolean;
    nofollow: boolean;
  };
  robotsText: string;
  sitemap: {
    includeServices: boolean;
    includeProducts: boolean;
    includeCatalog: boolean;
    lastVerifiedAt: string | null;
    lastUrlCount: number | null;
  };
  googleSearchConsole: {
    verified: boolean;
    id: string;
    lastCheckedAt: string | null;
  };
  analytics: {
    gaId: string;
    gtmId: string;
    pixelId: string;
  };
  customCode: {
    head: string;
    bodyStart: string;
    bodyEnd: string;
  };
  pages: SeoPageEntry[];
}

function scorePageEntry(p: { title?: string; desc?: string; status?: string }): number {
  let score = 40;
  const titleLen = String(p.title || '').trim().length;
  const descLen = String(p.desc || '').trim().length;
  if (titleLen >= 10 && titleLen <= 65) score += 30;
  else if (titleLen > 0) score += 15;
  if (descLen >= 30 && descLen <= 165) score += 25;
  else if (descLen > 0) score += 12;
  if (p.status !== 'Noindex') score += 5;
  return Math.min(100, score);
}

const DEFAULT_SEO_CONFIG: SeoConfigState = {
  siteName: 'Digital My Business',
  tagline: 'All-in-One Business Operating System',
  siteUrl: '',
  status: 'Live',
  metaTitle: 'Digital My Business — Smart Billing, Catalogue & Bookings',
  metaDesc: 'Manage billing, digital catalogues, bookings, and customer engagement from one live dashboard.',
  keywords: 'billing, digital catalogue, booking, business dashboard',
  favicon: '',
  mainLogo: '',
  ogImage: '',
  seoScore: 0,
  technicalScore: 0,
  performanceScore: 0,
  warningCount: 0,
  lastAuditAt: null,
  lastAuditSummary: 'Click "Run Live Audit" to check your live site.',
  robots: { index: true, follow: true, noindex: false, nofollow: false },
  robotsText: 'User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nDisallow: /workspace',
  sitemap: {
    includeServices: true,
    includeProducts: true,
    includeCatalog: true,
    lastVerifiedAt: null,
    lastUrlCount: null,
  },
  googleSearchConsole: {
    verified: false,
    id: '',
    lastCheckedAt: null,
  },
  analytics: { gaId: '', gtmId: '', pixelId: '' },
  customCode: { head: '', bodyStart: '', bodyEnd: '' },
  pages: [
    {
      id: 'home',
      name: 'Homepage',
      url: '/',
      title: 'Digital My Business — Smart Billing, Catalogue & Bookings',
      desc: 'Manage billing, digital catalogues, bookings, and customer engagement from one live dashboard.',
      status: 'Indexed',
      score: 100,
    },
    {
      id: 'catalogue',
      name: 'Public Catalogue Directory',
      url: '/catalogue',
      title: 'Digital Catalogue Directory — Verified Local Businesses',
      desc: 'Browse verified vendor storefronts, products, services, and instant booking links.',
      status: 'Indexed',
      score: 100,
    },
    {
      id: 'subscription',
      name: 'Subscription Plans',
      url: '/subscription',
      title: 'Business Plans & Pricing — Digital My Business',
      desc: 'Choose the right plan for your business storefront, billing, and automation tools.',
      status: 'Indexed',
      score: 100,
    },
  ],
};

export function SeoManager() {
  const { firestore, user } = useFirebase();
  const { toast } = useToast();

  const [siteOrigin, setSiteOrigin] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isAuditing, setIsAuditing] = useState(false);
  const [isCheckingSitemap, setIsCheckingSitemap] = useState(false);
  const [isValidatingGsc, setIsValidatingGsc] = useState(false);
  const [isPageEditorOpen, setIsPageEditorOpen] = useState(false);
  const [isNewPage, setIsNewPage] = useState(false);
  const [selectedPage, setSelectedPage] = useState<SeoPageEntry | null>(null);
  const [config, setConfig] = useState<SeoConfigState>(DEFAULT_SEO_CONFIG);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location?.origin) {
      setSiteOrigin(window.location.origin);
    }
  }, []);

  useEffect(() => {
    if (!firestore) return;
    const unsub = onSnapshot(
      doc(firestore, 'system_config', 'seo'),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data() as Partial<SeoConfigState>;
          setConfig((prev) => ({
            ...prev,
            ...d,
            robots: { ...prev.robots, ...(d.robots || {}) },
            sitemap: { ...prev.sitemap, ...(d.sitemap || {}) },
            googleSearchConsole: {
              ...prev.googleSearchConsole,
              ...(d.googleSearchConsole || {}),
            },
            analytics: { ...prev.analytics, ...(d.analytics || {}) },
            customCode: { ...prev.customCode, ...(d.customCode || {}) },
            pages: Array.isArray(d.pages) ? d.pages : prev.pages,
          }));
        }
      },
      (err) => {
        console.error('SEO config snapshot error:', err);
      }
    );
    return () => unsub();
  }, [firestore]);

  const effectiveSiteUrl = config.siteUrl?.trim() || siteOrigin || 'https://proshahouse.com';

  const persistConfig = useCallback(
    async (nextConfig: SeoConfigState, actionLabel: string, toastTitle: string) => {
      if (!firestore) return false;
      setIsSaving(true);
      try {
        await setDoc(
          doc(firestore, 'system_config', 'seo'),
          {
            ...nextConfig,
            siteUrl: nextConfig.siteUrl || siteOrigin,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        await logAdminAction(firestore, {
          adminName: user?.displayName,
          adminEmail: user?.email,
          action: actionLabel,
          target: nextConfig.siteUrl || siteOrigin || 'SEO Config',
          status: 'SUCCESS',
        });
        toast({ title: toastTitle });
        return true;
      } catch (e: any) {
        toast({
          variant: 'destructive',
          title: 'Save Failed',
          description: e?.message || 'Permission denied.',
        });
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [firestore, siteOrigin, toast, user?.displayName, user?.email]
  );

  const handleSave = () => persistConfig(config, 'SEO_CONFIG_UPDATED', 'SEO Settings Saved Live');

  const runLiveAudit = async () => {
    setIsAuditing(true);
    try {
      const checks: string[] = [];
      let techScore = 0;
      let perfScore = 0;
      let warnings = 0;

      // 1. Live homepage probe & HTML meta check
      const homeStart = performance.now();
      const homeRes = await fetch('/', { cache: 'no-store' });
      const homeMs = Math.round(performance.now() - homeStart);
      if (homeRes.ok) {
        const html = await homeRes.text();
        techScore += 25;
        if (/<title>[^<]+<\/title>/i.test(html)) techScore += 15;
        else {
          warnings++;
          checks.push('Homepage missing <title>');
        }
        if (/name=["']description["']/i.test(html)) techScore += 15;
        else {
          warnings++;
          checks.push('Homepage missing meta description');
        }
        if (/property=["']og:title["']/i.test(html)) techScore += 10;
        else warnings++;
      } else {
        warnings++;
        checks.push(`Homepage returned HTTP ${homeRes.status}`);
      }

      if (homeMs < 500) perfScore = 98;
      else if (homeMs < 1200) perfScore = 86;
      else if (homeMs < 2500) perfScore = 72;
      else {
        perfScore = 55;
        warnings++;
        checks.push(`Slow homepage response (${homeMs}ms)`);
      }

      // 2. Live /robots.txt probe
      const robotsRes = await fetch('/robots.txt', { cache: 'no-store' });
      if (robotsRes.ok) {
        techScore += 15;
      } else {
        warnings++;
        checks.push('/robots.txt unreachable');
      }

      // 3. Live /sitemap.xml probe
      const sitemapRes = await fetch('/sitemap.xml', { cache: 'no-store' });
      let sitemapUrls = 0;
      if (sitemapRes.ok) {
        const xml = await sitemapRes.text();
        sitemapUrls = (xml.match(/<loc>/g) || []).length;
        techScore += 20;
      } else {
        warnings++;
        checks.push('/sitemap.xml unreachable');
      }

      const avgPageScore =
        config.pages.length > 0
          ? Math.round(
              config.pages.reduce((sum, p) => sum + scorePageEntry(p), 0) / config.pages.length
            )
          : 0;

      const universalScore = Math.round(techScore * 0.45 + avgPageScore * 0.35 + perfScore * 0.2);
      const nowIso = new Date().toISOString();

      const updated: SeoConfigState = {
        ...config,
        seoScore: Math.min(100, universalScore),
        technicalScore: Math.min(100, techScore),
        performanceScore: Math.min(100, perfScore),
        warningCount: warnings,
        lastAuditAt: nowIso,
        lastAuditSummary:
          checks.length > 0
            ? `Issues: ${checks.join(' · ')} (Home ${homeMs}ms, ${sitemapUrls} sitemap URLs)`
            : `All live checks passed (Home ${homeMs}ms, /robots.txt OK, /sitemap.xml has ${sitemapUrls} URLs).`,
        sitemap: {
          ...config.sitemap,
          lastVerifiedAt: sitemapRes.ok ? nowIso : config.sitemap.lastVerifiedAt,
          lastUrlCount: sitemapRes.ok ? sitemapUrls : config.sitemap.lastUrlCount,
        },
        pages: config.pages.map((p) => ({ ...p, score: scorePageEntry(p), lastSyncedAt: nowIso })),
      };

      setConfig(updated);
      await persistConfig(updated, 'SEO_LIVE_AUDIT_RUN', `Live Audit Complete (${updated.seoScore}%)`);
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Live Audit Failed',
        description: err?.message || 'Network error while probing live routes.',
      });
    } finally {
      setIsAuditing(false);
    }
  };

  const handleVerifySitemap = async () => {
    setIsCheckingSitemap(true);
    try {
      const saved = await persistConfig(config, 'SEO_SITEMAP_SAVED', 'Sitemap settings saved');
      if (!saved) return;
      const res = await fetch('/sitemap.xml', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const xml = await res.text();
      const count = (xml.match(/<loc>/g) || []).length;
      const updated: SeoConfigState = {
        ...config,
        sitemap: {
          ...config.sitemap,
          lastVerifiedAt: new Date().toISOString(),
          lastUrlCount: count,
        },
      };
      setConfig(updated);
      await setDoc(
        doc(firestore!, 'system_config', 'seo'),
        { sitemap: updated.sitemap, updatedAt: serverTimestamp() },
        { merge: true }
      );
      toast({
        title: 'Sitemap Verified Live',
        description: `/sitemap.xml is live with ${count} indexable URLs.`,
      });
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Sitemap Check Failed',
        description: err?.message || 'Could not reach /sitemap.xml.',
      });
    } finally {
      setIsCheckingSitemap(false);
    }
  };

  const handleValidateGsc = async () => {
    setIsValidatingGsc(true);
    try {
      const res = await fetch('/', { cache: 'no-store' });
      const html = res.ok ? await res.text() : '';
      const id = config.googleSearchConsole.id.trim();
      const matched = Boolean(id) && html.includes(id);
      const updated: SeoConfigState = {
        ...config,
        googleSearchConsole: {
          ...config.googleSearchConsole,
          verified: matched,
          lastCheckedAt: new Date().toISOString(),
        },
      };
      setConfig(updated);
      await persistConfig(
        updated,
        'SEO_GSC_CHECKED',
        matched ? 'Verification Tag Found Live' : 'Tag Not Detected Yet'
      );
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Validation Failed', description: err?.message });
    } finally {
      setIsValidatingGsc(false);
    }
  };

  const openAddPage = () => {
    setIsNewPage(true);
    setSelectedPage({
      id: `page_${Date.now()}`,
      name: '',
      url: '/',
      title: '',
      desc: '',
      status: 'Indexed',
      score: 40,
    });
    setIsPageEditorOpen(true);
  };

  const openEditPage = (page: SeoPageEntry) => {
    setIsNewPage(false);
    setSelectedPage({ ...page });
    setIsPageEditorOpen(true);
  };

  const handleSavePage = async () => {
    if (!selectedPage || !selectedPage.name.trim() || !selectedPage.url.trim()) {
      toast({ variant: 'destructive', title: 'Page name and URL path are required' });
      return;
    }
    const normalizedPath = selectedPage.url.trim().startsWith('/')
      ? selectedPage.url.trim()
      : `/${selectedPage.url.trim()}`;
    const entry: SeoPageEntry = {
      ...selectedPage,
      name: selectedPage.name.trim(),
      url: normalizedPath,
      score: scorePageEntry(selectedPage),
      lastSyncedAt: new Date().toISOString(),
    };
    const nextPages = isNewPage
      ? [...config.pages, entry]
      : config.pages.map((p) => (p.id === entry.id ? entry : p));
    const updated = { ...config, pages: nextPages };
    setConfig(updated);
    setIsPageEditorOpen(false);
    await persistConfig(updated, 'SEO_PAGE_UPDATED', isNewPage ? 'Page Added Live' : 'Page Meta Updated');
  };

  const handleDeletePage = async (id: string) => {
    const updated = { ...config, pages: config.pages.filter((p) => p.id !== id) };
    setConfig(updated);
    await persistConfig(updated, 'SEO_PAGE_DELETED', 'Page Removed');
  };

  const indexablePct = useMemo(() => {
    if (config.pages.length === 0) return 0;
    const indexed = config.pages.filter((p) => p.status !== 'Noindex').length;
    return Math.round((indexed / config.pages.length) * 100);
  }, [config.pages]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-20 text-left">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-5">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-gradient-to-br from-blue-600 to-sky-600 rounded-2xl shadow-lg">
            <SearchCode className="w-7 h-7 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-black uppercase tracking-tight text-foreground leading-none">
              SEO &amp; Meta Control
            </h2>
            <p className="text-xs font-semibold text-muted-foreground mt-1">
              {config.lastAuditSummary}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            onClick={runLiveAudit}
            disabled={isAuditing}
            variant="outline"
            className="h-10 px-4 rounded-xl text-xs font-bold"
          >
            {isAuditing ? <Loader2 className="animate-spin mr-1.5 w-4 h-4" /> : <ShieldCheck className="mr-1.5 w-4 h-4 text-sky-600" />}
            Run Live Audit
          </Button>
          <Button
            onClick={handleSave}
            disabled={isSaving}
            className="h-10 px-5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl"
          >
            {isSaving ? <Loader2 className="animate-spin mr-1.5 w-4 h-4" /> : <Save className="mr-1.5 w-4 h-4" />}
            Publish Live Sync
          </Button>
        </div>
      </div>

      {/* Live Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <SeoKpi label="SEO Score" value={`${config.seoScore}%`} icon={Activity} color="text-emerald-500" progress={config.seoScore} />
        <SeoKpi label="Technical" value={`${config.technicalScore}%`} icon={Settings} color="text-blue-500" progress={config.technicalScore} />
        <SeoKpi label="Speed Score" value={`${config.performanceScore}%`} icon={Zap} color="text-amber-500" progress={config.performanceScore} />
        <SeoKpi label="Indexable Pages" value={`${indexablePct}%`} icon={Layers} color="text-violet-500" progress={indexablePct} />
        <Card className="bg-card border-2 border-border rounded-2xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="font-bold">Warnings</span>
            <ShieldAlert className={cn('w-4 h-4', config.warningCount > 0 ? 'text-rose-500' : 'text-emerald-500')} />
          </div>
          <p className={cn('text-2xl font-black font-mono mt-1', config.warningCount > 0 ? 'text-rose-500' : 'text-emerald-500')}>
            {config.warningCount}
          </p>
          <p className="text-[10px] text-muted-foreground truncate">
            {config.lastAuditAt ? new Date(config.lastAuditAt).toLocaleTimeString() : 'Not audited yet'}
          </p>
        </Card>
      </div>

      <Tabs defaultValue="general" className="w-full space-y-5">
        <TabsList className="flex flex-wrap h-auto gap-1.5 bg-muted p-1.5 rounded-xl">
          <TabsTrigger value="general" className="text-xs font-bold gap-1.5"><Globe className="w-3.5 h-3.5" /> General</TabsTrigger>
          <TabsTrigger value="pages" className="text-xs font-bold gap-1.5"><Layers className="w-3.5 h-3.5" /> Pages ({config.pages.length})</TabsTrigger>
          <TabsTrigger value="technical" className="text-xs font-bold gap-1.5"><Settings className="w-3.5 h-3.5" /> Robots &amp; Sitemap</TabsTrigger>
          <TabsTrigger value="analytics" className="text-xs font-bold gap-1.5"><BarChart3 className="w-3.5 h-3.5" /> Analytics &amp; GSC</TabsTrigger>
          <TabsTrigger value="custom-code" className="text-xs font-bold gap-1.5"><Code2 className="w-3.5 h-3.5" /> Custom Snippets</TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="space-y-5 mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Card className="lg:col-span-8 p-5 rounded-2xl border-2 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">Website Name</Label>
                  <Input value={config.siteName} onChange={(e) => setConfig({ ...config, siteName: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">Canonical Site URL</Label>
                  <Input
                    value={config.siteUrl}
                    onChange={(e) => setConfig({ ...config, siteUrl: e.target.value })}
                    placeholder={siteOrigin || 'https://yourdomain.com'}
                    className="font-mono text-xs"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Global Meta Title</Label>
                <Input value={config.metaTitle} onChange={(e) => setConfig({ ...config, metaTitle: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Global Meta Description</Label>
                <Textarea value={config.metaDesc} onChange={(e) => setConfig({ ...config, metaDesc: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Keywords (comma separated)</Label>
                <Input value={config.keywords} onChange={(e) => setConfig({ ...config, keywords: e.target.value })} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t">
                <AssetInput label="Favicon URL" value={config.favicon} onChange={(v) => setConfig({ ...config, favicon: v })} />
                <AssetInput label="Main Logo URL" value={config.mainLogo} onChange={(v) => setConfig({ ...config, mainLogo: v })} />
                <AssetInput label="OG Share Image URL" value={config.ogImage} onChange={(v) => setConfig({ ...config, ogImage: v })} />
              </div>
            </Card>

            <Card className="lg:col-span-4 p-5 rounded-2xl border-2 space-y-4">
              <div className="flex items-center gap-2 text-xs font-black uppercase text-sky-600">
                <Monitor className="w-4 h-4" /> Google Search Preview
              </div>
              <div className="rounded-xl bg-white text-slate-900 p-4 border shadow-sm space-y-1.5">
                <p className="text-[11px] text-slate-500 truncate">{effectiveSiteUrl}</p>
                <h4 className="text-base font-bold text-[#1a0dab] line-clamp-2">{config.metaTitle || config.siteName}</h4>
                <p className="text-xs text-slate-600 line-clamp-3">{config.metaDesc}</p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t text-xs">
                <span className="text-muted-foreground font-medium">Search Indexing</span>
                <Switch
                  checked={config.robots.index !== false && !config.robots.noindex}
                  onCheckedChange={(checked) =>
                    setConfig({
                      ...config,
                      robots: { ...config.robots, index: checked, noindex: !checked },
                    })
                  }
                />
              </div>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="pages" className="mt-0">
          <Card className="rounded-2xl border-2 overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between border-b bg-muted/40 py-4">
              <CardTitle className="text-sm font-black uppercase">Indexed Site Pages</CardTitle>
              <Button size="sm" onClick={openAddPage} className="bg-blue-600 hover:bg-blue-700 text-white text-xs">
                <Plus className="w-3.5 h-3.5 mr-1.5" /> Add Page
              </Button>
            </CardHeader>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Page</TableHead>
                  <TableHead>Score</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last Updated</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {config.pages.map((page) => (
                  <TableRow key={page.id}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <FileText className="w-4 h-4 text-sky-500 shrink-0" />
                        <div>
                          <p className="text-xs font-bold">{page.name}</p>
                          <p className="text-[11px] font-mono text-muted-foreground">{page.url}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs font-mono font-bold">{page.score}%</TableCell>
                    <TableCell>
                      <Badge className={page.status === 'Indexed' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-none text-[10px]' : 'bg-amber-500/15 text-amber-700 border-none text-[10px]'}>
                        {page.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-[11px] text-muted-foreground">
                      {page.lastSyncedAt ? new Date(page.lastSyncedAt).toLocaleString() : '—'}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button size="icon" variant="ghost" onClick={() => openEditPage(page)} className="h-8 w-8 text-sky-600">
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button size="icon" variant="ghost" onClick={() => handleDeletePage(page.id)} className="h-8 w-8 text-rose-500">
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="technical" className="mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card className="p-5 rounded-2xl border-2 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black uppercase flex items-center gap-2">
                  <SearchCode className="w-4 h-4 text-blue-500" /> Live /robots.txt Rules
                </h3>
                <a href="/robots.txt" target="_blank" rel="noopener noreferrer" className="text-xs text-sky-600 hover:underline inline-flex items-center gap-1">
                  Open <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <Textarea
                value={config.robotsText}
                onChange={(e) => setConfig({ ...config, robotsText: e.target.value })}
                className="min-h-[190px] font-mono text-xs"
              />
              <Button onClick={handleSave} disabled={isSaving} className="w-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold">
                {isSaving ? <Loader2 className="animate-spin mr-1.5 w-4 h-4" /> : <Save className="mr-1.5 w-4 h-4" />}
                Save Live Robots Rules
              </Button>
            </Card>

            <Card className="p-5 rounded-2xl border-2 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black uppercase flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-emerald-500" /> Dynamic /sitemap.xml
                </h3>
                <a href="/sitemap.xml" target="_blank" rel="noopener noreferrer" className="text-xs text-sky-600 hover:underline inline-flex items-center gap-1">
                  Open <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <div className="rounded-xl bg-muted/50 border p-3 text-xs space-y-1">
                <p className="font-mono truncate text-sky-600">{effectiveSiteUrl}/sitemap.xml</p>
                <p className="text-muted-foreground">
                  {config.sitemap.lastVerifiedAt
                    ? `Verified ${new Date(config.sitemap.lastVerifiedAt).toLocaleString()} · ${config.sitemap.lastUrlCount ?? 0} URLs`
                    : 'Click Verify Live Sitemap below to probe /sitemap.xml'}
                </p>
              </div>
              <div className="space-y-2.5">
                <label className="flex items-center justify-between text-xs font-medium p-2.5 rounded-lg border">
                  <span>Include Vendor Catalogues &amp; Shops</span>
                  <Switch
                    checked={config.sitemap.includeCatalog}
                    onCheckedChange={(v) => setConfig({ ...config, sitemap: { ...config.sitemap, includeCatalog: v } })}
                  />
                </label>
                <label className="flex items-center justify-between text-xs font-medium p-2.5 rounded-lg border">
                  <span>Include Services Directory</span>
                  <Switch
                    checked={config.sitemap.includeServices}
                    onCheckedChange={(v) => setConfig({ ...config, sitemap: { ...config.sitemap, includeServices: v } })}
                  />
                </label>
                <label className="flex items-center justify-between text-xs font-medium p-2.5 rounded-lg border">
                  <span>Include Products Hub</span>
                  <Switch
                    checked={config.sitemap.includeProducts}
                    onCheckedChange={(v) => setConfig({ ...config, sitemap: { ...config.sitemap, includeProducts: v } })}
                  />
                </label>
              </div>
              <Button onClick={handleVerifySitemap} disabled={isCheckingSitemap} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">
                {isCheckingSitemap ? <Loader2 className="animate-spin mr-1.5 w-4 h-4" /> : <RefreshCw className="mr-1.5 w-4 h-4" />}
                Save &amp; Verify Live Sitemap
              </Button>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="analytics" className="mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Card className="lg:col-span-7 p-5 rounded-2xl border-2 space-y-4">
              <h3 className="text-sm font-black uppercase">Analytics &amp; Tracking IDs</h3>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Google Analytics 4 (GA4) Measurement ID</Label>
                <Input
                  value={config.analytics.gaId}
                  onChange={(e) => setConfig({ ...config, analytics: { ...config.analytics, gaId: e.target.value.trim() } })}
                  placeholder="G-XXXXXXXXXX"
                  className="font-mono text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Google Tag Manager (GTM) Container ID</Label>
                <Input
                  value={config.analytics.gtmId}
                  onChange={(e) => setConfig({ ...config, analytics: { ...config.analytics, gtmId: e.target.value.trim() } })}
                  placeholder="GTM-XXXXXXX"
                  className="font-mono text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Meta (Facebook) Pixel ID</Label>
                <Input
                  value={config.analytics.pixelId}
                  onChange={(e) => setConfig({ ...config, analytics: { ...config.analytics, pixelId: e.target.value.trim() } })}
                  placeholder="123456789012345"
                  className="font-mono text-xs"
                />
              </div>
            </Card>

            <Card className="lg:col-span-5 p-5 rounded-2xl border-2 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black uppercase">Google Search Console</h3>
                <Badge className={config.googleSearchConsole.verified ? 'bg-emerald-600 text-white text-[10px]' : 'bg-amber-500/15 text-amber-700 border-none text-[10px]'}>
                  {config.googleSearchConsole.verified ? 'Verified Live' : 'Unverified'}
                </Badge>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Verification Code / Meta Content</Label>
                <Input
                  value={config.googleSearchConsole.id}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      googleSearchConsole: { ...config.googleSearchConsole, id: e.target.value.trim() },
                    })
                  }
                  placeholder="Paste google-site-verification code"
                  className="font-mono text-xs"
                />
              </div>
              {config.googleSearchConsole.lastCheckedAt && (
                <p className="text-[11px] text-muted-foreground">
                  Last checked: {new Date(config.googleSearchConsole.lastCheckedAt).toLocaleString()}
                </p>
              )}
              <Button onClick={handleValidateGsc} disabled={isValidatingGsc} variant="outline" className="w-full text-xs font-bold">
                {isValidatingGsc ? <Loader2 className="animate-spin mr-1.5 w-4 h-4" /> : <CheckCircle2 className="mr-1.5 w-4 h-4 text-emerald-500" />}
                Check Live Homepage Tag
              </Button>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="custom-code" className="mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <Card className="p-4 rounded-2xl border-2 space-y-2">
              <Label className="text-xs font-bold">Head Metadata Reference</Label>
              <Textarea
                value={config.customCode.head}
                onChange={(e) => setConfig({ ...config, customCode: { ...config.customCode, head: e.target.value } })}
                className="min-h-[220px] font-mono text-xs"
                placeholder="<!-- Verification tags / notes -->"
              />
            </Card>
            <Card className="p-4 rounded-2xl border-2 space-y-2">
              <Label className="text-xs font-bold">Body Start Reference</Label>
              <Textarea
                value={config.customCode.bodyStart}
                onChange={(e) => setConfig({ ...config, customCode: { ...config.customCode, bodyStart: e.target.value } })}
                className="min-h-[220px] font-mono text-xs"
                placeholder="<!-- GTM noscript notes -->"
              />
            </Card>
            <Card className="p-4 rounded-2xl border-2 space-y-2">
              <Label className="text-xs font-bold">Body End Reference</Label>
              <Textarea
                value={config.customCode.bodyEnd}
                onChange={(e) => setConfig({ ...config, customCode: { ...config.customCode, bodyEnd: e.target.value } })}
                className="min-h-[220px] font-mono text-xs"
                placeholder="<!-- Widget configuration notes -->"
              />
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Add / Edit Page Dialog */}
      <Dialog open={isPageEditorOpen} onOpenChange={setIsPageEditorOpen}>
        <DialogContent className="max-w-lg rounded-2xl p-6">
          <DialogHeader>
            <DialogTitle className="font-black">{isNewPage ? 'Add Indexed Page' : 'Edit Page SEO'}</DialogTitle>
            <DialogDescription className="text-xs">
              Synced to Firestore and included dynamically in /sitemap.xml.
            </DialogDescription>
          </DialogHeader>
          {selectedPage && (
            <div className="space-y-4 py-2">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">Page Name *</Label>
                  <Input
                    value={selectedPage.name}
                    onChange={(e) => setSelectedPage({ ...selectedPage, name: e.target.value })}
                    placeholder="About Us"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">Path *</Label>
                  <Input
                    value={selectedPage.url}
                    onChange={(e) => setSelectedPage({ ...selectedPage, url: e.target.value })}
                    placeholder="/about"
                    className="font-mono text-xs"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Meta Title ({selectedPage.title.length}/65)</Label>
                <Input
                  value={selectedPage.title}
                  onChange={(e) => setSelectedPage({ ...selectedPage, title: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Meta Description ({selectedPage.desc.length}/165)</Label>
                <Textarea
                  value={selectedPage.desc}
                  onChange={(e) => setSelectedPage({ ...selectedPage, desc: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Indexing Status</Label>
                <Select
                  value={selectedPage.status}
                  onValueChange={(v) => setSelectedPage({ ...selectedPage, status: v as 'Indexed' | 'Noindex' })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Indexed">Indexed (include in sitemap)</SelectItem>
                    <SelectItem value="Noindex">Noindex (exclude from sitemap)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsPageEditorOpen(false)}>Cancel</Button>
            <Button onClick={handleSavePage} disabled={isSaving} className="bg-blue-600 hover:bg-blue-700 text-white">
              Save Page Live
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SeoKpi({
  label,
  value,
  icon: Icon,
  color,
  progress,
}: {
  label: string;
  value: string;
  icon: any;
  color: string;
  progress: number;
}) {
  return (
    <Card className="bg-card border-2 border-border rounded-2xl p-4 space-y-2">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span className="font-bold">{label}</span>
        <Icon className={cn('w-4 h-4', color)} />
      </div>
      <p className="text-2xl font-black font-mono">{value}</p>
      <Progress value={progress} className="h-1.5" />
    </Card>
  );
}

function AssetInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-bold">{label}</Label>
      <div className="flex items-center gap-2">
        <div className="relative w-9 h-9 rounded-lg border bg-muted flex items-center justify-center overflow-hidden shrink-0">
          {value ? (
            <Image src={value} alt={label} fill className="object-contain p-1" unoptimized />
          ) : (
            <ImageIcon className="w-4 h-4 text-muted-foreground" />
          )}
        </div>
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://..."
          className="h-9 font-mono text-[11px]"
        />
      </div>
    </div>
  );
}
