'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Plus,
  Search,
  Eye,
  Edit3,
  Trash2,
  X,
  ArrowLeft,
  Printer,
  Download,
  MessageCircle,
  Save,
  RotateCcw,
  Receipt,
  Briefcase,
  BarChart3,
  Camera,
  Package,
  Building2,
  CreditCard,
  Calculator,
  User,
  Zap,
  ShoppingCart,
  TrendingDown,
  Phone,
  Store,
  Truck,
  Box,
  FileText,
  CheckCircle2,
  Share2,
} from 'lucide-react';
import { useAppState } from '@/context/app-state-provider';
import { useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  query,
  limit,
  serverTimestamp,
  increment,
} from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { BRAND_NAME, resolveBrandLogo, resolveVendorPresentation } from '@/lib/brand-logo';
import { VendorLogoMark } from '@/components/app/vendor-logo-mark';
import { cn } from '@/lib/utils';
import {
  buildClientContactId,
  upsertLocalContact,
} from '@/lib/client-wallet-sync';
import { resolvePosterList } from './multi-poster-banner';
import {
  ProInvoiceStudio,
  type ProDesignerConfig,
  type ProInvoiceBill,
} from './pro-invoice-studio';

export type BillItemRow = {
  id: string;
  desc: string;
  extraDesc?: string;
  qty: number;
  rate: number;
  hsn?: string;
  sku?: string;
  size?: string;
  unit?: string;
  discPct?: number;
  taxPct?: number;
};

export type UnifiedBillRecord = {
  id: string; // Firestore doc id
  billNo: string; // Display serial ID e.g. BILL-778787
  date: string; // YYYY-MM-DD
  hub: string;
  clientName: string;
  phone: string;
  address: string;
  items: BillItemRow[];
  discMode: 'flat' | 'pct';
  discVal: number;
  travelCharge: number;
  packingCharge: number;
  gstPct: number;
  advance: number;
  artistName?: string;
  termsNote?: string;
  notesTitle?: string;
  statusOverride?: 'AUTO' | 'PAID' | 'PARTIAL' | 'UNPAID';
  upiId?: string;
  showQr?: boolean;
  createdAt: string;
  updatedAt: string;
};

export type UnifiedExpenseRecord = {
  id: string;
  date: string;
  amount: number;
  category: string;
  branch: string;
  desc: string;
  createdAt: string;
};

const BILLS_LOCAL_KEY = 'dmb_billbook_pro_bills_v1';
const EXPENSES_LOCAL_KEY = 'dmb_billbook_pro_expenses_v1';
const ACTIVITY_LOCAL_KEY = 'dmb_billbook_pro_activity_v1';

const DEFAULT_HUBS = ['Bhuleshwar', 'Goregaon', 'Head Office'];

const EXPENSE_CATEGORIES = [
  'Office / Rent',
  'Inventory / Stock',
  'Staff Salary',
  'Electricity / Internet',
  'Travel',
  'Marketing',
  'GST Paid',
];

function formatINR(n: number): string {
  const num = Number.isFinite(n) ? n : 0;
  return `₹${Math.round(num).toLocaleString('en-IN')}`;
}

