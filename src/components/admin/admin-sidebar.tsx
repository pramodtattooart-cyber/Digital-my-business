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
  Code2,
  Webhook,
  ChevronRight,
  Sun,
  Moon,
} from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';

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
  headerAccent: string;
  items: NavItem[];
};

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Core Operations',
    headerAccent: 'from-[#1D4ED8] to-[#2563EB] text-white border-[#1E3A8A]',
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
    headerAccent: 'from-[#059669] to-[#0D9488] text-white border-[#065F46]',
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
    headerAccent: 'from-[#7C3AED] to-[#EC4899] text-white border-[#5B21B6]',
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
    headerAccent: 'from-[#EA580C] to-[#F59E0B] text-white border-[#9A3412]',
    items: [
      { id: 'google-hub', label: 'Google Business Hub', icon: Compass },
      { id: 'instagram-sync', label: 'Instagram Auto Sync', icon: Instagram },
      { id: 'dukaango-hub', label: 'Cloud Store Sync', icon: Cloud },
      { id: 'vendor-feed-api', label: 'Vendor Export API', icon: Code2 },
      { id: 'webhook-settings', label: 'Webhook Settings', icon: Webhook },
      { id: 'referrals', label: 'Vendor API & Referrals', icon: Share2 },
      { id: 'onboarding', label: 'Onboarding Flow', icon: GraduationCap },
    ],
  },
  {
    title: 'System Controls',
    headerAccent: 'from-[#E11D48] to-[#9333EA] text-white border-[#9F1239]',
    items: [
      { id: 'apis', label: 'API Control Vault', icon: SearchCode },
      { id: 'health', label: 'System Health', icon: Cpu },
      { id: 'security', label: 'Security Hub', icon: ShieldCheck },
      { id: 'logs', label: 'Audit Logs', icon: History },
      { id: 'settings', label: 'Emergency Controls', icon: Settings2 },
    ],
  },
];

