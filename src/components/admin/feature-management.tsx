'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  Zap,
  Loader2,
  Wand2,
  ImageIcon,
  LayoutGrid,
  MessageSquare,
  Receipt,
  Share2,
  Contact,
  Calendar,
  CalendarCheck,
  Binary,
  Store,
  Briefcase,
  Megaphone,
  ShoppingBag,
  Users,
  FileText,
  Wallet,
  TrendingUp,
  Wrench,
  Star,
  Bot,
  Globe,
  UserPlus,
  CreditCard,
  Bell,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Search,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { useFirebase } from '@/firebase';
import { doc, setDoc, serverTimestamp, onSnapshot } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

type FeatureItemDef = {
  key: string;
  title: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
};

type FeatureCategoryDef = {
  title: string;
  items: FeatureItemDef[];
};

export const VENDOR_FEATURE_CATEGORIES: FeatureCategoryDef[] = [
  {
    title: 'Core & Storefront',
    items: [
      { key: 'My Catalogue', title: 'Live Shop (My Catalogue)', desc: 'Public vendor storefront link', icon: Store },
      { key: 'Catalog', title: 'Product Catalog', desc: 'Inventory & items management', icon: ShoppingBag },
      { key: 'Business Hub', title: 'Business Hub', desc: 'All vendor modules launcher', icon: LayoutGrid },
      { key: 'PRO version', title: 'PRO Upgrade Plans', desc: 'Vendor subscription upgrades', icon: Star },
    ],
  },
  {
    title: 'Billing & Finance',
    items: [
      { key: 'Bill Book', title: 'Bill Book & POS', desc: 'GST invoices & receipts', icon: FileText },
      { key: 'Purchase Register', title: 'Purchase Register', desc: 'Supplier bills & stock in', icon: Receipt },
      { key: 'Finance', title: 'Finance & Ledger', desc: 'Income, expense & profit', icon: TrendingUp },
      { key: 'My Wallet', title: 'Vendor Wallet', desc: 'Wallet credits & payouts', icon: Wallet },
      { key: 'Daily Report', title: 'Daily Reports', desc: 'Automated daily analytics', icon: TrendingUp },
    ],
  },
  {
    title: 'Bookings, Clients & Team',
    items: [
      { key: 'Appointments', title: 'All Bookings', desc: 'Incoming customer bookings', icon: Calendar },
      { key: 'Booking', title: 'My Outgoing Booking', desc: 'Vendor outgoing requests', icon: CalendarCheck },
      { key: 'Client Book', title: 'Client Book CRM', desc: 'Customer directory & notes', icon: Contact },
      { key: 'Service Book', title: 'Service Book', desc: 'Services & rate cards', icon: Wrench },
      { key: 'Staff Management', title: 'Staff Management', desc: 'Employees & permissions', icon: Users },
    ],
  },
  {
    title: 'AI & Creative Studio',
    items: [
      { key: 'AI Design Studio', title: 'AI Design Studio', desc: 'Posters & creatives maker', icon: Zap },
      { key: 'Special Design AI Agent', title: 'Special AI Agent', desc: 'Custom AI design workflow', icon: Bot },
      { key: 'Supreme AI Assistant', title: 'Supreme AI Assistant', desc: 'Smart business copilot', icon: Wand2 },
      { key: 'AI Visual Counter', title: 'AI Visual Counter', desc: 'Visual item detection tool', icon: Binary },
      { key: 'Digital Album', title: 'Digital Album', desc: 'Client photo galleries', icon: ImageIcon },
    ],
  },
  {
    title: 'Marketing, Chat & Growth',
    items: [
      { key: 'Promotion Hub', title: 'Promotion Hub', desc: 'Offers, banners & campaigns', icon: Megaphone },
      { key: 'Multi Social Media Post', title: 'Multi Social Post', desc: 'Cross-platform social posts', icon: Share2 },
      { key: 'Chat', title: 'Vendor Chat', desc: 'Direct client messaging', icon: MessageSquare },
      { key: 'Job House', title: 'Job Portal', desc: 'Hiring & local jobs board', icon: Briefcase },
    ],
  },
];

export const ALL_VENDOR_FEATURE_KEYS: string[] = VENDOR_FEATURE_CATEGORIES.flatMap((cat) =>
  cat.items.map((item) => item.key)
);

type PlatformControlState = {
  maintenanceMode: boolean;
  newRegistrations: boolean;
  vendorEnrollment: boolean;
  checkoutActive: boolean;
  bookingActive: boolean;
  isGlobalBannerActive: boolean;
  globalBannerMessage: string;
};