function formatINRDec(n: number): string {
  const num = Number.isFinite(n) ? n : 0;
  return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDisplayDate(iso: string): string {
  if (!iso) return '';
  const parsed = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function renderFormattedTerms(raw?: string): React.ReactNode {
  const text = (raw || '').trim();
  if (!text) return null;
  const lines = text.split(/\r?\n/);
  return (
    <div className="space-y-1 text-[11px] sm:text-xs font-bold leading-snug text-[#111111]">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} className="h-1.5" />;
        if (trimmed.startsWith('###')) {
          return (
            <p key={idx} className="font-black text-xs text-[#111111] pt-1">
              {trimmed.replace(/^###\s*/, '')}
            </p>
          );
        }
        if (trimmed.startsWith('##')) {
          return (
            <p key={idx} className="font-black text-xs uppercase tracking-wide text-[#111111] pt-1">
              {trimmed.replace(/^##\s*/, '')}
            </p>
          );
        }
        if (trimmed.startsWith('* ') || trimmed.startsWith('- ')) {
          return (
            <p key={idx} className="pl-3 relative text-[#1e293b]">
              <span className="absolute left-0 top-0 font-black">•</span>
              {trimmed.slice(2)}
            </p>
          );
        }
        return (
          <p key={idx} className="text-[#1e293b]">
            {trimmed}
          </p>
        );
      })}
    </div>
  );
}

function calcBillMath(b: {
  items?: BillItemRow[];
  discMode?: 'flat' | 'pct';
  discVal?: number;
  travelCharge?: number;
  packingCharge?: number;
  gstPct?: number;
  advance?: number;
}) {
  const subtotal = (b.items || []).reduce((sum, it) => {
    const base = (Number(it.qty) || 0) * (Number(it.rate) || 0);
    const afterDisc = base * (1 - (Math.min(100, Math.max(0, Number(it.discPct) || 0)) / 100));
    const afterTax = afterDisc * (1 + (Math.max(0, Number(it.taxPct) || 0) / 100));
    return sum + afterTax;
  }, 0);
  const disc =
    b.discMode === 'pct'
      ? subtotal * (Math.min(100, Math.max(0, Number(b.discVal) || 0)) / 100)
      : Math.max(0, Number(b.discVal) || 0);
  const taxable = Math.max(0, subtotal - disc);
  const travelCharge = Math.max(0, Number(b.travelCharge) || 0);
  const packingCharge = Math.max(0, Number(b.packingCharge) || 0);
  const extraChargesTotal = travelCharge + packingCharge;
  const gstPct = Math.max(0, Number(b.gstPct) || 0);
  const gstAmt = Math.round((taxable + extraChargesTotal) * (gstPct / 100));
  const grandTotal = Math.round(taxable + extraChargesTotal + gstAmt);
  const advance = Math.max(0, Number(b.advance) || 0);
  const balance = Math.max(0, grandTotal - advance);
  return {
    subtotal,
    disc,
    taxable,
    travelCharge,
    packingCharge,
    extraChargesTotal,
    gstAmt,
    grandTotal,
    advance,
    balance,
  };
}

function toIsoDateString(raw: any): string {
  if (!raw) return new Date().toISOString().split('T')[0];
  if (typeof raw === 'string') {
    if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().split('T')[0];
  }
  if (raw?.toDate) {
    try {
      return raw.toDate().toISOString().split('T')[0];
    } catch {
      // ignore
    }
  }
  return new Date().toISOString().split('T')[0];
}

function normalizeBill(raw: any): UnifiedBillRecord {
  const docId = String(raw?.id || `bill_${Date.now()}`);
  const billNo = String(raw?.billNo || raw?.invoiceNumber || raw?.serialId || docId).replace(/^#/, '');

  let items: BillItemRow[] = [];
  if (Array.isArray(raw?.items) && raw.items.length > 0) {
    items = raw.items.map((it: any, idx: number) => ({
      id: String(it?.id || `it_${idx}`),
      desc: String(it?.desc || it?.description || it?.name || 'Service'),
      extraDesc: typeof it?.extraDesc === 'string' ? it.extraDesc : '',
      qty: Math.max(1, Number(it?.qty ?? it?.quantity ?? 1) || 1),
      rate: Math.max(0, Number(it?.rate ?? it?.price ?? it?.amount ?? 0) || 0),
      hsn: typeof it?.hsn === 'string' ? it.hsn : '',
      sku: typeof it?.sku === 'string' ? it.sku : '',
      size: typeof it?.size === 'string' ? it.size : '',
      unit: typeof it?.unit === 'string' ? it.unit : '',
      discPct: Number(it?.discPct) || 0,
      taxPct: Number(it?.taxPct) || 0,
    }));
  } else {
    const fallbackTotal = Number(raw?.grandTotal ?? raw?.totalAmount ?? raw?.total ?? raw?.amount ?? 0) || 0;
    items = [{ id: 'it_0', desc: String(raw?.title || 'Service / Item'), extraDesc: '', qty: 1, rate: fallbackTotal }];
  }

  const discMode: 'flat' | 'pct' = raw?.discMode === 'pct' ? 'pct' : 'flat';
  const discVal = Number(raw?.discVal ?? raw?.discount ?? 0) || 0;
  const travelCharge = Number(raw?.travelCharge ?? raw?.travellingCharge ?? 0) || 0;
  const packingCharge = Number(raw?.packingCharge ?? raw?.extraPackingCharge ?? 0) || 0;
  const gstPct = Number(raw?.gstPct ?? raw?.gstRate ?? raw?.taxRate ?? 0) || 0;
  const advance = Number(raw?.advance ?? raw?.advancePaid ?? raw?.paidAmount ?? 0) || 0;

  return {
    id: docId,
    billNo,
    date: toIsoDateString(raw?.date || raw?.billDate || raw?.createdAt),
    hub: String(raw?.hub || raw?.storeName || raw?.branch || 'Head Office'),
    clientName: String(raw?.clientName || raw?.customerName || raw?.name || 'Walk-In Client'),
    phone: String(raw?.phone || raw?.clientMobile || raw?.customerPhone || raw?.mobile || ''),
    address: String(raw?.address || raw?.clientAddress || ''),
    items,
    discMode,
    discVal,
    travelCharge,
    packingCharge,
    gstPct,
    advance,
    artistName: typeof raw?.artistName === 'string' ? raw.artistName : '',
    termsNote: typeof raw?.termsNote === 'string' ? raw.termsNote : undefined,
    notesTitle: typeof raw?.notesTitle === 'string' ? raw.notesTitle : undefined,
    statusOverride:
      raw?.statusOverride === 'PAID' || raw?.statusOverride === 'PARTIAL' || raw?.statusOverride === 'UNPAID'
        ? raw.statusOverride
        : 'AUTO',
    upiId: typeof raw?.upiId === 'string' ? raw.upiId : undefined,
    showQr: typeof raw?.showQr === 'boolean' ? raw.showQr : undefined,
    createdAt:
      typeof raw?.createdAt === 'string'
        ? raw.createdAt
        : raw?.createdAt?.toDate
          ? raw.createdAt.toDate().toISOString()
          : new Date().toISOString(),
    updatedAt:
      typeof raw?.updatedAt === 'string'
        ? raw.updatedAt
        : new Date().toISOString(),
  };
}

function normalizeExpense(raw: any): UnifiedExpenseRecord {
  return {
    id: String(raw?.id || `exp_${Date.now()}`),
    date: toIsoDateString(raw?.date || raw?.createdAt),
    amount: Math.max(0, Number(raw?.amount) || 0),
    category: String(raw?.category || 'Office / Rent'),
    branch: String(raw?.branch || raw?.storeName || 'Main Shop'),
    desc: String(raw?.desc || raw?.description || raw?.title || raw?.notes || raw?.category || 'Expense'),
    createdAt:
      typeof raw?.createdAt === 'string'
        ? raw.createdAt
        : raw?.createdAt?.toDate
          ? raw.createdAt.toDate().toISOString()
          : new Date().toISOString(),
  };
}

function createSampleBills(): UnifiedBillRecord[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'BILL-778787',
      billNo: 'BILL-778787',
      date: '2026-12-20',
      hub: 'Bhuleshwar',
      clientName: 'Chandan Rai',
      phone: '7501831023',
      address: 'Bhuleshwar, Mumbai',
      items: [{ id: 's1', desc: 'Custom Design Package', extraDesc: '', qty: 1, rate: 2000 }],
      discMode: 'flat',
      discVal: 0,
      travelCharge: 0,
      packingCharge: 0,
      gstPct: 18,
      advance: 2360,
      artistName: '',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'BILL-036859',
      billNo: 'BILL-036859',
      date: '2026-12-18',
      hub: 'Goregaon',
      clientName: 'Divya',
      phone: '8169956654',
      address: 'Goregaon West, Mumbai',
      items: [{ id: 's2', desc: 'Minimal Art Session', extraDesc: '', qty: 1, rate: 1000 }],
      discMode: 'flat',
      discVal: 0,
      travelCharge: 0,
      packingCharge: 0,
      gstPct: 12,
      advance: 1120,
      artistName: '',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'BILL-136492',
      billNo: 'BILL-136492',
      date: '2026-12-16',
      hub: 'Head Office',
      clientName: 'Jairaj',
      phone: '9108785938',
      address: 'Andheri East, Mumbai',
      items: [{ id: 's3', desc: 'Studio Consultation', extraDesc: '', qty: 1, rate: 1500 }],
      discMode: 'flat',
      discVal: 0,
      travelCharge: 0,
      packingCharge: 0,
      gstPct: 0,
      advance: 1500,
      artistName: '',
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function createSampleExpenses(): UnifiedExpenseRecord[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'EXP-101',
      date: '2026-12-05',
      amount: 8000,
      category: 'Office / Rent',
      branch: 'Main Shop',
      desc: 'Shop Monthly Rent',
      createdAt: now,
    },
    {
      id: 'EXP-102',
      date: '2026-12-12',
      amount: 1850,
      category: 'Electricity / Internet',
      branch: 'Bhuleshwar',
      desc: 'Electricity & WiFi Bill',
      createdAt: now,
    },
  ];
}

interface BillBookFinanceSuiteProps {
  initialView?: 'billbook' | 'create' | 'finance';
}

export default function BillBookFinanceSuite({
  initialView = 'billbook',
}: BillBookFinanceSuiteProps) {
  const { toast } = useToast();
  const { setHomeScreen, businessDetails, setBusinessDetails, currentUser, activeOperator, isGuestMode } = useAppState();
  const { firestore, user, areServicesAvailable } = useFirebase();

  const effectiveUid = user?.uid || (!currentUser?.isGuest ? currentUser?.uid : null) || null;
  const useCloud = Boolean(firestore && areServicesAvailable && effectiveUid && !isGuestMode);

  // Firestore queries (real-time synced across Bill Book & Finance Book)
  const invoicesQuery = useMemoFirebase(() => {
    if (!useCloud || !firestore || !effectiveUid) return null;
    return query(collection(firestore, 'users', effectiveUid, 'invoices'), limit(200));
  }, [useCloud, firestore, effectiveUid]);

  const expensesQuery = useMemoFirebase(() => {
    if (!useCloud || !firestore || !effectiveUid) return null;
    return query(collection(firestore, 'users', effectiveUid, 'expenses'), limit(200));
  }, [useCloud, firestore, effectiveUid]);

  const storesQuery = useMemoFirebase(() => {
    if (!useCloud || !firestore || !effectiveUid) return null;
    return query(collection(firestore, 'users', effectiveUid, 'stores'), limit(30));
  }, [useCloud, firestore, effectiveUid]);

  const { data: cloudInvoices, isLoading: isInvoicesLoading } = useCollection(invoicesQuery);
  const { data: cloudExpenses, isLoading: isExpensesLoading } = useCollection(expensesQuery);
  const { data: cloudStores } = useCollection(storesQuery);

  // Local fallback state (Guest Mode / offline cache)
  const [localBills, setLocalBills] = useState<UnifiedBillRecord[]>([]);
  const [localExpenses, setLocalExpenses] = useState<UnifiedExpenseRecord[]>([]);
  const [activities, setActivities] = useState<string[]>([
    'Live Bills, Expenses & GST Payable are synced in real time.',
  ]);

  useEffect(() => {
    try {
      const bRaw = window.localStorage.getItem(BILLS_LOCAL_KEY);
      if (bRaw) {
        const parsed = JSON.parse(bRaw);
        if (Array.isArray(parsed)) setLocalBills(parsed.map(normalizeBill));
      }
      const eRaw = window.localStorage.getItem(EXPENSES_LOCAL_KEY);
      if (eRaw) {
        const parsed = JSON.parse(eRaw);
        if (Array.isArray(parsed)) setLocalExpenses(parsed.map(normalizeExpense));
      }
      const aRaw = window.localStorage.getItem(ACTIVITY_LOCAL_KEY);
      if (aRaw) {
        const parsed = JSON.parse(aRaw);
        if (Array.isArray(parsed) && parsed.length > 0) setActivities(parsed);
      }
    } catch {
      // Ignore storage errors
    }

    const syncLocalBills = () => {
      try {
        const bRaw = window.localStorage.getItem(BILLS_LOCAL_KEY);
        if (bRaw) {
          const parsed = JSON.parse(bRaw);
          if (Array.isArray(parsed)) setLocalBills(parsed.map(normalizeBill));
        }
      } catch {
        // Ignore
      }
    };
    const syncLocalExpenses = () => {
      try {
        const eRaw = window.localStorage.getItem(EXPENSES_LOCAL_KEY);
        if (eRaw) {
          const parsed = JSON.parse(eRaw);
          if (Array.isArray(parsed)) setLocalExpenses(parsed.map(normalizeExpense));
        }
      } catch {
        // Ignore
      }
    };

    window.addEventListener('dmb:bills-updated', syncLocalBills);
    window.addEventListener('dmb:expenses-updated', syncLocalExpenses);
    return () => {
      window.removeEventListener('dmb:bills-updated', syncLocalBills);
      window.removeEventListener('dmb:expenses-updated', syncLocalExpenses);
    };
  }, []);

  const persistLocalBills = useCallback((next: UnifiedBillRecord[]) => {
    setLocalBills(next);
    try {
      window.localStorage.setItem(BILLS_LOCAL_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }, []);

  const persistLocalExpenses = useCallback((next: UnifiedExpenseRecord[]) => {
    setLocalExpenses(next);
    try {
      window.localStorage.setItem(EXPENSES_LOCAL_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }, []);

  const pushActivity = useCallback((msg: string) => {
    const stamped = `${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} — ${msg}`;
    setActivities((prev) => {
      const next = [stamped, ...prev].slice(0, 10);
      try {
        window.localStorage.setItem(ACTIVITY_LOCAL_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const bills = useMemo<UnifiedBillRecord[]>(() => {
    const src = useCloud && Array.isArray(cloudInvoices) ? cloudInvoices : localBills;
    return src
      .map(normalizeBill)
      .sort((a, b) => {
        const dCmp = (b.date || '').localeCompare(a.date || '');
        if (dCmp !== 0) return dCmp;
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });
  }, [useCloud, cloudInvoices, localBills]);

  const expenses = useMemo<UnifiedExpenseRecord[]>(() => {
    const src = useCloud && Array.isArray(cloudExpenses) ? cloudExpenses : localExpenses;
    return src
      .map(normalizeExpense)
      .sort((a, b) => {
        const dCmp = (b.date || '').localeCompare(a.date || '');
        if (dCmp !== 0) return dCmp;
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });
  }, [useCloud, cloudExpenses, localExpenses]);

  // Dynamic hub names (user's configured stores + any branch found in bills + defaults)
  const hubOptions = useMemo<string[]>(() => {
    const set = new Set<string>();
    if (Array.isArray(cloudStores) && cloudStores.length > 0) {
      cloudStores.forEach((st: any) => {
        const label = String(st?.name || st?.storeName || st?.city || '').trim();
        if (label) set.add(label);
      });
    }
    DEFAULT_HUBS.forEach((h) => set.add(h));
    bills.forEach((b) => {
      if (b.hub?.trim()) set.add(b.hub.trim());
    });
    return Array.from(set).slice(0, 8);
  }, [cloudStores, bills]);

  // Navigation & Filter States
  const [activeView, setActiveView] = useState<'billbook' | 'create' | 'finance'>(initialView);
  useEffect(() => {
    setActiveView(initialView);
  }, [initialView]);

  const [hubFilter, setHubFilter] = useState<string>('ALL');
  const [bbSearch, setBbSearch] = useState('');
  const [txFilter, setTxFilter] = useState<'ALL' | 'INCOME' | 'EXPENSE' | 'GST'>('ALL');
  const [txSearch, setTxSearch] = useState('');
  const [finMode, setFinMode] = useState<'expense' | 'income'>('expense');

  // Modals
  const [gstModalOpen, setGstModalOpen] = useState(false);
  const [previewBill, setPreviewBill] = useState<UnifiedBillRecord | null>(null);

  // Create / Edit Bill Form State
  const todayIso = useMemo(() => new Date().toISOString().split('T')[0], []);
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [billNo, setBillNo] = useState('');
  const [billDate, setBillDate] = useState(todayIso);
  const [billHub, setBillHub] = useState(DEFAULT_HUBS[0]);
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientAddr, setClientAddr] = useState('');
  const [items, setItems] = useState<BillItemRow[]>([
    { id: 'row_1', desc: 'Custom Service', extraDesc: '', qty: 1, rate: 1000 },
  ]);
  const [discMode, setDiscMode] = useState<'flat' | 'pct'>('flat');
  const [discVal, setDiscVal] = useState<number>(0);
  const [travelCharge, setTravelCharge] = useState<number>(0);
  const [packingCharge, setPackingCharge] = useState<number>(0);
  const [gstPct, setGstPct] = useState<number>(18);
  const [advance, setAdvance] = useState<number>(0);
  const [artistName, setArtistName] = useState<string>('');
  const [termsNote, setTermsNote] = useState<string>('');
  const [isSavingBill, setIsSavingBill] = useState(false);

  // Synced Vendor Profile flag for Extra Item Description Box ON/OFF
  const showItemDescriptionBox = Boolean(businessDetails?.billSettings?.showItemDescriptionBox);
  const handleToggleItemDescriptionBox = async () => {
    const nextVal = !showItemDescriptionBox;
    const nextBillSettings = {
      ...(businessDetails?.billSettings || {}),
      showItemDescriptionBox: nextVal,
    };
    const nextBusinessDetails = {
      ...businessDetails,
      billSettings: nextBillSettings,
    };
    setBusinessDetails(nextBusinessDetails);
    try {
      if (isGuestMode) {
        window.localStorage.setItem('dmb_guest_business_details', JSON.stringify(nextBusinessDetails));
      } else if (useCloud && firestore && effectiveUid) {
        await setDoc(
          doc(firestore, 'users', effectiveUid),
          {
            businessDetails: {
              billSettings: {
                showItemDescriptionBox: nextVal,
              },
            },
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
      toast({
        title: nextVal ? 'Extra Description Box: ON ✓' : 'Extra Description Box: OFF',
        description: nextVal
          ? 'Ab har item ke niche extra description box dikhega.'
          : 'Extra description box ab bill form se chhupa diya gaya hai.',
      });
    } catch (err) {
      console.error('Toggle item description box error:', err);
      toast({ variant: 'destructive', title: 'Could not save toggle setting' });
    }
  };

  // Finance Expense Form State
  const [expAmount, setExpAmount] = useState('');
  const [expCategory, setExpCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [expBranch, setExpBranch] = useState('Main Shop');
  const [expDesc, setExpDesc] = useState('');
  const [expDate, setExpDate] = useState(todayIso);
  const [isSavingExp, setIsSavingExp] = useState(false);

  const formMath = useMemo(
    () => calcBillMath({ items, discMode, discVal, travelCharge, packingCharge, gstPct, advance }),
    [items, discMode, discVal, travelCharge, packingCharge, gstPct, advance]
  );

  // Aggregate KPIs across Bill Book & Finance Book
  const totals = useMemo(() => {
    let turnover = 0;
    let revenue = 0;
    let gstTotal = 0;
    const hubTotals: Record<string, { val: number; count: number }> = {};
    const gstBuckets: Record<number, number> = { 5: 0, 12: 0, 18: 0, 28: 0 };

    bills.forEach((b) => {
      const m = calcBillMath(b);
      turnover += m.advance;
      revenue += m.grandTotal;
      gstTotal += m.gstAmt;
      const hKey = b.hub || 'Head Office';
      if (!hubTotals[hKey]) hubTotals[hKey] = { val: 0, count: 0 };
      hubTotals[hKey].val += m.grandTotal;
      hubTotals[hKey].count += 1;
      if (m.gstAmt > 0) {
        gstBuckets[b.gstPct] = (gstBuckets[b.gstPct] || 0) + m.gstAmt;
      }
    });

    const totalExpenses = expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const netProfit = revenue - totalExpenses;

    return {
      billCount: bills.length,
      turnover,
      revenue,
      gstTotal,
      totalExpenses,
      netProfit,
      hubTotals,
      gstBuckets,
    };
  }, [bills, expenses]);

  // Filtered Bills for Bill Book Archive
  const filteredBills = useMemo(() => {
    const q = bbSearch.trim().toLowerCase();
    return bills.filter((b) => {
      const matchHub = hubFilter === 'ALL' || b.hub === hubFilter;
      const matchQ =
        !q ||
        b.billNo.toLowerCase().includes(q) ||
        b.clientName.toLowerCase().includes(q) ||
        b.phone.toLowerCase().includes(q) ||
        b.hub.toLowerCase().includes(q);
      return matchHub && matchQ;
    });
  }, [bills, hubFilter, bbSearch]);

  // Combined Finance Transaction Logs (Auto-Income from Bills + Logged Expenses)
  const filteredTransactions = useMemo(() => {
    const rows: {
      key: string;
      type: 'INCOME' | 'EXPENSE';
      date: string;
      docId: string;
      billRef?: UnifiedBillRecord;
      desc: string;
      gstPct: number;
      gstAmt: number;
      amount: number;
    }[] = [];

    bills.forEach((b) => {
      const m = calcBillMath(b);
      rows.push({
        key: `inc_${b.id}`,
        type: 'INCOME',
        date: b.date,
        docId: b.id,
        billRef: b,
        desc: `[AUTO-INCOME] BILL #${b.billNo} (${b.clientName})`,
        gstPct: b.gstPct,
        gstAmt: m.gstAmt,
        amount: m.grandTotal,
      });
    });

    expenses.forEach((e) => {
      rows.push({
        key: `exp_${e.id}`,
        type: 'EXPENSE',
        date: e.date,
        docId: e.id,
        desc: `[${e.category}] ${e.desc} (${e.branch})`,
        gstPct: 0,
        gstAmt: 0,
        amount: e.amount,
      });
    });

    rows.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    const q = txSearch.trim().toLowerCase();
    return rows.filter((tx) => {
      const matchType =
        txFilter === 'ALL' ||
        (txFilter === 'INCOME' && tx.type === 'INCOME') ||
        (txFilter === 'EXPENSE' && tx.type === 'EXPENSE') ||
        (txFilter === 'GST' && tx.gstAmt > 0);
      const matchQ = !q || tx.desc.toLowerCase().includes(q) || tx.docId.toLowerCase().includes(q);
      return matchType && matchQ;
    });
  }, [bills, expenses, txFilter, txSearch]);

  // Open Create New Bill
  const openNewBill = () => {
    const prefix = (businessDetails?.billSettings?.prefix || 'BILL-').replace(/^#/, '');
    setEditingDocId(null);
    setBillNo(`${prefix}${Math.floor(100000 + Math.random() * 899999)}`);
    setBillDate(new Date().toISOString().split('T')[0]);
    setBillHub(hubOptions[0] || DEFAULT_HUBS[0]);
    setClientName('');
    setClientPhone('');
    setClientAddr('');
    setItems([{ id: `row_${Date.now()}`, desc: 'Custom Service', extraDesc: '', qty: 1, rate: 1000 }]);
    setDiscMode('flat');
    setDiscVal(0);
    setTravelCharge(0);
    setPackingCharge(0);
    setGstPct(businessDetails?.tax?.enabled ? (Number(businessDetails.tax.cgst || 0) + Number(businessDetails.tax.sgst || 0) || 18) : 0);
    setAdvance(0);
    setArtistName(activeOperator?.name || businessDetails?.ownerName || '');
    setTermsNote(
      businessDetails?.billSettings?.defaultNotesEnabled !== false
        ? businessDetails?.billSettings?.terms || ''
        : ''
    );
    setActiveView('create');
  };

  // Open Edit Existing Bill
  const openEditBill = (b: UnifiedBillRecord) => {
    setEditingDocId(b.id);
    setBillNo(b.billNo);
    setBillDate(b.date);
    setBillHub(b.hub || hubOptions[0] || DEFAULT_HUBS[0]);
    setClientName(b.clientName);
    setClientPhone(b.phone);
    setClientAddr(b.address);
    setItems(
      b.items.length > 0
        ? b.items.map((it) => ({ ...it, extraDesc: it.extraDesc || '' }))
        : [{ id: `row_${Date.now()}`, desc: 'Service', extraDesc: '', qty: 1, rate: 0 }]
    );
    setDiscMode(b.discMode);
    setDiscVal(b.discVal);
    setTravelCharge(b.travelCharge || 0);
    setPackingCharge(b.packingCharge || 0);
    setGstPct(b.gstPct);
    setAdvance(b.advance);
    setArtistName(b.artistName || '');
    setTermsNote(b.termsNote ?? businessDetails?.billSettings?.terms ?? '');
    setActiveView('create');
  };

  const handleAddRow = () => {
    setItems((prev) => [
      ...prev,
      { id: `row_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, desc: '', extraDesc: '', qty: 1, rate: 0 },
    ]);
  };

  const handleUpdateRow = (id: string, field: keyof BillItemRow, val: string | number) => {
    setItems((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: val } : row))
    );
  };

  const handleRemoveRow = (id: string) => {
    setItems((prev) => (prev.length <= 1 ? prev : prev.filter((r) => r.id !== id)));
  };

  // Save Bill & Auto-Sync to Finance Book
  const handleSaveBill = async () => {
    const cleanName = clientName.trim() || 'Walk-In Client';
    const cleanPhone = clientPhone.trim() || '';
    const cleanItems = items.map((it) => ({
      id: it.id,
      desc: it.desc.trim() || 'Service',
      extraDesc: (it.extraDesc || '').trim().slice(0, 500),
      qty: Math.max(1, Number(it.qty) || 1),
      rate: Math.max(0, Number(it.rate) || 0),
    }));
    const m = calcBillMath({ items: cleanItems, discMode, discVal, travelCharge, packingCharge, gstPct, advance });
    const nowIso = new Date().toISOString();
    const cleanBillNo = (billNo.trim() || `BILL-${Math.floor(100000 + Math.random() * 899999)}`).replace(/^#/, '');
    const docId = (editingDocId || cleanBillNo).replace(/[^a-zA-Z0-9_\-\.]/g, '_').slice(0, 120);

    const record: UnifiedBillRecord = {
      id: docId,
      billNo: cleanBillNo,
      date: billDate || todayIso,
      hub: billHub || DEFAULT_HUBS[0],
      clientName: cleanName.slice(0, 200),
      phone: cleanPhone.slice(0, 40),
      address: clientAddr.trim().slice(0, 300),
      items: cleanItems,
      discMode,
      discVal: Math.max(0, Number(discVal) || 0),
      travelCharge: m.travelCharge,
      packingCharge: m.packingCharge,
      gstPct: Math.max(0, Number(gstPct) || 0),
      advance: m.advance,
      artistName: artistName.trim().slice(0, 100),
      termsNote: termsNote.trim().slice(0, 3000),
      createdAt: editingDocId ? bills.find((b) => b.id === editingDocId)?.createdAt || nowIso : nowIso,
      updatedAt: nowIso,
    };

    // Firestore-compatible payload (also keeps intro-screen & legacy readers 100% synced)
    const firestorePayload = {
      ...record,
      name: record.clientName.slice(0, 200),
      title: `Bill #${record.billNo}`.slice(0, 200),
      status: m.balance <= 0 ? 'PAID' : m.advance > 0 ? 'PARTIAL' : 'UNPAID',
      notes: record.address.slice(0, 500),
      invoiceNumber: record.billNo,
      customerName: record.clientName,
      customerPhone: record.phone,
      storeName: record.hub,
      branch: record.hub,
      subtotal: m.subtotal,
      discountAmount: m.disc,
      travellingCharge: m.travelCharge,
      extraPackingCharge: m.packingCharge,
      gstAmount: m.gstAmt,
      grandTotal: m.grandTotal,
      totalAmount: m.grandTotal,
      paidAmount: m.advance,
      advancePaid: m.advance,
      balanceDue: m.balance,
    };

    const syncClientToClientBook = async () => {
      const phoneDigits = cleanPhone.replace(/\D/g, '');
      const hasClientIdentity = phoneDigits.length >= 4 || cleanName !== 'Walk-In Client';
      if (!hasClientIdentity) return false;

      const contactId = buildClientContactId(cleanPhone, cleanName);
      const displayPhone = record.phone || phoneDigits || '';
      const contactNote = `Auto-saved from Bill #${record.billNo} (${formatINR(m.grandTotal)})`.slice(0, 500);

      // Always keep local Client Book cache synced (supports Guest Mode & instant cross-screen sync)
      upsertLocalContact(
        {
          id: contactId,
          name: record.clientName.toUpperCase().slice(0, 200),
          title: 'Bill Book Client',
          phone1: displayPhone,
          address: record.address,
          whatsappStatus: 'Opted In',
          status: 'Active',
          tags: ['Bill Book'],
          lastVisit: record.date,
          lastBillNo: record.billNo,
          lastBillAmount: m.grandTotal,
          lifetimeValue: m.grandTotal,
          healthScore: 100,
          notes: contactNote,
          source: 'bill_book',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        {
          accumulateLtv: !editingDocId,
          billDelta: m.grandTotal,
        }
      );

      // Sync to Firestore Client Book when authenticated
      if (useCloud && firestore && effectiveUid) {
        try {
          await setDoc(
            doc(firestore, 'users', effectiveUid, 'contacts', contactId),
            {
              id: contactId,
              name: record.clientName.toUpperCase().slice(0, 200),
              title: 'Bill Book Client',
              phone1: displayPhone,
              address: record.address,
              whatsappStatus: 'Opted In',
              status: 'Active',
              tags: ['Bill Book'],
              lastVisit: record.date,
              lastBillNo: record.billNo,
              lastBillAmount: m.grandTotal,
              lifetimeValue: editingDocId ? m.grandTotal : increment(m.grandTotal),
              healthScore: 100,
              notes: contactNote,
              source: 'bill_book',
              updatedAt: serverTimestamp(),
              createdAt: serverTimestamp(),
            },
            { merge: true }
          );
        } catch (contactErr) {
          console.error('Auto-save client to Client Book error:', contactErr);
        }
      }
      return true;
    };

    setIsSavingBill(true);
    try {
      if (useCloud && firestore && effectiveUid) {
        await setDoc(doc(firestore, 'users', effectiveUid, 'invoices', docId), firestorePayload, {
          merge: true,
        });
      } else {
        const exists = localBills.some((b) => b.id === docId);
        const updated = exists
          ? localBills.map((b) => (b.id === docId ? record : b))
          : [record, ...localBills];
        persistLocalBills(updated);
      }

      const clientSynced = await syncClientToClientBook();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('dmb:wallet-updated'));
      }

      pushActivity(
        `${editingDocId ? 'Updated' : 'Saved'} #${record.billNo} (${record.clientName}) — ${formatINR(m.grandTotal)}${clientSynced ? ' • Client saved to Client Book' : ''}${m.advance > 0 ? ` • Paid ${formatINR(m.advance)} synced to Wallet` : ''}.`
      );
      toast({
        title: clientSynced
          ? 'Bill Saved • Client Book & Wallet Synced ✓'
          : 'Bill Saved & Synced to Finance ✓',
        description: `#${record.billNo} • ${record.clientName}${record.phone ? ` (${record.phone})` : ''} • Paid ${formatINR(m.advance)}`,
      });
      setPreviewBill(record);
      setActiveView('billbook');
    } catch (err) {
      console.error('Save bill error:', err);
      const exists = localBills.some((b) => b.id === docId);
      const updated = exists
        ? localBills.map((b) => (b.id === docId ? record : b))
        : [record, ...localBills];
      persistLocalBills(updated);
      await syncClientToClientBook();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('dmb:wallet-updated'));
      }
      toast({
        variant: 'destructive',
        title: 'Saved Locally',
        description: 'Cloud sync encountered an error; your bill and client contact are safely stored on this device.',
      });
      setPreviewBill(record);
      setActiveView('billbook');
    } finally {
      setIsSavingBill(false);
    }
  };

  const handleDeleteBill = async (docId: string, labelNo?: string) => {
    try {
      if (useCloud && firestore && effectiveUid) {
        await deleteDoc(doc(firestore, 'users', effectiveUid, 'invoices', docId));
      } else {
        persistLocalBills(localBills.filter((b) => b.id !== docId));
      }
      pushActivity(`Deleted bill #${labelNo || docId}.`);
      toast({ title: `Deleted #${labelNo || docId}` });
    } catch (err) {
      console.error('Delete bill error:', err);
      toast({ variant: 'destructive', title: 'Could not delete bill' });
    }
  };

  // Log Business Expense
  const handleLogExpense = async () => {
    const amt = Number(expAmount);
    if (!amt || amt <= 0) {
      toast({ variant: 'destructive', title: 'Enter a valid expense amount' });
      return;
    }
    const nowIso = new Date().toISOString();
    const docId = `EXP-${Date.now().toString().slice(-6)}`;
    const record: UnifiedExpenseRecord = {
      id: docId,
      date: expDate || todayIso,
      amount: Math.round(amt),
      category: expCategory,
      branch: expBranch,
      desc: (expDesc.trim() || expCategory).slice(0, 200),
      createdAt: nowIso,
    };

    const firestorePayload = {
      ...record,
      name: record.category.slice(0, 200),
      title: record.desc.slice(0, 200),
      status: 'RECORDED',
      notes: `${record.desc} (${record.branch})`.slice(0, 500),
      storeName: record.branch,
    };

    setIsSavingExp(true);
    try {
      if (useCloud && firestore && effectiveUid) {
        await setDoc(doc(firestore, 'users', effectiveUid, 'expenses', docId), firestorePayload, {
          merge: true,
        });
      } else {
        persistLocalExpenses([record, ...localExpenses]);
      }
      pushActivity(`Logged expense: ${record.desc} (-${formatINR(record.amount)}).`);
      setExpAmount('');
      setExpDesc('');
      toast({
        title: 'Expense Logged ✓',
        description: `${record.category} • ${formatINR(record.amount)}`,
      });
    } catch (err) {
      console.error('Log expense error:', err);
      persistLocalExpenses([record, ...localExpenses]);
      toast({ variant: 'destructive', title: 'Saved expense locally' });
    } finally {
      setIsSavingExp(false);
    }
  };

  const handleDeleteExpense = async (docId: string) => {
    try {
      if (useCloud && firestore && effectiveUid) {
        await deleteDoc(doc(firestore, 'users', effectiveUid, 'expenses', docId));
      } else {
        persistLocalExpenses(localExpenses.filter((e) => e.id !== docId));
      }
      pushActivity(`Deleted expense ${docId}.`);
      toast({ title: 'Expense deleted' });
    } catch (err) {
      console.error('Delete expense error:', err);
      toast({ variant: 'destructive', title: 'Could not delete expense' });
    }
  };

  const handleLoadSampleGuestData = () => {
    if (useCloud) {
      toast({
        title: 'Cloud Account Active',
        description: 'Use + Create New Bill or + Log Expense to add real records to your cloud account.',
      });
      return;
    }
    persistLocalBills(createSampleBills());
    persistLocalExpenses(createSampleExpenses());
    pushActivity('Loaded 3 sample bills and 2 business expenses.');
    toast({ title: 'Sample data loaded ✓' });
  };

  // Download Invoice PDF using jsPDF (includes My Live Shop poster, extra charges, terms, signature & stamp)
  const handleDownloadInvoicePDF = async (b: UnifiedBillRecord) => {
    try {
      const { default: jsPDF } = await import('jspdf');
      const m = calcBillMath(b);
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const bizName = (businessDetails?.name || BRAND_NAME).toUpperCase();
      const bs = businessDetails?.billSettings || {};
      const showBanner = bs.showBanner !== false;
      const showTerms = bs.showTerms !== false;
      const showSig = bs.showSignature !== false;
      const showStamp = bs.showStamp !== false;
      const showArtist = bs.showArtist !== false;
      const topPoster = resolvePosterList(businessDetails)[0] || businessDetails?.thumbnailPoster || '';

      let y = 10;

      // Helper: convert data URLs or remote HTTPS/same-origin URLs into canvas-safe PNG/JPEG data URLs for jsPDF
      const toPdfImage = async (src?: string): Promise<{ dataUrl: string; fmt: 'PNG' | 'JPEG' } | null> => {
        if (!src || typeof src !== 'string') return null;
        const clean = src.trim();
        if (!clean) return null;
        if (clean.startsWith('data:image/')) {
          return { dataUrl: clean, fmt: clean.includes('image/png') ? 'PNG' : 'JPEG' };
        }
        try {
          const resp = await fetch(clean, { mode: 'cors' });
          if (!resp.ok) return null;
          const blob = await resp.blob();
          const dataUrl = await new Promise<string | null>((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(blob);
          });
          if (!dataUrl || !dataUrl.startsWith('data:image/')) return null;
          return { dataUrl, fmt: dataUrl.includes('image/png') ? 'PNG' : 'JPEG' };
        } catch {
          return null;
        }
      };

      // Top My Live Shop Poster
      if (showBanner && topPoster) {
        const posterImg = await toPdfImage(topPoster);
        if (posterImg) {
          try {
            pdf.addImage(posterImg.dataUrl, posterImg.fmt, 12, y, 186, 36);
            pdf.setDrawColor(17, 17, 17);
            pdf.setLineWidth(0.8);
            pdf.rect(12, y, 186, 36);
            y += 42;
          } catch {
            // Ignore invalid poster image format
          }
        }
      }

      // Header Row
      pdf.setTextColor(17, 17, 17);
      pdf.setFont('helvetica', 'bolditalic');
      pdf.setFontSize(20);
      pdf.text(bizName, 14, y + 8);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.text(b.hub.toUpperCase() + (businessDetails?.address ? ` • ${businessDetails.address.slice(0, 50)}` : ''), 14, y + 14);
      if (businessDetails?.phone) {
        pdf.text(businessDetails.phone, 14, y + 19);
      }

      // Yellow Invoice No Box
      pdf.setFillColor(254, 249, 195);
      pdf.setDrawColor(17, 17, 17);
      pdf.setLineWidth(0.8);
      pdf.roundedRect(140, y, 58, 22, 3, 3, 'FD');
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8);
      pdf.text('INVOICE NO.', 194, y + 6, { align: 'right' });
      pdf.setFontSize(12);
      pdf.text(`#${b.billNo}`, 194, y + 12.5, { align: 'right' });
      const statusText = m.balance <= 0 ? 'PAID' : m.advance > 0 ? 'PARTIAL' : 'UNPAID';
      pdf.setFontSize(8);
      pdf.setTextColor(m.balance <= 0 ? 0 : 180, m.balance <= 0 ? 140 : 60, m.balance <= 0 ? 70 : 20);
      pdf.text(statusText, 194, y + 18, { align: 'right' });

      y += 28;
      pdf.setTextColor(17, 17, 17);

      // Client Box
      pdf.setFillColor(248, 250, 252);
      pdf.roundedRect(14, y, 182, 22, 3, 3, 'FD');
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.5);
      pdf.setTextColor(100, 116, 139);
      pdf.text('BILLED TO', 18, y + 5.5);
      pdf.text('EXECUTION DATE', 192, y + 5.5, { align: 'right' });
      pdf.setTextColor(17, 17, 17);
      pdf.setFontSize(11);
      pdf.text(b.clientName.toUpperCase(), 18, y + 11);
      pdf.setFontSize(9.5);
      pdf.text(formatDisplayDate(b.date), 192, y + 11, { align: 'right' });
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      const clientMeta = [b.phone, b.address].filter(Boolean).join(' • ');
      if (clientMeta) pdf.text(clientMeta.slice(0, 90), 18, y + 17);

      y += 28;

      // Hot Pink Items Table Header
      pdf.setFillColor(255, 92, 168);
      pdf.rect(14, y, 182, 9, 'FD');
      pdf.setTextColor(17, 17, 17);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.5);
      pdf.text('DESCRIPTION', 18, y + 6);
      pdf.text('QTY', 124, y + 6, { align: 'center' });
      pdf.text('RATE', 156, y + 6, { align: 'right' });
      pdf.text('TOTAL', 192, y + 6, { align: 'right' });
      y += 13;

      b.items.forEach((it) => {
        const amt = (Number(it.qty) || 0) * (Number(it.rate) || 0);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(9.5);
        pdf.text(it.desc.toUpperCase().slice(0, 52), 18, y);
        pdf.text(String(it.qty), 124, y, { align: 'center' });
        pdf.text(`Rs.${it.rate.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 156, y, { align: 'right' });
        pdf.text(`Rs.${amt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 192, y, { align: 'right' });
        y += 5;
        if (it.extraDesc?.trim()) {
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(8);
          pdf.setTextColor(71, 85, 105);
          const wrapped = pdf.splitTextToSize(it.extraDesc.trim(), 96);
          pdf.text(wrapped, 18, y);
          y += wrapped.length * 4;
          pdf.setTextColor(17, 17, 17);
        }
        y += 2;
      });

      y += 6;
      const boxTop = y;
      const termsSource = (b.termsNote !== undefined && b.termsNote.trim() ? b.termsNote : bs.terms || '').trim();

      // Left Yellow Terms Box
      let leftY = boxTop + 6;
      if (showTerms || (showArtist && b.artistName)) {
        pdf.setFillColor(254, 249, 195);
        pdf.roundedRect(14, boxTop, 94, 62, 3, 3, 'FD');
        if (showTerms && termsSource) {
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(7.5);
          pdf.text('TERMS & CONDITIONS', 18, leftY);
          leftY += 4.5;
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(7.2);
          const cleanTerms = termsSource.replace(/^###\s*/gm, '').replace(/^\*\s*/gm, '• ');
          const lines = pdf.splitTextToSize(cleanTerms, 86).slice(0, 11);
          pdf.text(lines, 18, leftY);
          leftY += lines.length * 3.4 + 3;
        }
        if (showArtist && b.artistName) {
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(7);
          pdf.setTextColor(100, 116, 139);
          pdf.text('ARTIST / OPERATOR', 18, boxTop + 53);
          pdf.setTextColor(17, 17, 17);
          pdf.setFontSize(9.5);
          pdf.text(b.artistName.toUpperCase(), 18, boxTop + 58);
        }
      }

      // Right Mint Totals Box
      pdf.setFillColor(209, 250, 229);
      pdf.roundedRect(114, boxTop, 82, 62, 3, 3, 'FD');
      let rightY = boxTop + 8;
      const summaryRows: [string, string, [number, number, number]][] = [
        ['SUBTOTAL', `Rs.${m.subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, [17, 17, 17]],
        ['DISCOUNT', `- Rs.${m.disc.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, [225, 29, 72]],
      ];
      if (m.travelCharge > 0) {
        summaryRows.push(['TRAVELLING', `+ Rs.${m.travelCharge.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, [17, 17, 17]]);
      }
      if (m.packingCharge > 0) {
        summaryRows.push(['EXTRA PACKING', `+ Rs.${m.packingCharge.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, [17, 17, 17]]);
      }
      if (m.gstAmt > 0) {
        summaryRows.push([`GST (${b.gstPct}%)`, `+ Rs.${m.gstAmt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, [17, 17, 17]]);
      }
      summaryRows.forEach(([lbl, val, color]) => {
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(8);
        pdf.setTextColor(color[0], color[1], color[2]);
        pdf.text(lbl, 118, rightY);
        pdf.text(val, 192, rightY, { align: 'right' });
        rightY += 5.5;
      });
      pdf.setDrawColor(17, 17, 17);
      pdf.line(118, rightY, 192, rightY);
      rightY += 7;
      pdf.setFontSize(9.5);
      pdf.setTextColor(17, 17, 17);
      pdf.text('GRAND TOTAL', 118, rightY);
      pdf.setTextColor(5, 150, 105);
      pdf.setFontSize(12);
      pdf.text(`Rs.${m.grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 192, rightY, { align: 'right' });
      rightY += 7;
      pdf.setTextColor(17, 17, 17);
      pdf.setFontSize(8);
      pdf.text('ADVANCE PAID', 118, rightY);
      pdf.text(`Rs.${m.advance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 192, rightY, { align: 'right' });
      pdf.setFillColor(17, 17, 17);
      pdf.roundedRect(118, boxTop + 47, 74, 10, 2, 2, 'F');
      pdf.setTextColor(255, 255, 255);
      pdf.setFontSize(8.5);
      pdf.text('BALANCE DUE', 122, boxTop + 53.5);
      pdf.text(`Rs.${m.balance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 188, boxTop + 53.5, { align: 'right' });

      y = boxTop + 72;

      // Signature & Stamp Row
      pdf.setTextColor(17, 17, 17);
      if (showSig && bs.signatureImage) {
        const sigImg = await toPdfImage(bs.signatureImage);
        if (sigImg) {
          try {
            pdf.addImage(sigImg.dataUrl, sigImg.fmt, 20, y, 36, 16);
          } catch {
            // ignore
          }
        }
      }
      if (showSig) {
        pdf.line(18, y + 18, 60, y + 18);
        pdf.setFontSize(7.5);
        pdf.text('AUTHORISED SIGNATORY', 39, y + 23, { align: 'center' });
      }
      if (showStamp && bs.stampImage) {
        const stampImg = await toPdfImage(bs.stampImage);
        if (stampImg) {
          try {
            pdf.addImage(stampImg.dataUrl, stampImg.fmt, 152, y, 36, 16);
          } catch {
            // ignore
          }
        }
      }
      if (showStamp) {
        pdf.line(150, y + 18, 192, y + 18);
        pdf.setFontSize(7.5);
        pdf.text('AUTHORISED STAMP', 171, y + 23, { align: 'center' });
      }

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(100, 100, 100);
      pdf.text(bs.footerNote || `Thank you for your business — ${businessDetails?.name || BRAND_NAME}`, 105, 285, { align: 'center' });

      pdf.save(`${b.billNo}_${b.clientName.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`);
      toast({ title: 'Invoice PDF Downloaded ✓' });
    } catch (err) {
      console.error('Invoice PDF error:', err);
      toast({ variant: 'destructive', title: 'Could not generate PDF' });
    }
  };

  const buildWhatsAppUrl = (b: UnifiedBillRecord) => {
    const m = calcBillMath(b);
    const biz = businessDetails?.name || BRAND_NAME;
    const msg = [
      `*${biz} — Invoice #${b.billNo}*`,
      `Date: ${formatDisplayDate(b.date)} | Branch: ${b.hub}`,
      `Client: ${b.clientName}`,
      b.artistName ? `Artist / Operator: ${b.artistName}` : '',
      ``,
      ...b.items.map((it) => {
        const base = `• ${it.desc} (${it.qty} × ${formatINR(it.rate)}) = ${formatINR(it.qty * it.rate)}`;
        return it.extraDesc?.trim() ? `${base}\n  (${it.extraDesc.trim()})` : base;
      }),
      ``,
      `Subtotal: ${formatINRDec(m.subtotal)}`,
      m.disc > 0 ? `Discount: -${formatINRDec(m.disc)}` : '',
      m.travelCharge > 0 ? `Travelling Charge: +${formatINRDec(m.travelCharge)}` : '',
      m.packingCharge > 0 ? `Extra Packing: +${formatINRDec(m.packingCharge)}` : '',
      m.gstAmt > 0 ? `GST (${b.gstPct}%): +${formatINRDec(m.gstAmt)}` : '',
      `*Grand Total: ${formatINRDec(m.grandTotal)}*`,
      `Advance Paid: ${formatINRDec(m.advance)} | Balance Due: ${m.balance <= 0 ? '₹0.00 (PAID)' : formatINRDec(m.balance)}`,
      ``,
      `Thank you — ${biz}`,
    ]
      .filter(Boolean)
      .join('\n');
    const digits = (b.phone || '').replace(/\D/g, '');
    const phone = digits.length === 10 ? `91${digits}` : digits;
    return phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  };

  const handlePersistProDesign = async (
    nextDesign: ProDesignerConfig,
    brandPatch?: { signatureImage?: string; stampImage?: string; logo?: string }
  ) => {
    const nextBillSettings = {
      ...(businessDetails?.billSettings || {}),
      showBanner: nextDesign.showBanner,
      showTerms: nextDesign.showTerms,
      showSignature: nextDesign.showSignature,
      showStamp: nextDesign.showStamp,
      showArtist: nextDesign.showArtist,
      showItemDescriptionBox: nextDesign.cols.extraDesc,
      ...(brandPatch?.signatureImage ? { signatureImage: brandPatch.signatureImage } : {}),
      ...(brandPatch?.stampImage ? { stampImage: brandPatch.stampImage } : {}),
      proDesigner: nextDesign,
    };
    const nextBusinessDetails = {
      ...businessDetails,
      ...(brandPatch?.logo ? { logo: brandPatch.logo } : {}),
      billSettings: nextBillSettings,
    };
    setBusinessDetails(nextBusinessDetails);
    try {
      if (isGuestMode) {
        window.localStorage.setItem('dmb_guest_business_details', JSON.stringify(nextBusinessDetails));
      } else if (useCloud && firestore && effectiveUid) {
        await setDoc(
          doc(firestore, 'users', effectiveUid),
          {
            businessDetails: {
              ...(brandPatch?.logo ? { logo: brandPatch.logo } : {}),
              billSettings: nextBillSettings,
            },
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
    } catch (err) {
      console.error('Save Pro Invoice Designer error:', err);
      toast({ variant: 'destructive', title: 'Could not save design to cloud' });
    }
  };

  const handleSaveProBill = async (updated: ProInvoiceBill) => {
    const cleanItems: BillItemRow[] = (updated.items || []).map((it, idx) => ({
      id: it.id || `it_${idx}`,
      desc: (it.desc || 'Service').trim().slice(0, 120),
      extraDesc: (it.extraDesc || '').trim().slice(0, 500),
      qty: Math.max(1, Number(it.qty) || 1),
      rate: Math.max(0, Number(it.rate) || 0),
      hsn: (it.hsn || '').trim().slice(0, 32),
      sku: (it.sku || '').trim().slice(0, 40),
      size: (it.size || '').trim().slice(0, 40),
      unit: (it.unit || '').trim().slice(0, 20),
      discPct: Math.max(0, Number(it.discPct) || 0),
      taxPct: Math.max(0, Number(it.taxPct) || 0),
    }));
    const m = calcBillMath({
      items: cleanItems,
      discMode: updated.discMode,
      discVal: updated.discVal,
      travelCharge: updated.travelCharge,
      packingCharge: updated.packingCharge,
      gstPct: updated.gstPct,
      advance: updated.advance,
    });
    const nowIso = new Date().toISOString();
    const record: UnifiedBillRecord = {
      ...updated,
      items: cleanItems,
      updatedAt: nowIso,
    };
    const nextBills = bills.some((b) => b.id === record.id)
      ? bills.map((b) => (b.id === record.id ? record : b))
      : [record, ...bills];
    setLocalBills(nextBills);
    setPreviewBill(record);
    try {
      if (useCloud && firestore && effectiveUid) {
        const autoStatus = m.balance <= 0 ? 'PAID' : m.advance > 0 ? 'PARTIAL' : 'UNPAID';
        await setDoc(
          doc(firestore, 'users', effectiveUid, 'invoices', record.id),
          {
            ...record,
            name: record.clientName.slice(0, 200),
            title: `Bill #${record.billNo}`.slice(0, 200),
            status:
              record.statusOverride && record.statusOverride !== 'AUTO'
                ? record.statusOverride
                : autoStatus,
            notes: record.address.slice(0, 500),
            subtotal: m.subtotal,
            discountAmount: m.disc,
            travellingCharge: m.travelCharge,
            extraPackingCharge: m.packingCharge,
            gstAmount: m.gstAmt,
            grandTotal: m.grandTotal,
            totalAmount: m.grandTotal,
            paidAmount: m.advance,
            advancePaid: m.advance,
            balanceDue: m.balance,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
    } catch (err) {
      console.error('Save Pro Bill error:', err);
      toast({ variant: 'destructive', title: 'Saved locally — cloud sync failed' });
    }
  };

  const handleOpenProDesigner = () => {
    if (bills.length > 0) {
      setPreviewBill(bills[0]);
      return;
    }
    const nowIso = new Date().toISOString();
    const prefix = (businessDetails?.billSettings?.prefix || 'BILL-').replace(/^#/, '');
    setPreviewBill({
      id: `preview_${Date.now()}`,
      billNo: `${prefix}1024`,
      date: nowIso.split('T')[0],
      hub: hubOptions[0] || DEFAULT_HUBS[0],
      clientName: 'SAMPLE CLIENT',
      phone: '',
      address: businessDetails?.city || '',
      items: [{ id: 'p_1', desc: 'CUSTOM SERVICE', extraDesc: '', qty: 1, rate: 1500 }],
      discMode: 'flat',
      discVal: 0,
      travelCharge: 0,
      packingCharge: 0,
      gstPct: 0,
      advance: 1500,
      artistName: activeOperator?.name || businessDetails?.ownerName || '',
      termsNote: businessDetails?.billSettings?.terms || '',
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  };

  const vendorBrand = resolveVendorPresentation({
    businessName: businessDetails?.name,
    ownerName: businessDetails?.ownerName,
    logo: businessDetails?.logo,
    displayName: currentUser?.displayName,
    photoURL: currentUser?.photoURL,
    isGuest: isGuestMode || Boolean(currentUser?.isGuest),
    forceVendorMode: true,
  });
  const effectiveLogo = resolveBrandLogo(businessDetails?.logo);
  const liveShopPoster = resolvePosterList(businessDetails)[0] || businessDetails?.thumbnailPoster || '';

  return (
    <div className="min-h-full w-full bg-[#fdfbf2] text-[#111111] font-sans pb-16">
      {/* TOP INTEGRATED NEO-BRUTALIST WORKSPACE SWITCHER BAR */}
      <div className="sticky top-0 z-20 bg-white/95 backdrop-blur-sm border-b-[3px] border-[#111111]">
        <div className="w-full px-4 sm:px-6 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4">
          {/* Brand Lockup */}
          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
            <div
              className={cn(
                'w-16 h-14 sm:w-20 sm:h-16 rounded-2xl bg-white border-[3px] border-[#111111] shadow-[4px_4px_0px_#111111] overflow-hidden shrink-0 flex items-center justify-center',
                vendorBrand.imageSrc ? 'p-1' : 'p-0'
              )}
            >
              <VendorLogoMark brand={vendorBrand} initialsClassName="text-xl sm:text-2xl" />
            </div>
            <div className="min-w-0">
              <div className="font-black text-lg sm:text-2xl tracking-tight leading-none uppercase truncate">
                BILLBOOK <span className="text-[#ff2e6d]">PRO</span> &amp;{' '}
                <span className="text-[#2f55ff]">FINANCE</span>
              </div>
              <div className="text-xs font-extrabold text-[#00a859] uppercase tracking-wider mt-1 truncate">
                {vendorBrand.name} · LIVE SYNC
              </div>
            </div>
          </div>

          {/* 3-Tab Neo Switcher + GST Quick Action */}
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 flex-1 sm:flex-initial justify-end">
            <button
              type="button"
              onClick={() => setActiveView('billbook')}
              className={cn(
                'inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl border-[3px] font-black text-xs sm:text-sm uppercase tracking-wide transition-all whitespace-nowrap',
                activeView === 'billbook'
                  ? 'bg-[#ff2e6d] text-white border-[#111111] shadow-[4px_4px_0px_#111111]'
                  : 'bg-white text-[#111111] border-[#111111] hover:bg-[#fff6cf]'
              )}
            >
              <Receipt className="w-4 h-4 sm:w-5 sm:h-5" />
              <span>Bill Book</span>
            </button>

            <button
              type="button"
              onClick={openNewBill}
              className={cn(
                'inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl border-[3px] font-black text-xs sm:text-sm uppercase tracking-wide transition-all whitespace-nowrap',
                activeView === 'create'
                  ? 'bg-[#ff2e6d] text-white border-[#111111] shadow-[4px_4px_0px_#111111]'
                  : 'bg-white text-[#111111] border-[#111111] hover:bg-[#fff6cf]'
              )}
            >
              <Plus className="w-4 h-4 sm:w-5 sm:h-5 stroke-[3]" />
              <span>Create Bill</span>
            </button>

            <button
              type="button"
              onClick={handleOpenProDesigner}
              className="inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl border-[3px] border-[#111111] bg-[#ffda2b] hover:brightness-105 text-[#111111] font-black text-xs sm:text-sm uppercase tracking-wide shadow-[4px_4px_0px_#111111] transition-all whitespace-nowrap"
            >
              <Zap className="w-4 h-4 sm:w-5 sm:h-5" />
              <span>Pro Designer</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveView('finance')}
              className={cn(
                'inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl border-[3px] font-black text-xs sm:text-sm uppercase tracking-wide transition-all whitespace-nowrap',
                activeView === 'finance'
                  ? 'bg-[#00c46c] text-white border-[#111111] shadow-[4px_4px_0px_#111111]'
                  : 'bg-white text-[#111111] border-[#111111] hover:bg-[#fff6cf]'
              )}
            >
              <Briefcase className="w-4 h-4 sm:w-5 sm:h-5" />
              <span>Finance Book</span>
            </button>

            <button
              type="button"
              onClick={() => setGstModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl border-[3px] border-[#111111] bg-[#ffda2b] hover:brightness-105 text-[#111111] font-black text-xs sm:text-sm uppercase tracking-wide shadow-[4px_4px_0px_#111111] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all whitespace-nowrap"
            >
              <BarChart3 className="w-4 h-4 sm:w-5 sm:h-5" />
              <span>GST Breakdown</span>
            </button>
          </div>
        </div>
      </div>

      {/* MAIN VIEWPORT */}
      <div className="w-full px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
        {/* ==================== VIEW 1: BILL BOOK PRO ==================== */}
        {activeView === 'billbook' && (
          <section className="space-y-7">
            {/* Title & Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-3xl sm:text-4xl font-black italic tracking-tight leading-none uppercase">
                  BILL BOOK <span className="text-[#ff2e6d]">PRO</span>
                </h1>
                <p className="text-[11px] font-black text-slate-500 uppercase tracking-wider mt-1.5">
                  All Bills Auto-Sync to Finance Book &amp; GST Payable
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {!useCloud && bills.length === 0 && (
                  <button
                    type="button"
                    onClick={handleLoadSampleGuestData}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border-[3px] border-[#111111] bg-white text-[#111111] font-black text-xs uppercase shadow-[4px_4px_0px_#111111] hover:-translate-x-0.5 hover:-translate-y-0.5 transition-all"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Load Sample</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveView('finance')}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border-[3px] border-[#111111] bg-[#99aaff] text-[#111111] font-black text-xs uppercase tracking-wide shadow-[4px_4px_0px_#111111] hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all whitespace-nowrap"
                >
                  <Briefcase className="w-3.5 h-3.5" />
                  <span>Open Finance Book</span>
                </button>
                <button
                  type="button"
                  onClick={openNewBill}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full border-[3px] border-[#111111] bg-[#00c46c] text-white font-black text-xs uppercase tracking-wide shadow-[4px_4px_0px_#111111] hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all whitespace-nowrap"
                >
                  <Plus className="w-4 h-4 stroke-[3]" />
                  <span>Create New Bill</span>
                </button>
              </div>
            </div>

            {/* 4 Vibrant Neo-Brutalist KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
              <div className="rounded-[18px] border-[3px] border-[#111111] bg-[#00c46c] text-white p-5 shadow-[5px_5px_0px_#111111] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[7px_7px_0px_#111111] transition-all">
                <div className="text-[11px] font-black uppercase tracking-wider opacity-95 mb-1.5">
                  Total Bills
                </div>
                <div className="text-4xl font-black tabular-nums">{totals.billCount}</div>
              </div>

              <div className="rounded-[18px] border-[3px] border-[#111111] bg-[#ff85b3] text-[#111111] p-5 shadow-[5px_5px_0px_#111111] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[7px_7px_0px_#111111] transition-all">
                <div className="text-[11px] font-black uppercase tracking-wider opacity-90 mb-1.5">
                  Turnover (Collected)
                </div>
                <div className="text-4xl font-black tabular-nums">{formatINR(totals.turnover)}</div>
              </div>

              <div className="rounded-[18px] border-[3px] border-[#111111] bg-[#5cb8ff] text-[#111111] p-5 shadow-[5px_5px_0px_#111111] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[7px_7px_0px_#111111] transition-all">
                <div className="text-[11px] font-black uppercase tracking-wider opacity-90 mb-1.5">
                  Total Revenue
                </div>
                <div className="text-4xl font-black tabular-nums">{formatINR(totals.revenue)}</div>
              </div>

              <button
                type="button"
                onClick={() => setGstModalOpen(true)}
                className="text-left rounded-[18px] border-[3px] border-[#111111] bg-[#ffda2b] text-[#111111] p-5 shadow-[5px_5px_0px_#111111] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[7px_7px_0px_#111111] transition-all"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-black uppercase tracking-wider">
                    GST Collected
                  </span>
                  <span className="bg-[#111111] text-[#ffda2b] text-[9px] font-black px-2 py-0.5 rounded-full">
                    VIEW
                  </span>
                </div>
                <div className="text-4xl font-black tabular-nums">{formatINR(totals.gstTotal)}</div>
              </button>
            </div>

            {/* Store Hub Network */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-black uppercase tracking-widest text-slate-600 flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-[#111111]" />
                  <span>STORE HUB NETWORK</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setHubFilter('ALL')}
                  className="text-[11px] font-black text-[#ff2e6d] hover:underline uppercase"
                >
                  Show All
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <button
                  type="button"
                  onClick={() => setHubFilter('ALL')}
                  className={cn(
                    'rounded-[18px] border-[3px] border-[#111111] p-4 text-left shadow-[5px_5px_0px_#111111] hover:-translate-x-0.5 hover:-translate-y-0.5 transition-all',
                    hubFilter === 'ALL'
                      ? 'bg-[#2f55ff] text-white'
                      : 'bg-white text-[#111111]'
                  )}
                >
                  <div
                    className={cn(
                      'text-[10px] font-black uppercase tabular-nums',
                      hubFilter === 'ALL' ? 'text-white/85' : 'text-slate-500'
                    )}
                  >
                    {totals.billCount} Bills
                  </div>
                  <div className="font-black text-sm uppercase mt-0.5">ALL HUBS</div>
                  <div className="font-black text-2xl tabular-nums mt-1">
                    {formatINR(totals.revenue)}
                  </div>
                </button>

                {hubOptions.slice(0, 7).map((hubName) => {
                  const info = totals.hubTotals[hubName] || { val: 0, count: 0 };
                  const isActive = hubFilter === hubName;
                  return (
                    <button
                      key={hubName}
                      type="button"
                      onClick={() => setHubFilter(hubName)}
                      className={cn(
                        'rounded-[18px] border-[3px] border-[#111111] p-4 text-left shadow-[5px_5px_0px_#111111] hover:-translate-x-0.5 hover:-translate-y-0.5 transition-all',
                        isActive ? 'bg-[#2f55ff] text-white' : 'bg-white text-[#111111]'
                      )}
                    >
                      <div
                        className={cn(
                          'text-[10px] font-black uppercase tabular-nums',
                          isActive ? 'text-white/85' : 'text-slate-500'
                        )}
                      >
                        {info.count} Bills
                      </div>
                      <div className="font-black text-sm uppercase mt-0.5 truncate">
                        {hubName}
                      </div>
                      <div className="font-black text-2xl tabular-nums mt-1">
                        {formatINR(info.val)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Invoice Archive */}
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                  <Receipt className="w-4 h-4" />
                  <span>INVOICE ARCHIVE</span>
                  <span className="border-2 border-[#111111] rounded-full shadow-[2px_2px_0px_#111111] bg-[#ffda2b] px-2.5 py-0.5 text-[11px] font-black tabular-nums">
                    {filteredBills.length}
                  </span>
                </h2>
                <div className="relative sm:w-80">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={bbSearch}
                    onChange={(e) => setBbSearch(e.target.value)}
                    placeholder="Search client, phone, bill ID..."
                    className="w-full bg-white border-[2.5px] border-[#111111] rounded-full pl-9 pr-4 py-2 text-xs font-extrabold shadow-[3px_3px_0px_#111111] focus:outline-none focus:bg-[#fffef6]"
                  />
                </div>
              </div>

              {isInvoicesLoading && bills.length === 0 ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((k) => (
                    <div
                      key={k}
                      className="h-16 rounded-[14px] bg-white border-[2.5px] border-[#111111] animate-pulse"
                    />
                  ))}
                </div>
              ) : filteredBills.length === 0 ? (
                <div className="rounded-[18px] border-[3px] border-[#111111] bg-white shadow-[5px_5px_0px_#111111] p-8 text-center space-y-3">
                  <p className="text-sm font-black uppercase text-slate-600">
                    No bills found yet.
                  </p>
                  <button
                    type="button"
                    onClick={openNewBill}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full border-[3px] border-[#111111] bg-[#00c46c] text-white font-black text-xs uppercase shadow-[4px_4px_0px_#111111]"
                  >
                    <Plus className="w-4 h-4 stroke-[3]" />
                    <span>Create Your First Bill</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredBills.map((b) => {
                    const m = calcBillMath(b);
                    return (
                      <div
                        key={b.id}
                        className="rounded-[14px] border-[2.5px] border-[#111111] bg-white shadow-[4px_4px_0px_#111111] px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                      >
                        <div className="flex flex-wrap items-center gap-3 min-w-0">
                          <span className="border-2 border-[#111111] rounded-full shadow-[2px_2px_0px_#111111] bg-[#fff6cf] px-3 py-1 text-[11px] font-black tabular-nums shrink-0">
                            #{b.billNo}
                          </span>
                          <div className="min-w-0">
                            <div className="font-black text-sm uppercase truncate">
                              {b.clientName}
                            </div>
                            <div className="text-[11px] font-extrabold text-slate-500 tabular-nums">
                              {b.phone || 'No Phone'} · {b.date} · {b.hub}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 justify-between lg:justify-end">
                          {b.gstPct > 0 && (
                            <span className="border-2 border-[#111111] rounded-full shadow-[2px_2px_0px_#111111] bg-[#ffda2b] px-2.5 py-0.5 text-[10px] font-black tabular-nums">
                              GST {b.gstPct}%: {formatINR(m.gstAmt)}
                            </span>
                          )}
                          <span className="font-black text-lg text-[#00a859] tabular-nums">
                            {formatINR(m.grandTotal)}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPreviewBill(b)}
                              title="View / Print"
                              className="w-8 h-8 rounded-full border-2 border-[#111111] bg-white hover:bg-[#ffda2b] flex items-center justify-center transition-colors"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditBill(b)}
                              title="Edit Bill"
                              className="w-8 h-8 rounded-full border-2 border-[#111111] bg-white hover:bg-[#5cb8ff] flex items-center justify-center transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteBill(b.id, b.billNo)}
                              title="Delete Bill"
                              className="w-8 h-8 rounded-full border-2 border-[#111111] bg-white hover:bg-[#ff5c5c] hover:text-white flex items-center justify-center transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        {/* ==================== VIEW 2: CREATE / EDIT BILL ==================== */}
        {activeView === 'create' && (
          <section className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <button
                  type="button"
                  onClick={() => setActiveView('billbook')}
                  className="inline-flex items-center gap-1 text-xs font-black uppercase text-[#2f55ff] hover:underline mb-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>BACK TO BILL BOOK</span>
                </button>
                <h1 className="text-3xl sm:text-4xl font-black italic tracking-tight leading-none uppercase">
                  {editingDocId ? `EDIT #${billNo}` : 'CREATE NEW BILL'}
                </h1>
              </div>
              <button
                type="button"
                onClick={() => setActiveView('finance')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border-[3px] border-[#111111] bg-[#99aaff] text-[#111111] font-black text-xs uppercase shadow-[4px_4px_0px_#111111] self-start sm:self-auto"
              >
                <Briefcase className="w-3.5 h-3.5" />
                <span>View Finance Book</span>
              </button>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* Left 8-Column Form */}
              <div className="xl:col-span-8 space-y-5">
                {/* Bill Meta */}
                <div className="rounded-[18px] border-[3px] border-[#111111] bg-white shadow-[5px_5px_0px_#111111] overflow-hidden">
                  <div className="bg-[#ffda2b] px-5 py-2.5 border-b-[3px] border-[#111111] font-black text-xs uppercase tracking-widest flex items-center gap-2">
                    <Zap className="w-4 h-4" />
                    <span>BILL META</span>
                  </div>
                  <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                    <div>
                      <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                        Serial ID
                      </label>
                      <input
                        type="text"
                        value={billNo}
                        onChange={(e) => setBillNo(e.target.value)}
                        className="w-full bg-amber-50 border-[2.5px] border-[#111111] rounded-xl px-3 py-2 font-extrabold text-sm tabular-nums focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                        Bill Date
                      </label>
                      <input
                        type="date"
                        value={billDate}
                        onChange={(e) => setBillDate(e.target.value)}
                        className="w-full bg-white border-[2.5px] border-[#111111] rounded-xl px-3 py-2 font-extrabold text-sm tabular-nums focus:outline-none focus:bg-[#fffef6]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                        Store Hub / Branch
                      </label>
                      <select
                        value={billHub}
                        onChange={(e) => setBillHub(e.target.value)}
                        className="w-full bg-white border-[2.5px] border-[#111111] rounded-xl px-3 py-2 font-extrabold text-sm focus:outline-none focus:bg-[#fffef6]"
                      >
                        {hubOptions.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                        Artist / Operator
                      </label>
                      <input
                        type="text"
                        value={artistName}
                        onChange={(e) => setArtistName(e.target.value)}
                        placeholder="e.g. Gautam"
                        className="w-full bg-white border-[2.5px] border-[#111111] rounded-xl px-3 py-2 font-extrabold text-sm focus:outline-none focus:bg-[#fffef6]"
                      />
                    </div>
                  </div>
                </div>

                {/* Client Identity Hub */}
                <div className="rounded-[18px] border-[3px] border-[#111111] bg-white shadow-[5px_5px_0px_#111111] overflow-hidden">
                  <div className="bg-[#2f55ff] text-white px-5 py-2.5 border-b-[3px] border-[#111111] font-black text-xs uppercase tracking-widest flex items-center gap-2">
                    <User className="w-4 h-4" />
                    <span>CLIENT IDENTITY HUB</span>
                  </div>
                  <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                        Client Name *
                      </label>
                      <input
                        type="text"
                        value={clientName}
                        onChange={(e) => setClientName(e.target.value)}
                        placeholder="e.g. Rajesh Kumar"
                        className="w-full bg-white border-[2.5px] border-[#111111] rounded-xl px-3 py-2 font-extrabold text-sm focus:outline-none focus:bg-[#fffef6]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                        Phone Number *
                      </label>
                      <input
                        type="tel"
                        value={clientPhone}
                        onChange={(e) => setClientPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="w-full bg-white border-[2.5px] border-[#111111] rounded-xl px-3 py-2 font-extrabold text-sm tabular-nums focus:outline-none focus:bg-[#fffef6]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                        Address
                      </label>
                      <input
                        type="text"
                        value={clientAddr}
                        onChange={(e) => setClientAddr(e.target.value)}
                        placeholder="Street / Area / City"
                        className="w-full bg-white border-[2.5px] border-[#111111] rounded-xl px-3 py-2 font-extrabold text-sm focus:outline-none focus:bg-[#fffef6]"
                      />
                    </div>
                  </div>
                </div>

                {/* Production Table */}
                <div className="rounded-[18px] border-[3px] border-[#111111] bg-white shadow-[5px_5px_0px_#111111] overflow-hidden">
                  <div className="bg-[#ff5ca8] text-[#111111] px-5 py-3 border-b-[3px] border-[#111111] flex flex-wrap items-center justify-between gap-2">
                    <span className="font-black text-xs uppercase tracking-widest flex items-center gap-2">
                      <ShoppingCart className="w-4 h-4" />
                      <span>PRODUCTION TABLE</span>
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleToggleItemDescriptionBox}
                        className={cn(
                          'px-3 py-1 rounded-full border-2 border-[#111111] font-black text-[10px] uppercase shadow-[2px_2px_0px_#111111] transition-all',
                          showItemDescriptionBox
                            ? 'bg-[#00c46c] text-white'
                            : 'bg-white text-[#111111]'
                        )}
                      >
                        EXTRA DESC BOX: {showItemDescriptionBox ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={handleAddRow}
                        className="px-3.5 py-1 rounded-full border-2 border-[#111111] bg-[#ffda2b] text-[#111111] font-black text-[11px] uppercase shadow-[2px_2px_0px_#111111] hover:brightness-105"
                      >
                        + ADD ROW
                      </button>
                    </div>
                  </div>
                  <div className="p-4 overflow-x-auto">
                    <table className="w-full min-w-[520px]">
                      <thead>
                        <tr className="text-[10px] font-black uppercase text-slate-500 border-b-2 border-slate-200">
                          <th className="text-left pb-2 pr-2">Item / Service</th>
                          <th className="text-left pb-2 px-1 w-24">Qty</th>
                          <th className="text-left pb-2 px-1 w-28">Rate (₹)</th>
                          <th className="text-right pb-2 px-2 w-28">Amount</th>
                          <th className="w-9" />
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((row) => {
                          const rowAmt = (Number(row.qty) || 0) * (Number(row.rate) || 0);
                          return (
                            <React.Fragment key={row.id}>
                              <tr className={cn(!showItemDescriptionBox && 'border-b border-slate-100')}>
                                <td className="py-2 pr-2">
                                  <input
                                    type="text"
                                    value={row.desc}
                                    onChange={(e) => handleUpdateRow(row.id, 'desc', e.target.value)}
                                    placeholder="Item or service..."
                                    className="w-full bg-white border-[2.5px] border-[#111111] rounded-xl px-3 py-1.5 text-xs font-extrabold focus:outline-none focus:bg-[#fffef6]"
                                  />
                                </td>
                                <td className="py-2 px-1">
                                  <input
                                    type="number"
                                    min={1}
                                    value={row.qty}
                                    onChange={(e) =>
                                      handleUpdateRow(row.id, 'qty', Math.max(1, Number(e.target.value) || 1))
                                    }
                                    className="w-full bg-white border-[2.5px] border-[#111111] rounded-xl px-2.5 py-1.5 text-xs font-extrabold tabular-nums focus:outline-none"
                                  />
                                </td>
                                <td className="py-2 px-1">
                                  <input
                                    type="number"
                                    min={0}
                                    value={row.rate}
                                    onChange={(e) =>
                                      handleUpdateRow(row.id, 'rate', Math.max(0, Number(e.target.value) || 0))
                                    }
                                    className="w-full bg-white border-[2.5px] border-[#111111] rounded-xl px-2.5 py-1.5 text-xs font-extrabold tabular-nums focus:outline-none"
                                  />
                                </td>
                                <td className="py-2 px-2 text-right font-black text-xs tabular-nums">
                                  {formatINR(rowAmt)}
                                </td>
                                <td className="py-2 text-center">
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveRow(row.id)}
                                    disabled={items.length <= 1}
                                    aria-label="Remove item row"
                                    className="w-7 h-7 rounded-full border-2 border-[#111111] bg-pink-50 text-[#ff2e6d] font-black disabled:opacity-40 inline-flex items-center justify-center"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                              {showItemDescriptionBox && (
                                <tr className="border-b border-slate-200">
                                  <td colSpan={5} className="pb-3 pt-0.5 pr-2">
                                    <textarea
                                      rows={2}
                                      value={row.extraDesc || ''}
                                      onChange={(e) => handleUpdateRow(row.id, 'extraDesc', e.target.value)}
                                      placeholder="Extra description / details (size, design note, material, warranty, session info...)"
                                      className="w-full bg-[#fffef6] border-2 border-dashed border-[#ff5ca8] rounded-xl px-3 py-2 text-xs font-bold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#111111]"
                                    />
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Extra Charges: Travelling, Extra Packing & GST */}
                <div className="rounded-[18px] border-[3px] border-[#111111] bg-white shadow-[5px_5px_0px_#111111] overflow-hidden">
                  <div className="bg-[#5cb8ff] text-[#111111] px-5 py-2.5 border-b-[3px] border-[#111111] font-black text-xs uppercase tracking-widest flex items-center gap-2">
                    <Truck className="w-4 h-4" />
                    <span>EXTRA CHARGES (TRAVELLING / PACKING / GST)</span>
                  </div>
                  <div className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div>
                      <label className="flex items-center gap-1 text-[10px] font-black uppercase text-slate-600 mb-1">
                        <Truck className="w-3.5 h-3.5 text-[#2f55ff]" />
                        Travelling Charge (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={travelCharge}
                        onChange={(e) => setTravelCharge(Math.max(0, Number(e.target.value) || 0))}
                        placeholder="0"
                        className="w-full bg-white border-[2.5px] border-[#111111] rounded-xl px-3 py-2 font-extrabold text-sm tabular-nums focus:outline-none focus:bg-[#fffef6]"
                      />
                    </div>
                    <div>
                      <label className="flex items-center gap-1 text-[10px] font-black uppercase text-slate-600 mb-1">
                        <Box className="w-3.5 h-3.5 text-[#ff2e6d]" />
                        Extra Packing (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={packingCharge}
                        onChange={(e) => setPackingCharge(Math.max(0, Number(e.target.value) || 0))}
                        placeholder="0"
                        className="w-full bg-white border-[2.5px] border-[#111111] rounded-xl px-3 py-2 font-extrabold text-sm tabular-nums focus:outline-none focus:bg-[#fffef6]"
                      />
                    </div>
                    <div>
                      <label className="flex items-center gap-1 text-[10px] font-black uppercase text-slate-600 mb-1">
                        <Calculator className="w-3.5 h-3.5 text-[#d97706]" />
                        GST Rate (%)
                      </label>
                      <select
                        value={gstPct}
                        onChange={(e) => setGstPct(Number(e.target.value) || 0)}
                        className="w-full bg-white border-[2.5px] border-[#111111] rounded-xl px-3 py-2 font-extrabold text-sm focus:outline-none"
                      >
                        <option value={0}>0% (No GST)</option>
                        <option value={5}>5% GST</option>
                        <option value={12}>12% GST</option>
                        <option value={18}>18% GST</option>
                        <option value={28}>28% GST</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Advance Payment & Per-Bill Terms */}
                <div className="rounded-[18px] border-[3px] border-[#111111] bg-white shadow-[5px_5px_0px_#111111] overflow-hidden">
                  <div className="bg-[#00c46c] text-white px-5 py-2.5 border-b-[3px] border-[#111111] font-black text-xs uppercase tracking-widest flex items-center gap-2">
                    <CreditCard className="w-4 h-4" />
                    <span>ADVANCE PAYMENT</span>
                  </div>
                  <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                    <div>
                      <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                        Advance / Paid Amount (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={advance}
                        onChange={(e) => setAdvance(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full bg-white border-[2.5px] border-[#111111] rounded-xl px-3 py-2 font-extrabold text-sm tabular-nums focus:outline-none focus:bg-[#fffef6]"
                      />
                    </div>
                    <div className="bg-emerald-50 border-2 border-dashed border-[#00c46c] rounded-xl p-3 text-xs font-black text-[#008f4e]">
                      Leave 0 for Unpaid, or enter full amount ({formatINR(formMath.grandTotal)}) for Paid status.
                    </div>
                  </div>
                </div>

                {/* Per-bill Terms & Conditions override (pre-filled from Vendor Profile) */}
                {businessDetails?.billSettings?.showTerms !== false && (
                  <div className="rounded-[18px] border-[3px] border-[#111111] bg-[#fef9c3] shadow-[5px_5px_0px_#111111] overflow-hidden">
                    <div className="bg-[#ffda2b] text-[#111111] px-5 py-2.5 border-b-[3px] border-[#111111] font-black text-xs uppercase tracking-widest flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <FileText className="w-4 h-4" />
                        <span>TERMS &amp; CONDITIONS (BILL NOTE)</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setHomeScreen('Settings')}
                        className="text-[10px] underline font-black uppercase"
                      >
                        Edit Default in Profile
                      </button>
                    </div>
                    <div className="p-4">
                      <textarea
                        rows={4}
                        value={termsNote}
                        onChange={(e) => setTermsNote(e.target.value)}
                        placeholder="Default Terms & Conditions from Vendor Profile appear here..."
                        className="w-full bg-white border-[2.5px] border-[#111111] rounded-xl px-3 py-2 text-xs font-bold focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Right 4-Column Sticky Total Calculation */}
              <div className="xl:col-span-4 xl:sticky xl:top-20">
                <div className="rounded-[18px] border-[3px] border-[#111111] bg-[#d1fae5] shadow-[5px_5px_0px_#111111] overflow-hidden">
                  <div className="bg-[#ffda2b] px-5 py-3.5 border-b-[3px] border-[#111111] font-black text-sm uppercase tracking-widest flex items-center gap-2">
                    <Calculator className="w-4 h-4" />
                    <span>TOTAL CALCULATION</span>
                  </div>
                  <div className="p-5 space-y-4">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[10px] font-black uppercase text-slate-600">
                          Discount
                        </label>
                        <div className="flex border-2 border-[#111111] rounded-full overflow-hidden">
                          <button
                            type="button"
                            onClick={() => setDiscMode('flat')}
                            className={cn(
                              'px-2.5 py-0.5 text-[10px] font-black',
                              discMode === 'flat' ? 'bg-[#111111] text-[#ffda2b]' : 'bg-white text-[#111111]'
                            )}
                          >
                            ₹
                          </button>
                          <button
                            type="button"
                            onClick={() => setDiscMode('pct')}
                            className={cn(
                              'px-2.5 py-0.5 text-[10px] font-black',
                              discMode === 'pct' ? 'bg-[#111111] text-[#ffda2b]' : 'bg-white text-[#111111]'
                            )}
                          >
                            %
                          </button>
                        </div>
                      </div>
                      <input
                        type="number"
                        min={0}
                        value={discVal}
                        onChange={(e) => setDiscVal(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full bg-white border-[2.5px] border-[#111111] rounded-xl px-3 py-2 font-extrabold text-sm tabular-nums focus:outline-none"
                      />
                    </div>

                    <div className="border-t-2 border-dashed border-black/20 pt-3 space-y-2 text-xs font-extrabold tabular-nums">
                      <div className="flex justify-between">
                        <span>SUBTOTAL</span>
                        <span>{formatINRDec(formMath.subtotal)}</span>
                      </div>
                      <div className="flex justify-between text-[#e11d48]">
                        <span>DISCOUNT (-)</span>
                        <span>- {formatINRDec(formMath.disc)}</span>
                      </div>
                      {formMath.travelCharge > 0 && (
                        <div className="flex justify-between text-[#1d4ed8]">
                          <span>TRAVELLING (+)</span>
                          <span>+ {formatINRDec(formMath.travelCharge)}</span>
                        </div>
                      )}
                      {formMath.packingCharge > 0 && (
                        <div className="flex justify-between text-[#be185d]">
                          <span>EXTRA PACKING (+)</span>
                          <span>+ {formatINRDec(formMath.packingCharge)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-[#8a6d00]">
                        <span>GST ({gstPct}%) (+)</span>
                        <span>+ {formatINRDec(formMath.gstAmt)}</span>
                      </div>
                    </div>

                    <div className="border-t-[3px] border-[#111111] pt-3 flex justify-between items-baseline">
                      <span className="font-black text-sm uppercase">GRAND TOTAL</span>
                      <span className="font-black text-3xl text-[#059669] tabular-nums">
                        {formatINRDec(formMath.grandTotal)}
                      </span>
                    </div>

                    <div className="flex justify-between text-xs font-black text-slate-700 tabular-nums">
                      <span>ADVANCE PAID</span>
                      <span>{formatINRDec(formMath.advance)}</span>
                    </div>

                    <div className="bg-[#111111] text-white border-2 border-[#111111] rounded-xl px-4 py-3 flex justify-between text-xs font-black tabular-nums">
                      <span>BALANCE DUE</span>
                      <span>{formMath.balance <= 0 ? '₹0.00' : formatINRDec(formMath.balance)}</span>
                    </div>

                    <button
                      type="button"
                      disabled={isSavingBill}
                      onClick={handleSaveBill}
                      className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-full border-[3px] border-[#111111] bg-[#7c4dff] text-white font-black text-xs uppercase tracking-wide shadow-[4px_4px_0px_#111111] hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none disabled:opacity-60 transition-all"
                    >
                      <Save className="w-4 h-4" />
                      <span>{isSavingBill ? 'SAVING...' : 'SAVE & SYNC TO FINANCE'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ==================== VIEW 3: FINANCE BOOK ==================== */}
        {activeView === 'finance' && (
          <section className="space-y-6">
            {/* Top Periwinkle Banner */}
            <div className="rounded-[18px] border-[3px] border-[#111111] bg-[#99aaff] shadow-[5px_5px_0px_#111111] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-white border-[3px] border-[#111111] rounded-2xl flex items-center justify-center shadow-[3px_3px_0px_#111111] shrink-0">
                  <Briefcase className="w-6 h-6 text-[#111111]" />
                </div>
                <div>
                  <h1 className="text-2xl sm:text-3xl font-black italic uppercase tracking-tight leading-none">
                    FINANCE &amp; STOCK MANAGER
                  </h1>
                  <p className="text-[11px] font-black uppercase tracking-wider mt-1 opacity-85">
                    TRACK CASH FLOW, EXPENSES &amp; GST PAYABLE
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={openNewBill}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border-[3px] border-[#111111] bg-[#ffda2b] text-[#111111] font-black text-xs uppercase shadow-[4px_4px_0px_#111111] hover:-translate-x-0.5 hover:-translate-y-0.5 shrink-0 self-start sm:self-auto"
              >
                <Plus className="w-4 h-4 stroke-[3]" />
                <span>NEW BILL</span>
              </button>
            </div>

            {/* Two Quick-Action 3D Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="rounded-[18px] border-[3px] border-[#111111] bg-[#ff85b3] shadow-[5px_5px_0px_#111111] hover:-translate-x-0.5 hover:-translate-y-0.5 transition-all p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="font-black text-base uppercase flex items-center gap-2">
                    <Camera className="w-4 h-4" />
                    <span>AI RETAIL STOCK-IN</span>
                  </div>
                  <p className="text-xs font-extrabold mt-1 opacity-90">
                    Scan product packaging or price tags to instantly import stock into your inventory.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setHomeScreen('AI Visual Counter')}
                  className="px-4 py-2.5 rounded-full border-[3px] border-[#111111] bg-white text-[#ff2e6d] font-black text-xs uppercase shadow-[4px_4px_0px_#111111] w-full sm:w-max"
                >
                  SCAN NEW STOCK
                </button>
              </div>

              <div className="rounded-[18px] border-[3px] border-[#111111] bg-white shadow-[5px_5px_0px_#111111] hover:-translate-x-0.5 hover:-translate-y-0.5 transition-all p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="font-black text-base uppercase flex items-center gap-2">
                    <Package className="w-4 h-4" />
                    <span>DIGITAL CATALOG</span>
                  </div>
                  <p className="text-xs font-extrabold text-slate-500 mt-1">
                    Manage product categories, pricing, and monitor stock levels across branches.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setHomeScreen('Catalog')}
                  className="px-4 py-2.5 rounded-full border-[3px] border-[#111111] bg-[#ffda2b] text-[#111111] font-black text-xs uppercase shadow-[4px_4px_0px_#111111] w-full sm:w-max"
                >
                  GO TO MANAGE CATALOG
                </button>
              </div>
            </div>

            {/* Section Title */}
            <div className="border-t-[3px] border-[#111111] pt-5">
              <h2 className="text-lg font-black uppercase italic flex items-center gap-2">
                <Receipt className="w-5 h-5" />
                <span>BUSINESS FINANCE, EXPENSES &amp; GST</span>
              </h2>
              <p className="text-[11px] font-bold text-slate-500 mt-0.5">
                Auto-Income and GST Payable are synced live from your saved Bills.
              </p>
            </div>

            {/* Top 4 Live KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="rounded-[18px] border-[3px] border-[#111111] bg-[#00c46c] text-white shadow-[5px_5px_0px_#111111] p-4">
                <div className="text-[10px] font-black uppercase tracking-wider opacity-95">
                  AUTO-INCOME (BILLS)
                </div>
                <div className="text-3xl font-black tabular-nums mt-1">
                  {formatINR(totals.revenue)}
                </div>
              </div>

              <div className="rounded-[18px] border-[3px] border-[#111111] bg-[#ff5c5c] text-white shadow-[5px_5px_0px_#111111] p-4">
                <div className="text-[10px] font-black uppercase tracking-wider opacity-95">
                  TOTAL EXPENSES
                </div>
                <div className="text-3xl font-black tabular-nums mt-1">
                  {formatINR(totals.totalExpenses)}
                </div>
              </div>

              <div className="rounded-[18px] border-[3px] border-[#111111] bg-[#5cb8ff] text-[#111111] shadow-[5px_5px_0px_#111111] p-4">
                <div className="text-[10px] font-black uppercase tracking-wider opacity-85">
                  NET PROFIT
                </div>
                <div className="text-3xl font-black tabular-nums mt-1">
                  {formatINR(totals.netProfit)}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setGstModalOpen(true)}
                className="text-left rounded-[18px] border-[3px] border-[#111111] bg-[#ffda2b] text-[#111111] shadow-[5px_5px_0px_#111111] p-4 hover:-translate-x-0.5 hover:-translate-y-0.5 transition-all"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-wider">
                    GST PAYABLE
                  </span>
                  <span className="bg-[#111111] text-[#ffda2b] text-[9px] font-black px-2 py-0.5 rounded-full">
                    TO PAY
                  </span>
                </div>
                <div className="text-3xl font-black tabular-nums mt-1">
                  {formatINR(totals.gstTotal)}
                </div>
                <div className="text-[10px] font-black underline mt-0.5">
                  Click for GST rate breakdown
                </div>
              </button>
            </div>

            {/* Two-Column Main Finance Layout */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* LEFT PANEL: Live Summary + Log Expense Form */}
              <div className="xl:col-span-4">
                <div className="rounded-[18px] border-[3px] border-[#111111] bg-white shadow-[5px_5px_0px_#111111] p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase text-slate-500">
                      TOTAL EXPENSES
                    </span>
                    <span className="border-2 border-[#111111] rounded-full shadow-[2px_2px_0px_#111111] bg-[#ffda2b] px-2 py-0.5 text-[9px] font-black">
                      LIVE
                    </span>
                  </div>
                  <div className="text-4xl font-black text-[#ff5c5c] tabular-nums leading-none">
                    {formatINR(totals.totalExpenses)}
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between items-center bg-emerald-50 border-2 border-[#00c46c] rounded-full px-3.5 py-1.5 text-xs font-black text-[#008f4e]">
                      <span>AUTO-INCOME:</span>
                      <span className="tabular-nums">{formatINR(totals.revenue)}</span>
                    </div>
                    <div className="flex justify-between items-center bg-sky-50 border-2 border-[#2f55ff] rounded-full px-3.5 py-1.5 text-xs font-black text-[#2f55ff]">
                      <span>NET PROFIT:</span>
                      <span className="tabular-nums">{formatINR(totals.netProfit)}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setGstModalOpen(true)}
                      className="w-full flex justify-between items-center bg-amber-50 hover:bg-[#ffda2b] border-2 border-[#111111] rounded-full px-3.5 py-1.5 text-xs font-black text-[#111111] transition-colors"
                    >
                      <span>GST PAYABLE:</span>
                      <span className="tabular-nums">{formatINR(totals.gstTotal)}</span>
                    </button>
                  </div>

                  {/* Mode Toggle */}
                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setFinMode('income')}
                      className={cn(
                        'py-2 rounded-full border-[3px] border-[#111111] font-black text-[10px] uppercase shadow-[3px_3px_0px_#111111] transition-all',
                        finMode === 'income'
                          ? 'bg-[#00c46c] text-white'
                          : 'bg-white text-slate-500'
                      )}
                    >
                      AUTO-INCOME
                    </button>
                    <button
                      type="button"
                      onClick={() => setFinMode('expense')}
                      className={cn(
                        'py-2 rounded-full border-[3px] border-[#111111] font-black text-[10px] uppercase shadow-[3px_3px_0px_#111111] inline-flex items-center justify-center gap-1 transition-all',
                        finMode === 'expense'
                          ? 'bg-[#ff5c5c] text-white'
                          : 'bg-white text-slate-500'
                      )}
                    >
                      <TrendingDown className="w-3 h-3" />
                      <span>EXPENSE</span>
                    </button>
                  </div>

                  {finMode === 'expense' ? (
                    <div className="space-y-3 pt-1">
                      <div>
                        <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                          Amount (₹) *
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={expAmount}
                          onChange={(e) => setExpAmount(e.target.value)}
                          placeholder="0.00"
                          className="w-full bg-white border-[2.5px] border-[#111111] rounded-xl px-3 py-2 text-lg font-extrabold tabular-nums focus:outline-none focus:bg-[#fffef6]"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                            Category
                          </label>
                          <select
                            value={expCategory}
                            onChange={(e) => setExpCategory(e.target.value)}
                            className="w-full bg-white border-[2.5px] border-[#111111] rounded-xl px-2.5 py-2 text-xs font-extrabold focus:outline-none"
                          >
                            {EXPENSE_CATEGORIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                            Branch
                          </label>
                          <select
                            value={expBranch}
                            onChange={(e) => setExpBranch(e.target.value)}
                            className="w-full bg-white border-[2.5px] border-[#111111] rounded-xl px-2.5 py-2 text-xs font-extrabold focus:outline-none"
                          >
                            {['Main Shop', ...hubOptions].map((b) => (
                              <option key={b} value={b}>
                                {b}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div>
                        <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                          Description
                        </label>
                        <input
                          type="text"
                          value={expDesc}
                          onChange={(e) => setExpDesc(e.target.value)}
                          placeholder="What was this expense for?"
                          className="w-full bg-white border-[2.5px] border-[#111111] rounded-xl px-3 py-2 text-xs font-extrabold focus:outline-none focus:bg-[#fffef6]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                          Date
                        </label>
                        <input
                          type="date"
                          value={expDate}
                          onChange={(e) => setExpDate(e.target.value)}
                          className="w-full bg-white border-[2.5px] border-[#111111] rounded-xl px-3 py-2 text-xs font-extrabold tabular-nums focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={isSavingExp}
                        onClick={handleLogExpense}
                        className="w-full py-3 rounded-full border-[3px] border-[#111111] bg-[#ff5c5c] text-white font-black text-xs uppercase shadow-[4px_4px_0px_#111111] hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none disabled:opacity-60 transition-all"
                      >
                        {isSavingExp ? 'LOGGING...' : '+ LOG EXPENSE'}
                      </button>
                    </div>
                  ) : (
                    <div className="bg-emerald-50 border-2 border-dashed border-[#00c46c] rounded-xl p-4 text-center space-y-2.5">
                      <div className="text-xs font-black text-[#008f4e]">
                        Auto-Income is automatically synced from your saved Bills!
                      </div>
                      <button
                        type="button"
                        onClick={openNewBill}
                        className="px-4 py-2 rounded-full border-[3px] border-[#111111] bg-[#00c46c] text-white font-black text-[11px] uppercase shadow-[3px_3px_0px_#111111]"
                      >
                        + CREATE NEW BILL
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* RIGHT PANEL: TRANSACTION LOGS */}
              <div className="xl:col-span-8">
                <div className="rounded-[18px] border-[3px] border-[#111111] bg-white shadow-[5px_5px_0px_#111111] overflow-hidden">
                  <div className="bg-[#fdfbf2] px-5 py-4 border-b-[3px] border-[#111111] flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-lg font-black italic uppercase">TRANSACTION LOGS</h3>
                    <span className="border-2 border-[#111111] rounded-full shadow-[2px_2px_0px_#111111] bg-[#00c46c] text-white px-3 py-1 text-xs font-black tabular-nums">
                      NET: {formatINR(totals.netProfit)}
                    </span>
                  </div>

                  <div className="p-4 border-b-2 border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          { id: 'ALL', label: 'ALL' },
                          { id: 'INCOME', label: 'AUTO-INCOME' },
                          { id: 'EXPENSE', label: 'EXPENSE' },
                          { id: 'GST', label: 'WITH GST' },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setTxFilter(f.id)}
                          className={cn(
                            'border-[2.5px] border-[#111111] rounded-full px-3 py-1 text-[11px] font-black uppercase shadow-[2px_2px_0px_#111111] transition-colors',
                            txFilter === f.id
                              ? 'bg-[#111111] text-[#ffda2b]'
                              : 'bg-white text-[#111111] hover:bg-[#fff6cf]'
                          )}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    <div className="relative md:w-56">
                      <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={txSearch}
                        onChange={(e) => setTxSearch(e.target.value)}
                        placeholder="Search logs..."
                        className="w-full bg-white border-[2.5px] border-[#111111] rounded-full pl-8 pr-3 py-1.5 text-xs font-extrabold focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[600px]">
                      <thead>
                        <tr className="text-[10px] font-black uppercase text-slate-400 border-b-2 border-slate-200 bg-slate-50">
                          <th className="text-left p-3">Date &amp; Type</th>
                          <th className="text-left p-3">Description</th>
                          <th className="text-right p-3">Amount (₹)</th>
                          <th className="text-center p-3 w-16">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {isExpensesLoading && filteredTransactions.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="p-6 text-center text-xs font-black text-slate-400">
                              Loading transactions...
                            </td>
                          </tr>
                        ) : filteredTransactions.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="p-8 text-center text-xs font-black text-slate-400 uppercase">
                              No transactions found. Create a bill or log an expense to get started.
                            </td>
                          </tr>
                        ) : (
                          filteredTransactions.map((tx) => (
                            <tr
                              key={tx.key}
                              className="border-b border-slate-100 hover:bg-[#fdfbf2] transition-colors"
                            >
                              <td className="p-3">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={cn(
                                      'border-2 border-[#111111] rounded-full shadow-[2px_2px_0px_#111111] px-2 py-0.5 text-[9px] font-black',
                                      tx.type === 'INCOME'
                                        ? 'bg-[#00c46c] text-white'
                                        : 'bg-[#ff5c5c] text-white'
                                    )}
                                  >
                                    {tx.type === 'INCOME' ? 'AUTO-INCOME' : 'EXPENSE'}
                                  </span>
                                  {tx.gstAmt > 0 && (
                                    <span className="border-2 border-[#111111] rounded-full shadow-[2px_2px_0px_#111111] bg-[#ffda2b] px-2 py-0.5 text-[9px] font-black">
                                      GST {tx.gstPct}%
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] font-extrabold text-slate-400 mt-1 tabular-nums">
                                  {tx.date}
                                </div>
                              </td>
                              <td className="p-3">
                                <div className="text-xs font-black">{tx.desc}</div>
                                {tx.gstAmt > 0 && (
                                  <div className="text-[10px] font-extrabold text-[#8a6d00] tabular-nums">
                                    Includes GST: {formatINR(tx.gstAmt)}
                                  </div>
                                )}
                              </td>
                              <td
                                className={cn(
                                  'p-3 text-right font-black text-sm tabular-nums whitespace-nowrap',
                                  tx.type === 'INCOME' ? 'text-[#00a859]' : 'text-[#ff3b3b]'
                                )}
                              >
                                {tx.type === 'INCOME' ? '+' : '-'} {formatINR(tx.amount)}
                              </td>
                              <td className="p-3 text-center">
                                <button
                                  type="button"
                                  onClick={() =>
                                    tx.type === 'INCOME'
                                      ? handleDeleteBill(tx.docId, tx.billRef?.billNo)
                                      : handleDeleteExpense(tx.docId)
                                  }
                                  title="Delete entry"
                                  className="w-8 h-8 rounded-full border-2 border-[#111111] bg-white hover:bg-[#ff5c5c] hover:text-white inline-flex items-center justify-center transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Periwinkle Activity History Bar */}
            <div className="rounded-[18px] border-[3px] border-[#111111] bg-[#99aaff] shadow-[5px_5px_0px_#111111] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="font-black text-sm uppercase flex items-center gap-2">
                  <RotateCcw className="w-4 h-4" />
                  <span>ACTIVITY HISTORY</span>
                </div>
                <div className="text-xs font-extrabold mt-1 opacity-90">
                  {activities[0] || 'Live actions synced.'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGstModalOpen(true)}
                className="px-4 py-2 rounded-full border-[3px] border-[#111111] bg-white text-[#111111] font-black text-xs uppercase shadow-[4px_4px_0px_#111111] shrink-0 self-start sm:self-auto"
              >
                VIEW GST REPORT →
              </button>
            </div>
          </section>
        )}
      </div>

      {/* ==================== GST BREAKDOWN MODAL ==================== */}
      {gstModalOpen && (
        <div
          className="fixed inset-0 z-[300] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-[18px] border-[3px] border-[#111111] bg-white shadow-[6px_6px_0px_#111111] overflow-hidden">
            <div className="bg-[#ffda2b] px-5 py-3.5 border-b-[3px] border-[#111111] flex items-center justify-between">
              <span className="font-black text-sm uppercase flex items-center gap-2">
                <BarChart3 className="w-4 h-4" />
                <span>GST PAYABLE BREAKDOWN</span>
              </span>
              <button
                type="button"
                onClick={() => setGstModalOpen(false)}
                className="p-1 rounded-full hover:bg-black/10"
                aria-label="Close GST breakdown"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div className="space-y-2 text-sm font-black">
                {[5, 12, 18, 28].map((rate) => (
                  <div
                    key={rate}
                    className="flex justify-between items-center bg-[#fdfbf2] border-2 border-[#111111] rounded-xl px-4 py-2.5 tabular-nums"
                  >
                    <span>GST @ {rate}%</span>
                    <span className="text-[#2f55ff]">
                      {formatINR(totals.gstBuckets[rate] || 0)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="bg-[#ffda2b] border-[3px] border-[#111111] rounded-xl px-4 py-3 flex justify-between items-center font-black text-base tabular-nums mt-3">
                <span>TOTAL GST PAYABLE:</span>
                <span>{formatINR(totals.gstTotal)}</span>
              </div>
              <p className="text-[11px] font-bold text-slate-500">
                Auto-calculated from all saved GST bills in Bill Book.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ==================== ULTRA-ADVANCED PRO INVOICE DESIGNER / VIEW / PRINT / PDF ==================== */}
      {previewBill && (
        <ProInvoiceStudio
          bill={previewBill}
          businessDetails={businessDetails}
          liveShopPoster={liveShopPoster}
          onClose={() => setPreviewBill(null)}
          onDownloadPDF={(b) => void handleDownloadInvoicePDF(b as UnifiedBillRecord)}
          onSaveBillChanges={handleSaveProBill}
          onPersistDesign={handlePersistProDesign}
          onNotify={(msg) => toast({ title: msg })}
        />
      )}
    </div>
  );
}
