'use client';

import { Component, useState, useEffect, Suspense, useMemo, type ReactNode } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { SidebarProvider, Sidebar, SidebarInset, SidebarTrigger } from '@/components/ui/sidebar';
import ControlsSidebar from '@/components/app/controls-sidebar';
import AppHeader from '@/components/app/header';
import { menuItems } from '@/lib/menu-items';
import { useAppState } from '@/context/app-state-provider';
import { useUser, useFirebase, useDoc, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';
import { Megaphone as LucideMegaphone, X, Loader2, WifiOff } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { captureReferralFromUrl } from '@/lib/referral-client';

function LoadingScreen() {
  return (
    <div className="flex flex-col h-screen w-full bg-gradient-to-br from-white via-[#F0F9FF] to-[#DFF2FE] items-center justify-center p-6">
      <div className="text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-white border-2 border-sky-200 shadow-lg flex items-center justify-center mx-auto">
          <Loader2 className="w-8 h-8 text-sky-600 animate-spin" />
        </div>
        <p className="text-xs font-extrabold uppercase tracking-[0.28em] text-sky-700">
          Opening Dashboard...
        </p>
      </div>
    </div>
  );
}

function ErrorScreen({ error }: { error: any }) {
  return (
    <div className="flex flex-col h-screen w-full bg-gradient-to-br from-white via-[#F0F9FF] to-[#DFF2FE] items-center justify-center p-6">
      <Card className="max-w-md w-full bg-white border-2 border-sky-200 shadow-[0_20px_60px_rgba(14,165,233,0.16)] rounded-[2rem] p-8 text-center space-y-6">
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl w-fit mx-auto">
          <WifiOff className="w-10 h-10 text-rose-500" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-black uppercase text-slate-900 leading-none">
            Connection Issue
          </h2>
          <p className="text-xs text-slate-600 font-semibold leading-relaxed">
            Network sync could not complete right now. Please check your internet connection and retry.
          </p>
        </div>
        <div className="p-3.5 bg-sky-50/70 rounded-xl text-left border border-sky-200 overflow-hidden">
          <p className="text-[10px] font-bold text-slate-500 uppercase mb-1">Details</p>
          <p className="text-xs font-mono text-rose-600 break-all leading-tight">
            {error?.message || 'auth/network-request-failed'}
          </p>
        </div>
        <Button
          onClick={() => window.location.reload()}
          className="w-full h-12 bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 text-white font-black uppercase rounded-xl shadow-md"
        >
          Retry Sync
        </Button>
      </Card>
    </div>
  );
}

class ModuleErrorBoundary extends Component<
  { children: ReactNode; moduleName: string },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode; moduleName: string }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Module failed to load.' };
  }

  componentDidCatch(error: Error) {
    console.error(`Workspace module "${this.props.moduleName}" load error:`, error);
    const msg = String(error?.message || '');
    if (
      typeof window !== 'undefined' &&
      (msg.includes('Failed to load chunk') ||
        msg.includes('ChunkLoadError') ||
        msg.includes('Loading chunk'))
    ) {
      try {
        const key = 'dmb_chunk_reload_ts';
        const lastTs = Number(window.sessionStorage.getItem(key) || '0');
        if (Date.now() - lastTs > 15000) {
          window.sessionStorage.setItem(key, String(Date.now()));
          window.location.reload();
        }
      } catch {
        // Ignore storage errors and show manual reload button
      }
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[60vh] w-full items-center justify-center p-6">
          <Card className="max-w-md w-full bg-white border-2 border-sky-200 shadow-[0_20px_50px_rgba(14,165,233,0.14)] rounded-[2rem] p-8 text-center space-y-5">
            <div className="p-4 bg-sky-50 border border-sky-200 rounded-2xl w-fit mx-auto">
              <WifiOff className="w-8 h-8 text-sky-600" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-xl font-black uppercase text-slate-900">
                {this.props.moduleName} Reload Needed
              </h2>
              <p className="text-xs text-slate-600 font-semibold leading-relaxed">
                A fresh app update was loaded. Click below to refresh and open this page smoothly.
              </p>
            </div>
            <Button
              onClick={() => window.location.reload()}
              className="w-full h-11 bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 text-white font-black uppercase rounded-xl shadow-md"
            >
              Reload Page
            </Button>
          </Card>
        </div>
      );
    }
    return this.props.children;
  }
}

