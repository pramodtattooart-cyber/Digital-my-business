'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Package,
  Phone,
  QrCode,
  RefreshCw,
  ShoppingBag,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

export interface LiveShopBookingEvent {
  id: string;
  bookingCode: string;
  vendorId: string;
  serviceType: string;
  servicePrice: number;
  date: string;
  time: string;
  name: string;
  mobile: string;
  email: string;
  location: string;
  description: string;
  referenceImages: string[];
  status: 'Pending' | 'Confirmed' | 'Completed';
  source: 'live-shop';
  createdAt: string;
  updatedAt: string;
}

export interface LiveShopOrderEvent {
  id: string;
  orderId: string;
  vendorId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  customerNote: string;
  items: Array<{
    id: string;
    name: string;
    price: number;
    qty: number;
    image?: string;
  }>;
  totalAmount: number;
  itemCount: number;
  status: 'Pending' | 'Confirmed' | 'Completed';
  source: 'live-shop';
  createdAt: string;
}

export interface LiveShopContactEvent {
  id: string;
  vendorId: string;
  name: string;
  phone: string;
  message: string;
  source: 'live-shop';
  createdAt: string;
}

export interface LiveShopAnalyticsEvent {
  totalShares: number;
  whatsapp: number;
  facebook: number;
  instagram: number;
  telegram: number;
  twitter: number;
  copy: number;
  native: number;
  qrOpens: number;
  qrDownloads: number;
  qrScans: number;
  lastSharedAt?: string;
}

export interface LiveShopEventsSnapshot {
  bookings: LiveShopBookingEvent[];
  orders: LiveShopOrderEvent[];
  contacts: LiveShopContactEvent[];
  analytics: LiveShopAnalyticsEvent;
  updatedAt?: string;
}

const EMPTY_SNAPSHOT: LiveShopEventsSnapshot = {
  bookings: [],
  orders: [],
  contacts: [],
  analytics: {
    totalShares: 0,
    whatsapp: 0,
    facebook: 0,
    instagram: 0,
    telegram: 0,
    twitter: 0,
    copy: 0,
    native: 0,
    qrOpens: 0,
    qrDownloads: 0,
    qrScans: 0,
  },
};

function formatPhoneWa(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.length === 10 ? `91${digits}` : digits;
}

function statusPillClass(status: 'Pending' | 'Confirmed' | 'Completed') {
  if (status === 'Completed') return 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40';
  if (status === 'Confirmed') return 'bg-sky-500/20 text-sky-300 border-sky-400/40';
  return 'bg-amber-500/20 text-amber-300 border-amber-400/40';
}

