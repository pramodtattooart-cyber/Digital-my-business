'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  Eye,
  Globe,
  IndianRupee,
  LayoutGrid,
  List,
  Loader2,
  Mail,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Store,
  Tag,
  Users,
  Wallet,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

type FilterMode =
  | 'all'
  | 'verified'
  | 'pending'
  | 'with_subscription'
  | 'without_subscription';

interface AgentReferredVendorsSectionProps {
  agentUid: string;
  referralCode: string;
  agentName?: string;
}

function getInitials(name?: string): string {
  const parts = String(name || 'V')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'V';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function formatFullAddress(v: ReferredVendorRecord): string {
  return [v.address, v.city, v.state, v.pincode].filter(Boolean).join(', ');
}

export function AgentReferredVendorsSection({
  agentUid,
  referralCode,
}: AgentReferredVendorsSectionProps) {
  const { firestore, auth } = useFirebase();
  const { toast } = useToast();

  const [firestoreVendors, setFirestoreVendors] = useState<ReferredVendorRecord[]>([]);
  const [apiVendors, setApiVendors] = useState<ReferredVendorRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshingApi, setIsRefreshingApi] = useState(false);
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedVendor, setSelectedVendor] = useState<ReferredVendorRecord | null>(null);

  const fetchScopedApiVendors = useCallback(async () => {
    const cleanCode = String(referralCode || '').trim().toUpperCase();
    if (!auth?.currentUser || !cleanCode) return;
    setIsRefreshingApi(true);
    try {
      const idToken = await auth.currentUser.getIdToken();
      const res = await fetch(
        `/api/referrals/vendors?referralId=${encodeURIComponent(cleanCode)}`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${idToken}` },
          cache: 'no-store',
        }
      );
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (Array.isArray(data.vendors)) {
          setApiVendors(data.vendors as ReferredVendorRecord[]);
        }
      }
    } catch (err) {
      console.error('Agent scoped vendor API sync error:', err);
    } finally {
      setIsRefreshingApi(false);
    }
  }, [auth, referralCode]);

  useEffect(() => {
    void fetchScopedApiVendors();
  }, [fetchScopedApiVendors]);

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
        setFirestoreVendors(rows);
        setIsLoading(false);
      },
      (err) => {
        console.error('Referred vendors snapshot error:', err);
        setIsLoading(false);
      }
    );

    return () => unsubscribe();
  }, [firestore, agentUid]);

  // Merge Firestore real-time stream + Agent-authenticated API feed (strictly isolated to this Agent)
  const vendors = useMemo<ReferredVendorRecord[]>(() => {
    const cleanCode = String(referralCode || '').trim().toUpperCase();
    const byVendorId = new Map<string, ReferredVendorRecord>();

    const ingest = (list: ReferredVendorRecord[]) => {
      for (const rec of list) {
        const matchesOwner =
          rec.agentId === agentUid ||
          (cleanCode && String(rec.referralId || '').trim().toUpperCase() === cleanCode);
        if (!matchesOwner) continue;
        const key = String(rec.externalVendorId || rec.id);
        if (!key) continue;
        const existing = byVendorId.get(key);
        if (
          !existing ||
          String(rec.lastSyncDate || rec.lastUpdatedDate || '') >=
            String(existing.lastSyncDate || existing.lastUpdatedDate || '')
        ) {
          byVendorId.set(key, {
            ...rec,
            photoUrl: rec.photoUrl || rec.logo || '',
          });
        }
      }
    };

    ingest(apiVendors);
    ingest(firestoreVendors);

    return Array.from(byVendorId.values()).sort((a, b) => {
      const da = new Date(a.lastUpdatedDate || a.lastSyncDate || a.registrationDate || a.createdAt || 0).getTime();
      const db = new Date(b.lastUpdatedDate || b.lastSyncDate || b.registrationDate || b.createdAt || 0).getTime();
      return db - da;
    });
  }, [firestoreVendors, apiVendors, agentUid, referralCode]);

  const stats = useMemo(() => computeAgentReferralStats(vendors), [vendors]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const v of vendors) {
      if (v.category?.trim()) set.add(v.category.trim());
    }
    return Array.from(set).sort();
  }, [vendors]);

  const filteredVendors = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return vendors.filter((v) => {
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
      if (categoryFilter !== 'all' && (v.category || '').trim() !== categoryFilter) {
        return false;
      }

      if (!q) return true;
      return (
        (v.vendorName || '').toLowerCase().includes(q) ||
        (v.shopName || '').toLowerCase().includes(q) ||
        (v.mobile || '').toLowerCase().includes(q) ||
        (v.email || '').toLowerCase().includes(q) ||
        (v.category || '').toLowerCase().includes(q) ||
        (v.referralId || '').toLowerCase().includes(q) ||
        (v.address || '').toLowerCase().includes(q) ||
        (v.city || '').toLowerCase().includes(q) ||
        (v.state || '').toLowerCase().includes(q) ||
        (v.pincode || '').toLowerCase().includes(q)
      );
    });
  }, [vendors, filterMode, categoryFilter, searchTerm]);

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
    { id: 'verified', label: 'Verified', count: stats.totalVerified },
    { id: 'pending', label: 'Pending', count: stats.totalPendingVerification },
    { id: 'with_subscription', label: 'Active Subscription', count: stats.totalWithSubscription },
    { id: 'without_subscription', label: 'No Subscription', count: stats.totalWithoutSubscription },
  ];

  return (
    <div className="space-y-6">
      {/* Section Header & Referral Link */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-blue-600/20 border border-blue-500/30">
            <Store className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black italic uppercase tracking-tighter text-white">
              My Referred Vendors
            </h2>
            <p className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">
              Private Agent Dashboard • Referral ID:{' '}
              <span className="text-[#FF8C00] font-mono">{referralCode || 'UNASSIGNED'}</span>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => void fetchScopedApiVendors()}
            disabled={isRefreshingApi}
            className="bg-[#0d1117] border-[#30363d] text-gray-200 hover:text-white font-bold uppercase text-[10px] tracking-widest rounded-xl h-10 px-3.5"
          >
            <RefreshCw className={cn('w-3.5 h-3.5 mr-1.5', isRefreshingApi && 'animate-spin')} />
            Refresh
          </Button>
          {referralCode && (
            <Button
              type="button"
              onClick={copyDukaangoLink}
              className="bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-[10px] tracking-widest rounded-xl h-10 px-4 border-b-4 border-blue-950 active:border-b-0 flex items-center gap-2"
            >
              <Copy className="w-3.5 h-3.5" /> Copy Referral Link
            </Button>
          )}
        </div>
      </div>

      {/* Live Agent KPI Summary Tiles */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatTile label="Total Referred Vendors" value={stats.totalReferred} icon={Users} accent="text-blue-400" />
        <StatTile label="Verified Vendors" value={stats.totalVerified} icon={CheckCircle2} accent="text-emerald-400" />
        <StatTile label="Pending Vendors" value={stats.totalPendingVerification} icon={Clock} accent="text-amber-400" />
        <StatTile label="Active Subscriptions" value={stats.totalWithSubscription} icon={CreditCard} accent="text-purple-400" />
        <StatTile
          label="Total Subscription Value"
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

      {/* Search, Filters & Vendor Cards / Table Container */}
      <Card className="bg-[#161b22] border-[#30363d] rounded-3xl shadow-2xl overflow-hidden">
        <CardHeader className="border-b border-[#30363d] bg-white/[0.02] p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <CardTitle className="text-lg font-black text-white italic uppercase tracking-tighter">
                My Referred Vendors ({filteredVendors.length})
              </CardTitle>
              <CardDescription className="text-gray-400 text-[11px] font-medium">
                Real-time Dukaango vendor profiles linked exclusively to your Agent Referral ID. Click any card for full details.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <Input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search vendor, shop, mobile, city..."
                  className="bg-[#0d1117] border-[#30363d] pl-10 h-10 text-xs text-white rounded-xl"
                />
              </div>

              {categories.length > 0 && (
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  aria-label="Filter by business category"
                  className="h-10 rounded-xl bg-[#0d1117] border border-[#30363d] px-3 text-xs font-semibold text-gray-200 focus:outline-none focus:border-blue-500"
                >
                  <option value="all">All Categories</option>
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              )}

              <div className="inline-flex rounded-xl bg-[#0d1117] border border-[#30363d] p-1">
                <button
                  type="button"
                  onClick={() => setViewMode('cards')}
                  className={cn(
                    'px-2.5 py-1.5 rounded-lg text-[10px] font-black uppercase flex items-center gap-1 transition-colors',
                    viewMode === 'cards' ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white'
                  )}
                >
                  <LayoutGrid className="w-3.5 h-3.5" /> Cards
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={cn(
                    'px-2.5 py-1.5 rounded-lg text-[10px] font-black uppercase flex items-center gap-1 transition-colors',
                    viewMode === 'table' ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white'
                  )}
                >
                  <List className="w-3.5 h-3.5" /> Table
                </button>
              </div>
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

        <CardContent className={cn(viewMode === 'cards' ? 'p-5' : 'p-0')}>
          {isLoading && vendors.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#FF8C00]" />
              <p className="text-[10px] font-black uppercase text-gray-500 tracking-widest">
                Loading My Referred Vendors...
              </p>
            </div>
          ) : filteredVendors.length === 0 ? (
            <div className="py-16 px-6 text-center space-y-3">
              <Store className="w-10 h-10 mx-auto text-gray-600" />
              <p className="text-xs font-black uppercase text-gray-300">
                No referred vendors match this filter yet
              </p>
              <p className="text-[11px] text-gray-500 max-w-md mx-auto">
                Share your Referral ID <span className="text-[#FF8C00] font-bold font-mono">{referralCode}</span> or Dukaango referral link. Every vendor who registers with your ID appears here automatically in real time.
              </p>
            </div>
          ) : viewMode === 'cards' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredVendors.map((v) => {
                const subscribed = isVendorSubscribed(v);
                const ver = v.verificationStatus || 'Pending';
                const fullAddress = formatFullAddress(v);
                const photoSrc = v.photoUrl || v.logo || '';
                return (
                  <div
                    key={v.id}
                    onClick={() => setSelectedVendor(v)}
                    className="group cursor-pointer rounded-2xl bg-[#0d1117] border border-[#30363d] hover:border-blue-500/60 p-4 space-y-3.5 transition-all hover:-translate-y-0.5 hover:shadow-xl"
                  >
                    {/* Card Top: Photo + Shop Name + Owner + Verification */}
                    <div className="flex items-start gap-3">
                      {photoSrc ? (
                        <img
                          src={photoSrc}
                          alt={v.shopName || v.vendorName || 'Vendor'}
                          className="w-12 h-12 rounded-xl object-cover border border-[#30363d] shrink-0 bg-[#161b22]"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-600/30 to-indigo-600/30 border border-blue-500/30 text-blue-300 font-black text-sm flex items-center justify-center shrink-0">
                          {getInitials(v.shopName || v.vendorName)}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-black text-white truncate group-hover:text-blue-400 transition-colors">
                            {v.shopName || v.vendorName || 'Unnamed Shop'}
                          </h3>
                          <Badge
                            className={cn(
                              'text-[9px] font-black uppercase border-none shrink-0',
                              ver === 'Verified'
                                ? 'bg-emerald-600/20 text-emerald-400'
                                : ver === 'Rejected'
                                ? 'bg-red-600/20 text-red-400'
                                : 'bg-amber-600/20 text-amber-400'
                            )}
                          >
                            {ver}
                          </Badge>
                        </div>
                        <p className="text-xs font-semibold text-orange-300 truncate mt-0.5">
                          {v.vendorName || 'Vendor Owner'}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          {v.category && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/[0.05] text-[10px] font-semibold text-gray-300">
                              <Tag className="w-2.5 h-2.5 text-cyan-400" />
                              {v.category}
                            </span>
                          )}
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-600/15 border border-blue-500/25 text-[10px] font-mono font-bold text-blue-300">
                            {v.referralId}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Contact & Address Details */}
                    <div className="space-y-1.5 text-[11px] text-gray-300 border-t border-[#30363d]/70 pt-3">
                      <div className="flex items-center gap-2">
                        <Smartphone className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                        <span className="font-mono">{v.mobile || '—'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Mail className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                        <span className="truncate">{v.email || '—'}</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <MapPin className="w-3.5 h-3.5 text-gray-500 shrink-0 mt-0.5" />
                        <span className="line-clamp-2 text-gray-400">
                          {fullAddress || 'Address not provided'}
                        </span>
                      </div>
                    </div>

                    {/* Subscription & Registration Strip */}
                    <div className="rounded-xl bg-[#161b22] border border-[#30363d]/80 p-3 grid grid-cols-3 gap-2 text-center">
                      <div>
                        <p className="text-[9px] font-black uppercase text-gray-500">Subscription</p>
                        <p
                          className={cn(
                            'text-[10px] font-black uppercase mt-0.5 truncate',
                            subscribed ? 'text-purple-300' : 'text-gray-400'
                          )}
                        >
                          {subscribed ? 'Active' : v.subscriptionStatus === 'trial' ? 'Trial' : 'Inactive'}
                        </p>
                      </div>
                      <div className="border-x border-[#30363d]/80 px-1">
                        <p className="text-[9px] font-black uppercase text-gray-500">Plan</p>
                        <p className="text-[11px] font-bold text-white mt-0.5 truncate">
                          {v.subscriptionPlan || 'Free'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[9px] font-black uppercase text-gray-500">Amount</p>
                        <p className="text-[11px] font-black text-emerald-400 mt-0.5">
                          ₹{Number(v.subscriptionAmount || 0).toLocaleString('en-IN')}
                        </p>
                      </div>
                    </div>

                    {/* Footer: Registration Date + View Details */}
                    <div className="flex items-center justify-between text-[10px] text-gray-400 pt-1">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-gray-500" />
                        Reg: {formatDate(v.registrationDate || v.createdAt)}
                      </span>
                      <span className="inline-flex items-center gap-1 font-bold text-blue-400 group-hover:underline">
                        <Eye className="w-3 h-3" /> View Profile
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="min-w-[1100px]">
                <TableHeader className="bg-[#0d1117]/80 border-b border-[#30363d]">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="text-[10px] font-black uppercase text-gray-400">Vendor &amp; Shop</TableHead>
                    <TableHead className="text-[10px] font-black uppercase text-gray-400">Mobile &amp; Email</TableHead>
                    <TableHead className="text-[10px] font-black uppercase text-gray-400">Category</TableHead>
                    <TableHead className="text-[10px] font-black uppercase text-gray-400">Address</TableHead>
                    <TableHead className="text-[10px] font-black uppercase text-gray-400">Referral ID</TableHead>
                    <TableHead className="text-[10px] font-black uppercase text-gray-400">Verification</TableHead>
                    <TableHead className="text-[10px] font-black uppercase text-gray-400">Subscription</TableHead>
                    <TableHead className="text-[10px] font-black uppercase text-gray-400">Plan &amp; Amount</TableHead>
                    <TableHead className="text-[10px] font-black uppercase text-gray-400">Reg. Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredVendors.map((v) => {
                    const subscribed = isVendorSubscribed(v);
                    const ver = v.verificationStatus || 'Pending';
                    const photoSrc = v.photoUrl || v.logo || '';
                    return (
                      <TableRow
                        key={v.id}
                        onClick={() => setSelectedVendor(v)}
                        className="cursor-pointer border-b border-[#30363d]/60 hover:bg-white/[0.04] transition-colors"
                      >
                        <TableCell>
                          <div className="flex items-center gap-2.5">
                            {photoSrc ? (
                              <img
                                src={photoSrc}
                                alt={v.shopName || v.vendorName || 'Vendor'}
                                className="w-8 h-8 rounded-lg object-cover border border-[#30363d] shrink-0"
                              />
                            ) : (
                              <div className="w-8 h-8 rounded-lg bg-blue-600/20 text-blue-300 font-black text-[10px] flex items-center justify-center shrink-0">
                                {getInitials(v.shopName || v.vendorName)}
                              </div>
                            )}
                            <div>
                              <div className="font-bold text-xs text-white">{v.shopName || '—'}</div>
                              <div className="text-[11px] text-orange-300">{v.vendorName || '—'}</div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-xs text-gray-200 font-mono">{v.mobile || '—'}</div>
                          <div className="text-[10px] text-gray-400 truncate max-w-[160px]">{v.email || '—'}</div>
                        </TableCell>
                        <TableCell className="text-xs text-gray-300">{v.category || '—'}</TableCell>
                        <TableCell className="text-[11px] text-gray-400 max-w-[180px] truncate">
                          {formatFullAddress(v) || '—'}
                        </TableCell>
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
                            {subscribed ? 'Active' : v.subscriptionStatus || 'Inactive'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="text-xs font-semibold text-white">{v.subscriptionPlan || 'Free'}</div>
                          <div className="text-[11px] font-black text-emerald-400">
                            ₹{Number(v.subscriptionAmount || 0).toLocaleString('en-IN')}
                          </div>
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

      {/* Complete Vendor Profile Details Popup */}
      <Dialog open={Boolean(selectedVendor)} onOpenChange={(open) => !open && setSelectedVendor(null)}>
        <DialogContent className="bg-[#161b22] border-[#30363d] text-white max-w-2xl max-h-[88vh] p-0 overflow-hidden rounded-3xl">
          {selectedVendor && (
            <>
              <DialogHeader className="p-6 border-b border-[#30363d] bg-[#0d1117]">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    {(selectedVendor.photoUrl || selectedVendor.logo) ? (
                      <img
                        src={selectedVendor.photoUrl || selectedVendor.logo}
                        alt={selectedVendor.shopName || selectedVendor.vendorName || 'Vendor'}
                        className="w-14 h-14 rounded-2xl object-cover border border-[#30363d] shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-2xl bg-blue-600/25 border border-blue-500/40 text-blue-300 font-black text-lg flex items-center justify-center shrink-0">
                        {getInitials(selectedVendor.shopName || selectedVendor.vendorName)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <DialogTitle className="text-xl font-black italic uppercase text-[#FF8C00] truncate">
                        {selectedVendor.shopName || selectedVendor.vendorName || 'Vendor Profile'}
                      </DialogTitle>
                      <DialogDescription className="text-xs text-gray-400 mt-1">
                        Owner: <span className="text-white font-bold">{selectedVendor.vendorName || '—'}</span> • Referral:{' '}
                        <span className="text-blue-400 font-mono">{selectedVendor.referralId}</span>
                      </DialogDescription>
                    </div>
                  </div>
                  <Badge
                    className={cn(
                      'text-[10px] font-black uppercase border-none shrink-0',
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
                    <ProfileField icon={Smartphone} label="Mobile Number" value={selectedVendor.mobile} />
                    <ProfileField icon={Mail} label="Email Address" value={selectedVendor.email} />
                    <ProfileField icon={Building2} label="Business Category" value={selectedVendor.category} />
                    <ProfileField icon={Globe} label="Source Website" value={selectedVendor.sourceWebsite || selectedVendor.website} />
                    <ProfileField
                      icon={MapPin}
                      label="Complete Address"
                      value={formatFullAddress(selectedVendor)}
                    />
                    <ProfileField
                      icon={ShieldCheck}
                      label="GST / PAN"
                      value={[selectedVendor.gst && `GST: ${selectedVendor.gst}`, selectedVendor.pan && `PAN: ${selectedVendor.pan}`]
                        .filter(Boolean)
                        .join(' • ')}
                    />
                    <ProfileField icon={Calendar} label="Registration Date" value={formatDate(selectedVendor.registrationDate)} />
                    <ProfileField
                      icon={Clock}
                      label="Last Updated / Synced"
                      value={formatDate(selectedVendor.lastUpdatedDate || selectedVendor.lastSyncDate)}
                    />
                  </div>

                  {/* Financial & Subscription Summary */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#0d1117] p-4 rounded-2xl border border-[#30363d]">
                    <div>
                      <p className="text-[9px] font-black uppercase text-gray-500">Subscription Status</p>
                      <p className="text-xs font-black text-purple-300 uppercase mt-0.5">
                        {isVendorSubscribed(selectedVendor) ? 'Active' : selectedVendor.subscriptionStatus || 'Inactive'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[9px] font-black uppercase text-gray-500">Subscription Plan</p>
                      <p className="text-xs font-black text-white mt-0.5">
                        {selectedVendor.subscriptionPlan || 'Free'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[9px] font-black uppercase text-gray-500">Subscription Amount</p>
                      <p className="text-xs font-black text-emerald-400 mt-0.5">
                        ₹{Number(selectedVendor.subscriptionAmount || 0).toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div>
                      <p className="text-[9px] font-black uppercase text-gray-500">Agent Commission</p>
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

                  <div className="text-[10px] font-mono text-gray-500 pt-2 border-t border-[#30363d] flex flex-wrap justify-between gap-2">
                    <span>External Vendor ID: {selectedVendor.externalVendorId}</span>
                    {selectedVendor.lastEventId && <span>Last Event ID: {selectedVendor.lastEventId}</span>}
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
