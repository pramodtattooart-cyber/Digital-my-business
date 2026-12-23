'use client';

import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { GOOGLE_AUTH_STAGE_LABELS, type GoogleAuthStage } from '@/lib/google-auth-client';

export function OfficialGoogleLogo({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

interface GoogleSignInButtonProps {
  onClick: () => void;
  loading?: boolean;
  stage?: GoogleAuthStage;
  disabled?: boolean;
  label?: string;
  sublabel?: string;
  variant?: 'elevated' | 'primary';
  className?: string;
}

/**
 * Premium 3D-style Continue with Google button using the official Google G mark.
 */
export function GoogleSignInButton({
  onClick,
  loading = false,
  stage = 'idle',
  disabled = false,
  label = 'Continue with Google',
  sublabel,
  variant = 'elevated',
  className,
}: GoogleSignInButtonProps) {
  const activeStageLabel =
    loading && stage !== 'idle' ? GOOGLE_AUTH_STAGE_LABELS[stage] : label;

  return (
    <button
      type="button"
      disabled={disabled || loading}
      onClick={onClick}
      aria-busy={loading}
      className={cn(
        'group relative inline-flex w-full items-center justify-center gap-3 rounded-2xl px-5 py-3.5 text-sm font-extrabold tracking-tight transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-70',
        variant === 'primary'
          ? 'theme-btn-3d text-white'
          : 'bg-gradient-to-b from-white via-white to-slate-50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-950 text-slate-900 dark:text-white border-2 border-border shadow-[0_5px_0_rgba(var(--brand-shadow-rgb),0.24),0_12px_24px_rgba(var(--brand-shadow-rgb),0.14),inset_0_1px_0_rgba(255,255,255,0.95)] hover:-translate-y-0.5 hover:border-primary hover:shadow-[0_7px_0_rgba(var(--brand-shadow-rgb),0.28),0_16px_28px_rgba(var(--brand-shadow-rgb),0.18)] active:translate-y-0.5 active:shadow-[0_2px_0_rgba(var(--brand-shadow-rgb),0.2)]',
        className
      )}
    >
      <span
        className={cn(
          'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm ring-1 ring-slate-200/90 transition-transform duration-150 group-hover:scale-105',
          loading && 'ring-primary/40'
        )}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
        ) : (
          <OfficialGoogleLogo className="h-5 w-5" />
        )}
      </span>

      <span className="flex flex-col items-start text-left min-w-0">
        <span className="leading-tight truncate max-w-full">{activeStageLabel}</span>
        {sublabel && !loading && (
          <span
            className={cn(
              'text-[11px] font-semibold leading-tight truncate max-w-full mt-0.5',
              variant === 'primary' ? 'text-white/85' : 'text-muted-foreground'
            )}
          >
            {sublabel}
          </span>
        )}
      </span>
    </button>
  );
}
