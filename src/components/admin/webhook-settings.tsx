'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Webhook,
  Copy,
  Check,
  KeyRound,
  RefreshCw,
  Send,
  ShieldCheck,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  UploadCloud,
  Code2,
  Terminal,
  Braces,
  LayoutDashboard,
  Clock,
  Save,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { useFirebase } from '@/firebase';
import { getInMemoryAdminToken } from '@/lib/admin-session-memory';
import { cn } from '@/lib/utils';

type WebhookEventKey =
  | 'vendor.profile_updated'
  | 'vendor.created'
  | 'vendor.verified'
  | 'vendor.subscription_updated';

interface WebhookConfigState {
  enabled: boolean;
  targetUrl: string;
  headerName: string;
  hasSecret: boolean;
  secretSource: 'env' | 'stored' | 'none';
  secretPrefix: string | null;
  secretUpdatedAt: string | null;
  events: WebhookEventKey[];
  updatedAt: string | null;
  lastDeliveryAt: string | null;
  lastDeliveryStatus: number | null;
  lastDeliveryOk: boolean | null;
}

interface WebhookDeliveryLog {
  id: string;
  eventId: string;
  event: string;
  targetUrl: string;
  vendorId: string;
  vendorName: string;
  referralId: string;
  ok: boolean;
  status: number;
  latencyMs: number;
  attempts: number;
  responseSnippet: string;
  error: string | null;
  createdAt: string;
}

interface TestResultState {
  ok: boolean;
  status: number;
  latencyMs: number;
  attempts: number;
  responseSnippet: string;
  error: string | null;
}

const EVENT_OPTIONS: { key: WebhookEventKey; label: string; desc: string }[] = [
  {
    key: 'vendor.profile_updated',
    label: 'Vendor Profile Updated',
    desc: 'Shop name, photo, phone, address, category, ratings or links updated',
  },
  {
    key: 'vendor.created',
    label: 'New Vendor Joined',
    desc: 'Triggered when a new vendor registers via referral code',
  },
  {
    key: 'vendor.verified',
    label: 'Vendor Verified',
    desc: 'Triggered when admin verifies a vendor or KYC profile',
  },
  {
    key: 'vendor.subscription_updated',
    label: 'Subscription Updated',
    desc: 'Triggered when plan status, renewal, or payment changes',
  },
];

export interface WebhookSettingsProps {
  vendors?: any[];
}

