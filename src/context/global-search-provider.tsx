'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const SEARCH_HISTORY_KEY = 'dmb_global_search_history_v1';
const MAX_SEARCH_HISTORY = 8;

interface GlobalSearchContextValue {
  isOpen: boolean;
  openSearch: (initialQuery?: string) => void;
  closeSearch: () => void;
  toggleSearch: () => void;
  query: string;
  setQuery: (val: string) => void;
  clearQuery: () => void;
  history: string[];
  addToHistory: (term: string) => void;
  removeFromHistory: (term: string) => void;
  clearHistory: () => void;
}

const GlobalSearchContext = createContext<GlobalSearchContextValue | undefined>(undefined);

export function GlobalSearchProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [history, setHistory] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(SEARCH_HISTORY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setHistory(
            parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0).slice(0, MAX_SEARCH_HISTORY)
          );
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const persistHistory = useCallback((next: string[]) => {
    try {
      window.localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }, []);

  const openSearch = useCallback((initialQuery?: string) => {
    if (typeof initialQuery === 'string') {
      setQuery(initialQuery);
    }
    setIsOpen(true);
  }, []);

  const closeSearch = useCallback(() => {
    setIsOpen(false);
  }, []);

  const toggleSearch = useCallback(() => {
    setIsOpen((prev) => !prev);
  }, []);

  const clearQuery = useCallback(() => {
    setQuery('');
  }, []);

  const addToHistory = useCallback(
    (term: string) => {
      const clean = term.trim();
      if (clean.length < 2) return;
      setHistory((prev) => {
        const next = [
          clean,
          ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase()),
        ].slice(0, MAX_SEARCH_HISTORY);
        persistHistory(next);
        return next;
      });
    },
    [persistHistory]
  );

  const removeFromHistory = useCallback(
    (term: string) => {
      setHistory((prev) => {
        const next = prev.filter((item) => item.toLowerCase() !== term.toLowerCase());
        persistHistory(next);
        return next;
      });
    },
    [persistHistory]
  );

  const clearHistory = useCallback(() => {
    setHistory([]);
    persistHistory([]);
  }, [persistHistory]);

  const value = useMemo<GlobalSearchContextValue>(
    () => ({
      isOpen,
      openSearch,
      closeSearch,
      toggleSearch,
      query,
      setQuery,
      clearQuery,
      history,
      addToHistory,
      removeFromHistory,
      clearHistory,
    }),
    [
      isOpen,
      openSearch,
      closeSearch,
      toggleSearch,
      query,
      clearQuery,
      history,
      addToHistory,
      removeFromHistory,
      clearHistory,
    ]
  );

  return <GlobalSearchContext.Provider value={value}>{children}</GlobalSearchContext.Provider>;
}

export function useGlobalSearch() {
  const ctx = useContext(GlobalSearchContext);
  if (!ctx) {
    throw new Error('useGlobalSearch must be used inside GlobalSearchProvider');
  }
  return ctx;
}
