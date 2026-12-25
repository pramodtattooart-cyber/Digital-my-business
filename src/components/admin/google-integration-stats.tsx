'use client';

import React, { useMemo } from 'react';
import { Card, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  AlertCircle,
  CheckCircle2,
  SearchCode,
  Loader2,
  Users,
  Activity,
  Globe,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export function GoogleIntegrationStats({ vendors = [], isLoading }: any) {
  const stats = useMemo(() => {
    const list = Array.isArray(vendors) ? vendors : [];
    const connectedList = list.filter(
      (v: any) =>
        v.integrations?.googleBusiness?.status === 'Connected' ||
        Boolean(v.businessDetails?.googlePlaceId)
    );
    const withWebsite = list.filter((v: any) => Boolean(v.businessDetails?.website)).length;
    const missingLocation = list.filter((v: any) => !v.businessDetails?.city).length;
    return {
      total: list.length,
      connected: connectedList.length,
      withWebsite,
      missingLocation,
      connectedList,
    };
  }, [vendors]);

  if (isLoading) {
    return (
      <div className="py-20 text-center">
        <Loader2 className="animate-spin mx-auto text-blue-500 w-7 h-7" />
      </div>
    );
  }

  return (
    <div className="space-y-6 text-left pb-16">
      <div className="border-b border-slate-800 pb-4">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-50">
          Google Business Hub
        </h2>
        <p className="text-xs text-slate-400 mt-1">
          Live vendor Google Business Profile linkage and store location completeness across Firestore.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <MiniStat
          label="Connected Google Profiles"
          value={stats.connected}
          icon={Users}
          color="text-blue-400"
        />
        <MiniStat
          label="Stores With Website Linked"
          value={stats.withWebsite}
          icon={CheckCircle2}
          color="text-emerald-400"
        />
        <MiniStat
          label="Missing City / Location"
          value={stats.missingLocation}
          icon={AlertCircle}
          color="text-amber-400"
        />
      </div>

      <Card className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-3">
            <SearchCode className="w-5 h-5 text-blue-400" />
            <CardTitle className="text-sm font-semibold text-slate-100">
              Connected Vendor Listings ({stats.connectedList.length})
            </CardTitle>
          </div>
          <Badge className="bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-[10px]">
            <Activity className="w-3 h-3 mr-1" /> Live Firestore Sync
          </Badge>
        </div>

        {stats.connectedList.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            No vendors have connected a Google Business Profile yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {stats.connectedList.slice(0, 15).map((v: any) => (
              <div key={v.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-100 truncate">
                    {v.businessDetails?.name || v.displayName || 'Unnamed Vendor'}
                  </p>
                  <p className="text-xs text-slate-400 truncate">
                    {v.businessDetails?.city || 'Location pending'} · {v.email || 'No email'}
                  </p>
                </div>
                <Badge className="bg-blue-500/15 text-blue-300 border border-blue-500/30 text-[10px] shrink-0">
                  <Globe className="w-3 h-3 mr-1" /> Connected
                </Badge>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function MiniStat({
  label,
  value,
  icon: Icon,
  color,
}: {
  label: string;
  value: number;
  icon: any;
  color: string;
}) {
  return (
    <div className="rounded-xl bg-[#111827] border border-slate-800 p-4">
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>{label}</span>
        <Icon className={cn('w-4 h-4', color)} />
      </div>
      <p className={cn('text-2xl font-semibold font-mono tabular-nums mt-2', color)}>{value}</p>
    </div>
  );
}