export function WebhookSettings({ vendors = [] }: WebhookSettingsProps) {
  const { user } = useFirebase();
  const { toast } = useToast();

  const [siteOrigin, setSiteOrigin] = useState('https://your-main-site.com');
  const [config, setConfig] = useState<WebhookConfigState>({
    enabled: false,
    targetUrl: '',
    headerName: 'x-webhook-secret',
    hasSecret: false,
    secretSource: 'none',
    secretPrefix: null,
    secretUpdatedAt: null,
    events: EVENT_OPTIONS.map((e) => e.key),
    updatedAt: null,
    lastDeliveryAt: null,
    lastDeliveryStatus: null,
    lastDeliveryOk: null,
  });
  const [logs, setLogs] = useState<WebhookDeliveryLog[]>([]);
  const [serverVendorCount, setServerVendorCount] = useState(0);

  // Editable form state
  const [enabledInput, setEnabledInput] = useState(false);
  const [targetUrlInput, setTargetUrlInput] = useState('');
  const [headerNameInput, setHeaderNameInput] = useState('x-webhook-secret');
  const [customSecretInput, setCustomSecretInput] = useState('');
  const [eventsInput, setEventsInput] = useState<WebhookEventKey[]>(EVENT_OPTIONS.map((e) => e.key));

  // One-time newly generated secret displayed in this session only
  const [freshSecret, setFreshSecret] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<TestResultState | null>(null);
  const [pushSummary, setPushSummary] = useState<{ total: number; sent: number; failed: number } | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isPushing, setIsPushing] = useState(false);
  const [isClearingLogs, setIsClearingLogs] = useState(false);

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

  const loadSettings = useCallback(async () => {
    setIsLoading(true);
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch('/api/admin/webhooks', { headers, cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not load webhook settings.');
      if (data?.config) {
        setConfig(data.config);
        setEnabledInput(Boolean(data.config.enabled));
        setTargetUrlInput(data.config.targetUrl || '');
        setHeaderNameInput(data.config.headerName || 'x-webhook-secret');
        setEventsInput(
          Array.isArray(data.config.events) ? data.config.events : EVENT_OPTIONS.map((e) => e.key)
        );
      }
      setLogs(Array.isArray(data?.logs) ? data.logs : []);
      setServerVendorCount(Number(data?.vendorCount || 0));
    } catch (err: any) {
      toast({
        title: 'Load failed',
        description: err?.message || 'Unable to load webhook settings.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  }, [getAdminAuthHeaders, toast]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const handleCopy = useCallback(
    async (text: string, id: string, label: string = 'Copied') => {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedId(id);
        toast({ title: `${label} copied`, description: 'Paste it inside your Agent Website code.' });
        setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2000);
      } catch {
        toast({
          title: 'Copy failed',
          description: 'Please select the code and copy manually.',
          variant: 'destructive',
        });
      }
    },
    [toast]
  );

  const toggleEvent = (key: WebhookEventKey) => {
    setEventsInput((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch('/api/admin/webhooks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          action: 'save_config',
          enabled: enabledInput,
          targetUrl: targetUrlInput.trim(),
          headerName: headerNameInput.trim() || 'x-webhook-secret',
          events: eventsInput,
          customSecret: customSecretInput.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not save webhook settings.');
      setConfig(data.config);
      setCustomSecretInput('');
      toast({
        title: 'Webhook settings saved',
        description: data.config.enabled
          ? 'Vendor profile updates will now push automatically.'
          : 'Settings saved (webhook currently paused).',
      });
    } catch (err: any) {
      toast({
        title: 'Save failed',
        description: err?.message || 'Check your HTTPS webhook URL and try again.',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleGenerateSecret = async () => {
    setIsGenerating(true);
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch('/api/admin/webhooks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ action: 'generate_secret' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not generate webhook secret.');
      setConfig(data.config);
      setFreshSecret(data.generatedSecret || null);
      toast({
        title: 'New signing secret generated',
        description: 'Copy this secret now and save it as AGENT_WEBHOOK_SECRET on your other website.',
      });
    } catch (err: any) {
      toast({
        title: 'Generation failed',
        description: err?.message || 'Could not generate secret.',
        variant: 'destructive',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleClearSecret = async () => {
    setIsSaving(true);
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch('/api/admin/webhooks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          action: 'save_config',
          enabled: enabledInput,
          targetUrl: targetUrlInput.trim(),
          headerName: headerNameInput.trim() || 'x-webhook-secret',
          events: eventsInput,
          clearSecret: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not clear secret.');
      setConfig(data.config);
      setFreshSecret(null);
      toast({ title: 'Stored secret cleared' });
    } catch (err: any) {
      toast({
        title: 'Action failed',
        description: err?.message || 'Could not clear secret.',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSendTest = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch('/api/admin/webhooks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ action: 'test_webhook' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Test delivery failed.');
      setTestResult({
        ok: Boolean(data.ok),
        status: Number(data.status || 0),
        latencyMs: Number(data.latencyMs || 0),
        attempts: Number(data.attempts || 1),
        responseSnippet: String(data.responseSnippet || ''),
        error: data.error || null,
      });
      if (data.config) setConfig(data.config);
      if (Array.isArray(data.logs)) setLogs(data.logs);
      toast({
        title: data.ok ? 'Test webhook delivered' : 'Test webhook failed',
        description: data.ok
          ? `HTTP ${data.status} in ${data.latencyMs}ms`
          : data.error || `HTTP ${data.status || 'Error'}`,
        variant: data.ok ? 'default' : 'destructive',
      });
    } catch (err: any) {
      toast({
        title: 'Test failed',
        description: err?.message || 'Could not send test webhook.',
        variant: 'destructive',
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handlePushAllVendors = async () => {
    setIsPushing(true);
    setPushSummary(null);
    try {
      const headers = await getAdminAuthHeaders();
      const compactVendors = (vendors || []).slice(0, 200).map((v) => ({
        vendorId: v.uid || v.id || v.vendorId,
        referralId: v.referralId || v.referredByCode || v.referId || '',
        agentName: v.agentName || '',
        vendorName: v.displayName || v.businessName || v.shopName || '',
        ownerName: v.ownerName || v.displayName || '',
        shopName: v.businessName || v.shopName || v.displayName || '',
        mobile: v.phone || v.mobile || v.phoneNumber || '',
        whatsapp: v.whatsapp || v.socialLinks?.whatsapp || v.phone || '',
        email: v.email || '',
        category: v.category || v.businessCategory || '',
        tagline: v.tagline || '',
        description: v.description || v.about || '',
        address: v.address || '',
        city: v.city || '',
        state: v.state || '',
        pincode: v.pincode || '',
        website: v.website || '',
        sourceWebsite: siteOrigin,
        photoUrl: v.photoUrl || v.logo || '',
        logo: v.logo || v.photoUrl || '',
        banner: v.banner || v.coverImage || '',
        slug: v.slug || v.storeSlug || '',
        hasSubscription: Boolean(v.hasSubscription || v.subscriptionStatus === 'active'),
        subscriptionStatus: v.subscriptionStatus || 'free',
        subscriptionPlan: v.subscriptionPlan || v.planName || '',
        subscriptionAmount: Number(v.subscriptionAmount || 0),
        paymentStatus: v.paymentStatus || 'pending',
        verificationStatus: v.verificationStatus || 'pending',
        kycStatus: v.kycStatus || 'pending',
        status: v.status || v.approvalStatus || 'active',
        googleRating: v.googleRating ?? null,
        googleReviewCount: v.googleReviewCount ?? null,
        googleMapsUri: v.googleMapsUri || '',
        socialLinks: v.socialLinks || {},
        updatedAt: v.updatedAt || new Date().toISOString(),
      }));

      const res = await fetch('/api/admin/webhooks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          action: 'push_all_vendors',
          vendors: compactVendors,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Bulk push failed.');
      setPushSummary({
        total: Number(data.total || 0),
        sent: Number(data.sent || 0),
        failed: Number(data.failed || 0),
      });
      if (data.config) setConfig(data.config);
      if (Array.isArray(data.logs)) setLogs(data.logs);
      toast({
        title: `Pushed ${data.sent}/${data.total} vendors`,
        description:
          data.failed > 0
            ? `${data.failed} deliveries failed. Check Delivery Logs below.`
            : 'All vendor profiles pushed to your Agent Website.',
        variant: data.failed > 0 ? 'destructive' : 'default',
      });
    } catch (err: any) {
      toast({
        title: 'Bulk push failed',
        description: err?.message || 'Save a valid HTTPS webhook URL first.',
        variant: 'destructive',
      });
    } finally {
      setIsPushing(false);
    }
  };

  const handleClearLogs = async () => {
    setIsClearingLogs(true);
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch('/api/admin/webhooks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ action: 'clear_logs' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not clear logs.');
      setLogs([]);
      toast({ title: 'Delivery logs cleared' });
    } catch (err: any) {
      toast({
        title: 'Failed to clear logs',
        description: err?.message || 'Try again.',
        variant: 'destructive',
      });
    } finally {
      setIsClearingLogs(false);
    }
  };

  const activeHeaderName = (headerNameInput.trim() || 'x-webhook-secret').toLowerCase();
  const displaySecretPlaceholder = freshSecret || 'YOUR_AGENT_WEBHOOK_SECRET';
  const totalVendorPool = Math.max(serverVendorCount, vendors.length);

  // Ready-to-copy code blocks for the OTHER website (Agent Dashboard -> My Vendors)
  const nextjsReceiverCode = useMemo(
    () => `// File: app/api/agent/vendor-webhook/route.ts
// Env var on Agent Website: AGENT_WEBHOOK_SECRET=${displaySecretPlaceholder}
import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';

// Replace with your real database (MongoDB / Prisma / Firestore / Supabase)
const vendorStore = new Map<string, any>();

function verifySignature(rawBody: string, timestamp: string, signature: string, secret: string) {
  if (!secret || !timestamp || !signature.startsWith('sha256=')) return false;

  // Replay protection: reject requests older than 5 minutes
  const nowSec = Math.floor(Date.now() / 1000);
  const tsNum = Number(timestamp);
  if (!Number.isFinite(tsNum) || Math.abs(nowSec - tsNum) > 300) return false;

  const expected =
    'sha256=' +
    crypto.createHmac('sha256', secret).update(\`\${timestamp}.\${rawBody}\`).digest('hex');

  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  const secret = process.env.AGENT_WEBHOOK_SECRET || '';
  const rawBody = await req.text();
  const timestamp = req.headers.get('x-webhook-timestamp') || '';
  const signature = req.headers.get('x-webhook-signature') || '';
  const headerSecret = req.headers.get('${activeHeaderName}') || '';

  const isValidSig = verifySignature(rawBody, timestamp, signature, secret);
  const isValidHeader =
    Boolean(secret) &&
    headerSecret.length === secret.length &&
    crypto.timingSafeEqual(Buffer.from(headerSecret), Buffer.from(secret));

  if (!isValidSig && !isValidHeader) {
    return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
  }

  let body: any;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const vendor = body?.vendor;
  if (!vendor?.vendorId) {
    return NextResponse.json({ error: 'Missing vendorId' }, { status: 400 });
  }

  // Upsert into your DB keyed by vendorId (and linked to vendor.referralId)
  vendorStore.set(vendor.vendorId, {
    ...vendor,
    event: body.event,
    syncedAt: new Date().toISOString(),
  });

  return NextResponse.json({
    ok: true,
    savedVendorId: vendor.vendorId,
    referralId: vendor.referralId,
  });
}

// Optional GET endpoint so Agent Dashboard -> My Vendors can load saved vendors
export async function GET(req: NextRequest) {
  const referId = (req.nextUrl.searchParams.get('referId') || '').trim().toUpperCase();
  const all = Array.from(vendorStore.values());
  const filtered = referId
    ? all.filter((v) => String(v.referralId || '').toUpperCase() === referId)
    : all;

  return NextResponse.json({ ok: true, count: filtered.length, vendors: filtered });
}`,
    [activeHeaderName, displaySecretPlaceholder]
  );

  const agentMyVendorsPageCode = useMemo(
    () => `// File: app/agent/my-vendors/page.tsx
// Shows all synced Vendor Profiles inside the Agent Dashboard -> My Vendors
'use client';

import { useEffect, useState } from 'react';

interface SyncedVendor {
  vendorId: string;
  referralId: string;
  shopName: string;
  ownerName: string;
  mobile: string;
  email: string;
  category: string;
  city: string;
  state: string;
  address: string;
  photoUrl: string;
  website: string;
  subscriptionPlan: string;
  subscriptionStatus: string;
  verificationStatus: string;
  googleRating: number | null;
  updatedAt: string;
}

export default function AgentMyVendorsPage() {
  // Replace with logged-in Agent's actual referral code from your auth session
  const [referId, setReferId] = useState('REF-DEMO');
  const [vendors, setVendors] = useState<SyncedVendor[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const qs = referId.trim() ? \`?referId=\${encodeURIComponent(referId.trim())}\` : '';
    fetch(\`/api/agent/vendor-webhook\${qs}\`)
      .then((res) => res.json())
      .then((data) => setVendors(Array.isArray(data.vendors) ? data.vendors : []))
      .catch(() => setVendors([]))
      .finally(() => setLoading(false));
  }, [referId]);

  return (
    <div className="p-6 space-y-5 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">My Vendors</h1>
          <p className="text-sm text-slate-500">Live vendor profiles synced via Webhook</p>
        </div>
        <input
          value={referId}
          onChange={(e) => setReferId(e.target.value)}
          placeholder="Agent Refer Code (e.g. REF-1234)"
          className="px-3 py-2 border rounded-lg text-sm"
        />
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading your vendors...</p>
      ) : vendors.length === 0 ? (
        <p className="text-sm text-slate-500">No vendors found for this Referral ID yet.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {vendors.map((v) => (
            <div key={v.vendorId} className="rounded-xl border bg-white p-4 shadow-sm space-y-2">
              <div className="flex items-center gap-3">
                {v.photoUrl ? (
                  <img
                    src={v.photoUrl}
                    alt={v.shopName}
                    className="w-12 h-12 rounded-lg object-cover border"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-lg bg-sky-100 flex items-center justify-center font-bold text-sky-700">
                    {(v.shopName || 'V').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <h2 className="font-semibold truncate">{v.shopName}</h2>
                  <p className="text-xs text-slate-500 truncate">{v.category}</p>
                </div>
              </div>

              <div className="text-xs text-slate-600 space-y-1">
                <p>Owner: {v.ownerName}</p>
                <p>Mobile: {v.mobile}</p>
                <p>Location: {[v.city, v.state].filter(Boolean).join(', ') || v.address}</p>
                <p>Plan: {v.subscriptionPlan || v.subscriptionStatus}</p>
                {v.googleRating ? <p>Rating: {v.googleRating} / 5</p> : null}
              </div>

              <div className="flex items-center justify-between pt-2 border-t text-xs">
                <span className="font-medium text-emerald-700">
                  {v.verificationStatus === 'verified' ? 'Verified' : 'Pending'}
                </span>
                {v.website ? (
                  <a
                    href={v.website}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sky-600 hover:underline font-medium"
                  >
                    Open Shop
                  </a>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}`,
    []
  );

  const expressCode = useMemo(
    () => `// Express / Node.js Receiver (server.js)
// Env: AGENT_WEBHOOK_SECRET=${displaySecretPlaceholder}
const crypto = require('crypto');
const express = require('express');
const app = express();

// Keep rawBody so HMAC signature verification matches exactly
app.use(express.json({
  verify: (req, _res, buf) => { req.rawBody = buf.toString('utf8'); }
}));

const vendorStore = new Map();

function verifyWebhook(req, secret) {
  const ts = String(req.headers['x-webhook-timestamp'] || '');
  const sig = String(req.headers['x-webhook-signature'] || '');
  const nowSec = Math.floor(Date.now() / 1000);
  if (!secret || !ts || !sig.startsWith('sha256=')) return false;
  if (Math.abs(nowSec - Number(ts)) > 300) return false;

  const expected = 'sha256=' + crypto
    .createHmac('sha256', secret)
    .update(ts + '.' + req.rawBody)
    .digest('hex');

  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

app.post('/api/agent/vendor-webhook', (req, res) => {
  const secret = process.env.AGENT_WEBHOOK_SECRET || '';
  if (!verifyWebhook(req, secret)) {
    return res.status(401).json({ error: 'Invalid webhook signature' });
  }

  const vendor = req.body && req.body.vendor;
  if (!vendor || !vendor.vendorId) {
    return res.status(400).json({ error: 'Missing vendorId' });
  }

  // Save/update vendor in your database so it appears in Agent -> My Vendors
  vendorStore.set(vendor.vendorId, { ...vendor, syncedAt: new Date().toISOString() });
  res.json({ ok: true, vendorId: vendor.vendorId });
});

app.get('/api/agent/my-vendors', (req, res) => {
  const referId = String(req.query.referId || '').trim().toUpperCase();
  const list = Array.from(vendorStore.values()).filter(
    (v) => !referId || String(v.referralId || '').toUpperCase() === referId
  );
  res.json({ ok: true, count: list.length, vendors: list });
});

app.listen(4000, () => console.log('Agent Webhook Receiver listening on :4000'));`,
    [displaySecretPlaceholder]
  );

  const pullApiCode = useMemo(
    () => `// Direct Pull API from your Agent Website backend (fallback or initial load)
// Endpoint: GET ${siteOrigin}/api/agent/my-vendors?referId=REF-XXXX
// Generate an API Key inside Admin -> Vendor Export API or Referral settings

export async function fetchMyVendorsFromMainSite(referId: string) {
  const apiKey = process.env.MAIN_SITE_API_KEY || '';
  const url = \`${siteOrigin}/api/agent/my-vendors?referId=\${encodeURIComponent(referId)}\`;

  const res = await fetch(url, {
    method: 'GET',
    headers: {
      'x-api-key': apiKey,
      'x-webhook-secret': apiKey,
    },
    cache: 'no-store',
  });

  if (!res.ok) throw new Error('Failed to fetch vendors: ' + res.status);
  return res.json(); // { success, count, vendors: [...] }
}`,
    [siteOrigin]
  );

  const samplePayloadJson = useMemo(
    () =>
      JSON.stringify(
        {
          eventId: 'evt_8f2a9c1b4d3e',
          event: 'vendor.profile_updated',
          sentAt: new Date().toISOString(),
          source: 'digital-my-business',
          vendor: {
            vendorId: 'vendor_uid_123',
            referralId: 'REF-DEMO',
            agentName: 'Demo Agent',
            vendorName: 'Royal Mehandi Studio',
            ownerName: 'Pramod Kumar',
            shopName: 'Royal Mehandi Studio',
            mobile: '9876543210',
            whatsapp: '9876543210',
            email: 'demo@example.com',
            category: 'Bridal & Mehandi Artist',
            tagline: 'Trusted Bridal & Event Specialist',
            address: 'Main Market Road, Near City Mall',
            city: 'Jaipur',
            state: 'Rajasthan',
            pincode: '302001',
            website: `${siteOrigin}/shop/demo`,
            photoUrl: `${siteOrigin}/shop-logo.png`,
            hasSubscription: true,
            subscriptionStatus: 'active',
            subscriptionPlan: 'Pro Business',
            subscriptionAmount: 999,
            paymentStatus: 'paid',
            verificationStatus: 'verified',
            status: 'active',
            googleRating: 4.9,
            googleReviewCount: 128,
            updatedAt: new Date().toISOString(),
          },
        },
        null,
        2
      ),
    [siteOrigin]
  );

  const renderCodeCard = (id: string, title: string, subtitle: string, code: string) => (
    <div className="rounded-xl border border-slate-700/80 bg-slate-950 text-slate-100 overflow-hidden shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-900 border-b border-slate-800">
        <div>
          <p className="text-xs font-bold text-slate-100">{title}</p>
          <p className="text-[11px] text-slate-400">{subtitle}</p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => handleCopy(code, id, title)}
          className="h-8 gap-1.5 border-slate-700 bg-slate-800 text-slate-100 hover:bg-slate-700 hover:text-white text-xs"
        >
          {copiedId === id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          {copiedId === id ? 'Copied' : 'Copy Code'}
        </Button>
      </div>
      <pre className="p-4 text-[11.5px] leading-relaxed overflow-x-auto max-h-[420px] font-mono text-sky-100 whitespace-pre">
        {code}
      </pre>
    </div>
  );

  return (
    <div className="space-y-6 pb-10">
      {/* Header Banner */}
      <Card className="p-5 sm:p-6 bg-gradient-to-br from-slate-900 via-slate-900 to-sky-950 border-slate-700/80 text-white shadow-lg">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300">
                <Webhook className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-black tracking-tight">
                  Webhook Settings &amp; Agent My Vendors Sync
                </h1>
                <p className="text-xs sm:text-sm text-slate-300">
                  Push vendor profile updates automatically to your other website&apos;s Agent Dashboard → My Vendors.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge
              className={cn(
                'px-2.5 py-1 text-xs font-semibold border',
                config.enabled && config.targetUrl
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40'
                  : 'bg-amber-500/15 text-amber-300 border-amber-400/40'
              )}
            >
              {config.enabled && config.targetUrl ? 'Webhook Active' : 'Paused / Setup Needed'}
            </Badge>
            <Button
              size="sm"
              variant="outline"
              onClick={loadSettings}
              disabled={isLoading}
              className="h-8 gap-1.5 border-slate-600 bg-slate-800/80 text-slate-100 hover:bg-slate-700"
            >
              <RefreshCw className={cn('w-3.5 h-3.5', isLoading && 'animate-spin')} />
              Refresh
            </Button>
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
          <div className="rounded-xl bg-slate-800/70 border border-slate-700/80 p-3">
            <p className="text-[11px] font-medium text-slate-400">Status</p>
            <p className="text-base font-bold text-white mt-0.5">
              {config.enabled && config.targetUrl ? 'Live Auto-Push' : 'Paused'}
            </p>
          </div>
          <div className="rounded-xl bg-slate-800/70 border border-slate-700/80 p-3">
            <p className="text-[11px] font-medium text-slate-400">Vendors Available</p>
            <p className="text-base font-bold text-sky-300 mt-0.5">{totalVendorPool}</p>
          </div>
          <div className="rounded-xl bg-slate-800/70 border border-slate-700/80 p-3">
            <p className="text-[11px] font-medium text-slate-400">Signing Secret</p>
            <p className="text-base font-bold text-emerald-300 mt-0.5">
              {config.hasSecret ? config.secretPrefix || 'Configured' : 'Not Set'}
            </p>
          </div>
          <div className="rounded-xl bg-slate-800/70 border border-slate-700/80 p-3">
            <p className="text-[11px] font-medium text-slate-400">Last Delivery</p>
            <p className="text-base font-bold text-white mt-0.5">
              {config.lastDeliveryStatus
                ? `HTTP ${config.lastDeliveryStatus} (${config.lastDeliveryOk ? 'OK' : 'Fail'})`
                : 'No sends yet'}
            </p>
          </div>
        </div>
      </Card>

      {/* Configuration Card */}
      <Card className="p-5 sm:p-6 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-sky-500" />
              Webhook Endpoint Configuration
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Only secure HTTPS URLs are allowed. Payloads are signed with HMAC-SHA256 for safe delivery.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Label htmlFor="webhook-enabled" className="text-xs font-semibold">
              {enabledInput ? 'Enabled' : 'Disabled'}
            </Label>
            <Switch
              id="webhook-enabled"
              checked={enabledInput}
              onCheckedChange={setEnabledInput}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2 space-y-1.5">
            <Label htmlFor="webhook-url" className="text-xs font-semibold">
              Target Webhook URL (Other Website Receiver Endpoint)
            </Label>
            <Input
              id="webhook-url"
              type="url"
              value={targetUrlInput}
              onChange={(e) => setTargetUrlInput(e.target.value)}
              placeholder="https://your-agent-website.com/api/agent/vendor-webhook"
              className="font-mono text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="webhook-header" className="text-xs font-semibold">
              Secret Header Name
            </Label>
            <Input
              id="webhook-header"
              value={headerNameInput}
              onChange={(e) => setHeaderNameInput(e.target.value)}
              placeholder="x-webhook-secret"
              className="font-mono text-xs"
            />
          </div>
        </div>

        {/* Secret Key Controls */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-amber-500" />
                Webhook Signing Secret
              </p>
              <p className="text-[11px] text-muted-foreground">
                {config.secretSource === 'env'
                  ? 'Active secret is loaded from server environment variable (AGENT_WEBHOOK_SECRET).'
                  : config.hasSecret
                    ? `Active secret: ${config.secretPrefix} (stored securely on server)`
                    : 'No signing secret set yet. Generate one for verified HMAC-SHA256 signatures.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={handleGenerateSecret}
                disabled={isGenerating}
                className="h-8 gap-1.5 text-xs"
              >
                {isGenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <KeyRound className="w-3.5 h-3.5" />}
                {config.hasSecret ? 'Rotate Secret' : 'Generate Secret'}
              </Button>
              {config.secretSource === 'stored' && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={handleClearSecret}
                  disabled={isSaving}
                  className="h-8 text-xs text-rose-500 hover:text-rose-600 hover:bg-rose-500/10"
                >
                  Clear
                </Button>
              )}
            </div>
          </div>

          {freshSecret && (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                  Copy this secret now — it will not be shown again after you leave this page:
                </p>
                <p className="text-xs font-mono break-all text-slate-900 dark:text-emerald-100 mt-1">
                  {freshSecret}
                </p>
              </div>
              <Button
                size="sm"
                onClick={() => handleCopy(freshSecret, 'fresh-secret', 'Webhook Secret')}
                className="h-8 gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs shrink-0"
              >
                {copiedId === 'fresh-secret' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                Copy Secret
              </Button>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="custom-secret" className="text-[11px] text-muted-foreground">
              Or paste a custom secret (leave blank to keep current secret)
            </Label>
            <Input
              id="custom-secret"
              type="password"
              value={customSecretInput}
              onChange={(e) => setCustomSecretInput(e.target.value)}
              placeholder="Paste existing secret from your other website (min 8 chars)"
              className="font-mono text-xs"
            />
          </div>
        </div>

        {/* Event Checkboxes */}
        <div className="space-y-2.5">
          <Label className="text-xs font-bold">Trigger Events</Label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {EVENT_OPTIONS.map((opt) => {
              const checked = eventsInput.includes(opt.key);
              return (
                <label
                  key={opt.key}
                  className={cn(
                    'flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors',
                    checked
                      ? 'border-sky-400/70 bg-sky-50/70 dark:bg-sky-950/30'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  )}
                >
                  <Checkbox
                    checked={checked}
                    onCheckedChange={() => toggleEvent(opt.key)}
                    className="mt-0.5"
                  />
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold">{opt.label}</p>
                    <p className="text-[11px] text-muted-foreground">{opt.desc}</p>
                    <p className="text-[10px] font-mono text-sky-600 dark:text-sky-400">{opt.key}</p>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
          <Button
            onClick={handleSave}
            disabled={isSaving}
            className="gap-1.5 bg-sky-600 hover:bg-sky-700 text-white"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save Webhook Settings
          </Button>
          <Button
            variant="outline"
            onClick={handleSendTest}
            disabled={isTesting || !config.targetUrl}
            className="gap-1.5"
          >
            {isTesting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Send Test Webhook
          </Button>
          <Button
            variant="secondary"
            onClick={handlePushAllVendors}
            disabled={isPushing || !config.targetUrl}
            className="gap-1.5"
          >
            {isPushing ? <Loader2 className="w-4 h-4 animate-spin" /> : <UploadCloud className="w-4 h-4" />}
            Push All Vendors Now ({totalVendorPool})
          </Button>
        </div>

        {/* Test Result / Bulk Summary */}
        {testResult && (
          <div
            className={cn(
              'rounded-xl border p-4 text-xs space-y-1.5',
              testResult.ok
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-900 dark:text-rose-100'
            )}
          >
            <div className="flex items-center gap-2 font-bold">
              {testResult.ok ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-500" />
              )}
              <span>
                {testResult.ok ? 'Test Delivered Successfully' : 'Test Delivery Failed'} — HTTP{' '}
                {testResult.status || 'ERR'} ({testResult.latencyMs}ms, {testResult.attempts} attempt
                {testResult.attempts > 1 ? 's' : ''})
              </span>
            </div>
            {testResult.error && <p className="text-rose-600 dark:text-rose-300">{testResult.error}</p>}
            {testResult.responseSnippet && (
              <p className="font-mono text-[11px] bg-black/10 dark:bg-black/30 rounded p-2 break-all">
                {testResult.responseSnippet}
              </p>
            )}
          </div>
        )}

        {pushSummary && (
          <div className="rounded-xl border border-sky-500/40 bg-sky-500/10 p-3 text-xs font-medium flex flex-wrap items-center gap-3">
            <span>Bulk Sync Finished:</span>
            <Badge className="bg-emerald-600 text-white">{pushSummary.sent} Sent</Badge>
            <Badge variant={pushSummary.failed > 0 ? 'destructive' : 'secondary'}>
              {pushSummary.failed} Failed
            </Badge>
            <span className="text-muted-foreground">Total processed: {pushSummary.total}</span>
          </div>
        )}
      </Card>

      {/* Copy-Paste Integration Code Hub */}
      <Card className="p-5 sm:p-6 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-4">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Code2 className="w-5 h-5 text-sky-500" />
            Ready-to-Paste Code for Other Website (Agent Dashboard → My Vendors)
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Copy these snippets directly into your second website so every vendor profile automatically appears in each agent&apos;s My Vendors section.
          </p>
        </div>

        <Tabs defaultValue="nextjs" className="w-full space-y-4">
          <TabsList className="flex flex-wrap h-auto gap-1.5 bg-slate-100 dark:bg-slate-800/80 p-1.5 rounded-xl">
            <TabsTrigger value="nextjs" className="text-xs gap-1.5">
              <LayoutDashboard className="w-3.5 h-3.5" />
              Next.js + My Vendors UI
            </TabsTrigger>
            <TabsTrigger value="express" className="text-xs gap-1.5">
              <Terminal className="w-3.5 h-3.5" />
              Node.js / Express
            </TabsTrigger>
            <TabsTrigger value="pull" className="text-xs gap-1.5">
              <RefreshCw className="w-3.5 h-3.5" />
              Direct Pull API
            </TabsTrigger>
            <TabsTrigger value="payload" className="text-xs gap-1.5">
              <Braces className="w-3.5 h-3.5" />
              JSON Payload
            </TabsTrigger>
          </TabsList>

          <TabsContent value="nextjs" className="space-y-4 mt-0">
            {renderCodeCard(
              'nextjs-receiver',
              '1. Webhook Receiver Route (app/api/agent/vendor-webhook/route.ts)',
              'Verifies HMAC-SHA256 signature & replay timestamp, stores vendor by vendorId + referralId.',
              nextjsReceiverCode
            )}
            {renderCodeCard(
              'nextjs-ui',
              '2. Agent Dashboard → My Vendors Page (app/agent/my-vendors/page.tsx)',
              'Displays synced vendor profile cards filtered by the logged-in agent referral code.',
              agentMyVendorsPageCode
            )}
          </TabsContent>

          <TabsContent value="express" className="mt-0">
            {renderCodeCard(
              'express-receiver',
              'Node.js / Express Webhook Receiver (server.js)',
              'Drop-in Express receiver with timing-safe signature check and GET /api/agent/my-vendors.',
              expressCode
            )}
          </TabsContent>

          <TabsContent value="pull" className="mt-0">
            {renderCodeCard(
              'pull-api',
              'Direct Pull API Helper (GET /api/agent/my-vendors)',
              'Use this helper if your Agent Dashboard prefers pulling vendors on demand with an API key.',
              pullApiCode
            )}
          </TabsContent>

          <TabsContent value="payload" className="mt-0">
            {renderCodeCard(
              'payload-json',
              'Outbound Webhook JSON Payload Sample',
              `Signed with x-webhook-signature (HMAC-SHA256), x-webhook-timestamp, and ${activeHeaderName}.`,
              samplePayloadJson
            )}
          </TabsContent>
        </Tabs>
      </Card>

      {/* Delivery Logs */}
      <Card className="p-5 sm:p-6 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold flex items-center gap-2">
              <Clock className="w-4 h-4 text-sky-500" />
              Recent Webhook Delivery Logs ({logs.length})
            </h2>
            <p className="text-xs text-muted-foreground">
              Latest outbound webhook attempts to your Agent Website receiver.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={loadSettings} disabled={isLoading} className="h-8 text-xs gap-1.5">
              <RefreshCw className={cn('w-3.5 h-3.5', isLoading && 'animate-spin')} />
              Refresh
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={handleClearLogs}
              disabled={isClearingLogs || logs.length === 0}
              className="h-8 text-xs gap-1.5 text-rose-500 hover:text-rose-600 hover:bg-rose-500/10"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Logs
            </Button>
          </div>
        </div>

        {logs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-muted-foreground">
            No webhook deliveries recorded yet. Save your HTTPS URL and click &ldquo;Send Test Webhook&rdquo;.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-muted-foreground">
                  <th className="py-2 pr-3 font-semibold">Time</th>
                  <th className="py-2 pr-3 font-semibold">Event</th>
                  <th className="py-2 pr-3 font-semibold">Vendor</th>
                  <th className="py-2 pr-3 font-semibold">Refer ID</th>
                  <th className="py-2 pr-3 font-semibold">Result</th>
                  <th className="py-2 pr-3 font-semibold">Latency</th>
                  <th className="py-2 font-semibold">Details</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id} className="border-b border-slate-100 dark:border-slate-800/60 align-top">
                    <td className="py-2.5 pr-3 whitespace-nowrap text-muted-foreground">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] whitespace-nowrap">{log.event}</td>
                    <td className="py-2.5 pr-3 font-medium">{log.vendorName || log.vendorId}</td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] whitespace-nowrap">
                      {log.referralId || '—'}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <Badge
                        className={cn(
                          'text-[10px] font-semibold',
                          log.ok
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        )}
                      >
                        {log.ok ? `OK ${log.status}` : `FAIL ${log.status || 'ERR'}`}
                      </Badge>
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap text-muted-foreground">
                      {log.latencyMs}ms
                    </td>
                    <td className="py-2.5 max-w-[260px] truncate text-muted-foreground" title={log.error || log.responseSnippet}>
                      {log.error || log.responseSnippet || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
