'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Briefcase,
  ExternalLink,
  RefreshCw,
  ArrowLeft,
  Globe,
  Link2,
  Users,
  CheckCircle2,
  Store,
  User as UserIcon,
  Smartphone,
  Mail,
  MapPin,
  Search,
  Eye,
  Tag,
  Calendar,
  AlertCircle,
  CloudUpload,
  Loader2,
  ShieldCheck,
  Clock,
  CreditCard,
  Power,
} from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAppState } from '@/context/app-state-provider';
import { useDoc, useFirebase, useMemoFirebase, useUser } from '@/firebase';
import {
  getLocalReferredVendors,
  LOCAL_REFERRED_EVENT,
  upsertLocalReferredVendor,
} from '@/lib/local-referred-vendors-store';
import {
  computeAgentReferralStats,
  isVendorSubscribed,
  type ReferredVendorRecord,
} from '@/lib/referral-types';
import {
  connectHomepageReferralClient,
  getStoredReferralCode,
  sanitizeClientReferralCode,
  syncVendorProfileClient,
} from '@/lib/referral-client';
import { buildFullVendorSyncPayload } from '@/components/app/vendor-referral-sync-card';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

const JOB_PORTAL_URL = 'https://jobconnect-pro.ai.studio';
const JOB_PORTAL_ORIGIN = 'https://jobconnect-pro.ai.studio';
const ADMIN_EMAIL = 'pramodmehandiarts@gmail.com';

type NetworkStatusFilter = 'all' | 'verified' | 'subscribed' | 'pending' | 'enabled';

