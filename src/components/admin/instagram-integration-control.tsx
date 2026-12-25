'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Instagram,
  Loader2,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Users,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { useUser } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import { getInMemoryAdminToken } from '@/lib/admin-session-memory';

interface AdminInstagramSnapshot {
  settings: {
    enabled: boolean;
    apiVersion: string;
    cacheTtlMinutes: number;
    defaultAutoSyncMinutes: number;
    maxInsightsPerSync: number;
    updatedAt: string;
    updatedBy?: string;
  };
  credentialsConfigured: boolean;
  redirectUri: string;
  usage: {
    totalApiCalls: number;
    successfulSyncs: number;
    failedSyncs: number;
    cachedHits: number;
    lastApiCallAt?: string;
  };
  connectedAccounts: Array<{
    vendorUid: string;
    username: string;
    accountType: string;
    profileUrl: string;
    status: string;
    connectedAt: string;
    lastSyncedAt: string | null;
    tokenExpiresAt: string;
    lastSyncError: string | null;
    latestCachedCount: number;
    topCachedCount: number;
  }>;
  recentLogs: Array<{
    id: string;
    timestamp: string;
    vendorUid?: string;
    username?: string;
    action: string;
    status: string;
    apiCalls: number;
    latestCount?: number;
    topCount?: number;
    durationMs?: number;
    errorMessage?: string;
  }>;
  recentErrors: Array<{
    id: string;
    timestamp: string;
    vendorUid?: string;
    username?: string;
    action: string;
    errorMessage?: string;
  }>;
}

