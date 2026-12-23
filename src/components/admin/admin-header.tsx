'use client';

import React, { useEffect, useState } from 'react';
import { ChevronDown, LogOut, ShieldCheck, UserCheck, History, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useRouter } from 'next/navigation';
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
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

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
    <header className="h-16 bg-[#0B1120] border-b border-slate-800/90 flex items-center justify-between gap-3 sm:gap-6 px-3 sm:px-6 shrink-0 z-[110]">
      {/* Zone 1: Global Back + Breadcrumb Context */}
      <div className="flex items-center gap-2 sm:gap-2.5 text-sm min-w-0">
        <GlobalBackButton variant="dark" compact />
        <span className="text-slate-500 hidden sm:inline whitespace-nowrap shrink-0">Admin Console</span>
        <span className="text-slate-600 hidden sm:inline" aria-hidden="true">/</span>
        <span className="text-slate-400 hidden lg:inline whitespace-nowrap shrink-0">
          {meta.group}
        </span>
        <span className="text-slate-600 hidden lg:inline" aria-hidden="true">/</span>
        <span className="font-semibold text-slate-100 truncate">{meta.title}</span>
      </div>

      {/* Zone 2 & 3: Global Search + Theme + Pending Approvals + Admin Account Menu */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <GlobalSearchButton variant="dark" placeholder="Search admin..." />
        <GlobalThemeSwitcher variant="dark" compact />
        {pendingApprovalsCount > 0 && onNavigate && (
          <Button
            type="button"
            onClick={() => onNavigate('approvals')}
            className="hidden md:inline-flex h-9 px-3.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-xs font-medium whitespace-nowrap shrink-0"
          >
            <UserCheck className="w-3.5 h-3.5 mr-1.5" />
            <span className="font-mono tabular-nums">{pendingApprovalsCount}</span>
            <span className="ml-1">Pending</span>
          </Button>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="h-9 flex items-center gap-2.5 pl-1.5 pr-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <div className="w-6 h-6 rounded-md bg-blue-600 text-white text-[11px] font-semibold flex items-center justify-center shrink-0">
                {initials}
              </div>
              <span className="hidden md:inline text-xs font-medium text-slate-100 max-w-[160px] truncate">
                {adminProfile.name}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-60 bg-[#0F172A] border border-slate-800 text-slate-100 rounded-xl p-1.5 shadow-xl z-[500]"
          >
            <DropdownMenuLabel className="px-3 py-2">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-100 truncate">
                    {adminProfile.name}
                  </p>
                  <p className="text-[11px] text-slate-400 truncate font-normal">
                    {adminProfile.email || 'Super Admin'}
                  </p>
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator className="bg-slate-800" />
            {onNavigate && (
              <>
                <DropdownMenuItem
                  onClick={() => onNavigate('logs')}
                  className="px-3 py-2 text-xs text-slate-200 focus:bg-slate-800 focus:text-white rounded-lg cursor-pointer"
                >
                  <History className="w-3.5 h-3.5 mr-2 text-slate-400" />
                  Audit Logs
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => onNavigate('settings')}
                  className="px-3 py-2 text-xs text-slate-200 focus:bg-slate-800 focus:text-white rounded-lg cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5 mr-2 text-slate-400" />
                  Emergency Controls
                </DropdownMenuItem>
                <DropdownMenuSeparator className="bg-slate-800" />
              </>
            )}
            <DropdownMenuItem
              onClick={handleSignOut}
              className="px-3 py-2 text-xs text-rose-400 focus:bg-rose-500/15 focus:text-rose-300 rounded-lg cursor-pointer"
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