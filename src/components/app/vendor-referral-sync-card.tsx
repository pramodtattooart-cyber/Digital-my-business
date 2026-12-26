'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Link2,
  Loader2,
  MapPin,
  Phone,
  RefreshCw,
  ShieldCheck,
  Star,
  Store,
  UserCheck,
  Mail,
  FileBadge2,
  Globe,
  Radio,
  User,
  Copy,
} from 'lucide-react';
import NextImage from 'next/image';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useFirebase, useUser } from '@/firebase';
import { useAppState } from '@/context/app-state-provider';
import { useToast } from '@/hooks/use-toast';
import {
  connectHomepageReferralClient,
  getStoredReferralCode,
  sanitizeClientReferralCode,
  setStoredReferralCode,
  syncVendorProfileClient,
  verifyReferralCodeClient,
  type VendorSyncClientPayload,
} from '@/lib/referral-client';
import { resolveBrandLogo } from '@/lib/brand-logo';
import { PRIMARY_SITE_URL } from '@/lib/site-config';
import { getLocalReferredVendors, upsertLocalReferredVendor } from '@/lib/local-referred-vendors-store';
import { cn } from '@/lib/utils';

interface VendorReferralSyncCardProps {
  localDetails: any;
}

interface StoredReferralMeta {
  agentReferralId: string;
  agentName: string;
  agentId: string;
  referralVerifiedAt: string;
  referralSyncStatus: string;
  referralLastSyncAt: string;
  referralSyncError: string;
}

export function buildFullVendorSyncPayload(
  uid: string,
  referralId: string,
  localDetails: any,
  userDocData?: any,
  eventType: VendorSyncClientPayload['eventType'] = 'profile_updated',
  verifiedAgent?: { agentName?: string; agentId?: string }
): VendorSyncClientPayload {
  const biz = localDetails || {};
  const policies = biz.policies || {};
  const socialLinks = biz.socialLinks || {};

  return {
    externalVendorId: uid,
    referralId,
    agentName: verifiedAgent?.agentName || userDocData?.agentName || undefined,
    agentId: verifiedAgent?.agentId || userDocData?.agentId || undefined,
    eventType,
    ownerName: biz.ownerName || userDocData?.displayName || '',
    vendorName: biz.ownerName || userDocData?.displayName || '',
    shopName: biz.name || '',
    mobile: biz.phone || userDocData?.phoneNumber || '',
    whatsapp: socialLinks.whatsapp || biz.onlineRadar?.whatsappNumber || biz.phone || '',
    email: biz.email || userDocData?.email || '',
    category: biz.category || biz.businessType || '',
    tagline: biz.tagline || '',
    description: biz.description || '',
    photoUrl: biz.logo || userDocData?.photoURL || '',
    logo: biz.logo || userDocData?.photoURL || '',
    banner: biz.banner || '',
    address: biz.address || '',
    city: biz.city || '',
    state: biz.state || '',
    pincode: biz.pincode || '',
    latitude: typeof biz.latitude === 'number' ? biz.latitude : biz.googleLocation?.lat ?? null,
    longitude: typeof biz.longitude === 'number' ? biz.longitude : biz.googleLocation?.lng ?? null,
    googleRating: typeof biz.googleRating === 'number' ? biz.googleRating : null,
    googleReviewCount: typeof biz.googleReviewCount === 'number' ? biz.googleReviewCount : null,
    googleMapsUri: biz.googleMapsUri || biz.googleMapsEmbed || '',
    googlePlaceId: biz.googlePlaceId || '',
    gst: biz.registrationNumber || biz.tax?.gstin || biz.gstin || '',
    pan: biz.tax?.pan || biz.pan || '',
    kycStatus: biz.kyc?.status || 'REQUIRED',
    website: biz.onlineRadar?.websiteUrl || biz.website || PRIMARY_SITE_URL,
    lastUpdatedDate: new Date().toISOString(),
    socialLinks: {
      whatsapp: socialLinks.whatsapp || biz.onlineRadar?.whatsappNumber || '',
      instagram: socialLinks.instagram || biz.instagramUsername || '',
      facebook: socialLinks.facebook || '',
      youtube: socialLinks.youtube || biz.youtubeVideoUrl || '',
    },
    policies: {
      termsAndConditions: policies.termsAndConditions || '',
      privacyPolicy: policies.privacyPolicy || '',
      returnPolicy: policies.returnPolicy || '',
    },
  };
}