export function InstagramIntegrationControl() {
  const { user } = useUser();
  const { toast } = useToast();

  const [snapshot, setSnapshot] = useState<AdminInstagramSnapshot | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Editable admin settings
  const [enabled, setEnabled] = useState(true);
  const [apiVersion, setApiVersion] = useState('v21.0');
  const [cacheTtlMinutes, setCacheTtlMinutes] = useState(10);
  const [defaultAutoSyncMinutes, setDefaultAutoSyncMinutes] = useState(30);
  const [maxInsightsPerSync, setMaxInsightsPerSync] = useState(20);

  const getBearerHeader = useCallback(async (): Promise<string | null> => {
    if (user && typeof user.getIdToken === 'function') {
      try {
        const token = await user.getIdToken();
        if (token) return `Bearer ${token}`;
      } catch {
        // Fallback below
      }
    }
    const adminToken = getInMemoryAdminToken();
    return adminToken ? `Bearer ${adminToken}` : null;
  }, [user]);

  const loadSnapshot = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const headers: Record<string, string> = {};
      const authHeader = await getBearerHeader();
      if (authHeader) headers['Authorization'] = authHeader;
      const res = await fetch('/api/instagram/admin', {
        headers,
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Unable to load Instagram Admin controls.');
        return;
      }
      setSnapshot(data);
      if (data.settings) {
        setEnabled(Boolean(data.settings.enabled));
        setApiVersion(data.settings.apiVersion || 'v21.0');
        setCacheTtlMinutes(Number(data.settings.cacheTtlMinutes) || 10);
        setDefaultAutoSyncMinutes(Number(data.settings.defaultAutoSyncMinutes) || 30);
        setMaxInsightsPerSync(Number(data.settings.maxInsightsPerSync) || 20);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to fetch Instagram admin telemetry.');
    } finally {
      setIsLoading(false);
    }
  }, [getBearerHeader]);

  useEffect(() => {
    void loadSnapshot();
  }, [loadSnapshot]);

  const handleSaveSettings = async () => {
    setIsSaving(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const authHeader = await getBearerHeader();
      if (authHeader) headers['Authorization'] = authHeader;
      const res = await fetch('/api/instagram/admin', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          enabled,
          apiVersion: apiVersion.trim(),
          cacheTtlMinutes: Number(cacheTtlMinutes) || 10,
          defaultAutoSyncMinutes: Number(defaultAutoSyncMinutes) || 30,
          maxInsightsPerSync: Number(maxInsightsPerSync) || 20,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          variant: 'destructive',
          title: 'Save Failed',
          description: data.error || 'Could not save Instagram Admin settings.',
        });
        return;
      }
      setSnapshot(data);
      toast({
        title: 'Instagram Integration Updated',
        description: enabled
          ? 'Official Instagram Auto Sync is enabled for vendors.'
          : 'Instagram Integration has been disabled globally.',
      });
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Network Error',
        description: err?.message || 'Unable to update settings.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const callbackUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/auth/instagram/callback`
      : snapshot?.redirectUri || '/auth/instagram/callback';

  return (
    <div className="space-y-6 text-left">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-5">
        <div className="flex items-center gap-3.5">
          <div className="h-12 w-12 rounded-2xl bg-gradient-to-tr from-amber-500 via-pink-600 to-purple-600 flex items-center justify-center text-white shadow-lg">
            <Instagram className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-2xl font-black tracking-tight text-foreground">
              Instagram Auto Sync Control
            </h2>
            <p className="text-xs text-muted-foreground font-medium">
              Official Meta / Instagram Graph API settings, connection status, sync error logs &amp; API usage monitor
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={() => void loadSnapshot()}
            disabled={isLoading}
            className="h-10 rounded-xl text-xs font-bold"
          >
            <RefreshCw className={`w-4 h-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button
            type="button"
            onClick={handleSaveSettings}
            disabled={isSaving || isLoading}
            className="h-10 px-5 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold"
          >
            {isSaving ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Save className="w-4 h-4 mr-1.5" />}
            Save Settings
          </Button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl border border-red-500/40 bg-red-500/10 text-red-500 text-xs font-semibold flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* KPI Strip: API Usage & Connection Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="rounded-2xl border-2">
          <CardContent className="p-4">
            <p className="text-[11px] font-bold uppercase text-muted-foreground flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" /> Server Credentials
            </p>
            <p className="text-lg font-black mt-1">
              {snapshot?.credentialsConfigured ? 'Configured' : 'Not Set'}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Stored server-side in Secrets (never exposed)
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-2">
          <CardContent className="p-4">
            <p className="text-[11px] font-bold uppercase text-muted-foreground flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-pink-500" /> Connected Accounts
            </p>
            <p className="text-lg font-black mt-1">
              {snapshot?.connectedAccounts.filter((a) => a.status === 'connected').length ?? 0}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {snapshot?.connectedAccounts.length ?? 0} total OAuth sessions
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-2">
          <CardContent className="p-4">
            <p className="text-[11px] font-bold uppercase text-muted-foreground flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-blue-500" /> Graph API Calls
            </p>
            <p className="text-lg font-black mt-1">{snapshot?.usage.totalApiCalls ?? 0}</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {snapshot?.usage.successfulSyncs ?? 0} syncs · {snapshot?.usage.cachedHits ?? 0} cache hits
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-2">
          <CardContent className="p-4">
            <p className="text-[11px] font-bold uppercase text-muted-foreground flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500" /> Sync Errors
            </p>
            <p className="text-lg font-black mt-1">{snapshot?.usage.failedSyncs ?? 0}</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {snapshot?.usage.lastApiCallAt
                ? `Last call: ${new Date(snapshot.usage.lastApiCallAt).toLocaleTimeString()}`
                : 'No API traffic yet'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Settings & OAuth Configuration */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 rounded-2xl border-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-black uppercase flex items-center gap-2">
              <Sliders className="w-4 h-4 text-pink-500" /> Global API &amp; Rate-Limit Controls
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-3.5 rounded-xl bg-muted/50 border">
              <div>
                <p className="text-sm font-bold">Enable Instagram Auto Sync Globally</p>
                <p className="text-xs text-muted-foreground">
                  Allow vendors to connect Instagram Professional accounts and auto-sync Latest 10 &amp; Top 10 videos.
                </p>
              </div>
              <Switch checked={enabled} onCheckedChange={setEnabled} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <Label className="text-xs font-bold uppercase text-muted-foreground">
                  Instagram Graph API Version
                </Label>
                <Input
                  value={apiVersion}
                  onChange={(e) => setApiVersion(e.target.value)}
                  placeholder="v21.0"
                  className="mt-1 h-10 rounded-xl font-mono text-xs"
                />
              </div>

              <div>
                <Label className="text-xs font-bold uppercase text-muted-foreground">
                  Server Cache TTL (Minutes)
                </Label>
                <Input
                  type="number"
                  min={1}
                  max={1440}
                  value={cacheTtlMinutes}
                  onChange={(e) => setCacheTtlMinutes(Number(e.target.value) || 10)}
                  className="mt-1 h-10 rounded-xl text-xs font-bold"
                />
              </div>

              <div>
                <Label className="text-xs font-bold uppercase text-muted-foreground">
                  Default Background Sync (Minutes)
                </Label>
                <Input
                  type="number"
                  min={5}
                  max={1440}
                  value={defaultAutoSyncMinutes}
                  onChange={(e) => setDefaultAutoSyncMinutes(Number(e.target.value) || 30)}
                  className="mt-1 h-10 rounded-xl text-xs font-bold"
                />
              </div>

              <div>
                <Label className="text-xs font-bold uppercase text-muted-foreground">
                  Max Insights Requests Per Sync
                </Label>
                <Input
                  type="number"
                  min={5}
                  max={30}
                  value={maxInsightsPerSync}
                  onChange={(e) => setMaxInsightsPerSync(Number(e.target.value) || 20)}
                  className="mt-1 h-10 rounded-xl text-xs font-bold"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5 rounded-2xl border-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-black uppercase flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-500" /> Secure OAuth Setup Reference
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <p className="text-muted-foreground leading-relaxed">
              OAuth secrets are never stored in browser code or database documents. Configure these server environment secrets in{' '}
              <strong>Settings &gt; Secrets</strong>:
            </p>
            <div className="space-y-1.5 font-mono text-[11px] bg-muted/60 p-3 rounded-xl border">
              <div className="flex items-center justify-between">
                <span>INSTAGRAM_APP_ID</span>
                <Badge variant={snapshot?.credentialsConfigured ? 'default' : 'secondary'}>
                  {snapshot?.credentialsConfigured ? 'Set' : 'Missing'}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span>INSTAGRAM_APP_SECRET</span>
                <Badge variant={snapshot?.credentialsConfigured ? 'default' : 'secondary'}>
                  {snapshot?.credentialsConfigured ? 'Set (Hidden)' : 'Missing'}
                </Badge>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-[10px] font-bold uppercase text-muted-foreground">
                Registered OAuth Redirect URI
              </Label>
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-muted/60 border">
                <code className="text-[10px] font-mono truncate flex-1">{callbackUrl}</code>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-[10px]"
                  onClick={() => {
                    navigator.clipboard?.writeText(callbackUrl);
                    toast({ title: 'Redirect URI Copied' });
                  }}
                >
                  <Copy className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Connected Vendor Accounts */}
      <Card className="rounded-2xl border-2">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-black uppercase flex items-center gap-2">
            <Users className="w-4 h-4 text-pink-500" /> Connected Vendor Accounts
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!snapshot || snapshot.connectedAccounts.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted-foreground border border-dashed rounded-xl">
              No active Instagram OAuth connections yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b text-left text-[10px] uppercase text-muted-foreground">
                    <th className="py-2 pr-3">Account</th>
                    <th className="py-2 pr-3">Type</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Cached Videos</th>
                    <th className="py-2 pr-3">Last Sync</th>
                    <th className="py-2">Token Expires</th>
                  </tr>
                </thead>
                <tbody>
                  {snapshot.connectedAccounts.map((acc, idx) => (
                    <tr key={`${acc.username}-${idx}`} className="border-b last:border-b-0">
                      <td className="py-2.5 pr-3 font-bold">
                        <a
                          href={acc.profileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-pink-600 hover:underline inline-flex items-center gap-1"
                        >
                          @{acc.username} <ExternalLink className="w-3 h-3" />
                        </a>
                      </td>
                      <td className="py-2.5 pr-3 uppercase font-mono text-[10px]">{acc.accountType}</td>
                      <td className="py-2.5 pr-3">
                        <Badge
                          variant={acc.status === 'connected' ? 'default' : 'destructive'}
                          className="text-[10px] uppercase"
                        >
                          {acc.status}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-3 font-mono">
                        {acc.latestCachedCount}/10 Latest · {acc.topCachedCount}/10 Top
                      </td>
                      <td className="py-2.5 pr-3 text-muted-foreground">
                        {acc.lastSyncedAt ? new Date(acc.lastSyncedAt).toLocaleString() : 'Never'}
                      </td>
                      <td className="py-2.5 text-muted-foreground">
                        {new Date(acc.tokenExpiresAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Sync Errors & Activity Logs */}
      <Card className="rounded-2xl border-2">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-black uppercase flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-500" /> Sync Activity &amp; Error Logs
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!snapshot || snapshot.recentLogs.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted-foreground border border-dashed rounded-xl">
              No Instagram sync activity logged yet.
            </div>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {snapshot.recentLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-xl border bg-muted/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {log.status === 'error' ? (
                      <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="font-bold truncate">
                        {log.action.replace(/_/g, ' ').toUpperCase()}
                        {log.username ? ` · @${log.username}` : ''}
                      </p>
                      {log.errorMessage ? (
                        <p className="text-[11px] text-red-500">{log.errorMessage}</p>
                      ) : (
                        <p className="text-[11px] text-muted-foreground">
                          API calls: {log.apiCalls}
                          {typeof log.latestCount === 'number'
                            ? ` · ${log.latestCount} latest / ${log.topCount ?? 0} top`
                            : ''}
                          {typeof log.durationMs === 'number' ? ` · ${log.durationMs}ms` : ''}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge
                      variant={
                        log.status === 'error'
                          ? 'destructive'
                          : log.status === 'cached'
                          ? 'secondary'
                          : 'default'
                      }
                      className="text-[10px] uppercase"
                    >
                      {log.status}
                    </Badge>
                    <span className="text-[10px] font-mono text-muted-foreground">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
