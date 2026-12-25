'use client';

import React, { useState, useMemo } from 'react';
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { collection, doc, updateDoc, query, orderBy, limit, serverTimestamp } from 'firebase/firestore';
import {
  Search,
  Loader2,
  User,
  CalendarCheck,
  Smartphone,
  MoreVertical,
  Store,
  RefreshCw,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { logAdminAction } from '@/lib/admin-audit';
import type { AggregatedBooking } from '@/hooks/use-admin-vendor-data';

const statusColors: Record<string, string> = {
  pending: 'bg-amber-500 text-white',
  confirmed: 'bg-sky-600 text-white',
  cancelled: 'bg-rose-600 text-white',
  completed: 'bg-emerald-600 text-white',
};

const BOOKING_STATUS_OPTIONS = ['pending', 'confirmed', 'completed', 'cancelled'];

interface BookingManagementProps {
  bookings?: AggregatedBooking[];
  isAggregating?: boolean;
  onRefresh?: () => Promise<void> | void;
}

export function BookingManagement({ bookings, isAggregating, onRefresh }: BookingManagementProps) {
  const { firestore, user } = useFirebase();
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [selectedBooking, setSelectedBooking] = useState<any>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);

  const bookingsRef = useMemoFirebase(() => {
    if (bookings !== undefined || !firestore) return null;
    return query(collection(firestore, 'bookings'), orderBy('createdAt', 'desc'), limit(100));
  }, [firestore, bookings !== undefined]);

  const { data: fallbackBookings, isLoading: isFallbackLoading } = useCollection<any>(bookingsRef);

  const allBookings = useMemo(() => {
    if (bookings !== undefined) return bookings;
    return (fallbackBookings || []).map((b: any) => ({
      ...b,
      _docPath: `bookings/${b.id}`,
      _vendorName: b.vendorName || 'Platform Booking',
    }));
  }, [bookings, fallbackBookings]);

  const isLoading = bookings !== undefined ? Boolean(isAggregating && allBookings.length === 0) : isFallbackLoading;

  const getBookingDocRef = (booking: any) => {
    if (!firestore) return null;
    const rawPath: string = booking._docPath || `bookings/${booking.id}`;
    const parts = rawPath.split('/').filter(Boolean);
    if (parts.length === 2) return doc(firestore, parts[0], parts[1]);
    if (parts.length === 4) return doc(firestore, parts[0], parts[1], parts[2], parts[3]);
    return doc(firestore, 'bookings', booking.id);
  };

  const handleUpdateStatus = async (booking: any, newStatus: string) => {
    if (!firestore) return;
    const docRef = getBookingDocRef(booking);
    if (!docRef) return;
    try {
      await updateDoc(docRef, { status: newStatus, updatedAt: serverTimestamp() });
      await logAdminAction(firestore, {
        adminName: user?.displayName,
        adminEmail: user?.email,
        action: 'BOOKING_STATUS_UPDATED',
        target: `${booking.customerName} (${booking._vendorName || 'Store'}) -> ${newStatus}`,
        status: 'SUCCESS',
      });
      toast({
        title: 'Appointment Updated Live',
        description: `Status changed to ${newStatus.toUpperCase()} on Vendor Dashboard.`,
      });
      await onRefresh?.();
    } catch (e: any) {
      toast({ variant: 'destructive', title: 'Update Failed', description: e?.message || 'Permission denied.' });
    }
  };

  const filtered = allBookings.filter((b: any) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(b.customerName || '').toLowerCase().includes(q) ||
      String(b.serviceName || '').toLowerCase().includes(q) ||
      String(b._vendorName || '').toLowerCase().includes(q) ||
      String(b.mobile || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-20 text-left">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-5">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-gradient-to-br from-sky-600 to-blue-700 rounded-2xl shadow-lg">
            <CalendarCheck className="w-7 h-7 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-black uppercase tracking-tight text-foreground leading-none">
              Live Bookings &amp; Appointments
            </h2>
            <p className="text-xs font-semibold text-muted-foreground mt-1">
              Connected to all Vendor Appointments &amp; Service Bookings ({allBookings.length} total)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 w-full md:w-auto">
          <div className="relative flex-1 md:w-72">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search customer, service, store..."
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
                <TableHead className="px-5 py-3.5 font-black uppercase text-[11px] text-muted-foreground">Customer</TableHead>
                <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Vendor Store</TableHead>
                <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Service</TableHead>
                <TableHead className="font-black uppercase text-[11px] text-muted-foreground text-center">Date &amp; Time</TableHead>
                <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Status</TableHead>
                <TableHead className="text-right px-5 font-black uppercase text-[11px] text-muted-foreground">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-36 text-center">
                    <Loader2 className="animate-spin mx-auto w-7 h-7 text-sky-500" />
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-36 text-center text-xs font-semibold text-muted-foreground">
                    No bookings found yet. Appointments booked on Vendor Dashboards appear here automatically.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((booking: any) => (
                  <TableRow key={booking._docPath || booking.id} className="border-b border-border hover:bg-accent/40 transition-colors">
                    <TableCell className="px-5 py-3.5">
                      <div className="flex flex-col">
                        <span className="text-sm font-extrabold text-foreground">{booking.customerName}</span>
                        <span className="text-[11px] font-semibold text-muted-foreground">{booking.mobile || '—'}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-bold text-[11px] gap-1.5">
                        <Store className="w-3 h-3 text-sky-600" />
                        {booking._vendorName || 'Vendor'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="font-bold text-[11px]">
                        {booking.serviceName || 'Appointment'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="flex flex-col leading-tight">
                        <span className="text-xs font-bold text-foreground">{booking.date || '—'}</span>
                        <span className="text-[10px] font-semibold text-muted-foreground">{booking.time || ''}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={cn(
                          'px-2.5 py-0.5 font-bold text-[10px] uppercase border-none',
                          statusColors[String(booking.status || '').toLowerCase()] || 'bg-slate-600 text-white'
                        )}
                      >
                        {booking.status || 'pending'}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-5 text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button
                          onClick={() => {
                            setSelectedBooking(booking);
                            setIsDetailsOpen(true);
                          }}
                          size="sm"
                          variant="outline"
                          className="h-8 px-3 rounded-lg font-bold text-xs"
                        >
                          View
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg">
                              <MoreVertical className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-40">
                            {BOOKING_STATUS_OPTIONS.map((st) => (
                              <DropdownMenuItem
                                key={st}
                                onClick={() => handleUpdateStatus(booking, st)}
                                className="font-bold text-xs uppercase cursor-pointer"
                              >
                                {st}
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
        <DialogContent className="max-w-lg bg-card border-2 border-border text-foreground rounded-2xl p-0 overflow-hidden shadow-2xl">
          <DialogHeader className="p-5 bg-muted/60 border-b border-border">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-sky-600 rounded-xl text-white">
                <CalendarCheck className="w-5 h-5" />
              </div>
              <div className="text-left">
                <DialogTitle className="text-lg font-black uppercase">Booking Details</DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Store: {selectedBooking?._vendorName || 'Vendor'}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="p-6 space-y-4 text-left">
            <div className="p-4 bg-muted/50 rounded-xl border border-border flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-sky-500/10 rounded-xl text-sky-600">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-base font-black text-foreground">{selectedBooking?.customerName}</h4>
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <Smartphone className="w-3.5 h-3.5" /> {selectedBooking?.mobile || '—'}
                  </p>
                </div>
              </div>
              <Badge
                className={cn(
                  'px-3 py-1 font-bold text-[10px] uppercase border-none',
                  statusColors[String(selectedBooking?.status || '').toLowerCase()] || 'bg-slate-600 text-white'
                )}
              >
                {selectedBooking?.status}
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 bg-muted/40 rounded-xl border border-border">
                <Label className="text-[10px] font-black uppercase text-muted-foreground">Date &amp; Slot</Label>
                <p className="text-sm font-black mt-1">{selectedBooking?.date || '—'}</p>
                <p className="text-xs text-muted-foreground">{selectedBooking?.time || ''}</p>
              </div>
              <div className="p-3.5 bg-muted/40 rounded-xl border border-border">
                <Label className="text-[10px] font-black uppercase text-muted-foreground">Service</Label>
                <p className="text-sm font-black mt-1 text-sky-600 dark:text-sky-400">
                  {selectedBooking?.serviceName || 'Appointment'}
                </p>
              </div>
            </div>

            {selectedBooking?.notes && (
              <div className="p-3.5 bg-muted/40 rounded-xl border border-border">
                <Label className="text-[10px] font-black uppercase text-muted-foreground">Notes</Label>
                <p className="text-xs font-medium text-foreground mt-1">{selectedBooking.notes}</p>
              </div>
            )}
          </div>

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