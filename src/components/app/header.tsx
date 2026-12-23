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
  Loader2,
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
import { PWAInstallButton } from '@/components/app/pwa-install-button';
import { GlobalBackButton } from '@/components/global/global-back-button';
import { GlobalSearchButton } from '@/components/global/global-search';
import { GlobalThemeSwitcher } from '@/components/global/global-theme-switcher';
import { OfficialGoogleLogo } from '@/components/auth/google-signin-button';
import { signInWithGoogleOneClick } from '@/lib/google-auth-client';

export default function AppHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  const auth = useAuth();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [isSwitchingGoogle, setIsSwitchingGoogle] = useState(false);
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

  const handleSwitchGoogleAccount = async () => {
    if (isSwitchingGoogle) return;
    setIsSwitchingGoogle(true);
    try {
      const res = await signInWithGoogleOneClick(auth);
      if (!res.success || !res.verifiedUser || !res.profile) {
        if (!res.cancelled) {
          toast({
            variant: 'destructive',
            title: 'Google Account Switch Failed',
            description: res.errorMessage || 'Could not switch Google account.',
          });
        }
        return;
      }

      setIsGuestMode(false);
      setActiveOperator(null);
      try {
        window.sessionStorage.removeItem('dmb_guest_mode');
        window.localStorage.removeItem('dmb_guest_mode');
      } catch {
        // ignore
      }
      setHomeScreen('Home');
      toast({
        title: res.isNewAccount
          ? 'New Google Account Created ✓'
          : 'Switched Google Account ✓',
        description: `Signed in as ${res.profile.businessName} (${res.verifiedUser.email})`,
      });
      router.replace('/workspace');
    } finally {
      setIsSwitchingGoogle(false);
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
    <header className="sticky top-0 z-[200] w-full theme-header shrink-0">
      <div className="flex h-16 sm:h-[74px] items-center justify-between px-2.5 sm:px-6 w-full gap-2 sm:gap-4">
        {/* LEFT ZONE: Sidebar trigger + Universal Back + Brand Wordmark */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0 min-w-0">
          {children}
          <GlobalBackButton compact />
          <button
            type="button"
            onClick={() => setHomeScreen('Home')}
            className="flex items-center gap-2 sm:gap-3 cursor-pointer group shrink-0 min-w-0"
          >
            <div
              className="h-11 w-16 sm:h-13 sm:w-22 relative rounded-xl overflow-hidden border-2 bg-white shadow-sm flex items-center justify-center shrink-0"
              style={{ borderColor: 'var(--brand-border)' }}
            >
              <NextImage src={effectiveLogo} alt={BRAND_NAME} fill className="object-contain p-0.5" unoptimized />
            </div>
            <span className="hidden md:inline text-sm sm:text-base font-black italic tracking-tight uppercase theme-gradient-text whitespace-nowrap">
              {BRAND_NAME}
            </span>
          </button>
        </div>

        {/* RIGHT ZONE: 3D Global Search + Global Theme + Alerts + All Modules + Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <GlobalSearchButton placeholder="Search..." />
          <GlobalThemeSwitcher compact />

          <div className="hidden xl:block">
            <PWAInstallButton />
          </div>

          <button
            type="button"
            onClick={() => setHomeScreen('Appointments')}
            aria-label="Notifications and bookings"
            className="relative h-10 w-10 rounded-full theme-btn-3d-soft flex items-center justify-center text-primary"
          >
            <Bell className="w-4 h-4" />
            <span
              className="absolute -top-0.5 -right-0.5 h-4 min-w-[16px] px-1 rounded-full text-white text-[9px] font-black flex items-center justify-center border border-card"
              style={{ background: 'var(--brand-gradient)' }}
            >
              !
            </span>
          </button>

          <button
            type="button"
            onClick={() => setHomeScreen(title === 'Business Hub' ? 'Home' : 'Business Hub')}
            aria-label="All Modules"
            className="hidden sm:flex h-10 w-10 rounded-full theme-btn-3d-soft items-center justify-center text-primary"
          >
            <LayoutGrid className="w-4 h-4" />
          </button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex items-center gap-2 pl-1.5 pr-2.5 sm:pr-3 py-1 h-10 theme-btn-3d rounded-full cursor-pointer shrink-0"
              >
                <Avatar className="h-7 w-7 border border-white/60 rounded-full overflow-hidden">
                  <AvatarImage src={currentUser?.photoURL} className="object-cover" />
                  <AvatarFallback className="bg-slate-900 text-amber-300 font-black text-[11px]">
                    {displayName[0]?.toUpperCase() || 'V'}
                  </AvatarFallback>
                </Avatar>
                <span className="hidden sm:inline text-[11px] font-black uppercase tracking-wide text-white max-w-[96px] truncate">
                  {displayName}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-white/90 shrink-0" />
              </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent
              align="end"
              className="bg-card text-card-foreground border-2 border-border rounded-2xl p-2 w-60 shadow-xl z-[1200]"
            >
              <DropdownMenuLabel className="p-3 bg-secondary/70 rounded-xl mb-1.5 flex items-center gap-3">
                <div
                  className="h-9 w-9 rounded-full flex items-center justify-center text-white shrink-0"
                  style={{ background: 'var(--brand-gradient)' }}
                >
                  <User className="w-4 h-4" />
                </div>
                <div className="flex flex-col text-left min-w-0">
                  <span className="text-xs font-black uppercase truncate">{displayName}</span>
                  <span className="text-[10px] font-semibold text-muted-foreground">{accountRole}</span>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuItem
                onClick={() => setHomeScreen('Settings')}
                className="p-2.5 font-bold text-xs rounded-xl flex items-center gap-3 cursor-pointer"
              >
                <SettingsIcon className="h-4 w-4" /> Profile Settings
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className="p-2.5 font-bold text-xs rounded-xl flex items-center gap-3 cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-primary" />}
                {theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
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
                disabled={isSwitchingGoogle}
                onClick={() => void handleSwitchGoogleAccount()}
                className="p-2.5 font-bold text-xs rounded-xl flex items-center gap-3 cursor-pointer"
              >
                {isSwitchingGoogle ? (
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                ) : (
                  <OfficialGoogleLogo className="h-4 w-4 shrink-0" />
                )}
                {isGuestMode ? 'Continue with Google' : 'Switch Google Account'}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={handleLogout}
                className="p-2.5 font-bold text-xs rounded-xl text-destructive flex items-center gap-3 cursor-pointer"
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
