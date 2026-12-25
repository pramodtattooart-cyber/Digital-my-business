'use client';

import React, { useState, useMemo } from 'react';
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy, limit } from 'firebase/firestore';
import {
  CreditCard,
  Search,
  Loader2,
  Clock,
  ShieldCheck,
  IndianRupee,
  TrendingUp,
  Store,
  RefreshCw,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import type { AggregatedOrder } from '@/hooks/use-admin-vendor-data';

interface PaymentManagementProps {
  orders?: AggregatedOrder[];
  vendors?: any[];
  isAggregating?: boolean;
  onRefresh?: () => Promise<void> | void;
}

export function PaymentManagement({
  orders,
  isAggregating,
  onRefresh,
}: PaymentManagementProps) {
  const { firestore } = useFirebase();
  const [search, setSearch] = useState('');

  const transactionsRef = useMemoFirebase(() => {
    if (orders !== undefined || !firestore) return null;
    return query(collection(firestore, 'invoices'), orderBy('createdAt', 'desc'), limit(100));
  }, [firestore, orders !== undefined]);

  const { data: fallbackTxns, isLoading: isFallbackLoading } = useCollection<any>(transactionsRef);

  const transactions = useMemo(() => {
    if (orders !== undefined) return orders;
    return (fallbackTxns || []).map((t: any) => ({
      ...t,
      _docPath: `invoices/${t.id}`,
      _vendorName: t.storeName || 'Platform Store',
    }));
  }, [orders, fallbackTxns]);

  const isLoading = orders !== undefined ? Boolean(isAggregating && transactions.length === 0) : isFallbackLoading;

  const metrics = useMemo(() => {
    let totalCollected = 0;
    let pendingAmount = 0;
    let paidCount = 0;

    transactions.forEach((t: any) => {
      const amt = Number(t.totalAmount) || 0;
      const st = String(t.status || '').toLowerCase();
      if (st === 'paid' || st === 'delivered' || st === 'completed' || st === 'confirmed') {
        totalCollected += amt;
        paidCount += 1;
      } else if (st !== 'cancelled' && st !== 'refunded') {
        pendingAmount += amt;
      }
    });

    const paidRate =
      transactions.length > 0 ? Math.round((paidCount / transactions.length) * 100) : 0;

    return {
      totalCollected,
      pendingAmount,
      paidRate,
      totalCount: transactions.length,
    };
  }, [transactions]);

  const filtered = transactions.filter((t: any) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(t.clientName || '').toLowerCase().includes(q) ||
      String(t.invoiceNo || '').toLowerCase().includes(q) ||
      String(t._vendorName || '').toLowerCase().includes(q) ||
      String(t.paymentMethod || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-20 text-left">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-5">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-gradient-to-br from-emerald-600 to-teal-600 rounded-2xl shadow-lg">
            <CreditCard className="w-7 h-7 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-black uppercase tracking-tight text-foreground leading-none">
              Live Payment Ledger
            </h2>
            <p className="text-xs font-semibold text-muted-foreground mt-1">
              Real-time payment audit computed directly from Vendor Invoices &amp; Orders
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 w-full md:w-auto">
          <div className="relative flex-1 md:w-72">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search Txn ID, customer, store..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-10 bg-background border-border pl-10 rounded-xl text-xs font-semibold"
            />
          </div>
          {onRefresh && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onRefresh()}
              disabled={isAggregating}
              className="h-10 rounded-xl font-bold text-xs shrink-0"
            >
              <RefreshCw className={cn('w-3.5 h-3.5 mr-1.5', isAggregating && 'animate-spin')} />
              Sync
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MiniStat
          label="Collected Revenue"
          value={`₹${metrics.totalCollected.toLocaleString('en-IN')}`}
          icon={IndianRupee}
          color="text-emerald-600 bg-emerald-500/10"
        />
        <MiniStat
          label="Pending Dues"
          value={`₹${metrics.pendingAmount.toLocaleString('en-IN')}`}
          icon={Clock}
          color="text-amber-600 bg-amber-500/10"
        />
        <MiniStat
          label="Paid Rate"
          value={`${metrics.paidRate}%`}
          icon={ShieldCheck}
          color="text-sky-600 bg-sky-500/10"
        />
        <MiniStat
          label="Total Transactions"
          value={String(metrics.totalCount)}
          icon={TrendingUp}
          color="text-purple-600 bg-purple-500/10"
        />
      </div>

      <Card className="bg-card border-2 border-border rounded-2xl overflow-hidden shadow-md">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/60">
              <TableRow className="border-b border-border hover:bg-transparent">
                <TableHead className="px-5 py-3.5 font-black uppercase text-[11px] text-muted-foreground">Txn / Bill ID</TableHead>
                <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Vendor Store</TableHead>
                <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Customer</TableHead>
                <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Amount (₹)</TableHead>
                <TableHead className="font-black uppercase text-[11px] text-muted-foreground text-center">Method</TableHead>
                <TableHead className="text-right px-5 font-black uppercase text-[11px] text-muted-foreground">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-36 text-center">
                    <Loader2 className="animate-spin mx-auto w-7 h-7 text-emerald-500" />
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-36 text-center text-xs font-semibold text-muted-foreground">
                    No live payment transactions yet. Payments recorded on Vendor Dashboards sync here automatically.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((txn: any) => {
                  const st = String(txn.status || 'Paid').toLowerCase();
                  const isPaid = st === 'paid' || st === 'delivered' || st === 'completed';
                  return (
                    <TableRow key={txn._docPath || txn.id} className="border-b border-border hover:bg-accent/40 transition-colors">
                      <TableCell className="px-5 py-3.5 font-mono text-emerald-700 dark:text-emerald-400 font-bold text-xs">
                        TXN-{(txn.invoiceNo || txn.id).slice(0, 10).toUpperCase()}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-bold text-[11px] gap-1.5">
                          <Store className="w-3 h-3 text-emerald-600" />
                          {txn._vendorName || txn.storeName || 'Store'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm font-bold text-foreground">
                        {txn.clientName || 'Customer'}
                      </TableCell>
                      <TableCell className="text-sm font-black text-foreground">
                        ₹{Number(txn.totalAmount || 0).toLocaleString('en-IN')}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant="secondary" className="font-bold text-[10px] uppercase">
                          {txn.paymentMethod || 'UPI / Cash'}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-5 text-right">
                        <Badge
                          className={cn(
                            'px-2.5 py-0.5 font-bold text-[10px] uppercase border-none text-white',
                            isPaid ? 'bg-emerald-600' : 'bg-amber-500'
                          )}
                        >
                          {txn.status || 'Paid'}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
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
  value: string;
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
        </div>
      </div>
    </Card>
  );
}