// Vibrant Homepage-matched 3D Colorful Patti Palette (6 rotating glossy 3D tones with Light + Dark pairs)
const PATTI_3D_TONES = [
  {
    bar: 'bg-gradient-to-b from-white via-[#EFF6FF] to-[#DBEAFE] hover:from-white hover:to-[#BFDBFE] border-[#3B82F6] border-b-[#1D4ED8] dark:from-[#1e3a5f] dark:to-[#172540] dark:border-[#38BDF8] dark:border-b-[#0284C7] shadow-[0_4px_0_#1D4ED8,0_8px_14px_rgba(29,78,216,0.16),inset_0_2px_0_rgba(255,255,255,0.95)] dark:shadow-[0_4px_0_#0369A1,0_8px_14px_rgba(0,0,0,0.35)]',
    iconBg: 'bg-gradient-to-b from-[#EFF6FF] to-white dark:from-[#0f172a] dark:to-[#1e293b] border-[#2563EB] shadow-[0_2px_0_#1D4ED8]',
    iconColor: 'text-[#2563EB] dark:text-sky-400',
    titleColor: 'text-[#0F172A] dark:text-white',
    chevronColor: 'text-[#2563EB] dark:text-sky-300',
  },
  {
    bar: 'bg-gradient-to-b from-white via-[#ECFDF5] to-[#D1FAE5] hover:from-white hover:to-[#A7F3D0] border-[#10B981] border-b-[#047857] dark:from-[#11382c] dark:to-[#0d261e] dark:border-[#34D399] dark:border-b-[#059669] shadow-[0_4px_0_#047857,0_8px_14px_rgba(5,150,105,0.16),inset_0_2px_0_rgba(255,255,255,0.95)] dark:shadow-[0_4px_0_#047857,0_8px_14px_rgba(0,0,0,0.35)]',
    iconBg: 'bg-gradient-to-b from-[#ECFDF5] to-white dark:from-[#0f172a] dark:to-[#1e293b] border-[#059669] shadow-[0_2px_0_#047857]',
    iconColor: 'text-[#059669] dark:text-emerald-400',
    titleColor: 'text-[#064E3B] dark:text-white',
    chevronColor: 'text-[#059669] dark:text-emerald-300',
  },
  {
    bar: 'bg-gradient-to-b from-white via-[#FFF1F2] to-[#FFE4E6] hover:from-white hover:to-[#FECDD3] border-[#F43F5E] border-b-[#BE123C] dark:from-[#3f1827] dark:to-[#2b121b] dark:border-[#FB7185] dark:border-b-[#E11D48] shadow-[0_4px_0_#BE123C,0_8px_14px_rgba(225,29,72,0.16),inset_0_2px_0_rgba(255,255,255,0.95)] dark:shadow-[0_4px_0_#9F1239,0_8px_14px_rgba(0,0,0,0.35)]',
    iconBg: 'bg-gradient-to-b from-[#FFF1F2] to-white dark:from-[#0f172a] dark:to-[#1e293b] border-[#E11D48] shadow-[0_2px_0_#BE123C]',
    iconColor: 'text-[#E11D48] dark:text-rose-400',
    titleColor: 'text-[#881337] dark:text-white',
    chevronColor: 'text-[#E11D48] dark:text-rose-300',
  },
  {
    bar: 'bg-gradient-to-b from-white via-[#FFFBEB] to-[#FEF3C7] hover:from-white hover:to-[#FDE68A] border-[#F59E0B] border-b-[#B45309] dark:from-[#3d2a12] dark:to-[#291b0a] dark:border-[#FBBF24] dark:border-b-[#D97706] shadow-[0_4px_0_#B45309,0_8px_14px_rgba(217,119,6,0.16),inset_0_2px_0_rgba(255,255,255,0.95)] dark:shadow-[0_4px_0_#B45309,0_8px_14px_rgba(0,0,0,0.35)]',
    iconBg: 'bg-gradient-to-b from-[#FFFBEB] to-white dark:from-[#0f172a] dark:to-[#1e293b] border-[#D97706] shadow-[0_2px_0_#B45309]',
    iconColor: 'text-[#D97706] dark:text-amber-400',
    titleColor: 'text-[#78350F] dark:text-white',
    chevronColor: 'text-[#D97706] dark:text-amber-300',
  },
  {
    bar: 'bg-gradient-to-b from-white via-[#F5F3FF] to-[#EDE9FE] hover:from-white hover:to-[#DDD6FE] border-[#8B5CF6] border-b-[#6D28D9] dark:from-[#2c1f4d] dark:to-[#1e1538] dark:border-[#A78BFA] dark:border-b-[#7C3AED] shadow-[0_4px_0_#6D28D9,0_8px_14px_rgba(124,58,237,0.16),inset_0_2px_0_rgba(255,255,255,0.95)] dark:shadow-[0_4px_0_#5B21B6,0_8px_14px_rgba(0,0,0,0.35)]',
    iconBg: 'bg-gradient-to-b from-[#F5F3FF] to-white dark:from-[#0f172a] dark:to-[#1e293b] border-[#7C3AED] shadow-[0_2px_0_#6D28D9]',
    iconColor: 'text-[#7C3AED] dark:text-violet-400',
    titleColor: 'text-[#4C1D95] dark:text-white',
    chevronColor: 'text-[#7C3AED] dark:text-violet-300',
  },
  {
    bar: 'bg-gradient-to-b from-white via-[#F0FDFA] to-[#CCFBF1] hover:from-white hover:to-[#99F6E4] border-[#14B8A6] border-b-[#0F766E] dark:from-[#123836] dark:to-[#0c2625] dark:border-[#2DD4BF] dark:border-b-[#0D9488] shadow-[0_4px_0_#0F766E,0_8px_14px_rgba(13,148,136,0.16),inset_0_2px_0_rgba(255,255,255,0.95)] dark:shadow-[0_4px_0_#0F766E,0_8px_14px_rgba(0,0,0,0.35)]',
    iconBg: 'bg-gradient-to-b from-[#F0FDFA] to-white dark:from-[#0f172a] dark:to-[#1e293b] border-[#0D9488] shadow-[0_2px_0_#0F766E]',
    iconColor: 'text-[#0D9488] dark:text-teal-400',
    titleColor: 'text-[#134E4A] dark:text-white',
    chevronColor: 'text-[#0D9488] dark:text-teal-300',
  },
];

