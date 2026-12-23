'use client';

import React from 'react';
import { GlobalThemeProvider } from '@/context/global-theme-provider';
import { GlobalNavigationProvider } from '@/context/global-navigation-provider';
import { GlobalSearchProvider } from '@/context/global-search-provider';
import { GlobalChromeBar } from '@/components/global/global-chrome-bar';
import { GlobalSearchModal } from '@/components/global/global-search';

export function GlobalSystemShell({ children }: { children: React.ReactNode }) {
  return (
    <GlobalThemeProvider>
      <GlobalNavigationProvider>
        <GlobalSearchProvider>
          <GlobalChromeBar />
          {children}
          <GlobalSearchModal />
        </GlobalSearchProvider>
      </GlobalNavigationProvider>
    </GlobalThemeProvider>
  );
}
