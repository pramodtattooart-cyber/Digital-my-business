'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAppState } from '@/context/app-state-provider';
import { useUser } from '@/firebase';
import { Loader2, WifiOff } from 'lucide-react';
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

function HomeRouter() {
  const { isDataLoaded, isGuestMode } = useAppState();
  const [mounted, setMounted] = useState(false);
  const { user, isUserLoading, userError } = useUser();
  const searchParams = useSearchParams();
  const router = useRouter();
  const albumId = searchParams?.get('albumId');

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || !isDataLoaded || isUserLoading) return;

    let storedGuest = false;
    try {
      storedGuest =
        window.sessionStorage.getItem('dmb_guest_mode') === '1' ||
        window.localStorage.getItem('dmb_guest_mode') === '1';
    } catch {
      storedGuest = false;
    }

    const capturedRef = captureReferralFromUrl();

    if (user || isGuestMode || storedGuest) {
      const target = albumId
        ? `/workspace?albumId=${encodeURIComponent(albumId)}`
        : '/workspace';
      router.replace(target);
      return;
    }

    if (!userError) {
      router.replace(
        capturedRef ? `/login?ref=${encodeURIComponent(capturedRef)}` : '/login'
      );
    }
  }, [user, isUserLoading, mounted, isDataLoaded, isGuestMode, router, userError, albumId]);

  if (userError && !isGuestMode) {
    return <ErrorScreen error={userError} />;
  }

  return <LoadingScreen />;
}

export default function Home() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <HomeRouter />
    </Suspense>
  );
}
