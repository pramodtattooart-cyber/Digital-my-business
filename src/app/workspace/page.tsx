'use client';

import { useState, useEffect, Suspense, useMemo } from 'react';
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
    <div className="flex flex-col h-screen w-full bg-[#050505] items-center justify-center">
      <div className="text-center space-y-4">
        <Loader2 className="w-12 h-12 text-blue-600 animate-spin mx-auto" />
        <p className="text-[10px] font-black uppercase tracking-[0.5em] text-blue-500 animate-pulse">
          Syncing Neural Hub...
        </p>
      </div>
    </div>
  );
}

function ErrorScreen({ error }: { error: any }) {
  return (
    <div className="flex flex-col h-screen w-full bg-[#050505] items-center justify-center p-6">
      <Card className="max-w-md w-full bg-[#161b22] border-4 border-red-600/20 rounded-[2rem] p-8 text-center space-y-6">
        <div className="p-4 bg-red-600/10 rounded-2xl w-fit mx-auto">
          <WifiOff className="w-12 h-12 text-red-500" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-black italic uppercase text-white leading-none">
            Connection Error
          </h2>
          <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest mt-2 leading-relaxed">
            The neural link with the central hub failed. This is usually due to a network restriction or high latency.
          </p>
        </div>
        <div className="p-4 bg-black/40 rounded-xl text-left border border-white/5 overflow-hidden">
          <p className="text-[8px] font-black text-gray-600 uppercase mb-1">Signal Status:</p>
          <p className="text-[9px] font-mono text-red-400 break-all leading-tight opacity-70">
            {error?.message || 'auth/network-request-failed'}
          </p>
        </div>
        <Button
          onClick={() => window.location.reload()}
          className="w-full h-14 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase rounded-xl border-b-6 border-blue-900 active:translate-y-1 active:border-b-0 transition-all"
        >
          RE-INITIATE SYNC
        </Button>
      </Card>
    </div>
  );
}

function WorkspaceContent() {
  const { homeScreen, setHomeScreen, isDataLoaded, isGuestMode, setIsGuestMode } = useAppState();
  const [mounted, setMounted] = useState(false);
  const { user, isUserLoading, userError } = useUser();
  const { firestore } = useFirebase();
  const searchParams = useSearchParams();
  const router = useRouter();
  const albumId = searchParams?.get('albumId');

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
    if (albumId && mounted) {
      setHomeScreen('Digital Album');
    }
  }, [albumId, mounted, setHomeScreen]);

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
        className="border-r-2 border-[#2563EB]/25 dark:border-white/15 transition-transform duration-200 z-[1000]"
      >
        <ControlsSidebar
          activeItem={activeItem}
          setActiveItem={(item) => setHomeScreen(item.label)}
        />
      </Sidebar>

      <SidebarInset className="bg-[#F8FAFC] dark:from-[#090c10] dark:via-[#090c10] dark:to-[#090c10] text-[#0F172A] overflow-hidden flex flex-col w-full relative">
        <div className="flex flex-col h-screen overflow-hidden w-full relative">
          {globalConfig?.isGlobalBannerActive && showBanner && (
            <div className="bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white p-2 flex items-center justify-between px-6 border-b-2 border-[#1E3A8A] z-[600] shrink-0">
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
            <div className="bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white px-4 sm:px-6 py-1.5 flex items-center justify-between gap-3 border-b-2 border-[#1E3A8A] z-[550] shrink-0">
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
                className="px-4 py-1 rounded-full bg-[#FACC15] text-[#0F172A] hover:brightness-105 shadow-[0_3px_0_#1E3A8A] font-black uppercase text-[10px] tracking-wider shrink-0 transition-all"
              >
                Create Account
              </button>
            </div>
          )}

          <div className="flex flex-col shrink-0">
            <AppHeader title={activeItem.label}>
              <SidebarTrigger className="h-9 w-9 rounded-full bg-[#EFF6FF] hover:bg-[#DBEAFE] dark:bg-[#161b22] dark:hover:bg-white/10 border-2 border-[#2563EB] dark:border-white/20 shadow-[0_4px_0_#1E3A8A] text-[#0F172A] flex items-center justify-center shrink-0 transition-colors" />
            </AppHeader>
          </div>

          <main className="flex-1 overflow-hidden relative bg-[#F8FAFC] dark:from-[#090c10] dark:via-[#090c10] dark:to-[#090c10] w-full">
            <div className="absolute inset-0 overflow-y-auto custom-scrollbar w-full">
              <div className="min-h-full w-full">
                <PageContent />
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