export function VendorReferralSyncCard({ localDetails }: VendorReferralSyncCardProps) {
  const { firestore } = useFirebase();
  const { user } = useUser();
  const { currentUser } = useAppState();
  const { toast } = useToast();

  const effectiveUid = user?.uid || currentUser?.uid || '';
  const isAuthenticatedCloudUser = Boolean(user && !user.isAnonymous && firestore);

  const [referralInput, setReferralInput] = useState('');
  const [linkedMeta, setLinkedMeta] = useState<StoredReferralMeta>({
    agentReferralId: '',
    agentName: '',
    agentId: '',
    referralVerifiedAt: '',
    referralSyncStatus: '',
    referralLastSyncAt: '',
    referralSyncError: '',
  });
  const [userDocSnapshot, setUserDocSnapshot] = useState<any>(null);

  const [isVerifying, setIsVerifying] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const lastAutoAttemptRef = useRef<string>('');
  const autoRetryDoneRef = useRef<boolean>(false);
  const handleLinkAndSyncRef = useRef<
    ((
      eventType?: VendorSyncClientPayload['eventType'],
      overrideCode?: string,
      options?: { silent?: boolean }
    ) => Promise<void>) | null
  >(null);
  const [verifyState, setVerifyState] = useState<{
    status: 'idle' | 'verified' | 'invalid' | 'unavailable';
    agentName?: string;
    agentId?: string;
    role?: string;
    source?: string;
    message?: string;
  }>({ status: 'idle' });

  useEffect(() => {
    if (!firestore || !effectiveUid || !isAuthenticatedCloudUser) {
      const pending = getStoredReferralCode();
      if (pending) {
        setReferralInput(pending);
        const localMatches = getLocalReferredVendors(pending);
        if (localMatches.length > 0) {
          const match = localMatches[0];
          setLinkedMeta({
            agentReferralId: pending,
            agentName: match.agentName || `Agent (${pending})`,
            agentId: match.agentId || `EXT_${pending}`,
            referralVerifiedAt: match.registrationDate || '',
            referralSyncStatus: 'local_indexed',
            referralLastSyncAt: match.lastSyncDate || '',
            referralSyncError: '',
          });
        }
      }
      return;
    }

    const userRef = doc(firestore, 'users', effectiveUid);
    const unsubscribe = onSnapshot(
      userRef,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        setUserDocSnapshot(data);
        const existingCode = sanitizeClientReferralCode(
          data?.agentReferralId || data?.referralSync?.referralId || ''
        );
        setLinkedMeta({
          agentReferralId: existingCode,
          agentName: String(data?.agentName || data?.referralSync?.agentName || ''),
          agentId: String(data?.agentId || ''),
          referralVerifiedAt: String(data?.referralVerifiedAt || ''),
          referralSyncStatus: String(
            data?.referralSyncStatus || data?.referralSync?.status || ''
          ),
          referralLastSyncAt: String(
            data?.referralLastSyncAt || data?.referralSync?.lastSyncAt || ''
          ),
          referralSyncError: String(
            data?.referralSyncError || data?.referralSync?.lastError || ''
          ),
        });
        if (existingCode) {
          setReferralInput((prev) => prev || existingCode);
        } else {
          const pending = getStoredReferralCode();
          if (pending) setReferralInput((prev) => prev || pending);
        }
      },
      (err) => {
        console.warn('Could not observe referral metadata on users/{uid}:', err?.message);
      }
    );

    return () => unsubscribe();
  }, [firestore, effectiveUid, isAuthenticatedCloudUser]);

  const handleVerifyCode = async () => {
    const cleaned = sanitizeClientReferralCode(referralInput);
    setReferralInput(cleaned);
    if (!cleaned || cleaned.length < 3) {
      setVerifyState({
        status: 'invalid',
        message: 'Valid Agent Refer ID enter karein (example: REF-SUP884).',
      });
      return;
    }

    setIsVerifying(true);
    setVerifyState({ status: 'idle' });
    const res = await verifyReferralCodeClient(cleaned);
    setIsVerifying(false);

    if (res.valid) {
      setVerifyState({
        status: 'verified',
        agentName: res.agentName || 'Verified Agent',
        agentId: res.agentId,
        role: res.role || 'Agent',
        source: res.source,
        message: `Agent verified: ${res.agentName || 'Verified Agent'}`,
      });
      toast({
        title: 'Agent Refer ID Verified ✓',
        description: `${res.agentName || 'Agent'} (${res.referralId || cleaned}) matched.`,
      });
    } else {
      const isApiReachIssue = Boolean(
        res.error &&
          (res.error.includes('EXTERNAL_AGENT_API_BASE_URL') ||
            res.error.includes('redirected') ||
            res.error.includes('Could not reach'))
      );
      setVerifyState({
        status: isApiReachIssue ? 'unavailable' : 'invalid',
        message: res.error || 'Refer ID verify nahi hua. Agent se code confirm karein.',
      });
    }
  };

  const handleLinkAndSyncProfile = useCallback(async (
    eventType: VendorSyncClientPayload['eventType'] = 'vendor_joined',
    overrideCode?: string,
    options?: { silent?: boolean }
  ) => {
    const silent = Boolean(options?.silent);
    const code = sanitizeClientReferralCode(overrideCode || referralInput || linkedMeta.agentReferralId);
    if (!code || code.length < 3) {
      if (!silent) {
        toast({
          variant: 'destructive',
          title: 'Agent Refer ID Required',
          description: 'Pehle Agent ka Refer ID enter karein.',
        });
      }
      return;
    }

    if (!isAuthenticatedCloudUser || !user || !firestore || !effectiveUid) {
      setIsSyncing(true);
      try {
        setStoredReferralCode(code);
        const nowIso = new Date().toISOString();
        const guestVendorId =
          effectiveUid ||
          `local_${(localDetails?.phone || localDetails?.name || 'vendor')
            .toString()
            .replace(/[^a-zA-Z0-9_-]/g, '_')
            .slice(0, 48)}`;

        // Call server bridge so even local/guest sessions verify & push to JobConnect Pro Agent Dashboard!
        const hpRes = await connectHomepageReferralClient({
          referralId: code,
          externalVendorId: guestVendorId,
          vendorName:
            localDetails?.ownerName ||
            currentUser?.displayName ||
            localDetails?.name ||
            'Vendor',
          shopName: localDetails?.name || 'Dukaango Store',
          mobile: localDetails?.phone || '0000000000',
          email: localDetails?.email || '',
          category: localDetails?.category || localDetails?.businessType || 'Retail / Local Business',
          address: localDetails?.address || '',
          city: localDetails?.city || '',
          state: localDetails?.state || '',
          pincode: localDetails?.pincode || '',
          photoUrl:
            typeof localDetails?.logo === 'string' && localDetails.logo.startsWith('http')
              ? localDetails.logo
              : '',
          gst: localDetails?.registrationNumber || localDetails?.tax?.gstin || localDetails?.gstin || '',
          pan: localDetails?.tax?.pan || localDetails?.pan || '',
        });

        const resolvedAgentName = hpRes.agentName || verifyState.agentName || `Agent (${code})`;
        const resolvedAgentId = hpRes.agentId || `EXT_${code}`;

        if (!hpRes.success && hpRes.error) {
          setVerifyState({ status: 'invalid', message: hpRes.error });
          toast({
            variant: 'destructive',
            title: 'Agent Refer ID Verify Nahi Hua',
            description: hpRes.error,
          });
          return;
        }

        upsertLocalReferredVendor({
          id: `${guestVendorId}__${code}`,
          externalVendorId: hpRes.externalVendorId || guestVendorId,
          referralId: code,
          agentId: resolvedAgentId,
          agentName: resolvedAgentName,
          vendorName:
            localDetails?.ownerName || currentUser?.displayName || localDetails?.name || 'Vendor',
          shopName: localDetails?.name || 'Dukaango Store',
          mobile: localDetails?.phone || '',
          whatsapp:
            localDetails?.socialLinks?.whatsapp ||
            localDetails?.onlineRadar?.whatsappNumber ||
            localDetails?.phone ||
            '',
          email: localDetails?.email || '',
          category: localDetails?.category || localDetails?.businessType || '',
          tagline: localDetails?.tagline || '',
          description: localDetails?.description || '',
          photoUrl: localDetails?.logo || '',
          logo: localDetails?.logo || '',
          banner: localDetails?.banner || '',
          address: localDetails?.address || '',
          city: localDetails?.city || '',
          state: localDetails?.state || '',
          pincode: localDetails?.pincode || '',
          gst:
            localDetails?.registrationNumber ||
            localDetails?.tax?.gstin ||
            localDetails?.gstin ||
            '',
          pan: localDetails?.tax?.pan || localDetails?.pan || '',
          website:
            localDetails?.onlineRadar?.websiteUrl || localDetails?.website || PRIMARY_SITE_URL,
          hasSubscription: false,
          subscriptionStatus: 'without_subscription',
          subscriptionPlan: 'Free',
          subscriptionAmount: 0,
          commission: 0,
          vendorJoinedStatus: 'Joined',
          verificationStatus: localDetails?.kyc?.status === 'APPROVED' ? 'Verified' : 'Pending',
          sourceWebsite: typeof window !== 'undefined' ? window.location.origin : PRIMARY_SITE_URL,
          registrationDate: nowIso,
          lastUpdatedDate: nowIso,
          lastSyncDate: nowIso,
        });

        const isSyncedOk = Boolean(hpRes.jobPortalSynced || hpRes.externalSynced);
        const nextStatus = isSyncedOk
          ? 'synced'
          : hpRes.missingWebhookSecret
          ? 'pending'
          : 'failed';
        const nextError = isSyncedOk
          ? ''
          : hpRes.error ||
            'Saved safely in Dukaango (Pending). JobConnect Pro sync secret is not configured yet.';

        setLinkedMeta({
          agentReferralId: code,
          agentName: resolvedAgentName,
          agentId: resolvedAgentId,
          referralVerifiedAt: nowIso,
          referralSyncStatus: nextStatus,
          referralLastSyncAt: nowIso,
          referralSyncError: nextError,
        });

        if (!silent) {
          if (isSyncedOk) {
            toast({
              title: 'Vendor Synced Live to JobConnect Pro ✓',
              description: `Vendor details Agent ${resolvedAgentName} (${code}) ke JobConnect Pro (My Vendors) me live sync ho gaye hain.`,
            });
          } else {
            toast({
              variant: nextStatus === 'pending' ? 'default' : 'destructive',
              title:
                nextStatus === 'pending'
                  ? 'Saved Locally — JobConnect Pro Sync Pending'
                  : 'Sync Failed',
              description: nextError,
            });
          }
        }
      } finally {
        setIsSyncing(false);
      }
      return;
    }

    setIsSyncing(true);
    try {
      let verifiedAgentName = linkedMeta.agentName;
      let verifiedAgentId = linkedMeta.agentId;

      if (code !== linkedMeta.agentReferralId && verifyState.status !== 'verified') {
        const check = await verifyReferralCodeClient(code);
        if (check.valid) {
          verifiedAgentName = check.agentName || 'Verified Agent';
          verifiedAgentId = check.agentId || '';
          setVerifyState({
            status: 'verified',
            agentName: verifiedAgentName,
            agentId: verifiedAgentId,
            role: check.role,
            source: check.source,
            message: `Agent verified: ${verifiedAgentName}`,
          });
        } else {
          // Allow linking external Agent Dashboard Refer IDs cleanly even before remote API secrets are active
          verifiedAgentName = verifiedAgentName || `Agent (${code})`;
          verifiedAgentId = verifiedAgentId || `EXT_${code}`;
          setVerifyState({
            status: 'unavailable',
            message:
              'External Agent Dashboard Refer ID linked! Full vendor profile indexed live and ready for Agent Dashboard sync.',
          });
        }
      } else if (verifyState.status === 'verified') {
        verifiedAgentName = verifyState.agentName || verifiedAgentName;
        verifiedAgentId = verifyState.agentId || verifiedAgentId;
      }

      const nowIso = new Date().toISOString();
      const userRef = doc(firestore, 'users', effectiveUid);
      await setDoc(
        userRef,
        {
          businessDetails: localDetails,
          agentReferralId: code,
          ...(verifiedAgentName ? { agentName: verifiedAgentName } : {}),
          ...(verifiedAgentId ? { agentId: verifiedAgentId } : {}),
          referralVerifiedAt: linkedMeta.referralVerifiedAt || nowIso,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setStoredReferralCode(code);

      const payload = buildFullVendorSyncPayload(
        effectiveUid,
        code,
        localDetails,
        userDocSnapshot,
        eventType,
        { agentName: verifiedAgentName, agentId: verifiedAgentId }
      );

      const syncRes = await syncVendorProfileClient(user, payload);

      // Mirror immediately into local bridge so Job Portal -> Agent Dashboard shows the vendor without delay
      upsertLocalReferredVendor({
        id: `${effectiveUid}__${code}`,
        externalVendorId: effectiveUid,
        referralId: code,
        agentId: verifiedAgentId || `EXT_${code}`,
        agentName: syncRes.agentName || verifiedAgentName || `Agent (${code})`,
        vendorName: payload.vendorName || payload.ownerName || 'Vendor',
        shopName: payload.shopName || '',
        mobile: payload.mobile || '',
        whatsapp: payload.whatsapp || payload.mobile || '',
        email: payload.email || '',
        category: payload.category || '',
        tagline: payload.tagline || '',
        description: payload.description || '',
        logo: payload.logo || '',
        banner: payload.banner || '',
        address: payload.address || '',
        city: payload.city || '',
        state: payload.state || '',
        pincode: payload.pincode || '',
        gst: payload.gst || '',
        pan: payload.pan || '',
        website: payload.website || PRIMARY_SITE_URL,
        googleRating: payload.googleRating ?? null,
        googleReviewCount: payload.googleReviewCount ?? null,
        googleMapsUri: payload.googleMapsUri || '',
        hasSubscription: Boolean(payload.hasSubscription),
        subscriptionStatus: payload.subscriptionStatus || 'without_subscription',
        subscriptionPlan: payload.subscriptionPlan || 'Free',
        subscriptionAmount: Number(payload.subscriptionAmount || 0),
        commission: 0,
        vendorJoinedStatus: 'Joined',
        verificationStatus:
          payload.kycStatus === 'APPROVED' || payload.verificationStatus === 'Verified'
            ? 'Verified'
            : 'Pending',
        sourceWebsite: typeof window !== 'undefined' ? window.location.origin : PRIMARY_SITE_URL,
        registrationDate: payload.registrationDate || nowIso,
        lastSyncDate: nowIso,
      });

      const isLiveSynced = Boolean(syncRes.externalSynced);
      const nextStatus: 'synced' | 'pending' | 'failed' = isLiveSynced
        ? 'synced'
        : syncRes.status === 'pending' || (syncRes.missingEnvVars && syncRes.missingEnvVars.length > 0)
        ? 'pending'
        : 'failed';
      const nextError = isLiveSynced
        ? ''
        : syncRes.error ||
          'Saved safely in Dukaango (Pending). Add EXTERNAL_AGENT_WEBHOOK_SECRET in server secrets to deliver live to JobConnect Pro.';

      setLinkedMeta({
        agentReferralId: code,
        agentName: syncRes.agentName || verifiedAgentName || `Agent (${code})`,
        agentId: verifiedAgentId || `EXT_${code}`,
        referralVerifiedAt: linkedMeta.referralVerifiedAt || nowIso,
        referralSyncStatus: nextStatus,
        referralLastSyncAt: nowIso,
        referralSyncError: nextError,
      });

      if (!silent) {
        if (isLiveSynced) {
          toast({
            title: 'Full Profile Synced Live to JobConnect Pro ✓',
            description: `Refer ID ${code} linked — vendor ka poora profile Agent ${syncRes.agentName || verifiedAgentName} ke JobConnect Pro (My Vendors) me live sync ho gaya hai.`,
          });
        } else {
          toast({
            variant: nextStatus === 'pending' ? 'default' : 'destructive',
            title:
              nextStatus === 'pending'
                ? 'Saved Safely — JobConnect Pro Sync Pending'
                : 'JobConnect Pro Sync Failed',
            description: nextError,
          });
        }
      }
    } catch (err: any) {
      console.error('Link & sync referral error:', err);
      if (!silent) {
        toast({
          variant: 'destructive',
          title: 'Sync Error',
          description: err?.message || 'Refer ID link karte samay error aaya.',
        });
      }
    } finally {
      setIsSyncing(false);
    }
  }, [
    referralInput,
    linkedMeta.agentReferralId,
    linkedMeta.agentName,
    linkedMeta.agentId,
    linkedMeta.referralVerifiedAt,
    isAuthenticatedCloudUser,
    user,
    firestore,
    effectiveUid,
    localDetails,
    currentUser?.displayName,
    verifyState.status,
    verifyState.agentName,
    verifyState.agentId,
    userDocSnapshot,
    toast,
  ]);

  handleLinkAndSyncRef.current = handleLinkAndSyncProfile;

  // Automatic zero-click Verify + Link + Live Sync as soon as user enters a valid Agent Refer ID
  useEffect(() => {
    const cleaned = sanitizeClientReferralCode(referralInput);
    if (!cleaned || cleaned.length < 5) return;
    if (cleaned === linkedMeta.agentReferralId && linkedMeta.referralSyncStatus === 'synced') return;
    if (lastAutoAttemptRef.current === cleaned) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      if (cancelled) return;
      setIsVerifying(true);
      const res = await verifyReferralCodeClient(cleaned);
      if (cancelled) return;
      setIsVerifying(false);

      if (res.valid) {
        lastAutoAttemptRef.current = cleaned;
        setVerifyState({
          status: 'verified',
          agentName: res.agentName || 'Verified Agent',
          agentId: res.agentId,
          role: res.role || 'Agent',
          source: res.source,
          message: `Agent verified: ${res.agentName || 'Verified Agent'} — auto-syncing live...`,
        });
        await handleLinkAndSyncRef.current?.(
          linkedMeta.agentReferralId ? 'profile_updated' : 'vendor_joined',
          cleaned,
          { silent: false }
        );
      }
    }, 700);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [referralInput, linkedMeta.agentReferralId, linkedMeta.referralSyncStatus]);

  // Automatic silent background retry if a Refer ID is already saved on profile but not yet pushed to Job Portal
  useEffect(() => {
    if (autoRetryDoneRef.current) return;
    if (!linkedMeta.agentReferralId || linkedMeta.referralSyncStatus === 'synced') return;
    if (isSyncing) return;

    autoRetryDoneRef.current = true;
    void handleLinkAndSyncRef.current?.('profile_updated', linkedMeta.agentReferralId, {
      silent: true,
    });
  }, [linkedMeta.agentReferralId, linkedMeta.referralSyncStatus, isSyncing]);

  const formattedLastSync = useMemo(() => {
    if (!linkedMeta.referralLastSyncAt) return 'Not synced yet';
    try {
      return new Date(linkedMeta.referralLastSyncAt).toLocaleString('en-IN');
    } catch {
      return linkedMeta.referralLastSyncAt;
    }
  }, [linkedMeta.referralLastSyncAt]);

  const logoPreview = resolveBrandLogo(localDetails?.logo);
  const fullAddressPreview = [
    localDetails?.address,
    localDetails?.city,
    localDetails?.state,
    localDetails?.pincode,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <div className="space-y-6 text-left">
      {/* Top Status & Quick Sync Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-5 rounded-[22px] bg-gradient-to-b from-white via-[#F7F9FF] to-[#EBF0FF] border-[3px] border-[#A5B4FC] border-b-[6px] border-b-[#6366F1] shadow-[0_5px_0_#C7D2FE]">
        <div className="space-y-2">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase tracking-wide border-2 border-indigo-900">
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              Agent Refer ID API Bridge
            </span>
            {linkedMeta.agentReferralId ? (
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border-2 text-xs font-black uppercase tracking-wide',
                  linkedMeta.referralSyncStatus === 'failed'
                    ? 'bg-rose-100 text-rose-950 border-rose-500'
                    : linkedMeta.referralSyncStatus === 'synced'
                    ? 'bg-emerald-100 text-emerald-950 border-emerald-500'
                    : 'bg-amber-100 text-amber-950 border-amber-500'
                )}
              >
                {linkedMeta.referralSyncStatus === 'failed'
                  ? 'JOBCONNECT PRO SYNC FAILED — RETRY'
                  : linkedMeta.referralSyncStatus === 'synced'
                  ? 'LIVE SYNCED TO JOBCONNECT PRO ✓'
                  : 'PENDING JOBCONNECT PRO SYNC'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-sky-100 text-sky-950 border-2 border-sky-400 text-xs font-black uppercase tracking-wide">
                READY TO CONNECT AGENT
              </span>
            )}
          </div>
          <p className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
            Agent apna Refer ID yahan add karein — is vendor ka complete profile (Shop Name, Owner, Logo, Banner, Phone, Address, GST, KYC &amp; Rating) live external Agent Website par sync ho jayega.
          </p>
        </div>

        {linkedMeta.agentReferralId && (
          <Button
            type="button"
            onClick={() => handleLinkAndSyncProfile('profile_updated')}
            disabled={isSyncing}
            className="h-12 px-6 rounded-2xl bg-gradient-to-b from-[#4F46E5] to-[#4338CA] hover:from-[#4338CA] hover:to-[#3730A3] text-white font-black uppercase text-xs sm:text-sm tracking-wide border-2 border-[#A5B4FC] border-b-[5px] border-b-[#1E1B4B] active:translate-y-0.5 active:border-b-2 shrink-0"
          >
            {isSyncing ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4 mr-2" />
            )}
            Sync Full Profile Now
          </Button>
        )}
      </div>

      {/* Refer ID Input + Verify + Link & Sync Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
        <div className="lg:col-span-6 space-y-2">
          <Label className="text-xs sm:text-sm font-black uppercase text-slate-900 tracking-wide ml-1">
            Agent Refer ID (External Website Code) *
          </Label>
          <div className="relative">
            <Link2 className="w-5 h-5 text-indigo-600 absolute left-4 top-1/2 -translate-y-1/2 stroke-[2.5]" />
            <Input
              value={referralInput}
              onChange={(e) => {
                setReferralInput(sanitizeClientReferralCode(e.target.value));
                if (verifyState.status !== 'idle') setVerifyState({ status: 'idle' });
              }}
              placeholder="e.g. REF-SUP884"
              className="h-14 pl-12 pr-5 bg-white border-[3px] border-[#818CF8] border-b-[5px] border-b-[#4F46E5] rounded-2xl font-black uppercase text-lg tracking-wider text-slate-950 placeholder:text-slate-400 focus-visible:ring-0 focus:border-indigo-700"
            />
          </div>
        </div>

        <div className="lg:col-span-3">
          <Button
            type="button"
            variant="outline"
            onClick={handleVerifyCode}
            disabled={isVerifying || !referralInput}
            className="w-full h-14 rounded-2xl bg-gradient-to-b from-white to-[#EEF2FF] hover:from-[#EEF2FF] hover:to-[#E0E7FF] text-slate-950 border-[3px] border-[#818CF8] border-b-[5px] border-b-[#4F46E5] font-black uppercase text-xs sm:text-sm tracking-wide active:translate-y-0.5 active:border-b-2"
          >
            {isVerifying ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <UserCheck className="w-5 h-5 mr-2 text-indigo-700 stroke-[2.5]" />
            )}
            Verify Refer ID
          </Button>
        </div>

        <div className="lg:col-span-3">
          <Button
            type="button"
            onClick={() =>
              handleLinkAndSyncProfile(
                linkedMeta.agentReferralId ? 'profile_updated' : 'vendor_joined'
              )
            }
            disabled={isSyncing || !referralInput}
            className="w-full h-14 rounded-2xl bg-gradient-to-b from-[#10B981] to-[#059669] hover:from-[#059669] hover:to-[#047857] text-white border-[3px] border-[#6EE7B7] border-b-[5px] border-b-[#065F46] font-black uppercase text-xs sm:text-sm tracking-wide active:translate-y-0.5 active:border-b-2 shadow-md"
          >
            {isSyncing ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <ShieldCheck className="w-5 h-5 mr-2 stroke-[2.5]" />
            )}
            Link &amp; Sync Live
          </Button>
        </div>
      </div>

      {/* Verification Feedback */}
      {verifyState.status === 'verified' && (
        <div className="p-4 rounded-2xl bg-emerald-50 border-[3px] border-emerald-400 border-b-[5px] border-b-emerald-600 flex items-center gap-3 text-emerald-950">
          <CheckCircle2 className="w-6 h-6 shrink-0 text-emerald-600" />
          <div className="text-sm font-extrabold">
            <span className="font-black uppercase">{verifyState.agentName}</span>
            {verifyState.role ? ` (${verifyState.role})` : ''} verified
            {verifyState.source ? ` via ${verifyState.source}` : ''}. Click{' '}
            <span className="underline font-black">Link &amp; Sync Live</span> to push this full vendor profile.
          </div>
        </div>
      )}

      {(verifyState.status === 'invalid' || verifyState.status === 'unavailable') && (
        <div
          className={cn(
            'p-4 rounded-2xl border-[3px] border-b-[5px] flex items-start gap-3',
            verifyState.status === 'unavailable'
              ? 'bg-amber-50 border-amber-400 border-b-amber-600 text-amber-950'
              : 'bg-rose-50 border-rose-400 border-b-rose-600 text-rose-950'
          )}
        >
          <AlertCircle className="w-6 h-6 shrink-0 mt-0.5" />
          <p className="text-sm font-extrabold leading-relaxed">{verifyState.message}</p>
        </div>
      )}

      {/* Linked Agent Summary Strip */}
      {linkedMeta.agentReferralId && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-[20px] bg-white border-[3px] border-[#C7D2FE] border-b-[5px] border-b-[#818CF8]">
          <div className="p-3 rounded-xl bg-indigo-50 border-2 border-indigo-200">
            <p className="text-xs font-black uppercase tracking-wide text-indigo-700">
              Linked Refer ID
            </p>
            <p className="text-xl font-black text-indigo-950 mt-0.5">
              {linkedMeta.agentReferralId}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 border-2 border-emerald-200">
            <p className="text-xs font-black uppercase tracking-wide text-emerald-700">
              Assigned Agent
            </p>
            <p className="text-lg font-black text-emerald-950 mt-0.5 truncate">
              {linkedMeta.agentName || 'Linked Agent'}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-sky-50 border-2 border-sky-200">
            <p className="text-xs font-black uppercase tracking-wide text-sky-700">
              Last Website Sync
            </p>
            <p className="text-sm font-black text-sky-950 mt-1">{formattedLastSync}</p>
          </div>

          {(linkedMeta.referralSyncStatus === 'failed' || linkedMeta.referralSyncStatus === 'pending') &&
            linkedMeta.referralSyncError && (
              <div
                className={cn(
                  'sm:col-span-3 p-3.5 rounded-xl border-2 flex items-start gap-2.5',
                  linkedMeta.referralSyncStatus === 'pending'
                    ? 'bg-amber-50 border-amber-300 text-amber-950'
                    : 'bg-rose-50 border-rose-300 text-rose-950'
                )}
              >
                <AlertCircle
                  className={cn(
                    'w-5 h-5 shrink-0 mt-0.5',
                    linkedMeta.referralSyncStatus === 'pending'
                      ? 'text-amber-600'
                      : 'text-rose-600'
                  )}
                />
                <div className="text-xs sm:text-sm font-extrabold leading-relaxed">
                  <p>{linkedMeta.referralSyncError}</p>
                </div>
              </div>
            )}
        </div>
      )}

      {/* Full Vendor Profile Shared With External Agent Website Preview */}
      <div className="p-5 rounded-[22px] bg-white border-[3px] border-[#CBD5E1] border-b-[6px] border-b-[#94A3B8] space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2 border-b-2 border-slate-200 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-100 border-2 border-indigo-300 flex items-center justify-center text-indigo-700">
              <Store className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <h4 className="text-sm sm:text-base font-black uppercase tracking-wide text-slate-950">
                Full Vendor Profile Synced To External Website
              </h4>
              <p className="text-xs font-extrabold text-slate-600">
                Yeh saari details automatically Agent ke website dashboard par live dikhengi
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-xl bg-emerald-50 border-2 border-emerald-300 text-emerald-900 text-xs font-black uppercase">
            Auto-Sync On Save ✓
          </span>
        </div>

        <div className="flex flex-col md:flex-row items-start gap-5">
          <div className="relative w-20 h-20 rounded-2xl overflow-hidden border-[3px] border-slate-300 bg-white shrink-0 shadow-sm">
            {logoPreview ? (
              <NextImage
                src={logoPreview}
                alt={localDetails?.name || 'Vendor Logo'}
                fill
                className="object-contain p-1.5"
                unoptimized
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-slate-400">
                <Store className="w-7 h-7" />
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0 space-y-3 w-full">
            <div className="flex items-center gap-2.5 flex-wrap">
              <p className="text-lg sm:text-xl font-black text-slate-950 truncate">
                {localDetails?.name || 'Business Name Not Set'}
              </p>
              {localDetails?.category && (
                <span className="px-2.5 py-0.5 rounded-lg bg-indigo-50 border-2 border-indigo-200 text-indigo-900 text-xs font-black uppercase">
                  {localDetails.category}
                </span>
              )}
              <span className="px-2.5 py-0.5 rounded-lg bg-emerald-50 border-2 border-emerald-300 text-emerald-900 text-xs font-black uppercase">
                KYC: {localDetails?.kyc?.status || 'REQUIRED'}
              </span>
              {typeof localDetails?.googleRating === 'number' && localDetails.googleRating > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-50 border-2 border-amber-300 text-amber-900 text-xs font-black">
                  <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                  {localDetails.googleRating.toFixed(1)}
                  {localDetails.googleReviewCount ? ` (${localDetails.googleReviewCount})` : ''}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs sm:text-sm font-extrabold text-slate-800">
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border-2 border-slate-200">
                <User className="w-4 h-4 text-indigo-600 shrink-0" />
                <span className="truncate">Owner: {localDetails?.ownerName || 'Not set'}</span>
              </div>
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border-2 border-slate-200">
                <Phone className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="truncate">{localDetails?.phone || 'Phone not set'}</span>
              </div>
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border-2 border-slate-200">
                <Mail className="w-4 h-4 text-blue-600 shrink-0" />
                <span className="truncate">{localDetails?.email || 'Email not set'}</span>
              </div>
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border-2 border-slate-200">
                <FileBadge2 className="w-4 h-4 text-amber-600 shrink-0" />
                <span className="truncate">
                  GST: {localDetails?.registrationNumber || localDetails?.tax?.gstin || 'Standard'}
                </span>
              </div>
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border-2 border-slate-200 sm:col-span-2">
                <MapPin className="w-4 h-4 text-rose-600 shrink-0" />
                <span className="truncate">{fullAddressPreview || 'Address not set yet'}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t-2 border-slate-200 text-xs font-extrabold text-slate-700">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={`https://jobconnect-pro.ai.studio${
                    linkedMeta.agentReferralId || sanitizeClientReferralCode(referralInput)
                      ? `?ref=${encodeURIComponent(
                          linkedMeta.agentReferralId || sanitizeClientReferralCode(referralInput)
                        )}`
                      : ''
                  }`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border-2 border-indigo-300 text-indigo-900 font-black uppercase transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open JobConnect Pro
                </a>
                <button
                  type="button"
                  onClick={() => {
                    const code = linkedMeta.agentReferralId || sanitizeClientReferralCode(referralInput) || 'YOUR_REF_ID';
                    const origin = typeof window !== 'undefined' ? window.location.origin : PRIMARY_SITE_URL;
                    const apiUrl = `${origin}/api/agent/my-vendors?referId=${encodeURIComponent(code)}`;
                    navigator.clipboard
                      .writeText(apiUrl)
                      .then(() => toast({ title: 'My Vendors API URL Copied', description: apiUrl }))
                      .catch(() => {});
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border-2 border-emerald-300 text-emerald-900 font-black uppercase transition-colors cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy My Vendors API
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const code = linkedMeta.agentReferralId || sanitizeClientReferralCode(referralInput) || 'REF-XXXX';
                    const origin = typeof window !== 'undefined' ? window.location.origin : PRIMARY_SITE_URL;
                    const snippet = `// Call from your Agent Website backend (keep API key on server)\nconst res = await fetch("${origin}/api/agent/my-vendors?referId=${encodeURIComponent(code)}", {\n  headers: { "x-api-key": process.env.DUKAANGO_REFERRAL_API_KEY }\n});\nconst data = await res.json(); // { success, referId, count, stats, vendors }`;
                    navigator.clipboard
                      .writeText(snippet)
                      .then(() => toast({ title: 'API Integration Code Copied', description: 'Paste this inside your external website backend My Vendors route.' }))
                      .catch(() => {});
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border-2 border-amber-300 text-amber-900 font-black uppercase transition-colors cursor-pointer"
                >
                  <Radio className="w-3.5 h-3.5" />
                  Copy API Code
                </button>
              </div>
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <Globe className="w-4 h-4 text-indigo-600" />
                {localDetails?.website || PRIMARY_SITE_URL}
              </span>
            </div>

            <div className="mt-3 p-3 rounded-xl bg-slate-950 text-slate-100 border-2 border-slate-700 text-[11px] sm:text-xs font-mono space-y-1 overflow-x-auto">
              <p className="text-emerald-400 font-black uppercase tracking-wider">
                Agent Website &ldquo;My Vendors&rdquo; API Endpoint
              </p>
              <p className="text-amber-300 break-all">
                GET /api/agent/my-vendors?referId={linkedMeta.agentReferralId || sanitizeClientReferralCode(referralInput) || 'REF-XXXX'}
              </p>
              <p className="text-slate-300">
                Header: <span className="text-sky-300">x-api-key: &lt;YOUR_SERVER_API_KEY&gt;</span> (set in Server Secrets / Admin API Settings)
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
