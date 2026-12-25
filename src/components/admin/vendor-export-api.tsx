'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Code2,
  Copy,
  Check,
  KeyRound,
  RefreshCw,
  Globe,
  Play,
  Plus,
  Trash2,
  ShieldCheck,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Database,
  ExternalLink,
  Terminal,
  FileCode2,
  Braces,
  Sparkles,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useFirebase } from '@/firebase';
import { getInMemoryAdminToken } from '@/lib/admin-session-memory';
import { cn } from '@/lib/utils';

interface FeedConfigState {
  enabled: boolean;
  hasApiKey: boolean;
  hasGeneratedKey: boolean;
  hasEnvKey: boolean;
  apiKeyPrefix: string | null;
  apiKeyUpdatedAt: string | null;
  allowedOrigins: string[];
  lastSyncedAt: string | null;
  syncedVendorCount: number;
  updatedAt: string | null;
}

export interface VendorExportApiProps {
  vendors?: any[];
}

export function VendorExportApi({ vendors = [] }: VendorExportApiProps) {
  const { user } = useFirebase();
  const { toast } = useToast();

  const [siteOrigin, setSiteOrigin] = useState('https://proshahouse.com');
  const [config, setConfig] = useState<FeedConfigState>({
    enabled: true,
    hasApiKey: false,
    hasGeneratedKey: false,
    hasEnvKey: false,
    apiKeyPrefix: null,
    apiKeyUpdatedAt: null,
    allowedOrigins: [],
    lastSyncedAt: null,
    syncedVendorCount: 0,
    updatedAt: null,
  });
  const [isLoadingConfig, setIsLoadingConfig] = useState(true);
  const [isGeneratingKey, setIsGeneratingKey] = useState(false);
  const [isRevokingKey, setIsRevokingKey] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSavingOrigins, setIsSavingOrigins] = useState(false);
  const [isTesting, setIsTesting] = useState(false);

  // Newly generated raw key (shown once in current session & auto-inserted in copy snippets)
  const [freshApiKey, setFreshApiKey] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Allowed origin input
  const [newOriginInput, setNewOriginInput] = useState('');

  // Query builder filters
  const [filterReferralId, setFilterReferralId] = useState('');
  const [filterCity, setFilterCity] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'verified' | 'active' | 'pending'>('all');
  const [filterLimit, setFilterLimit] = useState('50');

  // Live API test result
  const [testResult, setTestResult] = useState<{
    status: number;
    latencyMs: number;
    data: any;
  } | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location?.origin) {
      setSiteOrigin(window.location.origin);
    }
  }, []);

  const getAdminAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    if (user) {
      try {
        const idToken = await user.getIdToken();
        if (idToken) return { Authorization: `Bearer ${idToken}` };
      } catch {
        // Fall through to in-memory admin session token
      }
    }
    const memToken = getInMemoryAdminToken();
    if (memToken) return { Authorization: `Bearer ${memToken}` };
    return {};
  }, [user]);

  const loadConfig = useCallback(async () => {
    setIsLoadingConfig(true);
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch('/api/vendors/feed/config', {
        headers,
        cache: 'no-store',
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.config) {
          setConfig(json.config);
        }
      }
    } catch {
      // Non-fatal
    } finally {
      setIsLoadingConfig(false);
    }
  }, [getAdminAuthHeaders]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const copyText = async (id: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast({ title: `${label} Copied`, description: 'Ready to paste into your other website.' });
      setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 2000);
    } catch {
      toast({
        variant: 'destructive',
        title: 'Copy Failed',
        description: 'Select the code manually and press Ctrl+C / Cmd+C.',
      });
    }
  };

  const handleGenerateKey = async () => {
    setIsGeneratingKey(true);
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch('/api/vendors/feed/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ action: 'generate_api_key' }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || 'Could not generate API key.');
      }
      if (json.generatedApiKey) {
        setFreshApiKey(json.generatedApiKey);
      }
      if (json.config) {
        setConfig(json.config);
      }
      toast({
        title: 'API Key Generated',
        description: 'Key is now active and auto-inserted into all copy-paste code snippets below.',
      });
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Key Generation Failed',
        description: err?.message || 'Admin authentication required.',
      });
    } finally {
      setIsGeneratingKey(false);
    }
  };

  const handleRevokeKey = async () => {
    setIsRevokingKey(true);
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch('/api/vendors/feed/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ action: 'revoke_api_key' }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Could not revoke API key.');
      setFreshApiKey(null);
      if (json.config) setConfig(json.config);
      toast({ title: 'API Key Revoked', description: 'Old key can no longer access the vendor feed.' });
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Revoke Failed', description: err?.message });
    } finally {
      setIsRevokingKey(false);
    }
  };

  const handleToggleEnabled = async (nextEnabled: boolean) => {
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch('/api/vendors/feed/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ action: 'update_settings', enabled: nextEnabled }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Update failed');
      if (json.config) setConfig(json.config);
      toast({
        title: nextEnabled ? 'Vendor Export API Enabled' : 'Vendor Export API Paused',
      });
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Toggle Failed', description: err?.message });
    }
  };

  const handleAddOrigin = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = newOriginInput.trim();
    if (!raw) return;
    let normalized = raw;
    if (!/^https?:\/\//i.test(normalized)) {
      normalized = `https://${normalized}`;
    }
    try {
      const parsed = new URL(normalized);
      normalized = parsed.origin;
    } catch {
      toast({
        variant: 'destructive',
        title: 'Invalid Website URL',
        description: 'Enter a valid URL like https://your-other-website.com',
      });
      return;
    }

    if (config.allowedOrigins.includes(normalized)) {
      setNewOriginInput('');
      return;
    }

    setIsSavingOrigins(true);
    try {
      const headers = await getAdminAuthHeaders();
      const nextOrigins = [...config.allowedOrigins, normalized];
      const res = await fetch('/api/vendors/feed/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ action: 'update_settings', allowedOrigins: nextOrigins }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Could not add website domain.');
      if (json.config) setConfig(json.config);
      setNewOriginInput('');
      toast({ title: 'Website Domain Allowed', description: `${normalized} can now fetch vendor data.` });
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Save Failed', description: err?.message });
    } finally {
      setIsSavingOrigins(false);
    }
  };

  const handleRemoveOrigin = async (originToRemove: string) => {
    setIsSavingOrigins(true);
    try {
      const headers = await getAdminAuthHeaders();
      const nextOrigins = config.allowedOrigins.filter((o) => o !== originToRemove);
      const res = await fetch('/api/vendors/feed/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ action: 'update_settings', allowedOrigins: nextOrigins }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Could not remove domain.');
      if (json.config) setConfig(json.config);
      toast({ title: 'Domain Removed' });
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Remove Failed', description: err?.message });
    } finally {
      setIsSavingOrigins(false);
    }
  };

  const handleSyncVendorsNow = async () => {
    setIsSyncing(true);
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch('/api/vendors/feed/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          vendors: vendors.map((v) => ({
            ...v,
            vendorId: v.uid || v.id,
          })),
          pullFromFirestore: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Sync failed.');
      await loadConfig();
      toast({
        title: 'Vendor Data Synced Live',
        description: `${json.total ?? 0} vendor records are now live in the External Feed API.`,
      });
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Sync Failed', description: err?.message });
    } finally {
      setIsSyncing(false);
    }
  };

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    if (filterReferralId.trim()) params.set('referralId', filterReferralId.trim().toUpperCase());
    if (filterCity.trim()) params.set('city', filterCity.trim());
    if (filterCategory.trim()) params.set('category', filterCategory.trim());
    if (filterStatus !== 'all') params.set('status', filterStatus);
    const lim = Number(filterLimit);
    if (Number.isFinite(lim) && lim > 0 && lim !== 50) {
      params.set('limit', String(Math.min(Math.max(Math.round(lim), 1), 200)));
    }
    const str = params.toString();
    return str ? `?${str}` : '';
  }, [filterReferralId, filterCity, filterCategory, filterStatus, filterLimit]);

  const fullEndpointUrl = `${siteOrigin}/api/vendors/feed${queryString}`;
  const displayApiKey = freshApiKey || 'YOUR_VENDOR_FEED_API_KEY';

  const handleTestLiveApi = async () => {
    setIsTesting(true);
    const started = Date.now();
    try {
      const headers = await getAdminAuthHeaders();
      if (freshApiKey) {
        headers['x-api-key'] = freshApiKey;
      }
      const res = await fetch(`/api/vendors/feed${queryString}`, {
        headers,
        cache: 'no-store',
      });
      const data = await res.json().catch(() => ({}));
      setTestResult({
        status: res.status,
        latencyMs: Date.now() - started,
        data,
      });
      if (res.ok) {
        toast({
          title: `Live API Working (${res.status})`,
          description: `Returned ${data?.count ?? (data?.vendor ? 1 : 0)} vendor(s) in ${Date.now() - started}ms.`,
        });
      } else {
        toast({
          variant: 'destructive',
          title: `API Returned HTTP ${res.status}`,
          description: data?.error || 'Check API key or sync status.',
        });
      }
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Test Failed', description: err?.message });
    } finally {
      setIsTesting(false);
    }
  };

  // --- COPY-PASTE CODE SNIPPETS FOR THE OTHER WEBSITE ---
  const nextjsCode = useMemo(
    () => `// 1. Add to your OTHER website's .env.local (keeps your API key private on the server):
// VENDOR_SOURCE_URL="${siteOrigin}/api/vendors/feed"
// VENDOR_SOURCE_API_KEY="${displayApiKey}"

// 2. Create server route: app/api/vendor-posts/route.ts
import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const qs = req.nextUrl.searchParams.toString();
  const baseUrl = process.env.VENDOR_SOURCE_URL || '${siteOrigin}/api/vendors/feed';
  const res = await fetch(\`\${baseUrl}\${qs ? '?' + qs : ''}\`, {
    headers: {
      'x-api-key': process.env.VENDOR_SOURCE_API_KEY || '',
    },
    cache: 'no-store',
  });
  const data = await res.json();
  return NextResponse.json(data, { status: res.status });
}

// 3. Drop into any Post / Page component on your OTHER website:
'use client';
import { useEffect, useState } from 'react';

export function VendorPostsSection({ referralId = '' }: { referralId?: string }) {
  const [vendors, setVendors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const query = referralId ? \`?referralId=\${encodeURIComponent(referralId)}\` : '${queryString}';
    fetch(\`/api/vendor-posts\${query}\`)
      .then((r) => r.json())
      .then((data) => setVendors(Array.isArray(data?.vendors) ? data.vendors : []))
      .finally(() => setLoading(false));
  }, [referralId]);

  if (loading) return <p>Loading vendors...</p>;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {vendors.map((v) => (
        <div key={v.vendorId} className="rounded-xl border p-4 bg-white shadow-sm">
          {v.logo && <img src={v.logo} alt={v.shopName} className="w-12 h-12 rounded-lg object-cover mb-2" />}
          <h3 className="font-bold text-lg">{v.shopName}</h3>
          <p className="text-sm text-gray-600">{v.vendorName} • {v.category}</p>
          <p className="text-xs text-gray-500 mt-1">{[v.city, v.state].filter(Boolean).join(', ')}</p>
          {v.mobile && <p className="text-xs font-medium mt-2">Phone: {v.mobile}</p>}
          {v.catalogueUrl && (
            <a href={v.catalogueUrl} target="_blank" rel="noreferrer" className="text-blue-600 text-xs underline mt-2 inline-block">
              Visit Store
            </a>
          )}
        </div>
      ))}
    </div>
  );
}`,
    [siteOrigin, displayApiKey, queryString]
  );

  const jsFetchCode = useMemo(
    () => `// Fetch live vendor data on your other website (add your site URL to Allowed Domains in Admin Panel)
const VENDOR_API_URL = '${fullEndpointUrl}';
const VENDOR_API_KEY = '${displayApiKey}';

async function fetchVendorPosts() {
  const response = await fetch(VENDOR_API_URL, {
    method: 'GET',
    headers: {
      'x-api-key': VENDOR_API_KEY,
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error('Failed to load vendor data: HTTP ' + response.status);
  }

  const result = await response.json();
  // result.vendors -> Array of all synced vendors
  // Each vendor has: vendorId, shopName, vendorName, category, mobile, whatsapp,
  // city, state, address, logo, banner, website, catalogueUrl, googleRating,
  // referralId, verificationStatus, subscriptionPlan
  console.log('Total Vendors:', result.count, result.vendors);
  return result.vendors || [];
}

fetchVendorPosts();`,
    [fullEndpointUrl, displayApiKey]
  );

  const htmlWidgetCode = useMemo(
    () => `<!-- Paste this anywhere inside a Post / Page on your OTHER website (HTML / WordPress / Blogger) -->
<div id="dmb-vendor-posts" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:16px;font-family:system-ui,sans-serif;"></div>
<script>
(async function () {
  var container = document.getElementById('dmb-vendor-posts');
  if (!container) return;
  container.textContent = 'Loading vendor directory...';

  try {
    var res = await fetch('${fullEndpointUrl}', {
      headers: { 'x-api-key': '${displayApiKey}' }
    });
    var data = await res.json();
    var list = Array.isArray(data && data.vendors) ? data.vendors : [];
    container.textContent = '';

    if (list.length === 0) {
      container.textContent = 'No vendors available yet.';
      return;
    }

    list.forEach(function (v) {
      var card = document.createElement('div');
      card.style.cssText = 'border:1px solid #e2e8f0;border-radius:12px;padding:16px;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,0.06);';

      if (v.logo && /^https?:\\/\\//i.test(v.logo)) {
        var img = document.createElement('img');
        img.src = v.logo;
        img.alt = v.shopName || 'Vendor';
        img.style.cssText = 'width:48px;height:48px;border-radius:10px;object-fit:cover;margin-bottom:10px;';
        card.appendChild(img);
      }

      var title = document.createElement('h3');
      title.textContent = v.shopName || v.vendorName || 'Vendor';
      title.style.cssText = 'margin:0 0 4px;font-size:16px;font-weight:700;color:#0f172a;';
      card.appendChild(title);

      var meta = document.createElement('p');
      meta.textContent = [v.category, v.city, v.state].filter(Boolean).join(' • ');
      meta.style.cssText = 'margin:0 0 8px;font-size:13px;color:#475569;';
      card.appendChild(meta);

      if (v.mobile) {
        var phone = document.createElement('p');
        phone.textContent = 'Phone: ' + v.mobile;
        phone.style.cssText = 'margin:0 0 8px;font-size:13px;font-weight:600;color:#0f172a;';
        card.appendChild(phone);
      }

      var linkUrl = v.catalogueUrl || v.website || '';
      if (linkUrl && /^https?:\\/\\//i.test(linkUrl)) {
        var link = document.createElement('a');
        link.href = linkUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'View Store →';
        link.style.cssText = 'display:inline-block;font-size:13px;font-weight:600;color:#2563eb;text-decoration:none;';
        card.appendChild(link);
      }

      container.appendChild(card);
    });
  } catch (err) {
    container.textContent = 'Unable to load vendors right now.';
  }
})();
</script>`,
    [fullEndpointUrl, displayApiKey]
  );

  const curlNodeCode = useMemo(
    () => `# cURL test (Terminal / Postman / Server Cron)
curl -X GET "${fullEndpointUrl}" \\
  -H "x-api-key: ${displayApiKey}" \\
  -H "Accept: application/json"

# Node.js / Express backend route (Recommended: keeps API key hidden from browser)
const res = await fetch('${fullEndpointUrl}', {
  headers: { 'x-api-key': process.env.VENDOR_FEED_API_KEY }
});
const { count, vendors } = await res.json();`,
    [fullEndpointUrl, displayApiKey]
  );

  return (
    <div className="space-y-6 pb-20 text-left">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-emerald-600/20 border border-emerald-500/30 flex items-center justify-center shrink-0">
            <Code2 className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-50">
              Vendor Export API (External Website Feed)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Copy-paste API endpoint &amp; ready-to-use code to display this project&apos;s live vendor data on your other website&apos;s posts and pages.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#111827] border border-slate-800">
            <span className="text-xs text-slate-300">API Status</span>
            <Switch
              checked={config.enabled}
              onCheckedChange={handleToggleEnabled}
              className="data-[state=checked]:bg-emerald-600 data-[state=unchecked]:bg-slate-700"
            />
            <span
              className={cn(
                'text-[11px] font-medium',
                config.enabled ? 'text-emerald-400' : 'text-slate-500'
              )}
            >
              {config.enabled ? 'Live' : 'Paused'}
            </span>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={handleSyncVendorsNow}
            disabled={isSyncing}
            className="h-9 px-3.5 rounded-lg border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 text-xs"
          >
            {isSyncing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
            )}
            Sync Vendors ({Math.max(config.syncedVendorCount, vendors.length)})
          </Button>

          <Button
            type="button"
            onClick={handleTestLiveApi}
            disabled={isTesting}
            className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium"
          >
            {isTesting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
            ) : (
              <Play className="w-3.5 h-3.5 mr-1.5" />
            )}
            Test Live API
          </Button>
        </div>
      </div>

      {/* Live Status KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-xl bg-[#111827] border border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Synced Vendors in Feed</span>
            <Database className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-50 mt-2">
            {isLoadingConfig ? '—' : config.syncedVendorCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 truncate">
            {config.lastSyncedAt
              ? `Synced ${new Date(config.lastSyncedAt).toLocaleTimeString('en-IN')}`
              : 'Click Sync Vendors to publish all'}
          </p>
        </div>

        <div className="rounded-xl bg-[#111827] border border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>API Key Security</span>
            <KeyRound className="w-4 h-4 text-blue-400" />
          </div>
          <p
            className={cn(
              'text-lg font-semibold mt-2 truncate',
              config.hasApiKey ? 'text-emerald-400' : 'text-amber-400'
            )}
          >
            {config.hasApiKey ? 'Active Key Ready' : 'Generate Key First'}
          </p>
          <p className="text-[11px] text-slate-500 font-mono mt-1 truncate">
            {config.apiKeyPrefix || (config.hasEnvKey ? 'Configured via .env' : 'No key generated')}
          </p>
        </div>

        <div className="rounded-xl bg-[#111827] border border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Allowed Websites</span>
            <Globe className="w-4 h-4 text-indigo-400" />
          </div>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-50 mt-2">
            {config.allowedOrigins.length}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 truncate">
            CORS-verified external domains
          </p>
        </div>

        <div className="rounded-xl bg-[#111827] border border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>HTTP Method</span>
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-lg font-semibold font-mono text-slate-50 mt-2">GET / JSON</p>
          <p className="text-[11px] text-slate-500 mt-1 truncate">
            Header: x-api-key (PII-filtered)
          </p>
        </div>
      </div>

      {/* Endpoint + API Key Control Card */}
      <Card className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Live API Endpoint URL */}
          <div className="space-y-2">
            <Label className="text-xs font-medium text-slate-300">
              1. Live Vendor Data API Endpoint URL
            </Label>
            <div className="flex gap-2">
              <Input
                readOnly
                value={fullEndpointUrl}
                className="h-10 bg-[#0B1120] border-slate-800 font-mono text-xs text-emerald-400"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => copyText('endpoint', fullEndpointUrl, 'API Endpoint URL')}
                className="h-10 px-3.5 border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 text-xs shrink-0"
              >
                {copiedId === 'endpoint' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400 mr-1.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5 mr-1.5" />
                )}
                Copy URL
              </Button>
            </div>
            <p className="text-[11px] text-slate-500">
              Supports optional filters: <code className="text-slate-300">?referralId=</code>,{' '}
              <code className="text-slate-300">?city=</code>,{' '}
              <code className="text-slate-300">?category=</code>,{' '}
              <code className="text-slate-300">?status=verified</code>,{' '}
              <code className="text-slate-300">?vendorId=</code>,{' '}
              <code className="text-slate-300">?limit=50</code>
            </p>
          </div>

          {/* API Key Generator */}
          <div className="space-y-2">
            <Label className="text-xs font-medium text-slate-300">
              2. External Website API Key (<code className="text-blue-400">x-api-key</code>)
            </Label>
            <div className="flex flex-wrap gap-2">
              <Input
                readOnly
                value={
                  freshApiKey
                    ? freshApiKey
                    : config.apiKeyPrefix
                    ? `${config.apiKeyPrefix} (click Rotate to view new key)`
                    : 'No key generated yet — click Generate API Key'
                }
                className={cn(
                  'h-10 flex-1 min-w-[200px] bg-[#0B1120] border-slate-800 font-mono text-xs',
                  freshApiKey ? 'text-amber-300' : 'text-slate-400'
                )}
              />
              {freshApiKey && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => copyText('apikey', freshApiKey, 'API Key')}
                  className="h-10 px-3.5 border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 text-xs shrink-0"
                >
                  {copiedId === 'apikey' ? (
                    <Check className="w-3.5 h-3.5 mr-1.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 mr-1.5" />
                  )}
                  Copy Key
                </Button>
              )}
              <Button
                type="button"
                onClick={handleGenerateKey}
                disabled={isGeneratingKey}
                className="h-10 px-4 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium shrink-0"
              >
                {isGeneratingKey ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                ) : (
                  <KeyRound className="w-3.5 h-3.5 mr-1.5" />
                )}
                {config.hasGeneratedKey ? 'Rotate Key' : 'Generate API Key'}
              </Button>
              {config.hasGeneratedKey && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleRevokeKey}
                  disabled={isRevokingKey}
                  className="h-10 px-3 border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs shrink-0"
                >
                  {isRevokingKey ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Revoke'}
                </Button>
              )}
            </div>
            {freshApiKey ? (
              <p className="text-[11px] text-amber-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                Save this key now — it is already inserted into all copy-paste code snippets below.
              </p>
            ) : (
              <p className="text-[11px] text-slate-500">
                Keys are stored as one-way SHA-256 hashes on the server. Click Generate/Rotate to create a fresh copyable key.
              </p>
            )}
          </div>
        </div>

        {/* Optional Query Filter Customizer */}
        <div className="pt-4 border-t border-slate-800 space-y-2.5">
          <p className="text-xs font-medium text-slate-300">
            Optional: Filter Vendors Before Copying Code (Updates URL &amp; Code Live)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <Input
              placeholder="Referral ID (e.g. REF-1234)"
              value={filterReferralId}
              onChange={(e) => setFilterReferralId(e.target.value)}
              className="h-9 bg-[#0B1120] border-slate-800 text-xs text-slate-100"
            />
            <Input
              placeholder="City (e.g. Delhi)"
              value={filterCity}
              onChange={(e) => setFilterCity(e.target.value)}
              className="h-9 bg-[#0B1120] border-slate-800 text-xs text-slate-100"
            />
            <Input
              placeholder="Category (e.g. Salon)"
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="h-9 bg-[#0B1120] border-slate-800 text-xs text-slate-100"
            />
            <Select
              value={filterStatus}
              onValueChange={(v: any) => setFilterStatus(v)}
            >
              <SelectTrigger className="h-9 bg-[#0B1120] border-slate-800 text-xs text-slate-100">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent className="bg-[#111827] border-slate-700 text-slate-100">
                <SelectItem value="all">All Vendors</SelectItem>
                <SelectItem value="verified">Verified Only</SelectItem>
                <SelectItem value="active">Active Only</SelectItem>
                <SelectItem value="pending">Pending Only</SelectItem>
              </SelectContent>
            </Select>
            <Input
              type="number"
              min={1}
              max={200}
              placeholder="Limit (50)"
              value={filterLimit}
              onChange={(e) => setFilterLimit(e.target.value)}
              className="h-9 bg-[#0B1120] border-slate-800 text-xs text-slate-100 font-mono"
            />
          </div>
        </div>
      </Card>

      {/* COPY-PASTE CODE HUB FOR THE OTHER WEBSITE */}
      <Card className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-100">
              3. Copy-Paste Integration Code (Add to Your Other Website)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Choose your other website&apos;s tech stack below, copy the code, and paste it into your post or vendor listing page.
            </p>
          </div>
          {!config.hasApiKey && (
            <Badge className="bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[11px] w-fit">
              Tip: Click &quot;Generate API Key&quot; above first
            </Badge>
          )}
        </div>

        <Tabs defaultValue="nextjs" className="w-full space-y-3">
          <TabsList className="bg-[#0B1120] border border-slate-800 p-1 rounded-xl h-auto flex flex-wrap gap-1 w-full sm:w-fit">
            <TabsTrigger
              value="nextjs"
              className="rounded-lg px-3.5 py-2 text-xs font-medium data-[state=active]:bg-blue-600 data-[state=active]:text-white"
            >
              <FileCode2 className="w-3.5 h-3.5 mr-1.5" /> Next.js / React (Recommended)
            </TabsTrigger>
            <TabsTrigger
              value="html"
              className="rounded-lg px-3.5 py-2 text-xs font-medium data-[state=active]:bg-emerald-600 data-[state=active]:text-white"
            >
              <Code2 className="w-3.5 h-3.5 mr-1.5" /> HTML Post Widget
            </TabsTrigger>
            <TabsTrigger
              value="fetch"
              className="rounded-lg px-3.5 py-2 text-xs font-medium data-[state=active]:bg-indigo-600 data-[state=active]:text-white"
            >
              <Braces className="w-3.5 h-3.5 mr-1.5" /> JavaScript Fetch
            </TabsTrigger>
            <TabsTrigger
              value="curl"
              className="rounded-lg px-3.5 py-2 text-xs font-medium data-[state=active]:bg-slate-700 data-[state=active]:text-white"
            >
              <Terminal className="w-3.5 h-3.5 mr-1.5" /> Node.js / cURL
            </TabsTrigger>
          </TabsList>

          <TabsContent value="nextjs">
            <CodeBlockBox
              id="code-nextjs"
              title="Next.js Server Route + React Post Component (Keeps API Key Private)"
              code={nextjsCode}
              copiedId={copiedId}
              onCopy={() => copyText('code-nextjs', nextjsCode, 'Next.js / React Code')}
            />
          </TabsContent>

          <TabsContent value="html">
            <CodeBlockBox
              id="code-html"
              title="Drop-In HTML + JS Post Widget (WordPress / Blogger / Custom HTML)"
              code={htmlWidgetCode}
              copiedId={copiedId}
              onCopy={() => copyText('code-html', htmlWidgetCode, 'HTML Widget Code')}
            />
          </TabsContent>

          <TabsContent value="fetch">
            <CodeBlockBox
              id="code-fetch"
              title="Direct JavaScript Fetch API Snippet"
              code={jsFetchCode}
              copiedId={copiedId}
              onCopy={() => copyText('code-fetch', jsFetchCode, 'JavaScript Fetch Code')}
            />
          </TabsContent>

          <TabsContent value="curl">
            <CodeBlockBox
              id="code-curl"
              title="cURL & Node.js Backend Request"
              code={curlNodeCode}
              copiedId={copiedId}
              onCopy={() => copyText('code-curl', curlNodeCode, 'cURL / Node.js Code')}
            />
          </TabsContent>
        </Tabs>
      </Card>

      {/* ALLOWED EXTERNAL WEBSITES (CORS) + LIVE RESPONSE TESTER */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left 5 cols: Allowed Website Domains */}
        <Card className="xl:col-span-5 bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              4. Allowed External Website Domains (CORS)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Add your other website&apos;s URL here if calling the API directly from browser JavaScript or HTML widgets. Server-to-server calls work from any host.
            </p>
          </div>

          <form onSubmit={handleAddOrigin} className="flex gap-2">
            <Input
              placeholder="https://your-other-website.com"
              value={newOriginInput}
              onChange={(e) => setNewOriginInput(e.target.value)}
              className="h-9 bg-[#0B1120] border-slate-800 text-xs text-slate-100 font-mono"
            />
            <Button
              type="submit"
              disabled={isSavingOrigins || !newOriginInput.trim()}
              className="h-9 px-3.5 bg-blue-600 hover:bg-blue-500 text-white text-xs shrink-0"
            >
              {isSavingOrigins ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5 mr-1" /> Allow
                </>
              )}
            </Button>
          </form>

          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {config.allowedOrigins.map((origin) => (
              <div
                key={origin}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-800"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="text-xs font-mono text-slate-200 truncate">{origin}</span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => handleRemoveOrigin(origin)}
                  disabled={isSavingOrigins}
                  className="h-7 w-7 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 shrink-0"
                  title="Remove allowed domain"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            ))}
            {config.allowedOrigins.length === 0 && (
              <p className="text-xs text-slate-500 py-4 text-center">
                No browser origins added yet. Server-side requests still work with your API key.
              </p>
            )}
          </div>
        </Card>

        {/* Right 7 cols: Live API Output Preview */}
        <Card className="xl:col-span-7 bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                5. Live API Output Preview
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Verify the exact JSON payload your other website will receive right now.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={handleTestLiveApi}
              disabled={isTesting}
              className="h-8 px-3.5 bg-blue-600 hover:bg-blue-500 text-white text-xs"
            >
              {isTesting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
              ) : (
                <Play className="w-3.5 h-3.5 mr-1.5" />
              )}
              Run Live Test
            </Button>
          </div>

          {!testResult ? (
            <div className="rounded-xl border border-dashed border-slate-800 bg-[#0B1120]/60 py-12 px-4 text-center space-y-2">
              <Terminal className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-xs font-medium text-slate-300">
                Click &quot;Run Live Test&quot; to inspect real vendor data returned by this API
              </p>
              <p className="text-[11px] text-slate-500">
                Endpoint: <span className="font-mono text-slate-400">{fullEndpointUrl}</span>
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-800 text-xs">
                <div className="flex items-center gap-2">
                  {testResult.status >= 200 && testResult.status < 300 ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-400" />
                  )}
                  <span className="font-mono font-semibold text-slate-100">
                    HTTP {testResult.status}
                  </span>
                  <span className="text-slate-500">·</span>
                  <span className="font-mono text-slate-400">{testResult.latencyMs}ms</span>
                  {typeof testResult.data?.count === 'number' && (
                    <>
                      <span className="text-slate-500">·</span>
                      <span className="text-emerald-400 font-medium">
                        {testResult.data.count} vendor{testResult.data.count === 1 ? '' : 's'} returned
                      </span>
                    </>
                  )}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    copyText('json-preview', JSON.stringify(testResult.data, null, 2), 'JSON Response')
                  }
                  className="h-7 px-2.5 text-xs text-slate-300 hover:text-white"
                >
                  {copiedId === 'json-preview' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400 mr-1" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 mr-1" />
                  )}
                  Copy JSON
                </Button>
              </div>

              {/* Quick visual cards of first 3 returned vendors */}
              {Array.isArray(testResult.data?.vendors) && testResult.data.vendors.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {testResult.data.vendors.slice(0, 4).map((v: any) => (
                    <div
                      key={v.vendorId}
                      className="p-3 rounded-lg bg-[#0B1120] border border-slate-800 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-100 truncate">{v.shopName}</p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {[v.category, v.city].filter(Boolean).join(' · ') || v.vendorName}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Badge className="bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px]">
                          {v.verificationStatus}
                        </Badge>
                        {v.catalogueUrl && (
                          <a
                            href={v.catalogueUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-blue-400 hover:text-blue-300"
                            title="Open storefront"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <pre className="p-3.5 rounded-xl bg-[#070B14] border border-slate-800 text-[11px] font-mono text-slate-300 overflow-x-auto max-h-64 leading-relaxed">
                {JSON.stringify(testResult.data, null, 2)}
              </pre>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function CodeBlockBox({
  id,
  title,
  code,
  copiedId,
  onCopy,
}: {
  id: string;
  title: string;
  code: string;
  copiedId: string | null;
  onCopy: () => void;
}) {
  const isCopied = copiedId === id;
  return (
    <div className="rounded-xl border border-slate-800 bg-[#070B14] overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-[#0B1120] border-b border-slate-800">
        <span className="text-xs font-medium text-slate-300 truncate">{title}</span>
        <Button
          type="button"
          size="sm"
          onClick={onCopy}
          className={cn(
            'h-8 px-3 text-xs font-medium shrink-0',
            isCopied
              ? 'bg-emerald-600 hover:bg-emerald-600 text-white'
              : 'bg-blue-600 hover:bg-blue-500 text-white'
          )}
        >
          {isCopied ? (
            <>
              <Check className="w-3.5 h-3.5 mr-1.5" /> Copied!
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 mr-1.5" /> Copy Code
            </>
          )}
        </Button>
      </div>
      <pre className="p-4 text-xs font-mono text-slate-200 overflow-x-auto max-h-[380px] leading-relaxed select-all">
        {code}
      </pre>
    </div>
  );
}