const DEFAULT_PLATFORM_STATE: PlatformControlState = {
  maintenanceMode: false,
  newRegistrations: true,
  vendorEnrollment: true,
  checkoutActive: true,
  bookingActive: true,
  isGlobalBannerActive: false,
  globalBannerMessage: '',
};

/**
 * Live Vendor & Website Feature Control Console
 * Persists real-time switches to Firestore `system_config/global`.
 */
export function FeatureManagement({ vendors = [] }: { vendors?: any[] }) {
  const { firestore } = useFirebase();
  const { toast } = useToast();
  const [globalLocks, setGlobalLocks] = useState<Record<string, boolean>>({});
  const [platformState, setPlatformState] = useState<PlatformControlState>(DEFAULT_PLATFORM_STATE);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncingKey, setSyncingKey] = useState<string | null>(null);
  const [isBulkSaving, setIsBulkSaving] = useState(false);
  const [filterQuery, setFilterQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'live' | 'locked'>('all');

  useEffect(() => {
    if (!firestore) return;
    const unsub = onSnapshot(
      doc(firestore, 'system_config', 'global'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setGlobalLocks(data.globalLocks || {});
          setPlatformState({
            maintenanceMode: Boolean(data.maintenanceMode),
            newRegistrations: data.newRegistrations !== false,
            vendorEnrollment: data.vendorEnrollment !== false,
            checkoutActive: data.checkoutActive !== false,
            bookingActive: data.bookingActive !== false,
            isGlobalBannerActive: Boolean(data.isGlobalBannerActive),
            globalBannerMessage: data.globalBannerMessage || '',
          });
          if (data.updatedAt?.toDate) {
            setLastSyncedAt(data.updatedAt.toDate().toLocaleTimeString('en-IN'));
          }
        }
      },
      (error) => {
        console.error('Global feature control snapshot error:', error);
      }
    );
    return () => unsub();
  }, [firestore]);

  const persistPatch = async (patch: Record<string, any>, label: string, keyId: string) => {
    if (!firestore) return;
    setSyncingKey(keyId);
    try {
      await setDoc(
        doc(firestore, 'system_config', 'global'),
        {
          ...patch,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setLastSyncedAt(new Date().toLocaleTimeString('en-IN'));
      toast({ title: `${label} — Synced Live` });
    } catch (err) {
      console.error('Live control update error:', err);
      toast({
        variant: 'destructive',
        title: 'Sync Failed',
        description: 'Verified Google Admin authentication is required to modify live controls.',
      });
    } finally {
      setSyncingKey(null);
    }
  };

  const handleToggleVendorFeature = async (featureKey: string, title: string) => {
    const nextVal = globalLocks[featureKey] === false ? true : false;
    const nextLocks = { ...globalLocks, [featureKey]: nextVal };
    setGlobalLocks(nextLocks);
    await persistPatch(
      { globalLocks: nextLocks },
      `${title} ${nextVal ? 'Enabled' : 'Locked'}`,
      featureKey
    );
  };

  const handleTogglePlatformFlag = async (
    field: keyof PlatformControlState,
    nextValue: boolean,
    label: string
  ) => {
    setPlatformState((prev) => ({ ...prev, [field]: nextValue }));
    await persistPatch({ [field]: nextValue }, label, field);
  };

  const handleEnableAllModules = async () => {
    if (!firestore) return;
    setIsBulkSaving(true);
    const allEnabled: Record<string, boolean> = {};
    ALL_VENDOR_FEATURE_KEYS.forEach((k) => {
      allEnabled[k] = true;
    });
    setGlobalLocks(allEnabled);
    try {
      await setDoc(
        doc(firestore, 'system_config', 'global'),
        {
          globalLocks: allEnabled,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setLastSyncedAt(new Date().toLocaleTimeString('en-IN'));
      toast({ title: 'All Vendor Features Enabled Live' });
    } catch (err) {
      console.error('Enable all modules error:', err);
      toast({
        variant: 'destructive',
        title: 'Sync Failed',
        description: 'Verified Google Admin authentication is required to modify live controls.',
      });
    } finally {
      setIsBulkSaving(false);
    }
  };

  const counts = useMemo(() => {
    const totalModules = ALL_VENDOR_FEATURE_KEYS.length;
    const lockedModules = ALL_VENDOR_FEATURE_KEYS.filter((k) => globalLocks[k] === false);
    const activeModules = totalModules - lockedModules.length;

    const websiteSwitches = [
      !platformState.maintenanceMode,
      platformState.newRegistrations,
      platformState.vendorEnrollment,
      platformState.checkoutActive,
      platformState.bookingActive,
    ];
    const activeWebsite = websiteSwitches.filter(Boolean).length;

    return {
      totalModules,
      activeModules,
      lockedModules,
      activeWebsite,
      totalVendors: vendors?.length ?? 0,
    };
  }, [globalLocks, platformState, vendors]);

  const filteredCategories = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    return VENDOR_FEATURE_CATEGORIES.map((cat) => ({
      ...cat,
      items: cat.items.filter((item) => {
        const isLive = globalLocks[item.key] !== false;
        if (statusFilter === 'live' && !isLive) return false;
        if (statusFilter === 'locked' && isLive) return false;
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          item.key.toLowerCase().includes(q) ||
          item.desc.toLowerCase().includes(q)
        );
      }),
    })).filter((cat) => cat.items.length > 0);
  }, [filterQuery, statusFilter, globalLocks]);

  const websiteControls = [
    {
      field: 'maintenanceMode' as const,
      title: 'Public Website Status',
      desc: platformState.maintenanceMode
        ? 'Maintenance Mode ON — Public storefront paused'
        : 'Website is live and accessible to visitors',
      icon: Globe,
      isWorking: !platformState.maintenanceMode,
      onToggle: () =>
        handleTogglePlatformFlag(
          'maintenanceMode',
          !platformState.maintenanceMode,
          !platformState.maintenanceMode ? 'Website Paused (Maintenance ON)' : 'Website Live'
        ),
    },
    {
      field: 'newRegistrations' as const,
      title: 'New User Registrations',
      desc: 'Allow new accounts to register on the platform',
      icon: UserPlus,
      isWorking: platformState.newRegistrations,
      onToggle: () =>
        handleTogglePlatformFlag(
          'newRegistrations',
          !platformState.newRegistrations,
          `Registrations ${!platformState.newRegistrations ? 'Open' : 'Paused'}`
        ),
    },
    {
      field: 'vendorEnrollment' as const,
      title: 'Vendor Onboarding',
      desc: 'Allow vendors to create and activate storefronts',
      icon: Store,
      isWorking: platformState.vendorEnrollment,
      onToggle: () =>
        handleTogglePlatformFlag(
          'vendorEnrollment',
          !platformState.vendorEnrollment,
          `Vendor Onboarding ${!platformState.vendorEnrollment ? 'Open' : 'Paused'}`
        ),
    },
    {
      field: 'checkoutActive' as const,
      title: 'Live Checkout & Orders',
      desc: 'Global switch for store orders and payment checkout',
      icon: CreditCard,
      isWorking: platformState.checkoutActive,
      onToggle: () =>
        handleTogglePlatformFlag(
          'checkoutActive',
          !platformState.checkoutActive,
          `Orders & Checkout ${!platformState.checkoutActive ? 'Live' : 'Frozen'}`
        ),
    },
    {
      field: 'bookingActive' as const,
      title: 'Appointments & Bookings',
      desc: 'Allow customers to book vendor services online',
      icon: Calendar,
      isWorking: platformState.bookingActive,
      onToggle: () =>
        handleTogglePlatformFlag(
          'bookingActive',
          !platformState.bookingActive,
          `Bookings ${!platformState.bookingActive ? 'Live' : 'Paused'}`
        ),
    },
    {
      field: 'isGlobalBannerActive' as const,
      title: 'Global Announcement Banner',
      desc: platformState.globalBannerMessage || 'Show live alert strip across vendor screens',
      icon: Bell,
      isWorking: platformState.isGlobalBannerActive,
      onToggle: () =>
        handleTogglePlatformFlag(
          'isGlobalBannerActive',
          !platformState.isGlobalBannerActive,
          `Global Banner ${!platformState.isGlobalBannerActive ? 'Shown' : 'Hidden'}`
        ),
    },
  ];

  return (
    <div className="space-y-6 pb-20 text-left">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-50">
            Live Feature Control
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Enable or lock platform and vendor features globally. Changes reflect live in Sidebar, Command Center, and Master Reports.
            {lastSyncedAt && (
              <span className="text-blue-400 ml-2 font-mono tabular-nums">
                Synced {lastSyncedAt}
              </span>
            )}
          </p>
        </div>
        <Button
          type="button"
          onClick={handleEnableAllModules}
          disabled={isBulkSaving}
          className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium whitespace-nowrap shrink-0"
        >
          {isBulkSaving ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
          )}
          Enable All {counts.totalModules} Features
        </Button>
      </div>

      {/* Live KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-[#111827] border border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Vendor Features Live</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-semibold font-mono tabular-nums text-emerald-400 mt-1.5">
            {counts.activeModules} / {counts.totalModules}
          </p>
        </div>
        <div className="rounded-xl bg-[#111827] border border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Locked Features</span>
            <XCircle className="w-4 h-4 text-rose-400" />
          </div>
          <p className="text-2xl font-semibold font-mono tabular-nums text-rose-400 mt-1.5">
            {counts.lockedModules.length}
          </p>
        </div>
        <div className="rounded-xl bg-[#111827] border border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Website Switches Active</span>
            <Globe className="w-4 h-4 text-blue-400" />
          </div>
          <p className="text-2xl font-semibold font-mono tabular-nums text-blue-400 mt-1.5">
            {counts.activeWebsite} / 5
          </p>
        </div>
        <div className="rounded-xl bg-[#111827] border border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Connected Vendors</span>
            <ShieldCheck className="w-4 h-4 text-slate-300" />
          </div>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-100 mt-1.5">
            {counts.totalVendors}
          </p>
        </div>
      </div>

      {/* Platform Core Switches */}
      <div className="rounded-xl bg-[#111827] border border-slate-800 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between bg-[#0B1120]/60">
          <h3 className="text-sm font-semibold text-slate-100">
            Platform &amp; Website Master Switches
          </h3>
          <span className="text-xs text-slate-400 font-mono tabular-nums">
            {counts.activeWebsite}/5 active
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 divide-y md:divide-y-0 md:gap-px bg-slate-800/70">
          {websiteControls.map((ctrl) => {
            const Icon = ctrl.icon;
            const isBusy = syncingKey === ctrl.field;
            return (
              <div
                key={ctrl.field}
                className="bg-[#111827] p-4 flex items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0 mt-0.5">
                    <Icon
                      className={cn(
                        'w-4 h-4',
                        ctrl.isWorking ? 'text-emerald-400' : 'text-rose-400'
                      )}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-100 truncate">{ctrl.title}</p>
                    <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">{ctrl.desc}</p>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <span
                    className={cn(
                      'text-[11px] font-medium font-mono',
                      ctrl.isWorking ? 'text-emerald-400' : 'text-rose-400'
                    )}
                  >
                    {isBusy ? 'Syncing' : ctrl.isWorking ? 'Live' : 'Off'}
                  </span>
                  <Switch
                    checked={ctrl.isWorking}
                    disabled={isBusy}
                    onCheckedChange={ctrl.onToggle}
                    className="data-[state=checked]:bg-emerald-600 data-[state=unchecked]:bg-rose-600"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder="Filter vendor features (Bill Book, AI, Catalog, Chat...)"
            className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#111827] border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-[#111827] rounded-lg border border-slate-800">
          {(
            [
              { id: 'all', label: `All (${counts.totalModules})` },
              { id: 'live', label: `Live (${counts.activeModules})` },
              { id: 'locked', label: `Locked (${counts.lockedModules.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={cn(
                'px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap',
                statusFilter === tab.id
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Vendor Modules by Category */}
      <div className="space-y-5">
        {filteredCategories.map((cat) => {
          const catActive = cat.items.filter((it) => globalLocks[it.key] !== false).length;
          return (
            <div
              key={cat.title}
              className="rounded-xl bg-[#111827] border border-slate-800 overflow-hidden"
            >
              <div className="px-5 py-3 border-b border-slate-800 bg-[#0B1120]/60 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-100">{cat.title}</h3>
                <span className="text-xs text-slate-400 font-mono tabular-nums">
                  {catActive}/{cat.items.length} Live
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-px bg-slate-800/70">
                {cat.items.map((item) => {
                  const Icon = item.icon;
                  const isWorking = globalLocks[item.key] !== false;
                  const isBusy = syncingKey === item.key;

                  return (
                    <div
                      key={item.key}
                      className="bg-[#111827] p-4 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0">
                          <Icon
                            className={cn(
                              'w-4 h-4',
                              isWorking ? 'text-blue-400' : 'text-rose-400'
                            )}
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-100 truncate">
                            {item.title}
                          </p>
                          <p className="text-xs text-slate-400 truncate mt-0.5">{item.desc}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span
                          className={cn(
                            'text-[11px] font-medium font-mono',
                            isWorking ? 'text-emerald-400' : 'text-rose-400'
                          )}
                        >
                          {isBusy ? 'Sync' : isWorking ? 'Live' : 'Locked'}
                        </span>
                        <Switch
                          checked={isWorking}
                          disabled={isBusy}
                          onCheckedChange={() => handleToggleVendorFeature(item.key, item.title)}
                          className="data-[state=checked]:bg-emerald-600 data-[state=unchecked]:bg-rose-600"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
