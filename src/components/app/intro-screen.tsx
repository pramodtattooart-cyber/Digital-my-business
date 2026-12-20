'use client';

import React, { useMemo, useState } from 'react';
import {
  Store,
  Plus,
  ShieldAlert,
  Calendar,
  CalendarCheck,
  FileText,
  Package,
  LayoutGrid,
  ShoppingCart,
  ShoppingBag,
  Globe,
  Wallet,
  Receipt,
  Users,
  Contact,
  Briefcase,
  Gift,
  UserCog,
  KeyRound,
  Wrench,
  BookImage,
  MessageSquare,
  Share2,
  Megaphone,
  Star,
  IndianRupee,
  TrendingUp,
  Filter,
  MapPin,
  Lock,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  Bot,
  ChevronRight,
  LayoutDashboard,
  CalendarDays,
  Crown,
  BarChart3,
  Wand2,
  Landmark,
} from 'lucide-react';
import { useAppState } from '@/context/app-state-provider';
import { useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, limit } from 'firebase/firestore';
import { cn } from '@/lib/utils';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { BRAND_NAME } from '@/lib/brand-logo';

type TimeFilter = 'ALL_TIME' | 'THIS_MONTH' | 'TODAY' | 'THIS_YEAR';

function extractAmount(record: any): number {
  const candidates = [
    record?.grandTotal,
    record?.totalAmount,
    record?.total,
    record?.amount,
    record?.netTotal,
    record?.paidAmount,
  ];
  for (const val of candidates) {
    const num = Number(val);
    if (Number.isFinite(num) && num > 0) return num;
  }
  return 0;
}

