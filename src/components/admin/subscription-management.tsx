'use client';

import React, { useState, useMemo } from 'react';
import {
  Search,
  Calendar,
  Loader2,
  Smartphone,
  Download,
  Crown,
  Edit,
  XCircle,
  ArrowRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { useFirebase } from '@/firebase';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { downloadCsvFile } from '@/lib/admin-live-utils';
import { syncVendorProfileClient } from '@/lib/referral-client';

export function SubscriptionManagement({
  vendors = [],
  plans = [],
  isLoading = false,
  onNavigate,
}: {
  vendors?: any[];
  plans?: any[];
  isLoading?: boolean;
  onNavigate?: (view: string) => void;
}) {
  const { firestore, auth } = useFirebase();
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [editingVendor, setEditingVendor] = useState<any>(null);
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  const allActiveSubscribers = useMemo(() => {
    return (vendors || []).filter(
      (v: any) => v.subscription?.status === 'ACTIVE' || v.subscription?.status === 'TRIAL'
    );
  }, [vendors]);

  const subscribers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allActiveSubscribers;
    return allActiveSubscribers.filter(
      (v: any) =>
        (v.businessDetails?.name?.toLowerCase() || '').includes(q) ||
        (v.email?.toLowerCase() || '').includes(q) ||
        (v.subscription?.planName?.toLowerCase() || '').includes(q)
    );
  }, [allActiveSubscribers, search]);

  const financeSummary = useMemo(() => {
    const paidSubs = allActiveSubscribers.filter((v) => v.subscription?.status === 'ACTIVE');
    const trialSubs = allActiveSubscribers.filter((v) => v.subscription?.status === 'TRIAL');
    const totalRevenue = paidSubs.reduce(
      (sum, v) => sum + (Number(v.subscription?.amount) || 0),
      0
    );
    const avgRevenue = paidSubs.length > 0 ? Math.round(totalRevenue / paidSubs.length) : 0;
    return {
      totalSubs: allActiveSubscribers.length,
      paidCount: paidSubs.length,
      trialCount: trialSubs.length,
      totalRevenue,
      avgRevenue,
    };
  }, [allActiveSubscribers]);

  const handleAssignOrUpdatePlan = async () => {
    if (!firestore || !editingVendor || !selectedPlanId) return;
    const plan = plans.find((p) => p.id === selectedPlanId);
    if (!plan) return;
    setIsUpdating(true);
    try {
      const now = new Date();
      const expiry = new Date(
        now.getTime() + (Number(plan.durationDays) || 30) * 24 * 60 * 60 * 1000
      );
      await updateDoc(doc(firestore, 'users', editingVendor.id), {
        subscription: {
          planId: plan.id,
          planName: plan.name,
          status: plan.isTrial ? 'TRIAL' : 'ACTIVE',
          amount: Number(plan.offerPrice || plan.price || 0),
          startDate: now.toISOString(),
          expiryDate: expiry.toISOString(),
          assignedByAdmin: true,
        },
        updatedAt: serverTimestamp(),
      });
      if (editingVendor.agentReferralId && auth?.currentUser) {
        const biz = editingVendor.businessDetails || {};
        void syncVendorProfileClient(auth.currentUser, {
          externalVendorId: editingVendor.id,
          referralId: editingVendor.agentReferralId,
          eventType: 'subscription_updated',
          vendorName: biz.ownerName || editingVendor.displayName || '',
          shopName: biz.name || '',
          mobile: biz.phone || editingVendor.phoneNumber || '',
          email: biz.email || editingVendor.email || '',
          category: biz.category || biz.businessType || '',
          photoUrl: biz.logo || editingVendor.photoURL || '',
          address: biz.address || '',
          city: biz.city || '',
          state: biz.state || '',
          pincode: biz.pincode || '',
          hasSubscription: !plan.isTrial,
          subscriptionStatus: plan.isTrial ? 'trial' : 'subscribed',
          subscriptionPlan: plan.name,
          subscriptionAmount: Number(plan.offerPrice || plan.price || 0),
          paymentStatus: plan.isTrial ? 'trial' : 'paid',
          subscriptionStartDate: now.toISOString(),
          subscriptionExpiryDate: expiry.toISOString(),
          lastUpdatedDate: now.toISOString(),
        });
      }
      toast({
        title: 'Subscription Updated',
        description: `${editingVendor.businessDetails?.name || editingVendor.email} moved to ${plan.name}.`,
      });
      setEditingVendor(null);
    } catch (e) {
      console.error('Update subscription error:', e);
      toast({ variant: 'destructive', title: 'Update Failed' });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleCancelSubscription = async (vendor: any) => {
    if (!firestore) return;
    setIsUpdating(true);
    try {
      await updateDoc(doc(firestore, 'users', vendor.id), {
        'subscription.status': 'CANCELLED',
        updatedAt: serverTimestamp(),
      });
      if (vendor.agentReferralId && auth?.currentUser) {
        const biz = vendor.businessDetails || {};
        void syncVendorProfileClient(auth.currentUser, {
          externalVendorId: vendor.id,
          referralId: vendor.agentReferralId,
          eventType: 'subscription_updated',
          vendorName: biz.ownerName || vendor.displayName || '',
          shopName: biz.name || '',
          mobile: biz.phone || vendor.phoneNumber || '',
          email: biz.email || vendor.email || '',
          category: biz.category || biz.businessType || '',
          photoUrl: biz.logo || vendor.photoURL || '',
          hasSubscription: false,
          subscriptionStatus: 'cancelled',
          subscriptionPlan: vendor.subscription?.planName || 'Free',
          subscriptionAmount: 0,
          paymentStatus: 'cancelled',
          lastUpdatedDate: new Date().toISOString(),
        });
      }
      toast({
        title: 'Subscription Cancelled',
        description: `${vendor.businessDetails?.name || vendor.email} subscription marked cancelled.`,
      });
    } catch (e) {
      console.error('Cancel subscription error:', e);
      toast({ variant: 'destructive', title: 'Could not cancel subscription' });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleExportCsv = () => {
    downloadCsvFile(
      `active-subscribers-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Vendor', 'Email', 'Phone', 'Plan', 'Status', 'Amount (INR)', 'Expiry'],
      subscribers.map((v: any) => [
        v.businessDetails?.name || v.displayName || '',
        v.email || '',
        v.businessDetails?.phone || '',
        v.subscription?.planName || '',
        v.subscription?.status || '',
        Number(v.subscription?.amount || 0),
        v.subscription?.expiryDate
          ? new Date(v.subscription.expiryDate).toLocaleDateString('en-IN')
          : 'N/A',
      ])
    );
  };

  if (isLoading) {
    return (
      <div className="py-24 text-center space-y-3">
        <Loader2 className="w-8 h-8 text-blue-500 animate-spin mx-auto" />
        <p className="text-sm text-slate-400">Loading active subscribers...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20 text-left">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-50">
            Active Subscribers
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Live paying and trial vendor memberships synced with Subscription Master.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          {onNavigate && (
            <Button
              type="button"
              variant="outline"
              onClick={() => onNavigate('plans')}
              className="h-9 px-3.5 rounded-lg border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 text-xs font-medium"
            >
              Manage Plans ({plans.length}) <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={handleExportCsv}
            className="h-9 px-3.5 rounded-lg border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 text-xs font-medium"
          >
            <Download className="w-3.5 h-3.5 mr-1.5" /> Export CSV
          </Button>
        </div>
      </div>

      {/* Real Subscription Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-[#111827] border border-slate-800 p-4">
          <p className="text-xs text-slate-400">Active &amp; Trial Total</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-100 mt-1.5">
            {financeSummary.totalSubs}
          </p>
        </div>
        <div className="rounded-xl bg-[#111827] border border-slate-800 p-4">
          <p className="text-xs text-slate-400">Paid Subscribers</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-emerald-400 mt-1.5">
            {financeSummary.paidCount}
          </p>
        </div>
        <div className="rounded-xl bg-[#111827] border border-slate-800 p-4">
          <p className="text-xs text-slate-400">Subscription Revenue</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-emerald-400 mt-1.5">
            ₹{financeSummary.totalRevenue.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="rounded-xl bg-[#111827] border border-slate-800 p-4">
          <p className="text-xs text-slate-400">Average Plan Value</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-blue-400 mt-1.5">
            ₹{financeSummary.avgRevenue.toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl bg-[#111827] border border-slate-800 overflow-hidden">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <Input
              placeholder="Search subscriber or plan name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 bg-[#0B1120] border-slate-800 pl-9 rounded-lg text-xs text-slate-100 placeholder:text-slate-500"
            />
          </div>
          <span className="text-xs text-slate-400 font-mono tabular-nums">
            {subscribers.length} records
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-[#0B1120]/70 text-xs font-medium text-slate-400">
                <th className="px-4 py-3">Vendor</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Expiry</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-sm">
              {subscribers.map((v: any) => (
                <tr key={v.id} className="hover:bg-slate-800/40 transition-colors">
                  <td className="px-4 py-3.5">
                    <p className="font-medium text-slate-100 truncate max-w-[220px]">
                      {v.businessDetails?.name || v.displayName || 'Unnamed Vendor'}
                    </p>
                    <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                      <Smartphone className="w-3 h-3 text-slate-500" />
                      {v.businessDetails?.phone || v.email || '—'}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 text-xs font-medium text-slate-200 whitespace-nowrap">
                    {v.subscription?.planName || 'Trial'}
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className={cn(
                        'text-xs font-medium whitespace-nowrap',
                        v.subscription?.status === 'ACTIVE'
                          ? 'text-emerald-400'
                          : 'text-blue-400'
                      )}
                    >
                      {v.subscription?.status}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-300 font-mono tabular-nums whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-500" />
                      {v.subscription?.expiryDate
                        ? new Date(v.subscription.expiryDate).toLocaleDateString('en-IN')
                        : '—'}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums text-sm font-medium text-emerald-400 whitespace-nowrap">
                    ₹{Number(v.subscription?.amount || 0).toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditingVendor(v);
                          setSelectedPlanId(v.subscription?.planId || plans[0]?.id || '');
                        }}
                        className="h-8 px-2.5 border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs"
                      >
                        <Edit className="w-3.5 h-3.5 mr-1" /> Change
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={isUpdating}
                        onClick={() => handleCancelSubscription(v)}
                        className="h-8 px-2 text-rose-400 hover:text-rose-300 hover:bg-rose-950/60 text-xs"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {subscribers.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-16 text-center space-y-2">
                    <Crown className="w-7 h-7 text-slate-600 mx-auto" />
                    <p className="text-sm text-slate-400">No active subscribers found yet.</p>
                    {onNavigate && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => onNavigate('vendors')}
                        className="mt-2 border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 text-xs"
                      >
                        Assign Plan from All Vendors
                      </Button>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Change Plan Dialog */}
      <Dialog
        open={Boolean(editingVendor)}
        onOpenChange={(open) => !open && setEditingVendor(null)}
      >
        <DialogContent className="bg-[#0F172A] border border-slate-800 text-slate-100 rounded-2xl max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-slate-50">
              Change Subscription Plan
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-400">
              Update membership tier for{' '}
              {editingVendor?.businessDetails?.name || editingVendor?.email}.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 py-2">
            {plans.map((p: any) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPlanId(p.id)}
                className={cn(
                  'w-full p-3 rounded-lg border text-left flex items-center justify-between transition-colors',
                  selectedPlanId === p.id
                    ? 'bg-blue-600/15 border-blue-500 text-white'
                    : 'bg-[#0B1120] border-slate-800 text-slate-300 hover:border-slate-700'
                )}
              >
                <div>
                  <p className="text-sm font-medium">{p.name}</p>
                  <p className="text-xs text-slate-400">{p.durationDays} days</p>
                </div>
                <p className="text-sm font-semibold font-mono tabular-nums text-emerald-400">
                  ₹{Number(p.offerPrice || p.price || 0).toLocaleString('en-IN')}
                </p>
              </button>
            ))}
            {plans.length === 0 && (
              <p className="text-xs text-slate-400 py-3">
                No plans configured yet. Open Subscription Master to create plans first.
              </p>
            )}
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingVendor(null)}
              className="border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 text-xs"
            >
              Cancel
            </Button>
            {plans.length > 0 && (
              <Button
                type="button"
                disabled={!selectedPlanId || isUpdating}
                onClick={handleAssignOrUpdatePlan}
                className="bg-blue-600 hover:bg-blue-500 text-white text-xs"
              >
                Update Plan
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
