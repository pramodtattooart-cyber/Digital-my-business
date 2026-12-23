'use client';

import React, { useMemo } from 'react';
import {
  Download,
  CheckCircle2,
  XCircle,
  ArrowRight,
  Sliders,
  CreditCard,
  Crown,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
} from 'recharts';
import { VENDOR_FEATURE_CATEGORIES, ALL_VENDOR_FEATURE_KEYS } from './feature-management';
import {
  downloadCsvFile,
  resolveVendorApprovalStatus,
  summarizePaymentGateways,
} from '@/lib/admin-live-utils';

export function MasterReports({
  vendors = [],
  vendorRequests = [],
  orders = [],
  bookings = [],
  products = [],
  plans = [],
  configDocs = {},
  onNavigate,
}: {
  vendors?: any[];
  vendorRequests?: any[];
  orders?: any[];
  bookings?: any[];
  products?: any[];
  plans?: any[];
  configDocs?: Record<string, any>;
  onNavigate?: (view: string) => void;
}) {
  const requestByUid = useMemo(() => {
    const map = new Map<string, any>();
    (vendorRequests || []).forEach((r: any) => {
      const uid = r.userId || r.vendorId;
      if (uid) map.set(uid, r);
    });
    return map;
  }, [vendorRequests]);

  const metrics = useMemo(() => {
    const totalVendors = vendors.length;
    let approved = 0;
    let pending = 0;
    let rejected = 0;
    let suspended = 0;

    vendors.forEach((v) => {
      const st = resolveVendorApprovalStatus(v, requestByUid.get(v.uid || v.id));
      if (st === 'Approved') approved += 1;
      else if (st === 'Pending') pending += 1;
      else if (st === 'Rejected') rejected += 1;
      else suspended += 1;
    });

    const totalRevenue = orders.reduce((acc, o) => acc + (Number(o.totalAmount) || 0), 0);
    const activeSubs = vendors.filter(
      (v) => v.subscription?.status === 'ACTIVE' || v.subscription?.status === 'TRIAL'
    ).length;

    const locks: Record<string, boolean> = configDocs?.global?.globalLocks || {};
    const lockedCount = ALL_VENDOR_FEATURE_KEYS.filter((k) => locks[k] === false).length;
    const activeFeaturesCount = ALL_VENDOR_FEATURE_KEYS.length - lockedCount;

    const gatewaySummary = summarizePaymentGateways(configDocs?.gateways);

    return {
      totalVendors,
      approved,
      pending,
      rejected,
      suspended,
      totalRevenue,
      activeSubs,
      totalFeatures: ALL_VENDOR_FEATURE_KEYS.length,
      activeFeaturesCount,
      lockedCount,
      gatewaySummary,
    };
  }, [vendors, requestByUid, orders, configDocs]);

  // Real monthly revenue computed directly from Firestore invoices
  const monthlyRevenueData = useMemo(() => {
    const buckets = new Map<string, { name: string; revenue: number; orders: number }>();
    orders.forEach((o: any) => {
      const raw = o.createdAt?.toDate
        ? o.createdAt.toDate()
        : o.date
        ? new Date(o.date)
        : null;
      if (!raw || Number.isNaN(raw.getTime())) return;
      const key = `${raw.getFullYear()}-${String(raw.getMonth() + 1).padStart(2, '0')}`;
      const label = raw.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      const cur = buckets.get(key) || { name: label, revenue: 0, orders: 0 };
      cur.revenue += Number(o.totalAmount) || 0;
      cur.orders += 1;
      buckets.set(key, cur);
    });
    return Array.from(buckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([, val]) => val);
  }, [orders]);

  // Real vendor status distribution computed from Firestore users
  const vendorBreakdownData = useMemo(
    () => [
      { name: 'Approved', count: metrics.approved },
      { name: 'Pending', count: metrics.pending },
      { name: 'Suspended', count: metrics.suspended },
      { name: 'Rejected', count: metrics.rejected },
    ],
    [metrics]
  );

  const globalLocks: Record<string, boolean> = configDocs?.global?.globalLocks || {};

  const handleExportReport = () => {
    downloadCsvFile(
      `master-live-report-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Metric', 'Live Value'],
      [
        ['Total Vendors', metrics.totalVendors],
        ['Approved Vendors', metrics.approved],
        ['Pending Approvals', metrics.pending],
        ['Suspended Vendors', metrics.suspended],
        ['Rejected Vendors', metrics.rejected],
        ['Active Subscriptions', metrics.activeSubs],
        ['Configured Plans', plans.length],
        ['Total Orders / Invoices', orders.length],
        ['Total Bookings', bookings.length],
        ['Total Products', products.length],
        ['Total Revenue (INR)', metrics.totalRevenue],
        ['Live Vendor Features', `${metrics.activeFeaturesCount}/${metrics.totalFeatures}`],
        ['Active Payment Gateways', metrics.gatewaySummary.liveNames.join(' | ') || 'None'],
      ]
    );
  };

  return (
    <div className="space-y-6 pb-20 text-left">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-50">
            Master Live Reports
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Real-time analytics across all vendors, approvals, feature switches, plans, and payment gateways.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={handleExportReport}
          className="h-9 px-4 rounded-lg border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 text-xs font-medium whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 mr-1.5" /> Export Live CSV
        </Button>
      </div>

      {/* Live Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <ReportKpi
          label="Total Vendors"
          value={metrics.totalVendors}
          sub={`${metrics.approved} approved · ${metrics.pending} pending`}
          tone="text-slate-100"
        />
        <ReportKpi
          label="Total Revenue"
          value={`₹${metrics.totalRevenue.toLocaleString('en-IN')}`}
          sub={`${orders.length} invoices · ${bookings.length} bookings`}
          tone="text-emerald-400"
        />
        <ReportKpi
          label="Active Subscriptions"
          value={metrics.activeSubs}
          sub={`${plans.length} plans configured`}
          tone="text-blue-400"
        />
        <ReportKpi
          label="Live Features"
          value={`${metrics.activeFeaturesCount}/${metrics.totalFeatures}`}
          sub={`${metrics.lockedCount} locked globally`}
          tone={metrics.lockedCount > 0 ? 'text-amber-400' : 'text-emerald-400'}
        />
        <ReportKpi
          label="Payment Gateways"
          value={`${metrics.gatewaySummary.enabledCount} Live`}
          sub={
            metrics.gatewaySummary.liveNames.length > 0
              ? metrics.gatewaySummary.liveNames.join(', ')
              : 'Not configured yet'
          }
          tone={metrics.gatewaySummary.enabledCount > 0 ? 'text-emerald-400' : 'text-amber-400'}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl bg-[#111827] border border-slate-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-100">Monthly Invoice Revenue</h3>
            <span className="text-xs text-slate-400 font-mono tabular-nums">
              {orders.length} records
            </span>
          </div>
          {monthlyRevenueData.length === 0 ? (
            <div className="h-[260px] flex flex-col items-center justify-center text-center text-xs text-slate-500">
              No invoice transactions recorded in Firestore yet. Revenue will plot here automatically.
            </div>
          ) : (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyRevenueData}>
                  <defs>
                    <linearGradient id="adminLiveRev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e293b" />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '10px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#3b82f6"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#adminLiveRev)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl bg-[#111827] border border-slate-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-100">Vendor Approval Breakdown</h3>
            <span className="text-xs text-slate-400 font-mono tabular-nums">
              {metrics.totalVendors} total
            </span>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={vendorBreakdownData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e293b" />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(148,163,184,0.08)' }}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '10px',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Live Feature Status Matrix */}
      <div className="rounded-xl bg-[#111827] border border-slate-800 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 bg-[#0B1120]/60 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-blue-400" />
            <h3 className="text-sm font-semibold text-slate-100">
              All Live Feature Switches ({metrics.activeFeaturesCount}/{metrics.totalFeatures} On)
            </h3>
          </div>
          {onNavigate && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onNavigate('features')}
              className="h-8 px-3 border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs"
            >
              Edit Switches <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </Button>
          )}
        </div>
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2.5">
          {VENDOR_FEATURE_CATEGORIES.flatMap((c) => c.items).map((item) => {
            const isOn = globalLocks[item.key] !== false;
            return (
              <div
                key={item.key}
                className="flex items-center justify-between py-1.5 border-b border-slate-800/70 text-xs"
              >
                <span className="text-slate-200 truncate pr-2">{item.title}</span>
                <span
                  className={cn(
                    'inline-flex items-center gap-1 font-mono shrink-0',
                    isOn ? 'text-emerald-400' : 'text-rose-400'
                  )}
                >
                  {isOn ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" /> Live
                    </>
                  ) : (
                    <>
                      <XCircle className="w-3.5 h-3.5" /> Locked
                    </>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Connected Payment Gateways & Plans Live Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl bg-[#111827] border border-slate-800 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800 bg-[#0B1120]/60 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-semibold text-slate-100">Payment Gateways Status</h3>
            </div>
            {onNavigate && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onNavigate('gateways')}
                className="h-8 px-3 border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs"
              >
                Configure <ArrowRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            )}
          </div>
          <div className="divide-y divide-slate-800/80">
            {metrics.gatewaySummary.items.map((gw) => (
              <div key={gw.id} className="px-5 py-3 flex items-center justify-between text-xs">
                <div>
                  <p className="font-medium text-slate-100">{gw.label}</p>
                  <p className="text-slate-500 font-mono text-[11px]">{gw.mode}</p>
                </div>
                <span
                  className={cn(
                    'font-medium',
                    gw.enabled
                      ? gw.configured
                        ? 'text-emerald-400'
                        : 'text-amber-400'
                      : 'text-slate-500'
                  )}
                >
                  {gw.enabled ? (gw.configured ? 'Live & Ready' : 'Needs Keys') : 'Disabled'}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-[#111827] border border-slate-800 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800 bg-[#0B1120]/60 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Crown className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm font-semibold text-slate-100">
                Live Subscription Plans ({plans.length})
              </h3>
            </div>
            {onNavigate && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onNavigate('plans')}
                className="h-8 px-3 border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs"
              >
                Manage Plans <ArrowRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            )}
          </div>
          <div className="divide-y divide-slate-800/80">
            {plans.map((p: any) => (
              <div key={p.id} className="px-5 py-3 flex items-center justify-between text-xs">
                <div>
                  <p className="font-medium text-slate-100">{p.name}</p>
                  <p className="text-slate-500">{p.durationDays} days · {p.storageLimit || 'Standard'}</p>
                </div>
                <div className="text-right">
                  <p className="font-mono tabular-nums font-medium text-emerald-400">
                    ₹{Number(p.offerPrice || p.price || 0).toLocaleString('en-IN')}
                  </p>
                  <p className={p.isActive !== false ? 'text-emerald-400 text-[11px]' : 'text-rose-400 text-[11px]'}>
                    {p.isActive !== false ? 'Active' : 'Paused'}
                  </p>
                </div>
              </div>
            ))}
            {plans.length === 0 && (
              <div className="px-5 py-8 text-center text-xs text-slate-500">
                No subscription plans created yet.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ReportKpi({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string | number;
  sub: string;
  tone: string;
}) {
  return (
    <div className="rounded-xl bg-[#111827] border border-slate-800 p-4">
      <p className="text-xs text-slate-400">{label}</p>
      <p className={cn('text-2xl font-semibold font-mono tabular-nums mt-1.5 truncate', tone)}>
        {value}
      </p>
      <p className="text-[11px] text-slate-500 mt-1 truncate">{sub}</p>
    </div>
  );
}