function formatDateTimeShort(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function useLiveShopEvents(vendorId: string | null | undefined, enabled = true) {
  const [snapshot, setSnapshot] = useState<LiveShopEventsSnapshot>(EMPTY_SNAPSHOT);
  const [isLoading, setIsLoading] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');
  const prevCountsRef = useRef<{ bookings: number; orders: number; contacts: number } | null>(null);
  const { toast } = useToast();

  const refresh = useCallback(
    async (silent = false) => {
      if (!vendorId || !enabled) return;
      if (!silent) setIsLoading(true);
      try {
        const res = await fetch(`/api/shop/events?vendorId=${encodeURIComponent(vendorId)}`, {
          cache: 'no-store',
        });
        if (!res.ok) return;
        const data = await res.json();
        if (!data?.ok) return;
        const next: LiveShopEventsSnapshot = {
          bookings: Array.isArray(data.bookings) ? data.bookings : [],
          orders: Array.isArray(data.orders) ? data.orders : [],
          contacts: Array.isArray(data.contacts) ? data.contacts : [],
          analytics: {
            ...EMPTY_SNAPSHOT.analytics,
            ...(data.analytics && typeof data.analytics === 'object' ? data.analytics : {}),
          },
          updatedAt: data.updatedAt,
        };
        setSnapshot(next);
        setLastSyncedAt(new Date().toISOString());

        const prev = prevCountsRef.current;
        if (prev && silent) {
          if (next.orders.length > prev.orders) {
            toast({
              title: 'Naya Customer Order Aaya!',
              description: `${next.orders[0]?.customerName || 'Customer'} · ₹${next.orders[0]?.totalAmount || 0}`,
            });
          } else if (next.bookings.length > prev.bookings) {
            toast({
              title: 'Nayi Appointment Booking Aayi!',
              description: `${next.bookings[0]?.name || 'Customer'} · ${next.bookings[0]?.serviceType || ''}`,
            });
          } else if (next.contacts.length > prev.contacts) {
            toast({
              title: 'Naya Customer Message Aaya!',
              description: next.contacts[0]?.name || 'Live Shop Inquiry',
            });
          }
        }
        prevCountsRef.current = {
          bookings: next.bookings.length,
          orders: next.orders.length,
          contacts: next.contacts.length,
        };
      } catch {
        // non-blocking network error
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [vendorId, enabled, toast]
  );

  useEffect(() => {
    if (!vendorId || !enabled) return;
    void refresh(false);
    const timer = window.setInterval(() => {
      void refresh(true);
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [vendorId, enabled, refresh]);

  const updateBookingStatus = useCallback(
    async (bookingId: string, status: 'Pending' | 'Confirmed' | 'Completed') => {
      if (!vendorId) return false;
      try {
        const res = await fetch('/api/shop/events', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ vendorId, bookingId, status }),
        });
        if (!res.ok) return false;
        setSnapshot((prev) => ({
          ...prev,
          bookings: prev.bookings.map((b) =>
            b.id === bookingId || b.bookingCode === bookingId
              ? { ...b, status, updatedAt: new Date().toISOString() }
              : b
          ),
        }));
        return true;
      } catch {
        return false;
      }
    },
    [vendorId]
  );

  const pendingCount =
    snapshot.orders.filter((o) => o.status === 'Pending').length +
    snapshot.bookings.filter((b) => b.status === 'Pending').length +
    snapshot.contacts.length;

  return {
    snapshot,
    isLoading,
    lastSyncedAt,
    pendingCount,
    refresh,
    updateBookingStatus,
  };
}

interface LiveShopInboxDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vendorId: string;
  businessName?: string;
  snapshot: LiveShopEventsSnapshot;
  isLoading: boolean;
  onRefresh: () => void;
  onUpdateBookingStatus: (bookingId: string, status: 'Pending' | 'Confirmed' | 'Completed') => Promise<boolean>;
  onOpenCalendar?: () => void;
}

export function LiveShopInboxDialog({
  open,
  onOpenChange,
  businessName,
  snapshot,
  isLoading,
  onRefresh,
  onUpdateBookingStatus,
  onOpenCalendar,
}: LiveShopInboxDialogProps) {
  const [tab, setTab] = useState<'orders' | 'bookings' | 'contacts' | 'analytics'>('orders');
  const { toast } = useToast();

  const cycleStatus = async (b: LiveShopBookingEvent) => {
    const nextStatus: 'Pending' | 'Confirmed' | 'Completed' =
      b.status === 'Pending' ? 'Confirmed' : b.status === 'Confirmed' ? 'Completed' : 'Pending';
    const ok = await onUpdateBookingStatus(b.id, nextStatus);
    if (ok) {
      toast({
        title: `Status Updated: ${nextStatus}`,
        description: `${b.name} (${b.bookingCode})`,
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl bg-[#0b101b] border-2 border-amber-500/70 text-white rounded-3xl p-0 overflow-hidden shadow-2xl">
        <DialogHeader className="p-5 sm:p-6 bg-gradient-to-r from-[#131b2c] via-[#1b2944] to-[#131b2c] border-b border-white/10 text-left">
          <div className="flex items-start justify-between gap-3 pr-6">
            <div>
              <DialogTitle className="text-lg sm:text-xl font-black uppercase tracking-tight flex items-center gap-2.5 text-white">
                <span className="w-9 h-9 rounded-xl bg-emerald-500 text-slate-950 flex items-center justify-center shadow shrink-0">
                  <ShoppingBag className="w-5 h-5" />
                </span>
                Live Shop Orders, Bookings &amp; Analytics
              </DialogTitle>
              <DialogDescription className="text-xs font-semibold text-slate-300 mt-1">
                {businessName || 'Your Store'} — Real-time customer orders, bookings, inquiries aur share/QR stats.
              </DialogDescription>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isLoading}
              onClick={onRefresh}
              className="border-white/25 bg-white/10 hover:bg-white/20 text-white font-bold text-xs rounded-xl shrink-0"
            >
              <RefreshCw className={cn('w-3.5 h-3.5 mr-1.5', isLoading && 'animate-spin')} />
              Refresh
            </Button>
          </div>
        </DialogHeader>

        {/* TABS */}
        <div className="px-4 sm:px-6 pt-4 flex flex-wrap gap-2 border-b border-white/10 pb-3 bg-[#0e1523]">
          {[
            { id: 'orders' as const, label: 'Orders', count: snapshot.orders.length, icon: Package },
            { id: 'bookings' as const, label: 'Bookings', count: snapshot.bookings.length, icon: Calendar },
            { id: 'contacts' as const, label: 'Messages', count: snapshot.contacts.length, icon: MessageSquare },
            {
              id: 'analytics' as const,
              label: 'Share & QR',
              count: snapshot.analytics.totalShares + snapshot.analytics.qrDownloads,
              icon: BarChart3,
            },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black uppercase border transition-all cursor-pointer',
                  active
                    ? 'bg-amber-400 text-slate-950 border-amber-200 shadow'
                    : 'bg-white/5 text-slate-200 border-white/15 hover:bg-white/10'
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
                <span
                  className={cn(
                    'px-1.5 py-0.5 rounded-md text-[10px] font-mono',
                    active ? 'bg-slate-950/20 text-slate-950' : 'bg-white/10 text-amber-300'
                  )}
                >
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* BODY */}
        <div className="p-4 sm:p-6 max-h-[62vh] overflow-y-auto space-y-3 text-left">
          {tab === 'orders' && (
            <>
              {snapshot.orders.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/20 bg-white/[0.03] p-8 text-center">
                  <ShoppingBag className="w-9 h-9 text-slate-500 mx-auto mb-2" />
                  <p className="text-sm font-black text-white">Abhi koi customer order nahi aaya hai</p>
                  <p className="text-xs text-slate-400 mt-1">
                    Jab koi customer aapki live website se cart checkout karega, woh turant yahan dikhega.
                  </p>
                </div>
              ) : (
                snapshot.orders.map((ord) => {
                  const wa = formatPhoneWa(ord.customerPhone);
                  return (
                    <div
                      key={ord.id}
                      className="rounded-2xl bg-white/[0.04] border border-white/15 p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-black text-white">{ord.customerName}</span>
                            <Badge className="font-mono text-[10px] bg-white/10 text-amber-300 border-white/20">
                              {ord.orderId}
                            </Badge>
                            <Badge className={cn('text-[10px] border', statusPillClass(ord.status))}>
                              {ord.status}
                            </Badge>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5 flex flex-wrap items-center gap-3">
                            <span>{ord.customerPhone}</span>
                            {ord.customerEmail && (
                              <span className="inline-flex items-center gap-1">
                                <Mail className="w-3 h-3" /> {ord.customerEmail}
                              </span>
                            )}
                            <span>{formatDateTimeShort(ord.createdAt)}</span>
                          </p>
                        </div>
                        <p className="text-lg font-black text-emerald-400 font-mono">
                          ₹{Number(ord.totalAmount || 0).toLocaleString('en-IN')}
                        </p>
                      </div>

                      <div className="rounded-xl bg-black/35 border border-white/10 p-2.5 space-y-1">
                        {ord.items.map((it, idx) => (
                          <div key={`${ord.id}-${idx}`} className="flex items-center justify-between text-xs gap-2">
                            <span className="text-slate-200 font-semibold truncate">
                              {it.name} <span className="text-amber-300">× {it.qty}</span>
                            </span>
                            <span className="font-mono text-white shrink-0">
                              ₹{(it.price * it.qty).toLocaleString('en-IN')}
                            </span>
                          </div>
                        ))}
                      </div>

                      {ord.customerNote && (
                        <p className="text-xs text-slate-300 bg-white/[0.03] rounded-lg px-2.5 py-1.5 border border-white/10">
                          Note: {ord.customerNote}
                        </p>
                      )}

                      <div className="flex flex-wrap gap-2 pt-1">
                        {ord.customerPhone && (
                          <a
                            href={`tel:${ord.customerPhone.replace(/\s+/g, '')}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-black"
                          >
                            <Phone className="w-3.5 h-3.5" /> Call Customer
                          </a>
                        )}
                        {wa && (
                          <a
                            href={`https://wa.me/${wa}?text=${encodeURIComponent(
                              `Namaste ${ord.customerName}, aapka order ${ord.orderId} (₹${ord.totalAmount}) receive ho gaya hai.`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black"
                          >
                            <MessageCircle className="w-3.5 h-3.5" /> WhatsApp Reply
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </>
          )}

          {tab === 'bookings' && (
            <>
              <div className="flex items-center justify-between gap-2 pb-1">
                <p className="text-xs text-slate-400">
                  Sabhi live website bookings automatically Booking Calendar mein bhi sync hoti hain.
                </p>
                {onOpenCalendar && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      onOpenChange(false);
                      onOpenCalendar();
                    }}
                    className="bg-sky-600 hover:bg-sky-500 text-white font-black text-xs rounded-xl shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5 mr-1.5" /> Open Calendar
                  </Button>
                )}
              </div>

              {snapshot.bookings.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/20 bg-white/[0.03] p-8 text-center">
                  <Calendar className="w-9 h-9 text-slate-500 mx-auto mb-2" />
                  <p className="text-sm font-black text-white">Abhi koi customer booking nahi aayi hai</p>
                  <p className="text-xs text-slate-400 mt-1">
                    Jab customer live shop website par appointment book karega, woh turant yahan dikhegi.
                  </p>
                </div>
              ) : (
                snapshot.bookings.map((bk) => {
                  const wa = formatPhoneWa(bk.mobile);
                  return (
                    <div
                      key={bk.id}
                      className="rounded-2xl bg-white/[0.04] border border-white/15 p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-black text-white">{bk.name}</span>
                            <Badge className="font-mono text-[10px] bg-white/10 text-amber-300 border-white/20">
                              {bk.bookingCode}
                            </Badge>
                            <button
                              type="button"
                              onClick={() => void cycleStatus(bk)}
                              title="Click to change booking status"
                              className={cn(
                                'px-2 py-0.5 rounded-full text-[10px] font-black border cursor-pointer hover:opacity-90',
                                statusPillClass(bk.status)
                              )}
                            >
                              {bk.status} ↻
                            </button>
                          </div>
                          <p className="text-xs font-bold text-amber-300 mt-1">
                            {bk.serviceType}
                            {bk.servicePrice > 0 && ` · ₹${bk.servicePrice.toLocaleString('en-IN')}`}
                          </p>
                        </div>
                        <div className="text-right text-xs text-slate-300 shrink-0">
                          <p className="font-black text-white inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-amber-400" /> {bk.date}
                          </p>
                          <p className="text-slate-400 flex items-center justify-end gap-1 mt-0.5">
                            <Clock className="w-3 h-3" /> {bk.time}
                          </p>
                        </div>
                      </div>

                      <div className="text-[11px] text-slate-300 space-y-1">
                        {bk.location && (
                          <p className="flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-rose-400 shrink-0" /> {bk.location}
                          </p>
                        )}
                        {bk.description && (
                          <p className="bg-black/30 rounded-lg px-2.5 py-1.5 border border-white/10 text-slate-200">
                            {bk.description}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {bk.mobile && (
                          <a
                            href={`tel:${bk.mobile.replace(/\s+/g, '')}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-black"
                          >
                            <Phone className="w-3.5 h-3.5" /> Call
                          </a>
                        )}
                        {wa && (
                          <a
                            href={`https://wa.me/${wa}?text=${encodeURIComponent(
                              `Namaste ${bk.name}, aapki booking ${bk.bookingCode} (${bk.serviceType} · ${bk.date} at ${bk.time}) status: ${bk.status}.`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black"
                          >
                            <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => void cycleStatus(bk)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-black cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-amber-300" />
                          Mark {bk.status === 'Pending' ? 'Confirmed' : bk.status === 'Confirmed' ? 'Completed' : 'Pending'}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </>
          )}

          {tab === 'contacts' && (
            <>
              {snapshot.contacts.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/20 bg-white/[0.03] p-8 text-center">
                  <MessageSquare className="w-9 h-9 text-slate-500 mx-auto mb-2" />
                  <p className="text-sm font-black text-white">Abhi koi contact inquiry nahi hai</p>
                </div>
              ) : (
                snapshot.contacts.map((cnt) => {
                  const wa = formatPhoneWa(cnt.phone);
                  return (
                    <div
                      key={cnt.id}
                      className="rounded-2xl bg-white/[0.04] border border-white/15 p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-black text-white">{cnt.name}</span>
                        <span className="text-[11px] text-slate-400">{formatDateTimeShort(cnt.createdAt)}</span>
                      </div>
                      <p className="text-xs text-slate-200">{cnt.message}</p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        {cnt.phone && (
                          <a
                            href={`tel:${cnt.phone.replace(/\s+/g, '')}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-black"
                          >
                            <Phone className="w-3.5 h-3.5" /> {cnt.phone}
                          </a>
                        )}
                        {wa && (
                          <a
                            href={`https://wa.me/${wa}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black"
                          >
                            <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </>
          )}

          {tab === 'analytics' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/35">
                  <p className="text-[10px] font-black uppercase text-emerald-300">Total Shares</p>
                  <p className="text-2xl font-black font-mono text-white mt-0.5">
                    {snapshot.analytics.totalShares}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-amber-500/15 border border-amber-500/35">
                  <p className="text-[10px] font-black uppercase text-amber-300">QR Opens</p>
                  <p className="text-2xl font-black font-mono text-white mt-0.5">
                    {snapshot.analytics.qrOpens}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-sky-500/15 border border-sky-500/35">
                  <p className="text-[10px] font-black uppercase text-sky-300">QR Downloads</p>
                  <p className="text-2xl font-black font-mono text-white mt-0.5">
                    {snapshot.analytics.qrDownloads}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-violet-500/15 border border-violet-500/35">
                  <p className="text-[10px] font-black uppercase text-violet-300">QR Scans</p>
                  <p className="text-2xl font-black font-mono text-white mt-0.5">
                    {snapshot.analytics.qrScans}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 space-y-2 text-xs">
                <p className="font-black uppercase text-amber-300 flex items-center gap-1.5 mb-2">
                  <QrCode className="w-4 h-4" /> Channel Breakdown (Live Customer Shares)
                </p>
                {[
                  { label: 'WhatsApp', val: snapshot.analytics.whatsapp, cls: 'text-emerald-400' },
                  { label: 'Facebook', val: snapshot.analytics.facebook, cls: 'text-blue-400' },
                  { label: 'Instagram', val: snapshot.analytics.instagram, cls: 'text-pink-400' },
                  { label: 'Telegram', val: snapshot.analytics.telegram, cls: 'text-sky-400' },
                  { label: 'X / Twitter', val: snapshot.analytics.twitter, cls: 'text-slate-200' },
                  { label: 'Copy Link & Native Share', val: snapshot.analytics.copy + snapshot.analytics.native, cls: 'text-amber-300' },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between py-2 px-3 rounded-xl bg-black/30 border border-white/5"
                  >
                    <span className="font-semibold text-slate-300">{row.label}</span>
                    <span className={cn('font-black font-mono text-sm', row.cls)}>{row.val}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
