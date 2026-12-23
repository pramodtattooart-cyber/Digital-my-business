'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bot,
  Briefcase,
  Building2,
  Calendar,
  CalendarCheck,
  Check,
  CheckCircle2,
  CreditCard,
  Crown,
  FileText,
  Image as ImageIcon,
  KeyRound,
  Landmark,
  LayoutGrid,
  Loader2,
  Lock,
  Megaphone,
  MessageSquare,
  Package,
  Palette,
  Receipt,
  RefreshCw,
  Rocket,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Store,
  UserCheck,
  Users,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { useFirebase, useUser } from '@/firebase';
import {
  DEFAULT_SUBSCRIPTION_PLANS,
  useAppState,
  type SubscriptionPlan,
  type VendorSubscription,
} from '@/context/app-state-provider';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { getStoredReferralCode, syncVendorProfileClient } from '@/lib/referral-client';

type ModuleCategory = 'all' | 'core' | 'ai';

interface PlatformModule {
  name: string;
  target: string;
  category: 'core' | 'ai';
  limited?: boolean;
  icon: React.ComponentType<{ className?: string }>;
}

interface BillingInvoice {
  id: string;
  invoiceNumber: string;
  planId: string;
  planTitle: string;
  amount: number;
  durationDays: number;
  paymentMethod: string;
  autoRenew: boolean;
  status: 'Paid' | 'Trial Active';
  issuedAt: string;
  renewalDate: string;
}

const LOCAL_BILLING_KEY = 'dmb_subscription_invoices_v1';

const PLATFORM_MODULES: PlatformModule[] = [
  { name: 'Overview', target: 'Home', category: 'core', icon: LayoutGrid },
  { name: 'Job Portal', target: 'Job House', category: 'core', icon: Briefcase },
  { name: 'Outgoing Booking', target: 'Booking', category: 'core', icon: Calendar },
  { name: 'Profile Settings', target: 'Profile', category: 'core', icon: Settings },
  { name: 'All Bookings', target: 'Appointments', category: 'core', icon: CalendarCheck },
  { name: 'Catalog', target: 'My Catalogue', category: 'core', icon: Package },
  { name: 'Live Shop', target: 'Catalog', category: 'core', icon: Store },
  { name: 'Bill Book', target: 'Bill Book', category: 'core', icon: Receipt },
  { name: 'Wallet', target: 'Wallet', category: 'core', icon: Wallet },
  { name: 'Finance', target: 'Finance', category: 'core', icon: Landmark },
  { name: 'Reports', target: 'Daily Report', category: 'core', icon: BarChart3 },
  { name: 'Purchases', target: 'Purchase Register', category: 'core', icon: ShoppingCart },
  { name: 'Clients', target: 'Client Book', category: 'core', icon: Users },
  { name: 'My Staff', target: 'Staff Management', category: 'core', icon: UserCheck },
  { name: 'Services', target: 'Service Book', category: 'core', icon: Wrench },
  { name: 'Change Password', target: 'Settings', category: 'core', icon: KeyRound },
  { name: 'AI Design', target: 'AI Design Studio', category: 'ai', icon: Palette },
  { name: 'Digital Album', target: 'Digital Album', category: 'core', icon: ImageIcon },
  { name: 'AI Agent', target: 'Supreme AI Assistant', category: 'ai', icon: Sparkles },
  { name: 'Chat', target: 'Chat', category: 'core', icon: MessageSquare },
  { name: 'AI Chat Model', target: 'Supreme AI Assistant', category: 'ai', limited: true, icon: Bot },
  { name: 'Social Auto Post', target: 'Multi Social Media Post', category: 'ai', limited: true, icon: Share2 },
  { name: 'Ads & Promotions', target: 'Promotion Hub', category: 'core', icon: Megaphone },
  { name: 'Business Hub', target: 'Business Hub', category: 'core', icon: Building2 },
];

const COMPARISON_ROWS: Array<[string, string, string, string]> = [
  ['All Standard Modules', 'Full', 'Full', 'Full'],
  ['AI Chat Model', 'Limited', 'Add-on', 'Limited'],
  ['Social Auto Post', 'Limited', 'Add-on', 'Limited'],
  ['AI Design', 'Full', 'Full', 'Full'],
  ['AI Agent', 'Full', 'Full', 'Full'],
  ['Booking & Catalog', 'Full', 'Full', 'Full'],
  ['Bill Book & Finance', 'Full', 'Full', 'Full'],
  ['Reports & Staff', 'Full', 'Full', 'Full'],
  ['Duration', '7 Days', '365 Days', '365 Days'],
];

const NAV_ITEMS: Array<{ label: string; id: string }> = [
  { label: 'PLANS', id: 'plans' },
  { label: 'ALL FEATURES', id: 'features' },
  { label: 'AI LIMITS', id: 'usage' },
  { label: 'COMPARISON', id: 'comparison' },
  { label: 'BILLING', id: 'billing' },
];

