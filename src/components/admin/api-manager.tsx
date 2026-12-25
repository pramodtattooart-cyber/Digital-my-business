'use client';

import React, { useMemo, useState } from 'react';
import {
  SearchCode,
  Loader2,
  ShieldCheck,
  Zap,
  Globe,
  RefreshCw,
  Plus,
  Trash2,
  Database,
  ShieldAlert,
  Search,
  ChevronRight,
  Globe2,
  Smartphone,
  History,
  Network,
  Clock,
  X,
  CheckCircle2,
  Server,
  Layers,
  Edit3,
  AlertTriangle,
  Code2,
} from 'lucide-react';
import { VendorExportApi } from '@/components/admin/vendor-export-api';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import {
  collection,
  doc,
  setDoc,
  addDoc,
  deleteDoc,
  query,
  serverTimestamp,
  updateDoc,
  limit,
} from 'firebase/firestore';
import { Skeleton } from '@/components/ui/skeleton';

const DEFAULT_PLATFORM_APIS = [
  {
    id: 'vendor_export_feed_api',
    displayName: 'Vendor Export Data Feed API',
    provider: 'EXTERNAL POSTS BRIDGE',
    category: 'Custom',
    environment: 'Production',
    status: 'Active',
    endpointUrl: '/api/vendors/feed',
    description: 'Live JSON API for external websites to pull and display vendor profiles on posts & pages.',
  },
  {
    id: 'job_portal_referral_bridge',
    displayName: 'Job Portal Referral Bridge',
    provider: 'JOBCONNECT PRO',
    category: 'Custom',
    environment: 'Production',
    status: 'Active',
    endpointUrl: '/api/external-referral/status',
    description: 'Real-time Referral ID verification & vendor profile sync with Job Portal.',
  },
  {
    id: 'google_business_profile',
    displayName: 'Google Business Profile Sync',
    provider: 'GOOGLE CLOUD',
    category: 'Google',
    environment: 'Production',
    status: 'Active',
    endpointUrl: '/api/google-business/search',
    description: 'Vendor location verification, SEO extraction, and store metadata import.',
  },
  {
    id: 'instagram_graph_sync',
    displayName: 'Instagram Auto Sync API',
    provider: 'META GRAPH',
    category: 'Social',
    environment: 'Production',
    status: 'Active',
    endpointUrl: '/api/instagram/status',
    description: 'Automatic latest & top Instagram reels sync for verified vendor storefronts.',
  },
  {
    id: 'gemini_ai_assistant',
    displayName: 'AI Content & Job Generator',
    provider: 'GEMINI SERVER',
    category: 'AI',
    environment: 'Production',
    status: 'Active',
    endpointUrl: '/api/ai-agent/chat',
    description: 'Server-side AI assistant, job script drafting, and SEO metadata generator.',
  },
];

function sanitizeDocId(name: string): string {
  const cleaned = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_\-.]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
  return cleaned || `api_${Date.now().toString(36)}`;
}

function formatTimestamp(ts: any): string {
  if (!ts) return 'Just now';
  if (typeof ts?.toDate === 'function') {
    return ts.toDate().toLocaleString('en-IN');
  }
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? 'N/A' : d.toLocaleString('en-IN');
}

