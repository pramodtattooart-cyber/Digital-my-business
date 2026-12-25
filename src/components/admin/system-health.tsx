'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useFirebase } from '@/firebase';
import { doc, getDocFromServer } from 'firebase/firestore';
import {
  Cpu,
  ShieldCheck,
  Zap,
  Database,
  Globe,
  RefreshCw,
  Loader2,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface SystemHealthProps {
  vendorsCount?: number;
  ordersCount?: number;
  productsCount?: number;
  lastSyncedAt?: string | null;
  onRefresh?: () => Promise<void> | void;
}

interface ProbeState {
  firestoreStatus: 'ONLINE' | 'ERROR' | 'CHECKING';
  firestoreLatencyMs: number | null;
  apiStatus: 'CONNECTED' | 'ERROR' | 'CHECKING';
  apiLatencyMs: number | null;
  authStatus: 'VERIFIED' | 'GUEST';
  authEmail: string;
  checkedAt: string | null;
}

export function SystemHealth({
  vendorsCount = 0,
  ordersCount = 0,
  productsCount = 0,
  lastSyncedAt,
  onRefresh,
}: SystemHealthProps) {
  const { firestore, user } = useFirebase();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [probe, setProbe] = useState<ProbeState>({
    firestoreStatus: 'CHECKING',
    firestoreLatencyMs: null,
    apiStatus: 'CHECKING',
    apiLatencyMs: null,
    authStatus: user?.emailVerified ? 'VERIFIED' : 'GUEST',
    authEmail: user?.email || 'Not signed in',
    checkedAt: null,
  });

  const runLiveDiagnostics = useCallback(async () => {
    setIsRefreshing(true);
    let firestoreStatus: 'ONLINE' | 'ERROR' = 'ERROR';
    let firestoreLatencyMs: number | null = null;
    let apiStatus: 'CONNECTED' | 'ERROR' = 'ERROR';
    let apiLatencyMs: number | null = null;

    // 1. Real Firestore server round-trip probe
    if (firestore) {
      const t0 = performance.now();
      try {
        await getDocFromServer(doc(firestore, 'system_config', 'global'));
        firestoreLatencyMs = Math.max(1, Math.round(performance.now() - t0));
        firestoreStatus = 'ONLINE';
      } catch {
        firestoreLatencyMs = Math.max(1, Math.round(performance.now() - t0));
        firestoreStatus = 'ERROR';
      }
    }

    // 2. Real backend API route probe
    const apiStart = performance.now();
    try {
      const res = await fetch('/api/vendors/directory', { cache: 'no-store' });
      apiLatencyMs = Math.max(1, Math.round(performance.now() - apiStart));
      apiStatus = res.ok ? 'CONNECTED' : 'ERROR';
    } catch {
      apiLatencyMs = Math.max(1, Math.round(performance.now() - apiStart));
      apiStatus = 'ERROR';
    }

    if (onRefresh) {
      await Promise.resolve(onRefresh()).catch(() => {});
    }

    setProbe({
      firestoreStatus,
      firestoreLatencyMs,
      apiStatus,
      apiLatencyMs,
      authStatus: user?.emailVerified ? 'VERIFIED' : 'GUEST',
      authEmail: user?.email || 'Local Session',
      checkedAt: new Date().toLocaleTimeString('en-IN'),
    });
    setIsRefreshing(false);
  }, [firestore, user?.email, user?.emailVerified, onRefresh]);

  useEffect(() => {
    runLiveDiagnostics();
  }, [runLiveDiagnostics]);

  const allHealthy = probe.firestoreStatus === 'ONLINE' && probe.apiStatus === 'CONNECTED';

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-20 text-left">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-5">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-gradient-to-br from-emerald-600 to-teal-600 rounded-2xl shadow-lg">
            <Cpu className="w-7 h-7 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-black uppercase tracking-tight text-foreground leading-none">
              Live System Health
            </h2>
            <p className="text-xs font-semibold text-muted-foreground mt-1">
              Real-time Firestore, Auth &amp; API server probe{probe.checkedAt ? ` · Last checked ${probe.checkedAt}` : ''}
            </p>
          </div>
        </div>
        <Button
          onClick={runLiveDiagnostics}
          disabled={isRefreshing}
          className="h-10 px-5 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase text-xs rounded-xl shadow self-start md:self-auto"
        >
          {isRefreshing ? <Loader2 className="animate-spin mr-2 w-4 h-4" /> : <RefreshCw className="mr-2 w-4 h-4" />}
          Run Live Probe
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <ProbeCard
          icon={Database}
          label="Cloud Firestore"
          status={probe.firestoreStatus}
          detail={probe.firestoreLatencyMs !== null ? `${probe.firestoreLatencyMs} ms RTT` : 'Testing...'}
          ok={probe.firestoreStatus === 'ONLINE'}
        />
        <ProbeCard
          icon={Zap}
          label="Backend APIs"
          status={probe.apiStatus}
          detail={probe.apiLatencyMs !== null ? `${probe.apiLatencyMs} ms response` : 'Testing...'}
          ok={probe.apiStatus === 'CONNECTED'}
        />
        <ProbeCard
          icon={ShieldCheck}
          label="Firebase Auth"
          status={probe.authStatus}
          detail={probe.authEmail}
          ok={probe.authStatus === 'VERIFIED'}
        />
        <ProbeCard
          icon={Globe}
          label="Synced Live Records"
          status={`${vendorsCount} Stores`}
          detail={`${productsCount} products · ${ordersCount} invoices`}
          ok={true}
        />
      </div>

      <Card className="bg-card border-2 border-border rounded-2xl p-6 shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className={cn(
                'p-3 rounded-xl',
                allHealthy ? 'bg-emerald-500/10 text-emerald-600' : 'bg-amber-500/10 text-amber-600'
              )}
            >
              {allHealthy ? <CheckCircle2 className="w-6 h-6" /> : <AlertTriangle className="w-6 h-6" />}
            </div>
            <div>
              <h3 className="text-base font-black text-foreground">
                {allHealthy ? 'All Live Services Connected & Responding' : 'One or More Checks Need Attention'}
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {lastSyncedAt
                  ? `Vendor subcollections last synced at ${new Date(lastSyncedAt).toLocaleTimeString('en-IN')}`
                  : 'Click "Run Live Probe" to refresh Firestore & API timings.'}
              </p>
            </div>
          </div>
          <Badge className={cn('text-xs font-bold px-4 py-1 text-white w-fit', allHealthy ? 'bg-emerald-600' : 'bg-amber-600')}>
            {allHealthy ? 'LIVE & SYNCED' : 'CHECK REQUIRED'}
          </Badge>
        </div>
      </Card>
    </div>
  );
}

function ProbeCard({
  icon: Icon,
  label,
  status,
  detail,
  ok,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  status: string;
  detail: string;
  ok: boolean;
}) {
  return (
    <Card className="bg-card border-2 border-border rounded-2xl p-5 shadow-sm space-y-3 text-left">
      <div className="flex items-center justify-between">
        <div className={cn('p-2.5 rounded-xl', ok ? 'bg-emerald-500/10 text-emerald-600' : 'bg-amber-500/10 text-amber-600')}>
          <Icon className="w-5 h-5" />
        </div>
        <span className={cn('w-2.5 h-2.5 rounded-full', ok ? 'bg-emerald-500' : 'bg-amber-500')} />
      </div>
      <div>
        <p className="text-[10px] font-black uppercase text-muted-foreground tracking-wider">{label}</p>
        <p className="text-lg font-black text-foreground mt-0.5">{status}</p>
        <p className="text-[11px] font-semibold text-muted-foreground truncate mt-0.5">{detail}</p>
      </div>
    </Card>
  );
}