const USAGE_PREVIEW_BY_TIER: Record<
  'blue' | 'purple' | 'gold',
  Array<{ name: string; total: number; used: number; unit: string }>
> = {
  gold: [
    { name: 'AI Chat Messages', total: 100, used: 45, unit: '/ month' },
    { name: 'Social Media Posts', total: 30, used: 18, unit: '/ month' },
    { name: 'AI Content Generation', total: 50, used: 15, unit: '/ month' },
    { name: 'AI Image Generation', total: 30, used: 6, unit: '/ month' },
  ],
  blue: [
    { name: 'AI Chat Messages', total: 40, used: 16, unit: '/ 7 days' },
    { name: 'Social Media Posts', total: 10, used: 4, unit: '/ 7 days' },
    { name: 'AI Content Generation', total: 20, used: 7, unit: '/ 7 days' },
    { name: 'AI Image Generation', total: 10, used: 3, unit: '/ 7 days' },
  ],
  purple: [
    { name: 'AI Chat Messages', total: 0, used: 0, unit: 'Add-on' },
    { name: 'Social Media Posts', total: 0, used: 0, unit: 'Add-on' },
    { name: 'AI Content Generation', total: 25, used: 9, unit: '/ month' },
    { name: 'AI Image Generation', total: 15, used: 4, unit: '/ month' },
  ],
};