export function ApiManager({ vendors = [] }: { vendors?: any[] } = {}) {
  const { firestore, areServicesAvailable, user: adminUser } = useFirebase();
  const { toast } = useToast();

  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [isTesting, setIsTesting] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('ALL');
  const [refreshTick, setRefreshTick] = useState(0);

  // Index-safe Firestore queries (sorted client-side so missing fields never break reads)
  const apisRef = useMemoFirebase(() => {
    if (!firestore || !areServicesAvailable) return null;
    void refreshTick;
    return query(collection(firestore, 'api_integrations'), limit(150));
  }, [firestore, areServicesAvailable, refreshTick]);

  const { data: apisRaw, isLoading, error: apisError } = useCollection(apisRef);

  const auditRef = useMemoFirebase(() => {
    if (!firestore || !areServicesAvailable) return null;
    void refreshTick;
    return query(collection(firestore, 'api_audit_logs'), limit(100));
  }, [firestore, areServicesAvailable, refreshTick]);

  const { data: auditRaw } = useCollection(auditRef);

  const apis = useMemo(() => {
    const list = [...(apisRaw || [])];
    list.sort((a, b) => {
      const am = typeof a.updatedAt?.toMillis === 'function' ? a.updatedAt.toMillis() : 0;
      const bm = typeof b.updatedAt?.toMillis === 'function' ? b.updatedAt.toMillis() : 0;
      return bm - am;
    });
    return list;
  }, [apisRaw]);

  const auditLogs = useMemo(() => {
    const list = [...(auditRaw || [])];
    list.sort((a, b) => {
      const am = typeof a.timestamp?.toMillis === 'function' ? a.timestamp.toMillis() : 0;
      const bm = typeof b.timestamp?.toMillis === 'function' ? b.timestamp.toMillis() : 0;
      return bm - am;
    });
    return list;
  }, [auditRaw]);

  const initialForm = {
    displayName: '',
    provider: '',
    category: 'Google',
    environment: 'Production',
    status: 'Active',
    description: '',
    endpointUrl: '',
    projectId: '',
  };

  const [formData, setFormData] = useState(initialForm);
  const [editingId, setEditingId] = useState<string | null>(null);

  const filteredApis = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return apis.filter((api) => {
      const matchesSearch =
        !q ||
        String(api.displayName || '').toLowerCase().includes(q) ||
        String(api.provider || '').toLowerCase().includes(q) ||
        String(api.endpointUrl || api.config?.webhookUrl || '').toLowerCase().includes(q);
      const matchesCat = filterCategory === 'ALL' || api.category === filterCategory;
      return matchesSearch && matchesCat;
    });
  }, [apis, searchQuery, filterCategory]);

  const stats = useMemo(() => {
    return {
      total: apis.length,
      active: apis.filter((a) => a.status === 'Active').length,
      inactive: apis.filter((a) => a.status === 'Inactive' || a.status === 'Not Configured').length,
      errors: apis.filter((a) => a.status === 'Error').length,
    };
  }, [apis]);

  const syncSidebarConfigStatus = async (activeCount: number) => {
    if (!firestore) return;
    try {
      await setDoc(
        doc(firestore, 'system_config', 'apis'),
        {
          activeIntegrations: activeCount,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch {
      // Non-critical sidebar summary sync
    }
  };

  const handleSeedDefaults = async () => {
    if (!firestore || !adminUser) {
      toast({
        variant: 'destructive',
        title: 'Admin Google Sign-In Required',
        description: 'Connect your Admin Google account to initialize platform API registry.',
      });
      return;
    }
    setIsSeeding(true);
    try {
      for (const item of DEFAULT_PLATFORM_APIS) {
        await setDoc(
          doc(firestore, 'api_integrations', item.id),
          {
            ...item,
            updatedAt: serverTimestamp(),
            createdAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
      await syncSidebarConfigStatus(DEFAULT_PLATFORM_APIS.length);
      await addDoc(collection(firestore, 'api_audit_logs'), {
        adminId: adminUser.uid,
        adminName: adminUser.displayName || adminUser.email || 'Admin',
        action: 'SEED_PLATFORM_APIS',
        apiId: 'system',
        apiName: 'Platform Core APIs',
        timestamp: serverTimestamp(),
        details: `Initialized ${DEFAULT_PLATFORM_APIS.length} core platform API endpoints.`,
      });
      toast({
        title: 'Platform APIs Initialized ✓',
        description: 'Core endpoints added to the live API registry.',
      });
    } catch (e: any) {
      console.error('Seed APIs error:', e);
      toast({
        variant: 'destructive',
        title: 'Initialization Failed',
        description: e?.message || 'Check Firestore Admin permissions.',
      });
    } finally {
      setIsSeeding(false);
    }
  };

  const handleSaveApi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firestore || !adminUser) {
      toast({
        variant: 'destructive',
        title: 'Admin Google Sign-In Required',
        description: 'Sign in with your verified Admin Google account to save API endpoints.',
      });
      return;
    }
    if (!formData.displayName.trim()) {
      toast({
        variant: 'destructive',
        title: 'API Name Required',
        description: 'Please enter an API Service Name.',
      });
      return;
    }

    setIsSaving(true);
    try {
      const apiId = editingId || sanitizeDocId(formData.displayName);
      const payload = {
        id: apiId,
        displayName: formData.displayName.trim(),
        provider: formData.provider.trim() || 'INTERNAL',
        category: formData.category,
        environment: formData.environment,
        status: formData.status,
        description: formData.description.trim(),
        endpointUrl: formData.endpointUrl.trim(),
        projectId: formData.projectId.trim(),
        updatedAt: serverTimestamp(),
        ...(editingId ? {} : { createdAt: serverTimestamp() }),
      };

      await setDoc(doc(firestore, 'api_integrations', apiId), payload, { merge: true });
      await syncSidebarConfigStatus(
        formData.status === 'Active' ? Math.max(stats.active, 1) : stats.active
      );

      await addDoc(collection(firestore, 'api_audit_logs'), {
        adminId: adminUser.uid,
        adminName: adminUser.displayName || adminUser.email || 'Admin',
        action: editingId ? 'UPDATE_API' : 'ADD_API',
        apiId,
        apiName: payload.displayName,
        timestamp: serverTimestamp(),
        details: `${payload.displayName} saved (${payload.environment} · ${payload.status}).`,
      });

      toast({ title: editingId ? 'API Updated ✓' : 'API Endpoint Added ✓' });
      setIsAddDialogOpen(false);
      setFormData(initialForm);
      setEditingId(null);
    } catch (err: any) {
      console.error('Save API integration error:', err);
      toast({
        variant: 'destructive',
        title: 'Save Failed',
        description: err?.message || 'Unable to save API configuration.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleTestConnection = async (api: any) => {
    setIsTesting(api.id);
    const startedAt = Date.now();
    try {
      const rawEndpoint = String(api.endpointUrl || api.config?.webhookUrl || '').trim();
      const probePath = rawEndpoint.startsWith('/api/') ? rawEndpoint : '/api/external-referral/status';
      const res = await fetch(probePath, { method: 'GET', cache: 'no-store' });
      const latencyMs = Date.now() - startedAt;
      const isHealthy = res.status < 500;

      if (firestore) {
        await updateDoc(doc(firestore, 'api_integrations', api.id), {
          status: isHealthy ? 'Active' : 'Error',
          lastLatencyMs: latencyMs,
          lastHttpStatus: res.status,
          lastHealthCheck: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (isHealthy) {
        toast({
          title: `Endpoint Reachable (${res.status}) ✓`,
          description: `${api.displayName} responded in ${latencyMs}ms.`,
        });
      } else {
        toast({
          variant: 'destructive',
          title: `Endpoint Returned HTTP ${res.status}`,
          description: `${api.displayName} check completed in ${latencyMs}ms.`,
        });
      }
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Health Check Failed',
        description: err?.message || 'Unable to reach endpoint.',
      });
    } finally {
      setIsTesting(null);
    }
  };

  const handleDeleteApi = async (id: string) => {
    if (!firestore || !adminUser) {
      toast({ variant: 'destructive', title: 'Admin Google Sign-In Required' });
      return;
    }
    try {
      await deleteDoc(doc(firestore, 'api_integrations', id));
      await addDoc(collection(firestore, 'api_audit_logs'), {
        adminId: adminUser.uid,
        adminName: adminUser.displayName || adminUser.email || 'Admin',
        action: 'DELETE_API',
        apiId: id,
        apiName: id,
        timestamp: serverTimestamp(),
        details: `API endpoint ${id} removed from registry.`,
      });
      setConfirmDeleteId(null);
      setIsAddDialogOpen(false);
      toast({ title: 'API Removed ✓' });
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Delete Failed',
        description: err?.message || 'Unable to remove API.',
      });
    }
  };

  return (
    <div className="space-y-6 pb-20 text-left">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center shrink-0">
            <SearchCode className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-50">
              API Control Vault
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Monitor server-side API endpoints, run live health checks, and inspect audit logs. Secrets stay secure in server environment variables.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={() => setRefreshTick((t) => t + 1)}
            className="h-9 px-3.5 rounded-lg border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs"
          >
            <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Refresh
          </Button>
          {apis.length === 0 && (
            <Button
              type="button"
              variant="outline"
              onClick={handleSeedDefaults}
              disabled={isSeeding}
              className="h-9 px-3.5 rounded-lg border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 text-xs"
            >
              {isSeeding ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
              ) : (
                <Server className="w-3.5 h-3.5 mr-1.5" />
              )}
              Load Core APIs
            </Button>
          )}
          <Button
            type="button"
            onClick={() => {
              setEditingId(null);
              setFormData(initialForm);
              setIsAddDialogOpen(true);
            }}
            className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium"
          >
            <Plus className="w-3.5 h-3.5 mr-1.5" /> Register API
          </Button>
        </div>
      </div>

      {apisError && (
        <div className="p-4 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-300 text-xs flex items-center gap-3">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            Connect your verified Admin Google account to read and update Firestore API Registry records.
          </span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatTile label="Total APIs" value={stats.total} icon={Layers} tone="text-blue-400" />
        <StatTile label="Active" value={stats.active} icon={Zap} tone="text-emerald-400" />
        <StatTile label="Inactive" value={stats.inactive} icon={Clock} tone="text-slate-400" />
        <StatTile label="Errors" value={stats.errors} icon={ShieldAlert} tone="text-rose-400" />
      </div>

      <Tabs defaultValue="vendor-export" className="space-y-4">
        <TabsList className="bg-[#111827] border border-slate-800 p-1 rounded-xl h-auto flex flex-wrap gap-1 w-fit">
          <TabsTrigger
            value="vendor-export"
            className="rounded-lg px-4 py-2 text-xs font-medium data-[state=active]:bg-emerald-600 data-[state=active]:text-white"
          >
            <Code2 className="w-3.5 h-3.5 mr-1.5" /> Vendor Export API (Copy Code)
          </TabsTrigger>
          <TabsTrigger
            value="registry"
            className="rounded-lg px-4 py-2 text-xs font-medium data-[state=active]:bg-blue-600 data-[state=active]:text-white"
          >
            <Database className="w-3.5 h-3.5 mr-1.5" /> Registry ({apis.length})
          </TabsTrigger>
          <TabsTrigger
            value="dependencies"
            className="rounded-lg px-4 py-2 text-xs font-medium data-[state=active]:bg-indigo-600 data-[state=active]:text-white"
          >
            <Network className="w-3.5 h-3.5 mr-1.5" /> Module Map
          </TabsTrigger>
          <TabsTrigger
            value="audit"
            className="rounded-lg px-4 py-2 text-xs font-medium data-[state=active]:bg-amber-600 data-[state=active]:text-white"
          >
            <History className="w-3.5 h-3.5 mr-1.5" /> Audit Logs ({auditLogs.length})
          </TabsTrigger>
        </TabsList>

        {/* TAB 0: EXTERNAL VENDOR EXPORT API (COPY-PASTE CODE) */}
        <TabsContent value="vendor-export" className="space-y-4">
          <VendorExportApi vendors={vendors} />
        </TabsContent>

        {/* TAB 1: REGISTRY */}
        <TabsContent value="registry" className="space-y-4">
          <Card className="bg-[#111827] border border-slate-800 rounded-xl p-4 space-y-4">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <Input
                  placeholder="Search API name, provider, or endpoint..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-9 pl-9 bg-[#0B1120] border-slate-800 text-xs text-slate-100"
                />
              </div>
              <Select value={filterCategory} onValueChange={setFilterCategory}>
                <SelectTrigger className="h-9 w-full sm:w-48 bg-[#0B1120] border-slate-800 text-xs text-slate-100">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent className="bg-[#111827] border-slate-700 text-slate-100">
                  <SelectItem value="ALL">All Categories</SelectItem>
                  <SelectItem value="Google">Google</SelectItem>
                  <SelectItem value="AI">AI</SelectItem>
                  <SelectItem value="Communication">Communication</SelectItem>
                  <SelectItem value="Payments">Payments</SelectItem>
                  <SelectItem value="Social">Social</SelectItem>
                  <SelectItem value="Custom">Custom / Bridge</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {isLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {Array(3)
                  .fill(0)
                  .map((_, i) => (
                    <Skeleton key={i} className="h-48 rounded-xl bg-slate-800/60" />
                  ))}
              </div>
            ) : filteredApis.length === 0 ? (
              <div className="py-14 text-center space-y-3 border border-dashed border-slate-800 rounded-xl">
                <Server className="w-10 h-10 text-slate-600 mx-auto" />
                <div>
                  <p className="text-sm font-medium text-slate-200">No API services registered yet</p>
                  <p className="text-xs text-slate-400 mt-1">
                    Load your core platform endpoints or register a custom webhook/API endpoint.
                  </p>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <Button
                    type="button"
                    onClick={handleSeedDefaults}
                    disabled={isSeeding}
                    className="h-9 px-4 bg-emerald-600 hover:bg-emerald-500 text-white text-xs"
                  >
                    Load Core Platform APIs
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setEditingId(null);
                      setFormData(initialForm);
                      setIsAddDialogOpen(true);
                    }}
                    className="h-9 px-4 border-slate-700 bg-slate-900 text-slate-200 text-xs"
                  >
                    Register Custom API
                  </Button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredApis.map((api) => (
                  <Card
                    key={api.id}
                    className="bg-[#0B1120] border border-slate-800 rounded-xl flex flex-col justify-between hover:border-blue-500/40 transition-colors"
                  >
                    <CardHeader className="p-4 pb-2 flex flex-row items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-blue-500/15 border border-blue-500/20 flex items-center justify-center shrink-0">
                          <Globe2 className="w-4 h-4 text-blue-400" />
                        </div>
                        <div className="min-w-0">
                          <CardTitle className="text-sm font-semibold text-slate-100 truncate">
                            {api.displayName}
                          </CardTitle>
                          <p className="text-[11px] text-slate-400 truncate">
                            {api.provider || 'Internal'} · {api.category || 'Custom'}
                          </p>
                        </div>
                      </div>
                      <Badge
                        className={cn(
                          'text-[10px] border shrink-0',
                          api.status === 'Active'
                            ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                            : api.status === 'Error'
                            ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                            : 'bg-slate-800 text-slate-400 border-slate-700'
                        )}
                      >
                        {api.status || 'Active'}
                      </Badge>
                    </CardHeader>

                    <CardContent className="p-4 pt-2 space-y-2.5 flex-1">
                      {api.description && (
                        <p className="text-xs text-slate-400 line-clamp-2">{api.description}</p>
                      )}
                      <div className="p-2.5 rounded-lg bg-[#111827] border border-slate-800 text-[11px] space-y-1">
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Endpoint</span>
                          <span className="font-mono text-blue-400 truncate max-w-[180px]">
                            {api.endpointUrl || api.config?.webhookUrl || '/api/external-referral/status'}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Last Check</span>
                          <span className="text-slate-300">
                            {api.lastLatencyMs ? `${api.lastLatencyMs}ms` : formatTimestamp(api.lastHealthCheck)}
                          </span>
                        </div>
                      </div>
                    </CardContent>

                    <CardFooter className="p-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isTesting === api.id}
                        onClick={() => handleTestConnection(api)}
                        className="h-8 px-3 border-slate-700 bg-slate-900 hover:bg-emerald-600 hover:text-white text-slate-200 text-xs"
                      >
                        {isTesting === api.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                        ) : (
                          <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                        )}
                        Ping API
                      </Button>

                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setEditingId(api.id);
                            setFormData({
                              displayName: api.displayName || '',
                              provider: api.provider || '',
                              category: api.category || 'Custom',
                              environment: api.environment || 'Production',
                              status: api.status || 'Active',
                              description: api.description || '',
                              endpointUrl: api.endpointUrl || api.config?.webhookUrl || '',
                              projectId: api.projectId || api.config?.projectId || '',
                            });
                            setIsAddDialogOpen(true);
                          }}
                          className="h-8 px-2.5 text-xs text-slate-300 hover:bg-slate-800"
                        >
                          <Edit3 className="w-3.5 h-3.5 mr-1" /> Edit
                        </Button>

                        {confirmDeleteId === api.id ? (
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => handleDeleteApi(api.id)}
                              className="h-7 px-2 bg-red-600 hover:bg-red-500 text-white text-[11px]"
                            >
                              Delete
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => setConfirmDeleteId(null)}
                              className="h-7 px-1.5 text-[11px] text-slate-400"
                            >
                              No
                            </Button>
                          </div>
                        ) : (
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            onClick={() => setConfirmDeleteId(api.id)}
                            className="h-8 w-8 text-rose-400 hover:bg-rose-500/10"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        )}
                      </div>
                    </CardFooter>
                  </Card>
                ))}
              </div>
            )}
          </Card>
        </TabsContent>

        {/* TAB 2: MODULE MAP */}
        <TabsContent value="dependencies" className="space-y-4">
          <Card className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-5">
            <DependencyNode
              icon={Globe}
              label="Google & Location Infrastructure"
              apis={apis.filter((a) => a.category === 'Google')}
              modules={['Google Business Connect', 'Vendor Location', 'Local SEO Engine']}
              color="text-blue-400"
            />
            <DependencyNode
              icon={Zap}
              label="Server AI Services"
              apis={apis.filter((a) => a.category === 'AI')}
              modules={['AI Assistant', 'Job Description Generator', 'SEO Meta Assistant']}
              color="text-indigo-400"
            />
            <DependencyNode
              icon={Smartphone}
              label="Referral Bridge & Social Sync"
              apis={apis.filter((a) => a.category === 'Custom' || a.category === 'Social')}
              modules={['Job Portal Referral Bridge', 'Instagram Auto Sync', 'Vendor Profile Sync']}
              color="text-emerald-400"
            />
          </Card>
        </TabsContent>

        {/* TAB 3: AUDIT LOGS */}
        <TabsContent value="audit" className="space-y-4">
          <Card className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-100">API Audit Trail</h3>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setRefreshTick((t) => t + 1)}
                className="h-8 text-xs text-slate-400 hover:text-white"
              >
                <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Refresh
              </Button>
            </div>
            <ScrollArea className="max-h-[480px]">
              <div className="divide-y divide-slate-800/80">
                {auditLogs.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-400">
                    No API audit events recorded yet.
                  </div>
                ) : (
                  auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-800/30"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-slate-100">{log.action}</span>
                          {log.apiName && (
                            <Badge className="bg-blue-500/15 text-blue-300 border-none text-[10px]">
                              {log.apiName}
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5 truncate">{log.details}</p>
                      </div>
                      <div className="text-right shrink-0 text-[11px] text-slate-500">
                        <p className="text-slate-300">{log.adminName || 'Admin'}</p>
                        <p>{formatTimestamp(log.timestamp)}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </ScrollArea>
          </Card>
        </TabsContent>
      </Tabs>

      {/* REGISTER / EDIT API DIALOG (Secrets managed exclusively via server env vars) */}
      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent className="max-w-xl bg-[#111827] border border-slate-700 text-slate-100 rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="p-5 border-b border-slate-800 flex flex-row items-center justify-between">
            <div>
              <DialogTitle className="text-lg font-semibold text-slate-50">
                {editingId ? 'Edit API Endpoint' : 'Register API Endpoint'}
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-400">
                Track service endpoints and health status. Credentials stay stored securely in server environment secrets.
              </DialogDescription>
            </div>
            <DialogClose asChild>
              <Button variant="ghost" size="icon" className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </Button>
            </DialogClose>
          </DialogHeader>

          <form id="api-endpoint-form" onSubmit={handleSaveApi} className="p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300">API Display Name *</Label>
                <Input
                  value={formData.displayName}
                  onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
                  placeholder="e.g. Job Portal Referral API"
                  className="bg-[#0B1120] border-slate-800 text-slate-100"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300">Provider</Label>
                <Input
                  value={formData.provider}
                  onChange={(e) => setFormData({ ...formData, provider: e.target.value })}
                  placeholder="e.g. Google / Meta / Internal"
                  className="bg-[#0B1120] border-slate-800 text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300">Category</Label>
                <Select
                  value={formData.category}
                  onValueChange={(v) => setFormData({ ...formData, category: v })}
                >
                  <SelectTrigger className="bg-[#0B1120] border-slate-800 text-slate-100">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#111827] border-slate-700 text-slate-100">
                    {['Google', 'AI', 'Communication', 'Payments', 'Social', 'Custom'].map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300">Environment</Label>
                <Select
                  value={formData.environment}
                  onValueChange={(v) => setFormData({ ...formData, environment: v })}
                >
                  <SelectTrigger className="bg-[#0B1120] border-slate-800 text-slate-100">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#111827] border-slate-700 text-slate-100">
                    {['Production', 'Staging', 'Development'].map((env) => (
                      <SelectItem key={env} value={env}>
                        {env}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300">Status</Label>
                <Select
                  value={formData.status}
                  onValueChange={(v) => setFormData({ ...formData, status: v })}
                >
                  <SelectTrigger className="bg-[#0B1120] border-slate-800 text-slate-100">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#111827] border-slate-700 text-slate-100">
                    {['Active', 'Inactive', 'Error', 'Not Configured'].map((st) => (
                      <SelectItem key={st} value={st}>
                        {st}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300">Server Proxy / Endpoint Path</Label>
                <Input
                  value={formData.endpointUrl}
                  onChange={(e) => setFormData({ ...formData, endpointUrl: e.target.value })}
                  placeholder="/api/external-referral/status"
                  className="bg-[#0B1120] border-slate-800 font-mono text-xs text-slate-100"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300">Project / Service Reference</Label>
                <Input
                  value={formData.projectId}
                  onChange={(e) => setFormData({ ...formData, projectId: e.target.value })}
                  placeholder="Optional project or app ID"
                  className="bg-[#0B1120] border-slate-800 font-mono text-xs text-slate-100"
                />
              </div>
            </div>

            <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                API keys and secrets are managed exclusively in server-side environment secrets and never stored in client-editable fields.
              </span>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-slate-300">Description</Label>
              <Textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Describe what this API powers..."
                className="min-h-[80px] bg-[#0B1120] border-slate-800 text-slate-100"
              />
            </div>
          </form>

          <DialogFooter className="p-4 border-t border-slate-800 flex items-center justify-end gap-2">
            <DialogClose asChild>
              <Button type="button" variant="ghost" className="text-slate-400 text-xs">
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="submit"
              form="api-endpoint-form"
              disabled={isSaving}
              className="bg-blue-600 hover:bg-blue-500 text-white text-xs"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 mr-1.5" />
              )}
              {editingId ? 'Save Changes' : 'Register API'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StatTile({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number;
  icon: any;
  tone: string;
}) {
  return (
    <div className="rounded-xl bg-[#111827] border border-slate-800 p-4">
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>{label}</span>
        <Icon className={cn('w-4 h-4', tone)} />
      </div>
      <p className={cn('text-2xl font-semibold font-mono tabular-nums mt-2', tone)}>{value}</p>
    </div>
  );
}

function DependencyNode({
  icon: Icon,
  label,
  apis,
  modules,
  color,
}: {
  icon: any;
  label: string;
  apis: any[];
  modules: string[];
  color: string;
}) {
  return (
    <div className="p-4 rounded-xl bg-[#0B1120] border border-slate-800 space-y-3">
      <div className="flex items-center gap-2.5 border-b border-slate-800 pb-2.5">
        <Icon className={cn('w-4 h-4', color)} />
        <h4 className="text-sm font-semibold text-slate-100">{label}</h4>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="space-y-2">
          <span className="text-[11px] text-slate-500">Registered Endpoints</span>
          <div className="flex flex-wrap gap-1.5">
            {apis.length > 0 ? (
              apis.map((a) => (
                <Badge key={a.id} className="bg-blue-500/15 text-blue-300 border-none text-[11px]">
                  {a.displayName}
                </Badge>
              ))
            ) : (
              <span className="text-slate-500">None registered in this category</span>
            )}
          </div>
        </div>
        <div className="space-y-1.5">
          <span className="text-[11px] text-slate-500">Connected Modules</span>
          {modules.map((m) => (
            <div key={m} className="flex items-center gap-1.5 text-slate-300">
              <ChevronRight className="w-3 h-3 text-blue-400" /> {m}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