export function AdminSidebar({
  activeView,
  onViewChange,
  liveStatus = {},
  liveSummary,
}: AdminSidebarProps) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [searchQuery, setSearchQuery] = useState('');
  const isNight = resolvedTheme === 'dark';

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

  let runningIndex = 0;

  return (
    <aside className="w-[288px] h-screen flex flex-col shrink-0 z-[100] overflow-hidden bg-gradient-to-b from-[#D7F0FF] via-[#F0F9FF] to-[#FCE7F3] dark:from-[#0B1526] dark:via-[#0E1A30] dark:to-[#160F24] border-r-[4px] border-[#7DD3FC] dark:border-[#1E3A5F] text-foreground select-none shadow-[inset_2px_0_0_rgba(255,255,255,0.85),8px_0_24px_rgba(2,132,199,0.14)] dark:shadow-[inset_2px_0_0_rgba(56,189,248,0.08),8px_0_24px_rgba(0,0,0,0.45)] transition-colors duration-200">
      {/* 3D Brand Header Plate (Sky Blue & Soft Pink in Day / Midnight Navy in Night) */}
      <div className="p-3 border-b-2 border-[#BAE6FD] dark:border-[#1E3A5F] bg-gradient-to-b from-[#E0F2FE]/85 to-[#FDF2F8]/65 dark:from-[#0F1D34]/90 dark:to-[#0B1526]/90 space-y-2.5 shrink-0">
        <div className="p-3 rounded-[20px] bg-gradient-to-b from-white via-[#F0F9FF] to-[#E0F2FE] dark:from-[#152542] dark:to-[#0E192D] border-2 border-[#7DD3FC] border-b-[4px] border-b-[#0284C7] dark:border-[#38BDF8]/60 dark:border-b-[#0369A1] shadow-[0_4px_0_#0284C7,0_10px_20px_rgba(2,132,199,0.14)] dark:shadow-[0_4px_0_#050B14] flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0284C7] via-[#2563EB] to-[#7C3AED] border-2 border-[#1E3A8A] shadow-[0_3px_0_#1E3A8A] flex items-center justify-center text-[#FACC15] shrink-0">
            <ShieldCheck className="w-5 h-5 stroke-[2.6]" />
          </div>
          <div className="min-w-0 text-left flex-1">
            <p className="text-[14px] font-black italic tracking-tight bg-gradient-to-r from-[#0369A1] via-[#1D4ED8] to-[#7C3AED] dark:from-white dark:via-[#7DD3FC] dark:to-[#FDE047] bg-clip-text text-transparent leading-tight truncate">
              ADMIN CONSOLE
            </p>
            <p className="text-[10px] font-extrabold text-[#0369A1]/80 dark:text-sky-300/80 leading-tight mt-0.5 truncate">
              Live Operations Control
            </p>
          </div>
        </div>

        {/* 3D Day / Night Mode Switch */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-[16px] bg-white/90 dark:bg-[#091222] border-2 border-[#7DD3FC] dark:border-[#1E3A5F] shadow-[inset_0_2px_4px_rgba(2,132,199,0.08)]">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={cn(
              'h-8 rounded-xl flex items-center justify-center gap-1.5 text-[11px] font-black transition-all duration-150 whitespace-nowrap',
              !isNight
                ? 'bg-gradient-to-b from-[#38BDF8] to-[#0284C7] text-white border border-[#0369A1] shadow-[0_2px_0_#0369A1]'
                : 'text-slate-400 hover:text-sky-200 hover:bg-slate-800/60'
            )}
          >
            <Sun className={cn('w-3.5 h-3.5 shrink-0', !isNight ? 'text-[#FEF08A]' : 'text-amber-400')} />
            Day Mode
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={cn(
              'h-8 rounded-xl flex items-center justify-center gap-1.5 text-[11px] font-black transition-all duration-150 whitespace-nowrap',
              isNight
                ? 'bg-gradient-to-b from-[#1E3A8A] to-[#0F172A] text-white border border-[#38BDF8] shadow-[0_2px_0_#0284C7]'
                : 'text-[#0369A1] hover:bg-[#E0F2FE]'
            )}
          >
            <Moon className={cn('w-3.5 h-3.5 shrink-0', isNight ? 'text-[#7DD3FC]' : 'text-[#0284C7]')} />
            Night Mode
          </button>
        </div>

        {/* 3 Colorful 3D Telemetry Mini-Pattis */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => onViewChange('approvals')}
            className="rounded-[16px] px-2.5 py-2 text-left bg-gradient-to-b from-white via-[#FFFBEB] to-[#FEF3C7] dark:from-[#3d2a12] dark:to-[#291b0a] border-2 border-[#F59E0B] border-b-[4px] border-b-[#B45309] shadow-[0_3px_0_#B45309] hover:-translate-y-0.5 active:translate-y-[2px] active:shadow-none transition-all"
            title="Open Vendor Approvals"
          >
            <span
              className={cn(
                'block text-sm font-black font-mono tabular-nums leading-none',
                pendingApprovals > 0
                  ? 'text-[#B45309] dark:text-amber-300'
                  : 'text-[#059669] dark:text-emerald-300'
              )}
            >
              {pendingApprovals}
            </span>
            <span className="block text-[10px] font-extrabold text-[#78350F] dark:text-amber-200/80 mt-1 truncate">
              Pending
            </span>
          </button>

          <button
            type="button"
            onClick={() => onViewChange('vendors')}
            className="rounded-[16px] px-2.5 py-2 text-left bg-gradient-to-b from-white via-[#EFF6FF] to-[#DBEAFE] dark:from-[#1e3a5f] dark:to-[#172540] border-2 border-[#3B82F6] border-b-[4px] border-b-[#1D4ED8] shadow-[0_3px_0_#1D4ED8] hover:-translate-y-0.5 active:translate-y-[2px] active:shadow-none transition-all"
            title="Open All Vendors"
          >
            <span className="block text-sm font-black font-mono tabular-nums text-[#1D4ED8] dark:text-sky-300 leading-none">
              {totalVendors}
            </span>
            <span className="block text-[10px] font-extrabold text-[#1E3A8A] dark:text-sky-200/80 mt-1 truncate">
              Vendors
            </span>
          </button>

          <button
            type="button"
            onClick={() => onViewChange('features')}
            className="rounded-[16px] px-2.5 py-2 text-left bg-gradient-to-b from-white via-[#FFF1F2] to-[#FFE4E6] dark:from-[#3f1827] dark:to-[#2b121b] border-2 border-[#F43F5E] border-b-[4px] border-b-[#BE123C] shadow-[0_3px_0_#BE123C] hover:-translate-y-0.5 active:translate-y-[2px] active:shadow-none transition-all"
            title="Open Live Feature Control"
          >
            <span
              className={cn(
                'block text-sm font-black font-mono tabular-nums leading-none',
                offCount > 0
                  ? 'text-[#BE123C] dark:text-rose-300'
                  : 'text-[#059669] dark:text-emerald-300'
              )}
            >
              {offCount}
            </span>
            <span className="block text-[10px] font-extrabold text-[#881337] dark:text-rose-200/80 mt-1 truncate">
              Locked
            </span>
          </button>
        </div>

        {/* 3D Search Bar */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#2563EB] dark:text-sky-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter admin modules..."
            className="w-full h-9 pl-8 pr-8 rounded-xl bg-white/95 dark:bg-slate-900/90 border-2 border-[#93C5FD] border-b-[3px] border-b-[#3B82F6] dark:border-slate-700 text-xs font-semibold text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Colorful 3D Feature Patti List (Sky Blue + Soft Pink Shading in Day / Deep Night in Dark) */}
      <ScrollArea className="flex-1 px-3 py-3 no-scrollbar bg-gradient-to-b from-[#E8F6FF]/95 via-[#F7FBFF]/95 to-[#FCE7F3]/75 dark:from-[#0B1526] dark:via-[#0E1B31] dark:to-[#160F24]">
        <div className="space-y-5 pb-8 text-left">
          {filteredGroups.map((group) => (
            <div key={group.title} className="space-y-2.5">
              {/* Group Section Divider Strip */}
              <div className="flex items-center gap-2 px-1">
                <span
                  className={cn(
                    'inline-flex items-center px-2.5 py-0.5 rounded-lg bg-gradient-to-r border text-[10px] font-black tracking-wide shadow-sm',
                    group.headerAccent
                  )}
                >
                  {group.title}
                </span>
                <div className="h-[2px] flex-1 bg-gradient-to-r from-[#7DD3FC]/70 to-transparent dark:from-sky-800/60" />
              </div>

              {/* Every Feature Button as a Colorful 3D Patti */}
              <div className="space-y-2.5">
                {group.items.map((item) => {
                  const isActive = activeView === item.id;
                  const state = liveStatus[item.id] ?? { status: 'live', badge: 'Live' };
                  const Icon = item.icon;
                  const tone = PATTI_3D_TONES[runningIndex % PATTI_3D_TONES.length];
                  runningIndex += 1;

                  const badgeTone =
                    state.status === 'attention'
                      ? 'text-[#B45309] dark:text-amber-300'
                      : state.status === 'off'
                      ? 'text-[#BE123C] dark:text-rose-300'
                      : state.status === 'setup'
                      ? 'text-[#B45309] dark:text-amber-300'
                      : 'text-[#047857] dark:text-emerald-300';

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onViewChange(item.id)}
                      title={state.detail || `${item.label} — ${state.badge}`}
                      className={cn(
                        'w-full flex items-center justify-between gap-2 px-2.5 py-2.5 rounded-[18px] text-left border-2 border-b-[5px] transition-all duration-150',
                        isActive
                          ? 'theme-active-patti -translate-y-0.5 active:translate-y-[3px] active:shadow-none'
                          : cn(
                              tone.bar,
                              'hover:-translate-y-0.5 active:translate-y-[3px] active:shadow-none'
                            )
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span
                          className={cn(
                            'w-8 h-8 rounded-full border-2 flex items-center justify-center shrink-0',
                            isActive
                              ? 'bg-white/20 border-[#FDE047] text-[#FACC15] shadow-[0_2px_0_#1E3A8A]'
                              : tone.iconBg
                          )}
                        >
                          <Icon
                            className={cn(
                              'w-4 h-4 shrink-0 stroke-[2.5]',
                              isActive ? 'text-[#FACC15]' : tone.iconColor
                            )}
                          />
                        </span>
                        <span
                          className={cn(
                            'text-[12.5px] font-extrabold tracking-[0.01em] truncate whitespace-nowrap leading-tight',
                            isActive
                              ? 'text-white drop-shadow-[0_1px_1px_rgba(15,23,42,0.45)]'
                              : tone.titleColor
                          )}
                        >
                          {item.label}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <span
                          className={cn(
                            'text-[10.5px] font-mono font-bold tabular-nums whitespace-nowrap',
                            isActive ? 'text-[#FEF08A]' : badgeTone
                          )}
                        >
                          {state.badge}
                        </span>
                        <ChevronRight
                          className={cn(
                            'w-3.5 h-3.5 shrink-0 stroke-[2.8]',
                            isActive ? 'text-[#FACC15]' : tone.chevronColor
                          )}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </ScrollArea>

      {/* Bottom 3D Exit Button */}
      <div className="p-3 border-t-2 border-[#BAE6FD] dark:border-[#1E3A5F] bg-gradient-to-t from-[#E0F2FE]/90 to-white/90 dark:from-[#08101E] dark:to-[#0B1526] shrink-0">
        <button
          type="button"
          onClick={() => router.push('/')}
          className="w-full h-10 flex items-center justify-center gap-2 px-3 rounded-[16px] text-xs font-extrabold bg-gradient-to-b from-white via-[#F0F9FF] to-[#E0F2FE] hover:to-[#BAE6FD] dark:from-[#152542] dark:to-[#0F1B30] text-[#0369A1] dark:text-sky-200 border-2 border-[#38BDF8] border-b-[4px] border-b-[#0284C7] dark:border-[#38BDF8]/60 shadow-[0_3px_0_#0284C7] active:translate-y-[2px] active:shadow-none transition-all whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4 shrink-0 text-[#0284C7] dark:text-sky-400" />
          Exit Admin Console
        </button>
      </div>
    </aside>
  );
}
