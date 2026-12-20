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
  Gift,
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

type NavSection = {
  title: string;
  items: NavEntry[];
};

const NAV_SECTIONS: NavSection[] = [
  {
    title: 'CORE',
    items: [
      { target: 'Home', displayLabel: 'OVERVIEW', icon: LayoutGrid, iconColor: 'text-blue-600' },
      { target: 'Job House', displayLabel: 'JOB PORTAL', icon: Briefcase, iconColor: 'text-amber-500' },
      { target: 'Booking', displayLabel: 'MY OUTGOING BOOKING', icon: CalendarCheck, iconColor: 'text-orange-500' },
      { target: 'Ambassador Dashboard', displayLabel: 'REFER & EARN', icon: Gift, iconColor: 'text-purple-500' },
      { target: 'Settings', displayLabel: 'PROFILE SETTINGS', icon: UserCog, iconColor: 'text-amber-600' },
      { target: 'Appointments', displayLabel: 'ALL BOOKINGS', icon: Calendar, iconColor: 'text-rose-500' },
      { target: 'Catalog', displayLabel: 'CATALOG', icon: ShoppingCart, iconColor: 'text-emerald-600' },
      { target: 'My Catalogue', displayLabel: 'LIVE SHOP', icon: Globe, iconColor: 'text-cyan-600' },
      { target: 'Bill Book', displayLabel: 'BILL BOOK', icon: FileText, iconColor: 'text-red-500' },
      { target: 'Profile', displayLabel: 'CHANGE PASSWORD', icon: KeyRound, iconColor: 'text-rose-500' },
      { target: 'PRO version', displayLabel: 'UPGRADE PLAN', icon: Star, iconColor: 'text-amber-500' },
    ],
  },
  {
    title: 'PAYMENTS',
    items: [
      { target: 'My Wallet', displayLabel: 'WALLET', icon: Wallet, iconColor: 'text-emerald-600' },
      { target: 'Finance', displayLabel: 'FINANCE', icon: Receipt, iconColor: 'text-amber-600' },
      { target: 'Daily Report', displayLabel: 'REPORTS', icon: TrendingUp, iconColor: 'text-indigo-500' },
      { target: 'Purchase Register', displayLabel: 'PURCHASES', icon: ShoppingBag, iconColor: 'text-teal-600' },
    ],
  },
  {
    title: 'WORKSPACE',
    items: [
      { target: 'Client Book', displayLabel: 'CLIENTS', icon: Contact, iconColor: 'text-sky-600' },
      { target: 'Staff Management', displayLabel: 'MY STAFF', icon: Users, iconColor: 'text-emerald-500' },
      { target: 'Service Book', displayLabel: 'SERVICES', icon: Wrench, iconColor: 'text-orange-500' },
      { target: 'Chat', displayLabel: 'CHAT', icon: MessageSquare, iconColor: 'text-green-600' },
      { target: 'Multi Social Media Post', displayLabel: 'SOCIAL', icon: Share2, iconColor: 'text-blue-500' },
      { target: 'Promotion Hub', displayLabel: 'ADS & PROMOS', icon: Megaphone, iconColor: 'text-pink-500' },
      { target: 'AI Design Studio', displayLabel: 'AI DESIGN', icon: Sparkles, iconColor: 'text-fuchsia-500' },
      { target: 'Digital Album', displayLabel: 'DIGITAL ALBUM', icon: BookImage, iconColor: 'text-cyan-500' },
      { target: 'Business Hub', displayLabel: 'ALL MODULES', icon: LayoutGrid, iconColor: 'text-slate-600' },
    ],
  },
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
      bar: 'bg-[#EFF6FF] hover:bg-[#DBEAFE] border-[#2563EB] dark:bg-[#0e2236] shadow-[0_4px_0_#2563EB]',
      iconBg: 'bg-white dark:bg-[#0d1117] border-[#2563EB]/40',
      iconColor: 'text-[#2563EB] dark:text-sky-400',
      arrowColor: 'text-[#2563EB]',
    },
    {
      bar: 'bg-[#ECFDF5] hover:bg-[#D1FAE5] border-[#059669] dark:bg-[#0d261e] shadow-[0_4px_0_#059669]',
      iconBg: 'bg-white dark:bg-[#0d1117] border-[#059669]/40',
      iconColor: 'text-[#059669] dark:text-emerald-400',
      arrowColor: 'text-[#059669]',
    },
    {
      bar: 'bg-[#FFF1F2] hover:bg-[#FFE4E6] border-[#E11D48] dark:bg-[#2b121b] shadow-[0_4px_0_#E11D48]',
      iconBg: 'bg-white dark:bg-[#0d1117] border-[#E11D48]/40',
      iconColor: 'text-[#E11D48] dark:text-rose-400',
      arrowColor: 'text-[#E11D48]',
    },
  ];

  return (
    <div className="flex flex-col h-full bg-[#F8FAFC] dark:from-[#0b1929] dark:via-[#0d1f33] dark:to-[#091522] text-[#0F172A] dark:text-slate-100 select-none">
      {/* BRAND LOCKUP HEADER */}
      <SidebarHeader className="p-0 shrink-0">
        <div className="px-4 py-4 border-b-4 border-[#2563EB]/20 dark:border-white/10 flex items-center justify-between gap-2 bg-white dark:from-[#0d1117] dark:to-[#0d1117]">
          <button
            type="button"
            onClick={() => handleSelect('Home')}
            className="flex items-center gap-3 text-left min-w-0 group"
          >
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] border-2 border-[#1E3A8A] shadow-[0_4px_0_#1E3A8A] flex items-center justify-center shrink-0 transition-transform group-hover:scale-105">
              <Sparkles className="w-5 h-5 text-[#FACC15] stroke-[2.5]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-baseline gap-1 leading-none">
                <span className="text-[15px] font-black italic tracking-tight text-[#0284C7] drop-shadow-[0_1px_0_rgba(15,23,42,0.12)]">
                  BILLBOOK
                </span>
                <span className="text-[15px] font-black italic tracking-tight text-[#9333EA] drop-shadow-[0_1px_0_rgba(15,23,42,0.12)]">
                  PRO
                </span>
              </div>
              <p className="text-[8.5px] font-extrabold uppercase tracking-[0.08em] text-[#0F172A]/70 dark:text-slate-400 mt-1 truncate">
                VENDOR SYSTEM · <span className="text-[#F97316]">[{planCode}]</span>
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

      {/* UNIFIED 3D FEATURE PATTI NAVIGATION LIST */}
      <SidebarContent className="p-0 bg-transparent">
        <ScrollArea className="flex-1 no-scrollbar">
          <div className="px-3 py-3.5 space-y-3 pb-10">
            {/* SPECIAL THICK 3D PATTI: SPECIAL DESIGN AI AGENT */}
            <button
              type="button"
              onClick={() => handleSelect('Special Design AI Agent')}
              className={cn(
                'w-full flex items-center justify-between gap-2.5 px-3.5 py-4 rounded-[24px] text-left border-2 border-b-[5px] transition-all duration-150 bg-gradient-to-r',
                activeItem.label === 'Special Design AI Agent'
                  ? 'from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] border-[#1E3A8A] text-white shadow-[0_4px_0_#1E3A8A] active:translate-y-[3px] active:shadow-none'
                  : 'from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] border-[#1E3A8A] text-white shadow-[0_5px_0_#1E3A8A] hover:-translate-y-0.5 hover:brightness-105 active:translate-y-[3px] active:shadow-none'
              )}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-full border-2 border-white/60 bg-[#0F172A]/30 text-[#FACC15] shadow-[0_2px_0_#1E3A8A] flex items-center justify-center shrink-0">
                  <Bot className="w-5 h-5 stroke-[2.6]" />
                </span>
                <div className="min-w-0">
                  <span className="inline-block px-2 py-0.5 rounded-full bg-[#0F172A]/35 text-[#FACC15] text-[8.5px] font-black uppercase tracking-[0.14em] mb-0.5">
                    AI AGENT
                  </span>
                  <span className="block text-[14px] font-black uppercase tracking-[0.02em] leading-tight text-white">
                    SPECIAL DESIGN AI AGENT
                  </span>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 shrink-0 stroke-[3] text-[#FACC15]" />
            </button>

            {NAV_SECTIONS.flatMap((section) => section.items)
              .filter(
                (entry) => entry.target === 'Home' || softwareLocks[entry.target] !== false
              )
              .map((entry, idx) => {
                const isActive = activeItem.label === entry.target;
                const Icon = entry.icon;
                const tone = PASTEL_PATTI_TONES[idx % PASTEL_PATTI_TONES.length];

                return (
                  <button
                    key={entry.target}
                    type="button"
                    onClick={() => handleSelect(entry.target)}
                    className={cn(
                      'w-full flex items-center justify-between gap-2.5 px-3 py-3 rounded-[24px] text-left border-2 border-b-[4px] transition-all duration-150',
                      isActive
                        ? 'bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white border-[#1E3A8A] shadow-[0_4px_0_#1E3A8A] active:translate-y-[3px] active:shadow-none'
                        : cn(
                            tone.bar,
                            'text-[#0F172A] dark:text-white hover:-translate-y-0.5 active:translate-y-[3px] active:shadow-none'
                          )
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={cn(
                          'w-8 h-8 rounded-full border-2 flex items-center justify-center shrink-0',
                          isActive
                            ? 'bg-white/20 border-white/60 text-[#FACC15]'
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
                          'text-[14px] font-black uppercase tracking-[0.02em] truncate leading-tight',
                          isActive ? 'text-white' : 'text-[#0F172A] dark:text-white'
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
                  className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-full border-2 border-[#E11D48] bg-[#FFF1F2] hover:bg-[#FFE4E6] dark:bg-rose-950/60 text-[#E11D48] dark:text-rose-200 shadow-[0_4px_0_#BE123C] hover:-translate-y-0.5 active:translate-y-[3px] active:shadow-none transition-all duration-150"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-full bg-[#E11D48] text-[#FACC15] flex items-center justify-center shrink-0">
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
