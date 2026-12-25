'use client';

import React, { useMemo, useState } from 'react';
import { useTheme } from 'next-themes';
import { useFirebase } from '@/firebase';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Briefcase,
  History,
  CheckCircle2,
  RefreshCw,
  Store,
  BarChart3,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { logAdminAction } from '@/lib/admin-audit';
import type { AggregatedExpense, AggregatedOrder } from '@/hooks/use-admin-vendor-data';

interface FinanceHubProps {
  orders?: AggregatedOrder[];
  expenses?: AggregatedExpense[];
  withdrawals?: any[];
  vendors?: any[];
  isAggregating?: boolean;
  onRefresh?: () => Promise<void> | void;
}

export function FinanceHub({
  orders = [],
  expenses = [],
  withdrawals = [],
  isAggregating,
  onRefresh,
}: FinanceHubProps) {
  const { firestore, user } = useFirebase();
  const { toast } = useToast();
  const { resolvedTheme } = useTheme();
  const isNight = resolvedTheme === 'dark';
  const [updatingWithdrawalId, setUpdatingWithdrawalId] = useState<string | null>(null);

  const summary = useMemo(() => {
    const grossRevenue = orders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
    const totalTax = orders.reduce((sum, o) => sum + (Number(o.taxAmount) || 0), 0);
    const totalExpenses = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const netVolume = Math.max(0, grossRevenue - totalExpenses);
    const pendingWithdrawals = withdrawals
      .filter((w) => String(w.status || 'pending').toLowerCase() === 'pending')
      .reduce((sum, w) => sum + (Number(w.amount) || 0), 0);

    // Real monthly trend computed from orders & expenses
    const buckets = new Map<string, { name: string; revenue: number; expenses: number }>();
    const toDateObj = (val: any): Date | null => {
      if (!val) return null;
      if (typeof val?.toDate === 'function') return val.toDate();
      const d = new Date(val);
      return Number.isNaN(d.getTime()) ? null : d;
    };

    orders.forEach((o) => {
      const d = toDateObj(o.createdAt || o.date);
      if (!d) return;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      const cur = buckets.get(key) || { name: label, revenue: 0, expenses: 0 };
      cur.revenue += Number(o.totalAmount) || 0;
      buckets.set(key, cur);
    });

    expenses.forEach((e) => {
      const d = toDateObj(e.createdAt || e.date);
      if (!d) return;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      const cur = buckets.get(key) || { name: label, revenue: 0, expenses: 0 };
      cur.expenses += Number(e.amount) || 0;
      buckets.set(key, cur);
    });

    const chartData = Array.from(buckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([, v]) => v);

    // Per-vendor live revenue leaderboard
    const vendorMap = new Map<string, { name: string; revenue: number; count: number }>();
    orders.forEach((o) => {
      const key = o._vendorId || o._vendorName || 'store';
      const cur = vendorMap.get(key) || { name: o._vendorName || 'Vendor Store', revenue: 0, count: 0 };
      cur.revenue += Number(o.totalAmount) || 0;
      cur.count += 1;
      vendorMap.set(key, cur);
    });
    const topVendors = Array.from(vendorMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6);

    return {
      grossRevenue,
      totalTax,
      totalExpenses,
      netVolume,
      pendingWithdrawals,
      chartData,
      topVendors,
    };
  }, [orders, expenses, withdrawals]);

  const handleApproveWithdrawal = async (w: any) => {
    if (!firestore || !w.id) return;
    setUpdatingWithdrawalId(w.id);
    try {
      await updateDoc(doc(firestore, 'withdrawals', w.id), {
        status: 'paid',
        paidAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logAdminAction(firestore, {
        adminName: user?.displayName,
        adminEmail: user?.email,
        action: 'WITHDRAWAL_APPROVED',
        target: `${w.vendorName || w.userId || w.id} (₹${w.amount || 0})`,
        status: 'SUCCESS',
      });
      toast({ title: 'Payout Marked Paid', description: `Withdrawal #${w.id.slice(0, 8)} settled.` });
      await onRefresh?.();
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Settlement Failed', description: err?.message || 'Permission denied.' });
    } finally {
      setUpdatingWithdrawalId(null);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-20 text-left">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-5">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-gradient-to-br from-emerald-600 to-sky-600 rounded-2xl shadow-lg">
            <Wallet className="w-7 h-7 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-black uppercase tracking-tight text-foreground leading-none">
              Live Finance Hub
            </h2>
            <p className="text-xs font-semibold text-muted-foreground mt-1">
              Real revenue, expenses, GST/tax &amp; payouts aggregated across all Vendor Dashboards
            </p>
          </div>
        </div>
        {onRefresh && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onRefresh()}
            disabled={isAggregating}
            className="h-10 rounded-xl font-bold text-xs self-start md:self-auto"
          >
            <RefreshCw className={cn('w-3.5 h-3.5 mr-1.5', isAggregating && 'animate-spin')} />
            Sync Ledger
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <FinanceStat
          label="Gross Invoice Volume"
          value={`₹${summary.grossRevenue.toLocaleString('en-IN')}`}
          sub={`${orders.length} live invoices`}
          icon={TrendingUp}
          color="text-emerald-600 bg-emerald-500/10"
        />
        <FinanceStat
          label="Vendor Expenses"
          value={`₹${summary.totalExpenses.toLocaleString('en-IN')}`}
          sub={`${expenses.length} recorded entries`}
          icon={TrendingDown}
          color="text-rose-600 bg-rose-500/10"
        />
        <FinanceStat
          label="Net Operating Flow"
          value={`₹${summary.netVolume.toLocaleString('en-IN')}`}
          sub={`GST/Tax: ₹${summary.totalTax.toLocaleString('en-IN')}`}
          icon={Briefcase}
          color="text-sky-600 bg-sky-500/10"
        />
        <FinanceStat
          label="Pending Withdrawals"
          value={`₹${summary.pendingWithdrawals.toLocaleString('en-IN')}`}
          sub={`${withdrawals.length} payout requests`}
          icon={History}
          color="text-amber-600 bg-amber-500/10"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-8 bg-card border-2 border-border rounded-2xl p-5 shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4 mb-4">
            <div>
              <h3 className="text-base font-black text-foreground">Revenue vs Vendor Expenses</h3>
              <p className="text-xs text-muted-foreground">Live monthly cashflow from Firestore</p>
            </div>
            <div className="flex items-center gap-4 text-xs font-bold">
              <span className="flex items-center gap-1.5 text-emerald-600">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Revenue
              </span>
              <span className="flex items-center gap-1.5 text-rose-600">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Expenses
              </span>
            </div>
          </div>

          {summary.chartData.length === 0 ? (
            <div className="h-[300px] flex flex-col items-center justify-center text-center px-4">
              <BarChart3 className="w-8 h-8 text-muted-foreground/40 mb-2" />
              <p className="text-sm font-bold text-foreground">No financial timeline yet</p>
              <p className="text-xs text-muted-foreground mt-1">
                Monthly cashflow charts appear automatically once vendors record bills or expenses.
              </p>
            </div>
          ) : (
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={summary.chartData}>
                  <defs>
                    <linearGradient id="finRev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="finExp" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.24} />
                      <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isNight ? '#1e293b' : '#e2e8f0'} />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: isNight ? '#94a3b8' : '#475569' }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: isNight ? '#94a3b8' : '#475569' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isNight ? '#0f172a' : '#ffffff',
                      border: '1px solid #38bdf8',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Area type="monotone" dataKey="revenue" stroke="#10b981" strokeWidth={3} fill="url(#finRev)" />
                  <Area type="monotone" dataKey="expenses" stroke="#f43f5e" strokeWidth={2.5} fill="url(#finExp)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <div className="lg:col-span-4 space-y-5">
          <Card className="bg-card border-2 border-border rounded-2xl p-5 shadow-md space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-muted-foreground border-b border-border pb-2.5">
              Top Vendor Revenue (Live)
            </h4>
            {summary.topVendors.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">No vendor invoice revenue recorded yet.</p>
            ) : (
              <div className="space-y-2.5">
                {summary.topVendors.map((v, i) => (
                  <div key={i} className="flex items-center justify-between p-3 bg-muted/50 rounded-xl border border-border">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Store className="w-4 h-4 text-emerald-600 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-foreground truncate">{v.name}</p>
                        <p className="text-[10px] text-muted-foreground">{v.count} bills</p>
                      </div>
                    </div>
                    <span className="text-xs font-black text-emerald-600 font-mono shrink-0">
                      ₹{v.revenue.toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="bg-card border-2 border-border rounded-2xl p-5 shadow-md space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-muted-foreground border-b border-border pb-2.5">
              Withdrawal Requests ({withdrawals.length})
            </h4>
            {withdrawals.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">No pending withdrawal requests.</p>
            ) : (
              <div className="space-y-2.5">
                {withdrawals.slice(0, 5).map((w: any) => {
                  const isPaid = String(w.status || '').toLowerCase() === 'paid';
                  return (
                    <div key={w.id} className="flex items-center justify-between gap-2 p-3 bg-muted/50 rounded-xl border border-border">
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-foreground truncate">
                          {w.vendorName || w.userName || w.userId?.slice(0, 10) || 'Vendor'}
                        </p>
                        <p className="text-xs font-mono font-bold text-emerald-600">
                          ₹{Number(w.amount || 0).toLocaleString('en-IN')}
                        </p>
                      </div>
                      {isPaid ? (
                        <Badge className="bg-emerald-600 text-white text-[10px]">
                          <CheckCircle2 className="w-3 h-3 mr-1" /> Paid
                        </Badge>
                      ) : (
                        <Button
                          size="sm"
                          disabled={updatingWithdrawalId === w.id}
                          onClick={() => handleApproveWithdrawal(w)}
                          className="h-7 px-3 text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
                        >
                          Mark Paid
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

function FinanceStat({
  label,
  value,
  sub,
  icon: Icon,
  color,
}: {
  label: string;
  value: string;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}) {
  return (
    <Card className="bg-card border-2 border-border rounded-2xl p-4 shadow-sm text-left">
      <div className="flex items-center gap-3.5">
        <div className={cn('p-2.5 rounded-xl shrink-0', color)}>
          <Icon className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-black text-muted-foreground uppercase tracking-wider truncate">{label}</p>
          <h3 className="text-xl font-black font-mono tabular-nums text-foreground truncate">{value}</h3>
          <p className="text-[10px] font-semibold text-muted-foreground truncate">{sub}</p>
        </div>
      </div>
    </Card>
  );
}