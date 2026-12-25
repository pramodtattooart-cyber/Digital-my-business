'use client';

import React, { useEffect, useState } from 'react';
import { ChevronDown, LogOut, ShieldCheck, UserCheck, History, Settings, Sun, Moon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useAuth } from '@/firebase';
import { signOut } from 'firebase/auth';
import { clearInMemoryAdminSession } from '@/lib/admin-session-memory';
import { ADMIN_VIEW_LABELS } from '@/lib/admin-live-utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { GlobalBackButton } from '@/components/global/global-back-button';
import { GlobalSearchButton } from '@/components/global/global-search';
import { GlobalThemeSwitcher } from '@/components/global/global-theme-switcher';

export interface AdminHeaderProps {
  adminProfile: {
    name: string;
    email?: string | null;
    role: string;
  };
  activeView: string;
  pendingApprovalsCount?: number;
  onNavigate?: (view: string) => void;
}

export function AdminHeader({
  adminProfile,
  activeView,
  pendingApprovalsCount = 0,
  onNavigate,
}: AdminHeaderProps) {
  const router = useRouter();
  const auth = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isNight = resolvedTheme === 'dark';

  const handleSignOut = async () => {
    clearInMemoryAdminSession();
    if (auth) {
      await signOut(auth).catch(() => {});
    }
    router.replace('/admin/login');
  };

  if (!mounted) return null;

  const meta = ADMIN_VIEW_LABELS[activeView] || {
    title: 'Command Center',
    group: 'Core Operations',
  };

  const initials = (adminProfile?.name || 'Admin')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="h-16 bg-gradient-to-r from-[#E0F2FE]/95 via-[#F4FAFF]/95 to-[#FCE7F3]/90 dark:from-[#0B1526]/95 dark:via-[#0F1C33]/95 dark:to-[#181128]/95 backdrop-blur-md border-b-[3px] border-[#7DD3FC] dark:border-[#1E3A5F] shadow-[0_6px_20px_rgba(2,132,199,0.12)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.45)] flex items-center justify-between gap-3 sm:gap-6 px-3 sm:px-6 shrink-0 z-[110] transition-colors duration-200">
      {/* Zone 1: Global Back + Breadcrumb Context */}
      <div className="flex items-center gap-2 sm:gap-2.5 text-sm min-w-0">
        <GlobalBackButton variant="default" compact />
        <span className="text-[#0369A1] dark:text-sky-300 font-bold hidden sm:inline whitespace-nowrap shrink-0">
          Admin Console
        </span>
        <span className="text-[#38BDF8] dark:text-slate-600 hidden sm:inline" aria-hidden="true">/</span>
        <span className="text-[#0284C7]/80 dark:text-slate-300 font-semibold hidden lg:inline whitespace-nowrap shrink-0">
          {meta.group}
        </span>
        <span className="text-[#38BDF8] dark:text-slate-600 hidden lg:inline" aria-hidden="true">/</span>
        <span className="font-black tracking-tight text-[#0F172A] dark:text-white truncate">{meta.title}</span>
      </div>

      {/* Zone 2 & 3: Search + Global Day/Night Switch + Theme + Pending + Admin Account */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        <GlobalSearchButton variant="default" placeholder="Search admin..." />
        <div
          role="group"
          aria-label="Global Day and Night Mode"
          className="inline-flex items-center p-0.5 rounded-xl bg-white/90 dark:bg-[#091222] border-2 border-[#7DD3FC] dark:border-[#1E3A5F] shadow-[0_3px_0_rgba(2,132,199,0.22)] shrink-0"
        >
          <button
            type="button"
            onClick={() => setTheme('light')}
            aria-pressed={!isNight}
            title="Global Day Mode (Sky Blue + Pink Light)"
            className={
              !isNight
                ? 'h-8 px-2.5 rounded-lg inline-flex items-center gap-1.5 bg-gradient-to-r from-[#38BDF8] via-[#0EA5E9] to-[#F472B6] text-white text-xs font-extrabold shadow-sm transition-all whitespace-nowrap'
                : 'h-8 px-2.5 rounded-lg inline-flex items-center gap-1.5 text-slate-400 hover:text-sky-200 text-xs font-bold transition-all whitespace-nowrap'
            }
          >
            <Sun className="w-3.5 h-3.5 text-[#FEF08A] shrink-0" />
            <span>Day</span>
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            aria-pressed={isNight}
            title="Global Night Mode (Dark)"
            className={
              isNight
                ? 'h-8 px-2.5 rounded-lg inline-flex items-center gap-1.5 bg-gradient-to-r from-[#1E3A8A] to-[#6D28D9] text-white text-xs font-extrabold shadow-sm transition-all whitespace-nowrap'
                : 'h-8 px-2.5 rounded-lg inline-flex items-center gap-1.5 text-[#0369A1] hover:bg-[#E0F2FE] text-xs font-bold transition-all whitespace-nowrap'
            }
          >
            <Moon className="w-3.5 h-3.5 shrink-0" />
            <span>Night</span>
          </button>
        </div>
        <GlobalThemeSwitcher variant="default" compact />
        {pendingApprovalsCount > 0 && onNavigate && (
          <Button
            type="button"
            onClick={() => onNavigate('approvals')}
            className="hidden md:inline-flex h-9 px-3.5 rounded-xl bg-gradient-to-b from-[#FEF3C7] to-[#FDE68A] hover:brightness-105 text-[#78350F] border-2 border-[#F59E0B] border-b-[4px] border-b-[#B45309] shadow-[0_3px_0_#B45309] active:translate-y-[2px] active:shadow-none text-xs font-extrabold whitespace-nowrap shrink-0"
          >
            <UserCheck className="w-3.5 h-3.5 mr-1.5 text-[#B45309]" />
            <span className="font-mono tabular-nums">{pendingApprovalsCount}</span>
            <span className="ml-1">Pending</span>
          </Button>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="h-9 flex items-center gap-2.5 pl-1.5 pr-3 rounded-xl theme-btn-3d-soft whitespace-nowrap shrink-0"
            >
              <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white text-[11px] font-black flex items-center justify-center shrink-0">
                {initials}
              </div>
              <span className="hidden md:inline text-xs font-extrabold text-foreground max-w-[160px] truncate">
                {adminProfile.name}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-60 bg-card border-2 border-border text-card-foreground rounded-2xl p-1.5 shadow-xl z-[500]"
          >
            <DropdownMenuLabel className="px-3 py-2">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-foreground truncate">
                    {adminProfile.name}
                  </p>
                  <p className="text-[11px] text-muted-foreground truncate font-normal">
                    {adminProfile.email || 'Super Admin'}
                  </p>
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {onNavigate && (
              <>
                <DropdownMenuItem
                  onClick={() => onNavigate('logs')}
                  className="px-3 py-2 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  <History className="w-3.5 h-3.5 mr-2 text-primary" />
                  Audit Logs
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => onNavigate('settings')}
                  className="px-3 py-2 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5 mr-2 text-primary" />
                  Emergency Controls
                </DropdownMenuItem>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuItem
              onClick={handleSignOut}
              className="px-3 py-2 text-xs font-bold text-rose-600 dark:text-rose-400 focus:bg-rose-500/10 rounded-xl cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 mr-2" />
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}