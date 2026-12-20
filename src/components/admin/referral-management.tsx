'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Globe,
  Link2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RefreshCw,
  Search,
  Download,
  Users,
  Store,
  Clock,
  CreditCard,
  IndianRupee,
  Wallet,
  ShieldCheck,
  Activity,
  RotateCcw,
  ExternalLink,
  Copy,
  Save,
  Loader2,
  Eye,
  Building2,
  Phone,
  Mail,
  MapPin,
  FileText,
  History,
  Power,
  KeyRound,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy, limit } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import {
  computeAgentReferralStats,
  isVendorSubscribed,
  type ExternalWebsiteConnection,
  type ReferralSyncLog,
  type ReferredVendorRecord,
} from '@/lib/referral-types';

type VendorFilterKey =
  | 'all'
  | 'joined'
  | 'pending'
  | 'verified'
  | 'with_subscription'
  | 'without_subscription';

interface SecretFlags {
  hasInboundApiKey: boolean;
  hasInboundWebhookSecret: boolean;
  hasOutboundApiKey: boolean;
  hasOutboundWebhookSecret: boolean;
}

function formatDateDisplay(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function ReferralManagement() {
  const { firestore, auth, areServicesAvailable } = useFirebase();
  const { toast } = useToast();

  // Tabs
  const [activeTab, setActiveTab] = useState<'connections' | 'vendors' | 'logs'>('connections');

  // Connection Config State
  const [configLoading, setConfigLoading] = useState(true);
  const [configSaving, setConfigSaving] = useState(false);
  const [testingConn, setTestingConn] = useState(false);
  const [retryingLogId, setRetryingLogId] = useState<string | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [connConfig, setConnConfig] = useState<ExternalWebsiteConnection>({
    id: 'primary',
    websiteName: 'Dukaango.com',
    websiteUrl: 'https://dukaango.com',
    apiBaseUrl: 'https://ais-dev-6tw4f3thasmq275huwygg6-251363069032.asia-southeast1.run.app',
    enabled: true,
    connectionStatus: 'untested',
    apiConnectionStatus: 'untested',
    webhookAuthStatus: 'untested',
    lastSuccessfulSyncAt: null,
    lastFailedSyncAt: null,
    lastErrorMessage: null,
    defaultCommission: 250,
  });
  const [secretFlags, setSecretFlags] = useState<SecretFlags>({
    hasInboundApiKey: false,
    hasInboundWebhookSecret: false,
    hasOutboundApiKey: false,
    hasOutboundWebhookSecret: false,
  });
  const [testCode, setTestCode] = useState('REF-SUP884');
  const [lastTestOutput, setLastTestOutput] = useState<{
    ok: boolean;
    httpStatus?: number;
    latencyMs?: number;
    message: string;
  } | null>(null);

  // Vendor & Agent Directory Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [vendorFilter, setVendorFilter] = useState<VendorFilterKey>('all');
  const [selectedAgentId, setSelectedAgentId] = useState<string>('all');
  const [selectedVendor, setSelectedVendor] = useState<ReferredVendorRecord | null>(null);

  // Log Filter
  const [logStatusFilter, setLogStatusFilter] = useState<'all' | 'failed' | 'success'>('all');

  // --- REAL-TIME FIRESTORE COLLECTIONS ---
  const referredVendorsQuery = useMemoFirebase(() => {
    if (!firestore || !areServicesAvailable) return null;
    return query(collection(firestore, 'referred_vendors'), limit(500));
  }, [firestore, areServicesAvailable]);

  const agentsQuery = useMemoFirebase(() => {
    if (!firestore || !areServicesAvailable) return null;
    return query(collection(firestore, 'sena_members'), limit(500));
  }, [firestore, areServicesAvailable]);

  const syncLogsQuery = useMemoFirebase(() => {
    if (!firestore || !areServicesAvailable) return null;
    return query(collection(firestore, 'referral_sync_logs'), orderBy('createdAt', 'desc'), limit(100));
  }, [firestore, areServicesAvailable]);

  const localUsersQuery = useMemoFirebase(() => {
    if (!firestore || !areServicesAvailable) return null;
    return query(collection(firestore, 'users'), limit(500));
  }, [firestore, areServicesAvailable]);

  const { data: referredVendorsRaw, isLoading: isVendorsLoading } = useCollection(referredVendorsQuery);
  const { data: agentsRaw, isLoading: isAgentsLoading } = useCollection(agentsQuery);
  const { data: syncLogsRaw, isLoading: isLogsLoading } = useCollection(syncLogsQuery);
  const { data: localUsersRaw } = useCollection(localUsersQuery);

  const referredVendors = useMemo<ReferredVendorRecord[]>(() => {
    const list = (referredVendorsRaw || []) as ReferredVendorRecord[];
    return [...list].sort((a, b) =>
      String(b.lastSyncDate || b.registrationDate || '').localeCompare(
        String(a.lastSyncDate || a.registrationDate || '')
      )
    );
  }, [referredVendorsRaw]);

  const syncLogs = useMemo<ReferralSyncLog[]>(() => {
    return (syncLogsRaw || []) as ReferralSyncLog[];
  }, [syncLogsRaw]);

  // Local vendors on this website that joined using an external Agent Referral ID
  const localReferredUsers = useMemo(() => {
    return (localUsersRaw || []).filter((u: any) => Boolean(u.agentReferralId));
  }, [localUsersRaw]);

  // Load External Connection Config via Admin-authenticated API
  const fetchConfig = useCallback(async () => {
    if (!auth?.currentUser) {
      setConfigLoading(false);
      setConfigError('Sign in with an Admin account to manage live External Website Connection settings.');
      return;
    }
    setConfigLoading(true);
    setConfigError(null);
    try {
      const idToken = await auth.currentUser.getIdToken();
      const res = await fetch('/api/external-referral/config', {
        method: 'GET',
        headers: { Authorization: `Bearer ${idToken}` },
        cache: 'no-store',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setConfigError(data.error || `Unable to load configuration (HTTP ${res.status}).`);
      } else {
        if (data.config) setConnConfig(data.config);
        if (data.secrets) setSecretFlags(data.secrets);
      }
    } catch (err: any) {
      setConfigError(err?.message || 'Failed to load external website connection settings.');
    } finally {
      setConfigLoading(false);
    }
  }, [auth]);

  useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  const handleSaveConfig = async (overrides?: Partial<ExternalWebsiteConnection>) => {
    if (!auth?.currentUser) {
      toast({ variant: 'destructive', title: 'Admin Sign-In Required', description: 'Please sign in as an Admin to save settings.' });
      return;
    }
    setConfigSaving(true);
    try {
      const next = { ...connConfig, ...overrides };
      const idToken = await auth.currentUser.getIdToken();
      const res = await fetch('/api/external-referral/config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          websiteName: next.websiteName,
          websiteUrl: next.websiteUrl,
          apiBaseUrl: next.apiBaseUrl,
          enabled: next.enabled,
          defaultCommission: Number(next.defaultCommission || 0),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          variant: 'destructive',
          title: 'Save Failed',
          description: data.error || 'Please check that URLs use valid HTTPS domains.',
        });
        return;
      }
      if (data.config) setConnConfig(data.config);
      if (data.secrets) setSecretFlags(data.secrets);
      toast({
        title: 'External Connection Saved ✓',
        description: `${next.websiteName} sync is now ${next.enabled ? 'ENABLED' : 'DISABLED'}.`,
      });
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Save Error', description: err?.message || 'Could not save settings.' });
    } finally {
      setConfigSaving(false);
    }
  };

  const handleTestConnection = async () => {
    if (!auth?.currentUser) {
      toast({ variant: 'destructive', title: 'Admin Sign-In Required', description: 'Please sign in as an Admin to test API connectivity.' });
      return;
    }
    setTestingConn(true);
    setLastTestOutput(null);
    try {
      const idToken = await auth.currentUser.getIdToken();
      const res = await fetch('/api/external-referral/test-connection', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          apiBaseUrl: connConfig.apiBaseUrl,
          testReferralCode: testCode || 'REF-PING',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (data.config) setConnConfig(data.config);
      if (data.ok) {
        setLastTestOutput({
          ok: true,
          httpStatus: data.httpStatus,
          latencyMs: data.latencyMs,
          message: `External API reachable (HTTP ${data.httpStatus} in ${data.latencyMs}ms).`,
        });
        toast({ title: 'API Connection Verified ✓', description: `Reached external server in ${data.latencyMs}ms.` });
      } else {
        const msg =
          data.config?.lastErrorMessage ||
          data.error ||
          `External endpoint returned HTTP ${data.httpStatus || 'error'}.`;
        setLastTestOutput({
          ok: false,
          httpStatus: data.httpStatus,
          latencyMs: data.latencyMs,
          message: msg,
        });
        toast({ variant: 'destructive', title: 'Connection Test Failed', description: msg });
      }
    } catch (err: any) {
      const msg = err?.message || 'Network error while testing connection.';
      setLastTestOutput({ ok: false, message: msg });
      toast({ variant: 'destructive', title: 'Connection Test Error', description: msg });
    } finally {
      setTestingConn(false);
    }
  };

  const handleRetryLog = async (logId: string) => {
    if (!auth?.currentUser) {
      toast({ variant: 'destructive', title: 'Admin Sign-In Required', description: 'Sign in as an Admin to retry failed syncs.' });
      return;
    }
    setRetryingLogId(logId);
    try {
      const idToken = await auth.currentUser.getIdToken();
      const res = await fetch('/api/external-referral/retry-sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ logId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        toast({ title: 'Manual Retry Succeeded ✓', description: `Sync log ${logId} replayed successfully.` });
      } else {
        toast({
          variant: 'destructive',
          title: 'Retry Failed',
          description: data.error || 'Target server rejected or could not complete retry.',
        });
      }
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Retry Error', description: err?.message || 'Retry request failed.' });
    } finally {
      setRetryingLogId(null);
    }
  };

  // --- AGGREGATED STATS & DIRECTORY ---
  const globalStats = useMemo(() => computeAgentReferralStats(referredVendors), [referredVendors]);

  const agentSummaries = useMemo(() => {
    const map = new Map<
      string,
      {
        agentId: string;
        agentName: string;
        referralId: string;
        role: string;
        phone: string;
        vendors: ReferredVendorRecord[];
      }
    >();

    for (const a of agentsRaw || []) {
      const id = String(a.id || a.uid || '');
      const referralId = String(a.referralCode || a.referralId || '').toUpperCase();
      if (!id) continue;
      map.set(id, {
        agentId: id,
        agentName: String(a.name || a.fullName || 'Unnamed Agent'),
        referralId,
        role: String(a.role || 'Agent'),
        phone: String(a.phone || a.mobile || ''),
        vendors: [],
      });
    }

    for (const v of referredVendors) {
      const existing = map.get(v.agentId);
      if (existing) {
        existing.vendors.push(v);
      } else if (v.agentId) {
        map.set(v.agentId, {
          agentId: v.agentId,
          agentName: v.agentName || 'Mapped Agent',
          referralId: v.referralId,
          role: 'Agent',
          phone: '',
          vendors: [v],
        });
      }
    }

    return Array.from(map.values())
      .map((entry) => ({
        ...entry,
        stats: computeAgentReferralStats(entry.vendors),
      }))
      .sort((a, b) => b.stats.totalReferred - a.stats.totalReferred || a.agentName.localeCompare(b.agentName));
  }, [agentsRaw, referredVendors]);

  const filteredVendors = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return referredVendors.filter((v) => {
      if (selectedAgentId !== 'all' && v.agentId !== selectedAgentId) return false;

      if (vendorFilter === 'joined' && (v.vendorJoinedStatus || 'Joined').toLowerCase() !== 'joined') return false;
      if (vendorFilter === 'pending' && (v.verificationStatus || 'Pending').toLowerCase() !== 'pending') return false;
      if (vendorFilter === 'verified' && (v.verificationStatus || '').toLowerCase() !== 'verified') return false;
      if (vendorFilter === 'with_subscription' && !isVendorSubscribed(v)) return false;
      if (vendorFilter === 'without_subscription' && isVendorSubscribed(v)) return false;

      if (!q) return true;
      return (
        (v.agentName || '').toLowerCase().includes(q) ||
        (v.referralId || '').toLowerCase().includes(q) ||
        (v.vendorName || '').toLowerCase().includes(q) ||
        (v.shopName || '').toLowerCase().includes(q) ||
        (v.mobile || '').toLowerCase().includes(q) ||
        (v.email || '').toLowerCase().includes(q) ||
        (v.sourceWebsite || '').toLowerCase().includes(q) ||
        (v.externalVendorId || '').toLowerCase().includes(q)
      );
    });
  }, [referredVendors, selectedAgentId, vendorFilter, searchTerm]);

  const filteredLogs = useMemo(() => {
    if (logStatusFilter === 'all') return syncLogs;
    return syncLogs.filter((l) => l.status === logStatusFilter);
  }, [syncLogs, logStatusFilter]);

  const failedLogCount = useMemo(
    () => syncLogs.filter((l) => l.status === 'failed').length,
    [syncLogs]
  );

  const handleExportCsv = () => {
    if (filteredVendors.length === 0) {
      toast({ title: 'No Records to Export', description: 'Adjust filters or wait for referred vendors to sync.' });
      return;
    }
    const headers = [
      'External Vendor ID',
      'Agent Name',
      'Agent ID',
      'Referral ID',
      'Vendor Owner Name',
      'Shop Name',
      'Mobile',
      'Email',
      'Category',
      'Address',
      'City',
      'State',
      'Pincode',
      'GST',
      'PAN',
      'Vendor Website',
      'Source Website',
      'Joined Status',
      'Verification Status',
      'Subscription Status',
      'Subscription Plan',
      'Subscription Amount',
      'Commission',
      'Registration Date',
      'Last Sync Date',
    ];
    const rows = filteredVendors.map((v) =>
      [
        v.externalVendorId,
        v.agentName,
        v.agentId,
        v.referralId,
        v.vendorName,
        v.shopName,
        v.mobile,
        v.email,
        v.category,
        v.address,
        v.city,
        v.state,
        v.pincode,
        v.gst,
        v.pan,
        v.website,
        v.sourceWebsite,
        v.vendorJoinedStatus,
        v.verificationStatus,
        v.subscriptionStatus,
        v.subscriptionPlan,
        v.subscriptionAmount,
        v.commission,
        v.registrationDate,
        v.lastSyncDate,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    const csvContent = [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `referred-vendors-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: 'CSV Exported ✓', description: `Exported ${filteredVendors.length} referred vendor records.` });
  };

  const copyText = (text: string, label: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
      toast({ title: `${label} Copied ✓` });
    }
  };

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';

  return (
    <div className="space-y-8 animate-in fade-in duration-500 text-left">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-border pb-6">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-blue-600 text-white rounded-2xl shadow-lg">
              <Globe className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-4xl font-black italic uppercase tracking-tight text-foreground">
                Referral Management
              </h1>
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mt-1">
                External Website Connections • Multi-Project REST Bridge • Live Sync Audit
              </p>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Badge
            className={cn(
              'px-4 py-1.5 text-[10px] font-black uppercase tracking-widest border-none',
              connConfig.enabled ? 'bg-emerald-600 text-white' : 'bg-zinc-600 text-white'
            )}
          >
            External Sync: {connConfig.enabled ? 'ENABLED' : 'DISABLED'}
          </Badge>
          <Button variant="outline" size="sm" onClick={fetchConfig} className="font-bold text-xs">
            <RefreshCw className={cn('w-3.5 h-3.5 mr-2', configLoading && 'animate-spin')} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Top 8 Live Summary Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <SummaryMetric label="Total Vendors Referred" value={globalStats.totalReferred} icon={Users} accent="text-blue-500" />
        <SummaryMetric label="Total Vendors Joined" value={globalStats.totalJoined} icon={Store} accent="text-indigo-500" />
        <SummaryMetric label="Total Vendors Verified" value={globalStats.totalVerified} icon={CheckCircle2} accent="text-emerald-500" />
        <SummaryMetric label="Pending Verification" value={globalStats.totalPendingVerification} icon={Clock} accent="text-amber-500" />
        <SummaryMetric label="With Subscription" value={globalStats.totalWithSubscription} icon={CreditCard} accent="text-purple-500" />
        <SummaryMetric label="Without Subscription" value={globalStats.totalWithoutSubscription} icon={AlertTriangle} accent="text-slate-500" />
        <SummaryMetric label="Subscription Revenue" value={`₹${globalStats.totalSubscriptionRevenue.toLocaleString('en-IN')}`} icon={IndianRupee} accent="text-green-600" />
        <SummaryMetric label="Total Commission" value={`₹${globalStats.totalCommission.toLocaleString('en-IN')}`} icon={Wallet} accent="text-orange-500" />
      </div>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="space-y-6">
        <TabsList className="bg-card border border-border p-1.5 rounded-2xl h-auto flex flex-wrap gap-1 w-fit">
          <TabsTrigger value="connections" className="rounded-xl px-5 py-2.5 text-xs font-black uppercase tracking-wider">
            <Link2 className="w-4 h-4 mr-2" /> External Website Connections
          </TabsTrigger>
          <TabsTrigger value="vendors" className="rounded-xl px-5 py-2.5 text-xs font-black uppercase tracking-wider">
            <Users className="w-4 h-4 mr-2" /> Agents &amp; Referred Vendors ({referredVendors.length})
          </TabsTrigger>
          <TabsTrigger value="logs" className="rounded-xl px-5 py-2.5 text-xs font-black uppercase tracking-wider">
            <Activity className="w-4 h-4 mr-2" /> Sync Logs &amp; Retries
            {failedLogCount > 0 && (
              <span className="ml-2 px-2 py-0.5 text-[10px] rounded-full bg-red-600 text-white">
                {failedLogCount}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: EXTERNAL WEBSITE CONNECTIONS */}
        <TabsContent value="connections" className="space-y-6">
          {configError && (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/40 text-amber-600 dark:text-amber-300 text-xs font-bold flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span>{configError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* Connection Configuration Card */}
            <Card className="xl:col-span-7 bg-card border-2 border-border rounded-3xl shadow-sm">
              <CardHeader className="border-b border-border pb-4 flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-lg font-black uppercase tracking-tight flex items-center gap-2">
                    <Globe className="w-5 h-5 text-blue-600" /> Connected External Website
                  </CardTitle>
                  <p className="text-xs text-muted-foreground mt-1">
                    Configure secure server-to-server REST API communication with Dukaango.com.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Label htmlFor="external-sync-toggle" className="text-[11px] font-black uppercase text-muted-foreground">
                    Sync
                  </Label>
                  <Switch
                    id="external-sync-toggle"
                    checked={connConfig.enabled}
                    onCheckedChange={(checked) => {
                      setConnConfig((prev) => ({ ...prev, enabled: checked }));
                      handleSaveConfig({ enabled: checked });
                    }}
                  />
                </div>
              </CardHeader>
              <CardContent className="p-6 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase text-muted-foreground">Website Name</Label>
                    <Input
                      value={connConfig.websiteName}
                      onChange={(e) => setConnConfig((p) => ({ ...p, websiteName: e.target.value }))}
                      placeholder="Dukaango.com"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase text-muted-foreground">Connected Website URL</Label>
                    <Input
                      value={connConfig.websiteUrl}
                      onChange={(e) => setConnConfig((p) => ({ ...p, websiteUrl: e.target.value }))}
                      placeholder="https://dukaango.com"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase text-muted-foreground">External API Server Base URL (HTTPS)</Label>
                  <Input
                    value={connConfig.apiBaseUrl}
                    onChange={(e) => setConnConfig((p) => ({ ...p, apiBaseUrl: e.target.value }))}
                    placeholder="https://your-deployed-agent-api.run.app"
                    className="font-mono text-xs"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Note: Production cross-project webhooks must point to a deployed public HTTPS domain (not an auth-gated AI Studio preview URL).
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase text-muted-foreground">Default Commission (₹)</Label>
                    <Input
                      type="number"
                      min={0}
                      value={connConfig.defaultCommission ?? 250}
                      onChange={(e) =>
                        setConnConfig((p) => ({ ...p, defaultCommission: Number(e.target.value || 0) }))
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase text-muted-foreground">Test Referral Code</Label>
                    <Input
                      value={testCode}
                      onChange={(e) => setTestCode(e.target.value.toUpperCase())}
                      placeholder="REF-SUP884 or JRS8218"
                      className="font-mono uppercase"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Button onClick={() => handleSaveConfig()} disabled={configSaving} className="font-bold">
                    {configSaving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                    Save Connection Settings
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleTestConnection}
                    disabled={testingConn}
                    className="font-bold"
                  >
                    {testingConn ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Activity className="w-4 h-4 mr-2" />}
                    Test API Connection
                  </Button>
                </div>

                {lastTestOutput && (
                  <div
                    className={cn(
                      'p-4 rounded-2xl border text-xs font-semibold flex items-start gap-3',
                      lastTestOutput.ok
                        ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                        : 'bg-red-500/10 border-red-500/40 text-red-700 dark:text-red-300'
                    )}
                  >
                    {lastTestOutput.ok ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    )}
                    <span>{lastTestOutput.message}</span>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Live Connection Status & Server Security Readiness */}
            <Card className="xl:col-span-5 bg-card border-2 border-border rounded-3xl shadow-sm">
              <CardHeader className="border-b border-border pb-4">
                <CardTitle className="text-lg font-black uppercase tracking-tight flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-600" /> Connection &amp; Security Status
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6 space-y-4">
                <StatusRow
                  label="Connection Status"
                  value={connConfig.connectionStatus.toUpperCase()}
                  ok={connConfig.connectionStatus === 'connected'}
                  warn={connConfig.connectionStatus === 'untested'}
                />
                <StatusRow
                  label="API Connection Status"
                  value={connConfig.apiConnectionStatus.toUpperCase()}
                  ok={connConfig.apiConnectionStatus === 'ok'}
                  warn={connConfig.apiConnectionStatus === 'untested'}
                />
                <StatusRow
                  label="Webhook Auth Status"
                  value={connConfig.webhookAuthStatus.toUpperCase()}
                  ok={connConfig.webhookAuthStatus === 'verified'}
                  warn={connConfig.webhookAuthStatus === 'untested' || connConfig.webhookAuthStatus === 'unconfigured'}
                />
                <div className="pt-2 border-t border-border space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground font-semibold">Last Successful Sync</span>
                    <span className="font-bold text-foreground">{formatDateDisplay(connConfig.lastSuccessfulSyncAt)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground font-semibold">Last Failed Sync</span>
                    <span className="font-bold text-foreground">{formatDateDisplay(connConfig.lastFailedSyncAt)}</span>
                  </div>
                  {connConfig.lastErrorMessage && (
                    <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-300 text-[11px] font-medium">
                      <strong>Last Error:</strong> {connConfig.lastErrorMessage}
                    </div>
                  )}
                </div>

                {/* Server Environment Secret Readiness (Booleans Only — Never Secrets) */}
                <div className="pt-3 border-t border-border space-y-2">
                  <p className="text-[11px] font-black uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5" /> Server-Side Environment Keys
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <SecretBadge label="REFERRAL_API_KEY" configured={secretFlags.hasInboundApiKey} />
                    <SecretBadge label="REFERRAL_WEBHOOK_SECRET" configured={secretFlags.hasInboundWebhookSecret} />
                    <SecretBadge label="EXTERNAL_AGENT_API_KEY" configured={secretFlags.hasOutboundApiKey} />
                    <SecretBadge label="EXTERNAL_AGENT_WEBHOOK_SECRET" configured={secretFlags.hasOutboundWebhookSecret} />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Inbound API Endpoints Reference Card */}
          <Card className="bg-card border-2 border-border rounded-3xl shadow-sm">
            <CardHeader className="border-b border-border pb-4">
              <CardTitle className="text-base font-black uppercase tracking-tight">
                Active REST Bridge Endpoints (This Deployment)
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
              <EndpointBox
                method="GET"
                title="Referral ID Verification"
                url={`${currentOrigin}/api/referrals/verify?code=REF-XXXXXX`}
                header="Public Verification Lookup"
                onCopy={() => copyText(`${currentOrigin}/api/referrals/verify?code=`, 'Verify URL')}
              />
              <EndpointBox
                method="POST"
                title="Referral Tracking Counter"
                url={`${currentOrigin}/api/track-referral`}
                header="Header: x-api-key: <REFERRAL_API_KEY>"
                onCopy={() => copyText(`${currentOrigin}/api/track-referral`, 'Track URL')}
              />
              <EndpointBox
                method="POST"
                title="Full Vendor Profile Sync"
                url={`${currentOrigin}/api/referrals/vendor-sync`}
                header="Header: x-webhook-secret: <REFERRAL_WEBHOOK_SECRET>"
                onCopy={() => copyText(`${currentOrigin}/api/referrals/vendor-sync`, 'Vendor Sync URL')}
              />
            </CardContent>
          </Card>

          {/* Local Dukaango-side Referred Vendors Quick Audit */}
          {localReferredUsers.length > 0 && (
            <Card className="bg-card border-2 border-border rounded-3xl shadow-sm">
              <CardHeader className="border-b border-border pb-4">
                <CardTitle className="text-base font-black uppercase tracking-tight">
                  Local Vendors Registered With External Agent Referral ID ({localReferredUsers.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-muted/50 border-b border-border uppercase text-[10px] font-black text-muted-foreground">
                    <tr>
                      <th className="px-5 py-3">Vendor / Shop</th>
                      <th className="px-5 py-3">Referral ID</th>
                      <th className="px-5 py-3">Verified Agent</th>
                      <th className="px-5 py-3">Subscription</th>
                      <th className="px-5 py-3">Sync Status</th>
                      <th className="px-5 py-3">Last Sync</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {localReferredUsers.map((u: any) => (
                      <tr key={u.id} className="hover:bg-muted/30">
                        <td className="px-5 py-3 font-bold">
                          <div>{u.businessDetails?.ownerName || u.displayName || 'Vendor'}</div>
                          <div className="text-[11px] text-muted-foreground">{u.businessDetails?.name || u.email}</div>
                        </td>
                        <td className="px-5 py-3 font-mono font-bold text-blue-600">{u.agentReferralId}</td>
                        <td className="px-5 py-3 font-semibold">{u.agentName || '—'}</td>
                        <td className="px-5 py-3">
                          <Badge variant="outline" className="text-[10px] uppercase">
                            {u.subscription?.status || 'FREE'} ({u.subscription?.plan || 'Free'})
                          </Badge>
                        </td>
                        <td className="px-5 py-3">
                          <Badge
                            className={cn(
                              'text-[10px] uppercase border-none',
                              u.referralSyncStatus === 'synced'
                                ? 'bg-emerald-600 text-white'
                                : u.referralSyncStatus === 'failed'
                                ? 'bg-red-600 text-white'
                                : 'bg-amber-500 text-white'
                            )}
                          >
                            {u.referralSyncStatus || 'pending'}
                          </Badge>
                        </td>
                        <td className="px-5 py-3 text-muted-foreground">{formatDateDisplay(u.referralLastSyncAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* TAB 2: AGENTS & REFERRED VENDORS */}
        <TabsContent value="vendors" className="space-y-6">
          {/* Agents Performance Overview */}
          <Card className="bg-card border-2 border-border rounded-3xl shadow-sm overflow-hidden">
            <CardHeader className="border-b border-border pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base font-black uppercase tracking-tight">
                  Agents Referral Directory ({agentSummaries.length})
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  Click any agent row to filter the Referred Vendors table below.
                </p>
              </div>
              {selectedAgentId !== 'all' && (
                <Button variant="outline" size="sm" onClick={() => setSelectedAgentId('all')}>
                  Show All Agents
                </Button>
              )}
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/50 border-b border-border uppercase text-[10px] font-black text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3">Agent Name</th>
                    <th className="px-5 py-3">Unique Referral ID</th>
                    <th className="px-5 py-3">Referred</th>
                    <th className="px-5 py-3">Joined</th>
                    <th className="px-5 py-3">Verified</th>
                    <th className="px-5 py-3">Subscribed</th>
                    <th className="px-5 py-3">Sub Revenue</th>
                    <th className="px-5 py-3">Commission</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {isAgentsLoading ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-muted-foreground">
                        <Loader2 className="w-5 h-5 animate-spin inline mr-2" /> Loading agents...
                      </td>
                    </tr>
                  ) : agentSummaries.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-muted-foreground">
                        No agents registered in sena_members yet.
                      </td>
                    </tr>
                  ) : (
                    agentSummaries.map((ag) => (
                      <tr
                        key={ag.agentId}
                        onClick={() => setSelectedAgentId(selectedAgentId === ag.agentId ? 'all' : ag.agentId)}
                        className={cn(
                          'cursor-pointer transition-colors hover:bg-muted/40',
                          selectedAgentId === ag.agentId && 'bg-blue-500/10'
                        )}
                      >
                        <td className="px-5 py-3 font-bold">
                          <div>{ag.agentName}</div>
                          <div className="text-[10px] text-muted-foreground">{ag.role}</div>
                        </td>
                        <td className="px-5 py-3 font-mono font-black text-blue-600">
                          {ag.referralId || 'UNASSIGNED'}
                        </td>
                        <td className="px-5 py-3 font-bold">{ag.stats.totalReferred}</td>
                        <td className="px-5 py-3 font-bold">{ag.stats.totalJoined}</td>
                        <td className="px-5 py-3 font-bold text-emerald-600">{ag.stats.totalVerified}</td>
                        <td className="px-5 py-3 font-bold text-purple-600">{ag.stats.totalWithSubscription}</td>
                        <td className="px-5 py-3 font-bold">₹{ag.stats.totalSubscriptionRevenue.toLocaleString('en-IN')}</td>
                        <td className="px-5 py-3 font-bold text-orange-600">₹{ag.stats.totalCommission.toLocaleString('en-IN')}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>

          {/* Referred Vendors Table & Filters */}
          <Card className="bg-card border-2 border-border rounded-3xl shadow-sm overflow-hidden">
            <CardHeader className="border-b border-border space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <CardTitle className="text-base font-black uppercase tracking-tight">
                  All Referred Vendors ({filteredVendors.length})
                </CardTitle>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative w-full sm:w-72">
                    <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Search agent, referral ID, vendor, shop..."
                      className="pl-9 h-10 text-xs"
                    />
                  </div>
                  <Select value={selectedAgentId} onValueChange={setSelectedAgentId}>
                    <SelectTrigger className="w-[210px] h-10 text-xs font-bold">
                      <SelectValue placeholder="Filter by Agent" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Agents</SelectItem>
                      {agentSummaries.map((ag) => (
                        <SelectItem key={ag.agentId} value={ag.agentId}>
                          {ag.agentName} ({ag.referralId || ag.agentId.slice(0, 6)})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button variant="outline" size="sm" onClick={handleExportCsv} className="h-10 font-bold text-xs">
                    <Download className="w-4 h-4 mr-2" /> Export CSV
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ['all', 'All Vendors'],
                    ['joined', 'Joined'],
                    ['pending', 'Pending'],
                    ['verified', 'Verified'],
                    ['with_subscription', 'With Subscription'],
                    ['without_subscription', 'Without Subscription'],
                  ] as [VendorFilterKey, string][]
                ).map(([key, label]) => (
                  <Button
                    key={key}
                    type="button"
                    size="sm"
                    variant={vendorFilter === key ? 'default' : 'outline'}
                    onClick={() => setVendorFilter(key)}
                    className="h-8 text-[11px] font-bold rounded-xl"
                  >
                    {label}
                  </Button>
                ))}
              </div>
            </CardHeader>

            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/50 border-b border-border uppercase text-[10px] font-black text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Vendor Name</th>
                    <th className="px-4 py-3">Shop Name</th>
                    <th className="px-4 py-3">Mobile</th>
                    <th className="px-4 py-3">Agent &amp; Referral ID</th>
                    <th className="px-4 py-3">Verification</th>
                    <th className="px-4 py-3">Subscription</th>
                    <th className="px-4 py-3">Plan</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Commission</th>
                    <th className="px-4 py-3">Source Website</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3 text-right">Profile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {isVendorsLoading ? (
                    <tr>
                      <td colSpan={12} className="py-16 text-center text-muted-foreground">
                        <Loader2 className="w-6 h-6 animate-spin inline mr-2" /> Loading referred vendors...
                      </td>
                    </tr>
                  ) : filteredVendors.length === 0 ? (
                    <tr>
                      <td colSpan={12} className="py-16 text-center text-muted-foreground">
                        No referred vendor records match the current filters.
                      </td>
                    </tr>
                  ) : (
                    filteredVendors.map((v) => {
                      const subActive = isVendorSubscribed(v);
                      return (
                        <tr
                          key={v.id}
                          onClick={() => setSelectedVendor(v)}
                          className="cursor-pointer hover:bg-muted/40 transition-colors"
                        >
                          <td className="px-4 py-3 font-bold text-foreground">{v.vendorName || '—'}</td>
                          <td className="px-4 py-3 font-semibold">{v.shopName || '—'}</td>
                          <td className="px-4 py-3 font-mono">{v.mobile || '—'}</td>
                          <td className="px-4 py-3">
                            <div className="font-bold">{v.agentName || '—'}</div>
                            <div className="font-mono text-[11px] text-blue-600 font-bold">{v.referralId}</div>
                          </td>
                          <td className="px-4 py-3">
                            <Badge
                              className={cn(
                                'text-[10px] uppercase border-none',
                                v.verificationStatus === 'Verified'
                                  ? 'bg-emerald-600 text-white'
                                  : v.verificationStatus === 'Rejected'
                                  ? 'bg-red-600 text-white'
                                  : 'bg-amber-500 text-white'
                              )}
                            >
                              {v.verificationStatus || 'Pending'}
                            </Badge>
                          </td>
                          <td className="px-4 py-3">
                            <Badge
                              className={cn(
                                'text-[10px] uppercase border-none',
                                subActive ? 'bg-purple-600 text-white' : 'bg-slate-500 text-white'
                              )}
                            >
                              {v.subscriptionStatus || (subActive ? 'subscribed' : 'without_subscription')}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 font-semibold">{v.subscriptionPlan || 'Free'}</td>
                          <td className="px-4 py-3 font-bold">₹{Number(v.subscriptionAmount || 0).toLocaleString('en-IN')}</td>
                          <td className="px-4 py-3 font-bold text-orange-600">₹{Number(v.commission || 0).toLocaleString('en-IN')}</td>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400 font-semibold text-[11px]">
                              <Globe className="w-3 h-3" /> {v.sourceWebsite || 'External'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-[11px] text-muted-foreground whitespace-nowrap">
                            {formatDateDisplay(v.registrationDate || v.lastSyncDate)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedVendor(v);
                              }}
                            >
                              <Eye className="w-4 h-4" />
                            </Button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: SYNC LOGS & FAILED RETRIES */}
        <TabsContent value="logs" className="space-y-4">
          <Card className="bg-card border-2 border-border rounded-3xl shadow-sm overflow-hidden">
            <CardHeader className="border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <CardTitle className="text-base font-black uppercase tracking-tight">
                  External Sync Audit Logs ({filteredLogs.length})
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  Real-time log of all inbound and outbound API events. Failed transactions can be retried manually.
                </p>
              </div>
              <div className="flex gap-2">
                {(['all', 'failed', 'success'] as const).map((k) => (
                  <Button
                    key={k}
                    size="sm"
                    variant={logStatusFilter === k ? 'default' : 'outline'}
                    onClick={() => setLogStatusFilter(k)}
                    className="text-xs font-bold uppercase"
                  >
                    {k}
                  </Button>
                ))}
              </div>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/50 border-b border-border uppercase text-[10px] font-black text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Time</th>
                    <th className="px-4 py-3">Direction</th>
                    <th className="px-4 py-3">Endpoint &amp; Event</th>
                    <th className="px-4 py-3">Referral / Vendor</th>
                    <th className="px-4 py-3">Source</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Details / Error</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {isLogsLoading ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-muted-foreground">
                        <Loader2 className="w-5 h-5 animate-spin inline mr-2" /> Loading sync logs...
                      </td>
                    </tr>
                  ) : filteredLogs.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-muted-foreground">
                        No sync logs recorded yet.
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-muted/30">
                        <td className="px-4 py-3 whitespace-nowrap text-[11px] text-muted-foreground">
                          {formatDateDisplay(log.createdAt)}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="outline" className="text-[10px] uppercase font-bold">
                            {log.direction}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-mono font-bold text-[11px]">{log.endpoint}</div>
                          <div className="text-[10px] text-muted-foreground uppercase">{log.eventType}</div>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px]">
                          <div className="text-blue-600 font-bold">{log.referralId || '—'}</div>
                          <div className="text-muted-foreground truncate max-w-[160px]">{log.externalVendorId || '—'}</div>
                        </td>
                        <td className="px-4 py-3 text-[11px]">{log.sourceWebsite || '—'}</td>
                        <td className="px-4 py-3">
                          <Badge
                            className={cn(
                              'text-[10px] uppercase border-none',
                              log.status === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'
                            )}
                          >
                            {log.status} {log.httpStatus ? `(${log.httpStatus})` : ''}
                          </Badge>
                          <div className="text-[10px] text-muted-foreground mt-0.5">Attempts: {log.attempts || 1}</div>
                        </td>
                        <td className="px-4 py-3 max-w-[260px]">
                          <p className="text-[11px] text-muted-foreground truncate" title={log.errorMessage || log.responseSnippet || ''}>
                            {log.errorMessage || log.responseSnippet || 'OK'}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {log.status === 'failed' && log.payloadSnapshot ? (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={retryingLogId === log.id}
                              onClick={() => handleRetryLog(log.id)}
                              className="h-8 text-[11px] font-bold"
                            >
                              {retryingLogId === log.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                              ) : (
                                <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
                              )}
                              Retry
                            </Button>
                          ) : (
                            <span className="text-[10px] text-muted-foreground">—</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Complete Vendor Profile & History Dialog */}
      <Dialog open={Boolean(selectedVendor)} onOpenChange={(open) => !open && setSelectedVendor(null)}>
        <DialogContent className="max-w-3xl max-h-[88vh] overflow-y-auto">
          {selectedVendor && (
            <div className="space-y-6 text-left">
              <DialogHeader>
                <DialogTitle className="text-xl font-black uppercase tracking-tight flex items-center gap-2">
                  <Store className="w-5 h-5 text-blue-600" />
                  {selectedVendor.shopName || selectedVendor.vendorName || 'Vendor Profile'}
                </DialogTitle>
                <p className="text-xs text-muted-foreground">
                  External Vendor ID: <span className="font-mono font-bold">{selectedVendor.externalVendorId}</span> • Source Website:{' '}
                  <span className="font-bold text-blue-600">{selectedVendor.sourceWebsite}</span>
                </p>
              </DialogHeader>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <ProfileItem icon={Users} label="Vendor Owner Name" value={selectedVendor.vendorName} />
                <ProfileItem icon={Building2} label="Shop Name" value={selectedVendor.shopName} />
                <ProfileItem icon={ShieldCheck} label="Mapped Agent" value={`${selectedVendor.agentName} (${selectedVendor.referralId})`} />
                <ProfileItem icon={KeyRound} label="Agent ID" value={selectedVendor.agentId} />
                <ProfileItem icon={Phone} label="Mobile" value={selectedVendor.mobile} />
                <ProfileItem icon={Mail} label="Email" value={selectedVendor.email} />
                <ProfileItem icon={FileText} label="Category" value={selectedVendor.category} />
                <ProfileItem icon={Globe} label="Website" value={selectedVendor.website} />
                <ProfileItem
                  icon={MapPin}
                  label="Address"
                  value={[selectedVendor.address, selectedVendor.city, selectedVendor.state, selectedVendor.pincode]
                    .filter(Boolean)
                    .join(', ')}
                />
                <ProfileItem icon={FileText} label="GST / PAN" value={[selectedVendor.gst && `GST: ${selectedVendor.gst}`, selectedVendor.pan && `PAN: ${selectedVendor.pan}`].filter(Boolean).join(' • ')} />
                <ProfileItem icon={CheckCircle2} label="Joined / Verification" value={`${selectedVendor.vendorJoinedStatus} / ${selectedVendor.verificationStatus}`} />
                <ProfileItem
                  icon={CreditCard}
                  label="Subscription"
                  value={`${selectedVendor.subscriptionStatus} • ${selectedVendor.subscriptionPlan} (₹${Number(selectedVendor.subscriptionAmount || 0).toLocaleString('en-IN')})`}
                />
                <ProfileItem icon={Wallet} label="Commission" value={`₹${Number(selectedVendor.commission || 0).toLocaleString('en-IN')}`} />
                <ProfileItem icon={Clock} label="Registration / Last Sync" value={`${formatDateDisplay(selectedVendor.registrationDate)} / ${formatDateDisplay(selectedVendor.lastSyncDate)}`} />
              </div>

              {/* Verification History */}
              <div className="space-y-2 border-t border-border pt-4">
                <h4 className="text-xs font-black uppercase tracking-wider flex items-center gap-2">
                  <History className="w-4 h-4 text-emerald-600" /> Verification History
                </h4>
                {selectedVendor.verificationHistory && selectedVendor.verificationHistory.length > 0 ? (
                  <div className="space-y-2">
                    {selectedVendor.verificationHistory.map((h, i) => (
                      <div key={i} className="p-3 rounded-xl bg-muted/40 border border-border text-xs flex justify-between items-center">
                        <div>
                          <span className="font-bold">{h.status}</span>
                          {h.previousStatus && <span className="text-muted-foreground"> (from {h.previousStatus})</span>}
                          {h.note && <p className="text-[11px] text-muted-foreground">{h.note}</p>}
                        </div>
                        <span className="text-[11px] text-muted-foreground">{formatDateDisplay(h.recordedAt)}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">No verification transitions recorded yet.</p>
                )}
              </div>

              {/* Subscription Transaction History */}
              <div className="space-y-2 border-t border-border pt-4">
                <h4 className="text-xs font-black uppercase tracking-wider flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-purple-600" /> Subscription Transaction History
                </h4>
                {selectedVendor.subscriptionHistory && selectedVendor.subscriptionHistory.length > 0 ? (
                  <div className="space-y-2">
                    {selectedVendor.subscriptionHistory.map((s, i) => (
                      <div key={i} className="p-3 rounded-xl bg-muted/40 border border-border text-xs flex flex-wrap justify-between gap-2">
                        <div>
                          <span className="font-bold uppercase">{s.status}</span> • <span className="font-semibold">{s.plan}</span> •{' '}
                          <span className="font-bold text-emerald-600">₹{Number(s.amount || 0).toLocaleString('en-IN')}</span>
                          {s.paymentStatus && <span className="text-muted-foreground"> ({s.paymentStatus})</span>}
                        </div>
                        <span className="text-[11px] text-muted-foreground">{formatDateDisplay(s.recordedAt)}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">No subscription transactions recorded yet.</p>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SummaryMetric({ label, value, icon: Icon, accent }: { label: string; value: string | number; icon: any; accent: string }) {
  return (
    <Card className="bg-card border border-border rounded-2xl p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">{label}</p>
        <Icon className={cn('w-4 h-4 shrink-0', accent)} />
      </div>
      <p className="text-2xl font-black tracking-tight text-foreground mt-2">{value}</p>
    </Card>
  );
}

function StatusRow({ label, value, ok, warn }: { label: string; value: string; ok: boolean; warn?: boolean }) {
  return (
    <div className="flex items-center justify-between text-xs py-1.5 border-b border-border/60 last:border-none">
      <span className="font-semibold text-muted-foreground">{label}</span>
      <Badge
        className={cn(
          'text-[10px] font-black uppercase border-none',
          ok ? 'bg-emerald-600 text-white' : warn ? 'bg-amber-500 text-white' : 'bg-red-600 text-white'
        )}
      >
        {value}
      </Badge>
    </div>
  );
}

function SecretBadge({ label, configured }: { label: string; configured: boolean }) {
  return (
    <div
      className={cn(
        'px-2.5 py-2 rounded-xl border flex items-center justify-between gap-1 font-mono text-[10px]',
        configured
          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
          : 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300'
      )}
    >
      <span className="truncate">{label}</span>
      <span className="font-black shrink-0">{configured ? 'SET' : 'MISSING'}</span>
    </div>
  );
}

function EndpointBox({
  method,
  title,
  url,
  header,
  onCopy,
}: {
  method: string;
  title: string;
  url: string;
  header: string;
  onCopy: () => void;
}) {
  return (
    <div className="p-4 rounded-2xl bg-muted/40 border border-border space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-black uppercase">{title}</span>
        <Badge className="text-[10px] font-mono bg-blue-600 text-white border-none">{method}</Badge>
      </div>
      <div className="flex items-center justify-between gap-2 bg-background border border-border rounded-xl px-3 py-2">
        <span className="font-mono text-[10px] truncate">{url}</span>
        <button type="button" onClick={onCopy} className="text-muted-foreground hover:text-foreground shrink-0">
          <Copy className="w-3.5 h-3.5" />
        </button>
      </div>
      <p className="text-[10px] font-mono text-muted-foreground">{header}</p>
    </div>
  );
}

function ProfileItem({ icon: Icon, label, value }: { icon: any; label: string; value?: string | number | null }) {
  return (
    <div className="p-3 rounded-xl bg-muted/30 border border-border/60 space-y-1">
      <p className="text-[10px] font-black uppercase text-muted-foreground flex items-center gap-1.5">
        <Icon className="w-3.5 h-3.5" /> {label}
      </p>
      <p className="font-bold text-foreground break-words">{value || '—'}</p>
    </div>
  );
}
