'use client';

import * as React from 'react';
import {
  SidebarHeader,
  SidebarContent,
  useSidebar,
} from '@/components/ui/sidebar';
import type { MenuDataItem } from '@/lib/menu-data';
import { useAuth, useUser } from '@/firebase';
import { signOut } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import {
  LayoutGrid,
  Briefcase,
  CalendarCheck,
  UserCog,
  Calendar,
  ShoppingCart,
  Globe,
  FileText,
  KeyRound,
  Star,
  Wallet,
  TrendingUp,
  Users,
  Contact,
  MessageSquare,
  Share2,
  Megaphone,
  Wrench,
  Power,
  ChevronRight,
  Sparkles,
  BookImage,
  ShoppingBag,
  Receipt,
  Bot,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAppState } from '@/context/app-state-provider';
import { ScrollArea } from '@/components/ui/scroll-area';
import { BRAND_NAME, resolveBrandLogo } from '@/lib/brand-logo';

interface ControlsSidebarProps {
  activeItem: Pick<MenuDataItem, 'label'>;
  setActiveItem: (item: Pick<MenuDataItem, 'label'>) => void;
}

type NavEntry = {
  target: string;
  displayLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
};

const TOP_NAV_ITEMS: NavEntry[] = [
  { target: 'Bill Book', displayLabel: 'BILL BOOK', icon: FileText, iconColor: 'text-red-500' },
  { target: 'My Catalogue', displayLabel: 'LIVE SHOP', icon: Globe, iconColor: 'text-cyan-600' },
  { target: 'Catalog', displayLabel: 'CATALOG', icon: ShoppingCart, iconColor: 'text-emerald-600' },
  { target: 'Booking', displayLabel: 'MY OUTGOING BOOKING', icon: CalendarCheck, iconColor: 'text-orange-500' },
  { target: 'Finance', displayLabel: 'FINANCE', icon: Receipt, iconColor: 'text-amber-600' },
  { target: 'My Wallet', displayLabel: 'WALLET', icon: Wallet, iconColor: 'text-emerald-600' },
  { target: 'Client Book', displayLabel: 'CLIENTS', icon: Contact, iconColor: 'text-sky-600' },
  { target: 'Service Book', displayLabel: 'SERVICES', icon: Wrench, iconColor: 'text-orange-500' },
  { target: 'Chat', displayLabel: 'CHAT', icon: MessageSquare, iconColor: 'text-green-600' },
  { target: 'Digital Album', displayLabel: 'DIGITAL ALBUM', icon: BookImage, iconColor: 'text-cyan-500' },
];

const OTHER_NAV_ITEMS: NavEntry[] = [
  { target: 'Home', displayLabel: 'OVERVIEW', icon: LayoutGrid, iconColor: 'text-blue-600' },
  { target: 'Appointments', displayLabel: 'ALL BOOKINGS', icon: Calendar, iconColor: 'text-rose-500' },
  { target: 'Daily Report', displayLabel: 'REPORTS', icon: TrendingUp, iconColor: 'text-indigo-500' },
  { target: 'Purchase Register', displayLabel: 'PURCHASES', icon: ShoppingBag, iconColor: 'text-teal-600' },
  { target: 'Staff Management', displayLabel: 'MY STAFF', icon: Users, iconColor: 'text-emerald-500' },
  { target: 'Multi Social Media Post', displayLabel: 'SOCIAL', icon: Share2, iconColor: 'text-blue-500' },
  { target: 'Promotion Hub', displayLabel: 'ADS & PROMOS', icon: Megaphone, iconColor: 'text-pink-500' },
  { target: 'AI Design Studio', displayLabel: 'AI DESIGN', icon: Sparkles, iconColor: 'text-fuchsia-500' },
  { target: 'Settings', displayLabel: 'PROFILE SETTINGS', icon: UserCog, iconColor: 'text-amber-600' },
  { target: 'Profile', displayLabel: 'CHANGE PASSWORD', icon: KeyRound, iconColor: 'text-rose-500' },
  { target: 'PRO version', displayLabel: 'UPGRADE PLAN', icon: Star, iconColor: 'text-amber-500' },
  { target: 'Business Hub', displayLabel: 'ALL MODULES', icon: LayoutGrid, iconColor: 'text-slate-600' },
  { target: 'Job House', displayLabel: 'JOB PORTAL', icon: Briefcase, iconColor: 'text-amber-500' },
];

