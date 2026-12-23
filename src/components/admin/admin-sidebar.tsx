'use client';

import React, { useMemo, useState } from 'react';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  Settings,
  Store,
  ShoppingBag,
  Truck,
  Calendar,
  Megaphone,
  Ticket,
  Share2,
  Bell,
  CreditCard,
  Wallet,
  Gem,
  BarChart3,
  History,
  ShieldCheck,
  Settings2,
  SearchCode,
  Cpu,
  Globe,
  Briefcase,
  UserPlus,
  GraduationCap,
  ArrowLeft,
  UserCheck,
  Banknote,
  Cloud,
  Instagram,
  Sliders,
  FolderTree,
  Wrench,
  BadgeCheck,
  Search,
  X,
  Compass,
  QrCode,
} from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useRouter } from 'next/navigation';

export type ModuleLiveState = {
  status: 'live' | 'off' | 'setup' | 'attention';
  badge: string;
  detail?: string;
};

export interface AdminSidebarProps {
  activeView: string;
  onViewChange: (view: string) => void;
  liveStatus?: Record<string, ModuleLiveState>;
  liveSummary?: {
    working: number;
    off: number;
    setup: number;
    pendingApprovals?: number;
    totalVendors?: number;
    activePlans?: number;
    activeGateways?: number;
    syncedAt?: string | null;
  };
}

type NavItem = {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
};

type NavGroup = {
  title: string;
  items: NavItem[];
};

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Core Operations',
    items: [
      { id: 'dashboard', label: 'Command Center', icon: LayoutDashboard },
      { id: 'approvals', label: 'Vendor Approvals', icon: UserCheck },
      { id: 'vendors', label: 'All Vendors', icon: Store },
      { id: 'features', label: 'Live Feature Control', icon: Sliders },
      { id: 'reports', label: 'Master Reports', icon: BarChart3 },
    ],
  },
  {
    title: 'Plans & Payments',
    items: [
      { id: 'plans', label: 'Subscription Master', icon: Gem },
      { id: 'subscribers', label: 'Active Subscribers', icon: BadgeCheck },
      { id: 'gateways', label: 'Payment Gateways', icon: Banknote },
      { id: 'payments', label: 'Payment Records', icon: CreditCard },
      { id: 'finance', label: 'Finance & Payouts', icon: Wallet },
    ],
  },
  {
    title: 'Marketplace & Web',
    items: [
      { id: 'products', label: 'Products Catalog', icon: ShoppingBag },
      { id: 'categories', label: 'Categories', icon: FolderTree },
      { id: 'services', label: 'Services Directory', icon: Wrench },
      { id: 'orders', label: 'Live Orders', icon: Truck },
      { id: 'bookings', label: 'Live Bookings', icon: Calendar },
      { id: 'website', label: 'Website Public UI', icon: Settings },
      { id: 'catalogue-domains', label: 'Catalogue & Domains', icon: QrCode },
      { id: 'seo', label: 'SEO & Meta Control', icon: Globe },
      { id: 'ads', label: 'Ads Manager', icon: Megaphone },
      { id: 'coupons', label: 'Promotion Hub', icon: Ticket },
      { id: 'notifications', label: 'Broadcast Alerts', icon: Bell },
      { id: 'social', label: 'Social Hub Control', icon: Share2 },
    ],
  },
  {
    title: 'Integrations & Team',
    items: [
      { id: 'google-hub', label: 'Google Business Hub', icon: Compass },
      { id: 'instagram-sync', label: 'Instagram Auto Sync', icon: Instagram },
      { id: 'dukaango-hub', label: 'Cloud Store Sync', icon: Cloud },
      { id: 'referrals', label: 'Vendor API & Referrals', icon: Share2 },
      { id: 'recruitment', label: 'Job & Training', icon: Briefcase },
      { id: 'applicants', label: 'Job Applicants', icon: UserPlus },
      { id: 'onboarding', label: 'Onboarding Flow', icon: GraduationCap },
    ],
  },
  {
    title: 'System Controls',
    items: [
      { id: 'apis', label: 'API Control Vault', icon: SearchCode },
      { id: 'health', label: 'System Health', icon: Cpu },
      { id: 'security', label: 'Security Hub', icon: ShieldCheck },
      { id: 'logs', label: 'Audit Logs', icon: History },
      { id: 'settings', label: 'Emergency Controls', icon: Settings2 },
    ],
  },
];

