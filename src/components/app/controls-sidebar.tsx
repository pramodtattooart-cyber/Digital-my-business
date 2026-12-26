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
import { resolveVendorPresentation } from '@/lib/brand-logo';
import { VendorLogoMark } from '@/components/app/vendor-logo-mark';
import { isSidebarFeatureVisible } from '@/lib/feature-visibility';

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
  { target: 'My Catalogue', displayLabel: 'LIVE SHOP WEBSITE', icon: Globe, iconColor: 'text-cyan-600' },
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
      bar: 'bg-gradient-to-b from-white via-[#F5FAFF] to-[#E8F2FF] hover:from-white hover:to-[#DBEAFE] border-blue-200 border-b-blue-300 dark:from-[#1e3a5f] dark:to-[#172540] dark:border-sky-700/60 shadow-[0_3px_0_#BFDBFE,0_6px_12px_rgba(15,23,42,0.06),inset_0_2px_0_rgba(255,255,255,0.95)]',
      iconBg: 'bg-white dark:from-[#0f172a] dark:to-[#1e293b] border-blue-200 shadow-[0_2px_0_#DBEAFE]',
      iconColor: 'text-blue-600 dark:text-sky-400',
      arrowColor: 'text-blue-400 dark:text-sky-300',
    },
    {
      bar: 'bg-gradient-to-b from-white via-[#F4FCF8] to-[#E3F9EE] hover:from-white hover:to-[#D1FAE5] border-emerald-200 border-b-emerald-300 dark:from-[#11382c] dark:to-[#0d261e] dark:border-emerald-700/60 shadow-[0_3px_0_#A7F3D0,0_6px_12px_rgba(15,23,42,0.06),inset_0_2px_0_rgba(255,255,255,0.95)]',
      iconBg: 'bg-white dark:from-[#0f172a] dark:to-[#1e293b] border-emerald-200 shadow-[0_2px_0_#D1FAE5]',
      iconColor: 'text-emerald-600 dark:text-emerald-400',
      arrowColor: 'text-emerald-400 dark:text-emerald-300',
    },
    {
      bar: 'bg-gradient-to-b from-white via-[#FFF7F8] to-[#FFECF0] hover:from-white hover:to-[#FFE4E6] border-rose-200 border-b-rose-300 dark:from-[#3f1827] dark:to-[#2b121b] dark:border-rose-700/60 shadow-[0_3px_0_#FECDD3,0_6px_12px_rgba(15,23,42,0.06),inset_0_2px_0_rgba(255,255,255,0.95)]',
      iconBg: 'bg-white dark:from-[#0f172a] dark:to-[#1e293b] border-rose-200 shadow-[0_2px_0_#FFE4E6]',
      iconColor: 'text-rose-500 dark:text-rose-400',
      arrowColor: 'text-rose-400 dark:text-rose-300',
    },
    {
      bar: 'bg-gradient-to-b from-white via-[#FFFDF5] to-[#FEF7DB] hover:from-white hover:to-[#FEF3C7] border-amber-200 border-b-amber-300 dark:from-[#3d2a12] dark:to-[#291b0a] dark:border-amber-700/60 shadow-[0_3px_0_#FDE68A,0_6px_12px_rgba(15,23,42,0.06),inset_0_2px_0_rgba(255,255,255,0.95)]',
      iconBg: 'bg-white dark:from-[#0f172a] dark:to-[#1e293b] border-amber-200 shadow-[0_2px_0_#FEF3C7]',
      iconColor: 'text-amber-600 dark:text-amber-400',
      arrowColor: 'text-amber-400 dark:text-amber-300',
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
            {(() => {
              const vendorBrand = resolveVendorPresentation({
                businessName: businessDetails?.name,
                ownerName: businessDetails?.ownerName,
                logo: businessDetails?.logo,
                displayName: currentUser?.displayName || user?.displayName,
                photoURL: currentUser?.photoURL || user?.photoURL,
                isGuest: isGuestMode || Boolean(currentUser?.isGuest),
                forceVendorMode: true,
              });
              return (
                <>
                  <div
                    className={cn(
                      'w-14 h-12 rounded-xl bg-white border-2 shadow-sm flex items-center justify-center overflow-hidden shrink-0 transition-transform group-hover:scale-105',
                      vendorBrand.imageSrc ? 'p-0.5' : 'p-0'
                    )}
                    style={{ borderColor: 'var(--brand-primary)' }}
                  >
                    <VendorLogoMark brand={vendorBrand} initialsClassName="text-base" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-1 leading-none">
                      <span className="text-[13px] font-black italic uppercase tracking-tight theme-gradient-text truncate max-w-[140px]">
                        {vendorBrand.name}
                      </span>
                    </div>
                    <p className="text-[8.5px] font-extrabold uppercase tracking-[0.08em] text-muted-foreground mt-1 truncate">
                      {vendorBrand.hasVendorProfile ? 'BUSINESS HUB' : 'VENDOR SYSTEM'} · <span className="text-primary">[{planCode}]</span>
                    </p>
                  </div>
                </>
              );
            })()}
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
              (entry) =>
                (entry.target === 'Home' || softwareLocks[entry.target] !== false) &&
                isSidebarFeatureVisible(businessDetails?.featureVisibility, entry.target)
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
                        'text-[15px] font-black uppercase tracking-[0.01em] truncate leading-tight',
                        isActive ? 'text-white drop-shadow-[0_1px_1px_rgba(15,23,42,0.35)]' : 'text-[#0F172A] dark:text-white'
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
            {isSidebarFeatureVisible(businessDetails?.featureVisibility, 'Special Design AI Agent') && (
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
                    <span className="block text-[15.5px] font-black uppercase tracking-[0.01em] leading-tight text-white drop-shadow-[0_1px_2px_rgba(15,23,42,0.4)]">
                      SPECIAL DESIGN AI AGENT
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 shrink-0 stroke-[3] text-[#FACC15]" />
              </button>
            )}

            {OTHER_NAV_ITEMS.filter(
              (entry) =>
                (entry.target === 'Home' || softwareLocks[entry.target] !== false) &&
                isSidebarFeatureVisible(businessDetails?.featureVisibility, entry.target)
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
                        'text-[15px] font-black uppercase tracking-[0.01em] truncate leading-tight',
                        isActive ? 'text-white drop-shadow-[0_1px_1px_rgba(15,23,42,0.35)]' : 'text-[#0F172A] dark:text-white'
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
                  className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-full border-2 border-rose-200 border-b-[4px] border-b-rose-300 bg-gradient-to-b from-white via-[#FFF7F8] to-[#FFECF0] hover:to-[#FFE4E6] dark:from-[#4c1022] dark:to-[#2d0a15] text-rose-600 dark:text-rose-200 shadow-[0_3px_0_#FECDD3,0_6px_12px_rgba(15,23,42,0.06),inset_0_2px_0_rgba(255,255,255,0.9)] hover:-translate-y-0.5 active:translate-y-[3px] active:shadow-none transition-all duration-150"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-full bg-rose-500 text-white shadow-[0_2px_0_#FDA4AF] flex items-center justify-center shrink-0">
                      <Power className="w-4 h-4 shrink-0 stroke-[2.5]" />
                    </span>
                    <span className="text-[15px] font-black uppercase tracking-[0.01em] leading-tight">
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
