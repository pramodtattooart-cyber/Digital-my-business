'use client';

import React, { useEffect, useMemo, useState } from 'react';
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
} from 'lucide-react';
import NextImage from 'next/image';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useFirebase, useUser } from '@/firebase';
import { useAppState } from '@/context/app-state-provider';
import { useToast } from '@/hooks/use-toast';
import {
  getStoredReferralCode,
  sanitizeClientReferralCode,
  setStoredReferralCode,
  syncVendorProfileClient,
  verifyReferralCodeClient,
  type VendorSyncClientPayload,
} from '@/lib/referral-client';
import { resolveBrandLogo } from '@/lib/brand-logo';
import { PRIMARY_SITE_URL } from '@/lib/site-config';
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

  return {
    externalVendorId: uid,
    referralId,
    agentName: verifiedAgent?.agentName || userDocData?.agentName || undefined,
    agentId: verifiedAgent?.agentId || userDocData?.agentId || undefined,
    eventType,
    vendorName: biz.ownerName || userDocData?.displayName || '',
    shopName: biz.name || '',
    mobile: biz.phone || userDocData?.phoneNumber || '',
    whatsapp: biz.socialLinks?.whatsapp || biz.phone || '',
    email: biz.email || userDocData?.email || '',
    category: biz.category || biz.businessType || '',
    tagline: biz.tagline || '',
    description: biz.description || '',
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
    googleMapsUri: biz.googleMapsUri || '',
    googlePlaceId: biz.googlePlaceId || '',
    gst: biz.tax?.gstin || biz.gstin || '',
    pan: biz.tax?.pan || biz.pan || '',
    website: biz.website || PRIMARY_SITE_URL,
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
      if (pending) setReferralInput(pending);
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
        message: 'Valid Agent Referral ID enter karein (example: REF-SUP884).',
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
        title: 'Agent Referral ID Verified',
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
        message: res.error || 'Referral ID verify nahi hua. Agent se code confirm karein.',
      });
    }
  };

  const handleLinkAndSyncProfile = async (
    eventType: VendorSyncClientPayload['eventType'] = 'vendor_joined'
  ) => {
    const code = sanitizeClientReferralCode(referralInput || linkedMeta.agentReferralId);
    if (!code || code.length < 3) {
      toast({
        variant: 'destructive',
        title: 'Referral ID Required',
        description: 'Pehle Agent ka Referral ID enter karein.',
      });
      return;
    }

    if (!isAuthenticatedCloudUser || !user || !firestore || !effectiveUid) {
      setStoredReferralCode(code);
      toast({
        variant: 'destructive',
        title: 'Account Login Required',
        description:
          'Profile ko external Agent Dashboard par sync karne ke liye apne Gmail / Mobile / Email account se login karein.',
      });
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
          const isApiReachIssue = Boolean(
            check.error &&
              (check.error.includes('EXTERNAL_AGENT_API_BASE_URL') ||
                check.error.includes('redirected') ||
                check.error.includes('Could not reach'))
          );
          if (!isApiReachIssue) {
            setVerifyState({
              status: 'invalid',
              message: check.error || 'Invalid Referral ID.',
            });
            setIsSyncing(false);
            toast({
              variant: 'destructive',
              title: 'Invalid Referral ID',
              description: check.error || 'Yeh Referral ID Agent Dashboard par nahi mila.',
            });
            return;
          }
          setVerifyState({
            status: 'unavailable',
            message: check.error,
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

      if (syncRes.externalSynced || syncRes.success) {
        toast({
          title: 'Full Profile Synced to Agent Dashboard',
          description: `Referral ID ${code} linked and complete business profile synced.`,
        });
      } else if (syncRes.status === 'pending_external_config') {
        toast({
          title: 'Referral ID Saved on Profile',
          description:
            'Referral ID link ho gaya hai. External Agent Dashboard API secrets set hote hi profile live sync ho jayegi.',
        });
      } else {
        toast({
          variant: 'destructive',
          title: 'Profile Sync Pending',
          description: syncRes.error || 'External Agent Dashboard API response nahi mila.',
        });
      }
    } catch (err: any) {
      console.error('Link & sync referral error:', err);
      toast({
        variant: 'destructive',
        title: 'Sync Error',
        description: err?.message || 'Referral link karte samay error aaya.',
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const formattedLastSync = useMemo(() => {
    if (!linkedMeta.referralLastSyncAt) return 'Not synced yet';
    try {
      return new Date(linkedMeta.referralLastSyncAt).toLocaleString();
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
    <div className="space-y-8 text-left">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-6 rounded-3xl bg-indigo-600/5 border-4 border-black/15 dark:border-white/10">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5 flex-wrap">
            <Badge className="bg-indigo-600 text-white border-none text-[10px] font-black uppercase tracking-wider px-3 py-1">
              Cross-Website Agent Bridge
            </Badge>
            {linkedMeta.agentReferralId && (
              <Badge
                className={cn(
                  'border-none text-[10px] font-black uppercase tracking-wider px-3 py-1',
                  linkedMeta.referralSyncStatus === 'synced'
                    ? 'bg-emerald-600 text-white'
                    : linkedMeta.referralSyncStatus === 'failed'
                    ? 'bg-red-600 text-white'
                    : 'bg-amber-500 text-black'
                )}
              >
                {linkedMeta.referralSyncStatus === 'synced'
                  ? 'Synced to Agent Dashboard'
                  : linkedMeta.referralSyncStatus === 'failed'
                  ? 'Sync Failed'
                  : 'Linked — Awaiting External API'}
              </Badge>
            )}
          </div>
          <p className="text-sm font-bold text-foreground">
            Agent ka Referral ID yahan add karein — aapka complete vendor profile (Logo, Poster, Name, Contact, Address, Map & Rating) seedhe external Agent Dashboard par live dikh jayega.
          </p>
        </div>

        {linkedMeta.agentReferralId && (
          <Button
            type="button"
            onClick={() => handleLinkAndSyncProfile('profile_updated')}
            disabled={isSyncing}
            className="h-12 px-6 bg-black text-white dark:bg-white dark:text-black font-black uppercase text-xs rounded-2xl shrink-0"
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
        <div className="lg:col-span-6 space-y-2.5">
          <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">
            Agent Referral ID (From External Agent Website)
          </Label>
          <div className="relative">
            <Link2 className="w-5 h-5 text-indigo-500 absolute left-4 top-1/2 -translate-y-1/2" />
            <Input
              value={referralInput}
              onChange={(e) => {
                setReferralInput(sanitizeClientReferralCode(e.target.value));
                if (verifyState.status !== 'idle') setVerifyState({ status: 'idle' });
              }}
              placeholder="e.g. REF-SUP884"
              className="h-16 pl-12 pr-6 bg-black/5 dark:bg-black/40 border-4 border-black rounded-2xl font-black uppercase text-lg tracking-wider focus-visible:ring-0 focus:border-indigo-600"
            />
          </div>
        </div>

        <div className="lg:col-span-3">
          <Button
            type="button"
            variant="outline"
            onClick={handleVerifyCode}
            disabled={isVerifying || !referralInput}
            className="w-full h-16 border-4 border-black rounded-2xl font-black uppercase text-xs tracking-wider"
          >
            {isVerifying ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <UserCheck className="w-4 h-4 mr-2 text-indigo-600" />
            )}
            Verify ID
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
            className="w-full h-16 bg-indigo-600 hover:bg-indigo-700 text-white border-b-6 border-indigo-950 active:border-b-0 rounded-2xl font-black uppercase text-xs tracking-wider"
          >
            {isSyncing ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <ShieldCheck className="w-4 h-4 mr-2" />
            )}
            Link &amp; Sync Profile
          </Button>
        </div>
      </div>

      {verifyState.status === 'verified' && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border-2 border-emerald-500/40 flex items-center gap-3 text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <div className="text-xs font-bold">
            <span className="font-black uppercase">{verifyState.agentName}</span>
            {verifyState.role ? ` (${verifyState.role})` : ''} verified
            {verifyState.source ? ` via ${verifyState.source}` : ''}. Click{' '}
            <span className="underline">Link &amp; Sync Profile</span> to publish your full vendor profile.
          </div>
        </div>
      )}

      {(verifyState.status === 'invalid' || verifyState.status === 'unavailable') && (
        <div
          className={cn(
            'p-4 rounded-2xl border-2 flex items-start gap-3',
            verifyState.status === 'unavailable'
              ? 'bg-amber-500/10 border-amber-500/40 text-amber-800 dark:text-amber-300'
              : 'bg-red-500/10 border-red-500/40 text-red-700 dark:text-red-400'
          )}
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <p className="text-xs font-bold leading-relaxed">{verifyState.message}</p>
        </div>
      )}

      {linkedMeta.agentReferralId && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-5 rounded-3xl bg-black/5 dark:bg-black/40 border-2 border-black/15">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
              Linked Referral ID
            </p>
            <p className="text-lg font-black text-indigo-600 dark:text-indigo-400">
              {linkedMeta.agentReferralId}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
              Assigned Agent
            </p>
            <p className="text-base font-black text-foreground">
              {linkedMeta.agentName || 'Linked Agent'}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
              Last Profile Sync
            </p>
            <p className="text-xs font-bold text-foreground mt-1">{formattedLastSync}</p>
          </div>

          {linkedMeta.referralSyncError && linkedMeta.referralSyncStatus !== 'synced' && (
            <div className="md:col-span-3 pt-3 border-t border-black/10 dark:border-white/10 flex items-start gap-2.5 text-amber-700 dark:text-amber-400">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <p className="text-xs font-semibold leading-relaxed">{linkedMeta.referralSyncError}</p>
            </div>
          )}
        </div>
      )}

      <div className="p-6 rounded-3xl border-4 border-black/15 dark:border-white/10 bg-white dark:bg-black/30 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Store className="w-4 h-4 text-indigo-600" />
            <h4 className="text-xs font-black uppercase tracking-widest text-foreground">
              Vendor Profile Shared With External Agent Dashboard
            </h4>
          </div>
          <span className="text-[10px] font-bold text-muted-foreground">
            Auto-syncs on every Settings save
          </span>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
          <div className="relative w-16 h-16 rounded-2xl overflow-hidden border-2 border-black/15 bg-white shrink-0">
            {logoPreview ? (
              <NextImage
                src={logoPreview}
                alt={localDetails?.name || 'Vendor Logo'}
                fill
                className="object-contain p-1.5"
                unoptimized
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                <Store className="w-6 h-6" />
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <p className="text-base font-black text-foreground truncate">
                {localDetails?.name || 'Business Name Not Set'}
              </p>
              {localDetails?.category && (
                <Badge variant="outline" className="text-[10px] font-bold uppercase">
                  {localDetails.category}
                </Badge>
              )}
              {typeof localDetails?.googleRating === 'number' && localDetails.googleRating > 0 && (
                <Badge className="bg-amber-500/15 text-amber-600 dark:text-amber-400 border-none text-[10px] font-black">
                  <Star className="w-3 h-3 mr-1 fill-current" />
                  {localDetails.googleRating.toFixed(1)}
                  {localDetails.googleReviewCount ? ` (${localDetails.googleReviewCount})` : ''}
                </Badge>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground font-medium">
              {localDetails?.phone && (
                <span className="inline-flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5" /> {localDetails.phone}
                </span>
              )}
              {fullAddressPreview && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" /> {fullAddressPreview}
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <ExternalLink className="w-3.5 h-3.5" /> {localDetails?.website || PRIMARY_SITE_URL}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