function formatDateReadable(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export interface ProVersionPageProps {
  standalone?: boolean;
  onBack?: () => void;
}

export default function ProVersionPage({ standalone = false, onBack }: ProVersionPageProps) {
  const { toast } = useToast();
  const { firestore } = useFirebase();
  const { user } = useUser();
  const {
    vendorSubscription,
    setVendorSubscription,
    subscriptionPlans,
    setHomeScreen,
    businessDetails,
    walletBalance,
  } = useAppState();

  const plans = subscriptionPlans?.length ? subscriptionPlans : DEFAULT_SUBSCRIPTION_PLANS;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [activeSection, setActiveSection] = useState<string>('plans');
  const [moduleFilter, setModuleFilter] = useState<ModuleCategory>('all');
  const [moduleQuery, setModuleQuery] = useState('');
  const [usageTierPreview, setUsageTierPreview] = useState<'blue' | 'purple' | 'gold'>('gold');

  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [autoRenewEnabled, setAutoRenewEnabled] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<'upi_autopay' | 'card_netbanking' | 'wallet'>(
    'upi_autopay'
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const [completedReceipt, setCompletedReceipt] = useState<BillingInvoice | null>(null);
  const [invoices, setInvoices] = useState<BillingInvoice[]>([]);

  // Load saved membership invoice history from localStorage & Firestore
  useEffect(() => {
    let cancelled = false;

    const loadLocalInvoices = (): BillingInvoice[] => {
      try {
        if (typeof window === 'undefined') return [];
        const raw = window.localStorage.getItem(LOCAL_BILLING_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    };

    const localItems = loadLocalInvoices();
    setInvoices(localItems);

    const loadCloudInvoices = async () => {
      if (!firestore || !user?.uid) return;
      try {
        const snap = await getDoc(doc(firestore, 'users', user.uid, 'config', 'subscription_billing'));
        if (!cancelled && snap.exists()) {
          const data = snap.data();
          if (Array.isArray(data.invoices)) {
            const mergedMap = new Map<string, BillingInvoice>();
            [...data.invoices, ...localItems].forEach((inv: BillingInvoice) => {
              if (inv?.id) mergedMap.set(inv.id, inv);
            });
            const merged = Array.from(mergedMap.values()).sort(
              (a, b) => new Date(b.issuedAt).getTime() - new Date(a.issuedAt).getTime()
            );
            setInvoices(merged);
          }
        }
      } catch {
        // Keep local history silently
      }
    };

    loadCloudInvoices();
    return () => {
      cancelled = true;
    };
  }, [firestore, user?.uid]);

  // Sync usage preview tab with user's active plan if subscribed
  useEffect(() => {
    if (!vendorSubscription?.planId) return;
    const matched = plans.find((p) => p.id === vendorSubscription.planId);
    if (matched) {
      setUsageTierPreview(matched.color);
    }
  }, [vendorSubscription?.planId, plans]);

  const scrollToSection = (id: string) => {
    setActiveSection(id);
    const el = document.getElementById(`dmb-sub-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const filteredModules = useMemo(() => {
    const q = moduleQuery.trim().toLowerCase();
    return PLATFORM_MODULES.filter((mod) => {
      if (moduleFilter !== 'all' && mod.category !== moduleFilter) return false;
      if (q && !mod.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [moduleFilter, moduleQuery]);

  const openPlanModal = (plan: SubscriptionPlan) => {
    setSelectedPlan(plan);
    setAgreed(false);
    setAutoRenewEnabled(Boolean(plan.isRecurring));
    setPaymentMethod('upi_autopay');
    setCompletedReceipt(null);
  };

  const handleCloseModal = () => {
    if (isProcessing) return;
    setSelectedPlan(null);
    setCompletedReceipt(null);
    setAgreed(false);
  };

  const handleModuleClick = (mod: PlatformModule) => {
    if (standalone) {
      toast({
        title: mod.name,
        description: mod.limited
          ? 'Included with monthly usage limits in Testing & Ultimate AI plans.'
          : 'Included in your Digital My Business vendor workspace.',
      });
      return;
    }
    setHomeScreen(mod.target);
  };

  const handleConfirmMembership = async () => {
    if (!selectedPlan || !agreed) return;
    setIsProcessing(true);

    const now = new Date();
    const expiry = new Date(now.getTime() + selectedPlan.durationDays * 24 * 60 * 60 * 1000);
    const amount = selectedPlan.offerPrice ?? selectedPlan.price;
    const invoiceNumber = `DMB-${now.getFullYear()}-${String(Math.floor(100000 + Math.random() * 900000))}`;
    const methodLabel =
      paymentMethod === 'upi_autopay'
        ? 'UPI AutoPay / E-Mandate'
        : paymentMethod === 'card_netbanking'
        ? 'Card / NetBanking'
        : 'Vendor Wallet Balance';

    const newSub: VendorSubscription = {
      planId: selectedPlan.id,
      planName: selectedPlan.name,
      planTitle: selectedPlan.title,
      status: selectedPlan.isTrial ? 'TRIAL' : 'ACTIVE',
      startDate: now.toISOString(),
      expiryDate: expiry.toISOString(),
      nextBillingDate: expiry.toISOString(),
      autoRenew: autoRenewEnabled,
      amount,
      durationDays: selectedPlan.durationDays,
      paymentMethod: methodLabel,
      invoiceNumber,
    };

    const newInvoice: BillingInvoice = {
      id: `inv_${Date.now()}`,
      invoiceNumber,
      planId: selectedPlan.id,
      planTitle: `${selectedPlan.title} (${selectedPlan.durationLabel})`,
      amount,
      durationDays: selectedPlan.durationDays,
      paymentMethod: methodLabel,
      autoRenew: autoRenewEnabled,
      status: selectedPlan.isTrial ? 'Trial Active' : 'Paid',
      issuedAt: now.toISOString(),
      renewalDate: expiry.toISOString(),
    };

    const updatedInvoices = [newInvoice, ...invoices].slice(0, 30);

    try {
      // Persist to localStorage immediately for instant UI & offline/guest parity
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(LOCAL_BILLING_KEY, JSON.stringify(updatedInvoices));
      }

      // Persist to Firestore when authenticated with Firebase
      if (firestore && user?.uid) {
        await updateDoc(doc(firestore, 'users', user.uid), {
          subscription: {
            ...newSub,
            updatedAt: serverTimestamp(),
          },
          updatedAt: serverTimestamp(),
        }).catch(async () => {
          await setDoc(
            doc(firestore, 'users', user.uid),
            {
              uid: user.uid,
              subscription: {
                ...newSub,
                updatedAt: serverTimestamp(),
              },
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        });

        await setDoc(
          doc(firestore, 'users', user.uid, 'config', 'subscription_billing'),
          {
            title: 'Subscription Billing History',
            status: newSub.status,
            invoices: updatedInvoices,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ).catch(() => {});

        // Automatically synchronize subscription purchase/renewal to linked Agent & JobConnect Pro
        try {
          const userSnap = await getDoc(doc(firestore, 'users', user.uid));
          const userData = userSnap.exists() ? (userSnap.data() as any) : null;
          const refId = String(userData?.agentReferralId || userData?.referralId || getStoredReferralCode() || '').trim();
          if (refId) {
            const biz = userData?.businessDetails || {};
            void syncVendorProfileClient(user, {
              externalVendorId: user.uid,
              referralId: refId,
              eventType: 'subscription_updated',
              vendorName: biz.ownerName || userData?.displayName || user.displayName || '',
              shopName: biz.name || '',
              mobile: biz.phone || userData?.phoneNumber || '',
              email: biz.email || userData?.email || user.email || '',
              category: biz.category || biz.businessType || '',
              photoUrl: biz.logo || userData?.photoURL || user.photoURL || '',
              address: biz.address || '',
              city: biz.city || '',
              state: biz.state || '',
              pincode: biz.pincode || '',
              hasSubscription: !selectedPlan.isTrial,
              subscriptionStatus: selectedPlan.isTrial ? 'trial' : 'subscribed',
              subscriptionPlan: selectedPlan.name,
              subscriptionAmount: amount,
              paymentStatus: selectedPlan.isTrial ? 'trial' : 'paid',
              subscriptionStartDate: now.toISOString(),
              subscriptionExpiryDate: expiry.toISOString(),
              lastUpdatedDate: now.toISOString(),
            });
          }
        } catch (syncErr) {
          console.error('Subscription referral sync deferred:', syncErr);
        }
      }

      setVendorSubscription(newSub);
      setInvoices(updatedInvoices);
      setUsageTierPreview(selectedPlan.color);
      setCompletedReceipt(newInvoice);

      toast({
        title: `${selectedPlan.title} Activated`,
        description: `Valid for ${selectedPlan.durationLabel} until ${formatDateReadable(expiry.toISOString())}.`,
      });
    } catch (err) {
      console.error('Subscription activation error:', err);
      toast({
        variant: 'destructive',
        title: 'Activation Failed',
        description: 'Could not save membership details right now. Please try again.',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const activeSub =
    vendorSubscription && (vendorSubscription.status === 'ACTIVE' || vendorSubscription.status === 'TRIAL')
      ? vendorSubscription
      : null;

  const usageMeters = USAGE_PREVIEW_BY_TIER[usageTierPreview];

  const [renewalDateForSelected, setRenewalDateForSelected] = useState('');

  useEffect(() => {
    if (!selectedPlan) {
      setRenewalDateForSelected('');
      return;
    }
    const d = new Date(Date.now() + selectedPlan.durationDays * 24 * 60 * 60 * 1000);
    setRenewalDateForSelected(formatDateReadable(d.toISOString()));
  }, [selectedPlan]);

  return (
    <div
      ref={containerRef}
      className="h-full w-full overflow-y-auto bg-slate-50 text-slate-900 dark:bg-[#090d16] dark:text-slate-100"
    >
      {/* HERO SECTION */}
      <header className="relative overflow-hidden border-b border-slate-200/80 bg-[#0b1120] text-white dark:border-slate-800">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(99,102,241,0.28),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(14,165,233,0.18),transparent_50%)]"
        />

        <div className="relative mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
          {/* Top Brand & Back Row */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
            <div className="flex items-center gap-3">
              {!standalone ? (
                <button
                  type="button"
                  onClick={() => (onBack ? onBack() : setHomeScreen('Home'))}
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3.5 text-sm font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Workspace
                </button>
              ) : null}
              <div>
                <div className="text-sm font-bold tracking-wider text-white">
                  DIGITAL MY BUSINESS
                </div>
                <p className="text-xs text-slate-400">
                  Smart Vendor Management Platform
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-300">
              <span className="hidden sm:inline">
                {businessDetails?.name || 'Vendor Account'}
              </span>
              {activeSub ? (
                <button
                  type="button"
                  onClick={() => scrollToSection('billing')}
                  className="inline-flex items-center gap-2 rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/25 whitespace-nowrap shrink-0"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  {activeSub.planTitle || activeSub.planName} · Valid till{' '}
                  {formatDateReadable(activeSub.expiryDate)}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => scrollToSection('plans')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-500 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-400 whitespace-nowrap shrink-0"
                >
                  View Plans
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Hero Copy */}
          <div className="grid grid-cols-1 items-end gap-8 pt-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-8">
              <p className="text-xs font-semibold tracking-widest text-indigo-300">
                YOUR BUSINESS. YOUR GROWTH.
              </p>
              <h1 className="max-w-2xl text-balance text-3xl font-bold tracking-tight text-white sm:text-5xl sm:leading-[1.1]">
                Unlock Your{' '}
                <span className="bg-gradient-to-r from-sky-300 via-indigo-300 to-amber-200 bg-clip-text text-transparent">
                  Business Power.
                </span>
              </h1>
              <p className="max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
                Booking, Billing, Catalog, AI और Social Media सभी सुविधाएं एक ही प्लेटफॉर्म पर।
              </p>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 text-sm font-medium text-slate-300">
                <span>24+ Modules</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>3 Membership Plans</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>Smart Usage Control</span>
              </div>
            </div>

            {/* Active Plan Summary Card (if active) OR Quick Price Range */}
            <div className="lg:col-span-4">
              {activeSub ? (
                <div className="rounded-xl border border-white/15 bg-white/[0.06] p-5 backdrop-blur-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-emerald-300">
                      Active Membership
                    </span>
                    <span className="text-xs font-mono text-slate-300 tabular-nums">
                      {activeSub.invoiceNumber || 'VERIFIED'}
                    </span>
                  </div>
                  <div className="mt-2 text-xl font-bold text-white">
                    {activeSub.planTitle || activeSub.planName}
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-3 border-t border-white/10 pt-3 text-xs">
                    <div>
                      <div className="text-slate-400">Valid Until</div>
                      <div className="mt-0.5 font-semibold text-white tabular-nums">
                        {formatDateReadable(activeSub.expiryDate)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Auto-Renewal</div>
                      <div className="mt-0.5 font-semibold text-white">
                        {activeSub.autoRenew ? 'Mandate Active' : 'Manual Renewal'}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-white/15 bg-white/[0.05] p-5">
                  <p className="text-xs font-medium text-slate-400">
                    Transparent Indian Pricing
                  </p>
                  <div className="mt-1.5 flex items-baseline gap-2">
                    <span className="text-2xl font-bold text-white tabular-nums">₹99</span>
                    <span className="text-xs text-slate-400">7-day full access trial</span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">
                    Start with a 7-day all-access trial or save with Annual Premium (₹2,999) and Ultimate AI (₹9,999).
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* STICKY SECTION NAVIGATION */}
      <nav
        aria-label="Subscription sections"
        className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-[#0d1322]/95"
      >
        <div className="mx-auto flex max-w-6xl items-center gap-1.5 overflow-x-auto px-5 py-2.5 sm:px-8">
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className={cn(
                  'rounded-lg px-3.5 py-2 text-xs font-semibold tracking-wide transition-colors whitespace-nowrap shrink-0',
                  isActive
                    ? 'bg-slate-900 text-white dark:bg-indigo-500 dark:text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* MAIN CONTENT */}
      <main className="mx-auto max-w-6xl space-y-14 px-5 py-10 sm:px-8 sm:py-14">
        {/* SECTION 1: THREE MEMBERSHIP PLANS */}
        <section id="dmb-sub-plans" className="scroll-mt-20 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                Choose Your Membership
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Choose the perfect membership for your business.
              </p>
            </div>
            <span className="text-xs font-semibold tracking-wider text-slate-500 dark:text-slate-400">
              3 PLANS AVAILABLE
            </span>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {plans.map((plan, index) => {
              const isCurrent = activeSub?.planId === plan.id;
              const isPopular = plan.color === 'purple';
              const isGold = plan.color === 'gold';

              const themeStyles =
                plan.color === 'blue'
                  ? {
                      card: 'border-sky-200 bg-white dark:border-sky-500/30 dark:bg-[#0f172a]',
                      accentText: 'text-sky-600 dark:text-sky-400',
                      checkBg: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300',
                      button:
                        'bg-sky-600 text-white hover:bg-sky-700 focus-visible:ring-sky-500',
                      topBar: 'bg-sky-500',
                    }
                  : isPopular
                  ? {
                      card: 'border-indigo-300 bg-white shadow-lg shadow-indigo-500/10 dark:border-indigo-500/50 dark:bg-[#11182d]',
                      accentText: 'text-indigo-600 dark:text-indigo-400',
                      checkBg: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300',
                      button:
                        'bg-indigo-600 text-white hover:bg-indigo-700 focus-visible:ring-indigo-500',
                      topBar: 'bg-indigo-600',
                    }
                  : {
                      card: 'border-amber-300 bg-white dark:border-amber-500/40 dark:bg-[#14141d]',
                      accentText: 'text-amber-700 dark:text-amber-400',
                      checkBg: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
                      button:
                        'bg-amber-500 text-slate-950 hover:bg-amber-400 focus-visible:ring-amber-500',
                      topBar: 'bg-amber-500',
                    };

              return (
                <article
                  key={plan.id}
                  className={cn(
                    'relative flex flex-col overflow-hidden rounded-2xl border transition-transform duration-200 hover:-translate-y-0.5',
                    themeStyles.card
                  )}
                >
                  <div className={cn('h-1.5 w-full', themeStyles.topBar)} />

                  <div className="flex flex-1 flex-col p-6">
                    {/* Plan Kicker & Current Status */}
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                      <span className={cn('inline-flex items-center gap-1.5', themeStyles.accentText)}>
                        {index === 0 ? (
                          <Rocket className="h-3.5 w-3.5" />
                        ) : index === 1 ? (
                          <Sparkles className="h-3.5 w-3.5" />
                        ) : (
                          <Crown className="h-3.5 w-3.5" />
                        )}
                        {plan.badge}
                      </span>
                      {isCurrent ? (
                        <span className="text-emerald-600 dark:text-emerald-400">
                          Current Plan
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-3">
                      <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                        {plan.title}
                      </h3>
                      <p className="mt-0.5 text-xs font-medium tracking-wide text-slate-500 dark:text-slate-400">
                        {plan.name}
                      </p>
                    </div>

                    {/* Price & Duration */}
                    <div className="mt-5 border-y border-slate-200/80 py-5 dark:border-slate-800">
                      <div className="flex items-baseline gap-2">
                        <span className="text-4xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-white">
                          {plan.priceLabel}
                        </span>
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          / {plan.durationLabel}
                        </span>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {plan.durationLabel.toUpperCase()} ACCESS
                        </span>
                        <span className={cn('font-semibold', themeStyles.accentText)}>
                          {plan.accessLabel}
                        </span>
                      </div>
                    </div>

                    {/* Feature List */}
                    <ul className="mt-5 flex-1 space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                      {plan.features.map((feature) => {
                        const isAddOn = feature.toLowerCase().includes('add-on');
                        return (
                          <li key={feature} className="flex items-start gap-2.5">
                            <span
                              className={cn(
                                'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md',
                                isAddOn
                                  ? 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                                  : themeStyles.checkBg
                              )}
                            >
                              <Check className="h-3.5 w-3.5" />
                            </span>
                            <span className={cn(isAddOn && 'text-slate-500 dark:text-slate-400')}>
                              {feature}
                            </span>
                          </li>
                        );
                      })}
                    </ul>

                    {/* Action CTA */}
                    <button
                      type="button"
                      onClick={() => openPlanModal(plan)}
                      className={cn(
                        'mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 whitespace-nowrap',
                        themeStyles.button
                      )}
                    >
                      {isCurrent ? 'RENEW / MANAGE PLAN' : plan.ctaLabel}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* SECTION 2: ALL 24+ PLATFORM FEATURES */}
        <section
          id="dmb-sub-features"
          className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0f172a] sm:p-8"
        >
          <div className="flex flex-col gap-4 border-b border-slate-200/80 pb-6 dark:border-slate-800 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                Explore All Platform Features
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                All 24+ business modules available according to membership rules. Click any module to open it.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={moduleQuery}
                  onChange={(e) => setModuleQuery(e.target.value)}
                  placeholder="Search module..."
                  className="h-10 w-48 rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white sm:w-56"
                />
              </div>

              <div className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-900">
                {(
                  [
                    ['all', 'All 24'],
                    ['core', 'Core Business'],
                    ['ai', 'AI & Social'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setModuleFilter(key)}
                    className={cn(
                      'rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap',
                      moduleFilter === key
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredModules.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              No modules match &ldquo;{moduleQuery}&rdquo;.{' '}
              <button
                type="button"
                onClick={() => {
                  setModuleQuery('');
                  setModuleFilter('all');
                }}
                className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                Reset filter
              </button>
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {filteredModules.map((mod) => {
                const Icon = mod.icon;
                return (
                  <button
                    key={mod.name}
                    type="button"
                    onClick={() => handleModuleClick(mod)}
                    className="group flex flex-col items-start rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-left transition-colors hover:border-indigo-300 hover:bg-indigo-50/50 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/10"
                  >
                    <div
                      className={cn(
                        'flex h-9 w-9 items-center justify-center rounded-lg border transition-colors',
                        mod.limited
                          ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300'
                          : 'border-slate-200 bg-white text-slate-700 group-hover:border-indigo-200 group-hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:group-hover:text-indigo-300'
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <span className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                      {mod.name}
                    </span>
                    <span
                      className={cn(
                        'mt-1 text-xs font-medium',
                        mod.limited
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      )}
                    >
                      {mod.limited ? 'Usage Limited' : 'Available'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* SECTION 3: PREMIUM AI FEATURES (ADD-ONS) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0f172a] sm:p-8">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
              Premium AI Features
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              AI and social capabilities with transparent monthly usage limits.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="flex flex-col justify-between rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-6 dark:border-indigo-500/25 dark:bg-indigo-500/[0.06]">
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white">
                  <Bot className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
                  AI Chat Model
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Smart business assistant, AI conversations, content writing and business support.
                </p>
              </div>
              <div className="mt-5 border-t border-indigo-200/60 pt-4 text-xs font-semibold text-indigo-700 dark:border-indigo-500/20 dark:text-indigo-300">
                ₹99 Trial &amp; ₹9,999: Included with limit · ₹2,999: Separate Add-on
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-sky-200/80 bg-sky-50/40 p-6 dark:border-sky-500/25 dark:bg-sky-500/[0.06]">
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-600 text-white">
                  <Share2 className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
                  Social Media Auto Post
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Social account connection, scheduled publishing and posting history.
                </p>
              </div>
              <div className="mt-5 border-t border-sky-200/60 pt-4 text-xs font-semibold text-sky-700 dark:border-sky-500/20 dark:text-sky-300">
                ₹99 Trial &amp; ₹9,999: Included with limit · ₹2,999: Separate Add-on
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: AI & SOCIAL USAGE CONTROL */}
        <section
          id="dmb-sub-usage"
          className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0f172a] sm:p-8"
        >
          <div className="flex flex-col gap-4 border-b border-slate-200/80 pb-6 dark:border-slate-800 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                AI &amp; Social Usage Control
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Example quotas per tier. Admin can configure actual limits anytime.
              </p>
            </div>

            <div className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-900">
              {(
                [
                  ['blue', 'Testing ₹99'],
                  ['purple', 'Premium ₹2,999'],
                  ['gold', 'Ultimate ₹9,999'],
                ] as const
              ).map(([tier, label]) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setUsageTierPreview(tier)}
                  className={cn(
                    'rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap',
                    usageTierPreview === tier
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {usageMeters.map((item) => {
              const isAddOnOnly = item.total === 0;
              const pct = isAddOnOnly ? 0 : Math.min(100, Math.round((item.used / item.total) * 100));
              const remaining = Math.max(0, item.total - item.used);
              return (
                <div
                  key={item.name}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-900/60"
                >
                  <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    {item.name}
                  </div>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span className="text-3xl font-bold text-slate-900 tabular-nums dark:text-white">
                      {isAddOnOnly ? 'Add-on' : item.total}
                    </span>
                    {!isAddOnOnly ? (
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {item.unit}
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all duration-300',
                        usageTierPreview === 'blue'
                          ? 'bg-sky-500'
                          : usageTierPreview === 'purple'
                          ? 'bg-indigo-500'
                          : 'bg-amber-500'
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="mt-2.5 text-xs text-slate-600 tabular-nums dark:text-slate-400">
                    {isAddOnOnly
                      ? 'Available as optional add-on pack'
                      : `${item.used} used · ${remaining} remaining`}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* SECTION 5: COMPLETE PLAN COMPARISON */}
        <section
          id="dmb-sub-comparison"
          className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0f172a] sm:p-8"
        >
          <div className="mb-6">
            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
              Complete Plan Comparison
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Side-by-side breakdown of modules, limits, and validity across all three tiers.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800">
                  <th className="py-3.5 pr-4 font-semibold text-slate-700 dark:text-slate-300">
                    Features
                  </th>
                  <th className="px-4 py-3.5 font-bold text-sky-700 tabular-nums dark:text-sky-400">
                    ₹99 · Testing
                  </th>
                  <th className="px-4 py-3.5 font-bold text-indigo-700 tabular-nums dark:text-indigo-400">
                    ₹2,999 · Premium
                  </th>
                  <th className="px-4 py-3.5 font-bold text-amber-700 tabular-nums dark:text-amber-400">
                    ₹9,999 · Ultimate AI
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                {COMPARISON_ROWS.map((row) => (
                  <tr
                    key={row[0]}
                    className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td className="py-3.5 pr-4 font-medium text-slate-900 dark:text-slate-100">
                      {row[0]}
                    </td>
                    {row.slice(1).map((cell, colIdx) => (
                      <td
                        key={colIdx}
                        className={cn(
                          'px-4 py-3.5 font-medium tabular-nums',
                          cell === 'Full'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : cell === 'Limited'
                            ? 'text-amber-700 dark:text-amber-400'
                            : cell === 'Add-on'
                            ? 'text-slate-500 dark:text-slate-400'
                            : 'text-slate-900 dark:text-slate-200'
                        )}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* SECTION 6: SECURE PAYMENT, AUTO RENEWAL & INVOICE HISTORY */}
        <section
          id="dmb-sub-billing"
          className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0f172a] sm:p-8"
        >
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
              Secure Payment &amp; Auto Renewal
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Transparent billing, mandate control, and instant downloadable membership invoices.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Lock, title: 'Secure Payment Gateway', desc: 'Encrypted UPI, card & netbanking checkout' },
              { icon: RefreshCw, title: 'UPI AutoPay / E-Mandate', desc: 'Cancel or pause auto-renewal anytime' },
              { icon: Calendar, title: 'Renewal Reminder', desc: 'Pre-debit alert before every renewal date' },
              { icon: FileText, title: 'Invoices & Payment History', desc: 'GST-ready membership billing records' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/60"
                >
                  <Icon className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                  <div className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                    {item.title}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Transparent Mandate Disclosure */}
          <div className="mt-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-sm text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <p className="leading-relaxed">
              <strong className="font-semibold">Important:</strong> Exact renewal amount and renewal date are always displayed clearly before obtaining customer authorization. No renewal charge is ever processed without a valid customer mandate.
            </p>
          </div>

          {/* Live Payment History */}
          <div className="mt-8 border-t border-slate-200/80 pt-6 dark:border-slate-800">
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Invoices &amp; Payment History
              </h3>
              <span className="text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
                {invoices.length} {invoices.length === 1 ? 'record' : 'records'}
              </span>
            </div>

            {invoices.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-6 text-center dark:border-slate-700 dark:bg-slate-900/40">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  No membership invoices yet.
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Select any membership plan above to activate access and generate your first invoice.
                </p>
                <button
                  type="button"
                  onClick={() => scrollToSection('plans')}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                >
                  Choose a Plan
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[600px] border-collapse text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      <th className="py-2.5 pr-4 font-semibold">Invoice No.</th>
                      <th className="px-3 py-2.5 font-semibold">Plan</th>
                      <th className="px-3 py-2.5 font-semibold">Payment Method</th>
                      <th className="px-3 py-2.5 font-semibold">Renewal Date</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Amount</th>
                      <th className="pl-3 py-2.5 text-right font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                    {invoices.map((inv) => (
                      <tr key={inv.id}>
                        <td className="py-3 pr-4 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {inv.invoiceNumber}
                        </td>
                        <td className="px-3 py-3 font-medium text-slate-800 dark:text-slate-200">
                          {inv.planTitle}
                        </td>
                        <td className="px-3 py-3 text-slate-600 dark:text-slate-400">
                          {inv.paymentMethod}
                        </td>
                        <td className="px-3 py-3 text-slate-600 tabular-nums dark:text-slate-400">
                          {formatDateReadable(inv.renewalDate)}
                        </td>
                        <td className="px-3 py-3 text-right font-semibold text-slate-900 tabular-nums dark:text-white">
                          ₹{inv.amount.toLocaleString('en-IN')}
                        </td>
                        <td className="pl-3 py-3 text-right font-semibold text-emerald-700 dark:text-emerald-400">
                          {inv.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-slate-200 bg-white py-8 text-center dark:border-slate-800 dark:bg-[#0b1120]">
        <div className="mx-auto max-w-6xl px-5">
          <div className="text-base font-bold tracking-wide text-slate-900 dark:text-white">
            DIGITAL MY BUSINESS
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Membership · Terms &amp; Conditions · Privacy · Support
          </p>
        </div>
      </footer>

      {/* MEMBERSHIP SELECTION & PAYMENT CONSENT MODAL */}
      {selectedPlan ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="dmb-plan-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
          onClick={handleCloseModal}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0f172a]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5 dark:border-slate-800">
              <div>
                <p className="text-xs font-semibold tracking-wider text-indigo-600 dark:text-indigo-400">
                  MEMBERSHIP SELECTION
                </p>
                <h2
                  id="dmb-plan-modal-title"
                  className="mt-1 text-xl font-bold text-slate-900 dark:text-white"
                >
                  {selectedPlan.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={handleCloseModal}
                disabled={isProcessing}
                aria-label="Close modal"
                className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {completedReceipt ? (
              <div className="space-y-5 p-6">
                <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                  <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <div>
                    <div className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                      Membership Activated Successfully
                    </div>
                    <div className="text-xs text-emerald-800 dark:text-emerald-300">
                      Invoice {completedReceipt.invoiceNumber} saved to your billing history.
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm dark:border-slate-800 dark:bg-slate-900/60">
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Plan</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {completedReceipt.planTitle}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Amount Paid</span>
                    <span className="font-semibold text-slate-900 tabular-nums dark:text-white">
                      ₹{completedReceipt.amount.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Valid / Renewal Date</span>
                    <span className="font-semibold text-slate-900 tabular-nums dark:text-white">
                      {formatDateReadable(completedReceipt.renewalDate)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Method</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {completedReceipt.paymentMethod}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-2.5 sm:flex-row">
                  {!standalone ? (
                    <button
                      type="button"
                      onClick={() => {
                        handleCloseModal();
                        setHomeScreen('Home');
                      }}
                      className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
                    >
                      Go to Dashboard
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    className="inline-flex h-11 flex-1 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-5 p-6">
                {/* Price & Renewal Terms Box */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/70">
                  <div className="flex items-baseline justify-between">
                    <div>
                      <div className="text-3xl font-bold text-slate-900 tabular-nums dark:text-white">
                        {selectedPlan.priceLabel}
                      </div>
                      <div className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                        {selectedPlan.durationLabel} Access · {selectedPlan.name}
                      </div>
                    </div>
                    <CreditCard className="h-6 w-6 text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {selectedPlan.summary}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-xs dark:border-slate-800">
                    <span className="text-slate-500 dark:text-slate-400">
                      Next Renewal Date:{' '}
                      <strong className="text-slate-900 tabular-nums dark:text-white">
                        {renewalDateForSelected}
                      </strong>
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      Renewal Amount:{' '}
                      <strong className="text-slate-900 tabular-nums dark:text-white">
                        {selectedPlan.priceLabel}
                      </strong>
                    </span>
                  </div>
                </div>

                {/* Payment Method Picker */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Payment Method
                  </label>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {(
                      [
                        ['upi_autopay', 'UPI AutoPay'],
                        ['card_netbanking', 'Card / Bank'],
                        ['wallet', `Wallet (₹${Number(walletBalance || 0).toLocaleString('en-IN')})`],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setPaymentMethod(id)}
                        className={cn(
                          'rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap',
                          paymentMethod === id
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-500/15 dark:text-indigo-200'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Optional Auto-Renewal Mandate Toggle */}
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-4 py-3 dark:border-slate-800">
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      Enable Auto-Renewal Mandate
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Reminder sent before {renewalDateForSelected}. Cancel anytime.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={autoRenewEnabled}
                    onChange={(e) => setAutoRenewEnabled(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                </label>

                {/* Mandatory Consent Checkbox */}
                <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>
                    I have reviewed the price ({selectedPlan.priceLabel}), duration (
                    {selectedPlan.durationLabel}) and renewal terms.
                  </span>
                </label>

                {/* Action Buttons */}
                <div className="flex flex-col gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={!agreed || isProcessing}
                    onClick={handleConfirmMembership}
                    className={cn(
                      'inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-white transition-colors',
                      !agreed || isProcessing
                        ? 'cursor-not-allowed bg-slate-300 text-slate-500 dark:bg-slate-800 dark:text-slate-500'
                        : 'bg-indigo-600 hover:bg-indigo-700'
                    )}
                  >
                    {isProcessing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Activating Membership...
                      </>
                    ) : (
                      <>
                        CONTINUE TO PAYMENT
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={handleCloseModal}
                    className="inline-flex h-10 w-full items-center justify-center rounded-xl text-xs font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                  >
                    CLOSE
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
