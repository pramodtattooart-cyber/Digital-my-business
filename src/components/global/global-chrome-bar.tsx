'use client';

import React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Home } from 'lucide-react';
import { GlobalBackButton } from '@/components/global/global-back-button';
import { GlobalSearchButton } from '@/components/global/global-search';
import { GlobalThemeSwitcher } from '@/components/global/global-theme-switcher';
import { BRAND_NAME } from '@/lib/brand-logo';

/**
 * Automatically supplies the universal Back button, 3D Global Search button,
 * and Global Color Theme switcher on standalone pages that do not render the
 * Homepage header, Workspace AppHeader, or AdminHeader.
 *
 * Routes that already integrate these controls in their own headers:
 * - "/" (Homepage header)
 * - "/workspace" (Workspace AppHeader)
 * - "/admin" (AdminHeader — except "/admin/login")
 */
export function GlobalChromeBar() {
  const pathname = usePathname() || '/';
  const router = useRouter();

  const hasDedicatedHeader =
    pathname === '/' ||
    pathname.startsWith('/workspace') ||
    (pathname.startsWith('/admin') && !pathname.startsWith('/admin/login'));

  if (hasDedicatedHeader) {
    return null;
  }

  const isPublicCatalogue =
    pathname.startsWith('/catalogue') || pathname.startsWith('/b/');

  return (
    <div className="sticky top-0 z-[450] w-full theme-header">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <GlobalBackButton />
          <button
            type="button"
            onClick={() => router.push('/')}
            className="inline-flex items-center gap-2 text-sm font-black tracking-tight theme-gradient-text whitespace-nowrap shrink-0"
          >
            <Home className="w-4 h-4 text-primary shrink-0" />
            <span className="truncate max-w-[160px] sm:max-w-none">{BRAND_NAME}</span>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <GlobalSearchButton placeholder="Search..." />
          {!isPublicCatalogue && <GlobalThemeSwitcher />}
        </div>
      </div>
    </div>
  );
}
