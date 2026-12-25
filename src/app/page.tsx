'use client';

import { useState, useEffect, useRef, useMemo, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { signOut } from 'firebase/auth';
import { useAppState } from '@/context/app-state-provider';
import { useUser, useAuth } from '@/firebase';
import { OFFICIAL_BRAND_LOGO, BRAND_NAME } from '@/lib/brand-logo';
import { captureReferralFromUrl } from '@/lib/referral-client';
import { PWAInstallButton } from '@/components/app/pwa-install-button';
import { GlobalBackButton } from '@/components/global/global-back-button';
import { GlobalSearchButton } from '@/components/global/global-search';
import { GlobalThemeSwitcher } from '@/components/global/global-theme-switcher';
import {
  LogIn,
  UserPlus,
  LayoutGrid,
  BookOpen,
  ShoppingBag,
  CalendarCheck,
  Database,
  MessageSquare,
  Building2,
  TrendingUp,
  Wallet,
  ChevronLeft,
  ChevronRight,
  Phone,
  LogOut,
  Loader2,
  WifiOff,
  Megaphone,
  ShieldAlert,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';

type SliderModule = {
  id: string;
  tag: string;
  title: string;
  subtitle: string;
  screen: string;
  icon: any;
  iconBg: string;
  iconShadow: string;
};

const SLIDER_MODULES: SliderModule[] = [
  {
    id: 'billing-book',
    tag: 'PRO MODULE',
    title: 'BILLING BOOK',
    subtitle: 'GST Invoice & Khata',
    screen: 'Bill Book',
    icon: BookOpen,
    iconBg: 'from-emerald-400 to-teal-500',
    iconShadow: 'shadow-emerald-500/30',
  },
  {
    id: 'live-catalogue',
    tag: 'PRO MODULE',
    title: 'MY LIVE CATALOGUE',
    subtitle: 'Online Storefront',
    screen: 'My Catalogue',
    icon: ShoppingBag,
    iconBg: 'from-pink-400 to-rose-500',
    iconShadow: 'shadow-rose-500/30',
  },
  {
    id: 'all-booking',
    tag: 'PRO MODULE',
    title: 'ALL BOOKING',
    subtitle: 'Client Appointments',
    screen: 'Booking',
    icon: CalendarCheck,
    iconBg: 'from-sky-400 to-blue-600',
    iconShadow: 'shadow-blue-500/30',
  },
  {
    id: 'data-manage',
    tag: 'PRO MODULE',
    title: 'DATA MANAGE SYSTEM',
    subtitle: 'CRM & Smart Records',
    screen: 'Client Book',
    icon: Database,
    iconBg: 'from-cyan-400 to-sky-600',
    iconShadow: 'shadow-cyan-500/30',
  },
  {
    id: 'chat-hub',
    tag: 'PRO MODULE',
    title: 'SMART CHAT',
    subtitle: 'Customer Messenger',
    screen: 'Chat',
    icon: MessageSquare,
    iconBg: 'from-indigo-400 to-blue-600',
    iconShadow: 'shadow-indigo-500/30',
  },
  {
    id: 'business-profile',
    tag: 'PRO MODULE',
    title: 'BUSINESS PROFILE',
    subtitle: 'Brand & Google SEO',
    screen: 'Profile',
    icon: Building2,
    iconBg: 'from-amber-400 to-orange-500',
    iconShadow: 'shadow-orange-500/30',
  },
  {
    id: 'daily-report',
    tag: 'PRO MODULE',
    title: 'DAILY REPORT',
    subtitle: 'Sales Analytics',
    screen: 'Daily Report',
    icon: TrendingUp,
    iconBg: 'from-violet-400 to-purple-600',
    iconShadow: 'shadow-violet-500/30',
  },
  {
    id: 'finance-ledger',
    tag: 'PRO MODULE',
    title: 'FINANCE HUB',
    subtitle: 'Income & Expenses',
    screen: 'Finance',
    icon: Wallet,
    iconBg: 'from-teal-400 to-emerald-600',
    iconShadow: 'shadow-teal-500/30',
  },
];

function LoadingScreen() {
  return (
    <div className="flex flex-col min-h-screen w-full theme-page-bg items-center justify-center p-6">
      <div className="text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-card border-2 border-border shadow-lg flex items-center justify-center mx-auto">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
        </div>
        <p className="text-xs font-extrabold uppercase tracking-[0.28em] text-primary">
          Loading {BRAND_NAME}...
        </p>
      </div>
    </div>
  );
}

function ErrorScreen({ error }: { error: any }) {
  return (
    <div className="flex flex-col min-h-screen w-full theme-page-bg items-center justify-center p-6">
      <Card className="max-w-md w-full theme-card-3d rounded-[2rem] p-8 text-center space-y-6">
        <div className="p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-2xl w-fit mx-auto">
          <WifiOff className="w-10 h-10 text-rose-500" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-black uppercase text-foreground leading-none">
            Connection Issue
          </h2>
          <p className="text-xs text-muted-foreground font-semibold leading-relaxed">
            Network sync could not complete right now. Please check your internet connection and retry.
          </p>
        </div>
        <div className="p-3.5 bg-secondary/70 rounded-xl text-left border border-border overflow-hidden">
          <p className="text-[10px] font-bold text-muted-foreground uppercase mb-1">Details</p>
          <p className="text-xs font-mono text-rose-600 dark:text-rose-400 break-all leading-tight">
            {error?.message || 'auth/network-request-failed'}
          </p>
        </div>
        <Button
          onClick={() => window.location.reload()}
          className="w-full h-12 theme-btn-3d font-black uppercase rounded-xl"
        >
          Retry Connection
        </Button>
      </Card>
    </div>
  );
}

const DEFAULT_PLACEHOLDER_NAMES = new Set([
  'my digital shop',
  'digital my business',
  'demo business hub',
  'your business',
]);

function AlbumRedirectObserver() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const albumId = searchParams?.get('albumId');

  useEffect(() => {
    if (albumId) {
      router.replace(`/workspace?albumId=${encodeURIComponent(albumId)}`);
    }
  }, [albumId, router]);

  return null;
}

function WelcomeHub() {
  const {
    businessDetails,
    setHomeScreen,
    isGuestMode,
    setIsGuestMode,
    guestProfile,
    globalSystemConfig,
    websiteConfig,
  } = useAppState();
  const { user, userError } = useUser();
  const auth = useAuth();
  const router = useRouter();

  const [mounted, setMounted] = useState(false);
  const [legalDialog, setLegalDialog] = useState<'legal' | 'privacy' | 'terms' | null>(null);
  const [sliderProgress, setSliderProgress] = useState(0);
  const sliderRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMounted(true);
    captureReferralFromUrl();
  }, []);

  // Determine personalized Vendor / Business Name for the hero display
  const welcomeIdentity = useMemo(() => {
    if (!mounted) {
      return {
        isRegistered: false,
        kicker: 'WELCOME TO,',
        heroTitle: BRAND_NAME,
        personSubline: '',
      };
    }

    const rawBusinessName = businessDetails?.name?.trim() || '';
    const hasCustomBusiness =
      rawBusinessName.length > 0 &&
      !DEFAULT_PLACEHOLDER_NAMES.has(rawBusinessName.toLowerCase());

    if (user) {
      const displayName = user.displayName?.trim() || '';
      const ownerName = businessDetails?.ownerName?.trim() || displayName;
      const heroTitle = hasCustomBusiness
        ? rawBusinessName
        : displayName || BRAND_NAME;
      const personSubline =
        ownerName && ownerName.toLowerCase() !== heroTitle.toLowerCase()
          ? ownerName
          : '';
      return {
        isRegistered: true,
        kicker: 'WELCOME BACK,',
        heroTitle,
        personSubline,
      };
    }

    if (isGuestMode) {
      const guestBiz = guestProfile?.businessName?.trim() || '';
      const guestName = guestProfile?.name?.trim() || '';
      const hasCustomGuestBiz =
        guestBiz.length > 0 && !DEFAULT_PLACEHOLDER_NAMES.has(guestBiz.toLowerCase());
      const heroTitle = hasCustomGuestBiz
        ? guestBiz
        : guestName && guestName.toLowerCase() !== 'guest explorer'
        ? guestName
        : BRAND_NAME;
      return {
        isRegistered: true,
        kicker: 'WELCOME BACK,',
        heroTitle,
        personSubline: '',
      };
    }

    const adminSiteTitle =
      websiteConfig?.heroTitle?.trim() ||
      websiteConfig?.siteName?.trim() ||
      globalSystemConfig?.appName?.trim() ||
      BRAND_NAME;

    return {
      isRegistered: false,
      kicker: 'WELCOME TO,',
      heroTitle: adminSiteTitle,
      personSubline: '',
    };
  }, [mounted, user, isGuestMode, businessDetails, guestProfile, websiteConfig, globalSystemConfig]);

  const openWorkspaceModule = (targetScreen?: string) => {
    const screenToOpen = targetScreen || 'Home';
    setHomeScreen(screenToOpen);

    if (!user && !isGuestMode) {
      setIsGuestMode(true);
      try {
        window.sessionStorage.setItem('dmb_guest_mode', '1');
        window.localStorage.setItem('dmb_guest_mode', '1');
      } catch {
        // ignore storage restrictions
      }
    }

    const url =
      screenToOpen && screenToOpen !== 'Home'
        ? `/workspace?screen=${encodeURIComponent(screenToOpen)}`
        : '/workspace';
    router.push(url);
  };

  const handleLogout = async () => {
    try {
      setIsGuestMode(false);
      try {
        window.sessionStorage.removeItem('dmb_guest_mode');
        window.localStorage.removeItem('dmb_guest_mode');
      } catch {
        // ignore
      }
      if (auth && user) {
        await signOut(auth);
      }
    } catch (err) {
      console.error('Sign out error:', err);
    }
  };

  const scrollSlider = (direction: 'left' | 'right') => {
    const container = sliderRef.current;
    if (!container) return;
    const distance = Math.max(280, Math.floor(container.clientWidth * 0.7));
    container.scrollBy({
      left: direction === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  };

  const handleSliderScroll = () => {
    const container = sliderRef.current;
    if (!container) return;
    const maxScroll = container.scrollWidth - container.clientWidth;
    if (maxScroll <= 0) {
      setSliderProgress(0);
      return;
    }
    setSliderProgress(Math.min(100, Math.max(0, (container.scrollLeft / maxScroll) * 100)));
  };

  const contactPhone = (mounted && businessDetails?.phone?.trim()) || '9867387327';
  const liveBrandName =
    (mounted && (websiteConfig?.siteName?.trim() || globalSystemConfig?.appName?.trim())) ||
    BRAND_NAME;
  const liveLogoSrc =
    (mounted && websiteConfig?.logoUrl?.trim()) || OFFICIAL_BRAND_LOGO;
  const liveAnnouncement =
    mounted && websiteConfig?.showAnnouncement && websiteConfig?.announcementText?.trim()
      ? websiteConfig.announcementText.trim()
      : mounted && globalSystemConfig?.isGlobalBannerActive && globalSystemConfig?.globalBannerMessage?.trim()
      ? globalSystemConfig.globalBannerMessage.trim()
      : '';
  const liveHeroDesc =
    mounted && !welcomeIdentity.isRegistered && websiteConfig?.heroDesc?.trim()
      ? websiteConfig.heroDesc.trim()
      : '';
  const liveCtaLabel =
    mounted && !welcomeIdentity.isRegistered && websiteConfig?.ctaText?.trim()
      ? websiteConfig.ctaText.trim()
      : 'Go to Dashboard';

  if (mounted && userError && !isGuestMode) {
    return <ErrorScreen error={userError} />;
  }

  // Live Admin Emergency Kill-Switch: Maintenance Mode
  if (mounted && globalSystemConfig?.maintenanceMode === true) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center theme-page-bg p-6">
        <Card className="max-w-lg w-full theme-card-3d rounded-[2rem] p-8 sm:p-10 text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border-2 border-amber-500/40 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-8 h-8 text-amber-500" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-foreground">
              Scheduled Maintenance Active
            </h1>
            <p className="text-sm font-semibold text-muted-foreground leading-relaxed">
              {liveBrandName} is currently undergoing a live update from the Admin Console. Please check back shortly.
            </p>
          </div>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <Button
              type="button"
              onClick={() => window.location.reload()}
              className="h-11 px-6 rounded-xl theme-btn-3d font-extrabold text-xs uppercase"
            >
              Check Status
            </Button>
            <Link
              href="/admin"
              className="inline-flex items-center justify-center h-11 px-5 rounded-xl theme-btn-3d-soft font-bold text-xs"
            >
              Admin Console
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full flex flex-col relative overflow-x-hidden theme-page-bg selection:bg-primary/20 selection:text-foreground">
      {liveAnnouncement && (
        <div className="relative z-40 w-full theme-banner-bar px-4 py-2 text-center">
          <p className="inline-flex items-center justify-center gap-2 text-xs font-extrabold tracking-wide">
            <Megaphone className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
            <span>{liveAnnouncement}</span>
          </p>
        </div>
      )}
      {/* Subtle Theme-Synced Ambient Depth */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div
          className="absolute -top-32 -left-24 w-[36rem] h-[36rem] rounded-full blur-[120px] opacity-30"
          style={{ backgroundColor: 'var(--brand-primary)' }}
        />
        <div
          className="absolute top-1/5 -right-28 w-[34rem] h-[34rem] rounded-full blur-[130px] opacity-25"
          style={{ backgroundColor: 'var(--brand-secondary)' }}
        />
        <div
          className="absolute -bottom-36 right-0 w-[38rem] h-[30rem] rounded-full blur-[120px] opacity-25"
          style={{ backgroundColor: 'var(--brand-accent)' }}
        />
      </div>

      {/* GLOBAL TOP NAVIGATION BAR */}
      <header className="sticky top-0 z-30 w-full theme-header">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Global Back + Brand Lockup */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <GlobalBackButton hideOnRootWithoutHistory compact />
            <button
              type="button"
              onClick={() => router.push('/')}
              className="flex items-center gap-2 sm:gap-3 shrink-0 group text-left min-w-0"
            >
              <div
                className="relative w-16 h-11 sm:w-24 sm:h-14 rounded-xl bg-white border-2 shadow-md overflow-hidden p-0.5 shrink-0 transition-transform group-hover:scale-105"
                style={{ borderColor: 'var(--brand-border)' }}
              >
                <Image
                  src={liveLogoSrc}
                  alt={liveBrandName}
                  fill
                  className="object-contain p-0.5"
                  unoptimized
                  priority
                />
              </div>
              <span className="font-black text-sm sm:text-xl tracking-tight theme-gradient-text whitespace-nowrap truncate max-w-[130px] sm:max-w-none">
                {liveBrandName}
              </span>
            </button>
          </div>

          {/* Right: 3D Global Search + Global Theme + Auth / Vendor Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <GlobalSearchButton placeholder="Search everywhere..." />
            <GlobalThemeSwitcher />
            <div className="hidden sm:block">
              <PWAInstallButton />
            </div>
            {mounted && (user || isGuestMode) ? (
              <>
                <button
                  type="button"
                  onClick={() => openWorkspaceModule('Home')}
                  className="inline-flex items-center gap-1.5 sm:gap-2 h-10 px-3 sm:px-5 rounded-full theme-btn-3d font-extrabold text-xs sm:text-sm whitespace-nowrap shrink-0"
                >
                  <LayoutGrid className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">Dashboard</span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 h-10 px-3 sm:px-4 rounded-full theme-btn-3d-soft font-bold text-xs sm:text-sm whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden md:inline">Sign Out</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => router.push('/login')}
                  className="inline-flex items-center gap-1.5 h-10 px-3 sm:px-5 rounded-full theme-btn-3d font-extrabold text-xs sm:text-sm whitespace-nowrap shrink-0"
                >
                  <LogIn className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                  <span>Login</span>
                </button>
                <button
                  type="button"
                  onClick={() => router.push('/login?tab=register')}
                  className="hidden sm:inline-flex items-center gap-1.5 h-10 px-3 sm:px-4 rounded-full theme-btn-3d-soft font-extrabold text-xs sm:text-sm whitespace-nowrap shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-primary shrink-0" />
                  <span>Signup</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* MAIN CENTERED WELCOME HERO + 3D MODULE SLIDER */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-6 pt-10 pb-8 sm:pt-14 sm:pb-10">
        <div className="w-full max-w-5xl mx-auto flex flex-col items-center text-center">
          {/* Welcome Kicker */}
          <p className="text-sm sm:text-base font-black italic uppercase tracking-[0.22em] text-primary mb-3">
            {welcomeIdentity.kicker}
          </p>

          {/* Registered Vendor / Business Display Headline — Unified 3D Theme Gradient */}
          <h1 className="font-black tracking-tight leading-[1.06] text-[clamp(2.5rem,6.5vw,5.1rem)] theme-gradient-text [filter:drop-shadow(0_3px_0_rgba(15,23,42,0.16))_drop-shadow(0_14px_26px_rgba(var(--brand-shadow-rgb),0.26))] max-w-4xl break-words">
            {welcomeIdentity.heroTitle}
          </h1>

          {welcomeIdentity.personSubline && (
            <p className="mt-2 text-sm sm:text-base font-extrabold text-primary">
              स्वागत है, {welcomeIdentity.personSubline}
            </p>
          )}

          {/* Warm Business Tagline (synced with Admin Website Control when public) */}
          <p className="mt-5 max-w-3xl text-base sm:text-xl md:text-[22px] font-black text-foreground leading-snug tracking-tight">
            {liveHeroDesc ? (
              liveHeroDesc
            ) : (
              <>
                अपने व्यापार को दें डिजिटल शक्ति।
                <br />
                बिल बनाएं, हिसाब रखें और ग्राहकों से जुड़ें — सब कुछ एक स्मार्ट प्लेटफॉर्म पर।
              </>
            )}
          </p>

          {/* Primary CTA: Go to Dashboard */}
          <div className="mt-8 sm:mt-10 flex flex-wrap items-center justify-center gap-3.5 w-full max-w-2xl">
            <button
              type="button"
              onClick={() => openWorkspaceModule('Home')}
              className="group inline-flex items-center justify-center gap-3 h-14 sm:h-[60px] px-9 sm:px-12 rounded-full theme-btn-3d font-black text-base sm:text-lg tracking-wide"
            >
              <LayoutGrid className="w-5 h-5 sm:w-6 sm:h-6 shrink-0 transition-transform group-hover:rotate-6" />
              <span>{liveCtaLabel}</span>
            </button>
          </div>

          {/* 3D HORIZONTAL MODULE SLIDER STRIP */}
          <section
            aria-label="Quick Modules Slider"
            className="mt-10 sm:mt-12 w-full max-w-[920px] rounded-[2rem] theme-card-3d px-4 sm:px-6 pt-6 pb-4 backdrop-blur-md"
          >
            <div
              ref={sliderRef}
              onScroll={handleSliderScroll}
              className="flex items-stretch gap-4 overflow-x-auto pb-4 pt-1 px-1 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {SLIDER_MODULES.map((mod) => {
                const Icon = mod.icon;
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => openWorkspaceModule(mod.screen)}
                    className="group relative shrink-0 w-[238px] sm:w-[250px] bg-card text-card-foreground rounded-[1.35rem] border-2 border-border hover:border-primary shadow-[0_5px_0_rgba(var(--brand-shadow-rgb),0.22),0_10px_20px_rgba(var(--brand-shadow-rgb),0.1)] hover:-translate-y-1 active:translate-y-0.5 transition-all p-4 flex items-center gap-3.5 text-left"
                  >
                    <div
                      className="w-12 h-12 rounded-2xl shadow-md flex items-center justify-center text-white shrink-0 transition-transform group-hover:scale-105"
                      style={{ background: 'var(--brand-gradient)' }}
                    >
                      <Icon className="w-6 h-6 stroke-[2.2]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-black uppercase tracking-tight text-foreground leading-tight truncate">
                        {mod.title}
                      </p>
                      <p className="text-[11px] font-semibold text-muted-foreground mt-0.5 truncate">
                        {mod.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Interactive Slider Scrollbar & Left/Right Controls */}
            <div className="flex items-center gap-3 pt-1 px-1">
              <button
                type="button"
                onClick={() => scrollSlider('left')}
                aria-label="Scroll modules left"
                className="w-8 h-8 rounded-full theme-btn-3d-soft flex items-center justify-center shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="flex-1 h-2 rounded-full bg-secondary overflow-hidden relative">
                <div
                  className="h-full rounded-full transition-all duration-150"
                  style={{
                    background: 'var(--brand-gradient)',
                    width: '32%',
                    marginLeft: `${sliderProgress * 0.68}%`,
                  }}
                />
              </div>
              <button
                type="button"
                onClick={() => scrollSlider('right')}
                aria-label="Scroll modules right"
                className="w-8 h-8 rounded-full theme-btn-3d-soft flex items-center justify-center shrink-0"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        </div>
      </main>

      {/* CLEAN ROUNDED BOTTOM FOOTER STRIP — UNIFIED THEME SURFACE */}
      <footer className="relative z-10 w-full px-4 sm:px-6 pb-5 pt-2">
        <div className="max-w-6xl mx-auto theme-card-3d rounded-2xl px-5 sm:px-8 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 sm:gap-6 font-extrabold uppercase tracking-wider text-foreground">
            <button
              type="button"
              onClick={() => setLegalDialog('legal')}
              className="hover:text-primary transition-colors"
            >
              Legal Protocol
            </button>
            <button
              type="button"
              onClick={() => setLegalDialog('privacy')}
              className="hover:text-primary transition-colors"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setLegalDialog('terms')}
              className="hover:text-primary transition-colors"
            >
              Terms &amp; Conditions
            </button>
            <Link
              href="/admin"
              aria-label="Open Main Admin Dashboard"
              title="Open Main Admin Dashboard"
              className="w-2.5 h-2.5 rounded-full bg-[#E11D48] hover:scale-150 transition-all cursor-pointer shrink-0 shadow-[0_0_8px_rgba(225,29,72,0.8)]"
            />
          </div>

          <a
            href={`tel:${contactPhone}`}
            className="inline-flex items-center gap-2 font-extrabold text-foreground hover:text-primary transition-colors"
          >
            <span className="w-7 h-7 rounded-full bg-secondary text-primary border border-border flex items-center justify-center shrink-0 shadow-sm">
              <Phone className="w-3.5 h-3.5" />
            </span>
            <span className="tabular-nums">{contactPhone}</span>
          </a>

          <p className="font-black uppercase tracking-widest text-muted-foreground text-[11px]">
            {BRAND_NAME} © 2026
          </p>
        </div>
      </footer>

      {/* LEGAL / PRIVACY / TERMS DIALOG */}
      <Dialog open={legalDialog !== null} onOpenChange={(open) => !open && setLegalDialog(null)}>
        <DialogContent className="bg-card text-card-foreground border-2 border-border rounded-3xl max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-lg font-black uppercase text-foreground">
              {legalDialog === 'legal' && 'Legal Protocol'}
              {legalDialog === 'privacy' && 'Privacy Policy'}
              {legalDialog === 'terms' && 'Terms & Conditions'}
            </DialogTitle>
            <DialogDescription className="text-xs font-semibold text-muted-foreground">
              {BRAND_NAME} — Vendor Business Suite
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm text-foreground/85 leading-relaxed">
            {legalDialog === 'legal' && (
              <p>
                {BRAND_NAME} provides digital billing, live catalogue publishing, appointment booking, and client data management tools for registered businesses. All vendor records are isolated per authenticated account.
              </p>
            )}
            {legalDialog === 'privacy' && (
              <p>
                Your business profile, GST invoices, customer directory, and booking data are stored securely under your private cloud account. We never sell vendor or customer contact data to third parties.
              </p>
            )}
            {legalDialog === 'terms' && (
              <p>
                By using {BRAND_NAME}, vendors agree to maintain accurate business and billing records and comply with applicable local tax and commercial guidelines.
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function Home() {
  return (
    <>
      <Suspense fallback={null}>
        <AlbumRedirectObserver />
      </Suspense>
      <WelcomeHub />
    </>
  );
}