function extractDate(record: any): Date | null {
  const raw = record?.createdAt || record?.date || record?.updatedAt || record?.invoiceDate;
  if (!raw) return null;
  if (typeof raw?.toDate === 'function') return raw.toDate();
  if (typeof raw?.seconds === 'number') return new Date(raw.seconds * 1000);
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatINR(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export default function IntroScreen() {
  const { setHomeScreen, businessDetails, currentUser, isGuestMode, softwareLocks } = useAppState();
  const { firestore, areServicesAvailable } = useFirebase();
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('ALL_TIME');

  const vendorUid = useMemo(
    () => (currentUser && !currentUser.isGuest ? currentUser.uid : null),
    [currentUser]
  );

  // Bounded live Firestore queries for dashboard metrics (respecting quota limits)
  const invoicesQuery = useMemoFirebase(() => {
    if (!firestore || !areServicesAvailable || !vendorUid) return null;
    return query(collection(firestore, 'users', vendorUid, 'invoices'), limit(100));
  }, [firestore, areServicesAvailable, vendorUid]);

  const itemsQuery = useMemoFirebase(() => {
    if (!firestore || !areServicesAvailable || !vendorUid) return null;
    return query(collection(firestore, 'users', vendorUid, 'items'), limit(100));
  }, [firestore, areServicesAvailable, vendorUid]);

  const bookingsQuery = useMemoFirebase(() => {
    if (!firestore || !areServicesAvailable || !vendorUid) return null;
    return query(collection(firestore, 'users', vendorUid, 'bookings'), limit(100));
  }, [firestore, areServicesAvailable, vendorUid]);

  const storesQuery = useMemoFirebase(() => {
    if (!firestore || !areServicesAvailable || !vendorUid) return null;
    return query(collection(firestore, 'users', vendorUid, 'stores'), limit(50));
  }, [firestore, areServicesAvailable, vendorUid]);

  const staffQuery = useMemoFirebase(() => {
    if (!firestore || !areServicesAvailable || !vendorUid) return null;
    return query(collection(firestore, 'users', vendorUid, 'staff'), limit(50));
  }, [firestore, areServicesAvailable, vendorUid]);

  const contactsQuery = useMemoFirebase(() => {
    if (!firestore || !areServicesAvailable || !vendorUid) return null;
    return query(collection(firestore, 'users', vendorUid, 'contacts'), limit(100));
  }, [firestore, areServicesAvailable, vendorUid]);

  const { data: invoices } = useCollection(invoicesQuery);
  const { data: items } = useCollection(itemsQuery);
  const { data: bookings } = useCollection(bookingsQuery);
  const { data: stores } = useCollection(storesQuery);
  const { data: staffList } = useCollection(staffQuery);
  const { data: contacts } = useCollection(contactsQuery);

  const storeTitle = useMemo(() => {
    const raw = (businessDetails.name || '').trim();
    if (raw && raw !== 'SUPREME HUB' && raw !== BRAND_NAME) {
      return raw.toUpperCase();
    }
    return (currentUser?.displayName || BRAND_NAME).toUpperCase();
  }, [businessDetails.name, currentUser?.displayName]);

  const googleItemsCount = useMemo(() => {
    if (Array.isArray(businessDetails.googleCataloguePhotos) && businessDetails.googleCataloguePhotos.length > 0) {
      return businessDetails.googleCataloguePhotos.length;
    }
    if (Array.isArray(businessDetails.googlePhotos) && businessDetails.googlePhotos.length > 0) {
      return businessDetails.googlePhotos.length;
    }
    return 0;
  }, [businessDetails.googleCataloguePhotos, businessDetails.googlePhotos]);

  const totalInventoryCount = useMemo(() => {
    const dbCount = items?.length || 0;
    const unlinkedGoogle = Math.max(0, googleItemsCount - (items || []).filter((i: any) => i.source === 'google_business' || i.googlePhotoId).length);
    return dbCount + unlinkedGoogle;
  }, [items, googleItemsCount]);

  // Compute live revenue & booking metrics
  const metrics = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfYear = new Date(now.getFullYear(), 0, 1);

    let totalIncome = 0;
    let todaySales = 0;
    let monthlyRevenue = 0;
    let annualRevenue = 0;

    const filteredInvoices = (invoices || []).filter((inv: any) => {
      const d = extractDate(inv);
      const amt = extractAmount(inv);
      totalIncome += amt;
      if (d) {
        if (d >= startOfToday) todaySales += amt;
        if (d >= startOfMonth) monthlyRevenue += amt;
        if (d >= startOfYear) annualRevenue += amt;
      }
      if (timeFilter === 'ALL_TIME') return true;
      if (!d) return false;
      if (timeFilter === 'TODAY') return d >= startOfToday;
      if (timeFilter === 'THIS_MONTH') return d >= startOfMonth;
      if (timeFilter === 'THIS_YEAR') return d >= startOfYear;
      return true;
    });

    const pendingRequests = (bookings || []).filter((b: any) => {
      const s = String(b?.status || '').toLowerCase();
      return !s || s === 'pending' || s === 'new' || s === 'requested' || s === 'confirmed';
    }).length;

    return {
      billsCount: invoices?.length || 0,
      bookingsCount: bookings?.length || 0,
      pendingRequests,
      totalIncome,
      todaySales,
      monthlyRevenue,
      annualRevenue,
      filteredInvoices,
      staffCount: staffList?.length || 0,
      clientsCount: contacts?.length || 0,
    };
  }, [invoices, bookings, staffList, contacts, timeFilter]);

  // Regional Hub Network cards (real Firestore stores or primary business hub)
  const hubCards = useMemo(() => {
    const invList = metrics.filteredInvoices;
    if (stores && stores.length > 0) {
      return stores.map((st: any) => {
        const stName = st.name || st.storeName || st.city || 'Branch Hub';
        const revenue = invList
          .filter((inv: any) => {
            const branch = String(inv.storeName || inv.branch || inv.storeId || '').toLowerCase();
            return branch && (branch === String(st.id).toLowerCase() || branch.includes(stName.toLowerCase()));
          })
          .reduce((sum: number, inv: any) => sum + extractAmount(inv), 0);
        return {
          id: st.id,
          name: stName,
          revenue,
        };
      });
    }

    const filteredTotal = invList.reduce((sum: number, inv: any) => sum + extractAmount(inv), 0);
    return [
      {
        id: 'primary-hub',
        name: businessDetails.name || storeTitle,
        revenue: filteredTotal,
      },
    ];
  }, [stores, metrics.filteredInvoices, businessDetails.name, storeTitle]);

  // Workforce Contribution Hub cards (real Firestore staff)
  const staffCards = useMemo(() => {
    const invList = metrics.filteredInvoices;
    if (!staffList || staffList.length === 0) return [];
    return staffList.map((member: any) => {
      const name = member.name || member.fullName || member.staffName || 'Team Member';
      const contribution = invList
        .filter((inv: any) => {
          const op = String(inv.staffName || inv.operatorName || inv.createdBy || inv.staffId || '').toLowerCase();
          return op && (op === String(member.id).toLowerCase() || op.includes(name.toLowerCase()));
        })
        .reduce((sum: number, inv: any) => sum + extractAmount(inv), 0);
      return {
        id: member.id,
        name,
        initial: name.trim()[0]?.toUpperCase() || 'S',
        contribution: contribution || Number(member.totalSales || 0),
      };
    });
  }, [staffList, metrics.filteredInvoices]);

  const isProfileIncomplete = !businessDetails.phone || !businessDetails.address || isGuestMode;

  const QUICK_LINK_BLUE_PINK_SHADES = [
    {
      cardBg:
        'bg-[#EFF6FF] hover:bg-[#DBEAFE] border-[#2563EB] shadow-[0_5px_0_#2563EB] dark:bg-[#172540]',
      iconPedestalBg:
        'bg-white border-[#2563EB] shadow-[0_4px_0_#1E3A8A] dark:bg-[#0f172a]',
      iconColor: 'text-[#2563EB] dark:text-[#93c5fd]',
      purposeBg: 'bg-white text-[#1D4ED8] border-[#2563EB]/40 dark:bg-blue-950/70 dark:text-blue-200',
    },
    {
      cardBg:
        'bg-[#ECFDF5] hover:bg-[#D1FAE5] border-[#059669] shadow-[0_5px_0_#059669] dark:bg-[#0d261e]',
      iconPedestalBg:
        'bg-white border-[#059669] shadow-[0_4px_0_#047857] dark:bg-[#0f172a]',
      iconColor: 'text-[#059669] dark:text-[#6ee7b7]',
      purposeBg: 'bg-white text-[#047857] border-[#059669]/40 dark:bg-emerald-950/70 dark:text-emerald-200',
    },
    {
      cardBg:
        'bg-[#FFF1F2] hover:bg-[#FFE4E6] border-[#E11D48] shadow-[0_5px_0_#E11D48] dark:bg-[#31172a]',
      iconPedestalBg:
        'bg-white border-[#E11D48] shadow-[0_4px_0_#BE123C] dark:bg-[#241322]',
      iconColor: 'text-[#E11D48] dark:text-[#fda4af]',
      purposeBg: 'bg-white text-[#BE123C] border-[#E11D48]/40 dark:bg-rose-950/70 dark:text-rose-200',
    },
  ];

  const allQuickLinks = [
    { label: 'OVERVIEW', purpose: 'Main Dashboard', target: 'Home', icon: LayoutDashboard },
    { label: 'JOB PORTAL', purpose: 'Jobs & Hiring', target: 'Job House', icon: Briefcase },
    { label: 'MY OUTGOING BOOKING', purpose: 'Sent Bookings', target: 'Booking', icon: CalendarCheck },
    { label: 'REFER & EARN', purpose: 'Referral Rewards', target: 'Ambassador Dashboard', icon: Gift },
    { label: 'PROFILE SETTINGS', purpose: 'Business Setup', target: 'Settings', icon: UserCog },
    { label: 'ALL BOOKINGS', purpose: 'Appointments', target: 'Appointments', icon: CalendarDays },
    { label: 'CATALOG', purpose: 'Items & Stock', target: 'Catalog', icon: Package },
    { label: 'LIVE SHOP', purpose: 'Online Store', target: 'My Catalogue', icon: Store },
    { label: 'BILL BOOK', purpose: 'Invoices & GST', target: 'Bill Book', icon: FileText },
    { label: 'CHANGE PASSWORD', purpose: 'Security PIN', target: 'Profile', icon: KeyRound },
    { label: 'UPGRADE PLAN', purpose: 'Pro Membership', target: 'PRO version', icon: Crown },
    { label: 'WALLET', purpose: 'Balance & Payout', target: 'My Wallet', icon: Wallet },
    { label: 'FINANCE', purpose: 'Profit & Expense', target: 'Finance', icon: Landmark },
    { label: 'REPORTS', purpose: 'Daily Analytics', target: 'Daily Report', icon: BarChart3 },
    { label: 'PURCHASES', purpose: 'Stock Orders', target: 'Purchase Register', icon: ShoppingCart },
    { label: 'CLIENTS', purpose: 'Customer Book', target: 'Client Book', icon: Contact },
    { label: 'MY STAFF', purpose: 'Team & Roles', target: 'Staff Management', icon: Users },
    { label: 'SERVICES', purpose: 'Service Menu', target: 'Service Book', icon: Wrench },
    { label: 'CHAT', purpose: 'Client Messages', target: 'Chat', icon: MessageSquare },
    { label: 'SOCIAL', purpose: 'Auto Social Post', target: 'Multi Social Media Post', icon: Share2 },
    { label: 'ADS & PROMOS', purpose: 'Offers & Banners', target: 'Promotion Hub', icon: Megaphone },
    { label: 'AI DESIGN', purpose: 'Creative Studio', target: 'AI Design Studio', icon: Wand2 },
    { label: 'DIGITAL ALBUM', purpose: 'Photo Portfolio', target: 'Digital Album', icon: BookImage },
    { label: 'AI AGENT', purpose: 'Smart Automation', target: 'Special Design AI Agent', icon: Bot },
    { label: 'ALL MODULES', purpose: 'Full Tool Hub', target: 'Business Hub', icon: LayoutGrid },
  ];

  const quickLinks = allQuickLinks.filter(
    (entry) => entry.target === 'Home' || softwareLocks[entry.target] !== false
  );

  const kpiCards = [
    {
      label: 'TOTAL INCOME',
      value: formatINR(metrics.totalIncome),
      sub: 'LIFETIME',
      icon: Wallet,
      gradient: 'bg-[#EFF6FF] border-[#2563EB] shadow-[0_5px_0_#2563EB] dark:bg-[#141f33]',
      iconBg: 'bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-[#FACC15] border-[#1E3A8A]',
      badgeBg: 'bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white',
      target: 'Finance',
    },
    {
      label: "TODAY'S SALES",
      value: formatINR(metrics.todaySales),
      sub: 'LIVE TODAY',
      icon: IndianRupee,
      gradient: 'bg-[#ECFDF5] border-[#059669] shadow-[0_5px_0_#059669] dark:bg-[#0d261e]',
      iconBg: 'bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-[#FACC15] border-[#1E3A8A]',
      badgeBg: 'bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white',
      target: 'Daily Report',
    },
    {
      label: 'MONTHLY REVENUE',
      value: formatINR(metrics.monthlyRevenue),
      sub: 'THIS MONTH',
      icon: TrendingUp,
      gradient: 'bg-[#FFF1F2] border-[#E11D48] shadow-[0_5px_0_#E11D48] dark:bg-[#261623]',
      iconBg: 'bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-[#FACC15] border-[#1E3A8A]',
      badgeBg: 'bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white',
      target: 'Bill Book',
    },
    {
      label: 'TOTAL INVENTORY',
      value: String(totalInventoryCount),
      sub: 'ACTIVE ITEMS',
      icon: Package,
      gradient: 'bg-[#EFF6FF] border-[#2563EB] shadow-[0_5px_0_#2563EB] dark:bg-[#141f33]',
      iconBg: 'bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-[#FACC15] border-[#1E3A8A]',
      badgeBg: 'bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white',
      target: 'Catalog',
    },
    {
      label: 'ACTION REQUIRED',
      value: String(metrics.pendingRequests),
      sub: 'NEW REQUESTS',
      icon: Calendar,
      gradient: 'bg-[#ECFDF5] border-[#059669] shadow-[0_5px_0_#059669] dark:bg-[#0d261e]',
      iconBg: 'bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-[#FACC15] border-[#1E3A8A]',
      badgeBg: 'bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white',
      target: 'Appointments',
    },
  ];

  return (
    <div className="min-h-full w-full bg-[#F8FAFC] dark:from-[#090c10] dark:via-[#090c10] dark:to-[#090c10] text-[#0F172A] dark:text-slate-100 font-sans pb-16">
      <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-6">
        {/* 1. TOP LIGHT SKY STORE BANNER */}
        <section className="relative overflow-hidden rounded-[24px] bg-[#EFF6FF] dark:bg-[#102438] border-2 border-b-[6px] border-[#2563EB] shadow-[0_6px_0_rgba(37,99,235,0.12)] px-5 sm:px-7 py-5 text-[#0F172A] dark:text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] border-2 border-[#1E3A8A] shadow-[0_4px_0_#1E3A8A] flex items-center justify-center shrink-0">
              <Store className="w-6 h-6 text-[#FACC15]" />
            </div>
            <div className="min-w-0 text-left">
              <h2 className="text-lg sm:text-2xl font-black italic uppercase tracking-tight leading-none truncate bg-gradient-to-r from-[#0284C7] via-[#9333EA] to-[#F97316] bg-clip-text text-transparent drop-shadow-[0_1px_0_rgba(15,23,42,0.12)]">
                {storeTitle}&apos;S STORE
              </h2>
              <div className="mt-1.5 inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white shadow-[0_2px_0_#1E3A8A]">
                <CheckCircle2 className="w-3 h-3 text-[#FACC15]" />
                <span className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-white">
                  LIVE &amp; ACTIVE
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto justify-end shrink-0">
            <button
              type="button"
              onClick={() => setHomeScreen('Special Design AI Agent')}
              className="h-11 px-5 sm:px-6 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] hover:brightness-105 border border-[#1E3A8A] shadow-[0_4px_0_#1E3A8A] active:translate-y-[3px] active:shadow-none text-white font-black uppercase text-xs sm:text-sm tracking-wider transition-all inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Bot className="w-4 h-4 stroke-[2.8] text-[#FACC15]" /> AI AGENT
            </button>
            <button
              type="button"
              onClick={() => setHomeScreen('My Catalogue')}
              className="h-11 px-4 sm:px-5 rounded-full bg-white hover:bg-[#EFF6FF] border-2 border-[#2563EB] shadow-[0_4px_0_#1E3A8A] active:translate-y-[3px] active:shadow-none text-[#0F172A] font-black uppercase text-xs tracking-wider transition-all whitespace-nowrap"
            >
              VIEW MY STORE
            </button>
            <button
              type="button"
              onClick={() => setHomeScreen('Bill Book')}
              className="h-11 px-4 sm:px-5 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] hover:brightness-105 border border-[#1E3A8A] shadow-[0_4px_0_#1E3A8A] active:translate-y-[3px] active:shadow-none text-white font-black uppercase text-xs tracking-wider transition-all inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-4 h-4 stroke-[3] text-[#FACC15]" /> NEW BILL
            </button>
          </div>
        </section>

        {/* 2. WELCOME HEADING + BIG TOP AI AGENT BUTTON */}
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-1">
          <div className="text-left space-y-1">
            <h1 className="text-2xl sm:text-3xl font-black italic uppercase tracking-tight leading-tight drop-shadow-[0_2px_0_rgba(15,23,42,0.1)]">
              <span className="text-[#0284C7]">WELCOME</span>{' '}
              <span className="text-[#9333EA]">BACK,</span>{' '}
              <span className="text-[#F97316]">{storeTitle}</span>
            </h1>
            <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.14em] text-[#0F172A]/80 dark:text-slate-300">
              <Sparkles className="w-4 h-4 text-[#EC4899]" />
              <span>BILLBOOK PRO ANALYTICS OVERVIEW</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setHomeScreen('Special Design AI Agent')}
            className="group h-14 sm:h-16 px-6 sm:px-8 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] border-2 border-[#1E3A8A] shadow-[0_4px_0_#1E3A8A] hover:-translate-y-0.5 hover:brightness-105 active:translate-y-[3px] active:shadow-none inline-flex items-center justify-center gap-3 transition-all shrink-0 text-white"
          >
            <span className="w-10 h-10 rounded-full bg-white/20 text-[#FACC15] border border-white/50 flex items-center justify-center shrink-0">
              <Bot className="w-6 h-6 stroke-[2.6]" />
            </span>
            <span className="text-base sm:text-lg font-black italic uppercase tracking-wide text-white">
              AI AGENT
            </span>
            <ChevronRight className="w-5 h-5 stroke-[3] text-[#FACC15] group-hover:translate-x-0.5 transition-transform" />
          </button>
        </section>

        {/* 3. VERIFICATION / PROFILE ALERT BANNER */}
        {isProfileIncomplete && (
          <section className="rounded-[24px] bg-[#FFF1F2] dark:bg-rose-950/30 border-2 border-b-[5px] border-[#E11D48] shadow-[0_4px_0_rgba(225,29,72,0.12)] px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 text-left">
              <div className="w-10 h-10 rounded-2xl bg-white dark:bg-rose-900/40 border-2 border-[#E11D48] flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5 text-[#E11D48] dark:text-rose-400" />
              </div>
              <div>
                <p className="text-xs font-black uppercase tracking-wide text-[#0F172A] dark:text-rose-300">
                  ACTION REQUIRED: VERIFICATION PENDING
                </p>
                <p className="text-xs text-[#0F172A]/75 dark:text-rose-200/75 mt-0.5">
                  Please complete your business profile &amp; KYC details to unlock wallet withdrawals and remove account limits.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setHomeScreen('Settings')}
              className="h-9 px-5 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] hover:brightness-105 text-white font-black uppercase text-[10px] tracking-wider shadow-[0_4px_0_#1E3A8A] transition-all whitespace-nowrap shrink-0"
            >
              VERIFY ACCOUNT NOW
            </button>
          </section>
        )}

        {/* 4. ACTIVE PLAN LIGHT SKY HERO CARD */}
        <section className="relative overflow-hidden rounded-[24px] bg-[#ECFDF5] dark:bg-[#0d261e] border-2 border-b-[6px] border-[#059669] shadow-[0_6px_0_rgba(5,150,105,0.12)] p-5 sm:p-7 text-[#0F172A] dark:text-white space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="text-left space-y-2">
              <span className="inline-block px-3.5 py-1 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white text-[9px] font-black uppercase tracking-[0.14em] shadow-[0_2px_0_#1E3A8A]">
                {currentUser?.planDaysRemaining ? `${currentUser.planDaysRemaining} DAYS REMAINING` : 'UNLIMITED ACCESS'}
              </span>
              <h2 className="text-2xl sm:text-4xl font-black italic uppercase tracking-tight leading-none bg-gradient-to-r from-[#0284C7] via-[#9333EA] to-[#F97316] bg-clip-text text-transparent drop-shadow-[0_2px_0_rgba(15,23,42,0.1)]">
                {currentUser?.planName || '1 YEAR PLAN ACTIVE'}
              </h2>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#0F172A]/80 dark:text-slate-300">
                <Calendar className="w-3.5 h-3.5 text-[#059669]" />
                <span>VALID UNTIL: {currentUser?.planValidUntil || '01 DEC 2028'}</span>
              </p>
            </div>

            <button
              type="button"
              onClick={() => setHomeScreen('PRO version')}
              className="h-10 px-5 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] hover:brightness-105 text-white font-black uppercase text-[10.5px] tracking-wider shadow-[0_4px_0_#1E3A8A] transition-all whitespace-nowrap shrink-0 self-start"
            >
              UPGRADE PACKAGE
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => setHomeScreen('Bill Book')}
              className="bg-[#FFF1F2] dark:bg-[#161b22] rounded-[24px] border-2 border-b-[5px] border-[#E11D48] shadow-[0_4px_0_rgba(225,29,72,0.12)] p-4 text-left hover:-translate-y-0.5 transition-transform"
            >
              <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#0F172A]/75 dark:text-slate-400">
                <FileText className="w-3.5 h-3.5 text-[#E11D48]" />
                <span>BILLS LIMITS</span>
              </div>
              <div className="mt-2 flex items-baseline gap-1 font-mono tabular-nums">
                <span className="text-2xl font-black text-[#0F172A] dark:text-white">{metrics.billsCount}</span>
                <span className="text-sm font-bold text-slate-400">/ ∞</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setHomeScreen('Catalog')}
              className="bg-[#EFF6FF] dark:bg-[#161b22] rounded-[24px] border-2 border-b-[5px] border-[#2563EB] shadow-[0_4px_0_rgba(37,99,235,0.12)] p-4 text-left hover:-translate-y-0.5 transition-transform"
            >
              <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#0F172A]/75 dark:text-slate-400">
                <Package className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>PRODUCT LIMITS</span>
              </div>
              <div className="mt-2 flex items-baseline gap-1 font-mono tabular-nums">
                <span className="text-2xl font-black text-[#0F172A] dark:text-white">{totalInventoryCount}</span>
                <span className="text-sm font-bold text-slate-400">/ ∞</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setHomeScreen('Appointments')}
              className="bg-white dark:bg-[#161b22] rounded-[24px] border-2 border-b-[5px] border-[#059669] shadow-[0_4px_0_rgba(5,150,105,0.12)] p-4 text-left hover:-translate-y-0.5 transition-transform"
            >
              <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#0F172A]/75 dark:text-slate-400">
                <Calendar className="w-3.5 h-3.5 text-[#059669]" />
                <span>APPOINTMENTS</span>
              </div>
              <div className="mt-2 flex items-baseline gap-1 font-mono tabular-nums">
                <span className="text-2xl font-black text-[#0F172A] dark:text-white">{metrics.bookingsCount}</span>
                <span className="text-sm font-bold text-slate-400">/ ∞</span>
              </div>
            </button>
          </div>
        </section>

        {/* 5. SPECIAL DESIGN AI AGENT THICK 3D PATTI + ALL FEATURES 3D PATTI GRID */}
        <section className="space-y-4 pt-1">
          {/* SPECIAL THICK 3D PATTI FOR SPECIAL DESIGN AI AGENT */}
          <button
            type="button"
            onClick={() => setHomeScreen('Special Design AI Agent')}
            className="group w-full rounded-[24px] bg-[#EFF6FF] dark:bg-[#14223d] border-2 border-b-[6px] border-[#2563EB] shadow-[0_5px_0_rgba(37,99,235,0.14)] hover:-translate-y-1 active:translate-y-[3px] px-5 sm:px-7 py-5 sm:py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-left transition-all duration-150"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] border-2 border-[#1E3A8A] shadow-[0_4px_0_#1E3A8A] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Bot className="w-8 h-8 text-[#FACC15] stroke-[2.6]" />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white text-[10px] font-black uppercase tracking-[0.16em]">
                  <Sparkles className="w-3 h-3 text-[#FACC15]" />
                  <span>AI AGENT · FEATURED MODULE</span>
                </div>
                <h2 className="text-xl sm:text-3xl font-black italic uppercase tracking-tight leading-none drop-shadow-[0_2px_0_rgba(15,23,42,0.1)]">
                  <span className="text-[#0284C7]">SPECIAL</span>{' '}
                  <span className="text-[#9333EA]">DESIGN</span>{' '}
                  <span className="text-[#F97316]">AI AGENT</span>
                </h2>
                <p className="text-xs sm:text-sm font-extrabold uppercase tracking-wide text-[#0F172A]/80 dark:text-slate-200">
                  CLICK TO OPEN DEDICATED AI AGENT WORKSPACE
                </p>
              </div>
            </div>

            <div className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white border border-[#1E3A8A] shadow-[0_4px_0_#1E3A8A] font-black uppercase text-xs sm:text-sm tracking-wider shrink-0 self-end sm:self-center">
              <span>OPEN AI AGENT</span>
              <ChevronRight className="w-5 h-5 stroke-[3] text-[#FACC15] group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>

          <div className="flex items-center justify-between gap-2 text-left pt-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] shadow-[0_3px_0_#1E3A8A] flex items-center justify-center">
                <LayoutGrid className="w-4 h-4 text-[#FACC15]" />
              </div>
              <h3 className="text-base sm:text-lg font-black italic uppercase tracking-wide drop-shadow-[0_1px_0_rgba(15,23,42,0.1)]">
                <span className="text-[#0284C7]">ALL</span>{' '}
                <span className="text-[#9333EA]">FEATURES &amp;</span>{' '}
                <span className="text-[#F97316]">QUICK LINKS</span>
              </h3>
            </div>
            <span className="px-3.5 py-1 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white shadow-[0_4px_0_#1E3A8A] text-[11px] font-black uppercase tracking-wider">
              {quickLinks.length} FEATURES
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
            {quickLinks.map((tile, idx) => {
              const Icon = tile.icon;
              const shade = QUICK_LINK_BLUE_PINK_SHADES[idx % QUICK_LINK_BLUE_PINK_SHADES.length];
              return (
                <button
                  key={tile.target}
                  type="button"
                  onClick={() => setHomeScreen(tile.target)}
                  className={cn(
                    'group relative aspect-square w-full rounded-[24px] border-2 border-b-[6px] p-3.5 sm:p-4 flex flex-col items-center justify-between text-center transition-all duration-150 hover:-translate-y-1.5 active:translate-y-[4px] active:shadow-none',
                    shade.cardBg
                  )}
                >
                  {/* Top subtle glossy 3D highlight bar */}
                  <div className="w-12 h-1.5 rounded-full bg-white/90 dark:bg-white/15 shrink-0" />

                  {/* Large centered 3D raised icon pedestal */}
                  <div
                    className={cn(
                      'w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border-2 flex items-center justify-center shrink-0 group-hover:scale-105 group-hover:-translate-y-0.5 transition-transform',
                      shade.iconPedestalBg
                    )}
                  >
                    <Icon className={cn('w-9 h-9 sm:w-11 sm:h-11 stroke-[2.3]', shade.iconColor)} />
                  </div>

                  {/* Bold Feature Title + Purpose Tag */}
                  <div className="w-full space-y-1.5 min-w-0">
                    <span className="block text-[12.5px] sm:text-[14px] font-black uppercase tracking-[0.02em] text-[#0F172A] dark:text-white leading-tight line-clamp-2">
                      {tile.label}
                    </span>
                    <span
                      className={cn(
                        'inline-block max-w-full truncate px-2.5 py-0.5 rounded-full border text-[9.5px] sm:text-[10px] font-extrabold uppercase tracking-wider',
                        shade.purposeBg
                      )}
                    >
                      {tile.purpose}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 6. 5 LIGHT-TONE PASTEL + BLACK 3D KPI CARDS */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 pt-1">
          {kpiCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.label}
                type="button"
                onClick={() => setHomeScreen(card.target)}
                className={cn(
                  'relative overflow-hidden rounded-[24px] border-2 border-b-[6px] p-5 text-left text-[#0F172A] dark:text-white hover:-translate-y-1 active:translate-y-[3px] active:shadow-none transition-all flex flex-col justify-between min-h-[148px]',
                  card.gradient
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-black uppercase tracking-[0.08em] text-[#0F172A]/75 dark:text-slate-300">
                      {card.label}
                    </p>
                    <p className="text-2xl sm:text-[26px] font-black font-mono tabular-nums tracking-tight mt-1.5 leading-none truncate text-[#0F172A] dark:text-white">
                      {card.value}
                    </p>
                  </div>
                  <div className={cn('w-9 h-9 rounded-full border shadow-[0_3px_0_#1E3A8A] flex items-center justify-center shrink-0', card.iconBg)}>
                    <Icon className="w-4 h-4 stroke-[2.5]" />
                  </div>
                </div>

                <div className="pt-4">
                  <span className={cn('inline-block px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider shadow-[0_2px_0_#1E3A8A]', card.badgeBg)}>
                    {card.sub}
                  </span>
                </div>
              </button>
            );
          })}
        </section>

        {/* 7. ANALYTICS FILTER BAR */}
        <section className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />
            <h3 className="text-sm font-black italic uppercase tracking-wide drop-shadow-[0_1px_0_rgba(15,23,42,0.1)]">
              <span className="text-[#0284C7]">ANALYTICS</span>{' '}
              <span className="text-[#9333EA]">FILTER</span>
            </h3>
          </div>

          <Select value={timeFilter} onValueChange={(v) => setTimeFilter(v as TimeFilter)}>
            <SelectTrigger className="w-40 h-10 rounded-full border-2 border-[#2563EB] dark:border-white/20 bg-white dark:bg-[#161b22] text-[#0F172A] dark:text-white shadow-[0_3px_0_#1E3A8A] font-black uppercase text-[11px] tracking-wider">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="rounded-[24px] border-2 border-b-[4px] border-[#2563EB] bg-white dark:bg-[#161b22] text-[#0F172A] dark:text-white">
              <SelectItem value="ALL_TIME" className="font-bold text-xs uppercase">ALL TIME</SelectItem>
              <SelectItem value="TODAY" className="font-bold text-xs uppercase">TODAY</SelectItem>
              <SelectItem value="THIS_MONTH" className="font-bold text-xs uppercase">THIS MONTH</SelectItem>
              <SelectItem value="THIS_YEAR" className="font-bold text-xs uppercase">THIS YEAR</SelectItem>
            </SelectContent>
          </Select>
        </section>

        {/* 8. REGIONAL HUB NETWORK (STORES / BRANCHES) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] shadow-[0_2px_0_#1E3A8A] flex items-center justify-center text-[#FACC15]">
                <MapPin className="w-3.5 h-3.5" />
              </div>
              <span className="text-[10.5px] font-black uppercase tracking-[0.16em] text-[#2563EB] dark:text-blue-400">
                REGIONAL HUB NETWORK
              </span>
            </div>
            <button
              type="button"
              onClick={() => setHomeScreen('Settings')}
              className="text-[10px] font-black uppercase tracking-wider text-[#0F172A]/70 hover:text-[#2563EB] dark:hover:text-white"
            >
              Manage Hubs →
            </button>
          </div>

          <div className="flex gap-4 overflow-x-auto pb-2 no-scrollbar">
            {hubCards.map((hub) => (
              <button
                key={hub.id}
                type="button"
                onClick={() => setHomeScreen('Daily Report')}
                className="min-w-[230px] max-w-[260px] shrink-0 rounded-[24px] bg-[#EFF6FF] dark:bg-[#161b22] border-2 border-b-[5px] border-[#2563EB] shadow-[0_4px_0_rgba(37,99,235,0.12)] p-4 flex items-center gap-3.5 text-left hover:-translate-y-0.5 transition-transform"
              >
                <div className="w-11 h-11 rounded-xl bg-white dark:bg-blue-950/40 border-2 border-[#2563EB]/30 flex items-center justify-center text-[#2563EB] shrink-0">
                  <Store className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[8.5px] font-extrabold uppercase tracking-widest text-[#0F172A]/60">
                    HUB REVENUE
                  </p>
                  <p className="text-xs font-black uppercase text-[#0F172A] dark:text-white truncate mt-0.5">
                    {hub.name}
                  </p>
                  <p className="text-base font-black font-mono tabular-nums text-[#2563EB] dark:text-blue-400 mt-0.5">
                    {formatINR(hub.revenue)}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* 9. WORKFORCE CONTRIBUTION HUB (STAFF) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] flex items-center justify-center text-[#FACC15]">
                <Users className="w-3.5 h-3.5" />
              </div>
              <span className="text-[10.5px] font-black uppercase tracking-[0.16em] text-[#E11D48] dark:text-pink-400">
                WORKFORCE CONTRIBUTION HUB
              </span>
            </div>
            <button
              type="button"
              onClick={() => setHomeScreen('Staff Management')}
              className="text-[10px] font-black uppercase tracking-wider text-[#0F172A]/70 hover:text-[#2563EB] dark:hover:text-white"
            >
              Manage Staff →
            </button>
          </div>

          {staffCards.length > 0 ? (
            <div className="flex gap-4 overflow-x-auto pb-2 no-scrollbar">
              {staffCards.map((member) => (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => setHomeScreen('Staff Management')}
                  className="min-w-[225px] max-w-[250px] shrink-0 rounded-[24px] bg-[#FFF1F2] dark:bg-[#161b22] border-2 border-b-[5px] border-[#E11D48] shadow-[0_4px_0_rgba(225,29,72,0.12)] p-4 flex items-center gap-3.5 text-left hover:-translate-y-0.5 transition-transform"
                >
                  <div className="w-10 h-10 rounded-full bg-[#059669] border-2 border-white shadow-[0_2px_0_#047857] flex items-center justify-center text-white font-black text-base shrink-0">
                    {member.initial}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[8.5px] font-extrabold uppercase tracking-widest text-[#0F172A]/60">
                      CONTRIBUTION
                    </p>
                    <p className="text-xs font-black uppercase text-[#0F172A] dark:text-white truncate mt-0.5">
                      {member.name}
                    </p>
                    <p className="text-base font-black font-mono tabular-nums text-[#E11D48] dark:text-pink-400 mt-0.5">
                      {formatINR(member.contribution)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-[24px] bg-[#FFF1F2] dark:bg-[#161b22] border-2 border-b-[5px] border-[#E11D48] p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="text-left">
                <p className="text-xs font-black uppercase text-[#0F172A] dark:text-white">
                  No Staff Members Added Yet
                </p>
                <p className="text-xs text-[#0F172A]/70 mt-0.5">
                  Add your team members in Staff Management to track individual sales contribution here.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHomeScreen('Staff Management')}
                className="h-9 px-5 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] hover:brightness-105 text-white font-black uppercase text-[10px] tracking-wider shadow-[0_4px_0_#1E3A8A] whitespace-nowrap shrink-0"
              >
                + Add Staff Member
              </button>
            </div>
          )}
        </section>

        {/* 10. LIFETIME ANALYTICS VAULT (4 DARK CARDS) */}
        <section className="space-y-3 pt-1">
          <div className="flex items-center gap-2 text-left">
            <Lock className="w-4 h-4 text-[#2563EB]" />
            <h3 className="text-sm font-black italic uppercase tracking-wide drop-shadow-[0_1px_0_rgba(15,23,42,0.1)]">
              <span className="text-[#0284C7]">LIFETIME</span>{' '}
              <span className="text-[#9333EA]">ANALYTICS</span>{' '}
              <span className="text-[#F97316]">VAULT</span>
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'LIFETIME TURNOVER', value: formatINR(metrics.totalIncome), target: 'Finance', tone: 'bg-[#EFF6FF] border-[#2563EB]', accent: 'text-[#2563EB]' },
              { label: 'ANNUAL PERFORMANCE', value: formatINR(metrics.annualRevenue), target: 'Daily Report', tone: 'bg-[#ECFDF5] border-[#059669]', accent: 'text-[#059669]' },
              { label: 'WORKFORCE STRENGTH', value: `${metrics.staffCount} ACTIVE`, target: 'Staff Management', tone: 'bg-[#FFF1F2] border-[#E11D48]', accent: 'text-[#E11D48]' },
              { label: 'NETWORK REACH', value: `${metrics.clientsCount} CLIENTS`, target: 'Client Book', tone: 'bg-[#EFF6FF] border-[#2563EB]', accent: 'text-[#2563EB]' },
            ].map((vault) => (
              <button
                key={vault.label}
                type="button"
                onClick={() => setHomeScreen(vault.target)}
                className={cn('rounded-[24px] border-2 border-b-[5px] p-5 text-left text-[#0F172A] shadow-[0_4px_0_rgba(15,23,42,0.08)] hover:-translate-y-0.5 transition-transform space-y-2', vault.tone)}
              >
                <div className={cn('inline-flex items-center gap-1.5 text-[9px] font-extrabold uppercase tracking-[0.14em]', vault.accent)}>
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>SECURE DATA</span>
                </div>
                <p className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-[#0F172A]/70">
                  {vault.label}
                </p>
                <p className="text-xl sm:text-2xl font-black italic font-mono tabular-nums tracking-tight text-[#0F172A]">
                  {vault.value}
                </p>
              </button>
            ))}
          </div>
        </section>

        {/* 11. BOTTOM DARK CTA BANNER */}
        <section className="rounded-[24px] bg-[#EFF6FF] border-2 border-b-[6px] border-[#2563EB] px-6 sm:px-8 py-6 sm:py-7 text-[#0F172A] shadow-[0_5px_0_rgba(37,99,235,0.12)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="text-left space-y-1 max-w-xl">
            <h3 className="text-lg sm:text-xl font-black italic uppercase tracking-tight drop-shadow-[0_1px_0_rgba(15,23,42,0.1)]">
              <span className="text-[#0284C7]">ELEVATE</span>{' '}
              <span className="text-[#9333EA]">YOUR BUSINESS</span>{' '}
              <span className="text-[#F97316]">PROFILE</span>
            </h3>
            <p className="text-xs text-[#0F172A]/75 leading-relaxed">
              Complete your settings to unlock professional PDF invoices, custom branding, and seamless digital catalog sharing.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setHomeScreen('Settings')}
            className="h-11 px-6 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] hover:brightness-105 text-white font-black uppercase text-[11px] tracking-wider shadow-[0_4px_0_#1E3A8A] transition-all whitespace-nowrap shrink-0"
          >
            CONFIGURE SETTINGS
          </button>
        </section>
      </div>
    </div>
  );
}