function isVendorEnabled(v: ReferredVendorRecord): boolean {
  const joined = String(v.vendorJoinedStatus || 'Joined').toLowerCase();
  const ver = String(v.verificationStatus || 'Pending').toLowerCase();
  return joined !== 'inactive' && ver !== 'rejected';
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

function formatDate(val?: string): string {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatFullAddress(v: ReferredVendorRecord): string {
  return [v.address, v.city, v.state, v.pincode].filter(Boolean).join(', ');
}

export default function JobHousePage() {
  const { setHomeScreen, businessDetails, guestProfile } = useAppState();
  const { user } = useUser();
  const { firestore, auth } = useFirebase();
  const { toast } = useToast();

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [iframeKey, setIframeKey] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'vendors' | 'portal'>('portal');
  const [portalRoute, setPortalRoute] = useState<'/' | '/candidate/vendors' | '/candidate/referral' | '/admin/multi-project'>('/candidate/vendors');

  const [storedReferralId, setStoredReferralId] = useState('');
  const [localVendors, setLocalVendors] = useState<ReferredVendorRecord[]>([]);
  const [firestoreVendors, setFirestoreVendors] = useState<ReferredVendorRecord[]>([]);
  const [apiVendors, setApiVendors] = useState<ReferredVendorRecord[]>([]);
  const [isFetchingVendors, setIsFetchingVendors] = useState(false);
  const [isSyncingExternal, setIsSyncingExternal] = useState(false);
  const [isSyncingAll, setIsSyncingAll] = useState(false);
  const autoBulkSyncedRef = useRef(false);
  const autoSelfSyncedRef = useRef<string>('');
  const [bridgeStatus, setBridgeStatus] = useState<{
    checked: boolean;
    firestoreReachable: boolean;
    webhookSecretConfigured: boolean;
    latencyMs?: number;
  }>({ checked: false, firestoreReachable: false, webhookSecretConfigured: false });

  const [filterRefInput, setFilterRefInput] = useState('');
  const [activeRefFilter, setActiveRefFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<NetworkStatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedVendor, setSelectedVendor] = useState<ReferredVendorRecord | null>(null);
  const [externalSyncNote, setExternalSyncNote] = useState('');

  // Read signed-in user's live profile doc from Firestore
  const userDocRef = useMemoFirebase(() => {
    if (!firestore || !user?.uid) return null;
    return doc(firestore, 'users', user.uid);
  }, [firestore, user?.uid]);
  const { data: userProfile } = useDoc<any>(userDocRef);

  const isAdminUser = Boolean(
    user?.email && user.email.toLowerCase() === ADMIN_EMAIL
  );

  // Determine the active Agent Refer ID from live Firestore profile OR local storage
  const linkedReferralId = useMemo(() => {
    return sanitizeClientReferralCode(
      userProfile?.agentReferralId ||
        userProfile?.referralSync?.referralId ||
        userProfile?.referralCode ||
        storedReferralId ||
        ''
    );
  }, [userProfile, storedReferralId]);

  const activeQueryRef = useMemo(() => {
    return sanitizeClientReferralCode(activeRefFilter || linkedReferralId);
  }, [activeRefFilter, linkedReferralId]);

  // Safety timeout so loading overlay never blocks the live website
  useEffect(() => {
    if (!isLoading) return;
    const timer = window.setTimeout(() => setIsLoading(false), 2500);
    return () => window.clearTimeout(timer);
  }, [isLoading, iframeKey]);

  // Refresh localStorage referral cache
  const refreshLocalCache = useCallback(() => {
    setStoredReferralId(getStoredReferralCode());
    setLocalVendors(getLocalReferredVendors());
  }, []);

  useEffect(() => {
    refreshLocalCache();
    window.addEventListener(LOCAL_REFERRED_EVENT, refreshLocalCache);
    window.addEventListener('storage', refreshLocalCache);
    return () => {
      window.removeEventListener(LOCAL_REFERRED_EVENT, refreshLocalCache);
      window.removeEventListener('storage', refreshLocalCache);
    };
  }, [refreshLocalCache]);

  // Real-time Firestore listener on `referred_vendors` (scoped strictly per firestore.rules)
  useEffect(() => {
    if (!firestore || !user?.uid) {
      setFirestoreVendors([]);
      return;
    }

    const unsubscribers: Array<() => void> = [];
    const bucket = new Map<string, Map<string, ReferredVendorRecord>>();

    const flush = () => {
      const merged = new Map<string, ReferredVendorRecord>();
      for (const map of bucket.values()) {
        for (const [k, rec] of map.entries()) {
          merged.set(k, rec);
        }
      }
      setFirestoreVendors(Array.from(merged.values()));
    };

    const attachQuery = (bucketKey: string, q: ReturnType<typeof query>) => {
      const unsub = onSnapshot(
        q,
        (snapshot) => {
          const map = new Map<string, ReferredVendorRecord>();
          snapshot.docs.forEach((d) => {
            const data = d.data() as Omit<ReferredVendorRecord, 'id'>;
            map.set(d.id, { id: d.id, ...data });
          });
          bucket.set(bucketKey, map);
          flush();
        },
        (err) => {
          console.warn(`JobHouse referred_vendors (${bucketKey}) listener:`, err?.message || err);
        }
      );
      unsubscribers.push(unsub);
    };

    if (isAdminUser) {
      attachQuery(
        'admin_all',
        query(collection(firestore, 'referred_vendors'), limit(150))
      );
    } else {
      attachQuery(
        'self_vendor',
        query(
          collection(firestore, 'referred_vendors'),
          where('externalVendorId', '==', user.uid),
          limit(20)
        )
      );
      attachQuery(
        'self_agent',
        query(
          collection(firestore, 'referred_vendors'),
          where('agentId', '==', user.uid),
          limit(100)
        )
      );
    }

    return () => {
      unsubscribers.forEach((fn) => fn());
    };
  }, [firestore, user?.uid, isAdminUser]);

  // Fetch merged live vendors from backend API (Admin loads ALL referral-linked vendors from both `referred_vendors` and `users`)
  const fetchApiVendors = useCallback(
    async (refOverride?: string) => {
      if (!auth?.currentUser) {
        setApiVendors([]);
        return;
      }

      const explicitRef = sanitizeClientReferralCode(refOverride ?? activeRefFilter);
      const queryParam = explicitRef || (isAdminUser ? 'ALL' : linkedReferralId);
      if (!queryParam) {
        setApiVendors([]);
        return;
      }

      setIsFetchingVendors(true);
      try {
        const idToken = await auth.currentUser.getIdToken();
        const res = await fetch(
          `/api/referrals/vendors?referralId=${encodeURIComponent(queryParam)}`,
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
        console.warn('JobHouse /api/referrals/vendors fetch error:', err);
      } finally {
        setIsFetchingVendors(false);
      }
    },
    [auth, activeRefFilter, isAdminUser, linkedReferralId]
  );

  useEffect(() => {
    void fetchApiVendors();
  }, [fetchApiVendors]);

  // Synthesize the current logged-in/guest vendor's live record if they entered an Agent Refer ID in their profile
  const selfProfileVendor = useMemo<ReferredVendorRecord | null>(() => {
    const refCode = sanitizeClientReferralCode(
      userProfile?.agentReferralId ||
        userProfile?.referralSync?.referralId ||
        storedReferralId
    );
    if (!refCode) return null;

    const biz = userProfile?.businessDetails || businessDetails || {};
    const sub = userProfile?.subscription || {};
    const ownerName = String(
      biz.ownerName ||
        businessDetails?.ownerName ||
        userProfile?.displayName ||
        user?.displayName ||
        guestProfile?.name ||
        ''
    ).trim();
    const shopName = String(
      biz.name || businessDetails?.name || guestProfile?.businessName || ''
    ).trim();

    if (!ownerName && !shopName) return null;

    const uid = user?.uid || `LOCAL_${refCode}`;
    const resolvedVendorName = ownerName || shopName;
    const resolvedShopName = shopName || resolvedVendorName;
    const hasSub = sub.status === 'ACTIVE' || sub.status === 'subscribed';
    const isDisabled =
      userProfile?.isDisabled === true ||
      biz.accountStatus === 'DISABLED' ||
      biz.accountStatus === 'SUSPENDED';
    const nowIso = new Date().toISOString();

    return {
      id: uid,
      externalVendorId: uid,
      referralId: refCode,
      agentId: String(userProfile?.agentId || `EXT_${refCode}`),
      agentName: String(
        userProfile?.agentName ||
          userProfile?.referralSync?.agentName ||
          `Agent (${refCode})`
      ),
      vendorName: resolvedVendorName,
      shopName: resolvedShopName,
      mobile: String(
        biz.phone || businessDetails?.phone || userProfile?.phoneNumber || ''
      ).trim(),
      email: String(
        biz.email || businessDetails?.email || userProfile?.email || user?.email || ''
      ).trim(),
      category: String(
        biz.category || businessDetails?.category || 'Retail / Local Business'
      ).trim(),
      address: String(biz.address || businessDetails?.address || '').trim(),
      city: String(biz.city || businessDetails?.city || '').trim(),
      state: String(biz.state || businessDetails?.state || '').trim(),
      pincode: String(biz.pincode || businessDetails?.pincode || '').trim(),
      gst: String(
        biz.registrationNumber || biz.gstin || businessDetails?.registrationNumber || ''
      ).trim(),
      photoUrl: String(
        biz.logo || businessDetails?.logo || user?.photoURL || ''
      ).trim(),
      logo: String(
        biz.logo || businessDetails?.logo || user?.photoURL || ''
      ).trim(),
      hasSubscription: hasSub,
      subscriptionStatus: String(
        sub.status || (hasSub ? 'subscribed' : 'without_subscription')
      ).toLowerCase(),
      subscriptionPlan: String(sub.planName || (hasSub ? 'Pro' : 'Free')),
      subscriptionAmount: Number(sub.amount || 0),
      commission: 0,
      vendorJoinedStatus: isDisabled ? 'Inactive' : 'Joined',
      verificationStatus:
        biz.kyc?.status === 'APPROVED' || biz.verificationStatus === 'Verified'
          ? 'Verified'
          : biz.kyc?.status === 'REJECTED' || biz.verificationStatus === 'Rejected'
          ? 'Rejected'
          : 'Pending',
      sourceWebsite:
        typeof window !== 'undefined' ? window.location.origin : '',
      registrationDate: String(
        userProfile?.referralVerifiedAt || userProfile?.createdAt || nowIso
      ),
      lastUpdatedDate: String(
        userProfile?.referralLastSyncAt || userProfile?.updatedAt || nowIso
      ),
      lastSyncDate: String(
        userProfile?.referralLastSyncAt || userProfile?.updatedAt || nowIso
      ),
    };
  }, [userProfile, businessDetails, user, guestProfile, storedReferralId]);

  // Merge all real sources (Firestore + API + Self Vendor Profile + Local cache), deduplicated by vendor+ref
  const allLinkedVendors = useMemo<ReferredVendorRecord[]>(() => {
    const map = new Map<string, ReferredVendorRecord>();

    const ingest = (list: ReferredVendorRecord[]) => {
      for (const rec of list) {
        const ref = sanitizeClientReferralCode(rec.referralId);
        if (!ref) continue;
        const vendorKey = String(rec.externalVendorId || rec.id || '').trim();
        if (!vendorKey) continue;
        const key = `${vendorKey}__${ref}`;
        const prev = map.get(key);
        const nextName = String(rec.vendorName || prev?.vendorName || rec.shopName || '').trim();
        const nextShop = String(rec.shopName || prev?.shopName || nextName || '').trim();
        map.set(key, {
          ...prev,
          ...rec,
          referralId: ref,
          vendorName: nextName || 'Vendor',
          shopName: nextShop || nextName || 'Vendor Shop',
          photoUrl: rec.photoUrl || rec.logo || prev?.photoUrl || prev?.logo || '',
        });
      }
    };

    ingest(localVendors);
    if (selfProfileVendor) ingest([selfProfileVendor]);
    ingest(apiVendors);
    ingest(firestoreVendors);

    return Array.from(map.values()).sort((a, b) =>
      String(b.lastUpdatedDate || b.lastSyncDate || b.registrationDate || '').localeCompare(
        String(a.lastUpdatedDate || a.lastSyncDate || a.registrationDate || '')
      )
    );
  }, [localVendors, selfProfileVendor, apiVendors, firestoreVendors]);

  // Distinct Agent Refer IDs present across all loaded vendors
  const availableRefCodes = useMemo(() => {
    const set = new Set<string>();
    if (linkedReferralId) set.add(linkedReferralId);
    for (const v of allLinkedVendors) {
      const code = sanitizeClientReferralCode(v.referralId);
      if (code) set.add(code);
    }
    return Array.from(set);
  }, [linkedReferralId, allLinkedVendors]);

  // Vendors scoped by selected Refer ID (used to compute all 5 live KPI totals)
  const refScopedVendors = useMemo(() => {
    const refFilter = sanitizeClientReferralCode(activeRefFilter);
    if (!refFilter) return allLinkedVendors;
    return allLinkedVendors.filter(
      (v) => sanitizeClientReferralCode(v.referralId) === refFilter
    );
  }, [allLinkedVendors, activeRefFilter]);

  // Complete live network stats: Total, Verified, Subscribed, Pending, Enabled
  const networkStats = useMemo(() => {
    const base = computeAgentReferralStats(refScopedVendors);
    const totalEnabled = refScopedVendors.filter((v) => isVendorEnabled(v)).length;
    return {
      ...base,
      totalEnabled,
    };
  }, [refScopedVendors]);

  // Final visible vendors after applying Status KPI Filter + Search query
  const visibleVendors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return refScopedVendors.filter((v) => {
      if (statusFilter === 'verified' && (v.verificationStatus || 'Pending') !== 'Verified') {
        return false;
      }
      if (statusFilter === 'pending' && (v.verificationStatus || 'Pending') !== 'Pending') {
        return false;
      }
      if (statusFilter === 'subscribed' && !isVendorSubscribed(v)) {
        return false;
      }
      if (statusFilter === 'enabled' && !isVendorEnabled(v)) {
        return false;
      }
      if (!q) return true;
      return (
        (v.vendorName || '').toLowerCase().includes(q) ||
        (v.shopName || '').toLowerCase().includes(q) ||
        (v.referralId || '').toLowerCase().includes(q) ||
        (v.agentName || '').toLowerCase().includes(q) ||
        (v.mobile || '').toLowerCase().includes(q) ||
        (v.city || '').toLowerCase().includes(q) ||
        (v.category || '').toLowerCase().includes(q)
      );
    });
  }, [refScopedVendors, statusFilter, searchQuery]);

  const isExternalSynced = userProfile?.referralSyncStatus === 'synced';
  const showExternalSecretHint = Boolean(
    linkedReferralId &&
      !isExternalSynced &&
      (externalSyncNote ||
        userProfile?.referralSyncStatus === 'pending_external_config' ||
        userProfile?.referralSyncError?.includes('EXTERNAL_AGENT_WEBHOOK_SECRET') ||
        !userProfile?.referralSyncStatus)
  );

  // Share merged real vendor data + live KPI counts with jobconnect-pro.ai.studio via postMessage
  const syncReferralBridgeToPortal = useCallback(() => {
    if (!iframeRef.current?.contentWindow) return;
    try {
      iframeRef.current.contentWindow.postMessage(
        {
          type: 'DMB_REFERRED_VENDORS_SYNC',
          referralId: activeQueryRef || '',
          count: refScopedVendors.length,
          stats: {
            totalVendors: networkStats.totalReferred,
            verifiedVendors: networkStats.totalVerified,
            subscribedVendors: networkStats.totalWithSubscription,
            pendingVendors: networkStats.totalPendingVerification,
            enabledVendors: networkStats.totalEnabled,
          },
          vendors: refScopedVendors,
        },
        JOB_PORTAL_ORIGIN
      );
    } catch {
      // Ignore cross-origin frame errors
    }
  }, [activeQueryRef, refScopedVendors, networkStats]);

  useEffect(() => {
    syncReferralBridgeToPortal();
  }, [syncReferralBridgeToPortal]);

  // 1-Click Sync right from Job House
  const handleSyncNow = async () => {
    const code = sanitizeClientReferralCode(activeQueryRef || linkedReferralId);
    if (!code) {
      toast({
        variant: 'destructive',
        title: 'Refer ID Missing',
        description: 'Pehle Vendor Profile / Settings me Agent Refer ID save karein.',
      });
      return;
    }

    setIsSyncingExternal(true);
    setExternalSyncNote('');
    try {
      if (user) {
        const payload = buildFullVendorSyncPayload(
          user.uid,
          code,
          businessDetails || userProfile?.businessDetails || {},
          userProfile,
          'profile_updated',
          {
            agentName: userProfile?.agentName,
            agentId: userProfile?.agentId,
          }
        );
        const res = await syncVendorProfileClient(user, payload);

        upsertLocalReferredVendor({
          externalVendorId: user.uid,
          referralId: res.referralId || code,
          agentId: userProfile?.agentId || `EXT_${code}`,
          agentName: res.agentName || userProfile?.agentName || `Agent (${code})`,
          vendorName: payload.vendorName || payload.shopName || user.displayName || 'Vendor',
          shopName: payload.shopName || payload.vendorName || 'My Shop',
          mobile: payload.mobile || '',
          email: payload.email || user.email || '',
          category: payload.category || '',
          address: payload.address || '',
          city: payload.city || '',
          state: payload.state || '',
          pincode: payload.pincode || '',
          photoUrl: payload.photoUrl || payload.logo || '',
          verificationStatus: 'Pending',
          lastSyncDate: new Date().toISOString(),
        });

        if (res.externalSynced) {
          toast({
            title: 'JobConnect Pro Live Synced ✓',
            description: `Vendor "${payload.vendorName || payload.shopName}" Agent ${res.agentName || code} ke My Vendor Network me sync ho gaya.`,
          });
        } else {
          const msg =
            res.error ||
            'Vendor Dukaango me live save hai. External JobConnect Pro iframe ke andar push karne ke liye AI Studio Settings → Secrets me EXTERNAL_AGENT_WEBHOOK_SECRET add karein.';
          setExternalSyncNote(msg);
          toast({
            title: 'Vendor Saved in My Vendor Network ✓',
            description: msg,
          });
        }
      } else {
        const res = await connectHomepageReferralClient({
          referralId: code,
          vendorName:
            businessDetails?.ownerName || guestProfile?.name || businessDetails?.name || 'Vendor',
          shopName:
            businessDetails?.name || guestProfile?.businessName || 'My Shop',
          mobile: businessDetails?.phone || '',
          email: businessDetails?.email || '',
          category: businessDetails?.category || '',
          address: businessDetails?.address || '',
          city: businessDetails?.city || '',
          state: businessDetails?.state || '',
          pincode: businessDetails?.pincode || '',
        });
        if (!res.jobPortalSynced) {
          setExternalSyncNote(res.message || res.error || '');
        }
        toast({
          title: res.jobPortalSynced ? 'Synced to JobConnect Pro ✓' : 'Linked Locally ✓',
          description: res.message || `Refer ID ${code} linked.`,
        });
      }

      refreshLocalCache();
      await fetchApiVendors(activeRefFilter || undefined);
      syncReferralBridgeToPortal();
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Sync Error',
        description: err?.message || 'Could not sync vendor right now.',
      });
    } finally {
      setIsSyncingExternal(false);
    }
  };

  // Probe live JobConnect Pro API & Firestore Bridge health on mount
  useEffect(() => {
    let cancelled = false;
    const checkBridge = async () => {
      if (!auth?.currentUser) return;
      try {
        const idToken = await auth.currentUser.getIdToken();
        const res = await fetch('/api/external-referral/status', {
          method: 'GET',
          headers: { Authorization: `Bearer ${idToken}` },
          cache: 'no-store',
        });
        if (!res.ok || cancelled) return;
        const data = await res.json().catch(() => null);
        if (data && !cancelled) {
          setBridgeStatus({
            checked: true,
            firestoreReachable: Boolean(data.firestoreBridgeReachable),
            webhookSecretConfigured: Boolean(data.webhookSecretConfigured),
            latencyMs: typeof data.firestoreLatencyMs === 'number' ? data.firestoreLatencyMs : undefined,
          });
        }
      } catch {
        // Ignore transient status probe error
      }
    };
    void checkBridge();
    return () => {
      cancelled = true;
    };
  }, [auth, user?.uid]);

  // Automatic zero-click background sync into JobConnect Pro (`dukaango-ogv4x`) on open
  useEffect(() => {
    if (!bridgeStatus.checked || !bridgeStatus.webhookSecretConfigured || !auth?.currentUser) {
      return;
    }

    let cancelled = false;

    const runAutoSync = async () => {
      // Admin: automatically push all referral-linked vendors so Job Portal My Vendor stays 100% up-to-date
      if (isAdminUser && !autoBulkSyncedRef.current) {
        autoBulkSyncedRef.current = true;
        setIsSyncingAll(true);
        try {
          const idToken = await auth.currentUser?.getIdToken();
          if (!idToken || cancelled) return;
          const res = await fetch('/api/external-referral/sync-all', {
            method: 'POST',
            headers: { Authorization: `Bearer ${idToken}` },
          });
          const data = await res.json().catch(() => ({}));
          if (!cancelled && res.ok && data.success && Number(data.syncedCount || 0) > 0) {
            setIframeKey((prev) => prev + 1);
            await fetchApiVendors(activeRefFilter || undefined);
          }
        } catch {
          // Silent background sync retry handled on next open
        } finally {
          if (!cancelled) setIsSyncingAll(false);
        }
        return;
      }

      // Vendor with linked Refer ID: automatically push profile if not already synced
      if (
        linkedReferralId &&
        user &&
        userProfile?.referralSyncStatus !== 'synced' &&
        autoSelfSyncedRef.current !== linkedReferralId
      ) {
        autoSelfSyncedRef.current = linkedReferralId;
        setIsSyncingExternal(true);
        try {
          const payload = buildFullVendorSyncPayload(
            user.uid,
            linkedReferralId,
            businessDetails || userProfile?.businessDetails || {},
            userProfile,
            'profile_updated',
            {
              agentName: userProfile?.agentName,
              agentId: userProfile?.agentId,
            }
          );
          const res = await syncVendorProfileClient(user, payload);
          if (!cancelled && res.externalSynced) {
            setIframeKey((prev) => prev + 1);
            await fetchApiVendors(activeRefFilter || undefined);
          }
        } catch {
          // Silent background sync
        } finally {
          if (!cancelled) setIsSyncingExternal(false);
        }
      }
    };

    void runAutoSync();
    return () => {
      cancelled = true;
    };
  }, [
    bridgeStatus.checked,
    bridgeStatus.webhookSecretConfigured,
    auth,
    user,
    isAdminUser,
    linkedReferralId,
    userProfile,
    businessDetails,
    activeRefFilter,
    fetchApiVendors,
  ]);

  // Admin 1-Click Bulk Push of all Refer-ID linked vendors to JobConnect Pro
  const handleSyncAllToJobPortal = async () => {
    if (!auth?.currentUser) return;
    setIsSyncingAll(true);
    setExternalSyncNote('');
    try {
      const idToken = await auth.currentUser.getIdToken();
      const res = await fetch('/api/external-referral/sync-all', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        toast({
          title: `Job Portal Synced (${data.syncedCount}/${data.totalProcessed}) ✓`,
          description: 'Sabhi Refer-ID linked vendors JobConnect Pro ke My Vendor Network me sync ho gaye hain.',
        });
        setIframeKey((prev) => prev + 1);
        await fetchApiVendors(activeRefFilter || undefined);
      } else {
        const msg =
          data.error ||
          'JobConnect Pro sync ke liye AI Studio Settings → Secrets me EXTERNAL_AGENT_WEBHOOK_SECRET add karein.';
        setExternalSyncNote(msg);
        toast({
          variant: 'destructive',
          title: 'Job Portal Sync Pending',
          description: msg,
        });
      }
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Bulk Sync Error',
        description: err?.message || 'Could not sync all vendors right now.',
      });
    } finally {
      setIsSyncingAll(false);
    }
  };

  const handleApplyRefLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeClientReferralCode(filterRefInput);
    setActiveRefFilter(cleaned);
    void fetchApiVendors(cleaned || undefined);
  };

  const handleReload = () => {
    setIsLoading(true);
    setIframeKey((prev) => prev + 1);
    void fetchApiVendors();
  };

  const resolvedIframeUrl = useMemo(() => {
    const basePath = `${JOB_PORTAL_URL}${portalRoute === '/' ? '' : portalRoute}`;
    if (!activeQueryRef) return basePath;
    return `${basePath}?ref=${encodeURIComponent(activeQueryRef)}`;
  }, [portalRoute, activeQueryRef]);

  const kpiCards: Array<{
    id: NetworkStatusFilter;
    label: string;
    sublabel: string;
    value: number;
    icon: React.ComponentType<{ className?: string }>;
    accentText: string;
    activeRing: string;
    iconBg: string;
  }> = [
    {
      id: 'all',
      label: 'Total Vendors',
      sublabel: 'Referral ID Linked',
      value: networkStats.totalReferred,
      icon: Users,
      accentText: 'text-sky-700 dark:text-sky-300',
      activeRing: 'border-sky-500 bg-sky-50/90 dark:bg-sky-950/50 ring-2 ring-sky-400/40',
      iconBg: 'bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300',
    },
    {
      id: 'verified',
      label: 'Verified Vendors',
      sublabel: 'KYC Approved',
      value: networkStats.totalVerified,
      icon: CheckCircle2,
      accentText: 'text-emerald-700 dark:text-emerald-300',
      activeRing: 'border-emerald-500 bg-emerald-50/90 dark:bg-emerald-950/50 ring-2 ring-emerald-400/40',
      iconBg: 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300',
    },
    {
      id: 'subscribed',
      label: 'Subscribed',
      sublabel: 'Active Paid Plan',
      value: networkStats.totalWithSubscription,
      icon: CreditCard,
      accentText: 'text-purple-700 dark:text-purple-300',
      activeRing: 'border-purple-500 bg-purple-50/90 dark:bg-purple-950/50 ring-2 ring-purple-400/40',
      iconBg: 'bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300',
    },
    {
      id: 'pending',
      label: 'Pending Vendors',
      sublabel: 'Awaiting Approval',
      value: networkStats.totalPendingVerification,
      icon: Clock,
      accentText: 'text-amber-700 dark:text-amber-300',
      activeRing: 'border-amber-500 bg-amber-50/90 dark:bg-amber-950/50 ring-2 ring-amber-400/40',
      iconBg: 'bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300',
    },
    {
      id: 'enabled',
      label: 'Enabled Vendors',
      sublabel: 'Active Shops',
      value: networkStats.totalEnabled,
      icon: Power,
      accentText: 'text-teal-700 dark:text-teal-300',
      activeRing: 'border-teal-500 bg-teal-50/90 dark:bg-teal-950/50 ring-2 ring-teal-400/40',
      iconBg: 'bg-teal-100 dark:bg-teal-900/60 text-teal-700 dark:text-teal-300',
    },
  ];

  return (
    <div className="flex flex-col h-full min-h-[calc(100vh-4rem)] w-full theme-page-bg text-foreground">
      {/* Top Bar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 theme-header border-b border-border shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setHomeScreen('Home')}
            className="h-9 px-3 rounded-xl border-2 border-border bg-secondary/70 hover:bg-secondary text-foreground font-extrabold text-xs shrink-0"
          >
            <ArrowLeft className="w-4 h-4 mr-1 text-primary" />
            Back
          </Button>
          <div
            className="w-9 h-9 rounded-xl text-white flex items-center justify-center shadow-sm shrink-0"
            style={{ background: 'var(--brand-gradient)' }}
          >
            <Briefcase className="w-5 h-5" />
          </div>
          <div className="min-w-0 text-left">
            <h1 className="text-sm sm:text-base font-black uppercase tracking-tight text-foreground leading-none truncate">
              Job Portal — My Vendor Network
            </h1>
            <p className="text-[11px] font-semibold text-primary truncate flex items-center gap-1 mt-0.5">
              <Globe className="w-3 h-3 shrink-0" />
              <span>jobconnect-pro.ai.studio</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Clean View Switcher: Live Job Portal vs Local Dukaango Backup */}
          <div className="inline-flex items-center rounded-xl bg-secondary/80 border border-border p-0.5">
            <button
              type="button"
              onClick={() => setActiveTab('portal')}
              className={cn(
                'h-8 px-3 rounded-lg text-[11px] font-extrabold uppercase tracking-wide flex items-center gap-1.5 transition-all',
                activeTab === 'portal'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Live Job Portal</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('vendors')}
              className={cn(
                'h-8 px-3 rounded-lg text-[11px] font-extrabold uppercase tracking-wide flex items-center gap-1.5 transition-all',
                activeTab === 'vendors'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Synced List ({networkStats.totalReferred})</span>
            </button>
          </div>

          {activeQueryRef && (
            <span className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 font-mono font-black text-[11px]">
              <Link2 className="w-3.5 h-3.5 text-emerald-600" />
              {activeQueryRef}
            </span>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleReload}
            className="h-9 px-3 rounded-xl border-2 border-border bg-card hover:bg-secondary text-foreground font-bold text-xs"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 mr-1.5 ${isLoading || isFetchingVendors ? 'animate-spin' : ''}`}
            />
            Refresh
          </Button>

          <a
            href={
              activeQueryRef
                ? `${JOB_PORTAL_URL}?ref=${encodeURIComponent(activeQueryRef)}`
                : JOB_PORTAL_URL
            }
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-xl theme-btn-3d font-black uppercase text-[11px] tracking-wider whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Open Full Website
          </a>
        </div>
      </div>

      {/* MAIN BODY: EITHER EMBEDDED JOBCONNECT PRO PORTAL OR FULL MY VENDOR NETWORK DASHBOARD */}
      {activeTab === 'portal' ? (
        <div className="relative flex-1 flex flex-col w-full min-h-[68vh] bg-white">
          {/* Direct Job Portal Section Switcher & Live API Bridge Strip */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-slate-900 text-white border-b border-slate-700">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { path: '/candidate/vendors', label: 'Vendor Profile / My Vendors' },
                  { path: '/candidate/referral', label: 'Agent Refer ID' },
                  { path: '/', label: 'Portal Home' },
                  { path: '/admin/multi-project', label: 'API Bridge Settings' },
                ] as const
              ).map((item) => (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => {
                    setPortalRoute(item.path);
                    setIsLoading(true);
                  }}
                  className={cn(
                    'h-7 px-3 rounded-lg text-[11px] font-extrabold tracking-wide transition-all',
                    portalRoute === item.path
                      ? 'bg-emerald-500 text-slate-950 shadow-sm'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {(isSyncingAll || isSyncingExternal) && (
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-300">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Auto-syncing vendors...</span>
              </div>
            )}
          </div>

          {bridgeStatus.checked && !bridgeStatus.webhookSecretConfigured && (
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-amber-100 dark:bg-amber-950/70 border-b border-amber-300 dark:border-amber-800 text-xs font-bold text-amber-950 dark:text-amber-100">
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0" />
                <span>
                  Automatic sync shuru karne ke liye bas 1 baar:{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setPortalRoute('/admin/multi-project');
                      setIsLoading(true);
                    }}
                    className="underline font-black text-amber-950 dark:text-amber-200"
                  >
                    API Bridge Settings
                  </button>{' '}
                  se <strong>Webhook Secret</strong> copy karein aur is app ki{' '}
                  <strong>AI Studio Settings → Secrets</strong> me{' '}
                  <code className="px-1 py-0.5 rounded bg-amber-200/80 dark:bg-amber-900 font-mono">
                    EXTERNAL_AGENT_WEBHOOK_SECRET
                  </code>{' '}
                  save karein — uske baad har Refer ID automatic yahan show hoga.
                </span>
              </div>
            </div>
          )}

          <div className="relative flex-1 w-full bg-white">
            {isLoading && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-gradient-to-br from-white via-[#F0F9FF] to-[#E0F2FE] gap-4 p-6 text-center pointer-events-none">
                <div className="w-14 h-14 rounded-2xl bg-white border-2 border-sky-200 shadow-lg flex items-center justify-center">
                  <RefreshCw className="w-7 h-7 text-sky-600 animate-spin" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-black uppercase tracking-wider text-slate-800">
                    Opening Live Job Portal...
                  </p>
                  <p className="text-xs font-semibold text-slate-500">{resolvedIframeUrl}</p>
                </div>
              </div>
            )}
            <iframe
              ref={iframeRef}
              key={`${iframeKey}_${portalRoute}`}
              src={resolvedIframeUrl}
              title="JobConnect Pro — Live Job Portal"
              onLoad={() => {
                setIsLoading(false);
                syncReferralBridgeToPortal();
              }}
              className="w-full h-full min-h-[calc(100vh-15rem)] border-0 bg-white"
              allow="clipboard-read; clipboard-write; geolocation; camera; microphone"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </div>
      ) : (
        <div className="flex-1 w-full max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
          {/* 5 Clickable KPI Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
            {kpiCards.map((kpi) => {
              const Icon = kpi.icon;
              const isActive = statusFilter === kpi.id;
              return (
                <button
                  key={kpi.id}
                  type="button"
                  onClick={() => setStatusFilter(kpi.id)}
                  className={cn(
                    'text-left theme-card-3d rounded-2xl p-4 transition-all border-2',
                    isActive ? kpi.activeRing : 'border-border hover:border-primary'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                      {kpi.label}
                    </p>
                    <div className={cn('w-8 h-8 rounded-xl flex items-center justify-center shrink-0', kpi.iconBg)}>
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>
                  <p className={cn('text-2xl sm:text-3xl font-black mt-1.5', kpi.accentText)}>
                    {kpi.value}
                  </p>
                  <p className="text-[11px] font-semibold text-muted-foreground mt-0.5">
                    {kpi.sublabel}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Filter & Search Container */}
          <div className="theme-card-3d rounded-3xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg sm:text-xl font-black uppercase tracking-tight text-foreground">
                  My Vendor Network ({visibleVendors.length} of {networkStats.totalReferred})
                </h2>
                <p className="text-xs font-semibold text-muted-foreground">
                  Referral ID set karne wale sabhi vendors — Total, Verified, Subscribed, Pending aur Enabled status ke saath.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search vendor name, shop, mobile..."
                    className="pl-9 h-10 rounded-xl bg-background border-border text-xs"
                  />
                </div>
                {linkedReferralId && (
                  <Button
                    type="button"
                    onClick={() => void handleSyncNow()}
                    disabled={isSyncingExternal}
                    className="h-10 px-4 rounded-xl theme-btn-3d font-extrabold text-xs"
                  >
                    {isSyncingExternal ? (
                      <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                    ) : (
                      <CloudUpload className="w-4 h-4 mr-1.5" />
                    )}
                    Sync to JobConnect Pro
                  </Button>
                )}
                {isAdminUser && (
                  <Button
                    type="button"
                    onClick={() => void handleSyncAllToJobPortal()}
                    disabled={isSyncingAll}
                    className="h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs"
                  >
                    {isSyncingAll ? (
                      <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                    ) : (
                      <CloudUpload className="w-4 h-4 mr-1.5" />
                    )}
                    Sync All to Job Portal
                  </Button>
                )}
              </div>
            </div>

            {showExternalSecretHint && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-semibold text-amber-900 dark:text-amber-200">
                <div className="flex items-center gap-2 min-w-0">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    External <strong>jobconnect-pro.ai.studio</strong> portal ke andar bhi live sync karne ke liye{' '}
                    <strong>AI Studio Settings → Secrets</strong> me{' '}
                    <code className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900 font-mono">
                      EXTERNAL_AGENT_WEBHOOK_SECRET
                    </code>{' '}
                    (Job Portal → API Bridge Settings wala Webhook Secret) add karke{' '}
                    <strong>Sync All to Job Portal</strong> dabayein.
                  </span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setPortalRoute('/admin/multi-project');
                    setActiveTab('portal');
                    setIsLoading(true);
                  }}
                  className="h-7 px-2.5 rounded-lg border-amber-400 text-amber-950 dark:text-amber-100 font-bold text-[11px] shrink-0"
                >
                  Open API Bridge Settings
                </Button>
              </div>
            )}

            {/* Quick Refer ID Manual Filter Input */}
            <form onSubmit={handleApplyRefLookup} className="flex flex-wrap items-center gap-2">
              <Input
                value={filterRefInput}
                onChange={(e) => setFilterRefInput(e.target.value.toUpperCase())}
                placeholder={activeQueryRef || 'Filter by Refer ID (e.g. REF-SUP884)'}
                className="h-9 w-52 bg-background border-border text-xs font-mono uppercase rounded-xl"
              />
              <Button
                type="submit"
                size="sm"
                className="h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
              >
                Filter Refer ID
              </Button>
              {activeRefFilter && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setActiveRefFilter('');
                    setFilterRefInput('');
                    void fetchApiVendors('');
                  }}
                  className="h-9 px-3 text-xs font-bold"
                >
                  Clear Filter
                </Button>
              )}
            </form>

            {/* Quick Agent Refer ID Filter Chips */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveRefFilter('');
                  setFilterRefInput('');
                  void fetchApiVendors('');
                }}
                className={cn(
                  'px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all',
                  !activeRefFilter
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-secondary/60 text-foreground border-border hover:border-primary'
                )}
              >
                All Refer IDs ({allLinkedVendors.length})
              </button>
              {availableRefCodes.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    setActiveRefFilter(code);
                    setFilterRefInput(code);
                    void fetchApiVendors(code);
                  }}
                  className={cn(
                    'px-3 py-1.5 rounded-xl text-xs font-mono font-extrabold border transition-all',
                    activeRefFilter === code
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-card text-foreground border-border hover:border-emerald-500'
                  )}
                >
                  {code}
                </button>
              ))}
            </div>

            {/* Vendor Profile Cards Grid */}
            {visibleVendors.length === 0 ? (
              <div className="py-14 text-center space-y-3 border-2 border-dashed border-border rounded-2xl">
                <Store className="w-10 h-10 mx-auto text-muted-foreground" />
                <p className="text-sm font-black uppercase text-foreground">
                  No Vendors Match This Filter
                </p>
                <p className="text-xs text-muted-foreground max-w-md mx-auto">
                  {statusFilter !== 'all'
                    ? 'Sabhi vendors dekhne ke liye Total Vendors card par click karein.'
                    : 'Vendor Profile → Settings me Agent Refer ID enter aur save karte hi vendor ka naam aur poori shop profile yahan live show ho jayegi.'}
                </p>
                {statusFilter !== 'all' ? (
                  <Button
                    type="button"
                    onClick={() => setStatusFilter('all')}
                    className="theme-btn-3d rounded-xl font-extrabold text-xs"
                  >
                    Show All Vendors ({networkStats.totalReferred})
                  </Button>
                ) : (
                  <Button
                    type="button"
                    onClick={() => setHomeScreen('Settings')}
                    className="theme-btn-3d rounded-xl font-extrabold text-xs"
                  >
                    Go to Vendor Profile Settings
                  </Button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {visibleVendors.map((v) => {
                  const photo = v.photoUrl || v.logo || '';
                  const subscribed = isVendorSubscribed(v);
                  const enabled = isVendorEnabled(v);
                  const ver = v.verificationStatus || 'Pending';
                  const fullAddress = formatFullAddress(v);
                  return (
                    <div
                      key={`${v.id}_${v.referralId}`}
                      onClick={() => setSelectedVendor(v)}
                      className="group cursor-pointer rounded-2xl bg-card border-2 border-border hover:border-primary p-4 space-y-3.5 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all"
                    >
                      <div className="flex items-start gap-3">
                        {photo ? (
                          <img
                            src={photo}
                            alt={v.vendorName || v.shopName || 'Vendor'}
                            className="w-12 h-12 rounded-xl object-cover border border-border shrink-0"
                          />
                        ) : (
                          <div
                            className="w-12 h-12 rounded-xl text-white font-black text-sm flex items-center justify-center shrink-0"
                            style={{ background: 'var(--brand-gradient)' }}
                          >
                            {getInitials(v.vendorName || v.shopName)}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[10px] font-black uppercase tracking-wider text-primary flex items-center gap-1">
                                <UserIcon className="w-3 h-3" /> Vendor Name
                              </p>
                              <h3 className="text-sm sm:text-base font-black text-foreground truncate group-hover:text-primary">
                                {v.vendorName || v.shopName || 'Unnamed Vendor'}
                              </h3>
                            </div>
                            <div className="flex flex-col items-end gap-1 shrink-0">
                              <Badge
                                className={cn(
                                  'text-[9px] font-black uppercase border-none',
                                  enabled
                                    ? 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300'
                                    : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                                )}
                              >
                                {enabled ? 'Enabled ✓' : 'Disabled'}
                              </Badge>
                              <Badge
                                className={cn(
                                  'text-[9px] font-black uppercase border-none',
                                  ver === 'Verified'
                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                )}
                              >
                                {ver}
                              </Badge>
                            </div>
                          </div>
                          <p className="text-xs font-bold text-muted-foreground truncate mt-0.5 flex items-center gap-1">
                            <Store className="w-3 h-3 shrink-0 text-primary" />
                            <span>{v.shopName || '—'}</span>
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 mt-2">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 font-mono font-black text-[10px] text-sky-700 dark:text-sky-300">
                              {v.referralId}
                            </span>
                            {v.agentName && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 font-bold text-[10px] text-emerald-700 dark:text-emerald-300">
                                Agent: {v.agentName}
                              </span>
                            )}
                            {v.category && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-secondary text-[10px] font-semibold text-foreground">
                                <Tag className="w-2.5 h-2.5 text-primary" />
                                {v.category}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1.5 text-xs text-muted-foreground border-t border-border pt-3">
                        <div className="flex items-center gap-2">
                          <Smartphone className="w-3.5 h-3.5 text-primary shrink-0" />
                          <span className="font-mono font-semibold text-foreground">
                            {v.mobile || '—'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Mail className="w-3.5 h-3.5 text-primary shrink-0" />
                          <span className="truncate">{v.email || '—'}</span>
                        </div>
                        <div className="flex items-start gap-2">
                          <MapPin className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                          <span className="line-clamp-2">
                            {fullAddress || 'Address not provided'}
                          </span>
                        </div>
                      </div>

                      <div className="rounded-xl bg-secondary/60 border border-border p-2.5 grid grid-cols-3 gap-2 text-center">
                        <div>
                          <p className="text-[9px] font-black uppercase text-muted-foreground">
                            Subscription
                          </p>
                          <p
                            className={cn(
                              'text-[10px] font-black uppercase mt-0.5',
                              subscribed ? 'text-purple-700 dark:text-purple-300' : 'text-foreground'
                            )}
                          >
                            {subscribed ? 'Subscribed' : 'Free'}
                          </p>
                        </div>
                        <div className="border-x border-border px-1">
                          <p className="text-[9px] font-black uppercase text-muted-foreground">
                            Plan
                          </p>
                          <p className="text-[11px] font-bold text-foreground truncate mt-0.5">
                            {v.subscriptionPlan || 'Free'}
                          </p>
                        </div>
                        <div>
                          <p className="text-[9px] font-black uppercase text-muted-foreground">
                            Amount
                          </p>
                          <p className="text-[11px] font-black text-emerald-600 mt-0.5">
                            ₹{Number(v.subscriptionAmount || 0).toLocaleString('en-IN')}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {formatDate(v.registrationDate || v.createdAt)}
                        </span>
                        <span className="inline-flex items-center gap-1 font-extrabold text-primary group-hover:underline">
                          <Eye className="w-3.5 h-3.5" /> View Full Profile
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Fallback Link Footer */}
      <div className="shrink-0 px-4 py-2 bg-secondary/70 border-t border-border text-center text-[11px] font-semibold text-muted-foreground">
        Agar external website yahan embed na ho, to upar{' '}
        <a
          href={
            activeQueryRef
              ? `${JOB_PORTAL_URL}?ref=${encodeURIComponent(activeQueryRef)}`
              : JOB_PORTAL_URL
          }
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary font-extrabold underline"
        >
          Open Full Website (jobconnect-pro.ai.studio)
        </a>{' '}
        par click karein.
      </div>

      {/* Vendor Full Details Popup */}
      <Dialog
        open={Boolean(selectedVendor)}
        onOpenChange={(open) => !open && setSelectedVendor(null)}
      >
        <DialogContent className="bg-card text-card-foreground border-2 border-border rounded-3xl max-w-xl">
          {selectedVendor && (
            <>
              <DialogHeader>
                <DialogTitle className="text-xl font-black text-foreground flex items-center gap-2">
                  <Store className="w-5 h-5 text-primary" />
                  <span>{selectedVendor.vendorName || selectedVendor.shopName}</span>
                </DialogTitle>
                <DialogDescription className="text-xs font-semibold text-muted-foreground">
                  Shop: <span className="text-foreground font-bold">{selectedVendor.shopName || '—'}</span> •
                  Refer ID: <span className="font-mono font-bold text-primary">{selectedVendor.referralId}</span> •
                  Agent: <span className="font-bold text-emerald-700 dark:text-emerald-300">{selectedVendor.agentName || '—'}</span>
                </DialogDescription>
              </DialogHeader>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2">
                <div className="p-3 rounded-xl bg-secondary/60 border border-border">
                  <p className="text-[10px] font-black uppercase text-muted-foreground">Vendor Name</p>
                  <p className="font-bold text-foreground mt-0.5">{selectedVendor.vendorName || '—'}</p>
                </div>
                <div className="p-3 rounded-xl bg-secondary/60 border border-border">
                  <p className="text-[10px] font-black uppercase text-muted-foreground">Shop Name</p>
                  <p className="font-bold text-foreground mt-0.5">{selectedVendor.shopName || '—'}</p>
                </div>
                <div className="p-3 rounded-xl bg-secondary/60 border border-border">
                  <p className="text-[10px] font-black uppercase text-muted-foreground">Mobile Number</p>
                  <p className="font-mono font-bold text-foreground mt-0.5">{selectedVendor.mobile || '—'}</p>
                </div>
                <div className="p-3 rounded-xl bg-secondary/60 border border-border">
                  <p className="text-[10px] font-black uppercase text-muted-foreground">Email Address</p>
                  <p className="font-bold text-foreground break-all mt-0.5">{selectedVendor.email || '—'}</p>
                </div>
                <div className="p-3 rounded-xl bg-secondary/60 border border-border">
                  <p className="text-[10px] font-black uppercase text-muted-foreground">Account Status</p>
                  <p className="font-bold text-foreground mt-0.5">
                    {isVendorEnabled(selectedVendor) ? 'Enabled / Active ✓' : 'Disabled'}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-secondary/60 border border-border">
                  <p className="text-[10px] font-black uppercase text-muted-foreground">Verification &amp; Subscription</p>
                  <p className="font-bold text-foreground mt-0.5 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    {selectedVendor.verificationStatus || 'Pending'} •{' '}
                    {isVendorSubscribed(selectedVendor)
                      ? `${selectedVendor.subscriptionPlan || 'Pro'} (₹${Number(selectedVendor.subscriptionAmount || 0).toLocaleString('en-IN')})`
                      : 'Free'}
                  </p>
                </div>
                <div className="sm:col-span-2 p-3 rounded-xl bg-secondary/60 border border-border">
                  <p className="text-[10px] font-black uppercase text-muted-foreground">Complete Address</p>
                  <p className="font-semibold text-foreground mt-0.5">
                    {formatFullAddress(selectedVendor) || '—'}
                  </p>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
