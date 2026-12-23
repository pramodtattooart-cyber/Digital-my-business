'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Wallet,
  TrendingUp,
  IndianRupee,
  Clock,
  Loader2,
  ArrowLeft,
  PlusCircle,
  Receipt,
  ArrowDownLeft,
  ArrowUpRight,
  Search,
  Trash2,
  CheckCircle2,
  Building2,
  Smartphone,
  CreditCard,
  Banknote,
  Zap,
  Sparkles,
  FileText,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { useUser, useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import {
  collection,
  query,
  limit,
  where,
  doc,
  setDoc,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { useAppState } from '@/context/app-state-provider';
import {
  readLocalBillsRaw,
  readLocalTopups,
  saveLocalTopups,
  readLocalWithdrawals,
  saveLocalWithdrawals,
  type WalletTopupMethod,
  type WalletTopupRecord,
  type WalletWithdrawalRecord,
} from '@/lib/client-wallet-sync';

type NormalizedBillPayment = {
  id: string;
  billNo: string;
  clientName: string;
  phone: string;
  hub: string;
  date: string;
  grandTotal: number;
  paidAmount: number;
  balanceDue: number;
  status: 'PAID' | 'PARTIAL' | 'UNPAID';
  createdAtMs: number;
};

const QUICK_ADD_AMOUNTS = [500, 1000, 2000, 5000, 10000];

const TOPUP_METHODS: { id: WalletTopupMethod; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'UPI', label: 'UPI', icon: Smartphone },
  { id: 'Bank Transfer', label: 'Bank', icon: Building2 },
  { id: 'Cash Deposit', label: 'Cash', icon: Banknote },
  { id: 'Card', label: 'Card', icon: CreditCard },
];

function formatINR(value: number): string {
  const num = Number.isFinite(value) ? value : 0;
  return `₹${Math.round(num).toLocaleString('en-IN')}`;
}

function toTimestampMs(val: any, fallbackDate?: string): number {
  if (!val) {
    if (fallbackDate) {
      const parsed = Date.parse(fallbackDate);
      if (!Number.isNaN(parsed)) return parsed;
    }
    return 0;
  }
  if (typeof val === 'number') return val;
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (typeof val?.toDate === 'function') {
    return val.toDate().getTime();
  }
  if (typeof val?.seconds === 'number') {
    return val.seconds * 1000;
  }
  return 0;
}

function normalizeInvoiceToPayment(raw: any): NormalizedBillPayment {
  const billNo = String(raw.billNo || raw.invoiceNumber || raw.id || 'BILL').replace(/^#/, '');
  const clientName = String(raw.clientName || raw.customerName || raw.name || 'Walk-In Client');
  const phone = String(raw.phone || raw.customerPhone || '');
  const hub = String(raw.hub || raw.branch || raw.storeName || 'Main Hub');
  const date =
    typeof raw.date === 'string' && raw.date.trim()
      ? raw.date.slice(0, 10)
      : new Date(toTimestampMs(raw.createdAt) || Date.now()).toISOString().slice(0, 10);

  // Calculate grandTotal if missing (e.g. raw local bill record with items)
  let grandTotal = Number(raw.grandTotal ?? raw.totalAmount ?? NaN);
  if (!Number.isFinite(grandTotal)) {
    const subtotal = Array.isArray(raw.items)
      ? raw.items.reduce(
          (sum: number, it: any) => sum + (Number(it.qty) || 0) * (Number(it.rate) || 0),
          0
        )
      : 0;
    const disc =
      raw.discMode === 'pct'
        ? subtotal * (Math.min(100, Math.max(0, Number(raw.discVal) || 0)) / 100)
        : Math.max(0, Number(raw.discVal) || 0);
    const taxable = Math.max(0, subtotal - disc);
    const gstAmt = Math.round(taxable * ((Number(raw.gstPct) || 0) / 100));
    grandTotal = Math.round(taxable + gstAmt);
  }
  grandTotal = Math.max(0, Math.round(grandTotal));

  const rawPaid = raw.advancePaid ?? raw.paidAmount ?? raw.advance;
  let paidAmount = Number.isFinite(Number(rawPaid)) ? Math.max(0, Math.round(Number(rawPaid))) : 0;
  if (rawPaid === undefined && String(raw.status || '').toUpperCase() === 'PAID') {
    paidAmount = grandTotal;
  }

  const balanceDue =
    Number.isFinite(Number(raw.balanceDue)) && raw.balanceDue !== undefined
      ? Math.max(0, Math.round(Number(raw.balanceDue)))
      : Math.max(0, grandTotal - paidAmount);

  const status: 'PAID' | 'PARTIAL' | 'UNPAID' =
    grandTotal > 0 && balanceDue <= 0 ? 'PAID' : paidAmount > 0 ? 'PARTIAL' : 'UNPAID';

  return {
    id: String(raw.id || billNo),
    billNo,
    clientName,
    phone,
    hub,
    date,
    grandTotal,
    paidAmount,
    balanceDue,
    status,
    createdAtMs: toTimestampMs(raw.createdAt || raw.updatedAt, date),
  };
}

export default function VendorWalletPage() {
  const { toast } = useToast();
  const { user } = useUser();
  const { firestore, areServicesAvailable } = useFirebase();
  const { setHomeScreen, currentUser, walletBalance } = useAppState();

  const targetUid =
    user?.uid || (currentUser && !currentUser.isGuest ? currentUser.uid : null);
  const useCloud = Boolean(firestore && targetUid && areServicesAvailable);

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  // --- TAB & FILTER STATE ---
  const [activeTab, setActiveTab] = useState<'payments' | 'add_funds' | 'activity'>('payments');
  const [billSearch, setBillSearch] = useState('');
  const [billStatusFilter, setBillStatusFilter] = useState<'ALL' | 'PAID' | 'PARTIAL' | 'UNPAID'>('ALL');

  // --- LOCAL FALLBACK & CROSS-TAB SYNC ---
  const [localBills, setLocalBills] = useState<any[]>([]);
  const [localTopups, setLocalTopups] = useState<WalletTopupRecord[]>([]);
  const [localWithdrawals, setLocalWithdrawals] = useState<WalletWithdrawalRecord[]>([]);

  const reloadLocalData = useCallback(() => {
    setLocalBills(readLocalBillsRaw());
    setLocalTopups(readLocalTopups());
    setLocalWithdrawals(readLocalWithdrawals());
  }, []);

  useEffect(() => {
    reloadLocalData();
    window.addEventListener('storage', reloadLocalData);
    window.addEventListener('dmb:wallet-updated', reloadLocalData);
    return () => {
      window.removeEventListener('storage', reloadLocalData);
      window.removeEventListener('dmb:wallet-updated', reloadLocalData);
    };
  }, [reloadLocalData]);

  // --- FIRESTORE QUERIES (STRICTLY RULES-COMPLIANT) ---
  const invoicesRef = useMemoFirebase(() => {
    if (!useCloud || !firestore || !targetUid) return null;
    try {
      return query(collection(firestore, 'users', targetUid, 'invoices'), limit(200));
    } catch (e) {
      console.error('Wallet invoices query error:', e);
      return null;
    }
  }, [useCloud, firestore, targetUid]);

  const { data: cloudInvoices, isLoading: isInvoicesLoading } = useCollection(invoicesRef);

  // Manual wallet top-ups stored cleanly in allowed `users/{uid}/config` subcollection
  const configRef = useMemoFirebase(() => {
    if (!useCloud || !firestore || !targetUid) return null;
    try {
      return query(collection(firestore, 'users', targetUid, 'config'), limit(200));
    } catch (e) {
      console.error('Wallet topups query error:', e);
      return null;
    }
  }, [useCloud, firestore, targetUid]);

  const { data: cloudConfigDocs, isLoading: isTopupsLoading } = useCollection(configRef);

  const withdrawalsRef = useMemoFirebase(() => {
    if (!useCloud || !firestore || !targetUid) return null;
    try {
      return query(
        collection(firestore, 'withdrawals'),
        where('userId', '==', targetUid),
        limit(50)
      );
    } catch (e) {
      console.error('Wallet withdrawals query error:', e);
      return null;
    }
  }, [useCloud, firestore, targetUid]);

  const { data: cloudWithdrawals } = useCollection(withdrawalsRef);

  // --- MERGED & NORMALIZED DATA ---
  const billPayments = useMemo<NormalizedBillPayment[]>(() => {
    const map = new Map<string, NormalizedBillPayment>();
    if (Array.isArray(cloudInvoices)) {
      cloudInvoices.forEach((inv: any) => {
        const norm = normalizeInvoiceToPayment(inv);
        map.set(norm.id, norm);
      });
    }
    localBills.forEach((raw: any) => {
      const norm = normalizeInvoiceToPayment(raw);
      if (!map.has(norm.id)) {
        map.set(norm.id, norm);
      }
    });
    return Array.from(map.values()).sort((a, b) => {
      const dateCmp = (b.date || '').localeCompare(a.date || '');
      if (dateCmp !== 0) return dateCmp;
      return b.createdAtMs - a.createdAtMs;
    });
  }, [cloudInvoices, localBills]);

  const topups = useMemo<WalletTopupRecord[]>(() => {
    const map = new Map<string, WalletTopupRecord>();
    if (Array.isArray(cloudConfigDocs)) {
      cloudConfigDocs
        .filter((d: any) => d?.recordType === 'WALLET_TOPUP')
        .forEach((d: any) => {
          const rec: WalletTopupRecord = {
            id: String(d.id),
            recordType: 'WALLET_TOPUP',
            name: String(d.name || 'Wallet Top-Up'),
            title: String(d.title || 'Manual Wallet Deposit'),
            status: 'CREDITED',
            amount: Math.max(0, Math.round(Number(d.amount) || 0)),
            method: (d.method as WalletTopupMethod) || 'UPI',
            referenceId: String(d.referenceId || ''),
            notes: String(d.notes || ''),
            date: String(d.date || todayIso).slice(0, 10),
            createdAt:
              typeof d.createdAt === 'string'
                ? d.createdAt
                : new Date(toTimestampMs(d.createdAt, d.date) || Date.now()).toISOString(),
          };
          map.set(rec.id, rec);
        });
    }
    localTopups.forEach((lt) => {
      if (lt?.id && !map.has(lt.id)) {
        map.set(lt.id, lt);
      }
    });
    return Array.from(map.values()).sort((a, b) => {
      const dateCmp = (b.date || '').localeCompare(a.date || '');
      if (dateCmp !== 0) return dateCmp;
      return toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt);
    });
  }, [cloudConfigDocs, localTopups, todayIso]);

  const withdrawals = useMemo<WalletWithdrawalRecord[]>(() => {
    const map = new Map<string, WalletWithdrawalRecord>();
    if (Array.isArray(cloudWithdrawals)) {
      cloudWithdrawals.forEach((w: any) => {
        const rec: WalletWithdrawalRecord = {
          id: String(w.id),
          amount: Math.max(0, Math.round(Number(w.amount) || 0)),
          method: w.method === 'Bank Transfer' ? 'Bank Transfer' : 'UPI',
          destination: String(w.destination || w.upiId || 'Account'),
          note: String(w.note || ''),
          status:
            String(w.status || 'pending').toLowerCase() === 'approved'
              ? 'approved'
              : String(w.status || 'pending').toLowerCase() === 'rejected'
              ? 'rejected'
              : 'pending',
          createdAt:
            typeof w.createdAt === 'string'
              ? w.createdAt
              : new Date(toTimestampMs(w.createdAt) || Date.now()).toISOString(),
        };
        map.set(rec.id, rec);
      });
    }
    localWithdrawals.forEach((lw) => {
      if (lw?.id && !map.has(lw.id)) {
        map.set(lw.id, lw);
      }
    });
    return Array.from(map.values()).sort(
      (a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt)
    );
  }, [cloudWithdrawals, localWithdrawals]);

  // --- LIVE FINANCIAL METRICS ---
  const metrics = useMemo(() => {
    const billPaymentsReceived = billPayments.reduce((sum, b) => sum + b.paidAmount, 0);
    const totalBilled = billPayments.reduce((sum, b) => sum + b.grandTotal, 0);
    const pendingBillDues = billPayments.reduce((sum, b) => sum + b.balanceDue, 0);
    const paidBillsCount = billPayments.filter((b) => b.paidAmount > 0).length;
    const dueBillsCount = billPayments.filter((b) => b.balanceDue > 0).length;
    const manualFundsAdded = topups.reduce((sum, t) => sum + t.amount, 0);
    const activeWithdrawalsTotal = withdrawals
      .filter((w) => w.status !== 'rejected')
      .reduce((sum, w) => sum + w.amount, 0);
    const baseWallet = Math.max(0, Number(walletBalance) || 0);
    const totalWalletBalance = Math.max(
      0,
      baseWallet + billPaymentsReceived + manualFundsAdded - activeWithdrawalsTotal
    );

    return {
      billPaymentsReceived,
      totalBilled,
      pendingBillDues,
      paidBillsCount,
      dueBillsCount,
      manualFundsAdded,
      activeWithdrawalsTotal,
      totalWalletBalance,
    };
  }, [billPayments, topups, withdrawals, walletBalance]);

  // --- REAL PAYMENT PULSE CHART DATA (ZERO MOCK NUMBERS) ---
  const chartData = useMemo(() => {
    const byDate = new Map<string, { label: string; sortKey: string; bills: number; topups: number; total: number }>();

    const ensureBucket = (isoDate: string) => {
      const key = isoDate.slice(0, 10);
      if (!byDate.has(key)) {
        const dt = new Date(`${key}T00:00:00`);
        const label = Number.isNaN(dt.getTime())
          ? key
          : dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
        byDate.set(key, { label, sortKey: key, bills: 0, topups: 0, total: 0 });
      }
      return byDate.get(key)!;
    };

    billPayments.forEach((b) => {
      if (b.paidAmount > 0) {
        const bucket = ensureBucket(b.date);
        bucket.bills += b.paidAmount;
        bucket.total += b.paidAmount;
      }
    });

    topups.forEach((t) => {
      if (t.amount > 0) {
        const bucket = ensureBucket(t.date);
        bucket.topups += t.amount;
        bucket.total += t.amount;
      }
    });

    const sorted = Array.from(byDate.values())
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
      .slice(-10);

    if (sorted.length === 0) {
      return [{ label: 'Today', sortKey: todayIso, bills: 0, topups: 0, total: 0 }];
    }
    return sorted;
  }, [billPayments, topups, todayIso]);

  // --- FILTERED BILL PAYMENTS ---
  const filteredBillPayments = useMemo(() => {
    const q = billSearch.trim().toLowerCase();
    return billPayments.filter((b) => {
      const matchStatus = billStatusFilter === 'ALL' || b.status === billStatusFilter;
      const matchQ =
        !q ||
        b.billNo.toLowerCase().includes(q) ||
        b.clientName.toLowerCase().includes(q) ||
        b.phone.toLowerCase().includes(q) ||
        b.hub.toLowerCase().includes(q);
      return matchStatus && matchQ;
    });
  }, [billPayments, billSearch, billStatusFilter]);

  // --- COMBINED ACTIVITY STREAM ---
  const allActivity = useMemo(() => {
    type ActivityItem = {
      key: string;
      kind: 'BILL_PAYMENT' | 'WALLET_TOPUP' | 'WITHDRAWAL';
      title: string;
      subtitle: string;
      date: string;
      sortMs: number;
      amount: number;
      direction: 'IN' | 'OUT';
      badge: string;
    };

    const items: ActivityItem[] = [];

    billPayments.forEach((b) => {
      if (b.paidAmount > 0) {
        items.push({
          key: `bill_${b.id}`,
          kind: 'BILL_PAYMENT',
          title: `Bill #${b.billNo} — ${b.clientName}`,
          subtitle: `${b.phone ? `${b.phone} • ` : ''}${b.hub} • Total ${formatINR(b.grandTotal)}${
            b.balanceDue > 0 ? ` • Due ${formatINR(b.balanceDue)}` : ''
          }`,
          date: b.date,
          sortMs: b.createdAtMs,
          amount: b.paidAmount,
          direction: 'IN',
          badge: b.status === 'PAID' ? 'BILL PAID' : 'BILL ADVANCE',
        });
      }
    });

    topups.forEach((t) => {
      items.push({
        key: `topup_${t.id}`,
        kind: 'WALLET_TOPUP',
        title: t.title || `Wallet Top-Up (${t.method})`,
        subtitle: `${t.method}${t.referenceId ? ` • Ref: ${t.referenceId}` : ''}${
          t.notes ? ` • ${t.notes}` : ''
        }`,
        date: t.date,
        sortMs: toTimestampMs(t.createdAt, t.date),
        amount: t.amount,
        direction: 'IN',
        badge: 'ADDED FUNDS',
      });
    });

    withdrawals.forEach((w) => {
      items.push({
        key: `wd_${w.id}`,
        kind: 'WITHDRAWAL',
        title: `Withdrawal Request (${w.method})`,
        subtitle: `${w.destination}${w.note ? ` • ${w.note}` : ''}`,
        date: w.createdAt.slice(0, 10),
        sortMs: toTimestampMs(w.createdAt),
        amount: w.amount,
        direction: 'OUT',
        badge: w.status.toUpperCase(),
      });
    });

    return items.sort((a, b) => {
      const d = (b.date || '').localeCompare(a.date || '');
      if (d !== 0) return d;
      return b.sortMs - a.sortMs;
    });
  }, [billPayments, topups, withdrawals]);

  // --- SEPARATE "ADD MONEY / TOP-UP" FORM STATE ---
  const [topupAmount, setTopupAmount] = useState('');
  const [topupMethod, setTopupMethod] = useState<WalletTopupMethod>('UPI');
  const [topupRef, setTopupRef] = useState('');
  const [topupNote, setTopupNote] = useState('');
  const [topupDate, setTopupDate] = useState(todayIso);
  const [isAddingFunds, setIsAddingFunds] = useState(false);

  const handleAddFundsToWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.round(Number(topupAmount));
    if (!amt || amt <= 0) {
      toast({
        variant: 'destructive',
        title: 'Enter Valid Amount',
        description: 'Please enter an amount greater than ₹0 to add to your wallet.',
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const docId = `wallet_topup_${Date.now()}`;
    const cleanRef = topupRef.trim().slice(0, 80);
    const cleanNote = topupNote.trim().slice(0, 400);

    const record: WalletTopupRecord = {
      id: docId,
      recordType: 'WALLET_TOPUP',
      name: `Wallet Top-Up (${topupMethod})`.slice(0, 200),
      title: (cleanNote ? `Added Funds • ${cleanNote}` : `Added Funds via ${topupMethod}`).slice(0, 200),
      status: 'CREDITED',
      amount: amt,
      method: topupMethod,
      referenceId: cleanRef,
      notes: cleanNote,
      date: topupDate || todayIso,
      createdAt: nowIso,
    };

    setIsAddingFunds(true);
    try {
      if (useCloud && firestore && targetUid) {
        await setDoc(doc(firestore, 'users', targetUid, 'config', docId), {
          ...record,
          updatedAt: serverTimestamp(),
        });
      }
      const nextLocal = [record, ...localTopups.filter((t) => t.id !== docId)];
      setLocalTopups(nextLocal);
      saveLocalTopups(nextLocal);

      setTopupAmount('');
      setTopupRef('');
      setTopupNote('');
      setTopupDate(todayIso);

      toast({
        title: `${formatINR(amt)} Added to Wallet ✓`,
        description: `Credited via ${topupMethod}${cleanRef ? ` • Ref ${cleanRef}` : ''}`,
      });
    } catch (err) {
      console.error('Add wallet funds error:', err);
      const nextLocal = [record, ...localTopups.filter((t) => t.id !== docId)];
      setLocalTopups(nextLocal);
      saveLocalTopups(nextLocal);
      toast({
        title: `${formatINR(amt)} Added Locally ✓`,
        description: 'Saved on this device while cloud sync recovers.',
      });
    } finally {
      setIsAddingFunds(false);
    }
  };

  const handleDeleteTopup = async (id: string) => {
    try {
      if (useCloud && firestore && targetUid) {
        await deleteDoc(doc(firestore, 'users', targetUid, 'config', id));
      }
      const nextLocal = localTopups.filter((t) => t.id !== id);
      setLocalTopups(nextLocal);
      saveLocalTopups(nextLocal);
      toast({ title: 'Top-Up Entry Removed' });
    } catch (err) {
      console.error('Delete topup error:', err);
      toast({ variant: 'destructive', title: 'Could not remove entry' });
    }
  };

  // --- WITHDRAWAL MODAL STATE ---
  const [isWithdrawOpen, setIsWithdrawOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawMethod, setWithdrawMethod] = useState<'UPI' | 'Bank Transfer'>('UPI');
  const [withdrawDest, setWithdrawDest] = useState('');
  const [withdrawNote, setWithdrawNote] = useState('');
  const [isWithdrawing, setIsWithdrawing] = useState(false);

  const handleRequestWithdrawal = async () => {
    const amt = Math.round(Number(withdrawAmount));
    if (!amt || amt <= 0) {
      toast({ variant: 'destructive', title: 'Enter valid withdrawal amount' });
      return;
    }
    if (amt > metrics.totalWalletBalance) {
      toast({
        variant: 'destructive',
        title: 'Insufficient Wallet Balance',
        description: `Available balance is ${formatINR(metrics.totalWalletBalance)}.`,
      });
      return;
    }
    const cleanDest = withdrawDest.trim();
    if (!cleanDest) {
      toast({ variant: 'destructive', title: 'Enter UPI ID or Bank Account details' });
      return;
    }

    const docId = `wd_${Date.now()}`;
    const nowIso = new Date().toISOString();
    const localRec: WalletWithdrawalRecord = {
      id: docId,
      amount: amt,
      method: withdrawMethod,
      destination: cleanDest,
      note: withdrawNote.trim(),
      status: 'pending',
      createdAt: nowIso,
    };

    setIsWithdrawing(true);
    try {
      if (useCloud && firestore && targetUid) {
        await setDoc(doc(firestore, 'withdrawals', docId), {
          userId: targetUid,
          amount: amt,
          status: 'pending',
          method: withdrawMethod,
          destination: cleanDest.slice(0, 150),
          note: withdrawNote.trim().slice(0, 300),
          createdAt: serverTimestamp(),
        });
      }
      const nextLocal = [localRec, ...localWithdrawals];
      setLocalWithdrawals(nextLocal);
      saveLocalWithdrawals(nextLocal);

      setWithdrawAmount('');
      setWithdrawDest('');
      setWithdrawNote('');
      setIsWithdrawOpen(false);
      toast({
        title: `Withdrawal Request Sent ✓`,
        description: `${formatINR(amt)} to ${cleanDest} is now pending settlement.`,
      });
    } catch (err) {
      console.error('Withdrawal request error:', err);
      toast({ variant: 'destructive', title: 'Withdrawal request failed' });
    } finally {
      setIsWithdrawing(false);
    }
  };

  return (
    <div className="h-full bg-slate-50 dark:bg-[#0d1117] transition-all duration-300 overflow-hidden flex flex-col text-left font-sans">
      {/* HEADER */}
      <header className="bg-white dark:bg-[#161b22] border-b-[4px] border-black p-3 sm:p-5 shrink-0 z-40 shadow-md">
        <div className="max-w-[1380px] mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3 sm:gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setHomeScreen('Home')}
              className="h-10 w-10 sm:h-12 sm:w-12 rounded-xl border-[2px] border-black bg-white dark:bg-black/40 shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="p-2.5 sm:p-3 bg-[#00c853] rounded-xl shadow-md border-2 border-black -rotate-2 shrink-0">
              <Wallet className="w-5 h-5 sm:w-7 sm:h-7 text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-2xl font-black italic uppercase tracking-tight leading-none truncate">
                My Wallet &amp; Payments
              </h1>
              <p className="text-[10px] sm:text-xs font-bold text-gray-500 uppercase tracking-wider mt-1">
                Bill Payments Live Sync • Separate Add Funds System
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <Button
              onClick={() => setActiveTab('add_funds')}
              className="h-10 sm:h-12 px-4 sm:px-6 bg-[#2f55ff] hover:bg-blue-700 text-white font-black uppercase text-[11px] sm:text-xs rounded-xl border-2 border-black shadow-[4px_4px_0px_#000] active:translate-y-0.5 transition-all"
            >
              <PlusCircle className="w-4 h-4 mr-2" />
              Add Money to Wallet
            </Button>
            <Button
              onClick={() => setIsWithdrawOpen(true)}
              className="h-10 sm:h-12 px-4 sm:px-6 bg-[#00c853] hover:bg-green-600 text-white font-black uppercase text-[11px] sm:text-xs rounded-xl border-2 border-black shadow-[4px_4px_0px_#000] active:translate-y-0.5 transition-all"
            >
              Withdraw {formatINR(metrics.totalWalletBalance)}
            </Button>
          </div>
        </div>
      </header>

      <ScrollArea className="flex-1 bg-[#f0f4f8] dark:bg-black/20">
        <div className="p-4 sm:p-8 max-w-[1380px] mx-auto space-y-6 pb-36">
          {/* KPI SUMMARY GRID */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <WalletKpiCard
              label="Total Wallet Balance"
              value={formatINR(metrics.totalWalletBalance)}
              subtext="Bill Payments + Added Funds"
              color="text-emerald-600"
              accentBg="bg-emerald-500/10"
              icon={Wallet}
            />
            <WalletKpiCard
              label="Bill Payments Received"
              value={formatINR(metrics.billPaymentsReceived)}
              subtext={`${metrics.paidBillsCount} paid / partial bills synced`}
              color="text-blue-600"
              accentBg="bg-blue-500/10"
              icon={Receipt}
            />
            <WalletKpiCard
              label="Added Wallet Funds"
              value={formatINR(metrics.manualFundsAdded)}
              subtext={`${topups.length} manual wallet top-ups`}
              color="text-violet-600"
              accentBg="bg-violet-500/10"
              icon={PlusCircle}
            />
            <WalletKpiCard
              label="Pending Bill Dues"
              value={formatINR(metrics.pendingBillDues)}
              subtext={`${metrics.dueBillsCount} bills with balance due`}
              color="text-orange-600"
              accentBg="bg-orange-500/10"
              icon={Clock}
            />
          </div>

          {/* SEPARATE SYSTEM NAVIGATION TABS */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#161b22] border-[3px] border-black rounded-2xl p-2 shadow-[5px_5px_0px_#000]">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('payments')}
                className={cn(
                  'px-4 sm:px-6 py-2.5 rounded-xl font-black uppercase text-xs tracking-wide transition-all flex items-center gap-2 border-2',
                  activeTab === 'payments'
                    ? 'bg-blue-600 text-white border-black shadow-[3px_3px_0px_#000]'
                    : 'bg-transparent text-gray-600 dark:text-gray-300 border-transparent hover:bg-black/5'
                )}
              >
                <Receipt className="w-4 h-4" />
                <span>Bill Payments</span>
                <span className="px-1.5 py-0.5 rounded-md bg-black/15 text-[10px]">
                  {billPayments.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('add_funds')}
                className={cn(
                  'px-4 sm:px-6 py-2.5 rounded-xl font-black uppercase text-xs tracking-wide transition-all flex items-center gap-2 border-2',
                  activeTab === 'add_funds'
                    ? 'bg-[#ffda2b] text-black border-black shadow-[3px_3px_0px_#000]'
                    : 'bg-transparent text-gray-600 dark:text-gray-300 border-transparent hover:bg-black/5'
                )}
              >
                <PlusCircle className="w-4 h-4" />
                <span>Add Money System</span>
                <span className="px-1.5 py-0.5 rounded-md bg-black/15 text-[10px]">
                  {topups.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('activity')}
                className={cn(
                  'px-4 sm:px-6 py-2.5 rounded-xl font-black uppercase text-xs tracking-wide transition-all flex items-center gap-2 border-2',
                  activeTab === 'activity'
                    ? 'bg-emerald-600 text-white border-black shadow-[3px_3px_0px_#000]'
                    : 'bg-transparent text-gray-600 dark:text-gray-300 border-transparent hover:bg-black/5'
                )}
              >
                <TrendingUp className="w-4 h-4" />
                <span>Pulse &amp; All Activity</span>
              </button>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setHomeScreen('BillBook')}
              className="h-9 rounded-xl border-2 border-black font-black uppercase text-[10px]"
            >
              <FileText className="w-3.5 h-3.5 mr-1.5" />
              Open Bill Book
            </Button>
          </div>

          {/* ==================== TAB 1: BILL PAYMENTS (AUTO-SYNCED FROM BILL BOOK) ==================== */}
          {activeTab === 'payments' && (
            <Card className="bg-white dark:bg-[#161b22] border-[4px] border-black rounded-3xl overflow-hidden shadow-[8px_8px_0px_#000]">
              <CardHeader className="p-5 sm:p-6 border-b-[3px] border-black bg-blue-50/70 dark:bg-blue-950/20 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg sm:text-xl font-black italic uppercase tracking-tight flex items-center gap-2">
                    <Receipt className="w-5 h-5 text-blue-600" />
                    <span>Bill Payments Ledger</span>
                  </h2>
                  <p className="text-xs font-semibold text-gray-600 dark:text-gray-400 mt-1">
                    Every payment recorded in Bill Book appears here automatically.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <div className="relative">
                    <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input
                      value={billSearch}
                      onChange={(e) => setBillSearch(e.target.value)}
                      placeholder="Search bill, client, phone..."
                      className="pl-9 h-10 w-full sm:w-64 rounded-xl border-2 border-black bg-white dark:bg-black/40 text-xs font-bold"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(['ALL', 'PAID', 'PARTIAL', 'UNPAID'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setBillStatusFilter(st)}
                        className={cn(
                          'px-3 py-2 rounded-xl border-2 text-[10px] font-black uppercase transition-all',
                          billStatusFilter === st
                            ? 'bg-black text-white border-black'
                            : 'bg-white dark:bg-black/30 text-gray-600 dark:text-gray-300 border-black/20 hover:border-black'
                        )}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              </CardHeader>

              <CardContent className="p-0">
                {isInvoicesLoading && billPayments.length === 0 ? (
                  <div className="py-16 text-center">
                    <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600" />
                    <p className="text-xs font-bold uppercase text-gray-500 mt-3">
                      Syncing bill payments...
                    </p>
                  </div>
                ) : filteredBillPayments.length === 0 ? (
                  <div className="py-16 px-6 text-center space-y-3">
                    <div className="w-14 h-14 rounded-2xl border-2 border-dashed border-black/30 mx-auto flex items-center justify-center bg-slate-100 dark:bg-white/5">
                      <Receipt className="w-7 h-7 text-gray-400" />
                    </div>
                    <h3 className="text-base font-black uppercase">No Bill Payments Found</h3>
                    <p className="text-xs font-semibold text-gray-500 max-w-md mx-auto">
                      Create a bill in Bill Book with a paid / advance amount and it will appear here immediately.
                    </p>
                    <Button
                      onClick={() => setHomeScreen('BillBook')}
                      className="mt-2 h-10 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-xs border-2 border-black shadow-[3px_3px_0px_#000]"
                    >
                      Create Bill Now
                    </Button>
                  </div>
                ) : (
                  <div className="divide-y-2 divide-black/10">
                    {filteredBillPayments.map((b) => (
                      <div
                        key={b.id}
                        className="p-4 sm:px-6 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-blue-50/40 dark:hover:bg-white/[0.02] transition-colors"
                      >
                        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                          <div
                            className={cn(
                              'w-11 h-11 rounded-xl border-2 border-black flex items-center justify-center shrink-0',
                              b.status === 'PAID'
                                ? 'bg-emerald-500 text-white'
                                : b.status === 'PARTIAL'
                                ? 'bg-amber-400 text-black'
                                : 'bg-rose-500 text-white'
                            )}
                          >
                            <ArrowDownLeft className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-black text-sm sm:text-base uppercase truncate">
                                {b.clientName}
                              </span>
                              <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-black text-white uppercase">
                                #{b.billNo}
                              </span>
                              <Badge
                                className={cn(
                                  'border-none text-[10px] font-black uppercase',
                                  b.status === 'PAID'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : b.status === 'PARTIAL'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-rose-100 text-rose-800'
                                )}
                              >
                                {b.status}
                              </Badge>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-gray-500 mt-1">
                              <span>{b.date}</span>
                              {b.phone && <span>• {b.phone}</span>}
                              <span>• {b.hub}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-5 sm:gap-7 shrink-0 border-t sm:border-t-0 pt-2.5 sm:pt-0 border-black/10">
                          <div className="text-left sm:text-right">
                            <p className="text-[10px] font-black uppercase text-gray-400">
                              Bill Total
                            </p>
                            <p className="text-sm font-extrabold text-gray-700 dark:text-gray-300">
                              {formatINR(b.grandTotal)}
                            </p>
                          </div>
                          <div className="text-left sm:text-right">
                            <p className="text-[10px] font-black uppercase text-gray-400">
                              Paid to Wallet
                            </p>
                            <p className="text-base sm:text-lg font-black text-emerald-600">
                              +{formatINR(b.paidAmount)}
                            </p>
                          </div>
                          <div className="text-right min-w-[76px]">
                            <p className="text-[10px] font-black uppercase text-gray-400">
                              Balance Due
                            </p>
                            <p
                              className={cn(
                                'text-sm font-black',
                                b.balanceDue > 0 ? 'text-orange-600' : 'text-gray-400'
                              )}
                            >
                              {formatINR(b.balanceDue)}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* ==================== TAB 2: SEPARATE ADD MONEY / WALLET TOP-UP SYSTEM ==================== */}
          {activeTab === 'add_funds' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* LEFT: DEDICATED ADD MONEY FORM */}
              <Card className="lg:col-span-5 bg-white dark:bg-[#161b22] border-[4px] border-black rounded-3xl overflow-hidden shadow-[8px_8px_0px_#000]">
                <CardHeader className="p-5 sm:p-6 bg-[#ffda2b] text-black border-b-[3px] border-black">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-black text-[#ffda2b] flex items-center justify-center shrink-0">
                      <PlusCircle className="w-6 h-6" />
                    </div>
                    <div>
                      <h2 className="text-lg sm:text-xl font-black italic uppercase leading-none">
                        Add Money to Wallet
                      </h2>
                      <p className="text-[11px] font-bold text-black/75 mt-1">
                        Dedicated Wallet Top-Up System (separate from Bill Payments)
                      </p>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="p-5 sm:p-6">
                  <form onSubmit={handleAddFundsToWallet} className="space-y-5">
                    {/* Quick Amount Presets */}
                    <div className="space-y-2">
                      <Label className="text-[11px] font-black uppercase text-gray-500">
                        Quick Select Amount
                      </Label>
                      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                        {QUICK_ADD_AMOUNTS.map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            onClick={() => setTopupAmount(String(amt))}
                            className={cn(
                              'py-2 rounded-xl border-2 font-black text-xs transition-all',
                              Number(topupAmount) === amt
                                ? 'bg-black text-[#ffda2b] border-black shadow-[2px_2px_0px_#2f55ff]'
                                : 'bg-slate-50 dark:bg-black/30 border-black/20 hover:border-black'
                            )}
                          >
                            +₹{amt.toLocaleString('en-IN')}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Custom Amount Input */}
                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-black uppercase text-gray-500">
                        Amount to Add (₹)*
                      </Label>
                      <div className="relative">
                        <IndianRupee className="w-5 h-5 text-emerald-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <Input
                          type="number"
                          min="1"
                          step="1"
                          required
                          value={topupAmount}
                          onChange={(e) => setTopupAmount(e.target.value)}
                          placeholder="Enter amount (e.g. 2500)"
                          className="h-12 pl-10 text-lg font-black rounded-xl border-2 border-black bg-slate-50 dark:bg-black/40"
                        />
                      </div>
                    </div>

                    {/* Payment Method */}
                    <div className="space-y-2">
                      <Label className="text-[11px] font-black uppercase text-gray-500">
                        Deposit Method
                      </Label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {TOPUP_METHODS.map((m) => {
                          const Icon = m.icon;
                          const selected = topupMethod === m.id;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => setTopupMethod(m.id)}
                              className={cn(
                                'p-2.5 rounded-xl border-2 flex flex-col items-center justify-center gap-1 transition-all font-black text-[11px] uppercase',
                                selected
                                  ? 'bg-blue-600 text-white border-black shadow-[3px_3px_0px_#000]'
                                  : 'bg-slate-50 dark:bg-black/30 text-gray-600 dark:text-gray-300 border-black/20 hover:border-black'
                              )}
                            >
                              <Icon className="w-4 h-4" />
                              <span>{m.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Date & UTR Reference */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label className="text-[11px] font-black uppercase text-gray-500">
                          Deposit Date
                        </Label>
                        <Input
                          type="date"
                          value={topupDate}
                          onChange={(e) => setTopupDate(e.target.value)}
                          className="h-11 rounded-xl border-2 border-black font-bold text-xs bg-slate-50 dark:bg-black/40"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-[11px] font-black uppercase text-gray-500">
                          UTR / Reference ID
                        </Label>
                        <Input
                          value={topupRef}
                          onChange={(e) => setTopupRef(e.target.value)}
                          placeholder="Optional UTR / Txn ID"
                          className="h-11 rounded-xl border-2 border-black font-bold text-xs bg-slate-50 dark:bg-black/40"
                        />
                      </div>
                    </div>

                    {/* Note */}
                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-black uppercase text-gray-500">
                        Deposit Note / Source
                      </Label>
                      <Input
                        value={topupNote}
                        onChange={(e) => setTopupNote(e.target.value)}
                        placeholder="e.g. Cash counter deposit, Owner top-up"
                        className="h-11 rounded-xl border-2 border-black font-bold text-xs bg-slate-50 dark:bg-black/40"
                      />
                    </div>

                    <Button
                      type="submit"
                      disabled={isAddingFunds}
                      className="w-full h-13 py-3.5 bg-[#00c853] hover:bg-green-600 text-white font-black uppercase text-sm rounded-xl border-[3px] border-black shadow-[5px_5px_0px_#000] active:translate-y-0.5 transition-all"
                    >
                      {isAddingFunds ? (
                        <Loader2 className="w-5 h-5 animate-spin mr-2" />
                      ) : (
                        <CheckCircle2 className="w-5 h-5 mr-2" />
                      )}
                      Confirm &amp; Add to Wallet
                    </Button>
                  </form>
                </CardContent>
              </Card>

              {/* RIGHT: SEPARATE ADDED FUNDS LEDGER */}
              <Card className="lg:col-span-7 bg-white dark:bg-[#161b22] border-[4px] border-black rounded-3xl overflow-hidden shadow-[8px_8px_0px_#000]">
                <CardHeader className="p-5 sm:p-6 border-b-[3px] border-black bg-violet-50/70 dark:bg-violet-950/20 flex flex-row items-center justify-between gap-4">
                  <div>
                    <h2 className="text-lg sm:text-xl font-black italic uppercase tracking-tight flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-violet-600" />
                      <span>Added Wallet Funds History</span>
                    </h2>
                    <p className="text-xs font-semibold text-gray-600 dark:text-gray-400 mt-1">
                      Separate record of all manual wallet deposits &amp; top-ups.
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[10px] font-black uppercase text-gray-500">Total Added</p>
                    <p className="text-xl font-black text-violet-700 dark:text-violet-400">
                      {formatINR(metrics.manualFundsAdded)}
                    </p>
                  </div>
                </CardHeader>

                <CardContent className="p-0">
                  {isTopupsLoading && topups.length === 0 ? (
                    <div className="py-16 text-center">
                      <Loader2 className="w-8 h-8 animate-spin mx-auto text-violet-600" />
                    </div>
                  ) : topups.length === 0 ? (
                    <div className="py-16 px-6 text-center space-y-2.5">
                      <div className="w-14 h-14 rounded-2xl border-2 border-dashed border-black/30 mx-auto flex items-center justify-center bg-violet-50 dark:bg-white/5">
                        <PlusCircle className="w-7 h-7 text-violet-500" />
                      </div>
                      <h3 className="text-base font-black uppercase">No Manual Top-Ups Yet</h3>
                      <p className="text-xs font-semibold text-gray-500 max-w-sm mx-auto">
                        Use the Add Money form on the left to add cash, UPI, or bank funds into your wallet separately from Bill Book payments.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y-2 divide-black/10">
                      {topups.map((t) => (
                        <div
                          key={t.id}
                          className="p-4 sm:px-6 flex items-center justify-between gap-4 hover:bg-violet-50/40 dark:hover:bg-white/[0.02] transition-colors"
                        >
                          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-violet-600 text-white border-2 border-black flex items-center justify-center shrink-0">
                              <PlusCircle className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-black text-sm uppercase truncate">
                                  {t.title}
                                </span>
                                <Badge className="bg-violet-100 text-violet-800 border-none font-black text-[10px] uppercase">
                                  {t.method}
                                </Badge>
                              </div>
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs font-semibold text-gray-500 mt-1">
                                <span>{t.date}</span>
                                {t.referenceId && <span>• Ref: {t.referenceId}</span>}
                                {t.notes && <span>• {t.notes}</span>}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <span className="text-base sm:text-lg font-black text-emerald-600">
                              +{formatINR(t.amount)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteTopup(t.id)}
                              title="Remove Top-Up"
                              className="w-8 h-8 rounded-lg border-2 border-black/20 hover:border-black hover:bg-rose-500 hover:text-white flex items-center justify-center transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* ==================== TAB 3: LIVE PAYMENT PULSE CHART & UNIFIED ACTIVITY ==================== */}
          {activeTab === 'activity' && (
            <div className="space-y-6">
              <Card className="bg-white dark:bg-[#161b22] border-[4px] border-black rounded-3xl p-5 sm:p-8 shadow-[8px_8px_0px_#000]">
                <CardHeader className="p-0 border-b-2 border-black/10 pb-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-lg sm:text-xl font-black italic uppercase text-blue-600 flex items-center gap-2">
                      <Zap className="w-5 h-5" />
                      <span>Live Wallet Inflow Pulse</span>
                    </h3>
                    <p className="text-xs font-semibold text-gray-500 mt-0.5">
                      Real-time totals from your Bill Payments &amp; Added Wallet Funds
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-black uppercase">
                    <span className="inline-flex items-center gap-1.5 text-blue-600">
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
                      Bill Payments
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-violet-600">
                      <span className="w-2.5 h-2.5 rounded-full bg-violet-600" />
                      Added Funds
                    </span>
                  </div>
                </CardHeader>

                <div className="h-[260px] sm:h-[320px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData}>
                      <defs>
                        <linearGradient id="billPayGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#2563eb" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="topupGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#7c3aed" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b8" opacity={0.2} />
                      <XAxis
                        dataKey="label"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fontWeight: 700, fill: '#64748b' }}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fontWeight: 700, fill: '#64748b' }}
                        tickFormatter={(v) => `₹${v}`}
                      />
                      <Tooltip
                        formatter={(value: any, name: any) => [
                          formatINR(Number(value) || 0),
                          name === 'bills' ? 'Bill Payments' : 'Added Funds',
                        ]}
                        contentStyle={{
                          borderRadius: '14px',
                          border: '2px solid #000',
                          fontWeight: 800,
                          fontSize: '12px',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="bills"
                        stroke="#2563eb"
                        strokeWidth={3}
                        fillOpacity={1}
                        fill="url(#billPayGrad)"
                      />
                      <Area
                        type="monotone"
                        dataKey="topups"
                        stroke="#7c3aed"
                        strokeWidth={3}
                        fillOpacity={1}
                        fill="url(#topupGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card className="bg-white dark:bg-[#161b22] border-[4px] border-black rounded-3xl overflow-hidden shadow-[8px_8px_0px_#000]">
                <CardHeader className="p-5 sm:p-6 border-b-[3px] border-black">
                  <h3 className="text-lg font-black italic uppercase">
                    All Wallet Transactions ({allActivity.length})
                  </h3>
                </CardHeader>
                <CardContent className="p-0">
                  {allActivity.length === 0 ? (
                    <div className="py-14 text-center text-xs font-bold text-gray-500 uppercase">
                      No wallet transactions recorded yet.
                    </div>
                  ) : (
                    <div className="divide-y-2 divide-black/10">
                      {allActivity.map((item) => (
                        <div
                          key={item.key}
                          className="p-4 sm:px-6 flex items-center justify-between gap-4"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div
                              className={cn(
                                'w-10 h-10 rounded-xl border-2 border-black flex items-center justify-center shrink-0',
                                item.kind === 'BILL_PAYMENT'
                                  ? 'bg-blue-600 text-white'
                                  : item.kind === 'WALLET_TOPUP'
                                  ? 'bg-violet-600 text-white'
                                  : 'bg-orange-500 text-white'
                              )}
                            >
                              {item.direction === 'IN' ? (
                                <ArrowDownLeft className="w-5 h-5" />
                              ) : (
                                <ArrowUpRight className="w-5 h-5" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-black text-sm uppercase truncate">
                                  {item.title}
                                </span>
                                <Badge
                                  className={cn(
                                    'border-none text-[10px] font-black uppercase',
                                    item.kind === 'BILL_PAYMENT'
                                      ? 'bg-blue-100 text-blue-800'
                                      : item.kind === 'WALLET_TOPUP'
                                      ? 'bg-violet-100 text-violet-800'
                                      : 'bg-orange-100 text-orange-800'
                                  )}
                                >
                                  {item.badge}
                                </Badge>
                              </div>
                              <p className="text-xs font-semibold text-gray-500 truncate mt-0.5">
                                {item.date} • {item.subtitle}
                              </p>
                            </div>
                          </div>
                          <span
                            className={cn(
                              'text-base sm:text-lg font-black shrink-0',
                              item.direction === 'IN' ? 'text-emerald-600' : 'text-orange-600'
                            )}
                          >
                            {item.direction === 'IN' ? '+' : '-'}
                            {formatINR(item.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* WITHDRAWAL DIALOG */}
      <Dialog open={isWithdrawOpen} onOpenChange={setIsWithdrawOpen}>
        <DialogContent className="max-w-md bg-white dark:bg-[#161b22] border-[4px] border-black rounded-3xl p-6 shadow-[8px_8px_0px_#000]">
          <DialogHeader>
            <DialogTitle className="text-xl font-black italic uppercase">
              Withdraw Wallet Funds
            </DialogTitle>
            <DialogDescription className="text-xs font-bold text-gray-500">
              Available Balance: {formatINR(metrics.totalWalletBalance)}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-[11px] font-black uppercase text-gray-500">
                Withdrawal Amount (₹)*
              </Label>
              <Input
                type="number"
                min="1"
                max={metrics.totalWalletBalance}
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                placeholder="Enter amount"
                className="h-11 rounded-xl border-2 border-black font-black text-base"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-[11px] font-black uppercase text-gray-500">
                Payout Mode
              </Label>
              <div className="grid grid-cols-2 gap-2">
                {(['UPI', 'Bank Transfer'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setWithdrawMethod(m)}
                    className={cn(
                      'py-2.5 rounded-xl border-2 font-black text-xs uppercase',
                      withdrawMethod === m
                        ? 'bg-black text-white border-black'
                        : 'bg-slate-50 dark:bg-black/30 border-black/20'
                    )}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-[11px] font-black uppercase text-gray-500">
                {withdrawMethod === 'UPI' ? 'UPI ID*' : 'Bank Account / IFSC*'}
              </Label>
              <Input
                value={withdrawDest}
                onChange={(e) => setWithdrawDest(e.target.value)}
                placeholder={withdrawMethod === 'UPI' ? 'name@upi' : 'A/C No & IFSC'}
                className="h-11 rounded-xl border-2 border-black font-bold text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-[11px] font-black uppercase text-gray-500">
                Note (Optional)
              </Label>
              <Input
                value={withdrawNote}
                onChange={(e) => setWithdrawNote(e.target.value)}
                placeholder="Settlement note"
                className="h-11 rounded-xl border-2 border-black font-bold text-xs"
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setIsWithdrawOpen(false)}
              className="rounded-xl border-2 border-black font-black uppercase text-xs"
            >
              Cancel
            </Button>
            <Button
              onClick={handleRequestWithdrawal}
              disabled={isWithdrawing}
              className="rounded-xl bg-[#00c853] hover:bg-green-600 text-white border-2 border-black font-black uppercase text-xs"
            >
              {isWithdrawing ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : null}
              Request Withdrawal
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function WalletKpiCard({
  label,
  value,
  subtext,
  color,
  accentBg,
  icon: Icon,
}: {
  label: string;
  value: string;
  subtext: string;
  color: string;
  accentBg: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <Card className="bg-white dark:bg-[#161b22] border-[3px] border-black rounded-2xl p-4 sm:p-5 shadow-[5px_5px_0px_#000] relative overflow-hidden">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-black text-gray-500 uppercase tracking-wider leading-none">
            {label}
          </p>
          <h4 className={cn('text-xl sm:text-2xl font-black italic tracking-tight mt-2 truncate', color)}>
            {value}
          </h4>
          <p className="text-[11px] font-semibold text-gray-500 mt-1.5 truncate">{subtext}</p>
        </div>
        <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center shrink-0', accentBg)}>
          <Icon className={cn('w-5 h-5', color)} />
        </div>
      </div>
    </Card>
  );
}
