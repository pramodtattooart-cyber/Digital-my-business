'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { useFirebase } from '@/firebase';
import {
  computeAgentReferralStats,
  isVendorSubscribed,
  type ReferredVendorRecord,
} from '@/lib/referral-types';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Globe,
  IndianRupee,
  Loader2,
  Mail,
  MapPin,
  Search,
  ShieldCheck,
  Smartphone,
  Store,
  UserCheck,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

type FilterMode =
  | 'all'
  | 'joined'
  | 'pending'
  | 'verified'
  | 'with_subscription'
  | 'without_subscription';

interface AgentReferredVendorsSectionProps {
  agentUid: string;
  referralCode: string;
  agentName?: string;
}

export function AgentReferredVendorsSection({
  agentUid,
  referralCode,
}: AgentReferredVendorsSectionProps) {
  const { firestore } = useFirebase();
  const { toast } = useToast();

  const [vendors, setVendors] = useState<ReferredVendorRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedVendor, setSelectedVendor] = useState<ReferredVendorRecord | null>(null);

  useEffect(() => {
    if (!firestore || !agentUid) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    // Strict agent-scoped query: agents only receive vendors assigned to their own UID
    const q = query(collection(firestore, 'referred_vendors'), where('agentId', '==', agentUid));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const rows: ReferredVendorRecord[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ReferredVendorRecord, 'id'>),
        }));
        rows.sort((a, b) => {
          const da = new Date(a.registrationDate || a.createdAt || 0).getTime();
          const db = new Date(b.registrationDate || b.createdAt || 0).getTime();
          return db - da;
        });
        setVendors(rows);
        setIsLoading(false);
      },
      (err) => {
        console.error('Referred vendors snapshot error:', err);
        setIsLoading(false);
      }
    );

    return () => unsubscribe();
  }, [firestore, agentUid]);

  const stats = useMemo(() => computeAgentReferralStats(vendors), [vendors]);

  const filteredVendors = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return vendors.filter((v) => {
      if (filterMode === 'joined' && (v.vendorJoinedStatus || 'Joined').toLowerCase() !== 'joined') {
        return false;
      }
      if (filterMode === 'pending' && (v.verificationStatus || 'Pending').toLowerCase() !== 'pending') {
        return false;
      }
      if (filterMode === 'verified' && (v.verificationStatus || '').toLowerCase() !== 'verified') {
        return false;
      }
      if (filterMode === 'with_subscription' && !isVendorSubscribed(v)) {
        return false;
      }
      if (filterMode === 'without_subscription' && isVendorSubscribed(v)) {
        return false;
      }

      if (!q) return true;
      return (
        (v.vendorName || '').toLowerCase().includes(q) ||
        (v.shopName || '').toLowerCase().includes(q) ||
        (v.mobile || '').toLowerCase().includes(q) ||
        (v.referralId || '').toLowerCase().includes(q) ||
        (v.sourceWebsite || '').toLowerCase().includes(q) ||
        (v.city || '').toLowerCase().includes(q)
      );
    });
  }, [vendors, filterMode, searchTerm]);

  const dukaangoReferralLink = `https://dukaango.com/?ref=${encodeURIComponent(referralCode || '')}`;

  const copyDukaangoLink = () => {
    navigator.clipboard
      .writeText(dukaangoReferralLink)
      .then(() => {
        toast({
          title: 'Dukaango Referral Link Copied ✓',
          description: dukaangoReferralLink,
        });
      })
      .catch((err) => console.error('Clipboard copy error:', err));
  };

  const formatDate = (val?: string) => {
    if (!val) return '—';
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return val;
    return d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const filterButtons: { id: FilterMode; label: string; count: number }[] = [
    { id: 'all', label: 'All Vendors', count: stats.totalReferred },
    { id: 'joined', label: 'Joined', count: stats.totalJoined },
    { id: 'pending', label: 'Pending', count: stats.totalPendingVerification },
    { id: 'verified', label: 'Verified', count: stats.totalVerified },
    { id: 'with_subscription', label: 'With Subscription', count: stats.totalWithSubscription },
    { id: 'without_subscription', label: 'Without Subscription', count: stats.totalWithoutSubscription },
  ];

  return (
    <div className="space-y-6">
      {/* Section Header & External Referral Link */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-blue-600/20 border border-blue-500/30">
            <Store className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <h2 className="text-xl font-black italic uppercase tracking-tighter text-white">
              External Referred Vendors Bridge
            </h2>
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
              Live Synced Vendor Metrics for Referral ID: <span className="text-[#FF8C00]">{referralCode}</span>
            </p>
          </div>
        </div>
        {referralCode && (
          <Button
            type="button"
            onClick={copyDukaangoLink}
            className="bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-[10px] tracking-widest rounded-xl h-10 px-4 border-b-4 border-blue-950 active:border-b-0 flex items-center gap-2"
          >
            <Copy className="w-3.5 h-3.5" /> Copy Dukaango Link
          </Button>
        )}
      </div>

      {/* 8 Live Referral Statistics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatTile label="Total Vendors Referred" value={stats.totalReferred} icon={Users} accent="text-blue-400" />
        <StatTile label="Total Vendors Joined" value={stats.totalJoined} icon={UserCheck} accent="text-cyan-400" />
        <StatTile label="Total Vendors Verified" value={stats.totalVerified} icon={CheckCircle2} accent="text-emerald-400" />
        <StatTile label="Pending Verification" value={stats.totalPendingVerification} icon={Clock} accent="text-amber-400" />
        <StatTile label="With Subscription" value={stats.totalWithSubscription} icon={CreditCard} accent="text-purple-400" />
        <StatTile label="Without Subscription" value={stats.totalWithoutSubscription} icon={XCircle} accent="text-slate-400" />
        <StatTile
          label="Subscription Revenue"
          value={`₹${stats.totalSubscriptionRevenue.toLocaleString('en-IN')}`}
          icon={IndianRupee}
          accent="text-green-400"
        />
        <StatTile
          label="Total Commission"
          value={`₹${stats.totalCommission.toLocaleString('en-IN')}`}
          icon={Wallet}
          accent="text-[#FF8C00]"
        />
      </div>

      {/* Referred Vendors Table & Filters */}
      <Card className="bg-[#161b22] border-[#30363d] rounded-3xl shadow-2xl overflow-hidden">
        <CardHeader className="border-b border-[#30363d] bg-white/[0.02] p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <CardTitle className="text-lg font-black text-white italic uppercase tracking-tighter">
                Referred Vendors ({filteredVendors.length})
              </CardTitle>
              <CardDescription className="text-gray-400 text-[10px] font-bold uppercase tracking-widest">
                Click any vendor row to inspect complete profile, subscription &amp; verification history
              </CardDescription>
            </div>
            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <Input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search vendor, shop, mobile..."
                className="bg-[#0d1117] border-[#30363d] pl-10 h-10 text-xs text-white rounded-xl"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {filterButtons.map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setFilterMode(btn.id)}
                className={cn(
                  'px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border',
                  filterMode === btn.id
                    ? 'bg-[#FF8C00] text-black border-[#FF8C00]'
                    : 'bg-[#0d1117] text-gray-400 border-[#30363d] hover:text-white'
                )}
              >
                {btn.label} ({btn.count})
              </button>
            ))}
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {isLoading ? (
            <div className="py-16 text-center space-y-3">
              <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#FF8C00]" />
              <p className="text-[10px] font-black uppercase text-gray-500 tracking-widest">
                Loading Referred Vendors...
              </p>
            </div>
          ) : filteredVendors.length === 0 ? (
            <div className="py-16 px-6 text-center space-y-3">
              <Store className="w-10 h-10 mx-auto text-gray-600" />
              <p className="text-xs font-black uppercase text-gray-400">
                No referred vendors match this filter yet
              </p>
              <p className="text-[11px] text-gray-500 max-w-md mx-auto">
                Share your referral ID <span className="text-[#FF8C00] font-bold">{referralCode}</span> or Dukaango referral link. Newly synced vendors appear here automatically in real time.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="min-w-[1050px]">
                <TableHeader className="bg-[#0d1117]/80 border-b border-[#30363d]">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="text-[10px] font-black uppercase text-gray-400">Vendor Name</TableHead>
                    <TableHead className="text-[10px] font-black uppercase text-gray-400">Shop Name</TableHead>
                    <TableHead className="text-[10px] font-black uppercase text-gray-400">Mobile</TableHead>
                    <TableHead className="text-[10px] font-black uppercase text-gray-400">Referral ID</TableHead>
                    <TableHead className="text-[10px] font-black uppercase text-gray-400">Verification</TableHead>
                    <TableHead className="text-[10px] font-black uppercase text-gray-400">Subscription</TableHead>
                    <TableHead className="text-[10px] font-black uppercase text-gray-400">Plan</TableHead>
                    <TableHead className="text-[10px] font-black uppercase text-gray-400">Amount</TableHead>
                    <TableHead className="text-[10px] font-black uppercase text-gray-400">Commission</TableHead>
                    <TableHead className="text-[10px] font-black uppercase text-gray-400">Source Website</TableHead>
                    <TableHead className="text-[10px] font-black uppercase text-gray-400">Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredVendors.map((v) => {
                    const subscribed = isVendorSubscribed(v);
                    const ver = v.verificationStatus || 'Pending';
                    return (
                      <TableRow
                        key={v.id}
                        onClick={() => setSelectedVendor(v)}
                        className="cursor-pointer border-b border-[#30363d]/60 hover:bg-white/[0.04] transition-colors"
                      >
                        <TableCell className="font-bold text-xs text-white">{v.vendorName || '—'}</TableCell>
                        <TableCell className="font-bold text-xs text-orange-300">{v.shopName || '—'}</TableCell>
                        <TableCell className="text-xs text-gray-300 font-mono">{v.mobile || '—'}</TableCell>
                        <TableCell>
                          <Badge className="bg-blue-600/20 text-blue-300 border border-blue-500/30 text-[10px] font-mono">
                            {v.referralId}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge
                            className={cn(
                              'text-[10px] font-black uppercase border-none',
                              ver === 'Verified'
                                ? 'bg-emerald-600/20 text-emerald-400'
                                : ver === 'Rejected'
                                ? 'bg-red-600/20 text-red-400'
                                : 'bg-amber-600/20 text-amber-400'
                            )}
                          >
                            {ver}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge
                            className={cn(
                              'text-[10px] font-black uppercase border-none',
                              subscribed
                                ? 'bg-purple-600/20 text-purple-300'
                                : v.subscriptionStatus === 'expired' || v.subscriptionStatus === 'cancelled'
                                ? 'bg-red-600/20 text-red-300'
                                : 'bg-gray-800 text-gray-400'
                            )}
                          >
                            {subscribed ? 'Subscribed' : v.subscriptionStatus || 'Without Sub'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-gray-300">{v.subscriptionPlan || 'Free'}</TableCell>
                        <TableCell className="text-xs font-black text-emerald-400">
                          ₹{Number(v.subscriptionAmount || 0).toLocaleString('en-IN')}
                        </TableCell>
                        <TableCell className="text-xs font-black text-[#FF8C00]">
                          ₹{Number(v.commission || 0).toLocaleString('en-IN')}
                        </TableCell>
                        <TableCell>
                          <span className="inline-flex items-center gap-1.5 text-[11px] text-cyan-300 font-medium">
                            <Globe className="w-3 h-3" />
                            {v.sourceWebsite || '—'}
                          </span>
                        </TableCell>
                        <TableCell className="text-[11px] text-gray-400 whitespace-nowrap">
                          {formatDate(v.registrationDate || v.createdAt)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Complete Vendor Profile Modal */}
      <Dialog open={Boolean(selectedVendor)} onOpenChange={(open) => !open && setSelectedVendor(null)}>
        <DialogContent className="bg-[#161b22] border-[#30363d] text-white max-w-2xl max-h-[88vh] p-0 overflow-hidden rounded-3xl">
          {selectedVendor && (
            <>
              <DialogHeader className="p-6 border-b border-[#30363d] bg-[#0d1117]">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <DialogTitle className="text-xl font-black italic uppercase text-[#FF8C00]">
                      {selectedVendor.shopName || selectedVendor.vendorName || 'Vendor Profile'}
                    </DialogTitle>
                    <DialogDescription className="text-xs text-gray-400 mt-1">
                      Owner: <span className="text-white font-bold">{selectedVendor.vendorName || '—'}</span> • Referral:{' '}
                      <span className="text-blue-400 font-mono">{selectedVendor.referralId}</span> • Source:{' '}
                      <span className="text-cyan-400">{selectedVendor.sourceWebsite}</span>
                    </DialogDescription>
                  </div>
                  <Badge
                    className={cn(
                      'text-[10px] font-black uppercase border-none',
                      selectedVendor.verificationStatus === 'Verified'
                        ? 'bg-emerald-600 text-white'
                        : selectedVendor.verificationStatus === 'Rejected'
                        ? 'bg-red-600 text-white'
                        : 'bg-amber-600 text-black'
                    )}
                  >
                    {selectedVendor.verificationStatus || 'Pending'}
                  </Badge>
                </div>
              </DialogHeader>

              <ScrollArea className="max-h-[70vh] p-6">
                <div className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <ProfileField icon={Smartphone} label="Mobile" value={selectedVendor.mobile} />
                    <ProfileField icon={Mail} label="Email" value={selectedVendor.email} />
                    <ProfileField icon={Building2} label="Category" value={selectedVendor.category} />
                    <ProfileField icon={Globe} label="Website" value={selectedVendor.website} />
                    <ProfileField
                      icon={MapPin}
                      label="Address"
                      value={[
                        selectedVendor.address,
                        selectedVendor.city,
                        selectedVendor.state,
                        selectedVendor.pincode,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    />
                    <ProfileField icon={ShieldCheck} label="GST / PAN" value={[selectedVendor.gst && `GST: ${selectedVendor.gst}`, selectedVendor.pan && `PAN: ${selectedVendor.pan}`].filter(Boolean).join(' • ')} />
                    <ProfileField icon={Calendar} label="Registration Date" value={formatDate(selectedVendor.registrationDate)} />
                    <ProfileField icon={Clock} label="Last Sync Date" value={formatDate(selectedVendor.lastSyncDate)} />
                  </div>

                  {/* Financial & Subscription Summary */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#0d1117] p-4 rounded-2xl border border-[#30363d]">
                    <div>
                      <p className="text-[9px] font-black uppercase text-gray-500">Subscription</p>
                      <p className="text-xs font-black text-purple-300 uppercase mt-0.5">
                        {selectedVendor.subscriptionStatus || 'without_subscription'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[9px] font-black uppercase text-gray-500">Plan</p>
                      <p className="text-xs font-black text-white mt-0.5">
                        {selectedVendor.subscriptionPlan || 'Free'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[9px] font-black uppercase text-gray-500">Amount</p>
                      <p className="text-xs font-black text-emerald-400 mt-0.5">
                        ₹{Number(selectedVendor.subscriptionAmount || 0).toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div>
                      <p className="text-[9px] font-black uppercase text-gray-500">Commission</p>
                      <p className="text-xs font-black text-[#FF8C00] mt-0.5">
                        ₹{Number(selectedVendor.commission || 0).toLocaleString('en-IN')}
                      </p>
                    </div>
                  </div>

                  {/* Subscription History */}
                  {Array.isArray(selectedVendor.subscriptionHistory) && selectedVendor.subscriptionHistory.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                        Subscription Transaction History
                      </h4>
                      <div className="space-y-2">
                        {selectedVendor.subscriptionHistory
                          .slice()
                          .reverse()
                          .map((h, i) => (
                            <div
                              key={i}
                              className="p-3 rounded-xl bg-[#0d1117] border border-[#30363d] flex items-center justify-between text-xs"
                            >
                              <div>
                                <span className="font-bold text-white">{h.plan || 'Free'}</span>
                                <span className="text-gray-500 mx-2">•</span>
                                <span className="uppercase text-[10px] font-black text-purple-400">{h.status}</span>
                              </div>
                              <div className="text-right">
                                <span className="font-black text-emerald-400 mr-3">
                                  ₹{Number(h.amount || 0).toLocaleString('en-IN')}
                                </span>
                                <span className="text-[10px] text-gray-500">{formatDate(h.recordedAt)}</span>
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}

                  {/* Verification History */}
                  {Array.isArray(selectedVendor.verificationHistory) && selectedVendor.verificationHistory.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                        Verification History
                      </h4>
                      <div className="space-y-2">
                        {selectedVendor.verificationHistory
                          .slice()
                          .reverse()
                          .map((vh, i) => (
                            <div
                              key={i}
                              className="p-3 rounded-xl bg-[#0d1117] border border-[#30363d] flex items-center justify-between text-xs"
                            >
                              <span className="font-black uppercase text-emerald-400">{vh.status}</span>
                              <span className="text-[10px] text-gray-500">{formatDate(vh.recordedAt)}</span>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}

                  <div className="text-[10px] font-mono text-gray-500 pt-2 border-t border-[#30363d]">
                    External Vendor ID: {selectedVendor.externalVendorId}
                  </div>
                </div>
              </ScrollArea>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StatTile({
  label,
  value,
  icon: Icon,
  accent,
}: {
  label: string;
  value: string | number;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}) {
  return (
    <Card className="bg-[#161b22] border-[#30363d] rounded-2xl p-4 shadow-lg">
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-[9px] font-black uppercase tracking-wider text-gray-400 leading-tight">
          {label}
        </span>
        <Icon className={cn('w-4 h-4 shrink-0', accent)} />
      </div>
      <p className={cn('text-2xl font-black italic tracking-tight', accent)}>{value}</p>
    </Card>
  );
}

function ProfileField({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value?: string;
}) {
  return (
    <div className="p-3 rounded-xl bg-[#0d1117] border border-[#30363d] space-y-1">
      <div className="flex items-center gap-1.5 text-[9px] font-black uppercase text-gray-500">
        <Icon className="w-3 h-3" />
        <span>{label}</span>
      </div>
      <p className="text-xs font-semibold text-gray-200 break-words">{value || '—'}</p>
    </div>
  );
}