function WorkspaceContent() {
  const { homeScreen, setHomeScreen, isDataLoaded, isGuestMode, setIsGuestMode } = useAppState();
  const [mounted, setMounted] = useState(false);
  const { user, isUserLoading, userError } = useUser();
  const { firestore } = useFirebase();
  const searchParams = useSearchParams();
  const router = useRouter();
  const albumId = searchParams?.get('albumId');
  const screenParam = searchParams?.get('screen');

  const [showBanner, setShowBanner] = useState(true);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || !isDataLoaded) return;
    let storedGuest = false;
    try {
      storedGuest =
        window.sessionStorage.getItem('dmb_guest_mode') === '1' ||
        window.localStorage.getItem('dmb_guest_mode') === '1';
    } catch {
      storedGuest = false;
    }
    const capturedRef = captureReferralFromUrl();
    if (!isUserLoading && !user && !isGuestMode && !storedGuest && !userError) {
      router.replace(capturedRef ? `/login?ref=${encodeURIComponent(capturedRef)}` : '/login');
    }
  }, [user, isUserLoading, mounted, isDataLoaded, isGuestMode, router, userError]);

  const globalConfigRef = useMemoFirebase(() => {
    if (!firestore) return null;
    return doc(firestore, 'system_config', 'global');
  }, [firestore]);

  const { data: globalConfig } = useDoc(globalConfigRef);

  useEffect(() => {
    if (!mounted) return;
    if (albumId) {
      setHomeScreen('Digital Album');
      return;
    }
    if (screenParam && menuItems.some((item) => item.label === screenParam)) {
      setHomeScreen(screenParam);
    }
  }, [albumId, screenParam, mounted, setHomeScreen]);

  const activeItem = useMemo(() => {
    return menuItems.find((item) => item.label === homeScreen) || menuItems[0];
  }, [homeScreen]);

  const PageContent = activeItem.content;

  if (!mounted || isUserLoading || !isDataLoaded) {
    return <LoadingScreen />;
  }

  if (userError && !isGuestMode) {
    return <ErrorScreen error={userError} />;
  }

  if (!user && !isGuestMode) {
    return <LoadingScreen />;
  }

  return (
    <SidebarProvider defaultOpen={true}>
      <Sidebar
        side="left"
        collapsible="offcanvas"
        className="border-r-[5px] border-[#94A3B8] dark:border-[#475569] shadow-[10px_0_28px_rgba(15,23,42,0.24),4px_0_0_rgba(100,116,139,0.5)] transition-transform duration-200 z-[1000]"
      >
        <ControlsSidebar
          activeItem={activeItem}
          setActiveItem={(item) => setHomeScreen(item.label)}
        />
      </Sidebar>

      <SidebarInset className="theme-page-bg text-foreground overflow-hidden flex flex-col w-full relative">
        <div className="flex flex-col h-screen overflow-hidden w-full relative">
          {globalConfig?.isGlobalBannerActive && showBanner && (
            <div className="theme-banner-bar p-2 flex items-center justify-between px-6 z-[600] shrink-0">
              <div className="flex items-center gap-3 text-left">
                <LucideMegaphone className="w-4 h-4 shrink-0 text-[#FACC15]" />
                <p className="text-[10px] font-bold uppercase tracking-wider">
                  {globalConfig.globalBannerMessage}
                </p>
              </div>
              <button
                onClick={() => setShowBanner(false)}
                className="hover:opacity-75 transition-opacity"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {isGuestMode && !user && (
            <div className="theme-banner-bar px-4 sm:px-6 py-1.5 flex items-center justify-between gap-3 z-[550] shrink-0">
              <p className="text-[10px] sm:text-xs font-bold uppercase tracking-wider truncate">
                Guest Mode Active • All Features Unlocked for Full Preview
              </p>
              <button
                type="button"
                onClick={() => {
                  setIsGuestMode(false);
                  setHomeScreen('Home');
                  router.replace('/login?tab=register');
                }}
                className="px-4 py-1 rounded-full bg-[#FACC15] text-[#0F172A] hover:brightness-105 shadow-[0_3px_0_rgba(15,23,42,0.4)] font-black uppercase text-[10px] tracking-wider shrink-0 transition-all"
              >
                Create Account
              </button>
            </div>
          )}

          <div className="flex flex-col shrink-0">
            <AppHeader title={activeItem.label}>
              <SidebarTrigger className="h-10 w-10 rounded-full theme-btn-3d-soft text-primary flex items-center justify-center shrink-0" />
            </AppHeader>
          </div>

          <main className="flex-1 overflow-hidden relative bg-background/70 w-full">
            <div className="absolute inset-0 overflow-y-auto custom-scrollbar w-full">
              <div className="min-h-full w-full">
                <ModuleErrorBoundary key={activeItem.label} moduleName={activeItem.label}>
                  <PageContent />
                </ModuleErrorBoundary>
              </div>
            </div>
          </main>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}

export default function WorkspacePage() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <WorkspaceContent />
    </Suspense>
  );
}
