'use client';

import React, {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useAppState } from '@/context/app-state-provider';

export interface NavHistoryEntry {
  path: string;
  screen?: string;
  label: string;
  timestamp: number;
}

interface GlobalNavigationContextValue {
  history: NavHistoryEntry[];
  canGoBack: boolean;
  previousEntry: NavHistoryEntry | null;
  goBack: () => void;
  navigateToRoute: (path: string, screen?: string) => void;
  isPublicCatalogueRoute: boolean;
}

const HISTORY_STORAGE_KEY = 'dmb_nav_history_v1';
const MAX_HISTORY_LENGTH = 35;

const GlobalNavigationContext = createContext<GlobalNavigationContextValue | undefined>(undefined);

function deriveRouteLabel(pathname: string, screen?: string): string {
  if (pathname === '/' || pathname === '') return 'Home';
  if (pathname.startsWith('/workspace')) {
    return screen && screen !== 'Home' ? screen : 'Dashboard';
  }
  if (pathname.startsWith('/login')) return 'Vendor Login';
  if (pathname.startsWith('/admin/login')) return 'Admin Login';
  if (pathname.startsWith('/admin')) return 'Admin Console';
  if (pathname.startsWith('/profile')) return 'My Profile';
  if (pathname.startsWith('/subscription')) return 'Subscription Plans';
  if (pathname.startsWith('/catalogue') || pathname.startsWith('/b/')) return 'Live Catalogue';
  const seg = pathname.split('/').filter(Boolean)[0] || 'Page';
  return seg.charAt(0).toUpperCase() + seg.slice(1);
}

function makeEntryKey(entry: Pick<NavHistoryEntry, 'path' | 'screen'>): string {
  return `${entry.path}::${entry.screen || ''}`;
}

function SearchParamsObserver({ onChange }: { onChange: (qs: string) => void }) {
  const searchParams = useSearchParams();
  const qs = searchParams?.toString() || '';

  useEffect(() => {
    onChange(qs);
  }, [qs, onChange]);

  return null;
}

