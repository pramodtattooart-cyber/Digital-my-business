'use client';

import React, { useEffect, useState } from 'react';
import {
  Settings as SettingsIcon,
  Power,
  User,
  ChevronDown,
  Sun,
  Moon,
  Languages,
  Bell,
  LayoutGrid,
  UserPlus,
} from 'lucide-react';
import { useAppState } from '@/context/app-state-provider';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useAuth } from '@/firebase';
import { signOut } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import NextImage from 'next/image';
import { resolveBrandLogo, BRAND_NAME } from '@/lib/brand-logo';
import { useToast } from '@/hooks/use-toast';

export default function AppHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  const auth = useAuth();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const { toast } = useToast();

  const {
    setHomeScreen,
    activeOperator,
    setActiveOperator,
    isGuestMode,
    setIsGuestMode,
    currentUser,
    businessDetails,
    setLanguage,
    language,
  } = useAppState();

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  const handleLogout = async () => {
    try {
      if (isGuestMode) {
        setIsGuestMode(false);
        setHomeScreen('Home');
        toast({ title: 'GUEST SESSION ENDED' });
        router.replace('/login');
        return;
      }
      if (activeOperator) {
        setActiveOperator(null);
        setHomeScreen('Home');
        toast({ title: 'STAFF SESSION ENDED' });
        return;
      }

      if (auth) {
        await signOut(auth);
        setIsGuestMode(false);
        setHomeScreen('Home');
        toast({ title: 'LOGOUT SUCCESSFUL ✓' });
        router.replace('/login');
      }
    } catch (error) {
      console.error('Sign out error:', error);
      toast({ variant: 'destructive', title: 'Logout failed' });
    }
  };

  const effectiveLogo = resolveBrandLogo(businessDetails.logo);
  const displayName = (activeOperator?.name || currentUser?.displayName || businessDetails.name || 'VENDOR').split(' ')[0];
  const accountRole = activeOperator
    ? 'Staff Member'
    : isGuestMode
      ? 'Guest Explorer'
      : 'Vendor Owner';

  const handleUpgradeFromGuest = () => {
    setIsGuestMode(false);
    setHomeScreen('Home');
    router.replace('/login?tab=register');
  };

  return (
    <header className="sticky top-0 z-[200] w-full border-b-4 border-[#2563EB]/20 dark:border-white/15 bg-white/95 dark:bg-[#0d1117] shrink-0 transition-colors backdrop-blur-sm">
      <div className="flex h-14 sm:h-16 items-center justify-between px-3 sm:px-6 w-full gap-4">
        {/* LEFT ZONE: Sidebar trigger + Brand Wordmark */}
        <div className="flex items-center gap-3 shrink-0 min-w-0">
          {children}
          <button
            type="button"
            onClick={() => setHomeScreen('Home')}
            className="flex items-center gap-2.5 cursor-pointer group shrink-0"
          >
            <div className="h-8 w-8 sm:h-9 sm:w-9 relative rounded-full overflow-hidden border-2 border-[#2563EB] bg-[#EFF6FF] shadow-[0_3px_0_#1E3A8A] flex items-center justify-center shrink-0">
              <NextImage src={effectiveLogo} alt={BRAND_NAME} fill className="object-contain p-0.5" unoptimized />
            </div>
            <span className="text-sm sm:text-base font-black italic tracking-tight uppercase bg-gradient-to-r from-[#0284C7] via-[#9333EA] to-[#F97316] bg-clip-text text-transparent drop-shadow-[0_1px_0_rgba(15,23,42,0.12)] whitespace-nowrap">
              {BRAND_NAME}
            </span>
          </button>
        </div>

        {/* RIGHT ZONE: Theme toggle + Alerts + All Modules Grid + Profile Capsule */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label="Toggle theme"
            className="h-9 w-9 rounded-full border-2 border-[#059669] dark:border-white/25 bg-[#ECFDF5] dark:bg-[#161b22] hover:bg-[#D1FAE5] dark:hover:bg-white/10 shadow-[0_4px_0_#047857] flex items-center justify-center text-[#0F172A] dark:text-amber-400 transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4 text-[#059669]" />}
          </button>

          <button
            type="button"
            onClick={() => setHomeScreen('Appointments')}
            aria-label="Notifications and bookings"
            className="relative h-9 w-9 rounded-full border-2 border-[#E11D48] dark:border-white/25 bg-[#FFF1F2] dark:bg-[#161b22] hover:bg-[#FFE4E6] dark:hover:bg-white/10 shadow-[0_4px_0_#BE123C] flex items-center justify-center text-[#E11D48] dark:text-white transition-colors"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-gradient-to-r from-[#2563EB] via-[#9333EA] to-[#EC4899] text-[#FACC15] text-[9px] font-black flex items-center justify-center border border-white dark:border-[#0d1117]">
              !
            </span>
          </button>

          <button
            type="button"
            onClick={() => setHomeScreen(title === 'Business Hub' ? 'Home' : 'Business Hub')}
            aria-label="All Modules"
            className="h-9 w-9 rounded-full border-2 border-[#2563EB] dark:border-white/25 bg-[#EFF6FF] dark:bg-[#161b22] hover:bg-[#DBEAFE] dark:hover:bg-white/10 shadow-[0_4px_0_#1E3A8A] flex items-center justify-center text-[#2563EB] dark:text-white transition-colors"
          >
            <LayoutGrid className="w-4 h-4" />
          </button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex items-center gap-2 pl-1.5 pr-3 py-1 bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white border-2 border-[#1E3A8A] dark:border-white/25 rounded-full shadow-[0_4px_0_#1E3A8A] hover:brightness-105 transition-all cursor-pointer shrink-0"
              >
                <Avatar className="h-7 w-7 border border-white/60 rounded-full overflow-hidden">
                  <AvatarImage src={currentUser?.photoURL} className="object-cover" />
                  <AvatarFallback className="bg-[#0F172A] text-[#FACC15] font-black text-[11px]">
                    {displayName[0]?.toUpperCase() || 'V'}
                  </AvatarFallback>
                </Avatar>
                <span className="hidden sm:inline text-[11px] font-black uppercase tracking-wide text-white max-w-[100px] truncate">
                  {displayName}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
              </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent
              align="end"
              className="bg-white dark:bg-[#161b22] border-2 border-b-[4px] border-[#2563EB] dark:border-white/15 rounded-[24px] p-2 w-60 shadow-[0_6px_16px_rgba(37,99,235,0.16)]"
            >
              <DropdownMenuLabel className="p-3 bg-[#EFF6FF] dark:bg-white/5 rounded-2xl mb-1.5 flex items-center gap-3">
                <div className="h-9 w-9 bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] rounded-full flex items-center justify-center text-[#FACC15]">
                  <User className="w-4 h-4" />
                </div>
                <div className="flex flex-col text-left min-w-0">
                  <span className="text-xs font-black uppercase truncate">{displayName}</span>
                  <span className="text-[10px] font-semibold text-slate-500">{accountRole}</span>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuItem
                onClick={() => setHomeScreen('Settings')}
                className="p-2.5 font-bold text-xs rounded-xl flex items-center gap-3 cursor-pointer"
              >
                <SettingsIcon className="h-4 w-4" /> Profile Settings
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => setLanguage(language === 'EN' ? 'HI' : 'EN')}
                className="p-2.5 font-bold text-xs rounded-xl flex items-center gap-3 cursor-pointer"
              >
                <Languages className="h-4 w-4" /> {language === 'EN' ? 'हिंदी (Hindi)' : 'English (US)'}
              </DropdownMenuItem>
              {isGuestMode && (
                <DropdownMenuItem
                  onClick={handleUpgradeFromGuest}
                  className="p-2.5 font-bold text-xs rounded-xl text-emerald-600 dark:text-emerald-400 flex items-center gap-3 cursor-pointer"
                >
                  <UserPlus className="h-4 w-4" /> Create Full Account
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator className="my-1" />
              <DropdownMenuItem
                onClick={handleLogout}
                className="p-2.5 font-bold text-xs rounded-xl text-red-600 flex items-center gap-3 cursor-pointer"
              >
                <Power className="h-4 w-4" /> {isGuestMode ? 'Exit Guest Mode' : 'Log Out'}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
