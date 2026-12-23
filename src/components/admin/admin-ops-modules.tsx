'use client';

import React, { useMemo } from 'react';
import { Cloud, GraduationCap, Store, CheckCircle2, Clock, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { resolveVendorApprovalStatus } from '@/lib/admin-live-utils';

/**
 * Standalone Admin Cloud Store Sync Monitor (isolated from vendor/home UI).
 */
export function AdminCloudStoreSync({
  vendors = [],
  onNavigate,
}: {
  vendors?: any[];
  onNavigate?: (view: string) => void;
}) {
  const summary = useMemo(() => {
    const total = vendors.length;
    const withCatalog = vendors.filter(
      (v) => v.businessDetails?.name && resolveVendorApprovalStatus(v) === 'Approved'
    ).length;
    const withDomain = vendors.filter((v) => Boolean(v.businessDetails?.website)).length;
    return { total, withCatalog, withDomain };
  }, [vendors]);

  return (
    <div className="space-y-6 text-left">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-50">
            Cloud Store Sync
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Monitor storefront publishing and vendor directory synchronization across Firestore.
          </p>
        </div>
        {onNavigate && (
          <Button
            type="button"
            onClick={() => onNavigate('vendors')}
            className="h-10 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium whitespace-nowrap shrink-0"
          >
            Manage All Vendors <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl bg-[#111827] border border-slate-800 p-5">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Total Vendor Stores</span>
            <Store className="w-4 h-4 text-blue-400" />
          </div>
          <p className="text-3xl font-semibold text-slate-50 font-mono tabular-nums mt-2">
            {summary.total}
          </p>
        </div>
        <div className="rounded-xl bg-[#111827] border border-slate-800 p-5">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Approved &amp; Synced Stores</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-3xl font-semibold text-emerald-400 font-mono tabular-nums mt-2">
            {summary.withCatalog}
          </p>
        </div>
        <div className="rounded-xl bg-[#111827] border border-slate-800 p-5">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Custom Website Linked</span>
            <Cloud className="w-4 h-4 text-sky-400" />
          </div>
          <p className="text-3xl font-semibold text-sky-400 font-mono tabular-nums mt-2">
            {summary.withDomain}
          </p>
        </div>
      </div>

      <div className="rounded-xl bg-[#111827] border border-slate-800 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-medium text-slate-200">Recent Store Sync Records</h3>
          <span className="text-xs text-slate-400 font-mono tabular-nums">
            {vendors.length} stores indexed
          </span>
        </div>
        <div className="divide-y divide-slate-800/80">
          {vendors.slice(0, 12).map((v) => {
            const status = resolveVendorApprovalStatus(v);
            return (
              <div
                key={v.id}
                className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-800/40 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-100 truncate">
                    {v.businessDetails?.name || v.displayName || 'Unnamed Store'}
                  </p>
                  <p className="text-xs text-slate-400 truncate mt-0.5">
                    {v.email || 'No email'} · {v.businessDetails?.city || 'Location not set'}
                  </p>
                </div>
                <span
                  className={
                    status === 'Approved'
                      ? 'text-xs font-medium text-emerald-400 shrink-0'
                      : status === 'Pending'
                      ? 'text-xs font-medium text-amber-400 shrink-0'
                      : 'text-xs font-medium text-rose-400 shrink-0'
                  }
                >
                  {status}
                </span>
              </div>
            );
          })}
          {vendors.length === 0 && (
            <div className="px-5 py-12 text-center text-sm text-slate-500">
              No vendor stores connected yet.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Standalone Admin Onboarding Tracker (isolated from vendor/home UI).
 */
export function AdminOnboardingOverview({
  vendors = [],
  onNavigate,
}: {
  vendors?: any[];
  onNavigate?: (view: string) => void;
}) {
  const pendingVendors = useMemo(
    () => vendors.filter((v) => resolveVendorApprovalStatus(v) === 'Pending'),
    [vendors]
  );

  return (
    <div className="space-y-6 text-left">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-50">
            Vendor Onboarding Queue
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Track newly registered vendors waiting for profile verification and approval.
          </p>
        </div>
        {onNavigate && (
          <Button
            type="button"
            onClick={() => onNavigate('approvals')}
            className="h-10 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium whitespace-nowrap shrink-0"
          >
            Open Approval Desk <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
          </Button>
        )}
      </div>

      <div className="rounded-xl bg-[#111827] border border-slate-800 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
            <GraduationCap className="w-4 h-4 text-blue-400" />
            <span>Pending Onboarding Reviews</span>
          </div>
          <span className="text-xs text-amber-400 font-mono tabular-nums">
            {pendingVendors.length} pending
          </span>
        </div>
        <div className="divide-y divide-slate-800/80">
          {pendingVendors.map((v) => (
            <div
              key={v.id}
              className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-800/40 transition-colors"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-100 truncate">
                  {v.businessDetails?.name || v.displayName || 'New Vendor'}
                </p>
                <p className="text-xs text-slate-400 truncate mt-0.5">
                  {v.email || 'No email'} · {v.businessDetails?.phone || 'Phone not added'}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="inline-flex items-center gap-1.5 text-xs text-amber-400">
                  <Clock className="w-3.5 h-3.5" /> Pending Review
                </span>
                {onNavigate && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onNavigate('approvals')}
                    className="h-8 px-3 border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 text-xs"
                  >
                    Review
                  </Button>
                )}
              </div>
            </div>
          ))}
          {pendingVendors.length === 0 && (
            <div className="px-5 py-12 text-center text-sm text-slate-400">
              All registered vendors have completed onboarding review.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