export function GlobalNavigationProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const { homeScreen, setHomeScreen, isGuestMode, currentUser } = useAppState();

  const [queryString, setQueryString] = useState('');
  const [history, setHistory] = useState<NavHistoryEntry[]>([]);
  const isPoppingRef = useRef(false);
  const hydratedRef = useRef(false);

  const isPublicCatalogueRoute =
    pathname.startsWith('/catalogue') || pathname.startsWith('/b/');

  // Build full current URL key
  const currentPathWithQuery = queryString ? `${pathname}?${queryString}` : pathname;
  const activeScreen = pathname.startsWith('/workspace') ? homeScreen : undefined;

  // Hydrate history stack from sessionStorage on mount
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(HISTORY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const valid = parsed.filter(
            (e): e is NavHistoryEntry => Boolean(e && typeof e.path === 'string')
          );
          if (valid.length > 0) {
            setHistory(valid.slice(-MAX_HISTORY_LENGTH));
          }
        }
      }
    } catch {
      // ignore storage errors
    } finally {
      hydratedRef.current = true;
    }
  }, []);

  // Push current location / workspace screen onto history stack whenever it changes
  useEffect(() => {
    if (!hydratedRef.current) return;

    if (isPoppingRef.current) {
      isPoppingRef.current = false;
      return;
    }

    const nextEntry: NavHistoryEntry = {
      path: pathname.startsWith('/workspace')
        ? activeScreen && activeScreen !== 'Home'
          ? `/workspace?screen=${encodeURIComponent(activeScreen)}`
          : '/workspace'
        : currentPathWithQuery,
      screen: activeScreen,
      label: deriveRouteLabel(pathname, activeScreen),
      timestamp: Date.now(),
    };

    setHistory((prev) => {
      const last = prev[prev.length - 1];
      if (last && makeEntryKey(last) === makeEntryKey(nextEntry)) {
        return prev;
      }
      const next = [...prev, nextEntry].slice(-MAX_HISTORY_LENGTH);
      try {
        window.sessionStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, [pathname, currentPathWithQuery, activeScreen]);

  const previousEntry = useMemo<NavHistoryEntry | null>(() => {
    if (history.length < 2) return null;
    return history[history.length - 2] || null;
  }, [history]);

  const canGoBack = useMemo(() => {
    if (history.length > 1) return true;
    if (pathname.startsWith('/workspace') && homeScreen !== 'Home') return true;
    if (pathname !== '/') return true;
    return false;
  }, [history.length, pathname, homeScreen]);

  const navigateToRoute = useCallback(
    (targetPath: string, targetScreen?: string) => {
      if (targetScreen) {
        setHomeScreen(targetScreen);
      }
      if (targetPath.startsWith('/workspace') && pathname.startsWith('/workspace') && targetScreen) {
        // Already on workspace: switch active screen smoothly
        const url =
          targetScreen !== 'Home'
            ? `/workspace?screen=${encodeURIComponent(targetScreen)}`
            : '/workspace';
        router.push(url);
        return;
      }
      router.push(targetPath);
    },
    [pathname, router, setHomeScreen]
  );

  const goBack = useCallback(() => {
    // 1. Use our tracked in-app history stack when available
    if (history.length > 1) {
      const nextStack = history.slice(0, -1);
      const target = nextStack[nextStack.length - 1];
      isPoppingRef.current = true;
      setHistory(nextStack);
      try {
        window.sessionStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(nextStack));
      } catch {
        // ignore
      }

      if (target) {
        if (target.path.startsWith('/workspace') && target.screen) {
          setHomeScreen(target.screen);
        }
        router.push(target.path);
        return;
      }
    }

    // 2. If inside a workspace sub-module with no history, go back to Workspace Home
    if (pathname.startsWith('/workspace') && homeScreen !== 'Home') {
      setHomeScreen('Home');
      router.push('/workspace');
      return;
    }

    // 3. Fallback: try browser history if same-origin referrer exists, otherwise redirect to homepage or dashboard
    if (typeof window !== 'undefined' && window.history.length > 1 && document.referrer) {
      try {
        const refOrigin = new URL(document.referrer).origin;
        if (refOrigin === window.location.origin) {
          router.back();
          return;
        }
      } catch {
        // fall through to safe homepage/dashboard redirect
      }
    }

    // 4. Safe universal fallback when no history is available
    if (pathname === '/') {
      if (currentUser || isGuestMode) {
        setHomeScreen('Home');
        router.push('/workspace');
      }
      return;
    }

    if (pathname.startsWith('/workspace')) {
      router.push('/');
      return;
    }

    // From /profile, /subscription, /login, /admin, /catalogue, etc.
    if (currentUser || isGuestMode) {
      router.push(pathname.startsWith('/admin') ? '/' : '/workspace');
    } else {
      router.push('/');
    }
  }, [history, pathname, homeScreen, currentUser, isGuestMode, router, setHomeScreen]);

  const value = useMemo<GlobalNavigationContextValue>(
    () => ({
      history,
      canGoBack,
      previousEntry,
      goBack,
      navigateToRoute,
      isPublicCatalogueRoute,
    }),
    [history, canGoBack, previousEntry, goBack, navigateToRoute, isPublicCatalogueRoute]
  );

  return (
    <GlobalNavigationContext.Provider value={value}>
      <Suspense fallback={null}>
        <SearchParamsObserver onChange={setQueryString} />
      </Suspense>
      {children}
    </GlobalNavigationContext.Provider>
  );
}

export function useGlobalNavigation() {
  const ctx = useContext(GlobalNavigationContext);
  if (!ctx) {
    throw new Error('useGlobalNavigation must be used inside GlobalNavigationProvider');
  }
  return ctx;
}
