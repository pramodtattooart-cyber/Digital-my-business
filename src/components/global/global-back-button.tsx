'use client';

import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useGlobalNavigation } from '@/context/global-navigation-provider';
import { cn } from '@/lib/utils';

interface GlobalBackButtonProps {
  className?: string;
  compact?: boolean;
  variant?: 'default' | 'dark';
  hideOnRootWithoutHistory?: boolean;
}

export function GlobalBackButton({
  className,
  compact = false,
  variant = 'default',
  hideOnRootWithoutHistory = false,
}: GlobalBackButtonProps) {
  const { canGoBack, previousEntry, goBack } = useGlobalNavigation();

  if (hideOnRootWithoutHistory && !canGoBack) {
    return null;
  }

  const tooltip = previousEntry
    ? `Back to ${previousEntry.label}`
    : 'Go back to previous page';

  return (
    <button
      type="button"
      onClick={goBack}
      aria-label={tooltip}
      title={tooltip}
      className={cn(
        'group inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
        compact ? 'h-10 w-10 rounded-full' : 'h-10 px-3 sm:px-3.5 rounded-full',
        variant === 'dark'
          ? 'bg-slate-900 hover:bg-slate-800 text-slate-100 border border-slate-700 shadow-[0_3px_0_rgba(15,23,42,0.85)] active:translate-y-0.5'
          : 'theme-btn-3d-soft',
        className
      )}
    >
      <ArrowLeft className="w-4 h-4 shrink-0 stroke-[2.5] transition-transform duration-150 group-hover:-translate-x-0.5" />
      {!compact && (
        <span className="hidden sm:inline text-xs font-extrabold tracking-tight">
          Back
        </span>
      )}
    </button>
  );
}
