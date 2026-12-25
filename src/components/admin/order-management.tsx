'use client';

import React, { useState, useMemo } from 'react';
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { collection, doc, updateDoc, query, orderBy, limit, serverTimestamp } from 'firebase/firestore';
import {
  Truck,
  Search,
  Loader2,
  Package,
  Smartphone,
  User,
  MoreVertical,
  MapPin,
  Store,
  RefreshCw,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { logAdminAction } from '@/lib/admin-audit';
import type { AggregatedOrder } from '@/hooks/use-admin-vendor-data';

const statusColors: Record<string, string> = {
  paid: 'bg-emerald-600 text-white',
  pending: 'bg-amber-500 text-white',
  confirmed: 'bg-sky-600 text-white',
  processing: 'bg-purple-600 text-white',
  delivered: 'bg-emerald-700 text-white',
  unpaid: 'bg-orange-600 text-white',
  cancelled: 'bg-rose-600 text-white',
  refunded: 'bg-slate-600 text-white',
};

const ORDER_STATUS_OPTIONS = ['Paid', 'Pending', 'Confirmed', 'Processing', 'Delivered', 'Cancelled', 'Refunded'];

interface OrderManagementProps {
  orders?: AggregatedOrder[];
  isAggregating?: boolean;
  onRefresh?: () => Promise<void> | void;
}

export function OrderManagement({ orders, isAggregating, onRefresh }: OrderManagementProps) {
  const { firestore, user } = useFirebase();
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);

  const ordersRef = useMemoFirebase(() => {
    if (orders !== undefined || !firestore) return null;
    return query(collection(firestore, 'invoices'), orderBy('createdAt', 'desc'), limit(100));
  }, [firestore, orders !== undefined]);

  const { data: fallbackOrders, isLoading: isFallbackLoading } = useCollection<any>(ordersRef);

  const allOrders = useMemo(() => {
    if (orders !== undefined) return orders;
    return (fallbackOrders || []).map((o: any) => ({
      ...o,
      _docPath: `invoices/${o.id}`,
      _vendorName: o.storeName || 'Platform Invoice',
    }));
  }, [orders, fallbackOrders]);

  const isLoading = orders !== undefined ? Boolean(isAggregating && allOrders.length === 0) : isFallbackLoading;

  const getOrderDocRef = (order: any) => {
    if (!firestore) return null;
    const rawPath: string = order._docPath || `invoices/${order.id}`;
    const parts = rawPath.split('/').filter(Boolean);
    if (parts.length === 2) return doc(firestore, parts[0], parts[1]);
    if (parts.length === 4) return doc(firestore, parts[0], parts[1], parts[2], parts[3]);
    return doc(firestore, 'invoices', order.id);
  };

  const handleUpdateStatus = async (order: any, newStatus: string) => {
    if (!firestore) return;
    const docRef = getOrderDocRef(order);
    if (!docRef) return;
    try {
      await updateDoc(docRef, {
        status: newStatus,
        paymentStatus: newStatus,
        updatedAt: serverTimestamp(),
      });
      await logAdminAction(firestore, {
        adminName: user?.displayName,
        adminEmail: user?.email,
        action: 'ORDER_STATUS_UPDATED',
        target: `#${order.invoiceNo || order.id} (${order._vendorName || 'Store'}) -> ${newStatus}`,
        status: 'SUCCESS',
      });
      toast({
        title: 'Order Status Synced Live',
        description: `Updated #${order.invoiceNo || order.id} to ${newStatus} on Vendor Dashboard.`,
      });
      await onRefresh?.();
    } catch (e: any) {
      toast({ variant: 'destructive', title: 'Update Failed', description: e?.message || 'Permission denied.' });
    }
  };

  const filtered = allOrders.filter((o: any) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(o.clientName || '').toLowerCase().includes(q) ||
      String(o.invoiceNo || '').toLowerCase().includes(q) ||
      String(o._vendorName || '').toLowerCase().includes(q) ||
      String(o.clientMobile || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-20 text-left">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-5">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-gradient-to-br from-orange-500 to-rose-600 rounded-2xl shadow-lg">
            <Truck className="w-7 h-7 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-black uppercase tracking-tight text-foreground leading-none">
              Live Orders &amp; Invoices
            </h2>
            <p className="text-xs font-semibold text-muted-foreground mt-1">
              Real-time invoices &amp; orders synced from all Vendor Bill Books ({allOrders.length} total)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 w-full md:w-auto">
          <div className="relative flex-1 md:w-72">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search bill #, customer, vendor..."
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

      <Card className="bg-card border-2 border-border rounded-2xl overflow-hidden shadow-md">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/60">
              <TableRow className="border-b border-border hover:bg-transparent">
                <TableHead className="px-5 py-3.5 font-black uppercase text-[11px] text-muted-foreground">Bill / Order ID</TableHead>
                <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Vendor Store</TableHead>
                <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Customer</TableHead>
                <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Amount (₹)</TableHead>
                <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Status</TableHead>
                <TableHead className="text-right px-5 font-black uppercase text-[11px] text-muted-foreground">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-36 text-center">
                    <Loader2 className="animate-spin mx-auto w-7 h-7 text-orange-500" />
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-36 text-center text-xs font-semibold text-muted-foreground">
                    No invoices or orders recorded yet. Invoices created in Vendor Bill Books appear here live.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((order: any) => (
                  <TableRow key={order._docPath || order.id} className="border-b border-border hover:bg-accent/40 transition-colors">
                    <TableCell className="px-5 py-3.5 font-black text-orange-600 dark:text-orange-400 text-xs font-mono">
                      #{order.invoiceNo || order.id.slice(0, 8).toUpperCase()}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-bold text-[11px] gap-1.5">
                        <Store className="w-3 h-3 text-sky-600" />
                        {order._vendorName || order.storeName || 'Vendor'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="text-sm font-extrabold text-foreground">{order.clientName || 'Walk-in Customer'}</span>
                        <span className="text-[11px] font-semibold text-muted-foreground">{order.clientMobile || '—'}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm font-black text-foreground">
                        ₹{Number(order.totalAmount || 0).toLocaleString('en-IN')}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={cn(
                          'px-2.5 py-0.5 font-bold text-[10px] uppercase border-none',
                          statusColors[String(order.status || '').toLowerCase()] || 'bg-slate-600 text-white'
                        )}
                      >
                        {order.status || 'Paid'}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-5 text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button
                          onClick={() => {
                            setSelectedOrder(order);
                            setIsDetailsOpen(true);
                          }}
                          size="sm"
                          variant="outline"
                          className="h-8 px-3 rounded-lg font-bold text-xs"
                        >
                          Details
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg">
                              <MoreVertical className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-44">
                            {ORDER_STATUS_OPTIONS.map((st) => (
                              <DropdownMenuItem
                                key={st}
                                onClick={() => handleUpdateStatus(order, st)}
                                className="font-bold text-xs cursor-pointer"
                              >
                                Mark {st}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      <Dialog open={isDetailsOpen} onOpenChange={setIsDetailsOpen}>
        <DialogContent className="max-w-2xl bg-card border-2 border-border text-foreground rounded-2xl p-0 overflow-hidden shadow-2xl">
          <DialogHeader className="p-5 bg-muted/60 border-b border-border">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-orange-600 rounded-xl text-white">
                <Package className="w-5 h-5" />
              </div>
              <div className="text-left">
                <DialogTitle className="text-lg font-black uppercase">
                  Invoice #{selectedOrder?.invoiceNo || selectedOrder?.id?.slice(0, 8)}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Store: {selectedOrder?._vendorName || selectedOrder?.storeName || 'Vendor Store'}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <ScrollArea className="max-h-[70vh]">
            <div className="p-6 space-y-5 text-left">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 bg-muted/50 rounded-xl border border-border space-y-2">
                  <Label className="text-[11px] font-black uppercase text-muted-foreground">Customer</Label>
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <User className="w-4 h-4 text-sky-600" /> {selectedOrder?.clientName || 'Walk-in'}
                  </div>
                  <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
                    <Smartphone className="w-3.5 h-3.5 text-emerald-600" /> {selectedOrder?.clientMobile || '—'}
                  </div>
                  {selectedOrder?.clientAddress && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <MapPin className="w-3.5 h-3.5 text-rose-500" /> {selectedOrder.clientAddress}
                    </div>
                  )}
                </div>

                <div className="p-4 bg-muted/50 rounded-xl border border-border space-y-2">
                  <Label className="text-[11px] font-black uppercase text-muted-foreground">Settlement</Label>
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span>₹{Number(selectedOrder?.subtotal || 0).toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-muted-foreground">Tax</span>
                    <span>₹{Number(selectedOrder?.taxAmount || 0).toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between text-base font-black text-emerald-600 border-t border-border pt-2">
                    <span>Total</span>
                    <span>₹{Number(selectedOrder?.totalAmount || 0).toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>

              {Array.isArray(selectedOrder?.items) && selectedOrder.items.length > 0 && (
                <div className="space-y-2">
                  <Label className="text-[11px] font-black uppercase text-muted-foreground">Line Items</Label>
                  <div className="space-y-2">
                    {selectedOrder.items.map((item: any, i: number) => (
                      <div
                        key={i}
                        className="p-3 bg-muted/40 rounded-xl flex justify-between items-center border border-border"
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-7 h-7 rounded-lg bg-orange-600/10 text-orange-600 font-black text-xs flex items-center justify-center">
                            {i + 1}
                          </span>
                          <span className="font-bold text-xs">{item.description || item.name || 'Item'}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-[11px] text-muted-foreground">
                            {item.qty || 1} × ₹{Number(item.rate || item.price || 0).toLocaleString('en-IN')}
                          </span>
                          <p className="text-xs font-black">
                            ₹{Number(item.amount || (item.qty || 1) * (item.rate || item.price || 0)).toLocaleString('en-IN')}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>

          <DialogFooter className="p-4 bg-muted/50 border-t border-border">
            <Button variant="outline" onClick={() => setIsDetailsOpen(false)} className="h-9 px-5 text-xs font-bold">
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}