export function AdminSidebar({
  activeView,
  onViewChange,
  liveStatus = {},
  liveSummary,
}: AdminSidebarProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return NAV_GROUPS;
    return NAV_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          item.label.toLowerCase().includes(q) || group.title.toLowerCase().includes(q)
      ),
    })).filter((group) => group.items.length > 0);
  }, [searchQuery]);

  const pendingApprovals = liveSummary?.pendingApprovals ?? 0;
  const totalVendors = liveSummary?.totalVendors ?? 0;
  const offCount = liveSummary?.off ?? 0;

  return (
    <aside className="w-[272px] h-screen flex flex-col shrink-0 z-[100] overflow-hidden bg-[#0B1120] border-r border-slate-800/90 text-slate-200">
      {/* Standalone Admin Console Brand Header */}
      <div className="p-4 border-b border-slate-800/90 space-y-3.5 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center text-white shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0 text-left">
            <p className="text-sm font-semibold text-slate-50 leading-tight truncate">
              Admin Console
            </p>
            <p className="text-[11px] text-slate-400 leading-tight mt-0.5 truncate">
              Live Operations Control
            </p>
          </div>
        </div>

        {/* Interconnected Quick Telemetry Strip (Clickable Live Counters) */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => onViewChange('approvals')}
            className={cn(
              'rounded-lg px-2 py-2 text-left border transition-colors',
              pendingApprovals > 0
                ? 'bg-amber-500/10 border-amber-500/30 hover:bg-amber-500/15'
                : 'bg-slate-900/90 border-slate-800 hover:bg-slate-800/80'
            )}
            title="Open Vendor Approvals"
          >
            <span
              className={cn(
                'block text-sm font-semibold font-mono tabular-nums leading-none',
                pendingApprovals > 0 ? 'text-amber-400' : 'text-emerald-400'
              )}
            >
              {pendingApprovals}
            </span>
            <span className="block text-[10px] text-slate-400 mt-1 truncate">
              Pending
            </span>
          </button>

          <button
            type="button"
            onClick={() => onViewChange('vendors')}
            className="rounded-lg px-2 py-2 text-left bg-slate-900/90 border border-slate-800 hover:bg-slate-800/80 transition-colors"
            title="Open All Vendors"
          >
            <span className="block text-sm font-semibold font-mono tabular-nums text-slate-100 leading-none">
              {totalVendors}
            </span>
            <span className="block text-[10px] text-slate-400 mt-1 truncate">
              Vendors
            </span>
          </button>

          <button
            type="button"
            onClick={() => onViewChange('features')}
            className={cn(
              'rounded-lg px-2 py-2 text-left border transition-colors',
              offCount > 0
                ? 'bg-rose-500/10 border-rose-500/30 hover:bg-rose-500/15'
                : 'bg-slate-900/90 border-slate-800 hover:bg-slate-800/80'
            )}
            title="Open Live Feature Control"
          >
            <span
              className={cn(
                'block text-sm font-semibold font-mono tabular-nums leading-none',
                offCount > 0 ? 'text-rose-400' : 'text-emerald-400'
              )}
            >
              {offCount}
            </span>
            <span className="block text-[10px] text-slate-400 mt-1 truncate">
              Locked
            </span>
          </button>
        </div>

        {/* Instant Sidebar Search */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter admin modules..."
            className="w-full h-9 pl-8 pr-8 rounded-lg bg-[#0F172A] border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Navigation Groups */}
      <ScrollArea className="flex-1 px-3 py-3 no-scrollbar">
        <div className="space-y-5 pb-6 text-left">
          {filteredGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              <div className="px-2.5 pb-1 flex items-center justify-between">
                <h4 className="text-[11px] font-medium text-slate-500 tracking-wide">
                  {group.title}
                </h4>
              </div>

              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const isActive = activeView === item.id;
                  const state = liveStatus[item.id] ?? { status: 'live', badge: 'Live' };
                  const Icon = item.icon;

                  const badgeTone =
                    state.status === 'attention'
                      ? 'text-amber-400'
                      : state.status === 'off'
                      ? 'text-rose-400'
                      : state.status === 'setup'
                      ? 'text-amber-300'
                      : 'text-emerald-400';

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onViewChange(item.id)}
                      title={state.detail || `${item.label} — ${state.badge}`}
                      className={cn(
                        'w-full h-9 flex items-center justify-between gap-2 px-2.5 rounded-lg text-left transition-colors',
                        isActive
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-300 hover:bg-slate-800/70 hover:text-slate-50'
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <Icon
                          className={cn(
                            'w-4 h-4 shrink-0',
                            isActive ? 'text-white' : 'text-slate-400'
                          )}
                        />
                        <span className="text-xs font-medium truncate whitespace-nowrap">
                          {item.label}
                        </span>
                      </div>

                      <span
                        className={cn(
                          'text-[11px] font-mono tabular-nums whitespace-nowrap shrink-0',
                          isActive ? 'text-blue-100 font-semibold' : badgeTone
                        )}
                      >
                        {state.badge}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </ScrollArea>

      {/* Bottom Exit Link */}
      <div className="p-3 border-t border-slate-800/90 shrink-0">
        <button
          type="button"
          onClick={() => router.push('/')}
          className="w-full h-9 flex items-center justify-center gap-2 px-3 rounded-lg text-xs font-medium text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 transition-colors whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
          Exit Admin Console
        </button>
      </div>
    </aside>
  );
}
