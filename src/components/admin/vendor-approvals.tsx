'use client';

import React, { useState, useMemo } from 'react';
import {
  UserCheck,
  Clock,
  CheckCircle2,
  XCircle,
  Search,
  Eye,
  ShieldCheck,
  Smartphone,
  Mail,
  MapPin,
  Calendar,
  ChevronRight,
  X,
  Store,
  Loader2,
  Gem,
  ArrowRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useFirebase } from '@/firebase';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { syncVendorProfileClient } from '@/lib/referral-client';
import {
  resolveVendorApprovalStatus,
  type VendorApprovalState,
} from '@/lib/admin-live-utils';

export interface UnifiedApprovalItem {
  id: string;
  vendorUid: string | null;
  requestId: string | null;
  source: 'request' | 'vendor';
  businessName: string;
  ownerName: string;
  email: string;
  phone: string;
  location: string;
  category: string;
  requestType: string;
  requestedPlan: string;
  status: VendorApprovalState;
  agentReferralId: string;
  logoUrl: string;
  notes: string;
  createdAtLabel: string;
}

export function VendorApprovals({
  vendors = [],
  vendorRequests = [],
  isLoading = false,
  onNavigate,
}: {
  vendors?: any[];
  vendorRequests?: any[];
  isLoading?: boolean;
  onNavigate?: (view: string) => void;
}) {
  const { firestore, auth } = useFirebase();
  const { toast } = useToast();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Pending' | 'Approved' | 'Rejected'>('all');
  const [isActionLoading, setIsActionLoading] = useState(false);

  // Merge vendor_requests + users so every registered vendor's approval state is visible & synced
  const unifiedItems = useMemo<UnifiedApprovalItem[]>(() => {
    const byUid = new Map<string, UnifiedApprovalItem>();

    // 1. Index all live users first
    (vendors || []).forEach((v: any) => {
      const uid = v.uid || v.id;
      const status = resolveVendorApprovalStatus(v);
      const createdAtDate = v.createdAt?.toDate
        ? v.createdAt.toDate()
        : typeof v.createdAt === 'string'
        ? new Date(v.createdAt)
        : null;

      byUid.set(uid, {
        id: uid,
        vendorUid: uid,
        requestId: null,
        source: 'vendor',
        businessName: v.businessDetails?.name || v.displayName || 'Unnamed Vendor',
        ownerName: v.businessDetails?.ownerName || v.displayName || 'Owner not set',
        email: v.email || 'No email',
        phone: v.businessDetails?.phone || v.phoneNumber || 'Not provided',
        location:
          [v.businessDetails?.city, v.businessDetails?.state].filter(Boolean).join(', ') ||
          v.businessDetails?.address ||
          'Not specified',
        category: v.businessDetails?.businessType || v.businessDetails?.category || 'General',
        requestType: 'Vendor Account',
        requestedPlan: v.subscription?.planName || 'Free / Standard',
        status,
        agentReferralId: v.agentReferralId || v.referralId || '',
        logoUrl: v.businessDetails?.logo || '',
        notes: v.approvalNotes || '',
        createdAtLabel:
          createdAtDate && !Number.isNaN(createdAtDate.getTime())
            ? createdAtDate.toLocaleDateString('en-IN')
            : 'Registered',
      });
    });

    // 2. Merge explicit vendor_requests on top (or add standalone request)
    (vendorRequests || []).forEach((r: any) => {
      const linkedUid = r.userId || r.vendorId || null;
      const existing = linkedUid ? byUid.get(linkedUid) : undefined;
      const reqStatusRaw = String(r.status || 'Pending').toLowerCase();
      const resolvedStatus: VendorApprovalState =
        reqStatusRaw === 'approved' || reqStatusRaw === 'verified'
          ? 'Approved'
          : reqStatusRaw === 'rejected'
          ? 'Rejected'
          : existing?.status === 'Approved'
          ? 'Approved'
          : 'Pending';

      const createdAtDate = r.createdAt?.toDate
        ? r.createdAt.toDate()
        : typeof r.createdAt === 'string'
        ? new Date(r.createdAt)
        : null;

      const key = linkedUid || `req_${r.id}`;
      byUid.set(key, {
        id: key,
        vendorUid: linkedUid,
        requestId: r.id,
        source: 'request',
        businessName: r.businessName || existing?.businessName || 'New Vendor Request',
        ownerName: r.ownerName || existing?.ownerName || 'Owner not set',
        email: r.email || existing?.email || 'No email',
        phone: r.phone || existing?.phone || 'Not provided',
        location: r.location || existing?.location || 'Not specified',
        category: r.category || existing?.category || 'General',
        requestType: r.type || 'New Vendor',
        requestedPlan: r.requestedPlan || existing?.requestedPlan || 'Standard',
        status: resolvedStatus,
        agentReferralId: r.agentReferralId || r.referralId || existing?.agentReferralId || '',
        logoUrl: r.logoUrl || existing?.logoUrl || '',
        notes: r.notes || existing?.notes || '',
        createdAtLabel:
          createdAtDate && !Number.isNaN(createdAtDate.getTime())
            ? createdAtDate.toLocaleDateString('en-IN')
            : existing?.createdAtLabel || 'Recent',
      });
    });

    const priority: Record<VendorApprovalState, number> = {
      Pending: 0,
      Rejected: 1,
      Suspended: 2,
      Approved: 3,
    };

    return Array.from(byUid.values()).sort(
      (a, b) => priority[a.status] - priority[b.status]
    );
  }, [vendors, vendorRequests]);

  const counts = useMemo(() => {
    const total = unifiedItems.length;
    const pending = unifiedItems.filter((i) => i.status === 'Pending').length;
    const approved = unifiedItems.filter((i) => i.status === 'Approved').length;
    const rejected = unifiedItems.filter((i) => i.status === 'Rejected').length;
    return { total, pending, approved, rejected };
  }, [unifiedItems]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return unifiedItems.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.businessName.toLowerCase().includes(q) ||
        item.ownerName.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        item.phone.toLowerCase().includes(q) ||
        item.agentReferralId.toLowerCase().includes(q)
      );
    });
  }, [unifiedItems, searchQuery, statusFilter]);

  const selectedItem = useMemo(
    () => unifiedItems.find((i) => i.id === selectedId) || null,
    [unifiedItems, selectedId]
  );

  const handleDecision = async (item: UnifiedApprovalItem, decision: 'Approved' | 'Rejected') => {
    if (!firestore) return;
    setIsActionLoading(true);
    try {
      const isApproved = decision === 'Approved';

      // 1. Update vendor_requests doc if one exists
      if (item.requestId) {
        await updateDoc(doc(firestore, 'vendor_requests', item.requestId), {
          status: decision,
          processedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      // 2. Atomically sync approval status to users/{uid} so All Vendors, Sidebar & Reports update live
      let linkedUserData: any = null;
      if (item.vendorUid) {
        const userRef = doc(firestore, 'users', item.vendorUid);
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          linkedUserData = snap.data();
          await updateDoc(userRef, {
            verificationStatus: decision,
            isVerified: isApproved,
            'businessDetails.accountStatus': isApproved ? 'active' : 'rejected',
            approvedAt: isApproved ? serverTimestamp() : null,
            updatedAt: serverTimestamp(),
          });
        }
      }

      // 3. Write audit log entry
      await addDoc(collection(firestore, 'api_audit_logs'), {
        action: isApproved ? 'VENDOR_APPROVED' : 'VENDOR_REJECTED',
        targetId: item.vendorUid || item.requestId || item.id,
        targetName: item.businessName,
        actorEmail: auth?.currentUser?.email || 'admin',
        status: decision,
        createdAt: serverTimestamp(),
      }).catch(() => {});

      // 4. Optional referral webhook sync
      const referralId =
        item.agentReferralId ||
        linkedUserData?.agentReferralId ||
        linkedUserData?.referralId ||
        '';
      if (referralId && auth?.currentUser && item.vendorUid) {
        await syncVendorProfileClient(auth.currentUser, {
          externalVendorId: item.vendorUid,
          referralId,
          eventType: isApproved ? 'vendor_verified' : 'vendor_status_changed',
          vendorName: linkedUserData?.businessDetails?.ownerName || item.ownerName,
          shopName: linkedUserData?.businessDetails?.name || item.businessName,
          mobile: linkedUserData?.businessDetails?.phone || item.phone,
          email: linkedUserData?.email || item.email,
          category: linkedUserData?.businessDetails?.businessType || item.category,
          address: linkedUserData?.businessDetails?.address || item.location,
          city: linkedUserData?.businessDetails?.city || '',
          state: linkedUserData?.businessDetails?.state || '',
          pincode: linkedUserData?.businessDetails?.pincode || '',
          verificationStatus: isApproved ? 'Verified' : 'Rejected',
          status: isApproved ? 'Verified' : 'Rejected',
        }).catch(() => {});
      }

      toast({
        title: isApproved ? 'Vendor Approved' : 'Vendor Rejected',
        description: `${item.businessName} is now ${decision} across All Vendors and Reports.`,
      });
    } catch (err) {
      console.error('Vendor approval decision error:', err);
      toast({
        variant: 'destructive',
        title: 'Approval Update Failed',
        description: 'Could not save decision. Ensure verified Google Admin session is active.',
      });
    } finally {
      setIsActionLoading(false);
    }
  };

  return (
    <div className="space-y-6 text-left pb-16">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-50">
            Vendor Approvals
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Approve or reject vendor accounts in real time. Decisions sync instantly to All Vendors and Master Reports.
          </p>
        </div>
        {onNavigate && (
          <Button
            type="button"
            variant="outline"
            onClick={() => onNavigate('vendors')}
            className="h-9 px-4 rounded-lg border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 text-xs font-medium whitespace-nowrap shrink-0"
          >
            View All Vendors <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
          </Button>
        )}
      </div>

      {/* Live Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard
          label="Total Vendors Tracked"
          value={isLoading ? '—' : counts.total}
          tone="text-slate-100"
        />
        <SummaryCard
          label="Pending Approval"
          value={isLoading ? '—' : counts.pending}
          tone={counts.pending > 0 ? 'text-amber-400' : 'text-emerald-400'}
        />
        <SummaryCard
          label="Approved Vendors"
          value={isLoading ? '—' : counts.approved}
          tone="text-emerald-400"
        />
        <SummaryCard
          label="Rejected"
          value={isLoading ? '—' : counts.rejected}
          tone="text-rose-400"
        />
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Live Approval Queue Table */}
        <div className="xl:col-span-8 rounded-xl bg-[#111827] border border-slate-800 overflow-hidden">
          <div className="p-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search vendor name, email, phone..."
                className="h-9 pl-9 bg-[#0B1120] border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 rounded-lg"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#0B1120] rounded-lg border border-slate-800">
              {(
                [
                  { id: 'all', label: `All (${counts.total})` },
                  { id: 'Pending', label: `Pending (${counts.pending})` },
                  { id: 'Approved', label: `Approved (${counts.approved})` },
                  { id: 'Rejected', label: `Rejected (${counts.rejected})` },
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
                  <th className="px-4 py-3">Plan / Type</th>
                  <th className="px-4 py-3">Approval Status</th>
                  <th className="px-4 py-3 text-right">Quick Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-sm">
                {isLoading ? (
                  <tr>
                    <td colSpan={4} className="py-16 text-center text-slate-400">
                      <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-500" />
                      Loading approval queue...
                    </td>
                  </tr>
                ) : filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-16 text-center text-slate-400">
                      No vendors match the current filter.
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => {
                    const isSelected = selectedItem?.id === item.id;
                    return (
                      <tr
                        key={item.id}
                        onClick={() => setSelectedId(item.id)}
                        className={cn(
                          'cursor-pointer transition-colors',
                          isSelected ? 'bg-blue-600/10' : 'hover:bg-slate-800/40'
                        )}
                      >
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center overflow-hidden shrink-0">
                              {item.logoUrl ? (
                                <img
                                  src={item.logoUrl}
                                  alt={item.businessName}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-contain p-1"
                                />
                              ) : (
                                <Store className="w-4 h-4 text-slate-500" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="font-medium text-slate-100 truncate max-w-[220px]">
                                {item.businessName}
                              </p>
                              <p className="text-xs text-slate-400 truncate max-w-[220px]">
                                {item.email}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="text-xs font-medium text-slate-200 whitespace-nowrap">
                            {item.requestedPlan}
                          </p>
                          <p className="text-[11px] text-slate-500 whitespace-nowrap">
                            {item.requestType}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusLabel status={item.status} />
                        </td>
                        <td
                          className="px-4 py-3.5 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {item.status !== 'Approved' && (
                              <Button
                                type="button"
                                size="sm"
                                disabled={isActionLoading}
                                onClick={() => handleDecision(item, 'Approved')}
                                className="h-8 px-2.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium"
                              >
                                Approve
                              </Button>
                            )}
                            {item.status !== 'Rejected' && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={isActionLoading}
                                onClick={() => handleDecision(item, 'Rejected')}
                                className="h-8 px-2.5 rounded-md border-slate-700 bg-slate-900 hover:bg-rose-950 hover:border-rose-700 text-rose-400 text-xs font-medium"
                              >
                                Reject
                              </Button>
                            )}
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              onClick={() => setSelectedId(item.id)}
                              className="h-8 w-8 text-slate-400 hover:text-white hover:bg-slate-800"
                              aria-label="Inspect vendor details"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Selected Vendor Inspection Panel */}
        <div className="xl:col-span-4 rounded-xl bg-[#111827] border border-slate-800 overflow-hidden sticky top-6">
          <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-[#0B1120]/60">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-blue-400" />
              <h3 className="text-sm font-semibold text-slate-100">Vendor Dossier</h3>
            </div>
            {selectedItem && (
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="text-slate-400 hover:text-slate-100"
                aria-label="Close dossier"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {selectedItem ? (
            <div className="p-5 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h4 className="text-lg font-semibold text-slate-50 truncate">
                    {selectedItem.businessName}
                  </h4>
                  <p className="text-xs text-slate-400 mt-0.5">{selectedItem.ownerName}</p>
                </div>
                <StatusLabel status={selectedItem.status} />
              </div>

              <div className="divide-y divide-slate-800/80 border-t border-b border-slate-800/80 text-xs">
                <DetailRow icon={Mail} label="Email" value={selectedItem.email} />
                <DetailRow icon={Smartphone} label="Phone" value={selectedItem.phone} />
                <DetailRow icon={MapPin} label="Location" value={selectedItem.location} />
                <DetailRow icon={Gem} label="Plan" value={selectedItem.requestedPlan} />
                <DetailRow icon={Calendar} label="Joined" value={selectedItem.createdAtLabel} />
                {selectedItem.agentReferralId && (
                  <DetailRow
                    icon={ShieldCheck}
                    label="Referral ID"
                    value={selectedItem.agentReferralId}
                  />
                )}
              </div>

              {selectedItem.notes && (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-slate-400">Request Notes</p>
                  <p className="text-xs text-slate-300 bg-[#0B1120] border border-slate-800 rounded-lg p-3 leading-relaxed">
                    {selectedItem.notes}
                  </p>
                </div>
              )}

              <div className="flex items-center gap-2.5 pt-1">
                <Button
                  type="button"
                  disabled={isActionLoading || selectedItem.status === 'Approved'}
                  onClick={() => handleDecision(selectedItem, 'Approved')}
                  className="flex-1 h-10 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium rounded-lg"
                >
                  {isActionLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 mr-1.5" />
                  )}
                  {selectedItem.status === 'Approved' ? 'Already Approved' : 'Approve Vendor'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isActionLoading || selectedItem.status === 'Rejected'}
                  onClick={() => handleDecision(selectedItem, 'Rejected')}
                  className="flex-1 h-10 border-rose-800 bg-rose-950/40 hover:bg-rose-900/50 text-rose-300 text-xs font-medium rounded-lg"
                >
                  <XCircle className="w-4 h-4 mr-1.5" />
                  {selectedItem.status === 'Rejected' ? 'Rejected' : 'Reject'}
                </Button>
              </div>
            </div>
          ) : (
            <div className="p-10 text-center space-y-2.5">
              <Eye className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-sm font-medium text-slate-300">Select a vendor to inspect</p>
              <p className="text-xs text-slate-500">
                Click any row in the approval table to review contact details and approve or reject.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: string | number;
  tone: string;
}) {
  return (
    <div className="rounded-xl bg-[#111827] border border-slate-800 p-4">
      <p className="text-xs text-slate-400">{label}</p>
      <p className={cn('text-2xl font-semibold font-mono tabular-nums mt-1.5', tone)}>{value}</p>
    </div>
  );
}

function StatusLabel({ status }: { status: VendorApprovalState }) {
  if (status === 'Approved') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5" /> Approved
      </span>
    );
  }
  if (status === 'Pending') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5" /> Pending
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400 whitespace-nowrap">
      <XCircle className="w-3.5 h-3.5" /> {status}
    </span>
  );
}

function DetailRow({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <div className="py-2.5 flex items-center justify-between gap-3">
      <span className="flex items-center gap-2 text-slate-400 shrink-0">
        <Icon className="w-3.5 h-3.5 text-slate-500" />
        {label}
      </span>
      <span className="text-slate-100 font-medium truncate text-right">{value}</span>
    </div>
  );
}