export default function ControlsSidebar({ activeItem, setActiveItem }: ControlsSidebarProps) {
  const auth = useAuth();
  const { user } = useUser();
  const router = useRouter();
  const { setOpenMobile, isMobile } = useSidebar();
  const {
    activeOperator,
    setActiveOperator,
    setHomeScreen,
    softwareLocks,
    isGuestMode,
    setIsGuestMode,
    currentUser,
    businessDetails,
  } = useAppState();

  const handleSelect = (target: string) => {
    setActiveItem({ label: target });
    if (isMobile) {
      setOpenMobile(false);
    }
  };

  const handleLogout = async () => {
    if (isGuestMode) {
      setIsGuestMode(false);
      setHomeScreen('Home');
      router.replace('/login');
    } else if (activeOperator) {
      setActiveOperator(null);
      setHomeScreen('Home');
    } else if (auth) {
      try {
        await signOut(auth);
        setIsGuestMode(false);
        setHomeScreen('Home');
        router.replace('/login');
      } catch (error) {
        console.error('Logout error:', error);
      }
    }
    setOpenMobile(false);
  };

  const planCode = currentUser?.planCode || 'PAID_1Y';

  const PASTEL_PATTI_TONES = [
    {
      bar: 'bg-gradient-to-b from-white via-[#EFF6FF] to-[#DBEAFE] hover:from-white hover:to-[#BFDBFE] border-[#3B82F6] border-b-[#1D4ED8] dark:from-[#1e3a5f] dark:to-[#172540] dark:border-[#38BDF8] shadow-[0_5px_0_#1D4ED8,0_10px_16px_rgba(15,23,42,0.18),inset_0_2px_0_rgba(255,255,255,0.95)]',
      iconBg: 'bg-gradient-to-b from-[#EFF6FF] to-white dark:from-[#0f172a] dark:to-[#1e293b] border-[#2563EB] shadow-[0_2px_0_#1D4ED8,inset_0_1px_2px_rgba(255,255,255,0.9)]',
      iconColor: 'text-[#2563EB] dark:text-sky-400',
      arrowColor: 'text-[#2563EB] dark:text-sky-300',
    },
    {
      bar: 'bg-gradient-to-b from-white via-[#ECFDF5] to-[#D1FAE5] hover:from-white hover:to-[#A7F3D0] border-[#10B981] border-b-[#047857] dark:from-[#11382c] dark:to-[#0d261e] dark:border-[#34D399] shadow-[0_5px_0_#047857,0_10px_16px_rgba(15,23,42,0.18),inset_0_2px_0_rgba(255,255,255,0.95)]',
      iconBg: 'bg-gradient-to-b from-[#ECFDF5] to-white dark:from-[#0f172a] dark:to-[#1e293b] border-[#059669] shadow-[0_2px_0_#047857,inset_0_1px_2px_rgba(255,255,255,0.9)]',
      iconColor: 'text-[#059669] dark:text-emerald-400',
      arrowColor: 'text-[#059669] dark:text-emerald-300',
    },
    {
      bar: 'bg-gradient-to-b from-white via-[#FFF1F2] to-[#FFE4E6] hover:from-white hover:to-[#FECDD3] border-[#F43F5E] border-b-[#BE123C] dark:from-[#3f1827] dark:to-[#2b121b] dark:border-[#FB7185] shadow-[0_5px_0_#BE123C,0_10px_16px_rgba(15,23,42,0.18),inset_0_2px_0_rgba(255,255,255,0.95)]',
      iconBg: 'bg-gradient-to-b from-[#FFF1F2] to-white dark:from-[#0f172a] dark:to-[#1e293b] border-[#E11D48] shadow-[0_2px_0_#BE123C,inset_0_1px_2px_rgba(255,255,255,0.9)]',
      iconColor: 'text-[#E11D48] dark:text-rose-400',
      arrowColor: 'text-[#E11D48] dark:text-rose-300',
    },
    {
      bar: 'bg-gradient-to-b from-white via-[#FFFBEB] to-[#FEF3C7] hover:from-white hover:to-[#FDE68A] border-[#F59E0B] border-b-[#B45309] dark:from-[#3d2a12] dark:to-[#291b0a] dark:border-[#FBBF24] shadow-[0_5px_0_#B45309,0_10px_16px_rgba(15,23,42,0.18),inset_0_2px_0_rgba(255,255,255,0.95)]',
      iconBg: 'bg-gradient-to-b from-[#FFFBEB] to-white dark:from-[#0f172a] dark:to-[#1e293b] border-[#D97706] shadow-[0_2px_0_#B45309,inset_0_1px_2px_rgba(255,255,255,0.9)]',
      iconColor: 'text-[#D97706] dark:text-amber-400',
      arrowColor: 'text-[#D97706] dark:text-amber-300',
    },
  ];

  return (
    <div className="flex flex-col h-full theme-sidebar-surface text-foreground select-none shadow-[inset_2px_0_0_rgba(255,255,255,0.45),inset_-3px_0_8px_rgba(15,23,42,0.12)]">
      {/* BRAND LOCKUP HEADER - 3D POP-OUT PLATE */}
      <SidebarHeader className="p-2.5 pb-1 shrink-0 bg-transparent">
        <div className="px-3.5 py-3.5 rounded-[20px] theme-card-3d flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => handleSelect('Home')}
            className="flex items-center gap-3 text-left min-w-0 group"
          >
            <div
              className="w-16 h-12 rounded-xl bg-white border-2 shadow-sm flex items-center justify-center overflow-hidden p-0.5 shrink-0 transition-transform group-hover:scale-105"
              style={{ borderColor: 'var(--brand-primary)' }}
            >
              <img
                src={resolveBrandLogo(businessDetails?.logo)}
                alt={BRAND_NAME}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-baseline gap-1 leading-none">
                <span className="text-[13px] font-black italic tracking-tight theme-gradient-text">
                  DIGITAL MY BUSINESS
                </span>
              </div>
              <p className="text-[8.5px] font-extrabold uppercase tracking-[0.08em] text-muted-foreground mt-1 truncate">
                VENDOR SYSTEM · <span className="text-primary">[{planCode}]</span>
              </p>
            </div>
          </button>

          {isMobile && (
            <button
              type="button"
              onClick={() => setOpenMobile(false)}
              className="p-1.5 rounded-full text-[#0F172A] dark:text-slate-300 hover:bg-[#EFF6FF]"
              aria-label="Close sidebar"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </SidebarHeader>

      {/* UNIFIED 3D FEATURE PATTI NAVIGATION LIST ON GREY BACKDROP */}
      <SidebarContent className="p-0 bg-transparent">
        <ScrollArea className="flex-1 no-scrollbar">
          <div className="px-3 py-3 space-y-3.5 pb-12">
            {TOP_NAV_ITEMS.filter(
              (entry) => entry.target === 'Home' || softwareLocks[entry.target] !== false
            ).map((entry, idx) => {
              const isActive = activeItem.label === entry.target;
              const Icon = entry.icon;
              const tone = PASTEL_PATTI_TONES[idx % PASTEL_PATTI_TONES.length];

              return (
                <button
                  key={entry.target}
                  type="button"
                  onClick={() => handleSelect(entry.target)}
                  className={cn(
                    'w-full flex items-center justify-between gap-2.5 px-3 py-3 rounded-[20px] text-left border-2 border-b-[5px] transition-all duration-150',
                    isActive
                      ? 'theme-active-patti -translate-y-0.5 active:translate-y-[4px] active:shadow-none'
                      : cn(
                          tone.bar,
                          'text-[#0F172A] dark:text-white hover:-translate-y-1 active:translate-y-[4px] active:shadow-none'
                        )
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={cn(
                        'w-8 h-8 rounded-full border-2 flex items-center justify-center shrink-0',
                        isActive
                          ? 'bg-white/20 border-[#FDE047] text-[#FACC15] shadow-[0_2px_0_#1E3A8A]'
                          : cn(tone.iconBg)
                      )}
                    >
                      <Icon
                        className={cn(
                          'w-4 h-4 shrink-0 stroke-[2.6]',
                          isActive ? 'text-[#FACC15]' : tone.iconColor
                        )}
                      />
                    </span>
                    <span
                      className={cn(
                        'text-[13.5px] font-black uppercase tracking-[0.02em] truncate leading-tight',
                        isActive ? 'text-white drop-shadow-[0_1px_1px_rgba(15,23,42,0.45)]' : 'text-[#0F172A] dark:text-white'
                      )}
                    >
                      {entry.displayLabel}
                    </span>
                  </div>
                  <ChevronRight
                    className={cn(
                      'w-4 h-4 shrink-0 stroke-[2.8]',
                      isActive ? 'text-[#FACC15]' : tone.arrowColor
                    )}
                  />
                </button>
              );
            })}

            {/* SPECIAL THICK 3D PATTI: SPECIAL DESIGN AI AGENT */}
            <button
              type="button"
              onClick={() => handleSelect('Special Design AI Agent')}
              className={cn(
                'w-full flex items-center justify-between gap-2.5 px-3.5 py-4 rounded-[22px] text-left border-2 border-b-[6px] transition-all duration-150 theme-active-patti',
                activeItem.label === 'Special Design AI Agent'
                  ? 'active:translate-y-[4px] active:shadow-none'
                  : 'hover:-translate-y-1 hover:brightness-105 active:translate-y-[4px] active:shadow-none'
              )}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-full border-2 border-[#FDE047] bg-[#0F172A]/35 text-[#FACC15] shadow-[0_3px_0_#1E3A8A] flex items-center justify-center shrink-0">
                  <Bot className="w-5 h-5 stroke-[2.6]" />
                </span>
                <div className="min-w-0">
                  <span className="inline-block px-2 py-0.5 rounded-full bg-[#0F172A]/35 text-[#FACC15] text-[8.5px] font-black uppercase tracking-[0.14em] mb-0.5">
                    AI AGENT
                  </span>
                  <span className="block text-[14px] font-black uppercase tracking-[0.02em] leading-tight text-white drop-shadow-[0_1px_2px_rgba(15,23,42,0.5)]">
                    SPECIAL DESIGN AI AGENT
                  </span>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 shrink-0 stroke-[3] text-[#FACC15]" />
            </button>

            {OTHER_NAV_ITEMS.filter(
              (entry) => entry.target === 'Home' || softwareLocks[entry.target] !== false
            ).map((entry, idx) => {
              const isActive = activeItem.label === entry.target;
              const Icon = entry.icon;
              const tone = PASTEL_PATTI_TONES[(idx + TOP_NAV_ITEMS.length) % PASTEL_PATTI_TONES.length];

              return (
                <button
                  key={entry.target}
                  type="button"
                  onClick={() => handleSelect(entry.target)}
                  className={cn(
                    'w-full flex items-center justify-between gap-2.5 px-3 py-3 rounded-[20px] text-left border-2 border-b-[5px] transition-all duration-150',
                    isActive
                      ? 'theme-active-patti -translate-y-0.5 active:translate-y-[4px] active:shadow-none'
                      : cn(
                          tone.bar,
                          'text-[#0F172A] dark:text-white hover:-translate-y-1 active:translate-y-[4px] active:shadow-none'
                        )
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={cn(
                        'w-8 h-8 rounded-full border-2 flex items-center justify-center shrink-0',
                        isActive
                          ? 'bg-white/20 border-[#FDE047] text-[#FACC15] shadow-[0_2px_0_#1E3A8A]'
                          : cn(tone.iconBg)
                      )}
                    >
                      <Icon
                        className={cn(
                          'w-4 h-4 shrink-0 stroke-[2.6]',
                          isActive ? 'text-[#FACC15]' : tone.iconColor
                        )}
                      />
                    </span>
                    <span
                      className={cn(
                        'text-[13.5px] font-black uppercase tracking-[0.02em] truncate leading-tight',
                        isActive ? 'text-white drop-shadow-[0_1px_1px_rgba(15,23,42,0.45)]' : 'text-[#0F172A] dark:text-white'
                      )}
                    >
                      {entry.displayLabel}
                    </span>
                  </div>
                  <ChevronRight
                    className={cn(
                      'w-4 h-4 shrink-0 stroke-[2.8]',
                      isActive ? 'text-[#FACC15]' : tone.arrowColor
                    )}
                  />
                </button>
              );
            })}

            {(user || activeOperator || isGuestMode) && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-full border-2 border-[#E11D48] border-b-[5px] border-b-[#9F1239] bg-gradient-to-b from-white via-[#FFF1F2] to-[#FFE4E6] hover:to-[#FECDD3] dark:from-[#4c1022] dark:to-[#2d0a15] text-[#E11D48] dark:text-rose-200 shadow-[0_5px_0_#9F1239,0_10px_16px_rgba(15,23,42,0.18),inset_0_2px_0_rgba(255,255,255,0.9)] hover:-translate-y-1 active:translate-y-[4px] active:shadow-none transition-all duration-150"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-full bg-[#E11D48] text-[#FACC15] shadow-[0_2px_0_#881337] flex items-center justify-center shrink-0">
                      <Power className="w-4 h-4 shrink-0 stroke-[2.5]" />
                    </span>
                    <span className="text-[13.5px] font-black uppercase tracking-[0.02em] leading-tight">
                      {isGuestMode ? 'EXIT GUEST MODE' : 'LOG OUT'}
                    </span>
                  </div>
                </button>
              </div>
            )}
          </div>
        </ScrollArea>
      </SidebarContent>
    </div>
  );
}
