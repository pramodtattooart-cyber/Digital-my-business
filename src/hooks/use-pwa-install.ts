'use client';

import { useCallback, useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type PlatformKind = 'android' | 'ios' | 'windows' | 'mac' | 'other';

// Preserve early beforeinstallprompt events even if fired before component mount
let globalDeferredPrompt: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<(e: BeforeInstallPromptEvent | null) => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    globalDeferredPrompt = e as BeforeInstallPromptEvent;
    promptListeners.forEach((cb) => cb(globalDeferredPrompt));
  });
  window.addEventListener('appinstalled', () => {
    globalDeferredPrompt = null;
    promptListeners.forEach((cb) => cb(null));
  });
}

function detectPlatform(): PlatformKind {
  if (typeof window === 'undefined') return 'other';
  const ua = window.navigator.userAgent.toLowerCase();
  const isIPadOS =
    window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1;

  if (/iphone|ipad|ipod/.test(ua) || isIPadOS) return 'ios';
  if (/android/.test(ua)) return 'android';
  if (/win/.test(ua)) return 'windows';
  if (/macintosh|mac os x|mac/.test(ua)) return 'mac';
  return 'other';
}

function detectSafari(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent.toLowerCase();
  return ua.includes('safari') && !ua.includes('chrome') && !ua.includes('crios') && !ua.includes('edg');
}

function checkStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function checkInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(globalDeferredPrompt);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [platform, setPlatform] = useState<PlatformKind>('other');
  const [isSafari, setIsSafari] = useState(false);
  const [isInIframe, setIsInIframe] = useState(false);
  const [currentUrl, setCurrentUrl] = useState('');

  useEffect(() => {
    setPlatform(detectPlatform());
    setIsSafari(detectSafari());
    setIsInIframe(checkInIframe());
    setCurrentUrl(window.location.href);
    setIsInstalled(checkStandalone());
    setDeferredPrompt(globalDeferredPrompt);
    setIsReady(true);

    // Register service worker so Chrome / Edge / Arc on Mac, Windows PC, and Mobile enable install prompts
    if ('serviceWorker' in navigator && !checkInIframe()) {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .catch((err) => {
          console.warn('Service worker registration skipped:', err);
        });
    } else if ('serviceWorker' in navigator) {
      // Still attempt registration cleanly in direct preview contexts
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
    }

    const onPromptUpdate = (nextPrompt: BeforeInstallPromptEvent | null) => {
      setDeferredPrompt(nextPrompt);
    };
    promptListeners.add(onPromptUpdate);

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      globalDeferredPrompt = null;
    };

    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const handleDisplayModeChange = (event: MediaQueryListEvent) => {
      if (event.matches) setIsInstalled(true);
    };

    window.addEventListener('appinstalled', handleAppInstalled);
    mediaQuery.addEventListener('change', handleDisplayModeChange);

    return () => {
      promptListeners.delete(onPromptUpdate);
      window.removeEventListener('appinstalled', handleAppInstalled);
      mediaQuery.removeEventListener('change', handleDisplayModeChange);
    };
  }, []);

  const triggerInstall = useCallback(async (): Promise<
    'accepted' | 'dismissed' | 'manual'
  > => {
    const activePrompt = deferredPrompt || globalDeferredPrompt;
    if (!activePrompt) return 'manual';
    try {
      await activePrompt.prompt();
      const { outcome } = await activePrompt.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
        setDeferredPrompt(null);
        globalDeferredPrompt = null;
      }
      return outcome;
    } catch {
      return 'manual';
    }
  }, [deferredPrompt]);

  return {
    canNativeInstall: Boolean(deferredPrompt || globalDeferredPrompt),
    isInstalled,
    isReady,
    platform,
    isSafari,
    isInIframe,
    currentUrl,
    triggerInstall,
  };
}
