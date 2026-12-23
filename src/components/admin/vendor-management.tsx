'use client';

import React, { useState, useMemo } from 'react';
import {
  Search,
  MoreVertical,
  Eye,
  Ban,
  CheckCircle2,
  Trash2,
  Mail,
  Smartphone,
  Loader2,
  Store,
  Globe,
  Clock,
  XCircle,
  Crown,
  Download,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { useFirebase } from '@/firebase';
import { doc, updateDoc, serverTimestamp, deleteDoc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { VendorManagementDialog } from './vendor-detail-dialog';
import { cn } from '@/lib/utils';
import {
  downloadCsvFile,
  resolveVendorApprovalStatus,
  type VendorApprovalState,
} from '@/lib/admin-live-utils';
import { syncVendorProfileClient } from '@/lib/referral-client';

export function VendorManagement({
  vendors = [],
  vendorRequests = [],
  plans = [],
  isLoading = false,
  onNavigate,
}: {
  vendors?: any[];
  vendorRequests?: any[];
  plans?: any[];
  isLoading?: boolean;
  onNavigate?: (view: string) => void;
}) {
  const { firestore, auth } = useFirebase();
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | VendorApprovalState>('all');
  const [selectedVendor, setSelectedVendor] = useState<any>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  // Clean React confirmation state (no window.confirm)
  const [confirmDeleteVendor, setConfirmDeleteVendor] = useState<any>(null);
  const [assignPlanVendor, setAssignPlanVendor] = useState<any>(null);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [busyVendorId, setBusyVendorId] = useState<string | null>(null);

  const requestByUid = useMemo(() => {
    const map = new Map<string, any>();
    (vendorRequests || []).forEach((r: any) => {
      const uid = r.userId || r.vendorId;
      if (uid) map.set(uid, r);
    });
    return map;
  }, [vendorRequests]);

  const enrichedVendors = useMemo(() => {
    return (vendors || []).map((v: any) => {
      const uid = v.uid || v.id;
      const approvalStatus = resolveVendorApprovalStatus(v, requestByUid.get(uid));
      return {
        ...v,
        _approvalStatus: approvalStatus,
      };
    });
  }, [vendors, requestByUid]);

  const counts = useMemo(() => {
    return {
      total: enrichedVendors.length,
      approved: enrichedVendors.filter((v) => v._approvalStatus === 'Approved').length,
      pending: enrichedVendors.filter((v) => v._approvalStatus === 'Pending').length,
      suspended: enrichedVendors.filter((v) => v._approvalStatus === 'Suspended').length,
      subscribed: enrichedVendors.filter(
        (v) => v.subscription?.status === 'ACTIVE' || v.subscription?.status === 'TRIAL'
      ).length,
    };
  }, [enrichedVendors]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedVendors.filter((v: any) => {
      if (statusFilter !== 'all' && v._approvalStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        (v.businessDetails?.name?.toLowerCase() || '').includes(q) ||
        (v.businessDetails?.ownerName?.toLowerCase() || '').includes(q) ||
        (v.agentReferralId?.toLowerCase() || '').includes(q) ||
        (v.email?.toLowerCase() || '').includes(q) ||
        (v.businessDetails?.phone?.toLowerCase() || '').includes(q) ||
        (v.id?.toLowerCase() || '').includes(q)
      );
    });
  }, [enrichedVendors, search, statusFilter]);

  const handleStatusUpdate = async (
    vendor: any,
    nextStatus: 'active' | 'suspended' | 'rejected'
  ) => {
    if (!firestore) return;
    setBusyVendorId(vendor.id);
    try {
      const isApproved = nextStatus === 'active';
      await updateDoc(doc(firestore, 'users', vendor.id), {
        'businessDetails.accountStatus': nextStatus,
        verificationStatus: isApproved
          ? 'Approved'
          : nextStatus === 'rejected'
          ? 'Rejected'
          : vendor.verificationStatus || 'Suspended',
        isVerified: isApproved,
        updatedAt: serverTimestamp(),
      });
      if (vendor.agentReferralId && auth?.currentUser) {
        const biz = vendor.businessDetails || {};
        const sub = vendor.subscription || {};
        const syncedVerif = isApproved ? 'Verified' : nextStatus === 'rejected' ? 'Rejected' : 'Pending';
        void syncVendorProfileClient(auth.currentUser, {
          externalVendorId: vendor.id,
          referralId: vendor.agentReferralId,
          eventType: isApproved ? 'vendor_verified' : 'vendor_status_changed',
          vendorName: biz.ownerName || vendor.displayName || '',
          shopName: biz.name || '',
          mobile: biz.phone || vendor.phoneNumber || '',
          email: biz.email || vendor.email || '',
          category: biz.category || biz.businessType || '',
          photoUrl: biz.logo || vendor.photoURL || '',
          address: biz.address || '',
          city: biz.city || '',
          state: biz.state || '',
          pincode: biz.pincode || '',
          hasSubscription: sub.status === 'ACTIVE' || sub.status === 'subscribed',
          subscriptionStatus: sub.status || 'without_subscription',
          subscriptionPlan: sub.planName || 'Free',
          subscriptionAmount: Number(sub.amount || 0),
          verificationStatus: syncedVerif,
          status: syncedVerif,
          lastUpdatedDate: new Date().toISOString(),
        });
      }
      toast({
        title: 'Vendor Status Updated',
        description: `${vendor.businessDetails?.name || vendor.email} is now ${nextStatus}.`,
      });
    } catch (error) {
      console.error('Update vendor status error:', error);
      toast({
        variant: 'destructive',
        title: 'Update Failed',
        description: 'Could not update vendor status in Firestore.',
      });
    } finally {
      setBusyVendorId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!firestore || !confirmDeleteVendor) return;
    setBusyVendorId(confirmDeleteVendor.id);
    try {
      await deleteDoc(doc(firestore, 'users', confirmDeleteVendor.id));
      toast({
        title: 'Vendor Removed',
        description: `${confirmDeleteVendor.businessDetails?.name || confirmDeleteVendor.email} deleted.`,
      });
      setConfirmDeleteVendor(null);
    } catch (error) {
      console.error('Delete vendor error:', error);
      toast({
        variant: 'destructive',
        title: 'Delete Failed',
        description: 'Could not delete vendor document.',
      });
    } finally {
      setBusyVendorId(null);
    }
  };

  const handleAssignPlan = async () => {
    if (!firestore || !assignPlanVendor || !selectedPlanId) return;
    const plan = plans.find((p) => p.id === selectedPlanId);
    if (!plan) return;

    setBusyVendorId(assignPlanVendor.id);
    try {
      const now = new Date();
      const expiry = new Date(
        now.getTime() + (Number(plan.durationDays) || 30) * 24 * 60 * 60 * 1000
      );
      await updateDoc(doc(firestore, 'users', assignPlanVendor.id), {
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
      if (assignPlanVendor.agentReferralId && auth?.currentUser) {
        const biz = assignPlanVendor.businessDetails || {};
        void syncVendorProfileClient(auth.currentUser, {
          externalVendorId: assignPlanVendor.id,
          referralId: assignPlanVendor.agentReferralId,
          eventType: 'subscription_updated',
          vendorName: biz.ownerName || assignPlanVendor.displayName || '',
          shopName: biz.name || '',
          mobile: biz.phone || assignPlanVendor.phoneNumber || '',
          email: biz.email || assignPlanVendor.email || '',
          category: biz.category || biz.businessType || '',
          photoUrl: biz.logo || assignPlanVendor.photoURL || '',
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
        title: 'Subscription Assigned',
        description: `${plan.name} activated for ${assignPlanVendor.businessDetails?.name || assignPlanVendor.email}.`,
      });
      setAssignPlanVendor(null);
      setSelectedPlanId('');
    } catch (error) {
      console.error('Assign plan error:', error);
      toast({
        variant: 'destructive',
        title: 'Plan Assignment Failed',
        description: 'Could not assign subscription plan.',
      });
    } finally {
      setBusyVendorId(null);
    }
  };

  const handleExportCsv = () => {
    downloadCsvFile(
      `all-vendors-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Vendor ID', 'Business Name', 'Email', 'Phone', 'City', 'Approval Status', 'Plan', 'Sub Status'],
      filtered.map((v: any) => [
        v.id,
        v.businessDetails?.name || v.displayName || '',
        v.email || '',
        v.businessDetails?.phone || '',
        v.businessDetails?.city || '',
        v._approvalStatus,
        v.subscription?.planName || 'Free',
        v.subscription?.status || 'NONE',
      ])
    );
  };

  if (isLoading) {
    return (
      <div className="py-24 text-center space-y-3">
        <Loader2 className="w-8 h-8 text-blue-500 animate-spin mx-auto" />
        <p className="text-sm text-slate-400">Loading all vendors...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-16 text-left">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-50">
            All Vendors
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Complete vendor directory synced live with Vendor Approvals and Subscription Plans.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          {onNavigate && (
            <Button
              type="button"
              variant="outline"
              onClick={() => onNavigate('approvals')}
              className="h-9 px-3.5 rounded-lg border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 text-xs font-medium"
            >
              Pending Approvals ({counts.pending})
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

      {/* Live Metrics Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
        <MetricTile label="Total Vendors" value={counts.total} tone="text-slate-100" />
        <MetricTile label="Approved" value={counts.approved} tone="text-emerald-400" />
        <MetricTile
          label="Pending Approval"
          value={counts.pending}
          tone={counts.pending > 0 ? 'text-amber-400' : 'text-slate-300'}
        />
        <MetricTile label="Suspended" value={counts.suspended} tone="text-rose-400" />
        <MetricTile label="Active Subscribers" value={counts.subscribed} tone="text-blue-400" />
      </div>

      {/* Table Card */}
      <div className="rounded-xl bg-[#111827] border border-slate-800 overflow-hidden">
        <div className="p-4 border-b border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <Input
              placeholder="Search by business name, email, phone, referral ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 bg-[#0B1120] border-slate-800 rounded-lg pl-9 text-xs text-slate-100 placeholder:text-slate-500"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#0B1120] rounded-lg border border-slate-800 overflow-x-auto">
            {(
              [
                { id: 'all', label: `All (${counts.total})` },
                { id: 'Approved', label: `Approved (${counts.approved})` },
                { id: 'Pending', label: `Pending (${counts.pending})` },
                { id: 'Suspended', label: `Suspended (${counts.suspended})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={cn(
                  'px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap',
                  statusFilter === tab.id
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-100'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-[#0B1120]/70 text-xs font-medium text-slate-400">
                <th className="px-4 py-3">Vendor</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">City</th>
                <th className="px-4 py-3">Approval</th>
                <th className="px-4 py-3">Subscription</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-sm">
              {filtered.map((vendor: any) => {
                const approval: VendorApprovalState = vendor._approvalStatus;
                const isBusy = busyVendorId === vendor.id;
                const planName = vendor.subscription?.planName || 'Free / None';
                const subStatus = vendor.subscription?.status || 'NONE';

                return (
                  <tr
                    key={vendor.id}
                    onClick={() => {
                      setSelectedVendor(vendor);
                      setIsDetailOpen(true);
                    }}
                    className="hover:bg-slate-800/40 transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center overflow-hidden shrink-0">
                          {vendor.businessDetails?.logo ? (
                            <img
                              src={vendor.businessDetails.logo}
                              alt="logo"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-contain p-1"
                            />
                          ) : (
                            <Store className="w-4 h-4 text-slate-500" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-slate-100 truncate max-w-[210px]">
                            {vendor.businessDetails?.name || vendor.displayName || 'Unnamed Vendor'}
                          </p>
                          <p className="text-[11px] text-slate-500 font-mono truncate max-w-[210px]">
                            {vendor.id.slice(0, 12)}
                            {vendor.agentReferralId ? ` · REF: ${vendor.agentReferralId}` : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="space-y-0.5 text-xs">
                        <div className="flex items-center gap-1.5 text-slate-300 truncate max-w-[200px]">
                          <Mail className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          <span className="truncate">{vendor.email || '—'}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-400 font-mono tabular-nums">
                          <Smartphone className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          <span>{vendor.businessDetails?.phone || '—'}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex items-center gap-1.5 text-xs text-slate-300 whitespace-nowrap">
                        <Globe className="w-3.5 h-3.5 text-slate-500" />
                        {vendor.businessDetails?.city || 'Not set'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      {approval === 'Approved' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 whitespace-nowrap">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Approved
                        </span>
                      ) : approval === 'Pending' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400 whitespace-nowrap">
                          <Clock className="w-3.5 h-3.5" /> Pending
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400 whitespace-nowrap">
                          <XCircle className="w-3.5 h-3.5" /> {approval}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-xs font-medium text-slate-200 whitespace-nowrap">
                        {planName}
                      </p>
                      <p
                        className={cn(
                          'text-[11px] whitespace-nowrap',
                          subStatus === 'ACTIVE'
                            ? 'text-emerald-400'
                            : subStatus === 'TRIAL'
                            ? 'text-blue-400'
                            : 'text-slate-500'
                        )}
                      >
                        {subStatus}
                      </p>
                    </td>
                    <td
                      className="px-4 py-3.5 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {approval !== 'Approved' && (
                          <Button
                            type="button"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => handleStatusUpdate(vendor, 'active')}
                            className="h-8 px-2.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium"
                          >
                            Approve
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelectedVendor(vendor);
                            setIsDetailOpen(true);
                          }}
                          className="h-8 px-2.5 rounded-md border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-medium"
                        >
                          <Eye className="w-3.5 h-3.5 mr-1" /> Profile
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
                            >
                              <MoreVertical className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="end"
                            className="w-52 bg-[#0F172A] border border-slate-800 text-slate-100 rounded-xl p-1.5 shadow-xl z-[100]"
                          >
                            <DropdownMenuItem
                              onClick={() => {
                                setAssignPlanVendor(vendor);
                                setSelectedPlanId(plans[0]?.id || '');
                              }}
                              className="px-3 py-2 text-xs text-slate-200 focus:bg-slate-800 rounded-lg cursor-pointer"
                            >
                              <Crown className="w-3.5 h-3.5 mr-2 text-amber-400" /> Assign Plan
                            </DropdownMenuItem>
                            <DropdownMenuSeparator className="bg-slate-800" />
                            {approval !== 'Approved' && (
                              <DropdownMenuItem
                                onClick={() => handleStatusUpdate(vendor, 'active')}
                                className="px-3 py-2 text-xs text-emerald-400 focus:bg-slate-800 rounded-lg cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 mr-2" /> Approve &amp; Activate
                              </DropdownMenuItem>
                            )}
                            {approval !== 'Suspended' && (
                              <DropdownMenuItem
                                onClick={() => handleStatusUpdate(vendor, 'suspended')}
                                className="px-3 py-2 text-xs text-amber-400 focus:bg-slate-800 rounded-lg cursor-pointer"
                              >
                                <Ban className="w-3.5 h-3.5 mr-2" /> Suspend Vendor
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem
                              onClick={() => setConfirmDeleteVendor(vendor)}
                              className="px-3 py-2 text-xs text-rose-400 focus:bg-rose-950/60 rounded-lg cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5 mr-2" /> Delete Vendor
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-sm text-slate-400">
                    No vendors found matching your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Assign Subscription Plan Dialog */}
      <Dialog
        open={Boolean(assignPlanVendor)}
        onOpenChange={(open) => !open && setAssignPlanVendor(null)}
      >
        <DialogContent className="bg-[#0F172A] border border-slate-800 text-slate-100 rounded-2xl max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-slate-50">
              Assign Subscription Plan
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-400">
              Activate a live plan for{' '}
              {assignPlanVendor?.businessDetails?.name || assignPlanVendor?.email}.
            </DialogDescription>
          </DialogHeader>

          {plans.length === 0 ? (
            <div className="py-4 space-y-3 text-sm text-slate-300">
              <p>No subscription plans have been created yet.</p>
              {onNavigate && (
                <Button
                  type="button"
                  onClick={() => {
                    setAssignPlanVendor(null);
                    onNavigate('plans');
                  }}
                  className="w-full h-9 bg-blue-600 hover:bg-blue-500 text-white text-xs"
                >
                  Open Subscription Master to Create Plans
                </Button>
              )}
            </div>
          ) : (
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
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAssignPlanVendor(null)}
              className="border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 text-xs"
            >
              Cancel
            </Button>
            {plans.length > 0 && (
              <Button
                type="button"
                disabled={!selectedPlanId || Boolean(busyVendorId)}
                onClick={handleAssignPlan}
                className="bg-blue-600 hover:bg-blue-500 text-white text-xs"
              >
                Activate Plan
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(confirmDeleteVendor)}
        onOpenChange={(open) => !open && setConfirmDeleteVendor(null)}
      >
        <DialogContent className="bg-[#0F172A] border border-slate-800 text-slate-100 rounded-2xl max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-rose-400">
              Delete Vendor Account
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-400">
              Permanently remove{' '}
              <span className="text-slate-100 font-medium">
                {confirmDeleteVendor?.businessDetails?.name || confirmDeleteVendor?.email}
              </span>{' '}
              from Firestore? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmDeleteVendor(null)}
              className="border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 text-xs"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={Boolean(busyVendorId)}
              onClick={handleConfirmDelete}
              className="bg-rose-600 hover:bg-rose-500 text-white text-xs"
            >
              Delete Permanently
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <VendorManagementDialog
        isOpen={isDetailOpen}
        onOpenChange={setIsDetailOpen}
        vendor={selectedVendor}
      />
    </div>
  );
}

function MetricTile({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: string;
}) {
  return (
    <div className="rounded-xl bg-[#111827] border border-slate-800 p-4">
      <p className="text-xs text-slate-400">{label}</p>
      <p className={cn('text-2xl font-semibold font-mono tabular-nums mt-1.5', tone)}>{value}</p>
    </div>
  );
}
