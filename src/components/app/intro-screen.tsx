'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Store,
  Plus,
  ShieldAlert,
  Calendar,
  CalendarCheck,
  Package,
  LayoutGrid,
  ShoppingCart,
  ShoppingBag,
  Globe,
  Wallet,
  Receipt,
  Users,
  Contact,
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
  ChevronLeft,
  ChevronDown,
  ChevronUp,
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
import { BRAND_NAME, resolveVendorPresentation } from '@/lib/brand-logo';
import { VendorLogoMark } from '@/components/app/vendor-logo-mark';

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
  const {
    setHomeScreen,
    businessDetails,
    currentUser,
    isGuestMode,
    softwareLocks,
    vendorSubscription,
    subscriptionPlans,
  } = useAppState();
  const { firestore, areServicesAvailable } = useFirebase();
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('ALL_TIME');
  const [featuresExpanded, setFeaturesExpanded] = useState(false);
  const featuresSliderRef = useRef<HTMLDivElement>(null);

  const slideFeatures = (dir: -1 | 1) => {
    const el = featuresSliderRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(240, el.clientWidth * 0.72), behavior: 'smooth' });
  };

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

  const vendorBrand = useMemo(
    () =>
      resolveVendorPresentation({
        businessName: businessDetails.name,
        ownerName: businessDetails.ownerName,
        logo: businessDetails.logo,
        displayName: currentUser?.displayName,
        photoURL: currentUser?.photoURL,
        isGuest: isGuestMode || Boolean(currentUser?.isGuest),
        forceVendorMode: true,
      }),
    [businessDetails.name, businessDetails.ownerName, businessDetails.logo, currentUser?.displayName, currentUser?.photoURL, currentUser?.isGuest, isGuestMode]
  );

  const storeTitle = useMemo(() => {
    return (vendorBrand.hasVendorProfile ? vendorBrand.name : BRAND_NAME).toUpperCase();
  }, [vendorBrand.hasVendorProfile, vendorBrand.name]);

  const activeSubscriptionInfo = useMemo(() => {
    const sub: any = vendorSubscription;
    if (!sub || typeof sub !== 'object') return null;

    const rawStatus = String(sub.status || '').toUpperCase().trim();
    if (!rawStatus || rawStatus === 'NONE' || rawStatus === 'CANCELLED') return null;

    const nowMs = Date.now();
    const startDateObj = sub.startDate ? new Date(sub.startDate) : null;
    const expiryRaw = sub.expiryDate || sub.endDate || sub.nextBillingDate;
    const expiryDateObj = expiryRaw ? new Date(expiryRaw) : null;
    const hasValidExpiry = Boolean(expiryDateObj && !Number.isNaN(expiryDateObj.getTime()));
    const isExpiredByDate = hasValidExpiry && expiryDateObj!.getTime() < nowMs;
    const isExpired = rawStatus === 'EXPIRED' || isExpiredByDate;
    const isTrial = rawStatus === 'TRIAL';
    const isActive =
      !isExpired && (rawStatus === 'ACTIVE' || rawStatus === 'SUBSCRIBED' || rawStatus === 'TRIAL');

    if (!isActive && !isExpired) return null;

    const matchedPlan = subscriptionPlans.find(
      (p) =>
        p.id === sub.planId ||
        p.name.toUpperCase() === String(sub.planName || '').toUpperCase()
    );

    let durationDays = Number(sub.durationDays || matchedPlan?.durationDays || 0);
    if (
      (!durationDays || durationDays <= 0) &&
      startDateObj &&
      !Number.isNaN(startDateObj.getTime()) &&
      hasValidExpiry
    ) {
      durationDays = Math.max(
        1,
        Math.round((expiryDateObj!.getTime() - startDateObj.getTime()) / (1000 * 60 * 60 * 24))
      );
    }

    const planText = `${sub.planName || ''} ${sub.planTitle || ''} ${matchedPlan?.title || ''}`.toUpperCase();
    let durationBadge = 'ACTIVE SUBSCRIBED';
    if (durationDays >= 360 && durationDays <= 370) {
      durationBadge = '1 YEAR SUBSCRIBED';
    } else if (durationDays > 370) {
      const years = Math.max(1, Math.round(durationDays / 365));
      durationBadge = years === 1 ? '1 YEAR SUBSCRIBED' : `${years} YEARS SUBSCRIBED`;
    } else if (durationDays >= 175 && durationDays <= 186) {
      durationBadge = '6 MONTHS SUBSCRIBED';
    } else if (durationDays >= 85 && durationDays <= 95) {
      durationBadge = '3 MONTHS SUBSCRIBED';
    } else if (durationDays >= 28 && durationDays <= 32) {
      durationBadge = '1 MONTH SUBSCRIBED';
    } else if (isTrial || durationDays === 7) {
      durationBadge = `${durationDays || 7} DAYS TRIAL SUBSCRIBED`;
    } else if (durationDays > 0) {
      durationBadge = `${durationDays} DAYS SUBSCRIBED`;
    } else if (planText.includes('ANNUAL') || planText.includes('YEAR') || planText.includes('365')) {
      durationBadge = '1 YEAR SUBSCRIBED';
    }

    const daysLeft = hasValidExpiry
      ? Math.max(0, Math.ceil((expiryDateObj!.getTime() - nowMs) / (1000 * 60 * 60 * 24)))
      : durationDays;

    const validUntil = hasValidExpiry
      ? expiryDateObj!.toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : '';

    const planName = String(sub.planName || sub.planTitle || matchedPlan?.name || 'PREMIUM PLAN')
      .trim()
      .toUpperCase();

    return {
      isActive,
      isExpired,
      isTrial,
      planName,
      durationBadge,
      daysLeft,
      validUntil,
    };
  }, [vendorSubscription, subscriptionPlans]);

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

  type QuickLinkCategory = 'core' | 'finance' | 'store' | 'bookings' | 'ai' | 'marketing' | 'team' | 'pro';

  const QUICK_LINK_CATEGORY_THEMES: Record<
    QuickLinkCategory,
    {
      tag: string;
      cardBg: string;
      iconPedestalBg: string;
      iconColor: string;
      titleColor: string;
      purposeBg: string;
      tagBg: string;
    }
  > = {
    core: {
      tag: 'CORE',
      cardBg:
        'bg-gradient-to-b from-[#F7FBFF] via-[#E8F4FF] to-[#D2EBFF] hover:from-white hover:via-[#EFF8FF] hover:to-[#BFE2FF] border-[#93C5FD] border-b-[#60A5FA] shadow-[0_6px_0_#93C5FD,0_12px_20px_rgba(56,189,248,0.18),inset_0_2px_0_rgba(255,255,255,0.95)]',
      iconPedestalBg:
        'bg-gradient-to-b from-white via-[#F0F9FF] to-[#E0F2FE] border-[#7DD3FC] shadow-[0_4px_0_#93C5FD,0_6px_12px_rgba(56,189,248,0.16),inset_0_2px_4px_rgba(255,255,255,0.95)]',
      iconColor: 'text-[#0284C7]',
      titleColor: 'text-[#0C4A6E]',
      purposeBg: 'bg-white/90 text-[#0284C7] border-[#93C5FD]',
      tagBg: 'bg-white/85 text-[#0369A1] border-[#BAE6FD]',
    },
    finance: {
      tag: 'FINANCE',
      cardBg:
        'bg-gradient-to-b from-[#F5FEF9] via-[#E5FAF0] to-[#CBF3E1] hover:from-white hover:via-[#EEFCF5] hover:to-[#B6ECD5] border-[#6EE7B7] border-b-[#34D399] shadow-[0_6px_0_#6EE7B7,0_12px_20px_rgba(16,185,129,0.16),inset_0_2px_0_rgba(255,255,255,0.95)]',
      iconPedestalBg:
        'bg-gradient-to-b from-white via-[#ECFDF5] to-[#D1FAE5] border-[#6EE7B7] shadow-[0_4px_0_#6EE7B7,0_6px_12px_rgba(16,185,129,0.15),inset_0_2px_4px_rgba(255,255,255,0.95)]',
      iconColor: 'text-[#059669]',
      titleColor: 'text-[#064E3B]',
      purposeBg: 'bg-white/90 text-[#059669] border-[#6EE7B7]',
      tagBg: 'bg-white/85 text-[#047857] border-[#A7F3D0]',
    },
    store: {
      tag: 'STORE',
      cardBg:
        'bg-gradient-to-b from-[#FFFBF6] via-[#FFF0DE] to-[#FDE0BE] hover:from-white hover:via-[#FFF5E8] hover:to-[#FCD3A4] border-[#FDBA74] border-b-[#FB923C] shadow-[0_6px_0_#FDBA74,0_12px_20px_rgba(249,115,22,0.16),inset_0_2px_0_rgba(255,255,255,0.95)]',
      iconPedestalBg:
        'bg-gradient-to-b from-white via-[#FFF7ED] to-[#FFEDD5] border-[#FDBA74] shadow-[0_4px_0_#FDBA74,0_6px_12px_rgba(249,115,22,0.15),inset_0_2px_4px_rgba(255,255,255,0.95)]',
      iconColor: 'text-[#EA580C]',
      titleColor: 'text-[#7C2D12]',
      purposeBg: 'bg-white/90 text-[#EA580C] border-[#FDBA74]',
      tagBg: 'bg-white/85 text-[#C2410C] border-[#FED7AA]',
    },
    bookings: {
      tag: 'BOOKING',
      cardBg:
        'bg-gradient-to-b from-[#F4FEFD] via-[#E0FBF7] to-[#C4F5EE] hover:from-white hover:via-[#ECFDFA] hover:to-[#ACEFE6] border-[#5EEAD4] border-b-[#2DD4BF] shadow-[0_6px_0_#5EEAD4,0_12px_20px_rgba(20,184,166,0.16),inset_0_2px_0_rgba(255,255,255,0.95)]',
      iconPedestalBg:
        'bg-gradient-to-b from-white via-[#F0FDFA] to-[#CCFBF1] border-[#5EEAD4] shadow-[0_4px_0_#5EEAD4,0_6px_12px_rgba(20,184,166,0.15),inset_0_2px_4px_rgba(255,255,255,0.95)]',
      iconColor: 'text-[#0D9488]',
      titleColor: 'text-[#134E4A]',
      purposeBg: 'bg-white/90 text-[#0D9488] border-[#5EEAD4]',
      tagBg: 'bg-white/85 text-[#0F766E] border-[#99F6E4]',
    },
    ai: {
      tag: 'AI STUDIO',
      cardBg:
        'bg-gradient-to-b from-[#FBF9FF] via-[#F2EBFF] to-[#E3D7FF] hover:from-white hover:via-[#F6F2FF] hover:to-[#D6C5FF] border-[#C4B5FD] border-b-[#A78BFA] shadow-[0_6px_0_#C4B5FD,0_12px_20px_rgba(139,92,246,0.16),inset_0_2px_0_rgba(255,255,255,0.95)]',
      iconPedestalBg:
        'bg-gradient-to-b from-white via-[#F5F3FF] to-[#EDE9FE] border-[#C4B5FD] shadow-[0_4px_0_#C4B5FD,0_6px_12px_rgba(139,92,246,0.15),inset_0_2px_4px_rgba(255,255,255,0.95)]',
      iconColor: 'text-[#7C3AED]',
      titleColor: 'text-[#4C1D95]',
      purposeBg: 'bg-white/90 text-[#7C3AED] border-[#C4B5FD]',
      tagBg: 'bg-white/85 text-[#6D28D9] border-[#DDD6FE]',
    },
    marketing: {
      tag: 'GROWTH',
      cardBg:
        'bg-gradient-to-b from-[#FFF9FA] via-[#FFECF1] to-[#FFD8E3] hover:from-white hover:via-[#FFF2F6] hover:to-[#FEC7D7] border-[#FDA4AF] border-b-[#FB7185] shadow-[0_6px_0_#FDA4AF,0_12px_20px_rgba(244,63,94,0.16),inset_0_2px_0_rgba(255,255,255,0.95)]',
      iconPedestalBg:
        'bg-gradient-to-b from-white via-[#FFF1F2] to-[#FFE4E6] border-[#FDA4AF] shadow-[0_4px_0_#FDA4AF,0_6px_12px_rgba(244,63,94,0.15),inset_0_2px_4px_rgba(255,255,255,0.95)]',
      iconColor: 'text-[#E11D48]',
      titleColor: 'text-[#881337]',
      purposeBg: 'bg-white/90 text-[#E11D48] border-[#FDA4AF]',
      tagBg: 'bg-white/85 text-[#BE123C] border-[#FECDD3]',
    },
    team: {
      tag: 'TEAM & SEC',
      cardBg:
        'bg-gradient-to-b from-[#F7F9FF] via-[#EAEFFF] to-[#D8E1FF] hover:from-white hover:via-[#F1F4FF] hover:to-[#C8D5FF] border-[#A5B4FC] border-b-[#818CF8] shadow-[0_6px_0_#A5B4FC,0_12px_20px_rgba(99,102,241,0.16),inset_0_2px_0_rgba(255,255,255,0.95)]',
      iconPedestalBg:
        'bg-gradient-to-b from-white via-[#EEF2FF] to-[#E0E7FF] border-[#A5B4FC] shadow-[0_4px_0_#A5B4FC,0_6px_12px_rgba(99,102,241,0.15),inset_0_2px_4px_rgba(255,255,255,0.95)]',
      iconColor: 'text-[#4F46E5]',
      titleColor: 'text-[#312E81]',
      purposeBg: 'bg-white/90 text-[#4F46E5] border-[#A5B4FC]',
      tagBg: 'bg-white/85 text-[#4338CA] border-[#C7D2FE]',
    },
    pro: {
      tag: 'PRO VIP',
      cardBg:
        'bg-gradient-to-b from-[#FFFDF5] via-[#FEF6D5] to-[#FDEBA8] hover:from-white hover:via-[#FEF9E2] hover:to-[#FCE188] border-[#FCD34D] border-b-[#F59E0B] shadow-[0_6px_0_#FCD34D,0_12px_20px_rgba(245,158,11,0.18),inset_0_2px_0_rgba(255,255,255,0.95)]',
      iconPedestalBg:
        'bg-gradient-to-b from-white via-[#FFFBEB] to-[#FEF3C7] border-[#FCD34D] shadow-[0_4px_0_#FCD34D,0_6px_12px_rgba(245,158,11,0.16),inset_0_2px_4px_rgba(255,255,255,0.95)]',
      iconColor: 'text-[#D97706]',
      titleColor: 'text-[#78350F]',
      purposeBg: 'bg-white/90 text-[#B45309] border-[#FCD34D]',
      tagBg: 'bg-white/85 text-[#92400E] border-[#FDE68A]',
    },
  };

  const allQuickLinks: Array<{
    label: string;
    purpose: string;
    target: string;
    icon: React.ComponentType<{ className?: string }>;
    category: QuickLinkCategory;
  }> = [
    { label: 'BILL BOOK', purpose: 'Invoices & GST', target: 'Bill Book', icon: Receipt, category: 'finance' },
    { label: 'LIVE SHOP', purpose: 'Online Store', target: 'My Catalogue', icon: Store, category: 'store' },
    { label: 'CATALOG', purpose: 'Items & Stock', target: 'Catalog', icon: Package, category: 'store' },
    { label: 'MY OUTGOING BOOKING', purpose: 'Sent Bookings', target: 'Booking', icon: CalendarCheck, category: 'bookings' },
    { label: 'FINANCE', purpose: 'Profit & Expense', target: 'Finance', icon: Landmark, category: 'finance' },
    { label: 'WALLET', purpose: 'Balance & Payout', target: 'My Wallet', icon: Wallet, category: 'finance' },
    { label: 'CLIENTS', purpose: 'Customer Book', target: 'Client Book', icon: Contact, category: 'bookings' },
    { label: 'SERVICES', purpose: 'Service Menu', target: 'Service Book', icon: Wrench, category: 'store' },
    { label: 'CHAT', purpose: 'Client Messages', target: 'Chat', icon: MessageSquare, category: 'marketing' },
    { label: 'DIGITAL ALBUM', purpose: 'Photo Portfolio', target: 'Digital Album', icon: BookImage, category: 'ai' },
    { label: 'AI AGENT', purpose: 'Smart Automation', target: 'Special Design AI Agent', icon: Bot, category: 'ai' },
    { label: 'OVERVIEW', purpose: 'Main Dashboard', target: 'Home', icon: LayoutDashboard, category: 'core' },
    { label: 'ALL BOOKINGS', purpose: 'Appointments', target: 'Appointments', icon: CalendarDays, category: 'bookings' },
    { label: 'REPORTS', purpose: 'Daily Analytics', target: 'Daily Report', icon: BarChart3, category: 'finance' },
    { label: 'PURCHASES', purpose: 'Stock Orders', target: 'Purchase Register', icon: ShoppingBag, category: 'finance' },
    { label: 'MY STAFF', purpose: 'Team & Roles', target: 'Staff Management', icon: Users, category: 'team' },
    { label: 'SOCIAL', purpose: 'Auto Social Post', target: 'Multi Social Media Post', icon: Share2, category: 'marketing' },
    { label: 'ADS & PROMOS', purpose: 'Offers & Banners', target: 'Promotion Hub', icon: Megaphone, category: 'marketing' },
    { label: 'AI DESIGN', purpose: 'Creative Studio', target: 'AI Design Studio', icon: Wand2, category: 'ai' },
    { label: 'PROFILE SETTINGS', purpose: 'Business Setup', target: 'Settings', icon: UserCog, category: 'core' },
    { label: 'CHANGE PASSWORD', purpose: 'Security PIN', target: 'Profile', icon: KeyRound, category: 'team' },
    { label: 'UPGRADE PLAN', purpose: 'Pro Membership', target: 'PRO version', icon: Crown, category: 'pro' },
    { label: 'ALL MODULES', purpose: 'Full Tool Hub', target: 'Business Hub', icon: LayoutGrid, category: 'core' },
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
      gradient:
        'bg-gradient-to-b from-white via-[#EFF6FF] to-[#DBEAFE] border-[#1D4ED8] border-b-[#1E3A8A] shadow-[0_6px_0_#1E3A8A,0_12px_20px_rgba(29,78,216,0.2),inset_0_2px_0_rgba(255,255,255,0.95)] dark:from-[#172540] dark:to-[#0f172a] dark:border-[#38BDF8]',
      iconBg: 'bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-[#FACC15] border-[#1E3A8A]',
      badgeBg: 'bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white',
      target: 'Finance',
    },
    {
      label: "TODAY'S SALES",
      value: formatINR(metrics.todaySales),
      sub: 'LIVE TODAY',
      icon: IndianRupee,
      gradient:
        'bg-gradient-to-b from-white via-[#ECFDF5] to-[#D1FAE5] border-[#059669] border-b-[#065F46] shadow-[0_6px_0_#065F46,0_12px_20px_rgba(5,150,105,0.2),inset_0_2px_0_rgba(255,255,255,0.95)] dark:from-[#0d261e] dark:to-[#071a14] dark:border-[#34D399]',
      iconBg: 'bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-[#FACC15] border-[#1E3A8A]',
      badgeBg: 'bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white',
      target: 'Daily Report',
    },
    {
      label: 'MONTHLY REVENUE',
      value: formatINR(metrics.monthlyRevenue),
      sub: 'THIS MONTH',
      icon: TrendingUp,
      gradient:
        'bg-gradient-to-b from-white via-[#FFF1F2] to-[#FFE4E6] border-[#E11D48] border-b-[#9F1239] shadow-[0_6px_0_#9F1239,0_12px_20px_rgba(225,29,72,0.2),inset_0_2px_0_rgba(255,255,255,0.95)] dark:from-[#2c1322] dark:to-[#1b0b15] dark:border-[#FB7185]',
      iconBg: 'bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-[#FACC15] border-[#1E3A8A]',
      badgeBg: 'bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white',
      target: 'Bill Book',
    },
    {
      label: 'TOTAL INVENTORY',
      value: String(totalInventoryCount),
      sub: 'ACTIVE ITEMS',
      icon: Package,
      gradient:
        'bg-gradient-to-b from-white via-[#EFF6FF] to-[#DBEAFE] border-[#1D4ED8] border-b-[#1E3A8A] shadow-[0_6px_0_#1E3A8A,0_12px_20px_rgba(29,78,216,0.2),inset_0_2px_0_rgba(255,255,255,0.95)] dark:from-[#172540] dark:to-[#0f172a] dark:border-[#38BDF8]',
      iconBg: 'bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-[#FACC15] border-[#1E3A8A]',
      badgeBg: 'bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white',
      target: 'Catalog',
    },
    {
      label: 'ACTION REQUIRED',
      value: String(metrics.pendingRequests),
      sub: 'NEW REQUESTS',
      icon: Calendar,
      gradient:
        'bg-gradient-to-b from-white via-[#ECFDF5] to-[#D1FAE5] border-[#059669] border-b-[#065F46] shadow-[0_6px_0_#065F46,0_12px_20px_rgba(5,150,105,0.2),inset_0_2px_0_rgba(255,255,255,0.95)] dark:from-[#0d261e] dark:to-[#071a14] dark:border-[#34D399]',
      iconBg: 'bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-[#FACC15] border-[#1E3A8A]',
      badgeBg: 'bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white',
      target: 'Appointments',
    },
  ];

  return (
    <div className="min-h-full w-full overflow-x-hidden bg-[#CBD5E1]/70 dark:bg-[#090c10] text-[#0F172A] dark:text-slate-100 font-sans py-2.5 sm:py-5 lg:py-6 px-2 sm:px-4 lg:px-7 pb-10 sm:pb-16">
      <div className="max-w-[1380px] mx-auto rounded-[22px] sm:rounded-[30px] lg:rounded-[32px] bg-gradient-to-b from-[#E8EEF5] via-[#DCE4EE] to-[#D2DCE8] dark:from-[#162032] dark:via-[#111927] dark:to-[#0d131f] border-[3px] sm:border-[5px] border-[#0F172A] dark:border-[#38BDF8] shadow-[0_6px_0_#0F172A,0_14px_26px_rgba(15,23,42,0.2),inset_0_2px_0_rgba(255,255,255,0.85)] sm:shadow-[0_10px_0_#0F172A,0_24px_42px_rgba(15,23,42,0.24),inset_0_3px_0_rgba(255,255,255,0.85)] px-3 sm:px-5 lg:px-8 py-3.5 sm:py-6 lg:py-7 space-y-4 sm:space-y-6">
        {/* 1. TOP LIGHT SKY STORE BANNER */}
        <section className="relative overflow-hidden rounded-[20px] sm:rounded-[26px] lg:rounded-[28px] bg-gradient-to-b from-white via-[#EFF6FF] to-[#DBEAFE] dark:from-[#102438] dark:to-[#0c1a2a] border-[3px] sm:border-[4px] border-b-[6px] sm:border-b-[9px] border-[#1E3A8A] dark:border-[#38BDF8] shadow-[0_6px_0_#0F172A,0_14px_26px_rgba(15,23,42,0.16),inset_0_2px_0_rgba(255,255,255,0.95)] px-3.5 sm:px-5 md:px-5 lg:px-7 xl:px-9 py-3.5 sm:py-5 md:py-5 lg:py-6 xl:py-7 text-[#0F172A] dark:text-white flex flex-col xl:flex-row items-start xl:items-center justify-between gap-3.5 sm:gap-4 xl:gap-6 w-full min-w-0">
          <div className="flex flex-row items-center gap-3 sm:gap-4 md:gap-4 lg:gap-5 xl:gap-6 min-w-0 flex-1 w-full">
            <div
              className={cn(
                'w-14 h-14 sm:w-20 sm:h-20 md:w-[72px] md:h-[72px] lg:w-24 lg:h-24 xl:w-28 xl:h-28 2xl:w-32 2xl:h-32 rounded-2xl sm:rounded-[20px] lg:rounded-[24px] bg-white border-[2px] sm:border-[3px] border-[#1E3A8A] shadow-[0_4px_0_#1E3A8A,0_10px_18px_rgba(30,58,138,0.18)] flex items-center justify-center overflow-hidden shrink-0',
                vendorBrand.imageSrc ? 'p-1.5 sm:p-2' : 'p-0'
              )}
            >
              <VendorLogoMark
                brand={vendorBrand}
                initialsClassName="text-xl sm:text-3xl md:text-2xl lg:text-3xl xl:text-4xl"
              />
            </div>
            <div className="min-w-0 text-left space-y-1.5 sm:space-y-2 flex-1">
              <h2 className="text-[clamp(0.95rem,3.6vw,1.15rem)] sm:text-xl md:text-[clamp(1.05rem,2.4vw,1.35rem)] lg:text-2xl xl:text-[28px] 2xl:text-[34px] font-black uppercase tracking-tight leading-[1.18] pb-0.5 pr-1 break-words [overflow-wrap:anywhere] [text-wrap:balance] bg-gradient-to-r from-[#0F172A] via-[#1D4ED8] to-[#7C3AED] dark:from-white dark:via-[#7DD3FC] dark:to-[#FDE047] bg-clip-text text-transparent drop-shadow-[0_2px_0_rgba(15,23,42,0.12)]">
                {storeTitle}&apos;S STORE
              </h2>

              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <div className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white border border-[#1E3A8A] shadow-[0_2px_0_#1E3A8A]">
                  <CheckCircle2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#FACC15] stroke-[2.8] shrink-0" />
                  <span className="text-[9.5px] sm:text-[11px] lg:text-xs font-black uppercase tracking-[0.07em] sm:tracking-[0.1em] text-white whitespace-nowrap">
                    LIVE &amp; ACTIVE
                  </span>
                </div>

                {activeSubscriptionInfo?.isActive && (
                  <button
                    type="button"
                    onClick={() => setHomeScreen('PRO version')}
                    className="inline-flex flex-wrap items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full bg-gradient-to-r from-[#047857] via-[#059669] to-[#10B981] hover:brightness-105 text-white border border-[#064E3B] sm:border-2 shadow-[0_2px_0_#064E3B] active:translate-y-[2px] active:shadow-none transition-all text-left max-w-full"
                  >
                    <Crown className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#FDE047] stroke-[2.8] shrink-0" />
                    <span className="text-[9.5px] sm:text-[11px] lg:text-xs font-black uppercase tracking-[0.05em] text-white">
                      {activeSubscriptionInfo.durationBadge}
                    </span>
                    <span className="px-1.5 py-0.5 rounded-full bg-black/20 text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-[#FEF08A]">
                      {activeSubscriptionInfo.planName}
                    </span>
                  </button>
                )}

                {activeSubscriptionInfo?.isExpired && (
                  <button
                    type="button"
                    onClick={() => setHomeScreen('PRO version')}
                    className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full bg-gradient-to-r from-[#DC2626] to-[#E11D48] hover:brightness-105 text-white border border-[#881337] sm:border-2 shadow-[0_2px_0_#881337] active:translate-y-[2px] active:shadow-none transition-all max-w-full"
                  >
                    <Crown className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#FDE047] stroke-[2.8] shrink-0" />
                    <span className="text-[9.5px] sm:text-[11px] lg:text-xs font-black uppercase tracking-[0.05em]">
                      SUBSCRIPTION EXPIRED • RENEW
                    </span>
                  </button>
                )}
              </div>

              {activeSubscriptionInfo?.isActive && activeSubscriptionInfo.validUntil && (
                <div className="inline-flex flex-wrap items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-lg sm:rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/60 border border-[#10B981] sm:border-2 text-[#065F46] dark:text-emerald-200 shadow-sm max-w-full">
                  <ShieldCheck className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#059669] dark:text-emerald-300 shrink-0 stroke-[2.6]" />
                  <span className="text-[9.5px] sm:text-[11px] font-black uppercase tracking-wide break-words">
                    ACTIVE SUBSCRIPTION • VALID TILL {activeSubscriptionInfo.validUntil.toUpperCase()}
                    {activeSubscriptionInfo.daysLeft > 0
                      ? ` (${activeSubscriptionInfo.daysLeft} DAYS LEFT)`
                      : ''}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 w-full xl:w-auto justify-start xl:justify-end shrink-0">
            <button
              type="button"
              onClick={() => setHomeScreen('Special Design AI Agent')}
              className="h-9 sm:h-10 lg:h-11 px-3.5 sm:px-4 lg:px-5 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] hover:brightness-105 border-2 border-[#1E3A8A] shadow-[0_3px_0_#1E3A8A] active:translate-y-[2px] active:shadow-none text-white font-black uppercase text-[10.5px] sm:text-xs tracking-wider transition-all inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Bot className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.8] text-[#FACC15]" /> AI AGENT
            </button>
            <button
              type="button"
              onClick={() => setHomeScreen('My Catalogue')}
              className="h-9 sm:h-10 lg:h-11 px-3.5 sm:px-4 lg:px-5 rounded-full bg-white hover:bg-[#EFF6FF] border-2 border-[#2563EB] shadow-[0_3px_0_#1E3A8A] active:translate-y-[2px] active:shadow-none text-[#0F172A] font-black uppercase text-[10.5px] sm:text-xs tracking-wider transition-all whitespace-nowrap"
            >
              VIEW MY STORE
            </button>
            <button
              type="button"
              onClick={() => setHomeScreen('Bill Book')}
              className="h-9 sm:h-10 lg:h-11 px-3.5 sm:px-4 lg:px-5 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] hover:brightness-105 border-2 border-[#1E3A8A] shadow-[0_3px_0_#1E3A8A] active:translate-y-[2px] active:shadow-none text-white font-black uppercase text-[10.5px] sm:text-xs tracking-wider transition-all inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[3] text-[#FACC15]" /> NEW BILL
            </button>
          </div>
        </section>

        {/* 2. WELCOME HEADING */}
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-2 sm:gap-4 pt-0.5 min-w-0">
          <div className="text-left space-y-1 min-w-0 w-full">
            <h1 className="text-[clamp(1.05rem,4vw,1.35rem)] sm:text-2xl md:text-xl lg:text-2xl xl:text-3xl font-black italic uppercase tracking-tight leading-[1.18] break-words [overflow-wrap:anywhere] [text-wrap:balance] pr-1 drop-shadow-[0_2px_0_rgba(15,23,42,0.1)]">
              <span className="text-[#0284C7]">WELCOME</span>{' '}
              <span className="text-[#9333EA]">BACK,</span>{' '}
              <span className="text-[#F97316]">{storeTitle}</span>
            </h1>
            <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-black uppercase tracking-[0.12em] sm:tracking-[0.14em] text-[#0F172A]/80 dark:text-slate-300">
              <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#EC4899] shrink-0" />
              <span>BUSINESS ANALYTICS OVERVIEW</span>
            </div>
          </div>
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

        {/* 5. ALL FEATURES COMPACT SLIDER + VIEW MORE GRID */}
        <section className="space-y-2.5 sm:space-y-3.5 pt-0.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-left pt-1">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gradient-to-br from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] shadow-[0_2px_0_#1E3A8A] sm:shadow-[0_3px_0_#1E3A8A] flex items-center justify-center shrink-0">
                <LayoutGrid className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#FACC15]" />
              </div>
              <h3 className="text-sm sm:text-base lg:text-lg font-black italic uppercase tracking-wide truncate drop-shadow-[0_1px_0_rgba(15,23,42,0.1)]">
                <span className="text-[#0284C7]">ALL</span>{' '}
                <span className="text-[#9333EA]">FEATURES</span>{' '}
                <span className="hidden sm:inline text-[#F97316]">&amp; QUICK LINKS</span>
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white text-[9.5px] sm:text-[10.5px] font-black uppercase tracking-wider shrink-0">
                {quickLinks.length}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {!featuresExpanded && (
                <>
                  <button
                    type="button"
                    onClick={() => slideFeatures(-1)}
                    aria-label="Scroll features left"
                    className="h-7 w-7 sm:h-8 sm:w-8 rounded-full bg-white dark:bg-[#1e293b] border-2 border-[#2563EB] text-[#2563EB] dark:text-sky-300 flex items-center justify-center shadow-[0_2px_0_#1E3A8A] active:translate-y-[1px] active:shadow-none cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4 stroke-[2.8]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => slideFeatures(1)}
                    aria-label="Scroll features right"
                    className="h-7 w-7 sm:h-8 sm:w-8 rounded-full bg-white dark:bg-[#1e293b] border-2 border-[#2563EB] text-[#2563EB] dark:text-sky-300 flex items-center justify-center shadow-[0_2px_0_#1E3A8A] active:translate-y-[1px] active:shadow-none cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4 stroke-[2.8]" />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setFeaturesExpanded((v) => !v)}
                className="h-7 sm:h-8 px-3 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white shadow-[0_2px_0_#1E3A8A] sm:shadow-[0_3px_0_#1E3A8A] active:translate-y-[1px] active:shadow-none text-[10px] sm:text-[11px] font-black uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <span>{featuresExpanded ? 'Slider View' : 'View More'}</span>
                {featuresExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5 stroke-[2.8]" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 stroke-[2.8]" />
                )}
              </button>
            </div>
          </div>

          <div className="rounded-[20px] sm:rounded-[26px] bg-gradient-to-b from-[#F1F5F9] via-[#E8EEF5] to-[#DFE7F0] dark:from-[#1f2937] dark:via-[#162032] dark:to-[#0f172a] border-[3px] sm:border-[4px] border-b-[5px] sm:border-b-[7px] border-[#94A3B8] border-b-[#64748B] dark:border-[#38BDF8] shadow-[0_4px_0_#94A3B8,0_10px_20px_rgba(15,23,42,0.12),inset_0_2px_0_rgba(255,255,255,0.95)] p-2.5 sm:p-4">
            <div
              ref={featuresSliderRef}
              className={cn(
                featuresExpanded
                  ? 'grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-2 sm:gap-2.5 lg:gap-3'
                  : 'grid grid-flow-col grid-rows-2 auto-cols-[106px] sm:auto-cols-[126px] lg:auto-cols-[142px] gap-2 sm:gap-3 overflow-x-auto snap-x snap-mandatory pb-1.5 no-scrollbar'
              )}
            >
              {quickLinks.map((tile) => {
                const Icon = tile.icon;
                const shade = QUICK_LINK_CATEGORY_THEMES[tile.category];
                return (
                  <button
                    key={tile.target}
                    type="button"
                    onClick={() => setHomeScreen(tile.target)}
                    className={cn(
                      'group relative overflow-hidden snap-start w-full rounded-[16px] sm:rounded-[20px] border-2 border-b-[4px] sm:border-b-[5px] p-2 sm:p-2.5 lg:p-3 min-h-[96px] sm:min-h-[112px] lg:min-h-[122px] flex flex-col items-center justify-center gap-1.5 sm:gap-2 text-center transition-all duration-150 hover:-translate-y-0.5 active:translate-y-[2px] active:shadow-none cursor-pointer',
                      shade.cardBg
                    )}
                  >
                    {/* Soft silky glossy 3D sheen */}
                    <div className="pointer-events-none absolute inset-x-1.5 top-1 h-[36%] rounded-t-[12px] bg-gradient-to-b from-white/75 via-white/30 to-transparent" />

                    {/* Compact 3D raised icon emblem */}
                    <div
                      className={cn(
                        'relative z-10 w-10 h-10 sm:w-12 sm:h-12 lg:w-13 lg:h-13 rounded-[13px] sm:rounded-[16px] border-2 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform duration-150',
                        shade.iconPedestalBg
                      )}
                    >
                      <div className="pointer-events-none absolute inset-x-1 top-0.5 h-[42%] rounded-t-[10px] bg-gradient-to-b from-white/80 to-transparent" />
                      <Icon className={cn('relative z-10 w-5 h-5 sm:w-6 sm:h-6 stroke-[2.3]', shade.iconColor)} />
                    </div>

                    {/* Crisp Compact Title + Purpose on larger screens */}
                    <div className="relative z-10 w-full space-y-0.5 min-w-0">
                      <span
                        className={cn(
                          'block text-[10px] sm:text-[11px] lg:text-[12px] font-black uppercase tracking-[0.02em] leading-[1.18] line-clamp-2',
                          shade.titleColor
                        )}
                      >
                        {tile.label}
                      </span>
                      <span
                        className={cn(
                          'hidden sm:inline-block max-w-full truncate px-1.5 py-0.5 rounded-full border text-[8.5px] font-extrabold uppercase tracking-wider',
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
            {!featuresExpanded && (
              <p className="text-[9.5px] sm:text-[10px] font-bold text-slate-500 dark:text-slate-400 text-center pt-1 sm:hidden">
                ← Side swipe karein ya &ldquo;View More&rdquo; dabayein →
              </p>
            )}
          </div>
        </section>

        {/* 6. 5 BOLD 3D KPI BOXES ON A 3D PATTI */}
        <section className="rounded-[22px] sm:rounded-[28px] bg-gradient-to-b from-white via-[#F1F5F9] to-[#E2E8F0] dark:from-[#1e293b] dark:to-[#0f172a] border-[3px] sm:border-[4px] border-b-[6px] sm:border-b-[8px] border-[#0F172A] dark:border-[#38BDF8] shadow-[0_6px_0_#0F172A,0_12px_22px_rgba(15,23,42,0.18),inset_0_2px_0_rgba(255,255,255,0.95)] p-2.5 sm:p-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-4">
          {kpiCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.label}
                type="button"
                onClick={() => setHomeScreen(card.target)}
                className={cn(
                  'relative overflow-hidden rounded-[18px] sm:rounded-[22px] border-2 sm:border-[3px] border-b-[5px] sm:border-b-[7px] p-3 sm:p-5 text-left text-[#0F172A] dark:text-white hover:-translate-y-1 active:translate-y-[3px] active:shadow-none transition-all flex flex-col justify-between min-h-[104px] sm:min-h-[140px]',
                  card.gradient
                )}
              >
                <div className="flex items-start justify-between gap-1.5 sm:gap-2">
                  <div className="min-w-0">
                    <p className="text-[9.5px] sm:text-[11px] font-black uppercase tracking-[0.06em] sm:tracking-[0.08em] text-[#0F172A]/75 dark:text-slate-300 truncate">
                      {card.label}
                    </p>
                    <p className="text-lg sm:text-2xl lg:text-[26px] font-black font-mono tabular-nums tracking-tight mt-1 leading-none truncate text-[#0F172A] dark:text-white">
                      {card.value}
                    </p>
                  </div>
                  <div className={cn('w-7 h-7 sm:w-9 sm:h-9 rounded-full border-2 shadow-[0_2px_0_#1E3A8A] flex items-center justify-center shrink-0', card.iconBg)}>
                    <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.5]" />
                  </div>
                </div>

                <div className="pt-2 sm:pt-4">
                  <span className={cn('inline-block px-2 sm:px-3 py-0.5 sm:py-1 rounded-full text-[9px] sm:text-[10px] font-black uppercase tracking-wider shadow-[0_2px_0_#1E3A8A]', card.badgeBg)}>
                    {card.sub}
                  </span>
                </div>
              </button>
            );
          })}
        </section>

        {/* 7. ANALYTICS FILTER 3D PATTI BAR */}
        <section className="rounded-[24px] bg-gradient-to-b from-white via-[#F1F5F9] to-[#E2E8F0] dark:from-[#1e293b] dark:to-[#0f172a] border-[4px] border-b-[8px] border-[#0F172A] dark:border-[#38BDF8] shadow-[0_7px_0_#0F172A,0_14px_24px_rgba(15,23,42,0.18),inset_0_2px_0_rgba(255,255,255,0.95)] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] border-2 border-[#0F172A] shadow-[0_3px_0_#0F172A] flex items-center justify-center text-[#FACC15]">
              <Filter className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-black italic uppercase tracking-wide drop-shadow-[0_1px_0_rgba(15,23,42,0.1)]">
              <span className="text-[#0284C7]">ANALYTICS</span>{' '}
              <span className="text-[#9333EA]">FILTER</span>
            </h3>
          </div>

          <Select value={timeFilter} onValueChange={(v) => setTimeFilter(v as TimeFilter)}>
            <SelectTrigger className="w-44 h-10 rounded-full border-[3px] border-[#0F172A] dark:border-[#38BDF8] bg-white dark:bg-[#161b22] text-[#0F172A] dark:text-white shadow-[0_4px_0_#0F172A] font-black uppercase text-[11px] tracking-wider">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="rounded-[20px] border-[3px] border-b-[6px] border-[#0F172A] bg-white dark:bg-[#161b22] text-[#0F172A] dark:text-white">
              <SelectItem value="ALL_TIME" className="font-bold text-xs uppercase">ALL TIME</SelectItem>
              <SelectItem value="TODAY" className="font-bold text-xs uppercase">TODAY</SelectItem>
              <SelectItem value="THIS_MONTH" className="font-bold text-xs uppercase">THIS MONTH</SelectItem>
              <SelectItem value="THIS_YEAR" className="font-bold text-xs uppercase">THIS YEAR</SelectItem>
            </SelectContent>
          </Select>
        </section>

        {/* 8. REGIONAL HUB NETWORK (STORES / BRANCHES) ON BOLD 3D PATTI */}
        <section className="rounded-[28px] bg-gradient-to-b from-white via-[#F1F5F9] to-[#E2E8F0] dark:from-[#1e293b] dark:to-[#0f172a] border-[4px] border-b-[8px] border-[#0F172A] dark:border-[#38BDF8] shadow-[0_8px_0_#0F172A,0_16px_28px_rgba(15,23,42,0.2),inset_0_3px_0_rgba(255,255,255,0.95)] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3 pb-3 border-b-2 border-[#0F172A]/10 dark:border-white/10">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] border-2 border-[#0F172A] shadow-[0_3px_0_#0F172A] flex items-center justify-center text-[#FACC15]">
                <MapPin className="w-4 h-4" />
              </div>
              <span className="text-xs font-black uppercase tracking-[0.16em] text-[#1D4ED8] dark:text-blue-300">
                REGIONAL HUB NETWORK
              </span>
            </div>
            <button
              type="button"
              onClick={() => setHomeScreen('Settings')}
              className="px-3.5 py-1.5 rounded-full bg-white dark:bg-[#0f172a] border-2 border-[#0F172A] dark:border-[#38BDF8] shadow-[0_3px_0_#0F172A] text-[10px] font-black uppercase tracking-wider text-[#0F172A] dark:text-white hover:-translate-y-0.5 active:translate-y-[2px] active:shadow-none transition-all"
            >
              Manage Hubs →
            </button>
          </div>

          <div className="flex gap-4 overflow-x-auto pt-1 pb-3 no-scrollbar">
            {hubCards.map((hub) => (
              <button
                key={hub.id}
                type="button"
                onClick={() => setHomeScreen('Daily Report')}
                className="min-w-[240px] max-w-[270px] shrink-0 rounded-[22px] bg-gradient-to-b from-white via-[#EFF6FF] to-[#DBEAFE] dark:from-[#172540] dark:to-[#0f172a] border-[3px] border-[#1D4ED8] border-b-[7px] border-b-[#1E3A8A] shadow-[0_6px_0_#1E3A8A,0_12px_20px_rgba(29,78,216,0.2),inset_0_2px_0_rgba(255,255,255,0.95)] p-4 flex items-center gap-3.5 text-left hover:-translate-y-1.5 active:translate-y-[4px] active:shadow-none transition-all"
              >
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-b from-white to-[#EFF6FF] dark:from-[#0f172a] dark:to-[#1e293b] border-[3px] border-[#1D4ED8] shadow-[0_3px_0_#1E3A8A] flex items-center justify-center text-[#1D4ED8] dark:text-sky-400 shrink-0">
                  <Store className="w-5 h-5 stroke-[2.5]" />
                </div>
                <div className="min-w-0">
                  <p className="text-[9px] font-extrabold uppercase tracking-widest text-[#0F172A]/65 dark:text-slate-300">
                    HUB REVENUE
                  </p>
                  <p className="text-xs font-black uppercase text-[#0F172A] dark:text-white truncate mt-0.5">
                    {hub.name}
                  </p>
                  <p className="text-base font-black font-mono tabular-nums text-[#1D4ED8] dark:text-sky-300 mt-0.5">
                    {formatINR(hub.revenue)}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* 9. WORKFORCE CONTRIBUTION HUB (STAFF) ON BOLD 3D PATTI */}
        <section className="rounded-[28px] bg-gradient-to-b from-white via-[#F1F5F9] to-[#E2E8F0] dark:from-[#1e293b] dark:to-[#0f172a] border-[4px] border-b-[8px] border-[#0F172A] dark:border-[#FB7185] shadow-[0_8px_0_#0F172A,0_16px_28px_rgba(15,23,42,0.2),inset_0_3px_0_rgba(255,255,255,0.95)] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3 pb-3 border-b-2 border-[#0F172A]/10 dark:border-white/10">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] border-2 border-[#0F172A] shadow-[0_3px_0_#0F172A] flex items-center justify-center text-[#FACC15]">
                <Users className="w-4 h-4" />
              </div>
              <span className="text-xs font-black uppercase tracking-[0.16em] text-[#E11D48] dark:text-rose-300">
                WORKFORCE CONTRIBUTION HUB
              </span>
            </div>
            <button
              type="button"
              onClick={() => setHomeScreen('Staff Management')}
              className="px-3.5 py-1.5 rounded-full bg-white dark:bg-[#0f172a] border-2 border-[#0F172A] dark:border-[#FB7185] shadow-[0_3px_0_#0F172A] text-[10px] font-black uppercase tracking-wider text-[#0F172A] dark:text-white hover:-translate-y-0.5 active:translate-y-[2px] active:shadow-none transition-all"
            >
              Manage Staff →
            </button>
          </div>

          {staffCards.length > 0 ? (
            <div className="flex gap-4 overflow-x-auto pt-1 pb-3 no-scrollbar">
              {staffCards.map((member) => (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => setHomeScreen('Staff Management')}
                  className="min-w-[235px] max-w-[260px] shrink-0 rounded-[22px] bg-gradient-to-b from-white via-[#FFF1F2] to-[#FFE4E6] dark:from-[#2c1322] dark:to-[#1b0b15] border-[3px] border-[#E11D48] border-b-[7px] border-b-[#9F1239] shadow-[0_6px_0_#9F1239,0_12px_20px_rgba(225,29,72,0.2),inset_0_2px_0_rgba(255,255,255,0.95)] p-4 flex items-center gap-3.5 text-left hover:-translate-y-1.5 active:translate-y-[4px] active:shadow-none transition-all"
                >
                  <div className="w-11 h-11 rounded-full bg-[#059669] border-[3px] border-white shadow-[0_3px_0_#065F46] flex items-center justify-center text-white font-black text-base shrink-0">
                    {member.initial}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[9px] font-extrabold uppercase tracking-widest text-[#0F172A]/65 dark:text-slate-300">
                      CONTRIBUTION
                    </p>
                    <p className="text-xs font-black uppercase text-[#0F172A] dark:text-white truncate mt-0.5">
                      {member.name}
                    </p>
                    <p className="text-base font-black font-mono tabular-nums text-[#E11D48] dark:text-rose-300 mt-0.5">
                      {formatINR(member.contribution)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-[22px] bg-gradient-to-b from-white via-[#FFF1F2] to-[#FFE4E6] dark:from-[#2c1322] dark:to-[#1b0b15] border-[3px] border-[#E11D48] border-b-[7px] border-b-[#9F1239] shadow-[0_6px_0_#9F1239,0_10px_18px_rgba(225,29,72,0.16),inset_0_2px_0_rgba(255,255,255,0.95)] p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="text-left">
                <p className="text-xs font-black uppercase text-[#0F172A] dark:text-white">
                  No Staff Members Added Yet
                </p>
                <p className="text-xs text-[#0F172A]/75 dark:text-slate-300 mt-0.5">
                  Add your team members in Staff Management to track individual sales contribution here.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHomeScreen('Staff Management')}
                className="h-10 px-5 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] hover:brightness-105 text-white font-black uppercase text-[10px] tracking-wider border-2 border-[#0F172A] shadow-[0_4px_0_#0F172A] whitespace-nowrap shrink-0"
              >
                + Add Staff Member
              </button>
            </div>
          )}
        </section>

        {/* 10. LIFETIME ANALYTICS VAULT ON BOLD 3D PATTI */}
        <section className="rounded-[28px] bg-gradient-to-b from-white via-[#F1F5F9] to-[#E2E8F0] dark:from-[#1e293b] dark:to-[#0f172a] border-[4px] border-b-[8px] border-[#0F172A] dark:border-[#38BDF8] shadow-[0_8px_0_#0F172A,0_16px_28px_rgba(15,23,42,0.2),inset_0_3px_0_rgba(255,255,255,0.95)] p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5 text-left pb-3 border-b-2 border-[#0F172A]/10 dark:border-white/10">
            <div className="w-8 h-8 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] border-2 border-[#0F172A] shadow-[0_3px_0_#0F172A] flex items-center justify-center text-[#FACC15]">
              <Lock className="w-4 h-4" />
            </div>
            <h3 className="text-sm sm:text-base font-black italic uppercase tracking-wide drop-shadow-[0_1px_0_rgba(15,23,42,0.1)]">
              <span className="text-[#0284C7]">LIFETIME</span>{' '}
              <span className="text-[#9333EA]">ANALYTICS</span>{' '}
              <span className="text-[#F97316]">VAULT</span>
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
            {[
              {
                label: 'LIFETIME TURNOVER',
                value: formatINR(metrics.totalIncome),
                target: 'Finance',
                tone: 'bg-gradient-to-b from-white via-[#EFF6FF] to-[#DBEAFE] border-[#1D4ED8] border-b-[#1E3A8A] shadow-[0_6px_0_#1E3A8A,0_12px_20px_rgba(29,78,216,0.2),inset_0_2px_0_rgba(255,255,255,0.95)] dark:from-[#172540] dark:to-[#0f172a]',
                accent: 'text-[#1D4ED8] dark:text-sky-300',
              },
              {
                label: 'ANNUAL PERFORMANCE',
                value: formatINR(metrics.annualRevenue),
                target: 'Daily Report',
                tone: 'bg-gradient-to-b from-white via-[#ECFDF5] to-[#D1FAE5] border-[#059669] border-b-[#065F46] shadow-[0_6px_0_#065F46,0_12px_20px_rgba(5,150,105,0.2),inset_0_2px_0_rgba(255,255,255,0.95)] dark:from-[#0d261e] dark:to-[#071a14]',
                accent: 'text-[#059669] dark:text-emerald-300',
              },
              {
                label: 'WORKFORCE STRENGTH',
                value: `${metrics.staffCount} ACTIVE`,
                target: 'Staff Management',
                tone: 'bg-gradient-to-b from-white via-[#FFF1F2] to-[#FFE4E6] border-[#E11D48] border-b-[#9F1239] shadow-[0_6px_0_#9F1239,0_12px_20px_rgba(225,29,72,0.2),inset_0_2px_0_rgba(255,255,255,0.95)] dark:from-[#2c1322] dark:to-[#1b0b15]',
                accent: 'text-[#E11D48] dark:text-rose-300',
              },
              {
                label: 'NETWORK REACH',
                value: `${metrics.clientsCount} CLIENTS`,
                target: 'Client Book',
                tone: 'bg-gradient-to-b from-white via-[#FFFBEB] to-[#FEF3C7] border-[#D97706] border-b-[#92400E] shadow-[0_6px_0_#92400E,0_12px_20px_rgba(217,119,6,0.2),inset_0_2px_0_rgba(255,255,255,0.95)] dark:from-[#3a260e] dark:to-[#221608]',
                accent: 'text-[#B45309] dark:text-amber-300',
              },
            ].map((vault) => (
              <button
                key={vault.label}
                type="button"
                onClick={() => setHomeScreen(vault.target)}
                className={cn(
                  'rounded-[22px] border-[3px] border-b-[7px] p-5 text-left text-[#0F172A] dark:text-white hover:-translate-y-1.5 active:translate-y-[4px] active:shadow-none transition-all space-y-2',
                  vault.tone
                )}
              >
                <div className={cn('inline-flex items-center gap-1.5 text-[9.5px] font-extrabold uppercase tracking-[0.14em]', vault.accent)}>
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>SECURE DATA</span>
                </div>
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#0F172A]/75 dark:text-slate-300">
                  {vault.label}
                </p>
                <p className="text-xl sm:text-2xl font-black italic font-mono tabular-nums tracking-tight text-[#0F172A] dark:text-white">
                  {vault.value}
                </p>
              </button>
            ))}
          </div>
        </section>

        {/* 11. BOTTOM CTA 3D PATTI BANNER */}
        <section className="rounded-[28px] bg-gradient-to-b from-white via-[#EFF6FF] to-[#DBEAFE] dark:from-[#172540] dark:to-[#0f172a] border-[4px] border-b-[8px] border-[#0F172A] dark:border-[#38BDF8] px-6 sm:px-8 py-6 sm:py-7 text-[#0F172A] dark:text-white shadow-[0_8px_0_#0F172A,0_16px_28px_rgba(15,23,42,0.2),inset_0_3px_0_rgba(255,255,255,0.95)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="text-left space-y-1 max-w-xl">
            <h3 className="text-lg sm:text-xl font-black italic uppercase tracking-tight drop-shadow-[0_1px_0_rgba(15,23,42,0.1)]">
              <span className="text-[#0284C7]">ELEVATE</span>{' '}
              <span className="text-[#9333EA]">YOUR BUSINESS</span>{' '}
              <span className="text-[#F97316]">PROFILE</span>
            </h3>
            <p className="text-xs text-[#0F172A]/75 dark:text-slate-300 leading-relaxed">
              Complete your settings to unlock professional PDF invoices, custom branding, and seamless digital catalog sharing.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setHomeScreen('Settings')}
            className="h-11 px-6 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] hover:brightness-105 text-white font-black uppercase text-[11px] tracking-wider border-2 border-[#0F172A] shadow-[0_4px_0_#0F172A] transition-all whitespace-nowrap shrink-0"
          >
            CONFIGURE SETTINGS
          </button>
        </section>

        {/* 12. FOOTER TERMS & PRIVACY POLICY */}
        <footer className="pt-6 pb-4 border-t-2 border-[#2563EB]/15 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#0F172A]/70 dark:text-slate-400">
              {vendorBrand.hasVendorProfile
                ? `${storeTitle} © 2026`
                : `${storeTitle} · POWERED BY DIGITAL MY BUSINESS © 2026`}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] font-black uppercase tracking-wider text-[#0F172A]/70 dark:text-slate-400">
            <button
              type="button"
              onClick={() => setHomeScreen('Settings')}
              className="hover:text-[#2563EB] transition-colors"
            >
              Terms &amp; Conditions
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => setHomeScreen('Settings')}
              className="hover:text-[#2563EB] transition-colors"
            >
              Privacy Policy
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => setHomeScreen('Settings')}
              className="hover:text-[#2563EB] transition-colors"
            >
              Support
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}

