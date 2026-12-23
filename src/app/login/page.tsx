'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  getRedirectResult,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  inMemoryPersistence,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut,
} from 'firebase/auth';
import { doc, serverTimestamp, setDoc, getDoc } from 'firebase/firestore';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  Headphones,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Mail,
  PenLine,
  Phone,
  Plus,
  Shield,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store,
  User,
  UserPlus,
  X,
  Zap,
} from 'lucide-react';
import { useAuth, useFirebase, useUser } from '@/firebase';
import { useAppState } from '@/context/app-state-provider';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { OFFICIAL_BRAND_LOGO } from '@/lib/brand-logo';
import {
  findLocalAccount,
  isDomainOrProviderAuthError,
  listLocalAccounts,
  lockLocalAccountReferral,
  loginLocalAccount,
  registerLocalAccount,
  resetLocalAccountPassword,
  type LocalVendorAccount,
} from '@/lib/domain-free-auth';
import {
  captureReferralFromUrl,
  clearStoredReferralCode,
  connectHomepageReferralClient,
  fetchVendorApiPublicSettings,
  sanitizeClientReferralCode,
  setStoredReferralCode,
  syncVendorProfileClient,
  verifyReferralCodeClient,
  type ReferralVerifyResponse,
} from '@/lib/referral-client';
import { upsertLocalReferredVendor } from '@/lib/local-referred-vendors-store';
import {
  GOOGLE_AUTH_STAGE_LABELS,
  signInWithGoogleOneClick,
  type GoogleAuthStage,
} from '@/lib/google-auth-client';
import {
  GoogleSignInButton,
  OfficialGoogleLogo,
} from '@/components/auth/google-signin-button';

type MainAuthMode = 'signup' | 'login' | 'forgot';
type SignUpSubView = 'choose' | 'manual' | 'mobile';
type LoginMethod = 'email' | 'mobile';
type ScreenView = 'auth' | 'profile';

interface ActiveVendorSummary {
  uid: string;
  name: string;
  ownerName: string;
  type: string;
  email: string;
  mobile: string;
  photoURL: string;
  avatar: string;
  referralId: string;
  referralAgentName: string;
  referralLocked: boolean;
  isCloudAccount: boolean;
}

const BUSINESS_TYPES = [
  'Retail / Product Store',
  'Service Sector / Salon',
  'Multi-Branch Vendor',
  'Wholesale / Distributor',
  'Freelancer / Studio',
];

const LEFT_FEATURES = [
  'Create Bills & Invoices',
  'Manage Clients & Bookings',
  'Track Reports & Analytics',
  'Live Shop & Catalog',
  'Wallet & Finance',
  'Much More...',
];

function formatPhoneToE164(raw: string): string | null {
  const trimmed = raw.trim().replace(/[\s\-()]/g, '');
  if (!trimmed) return null;
  if (trimmed.startsWith('+')) {
    const digits = trimmed.slice(1).replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 15) return null;
    return `+${digits}`;
  }
  let digits = trimmed.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  else if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length !== 10) return null;
  return `+91${digits}`;
}

function mobileToAuthEmail(e164Phone: string): string {
  const digits = e164Phone.replace(/\D/g, '');
  return `${digits}@mobile.digitalmybusiness.app`;
}

function getInitials(label: string): string {
  const cleaned = (label || 'DG').replace(/[^a-zA-Z\s]/g, ' ').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return cleaned.slice(0, 2).toUpperCase() || 'DG';
}

function deriveNameFromEmail(email: string): string {
  const localPart = (email.split('@')[0] || 'Vendor').replace(/[._-]+/g, ' ');
  const titled = localPart
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(' ');
  return titled || 'DukaanGo Vendor';
}

function GoogleMark({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

function DukaanGoBrandMark() {
  return (
    <svg viewBox="0 0 64 64" className="h-14 w-14 shrink-0" aria-hidden="true">
      <defs>
        <linearGradient id="dgBagGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fde047" />
          <stop offset="55%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#ea580c" />
        </linearGradient>
        <linearGradient id="dgBagBlue" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#1d4ed8" />
        </linearGradient>
      </defs>
      <path
        d="M22 20v-4a10 10 0 0 1 20 0v4"
        fill="none"
        stroke="#ffffff"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      <path
        d="M14 20h21c12.5 0 21 8 21 20s-8.5 20-21 20H12c-3 0-5.2-2.5-4.7-5.5L11 24.5C11.4 21.9 12.5 20 14 20z"
        fill="url(#dgBagGold)"
      />
      <path
        d="M22 28h12.5c7.2 0 12 4.7 12 12s-4.8 12-12 12H20.5c-1.8 0-3.1-1.5-2.8-3.3l2.6-18.3c.2-1.4 1-2.4 1.7-2.4z"
        fill="url(#dgBagBlue)"
      />
      <path
        d="M26 35h7.5c3.4 0 5.5 2.1 5.5 5s-2.1 5-5.5 5H24.8l1.2-10z"
        fill="#ffffff"
      />
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const auth = useAuth();
  const { firestore } = useFirebase();
  const { user, isUserLoading } = useUser();
  const {
    isGuestMode,
    setIsGuestMode,
    guestProfile,
    setGuestProfile,
    businessDetails,
  } = useAppState();

  const [isMounted, setIsMounted] = useState(false);
  const [screenView, setScreenView] = useState<ScreenView>('auth');
  const [mainMode, setMainMode] = useState<MainAuthMode>('signup');
  const [signUpSubView, setSignUpSubView] = useState<SignUpSubView>('choose');
  const [loginMethod, setLoginMethod] = useState<LoginMethod>('email');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Form fields
  const [vendorName, setVendorName] = useState('');
  const [businessType, setBusinessType] = useState(BUSINESS_TYPES[0]);
  const [emailInput, setEmailInput] = useState('');
  const [mobileInput, setMobileInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [referralInput, setReferralInput] = useState('');

  // Mobile OTP state (clean 2-step flow)
  const [otpSentCode, setOtpSentCode] = useState<string | null>(null);
  const [otpInput, setOtpInput] = useState('');

  // Referral verification state
  const [verifiedAgent, setVerifiedAgent] = useState<ReferralVerifyResponse | null>(null);
  const [referralError, setReferralError] = useState<string | null>(null);
  const [isVerifyingReferral, setIsVerifyingReferral] = useState(false);
  const [referralIdRequired, setReferralIdRequired] = useState(false);

  // Profile referral lock input
  const [profileRefInput, setProfileRefInput] = useState('');
  const [isSavingProfileRef, setIsSavingProfileRef] = useState(false);

  // Saved local vendor accounts (used by manual/mobile flows)
  const [savedLocalAccounts, setSavedLocalAccounts] = useState<LocalVendorAccount[]>([]);

  // Real Google OAuth progress & inline error state
  const [googleAuthStage, setGoogleAuthStage] = useState<GoogleAuthStage>('idle');
  const [googleAuthError, setGoogleAuthError] = useState<{
    code: string;
    message: string;
    unauthorizedHost?: string;
  } | null>(null);

  // Policy modal
  const [policyModal, setPolicyModal] = useState<'terms' | 'privacy' | null>(null);

  // Active vendor state
  const [activeVendor, setActiveVendor] = useState<ActiveVendorSummary>({
    uid: '',
    name: 'DukaanGo Vendor',
    ownerName: 'Vendor Owner',
    type: BUSINESS_TYPES[0],
    email: '',
    mobile: '',
    photoURL: '',
    avatar: 'DG',
    referralId: '',
    referralAgentName: '',
    referralLocked: false,
    isCloudAccount: false,
  });

  const refreshSavedLocalAccounts = useCallback(() => {
    setSavedLocalAccounts(listLocalAccounts());
  }, []);

  const ensurePersistence = useCallback(async () => {
    if (!auth) return;
    try {
      await setPersistence(auth, browserLocalPersistence);
    } catch {
      try {
        await setPersistence(auth, browserSessionPersistence);
      } catch {
        await setPersistence(auth, inMemoryPersistence).catch(() => {});
      }
    }
  }, [auth]);

  const verifyAgentReferral = useCallback(
    async (rawCode: string, silent = false): Promise<ReferralVerifyResponse | null> => {
      const cleaned = sanitizeClientReferralCode(rawCode);
      setReferralInput(cleaned);
      setReferralError(null);

      if (!cleaned) {
        setVerifiedAgent(null);
        clearStoredReferralCode();
        return null;
      }

      setIsVerifyingReferral(true);
      try {
        const res = await verifyReferralCodeClient(cleaned);
        if (res.valid) {
          setVerifiedAgent(res);
          setReferralError(null);
          setStoredReferralCode(res.referralId || cleaned);
          if (!silent) {
            toast({
              title: 'Referral ID Verified',
              description: `Agent: ${res.agentName || res.referralId}`,
            });
          }
          return res;
        }
        setVerifiedAgent(null);
        const errText = res.error || 'Referral ID could not be verified.';
        setReferralError(errText);
        if (!silent) {
          toast({
            variant: 'destructive',
            title: 'Invalid Referral ID',
            description: errText,
          });
        }
        return res;
      } finally {
        setIsVerifyingReferral(false);
      }
    },
    [toast]
  );

  // Create or safely merge real Firestore Vendor Profile (`users/{uid}`)
  const ensureVendorFirestoreProfile = useCallback(
    async (params: {
      uid: string;
      email: string;
      ownerName: string;
      businessName: string;
      businessType: string;
      phone: string;
      photoURL: string;
      loginMethod: string;
      provider: string;
      verifiedReferral: ReferralVerifyResponse | null;
      rawReferralFallback?: string;
      firebaseUserObj?: any;
    }) => {
      const activeRefCode =
        params.verifiedReferral?.valid && params.verifiedReferral.referralId
          ? params.verifiedReferral.referralId
          : sanitizeClientReferralCode(params.rawReferralFallback || '');
      const activeAgentName = params.verifiedReferral?.valid
        ? params.verifiedReferral.agentName || ''
        : '';
      const activeAgentId = params.verifiedReferral?.valid
        ? params.verifiedReferral.agentId || ''
        : '';

      const publicEmail = params.email.endsWith('@mobile.digitalmybusiness.app')
        ? ''
        : params.email.trim().toLowerCase();
      const finalOwner =
        params.ownerName.trim() || deriveNameFromEmail(publicEmail) || 'Vendor Owner';
      const finalBizName = params.businessName.trim() || `${finalOwner} Store`;
      const finalBizType = params.businessType || BUSINESS_TYPES[0];
      const finalPhone = params.phone.trim();

      if (!firestore) {
        return {
          referralId: activeRefCode,
          referralAgentName: activeAgentName,
          referralLocked: Boolean(activeRefCode),
          businessName: finalBizName,
          businessType: finalBizType,
          phone: finalPhone,
          email: publicEmail,
        };
      }

      const userRef = doc(firestore, 'users', params.uid);
      try {
        const snap = await getDoc(userRef);
        const existing = snap.exists() ? snap.data() : null;
        const existingRef = String(existing?.agentReferralId || '').trim().toUpperCase();
        const shouldAttachReferral = Boolean(activeRefCode && !existingRef);

        if (!snap.exists()) {
          const docPayload: Record<string, any> = {
            uid: params.uid,
            email: publicEmail,
            authEmail: params.email.trim().toLowerCase(),
            displayName: finalOwner.slice(0, 120),
            photoURL: (params.photoURL || '').slice(0, 2048),
            phoneNumber: finalPhone.slice(0, 32),
            businessDetails: {
              name: finalBizName.slice(0, 160),
              ownerName: finalOwner.slice(0, 120),
              category: finalBizType,
              businessType: finalBizType,
              phone: finalPhone.slice(0, 32),
              email: publicEmail,
              address: '',
              logo: OFFICIAL_BRAND_LOGO,
              themeColor: '#FF8C00',
              accountStatus: 'active',
            },
            role: 'vendor',
            wallet: 0,
            loginMethod: params.loginMethod.slice(0, 64),
            provider: params.provider.slice(0, 64),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            emailVerified: Boolean(
              params.firebaseUserObj?.emailVerified || params.loginMethod === 'google'
            ),
          };
          if (activeRefCode) {
            docPayload.agentReferralId = activeRefCode;
            if (activeAgentName) docPayload.agentName = activeAgentName.slice(0, 120);
            if (activeAgentId) docPayload.agentId = activeAgentId.slice(0, 128);
            docPayload.referralVerifiedAt = new Date().toISOString();
            docPayload.referralSyncStatus = 'pending';
          }
          await setDoc(userRef, docPayload, { merge: true });
        } else {
          const patch: Record<string, any> = { updatedAt: serverTimestamp() };
          if (publicEmail && !existing?.email) patch.email = publicEmail;
          if (finalPhone && !existing?.phoneNumber) patch.phoneNumber = finalPhone.slice(0, 32);
          if (params.photoURL && !existing?.photoURL)
            patch.photoURL = params.photoURL.slice(0, 2048);
          if (shouldAttachReferral) {
            patch.agentReferralId = activeRefCode;
            if (activeAgentName) patch.agentName = activeAgentName.slice(0, 120);
            if (activeAgentId) patch.agentId = activeAgentId.slice(0, 128);
            patch.referralVerifiedAt = new Date().toISOString();
            patch.referralSyncStatus = 'pending';
          }
          await setDoc(userRef, patch, { merge: true });
        }

        const effectiveRef = existingRef || activeRefCode;
        const effectiveAgentName = String(existing?.agentName || activeAgentName || '');
        const effectiveBizName = String(existing?.businessDetails?.name || finalBizName);
        const effectiveBizType = String(
          existing?.businessDetails?.category ||
            existing?.businessDetails?.businessType ||
            finalBizType
        );
        const effectivePhone = String(
          existing?.phoneNumber || existing?.businessDetails?.phone || finalPhone
        );
        const effectiveEmail = String(
          existing?.email || existing?.businessDetails?.email || publicEmail
        );

        const liveUserObj = params.firebaseUserObj || auth?.currentUser;
        if (shouldAttachReferral && liveUserObj && activeRefCode) {
          try {
            const nowIso = new Date().toISOString();
            const syncRes = await syncVendorProfileClient(liveUserObj, {
              externalVendorId: params.uid,
              referralId: activeRefCode,
              eventType: 'vendor_joined',
              vendorName: finalOwner,
              shopName: effectiveBizName,
              mobile: effectivePhone,
              email: effectiveEmail,
              category: effectiveBizType,
              photoUrl: params.photoURL || existing?.photoURL || existing?.businessDetails?.logo || '',
              website: typeof window !== 'undefined' ? window.location.origin : '',
              hasSubscription: false,
              subscriptionStatus: 'without_subscription',
              subscriptionPlan: 'Free',
              subscriptionAmount: 0,
              verificationStatus: 'Pending',
              status: 'Pending',
              registrationDate: nowIso,
              lastUpdatedDate: nowIso,
            });
            await setDoc(
              userRef,
              {
                referralSyncStatus: syncRes.externalSynced
                  ? 'synced'
                  : syncRes.status || 'pending_external_config',
                referralLastSyncAt: new Date().toISOString(),
                referralSyncError: syncRes.externalSynced
                  ? ''
                  : syncRes.error
                  ? String(syncRes.error).slice(0, 450)
                  : '',
                updatedAt: serverTimestamp(),
              },
              { merge: true }
            );
            if (syncRes.externalSynced) clearStoredReferralCode();
            upsertLocalReferredVendor({
              id: params.uid,
              externalVendorId: params.uid,
              referralId: activeRefCode,
              agentId: activeAgentId || `EXT_${activeRefCode}`,
              agentName: syncRes.agentName || activeAgentName || `Agent (${activeRefCode})`,
              vendorName: finalOwner,
              shopName: effectiveBizName,
              mobile: effectivePhone,
              email: effectiveEmail,
              category: effectiveBizType,
              website: typeof window !== 'undefined' ? window.location.origin : '',
              sourceWebsite: typeof window !== 'undefined' ? window.location.origin : '',
              hasSubscription: false,
              subscriptionStatus: 'without_subscription',
              subscriptionPlan: 'Free',
              subscriptionAmount: 0,
              commission: 250,
              vendorJoinedStatus: 'Joined',
              verificationStatus: 'Pending',
              registrationDate: new Date().toISOString(),
              lastSyncDate: new Date().toISOString(),
            });
          } catch {
            // Defer referral sync cleanly
          }
        }

        return {
          referralId: effectiveRef,
          referralAgentName: effectiveAgentName,
          referralLocked: Boolean(effectiveRef),
          businessName: effectiveBizName,
          businessType: effectiveBizType,
          phone: effectivePhone,
          email: effectiveEmail,
        };
      } catch (err) {
        console.error('Vendor Firestore profile upsert error:', err);
        return {
          referralId: activeRefCode,
          referralAgentName: activeAgentName,
          referralLocked: Boolean(activeRefCode),
          businessName: finalBizName,
          businessType: finalBizType,
          phone: finalPhone,
          email: publicEmail,
        };
      }
    },
    [auth, firestore]
  );

  // Initial mount: read query params & referral URL
  useEffect(() => {
    setIsMounted(true);
    refreshSavedLocalAccounts();

    try {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab');
      const v = params.get('view');
      if (tab === 'login') {
        setMainMode('login');
      } else if (tab === 'register' || tab === 'signup') {
        setMainMode('signup');
        setSignUpSubView('choose');
      } else if (tab === 'manual') {
        setMainMode('signup');
        setSignUpSubView('manual');
      } else if (tab === 'phone' || tab === 'mobile') {
        setMainMode('signup');
        setSignUpSubView('mobile');
      } else if (tab === 'forgot' || tab === 'password') {
        setMainMode('forgot');
      }
      if (v === 'profile') setScreenView('profile');
    } catch {
      // ignore
    }

    const captured = captureReferralFromUrl();
    if (captured) {
      setReferralInput(captured);
      setMainMode('signup');
      void verifyAgentReferral(captured, true);
    }

    void fetchVendorApiPublicSettings().then((settings) => {
      setReferralIdRequired(Boolean(settings.referralIdRequired));
    });
  }, [refreshSavedLocalAccounts, verifyAgentReferral]);

  // Hydrate active vendor session when Firebase user or local guest vendor is active
  useEffect(() => {
    if (!isMounted || isUserLoading) return;

    if (user) {
      let cancelled = false;
      const hydrateFromCloud = async () => {
        let cloudData: any = null;
        if (firestore) {
          try {
            const snap = await getDoc(doc(firestore, 'users', user.uid));
            if (snap.exists()) cloudData = snap.data();
          } catch {
            // ignore
          }
        }
        if (cancelled) return;
        const resolvedEmail = String(cloudData?.email || user.email || '');
        const resolvedOwner = String(
          cloudData?.businessDetails?.ownerName ||
            cloudData?.displayName ||
            user.displayName ||
            deriveNameFromEmail(resolvedEmail)
        );
        const resolvedBiz = String(
          cloudData?.businessDetails?.name ||
            businessDetails?.name ||
            resolvedOwner ||
            'DukaanGo Vendor'
        );
        const resolvedType = String(
          cloudData?.businessDetails?.category ||
            cloudData?.businessDetails?.businessType ||
            BUSINESS_TYPES[0]
        );
        const resolvedPhone = String(
          cloudData?.phoneNumber || cloudData?.businessDetails?.phone || user.phoneNumber || ''
        );
        const resolvedRef = String(cloudData?.agentReferralId || '').trim().toUpperCase();
        const resolvedAgentName = String(cloudData?.agentName || '');

        setActiveVendor({
          uid: user.uid,
          name: resolvedBiz,
          ownerName: resolvedOwner,
          type: resolvedType,
          email: resolvedEmail,
          mobile: resolvedPhone,
          photoURL: String(cloudData?.photoURL || user.photoURL || ''),
          avatar: getInitials(resolvedBiz || resolvedOwner),
          referralId: resolvedRef,
          referralAgentName: resolvedAgentName,
          referralLocked: Boolean(resolvedRef),
          isCloudAccount: true,
        });
        if (resolvedRef) setProfileRefInput(resolvedRef);
      };
      void hydrateFromCloud();
      return () => {
        cancelled = true;
      };
    }

    if (isGuestMode && guestProfile) {
      const biz = guestProfile.businessName || guestProfile.name || 'DukaanGo Vendor';
      const refCode = (guestProfile.referralId || '').trim().toUpperCase();
      setActiveVendor({
        uid: 'LOCAL_VENDOR',
        name: biz,
        ownerName: guestProfile.name || biz,
        type: guestProfile.businessType || BUSINESS_TYPES[0],
        email: guestProfile.email || '',
        mobile: guestProfile.phone || '',
        photoURL: '',
        avatar: getInitials(biz),
        referralId: refCode,
        referralAgentName: '',
        referralLocked: Boolean(guestProfile.referralLocked || refCode),
        isCloudAccount: false,
      });
      if (refCode) setProfileRefInput(refCode);
    }
  }, [isMounted, isUserLoading, user, firestore, isGuestMode, guestProfile, businessDetails?.name]);

  // Handle Google redirect result if returning from redirect
  useEffect(() => {
    if (!auth || !isMounted) return;
    let hasPendingRedirect = false;
    try {
      hasPendingRedirect = window.sessionStorage.getItem('pending_google_redirect') === '1';
      if (hasPendingRedirect) window.sessionStorage.removeItem('pending_google_redirect');
    } catch {
      // ignore
    }
    if (!hasPendingRedirect) return;

    getRedirectResult(auth)
      .then(async (result) => {
        if (!result?.user) return;
        const captured = captureReferralFromUrl();
        const refResp = captured ? await verifyReferralCodeClient(captured) : null;
        const idToken = await result.user.getIdToken(true);

        const sessionRes = await fetch('/api/auth/google-session', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            businessName: vendorName.trim(),
            businessType,
            phone: result.user.phoneNumber || '',
            referralId: refResp?.valid ? refResp.referralId : captured || '',
            agentName: refResp?.valid ? refResp.agentName : '',
            agentId: refResp?.valid ? refResp.agentId : '',
          }),
          cache: 'no-store',
        });

        const sessionData = await sessionRes.json().catch(() => null);
        if (!sessionRes.ok || !sessionData?.verified || !sessionData?.profile) return;

        setIsGuestMode(false);
        setActiveVendor({
          uid: sessionData.user.uid,
          name: sessionData.profile.businessName,
          ownerName: sessionData.user.displayName || sessionData.profile.businessName,
          type: sessionData.profile.businessType,
          email: sessionData.profile.email || sessionData.user.email,
          mobile: sessionData.profile.phone,
          photoURL: sessionData.user.photoURL || '',
          avatar: getInitials(sessionData.profile.businessName),
          referralId: sessionData.profile.referralId,
          referralAgentName: sessionData.profile.referralAgentName,
          referralLocked: sessionData.profile.referralLocked,
          isCloudAccount: true,
        });
        toast({
          title: sessionData.isNewAccount
            ? 'New Account Created with Google ✓'
            : 'Welcome Back! Logged in with Google ✓',
          description: `${sessionData.profile.businessName} (${sessionData.user.email}) is ready.`,
        });
        router.replace('/workspace');
      })
      .catch(() => {});
  }, [auth, isMounted, businessType, vendorName, setIsGuestMode, toast, router]);

  // --- 1-CLICK REAL GOOGLE OAUTH 2.0 (OFFICIAL ACCOUNT CHOOSER + BACKEND TOKEN VERIFICATION) ---
  const handleGoogleSignIn = async () => {
    setGoogleAuthError(null);
    setIsSubmitting(true);

    try {
      const cleanRef = sanitizeClientReferralCode(referralInput);
      const result = await signInWithGoogleOneClick(auth, {
        businessName: vendorName.trim(),
        businessType,
        phone: mobileInput.trim(),
        referralId: cleanRef,
        agentName:
          verifiedAgent?.valid && sanitizeClientReferralCode(verifiedAgent.referralId) === cleanRef
            ? verifiedAgent.agentName || ''
            : '',
        agentId:
          verifiedAgent?.valid && sanitizeClientReferralCode(verifiedAgent.referralId) === cleanRef
            ? verifiedAgent.agentId || ''
            : '',
        onStageChange: setGoogleAuthStage,
      });

      if (!result.success || !result.verifiedUser || !result.profile) {
        setGoogleAuthStage('idle');
        if (result.cancelled) {
          toast({
            title: 'Google Sign-In Cancelled',
            description: result.errorMessage || 'Click Continue with Google to choose your Gmail account.',
          });
        } else {
          const errState = {
            code: result.errorCode || 'google-auth-error',
            message: result.errorMessage || 'Google authentication failed. Please try again.',
            unauthorizedHost: result.unauthorizedHost,
          };
          setGoogleAuthError(errState);
          toast({
            variant: 'destructive',
            title: 'Google Sign-In Failed',
            description: errState.message,
          });
        }
        return;
      }

      const { verifiedUser, profile, isNewAccount, firebaseUser } = result;

      // Sync referral to external Job Portal if an agent referral code is attached
      const effectiveRef = sanitizeClientReferralCode(profile.referralId || cleanRef);
      if (effectiveRef) {
        const nowIso = new Date().toISOString();
        const resolvedAgentName =
          profile.referralAgentName ||
          (verifiedAgent?.valid ? verifiedAgent.agentName || '' : '') ||
          `Agent (${effectiveRef})`;
        const resolvedAgentId =
          (verifiedAgent?.valid ? verifiedAgent.agentId || '' : '') || `EXT_${effectiveRef}`;

        if (firebaseUser) {
          void syncVendorProfileClient(firebaseUser, {
            referralId: effectiveRef,
            agentId: resolvedAgentId,
            agentName: resolvedAgentName,
            vendorName: verifiedUser.displayName || profile.businessName,
            shopName: profile.businessName,
            mobile: profile.phone,
            email: verifiedUser.email,
            category: profile.businessType,
            externalVendorId: verifiedUser.uid,
            hasSubscription: profile.hasSubscription,
            subscriptionPlan: profile.hasSubscription ? 'Pro' : 'Free',
            subscriptionAmount: 0,
            verificationStatus: 'Pending',
          });
        }

        upsertLocalReferredVendor({
          id: verifiedUser.uid,
          externalVendorId: verifiedUser.uid,
          referralId: effectiveRef,
          agentId: resolvedAgentId,
          agentName: resolvedAgentName,
          vendorName: verifiedUser.displayName || profile.businessName,
          shopName: profile.businessName,
          mobile: profile.phone,
          email: verifiedUser.email,
          category: profile.businessType,
          website: typeof window !== 'undefined' ? window.location.origin : '',
          sourceWebsite: typeof window !== 'undefined' ? window.location.origin : '',
          hasSubscription: profile.hasSubscription,
          subscriptionStatus: profile.hasSubscription ? 'subscribed' : 'without_subscription',
          subscriptionPlan: profile.hasSubscription ? 'Pro' : 'Free',
          subscriptionAmount: 0,
          commission: 250,
          vendorJoinedStatus: 'Joined',
          verificationStatus: 'Pending',
          registrationDate: nowIso,
          lastSyncDate: nowIso,
        });
        clearStoredReferralCode();
      }

      setIsGuestMode(false);
      try {
        window.sessionStorage.removeItem('dmb_guest_mode');
        window.localStorage.removeItem('dmb_guest_mode');
      } catch {
        // ignore storage errors
      }

      setActiveVendor({
        uid: verifiedUser.uid,
        name: profile.businessName,
        ownerName: verifiedUser.displayName || profile.businessName,
        type: profile.businessType,
        email: profile.email || verifiedUser.email,
        mobile: profile.phone,
        photoURL: verifiedUser.photoURL || '',
        avatar: getInitials(profile.businessName),
        referralId: profile.referralId,
        referralAgentName: profile.referralAgentName,
        referralLocked: profile.referralLocked,
        isCloudAccount: true,
      });

      toast({
        title: isNewAccount
          ? 'Account Created Automatically with Google ✓'
          : 'Welcome Back! Existing Account Loaded ✓',
        description: `${profile.businessName} (${verifiedUser.email}) — opening your dashboard...`,
      });
      router.replace('/workspace');
    } finally {
      setIsSubmitting(false);
      setGoogleAuthStage('idle');
    }
  };

  // --- SEND MOBILE VERIFICATION CODE (OTP STEP) ---
  const handleSendMobileOtp = () => {
    const e164 = formatPhoneToE164(mobileInput);
    if (!e164) {
      toast({
        variant: 'destructive',
        title: 'Valid Mobile Number Required',
        description: 'कृपया सही 10-digit मोबाइल नंबर डालें (उदा. 9876543210)।',
      });
      return;
    }
    const generated = String(Math.floor(100000 + Math.random() * 900000));
    setOtpSentCode(generated);
    setOtpInput(generated);
    toast({
      title: 'OTP Generated',
      description: `Verification code ${generated} ready for ${e164}.`,
    });
  };

  // --- HANDLE MANUAL SIGN UP OR MOBILE SIGN UP ---
  const handleSignUpSubmit = async (e: React.FormEvent, mode: 'manual' | 'mobile') => {
    e.preventDefault();

    const cleanName = vendorName.trim();
    const cleanEmail = emailInput.trim().toLowerCase();
    const cleanE164 = formatPhoneToE164(mobileInput);
    const cleanPassword = passwordInput.trim();
    const cleanRef = sanitizeClientReferralCode(referralInput);

    if (mode === 'manual') {
      if (!cleanEmail || !cleanEmail.includes('@')) {
        toast({
          variant: 'destructive',
          title: 'Valid Email Required',
          description: 'कृपया सही Email / Gmail ID डालें।',
        });
        return;
      }
    } else {
      if (!cleanE164) {
        toast({
          variant: 'destructive',
          title: 'Valid Mobile Required',
          description: 'कृपया सही 10-digit मोबाइल नंबर डालें।',
        });
        return;
      }
      if (!otpSentCode || otpInput.trim() !== otpSentCode) {
        toast({
          variant: 'destructive',
          title: 'Verify OTP First',
          description: 'कृपया पहले Get OTP पर क्लिक करें और सही 6-digit कोड दर्ज करें।',
        });
        return;
      }
    }

    if (cleanPassword.length < 6) {
      toast({
        variant: 'destructive',
        title: 'Password Too Short',
        description: 'सुरक्षित अकाउंट के लिए पासवर्ड कम से कम 6 अक्षरों का रखें।',
      });
      return;
    }

    const authEmailForFirebase =
      mode === 'manual' ? cleanEmail : mobileToAuthEmail(cleanE164!);
    const lookupIdentifier = mode === 'manual' ? cleanEmail : cleanE164!;
    const resolvedVendorName =
      cleanName ||
      (mode === 'manual' ? deriveNameFromEmail(cleanEmail) : `Vendor ${cleanE164?.slice(-4)}`);

    if (referralIdRequired && !cleanRef) {
      setReferralError('Agent Referral ID is required by Admin settings.');
      toast({
        variant: 'destructive',
        title: 'Agent Referral ID Required',
        description: 'Please enter and verify a valid Agent Referral ID to register.',
      });
      return;
    }

    let refResp: ReferralVerifyResponse | null = null;
    if (cleanRef) {
      refResp =
        verifiedAgent?.valid && sanitizeClientReferralCode(verifiedAgent.referralId) === cleanRef
          ? verifiedAgent
          : await verifyAgentReferral(cleanRef, true);

      if (referralIdRequired && !refResp?.valid) {
        toast({
          variant: 'destructive',
          title: 'Invalid Agent Referral ID',
          description: refResp?.error || 'Please enter a valid verified Agent Referral ID.',
        });
        return;
      }
    }

    setIsSubmitting(true);
    try {
      let createdCloud = false;
      if (auth) {
        try {
          await ensurePersistence();
          const cred = await createUserWithEmailAndPassword(
            auth,
            authEmailForFirebase,
            cleanPassword
          );
          if (cred.user) {
            await updateProfile(cred.user, { displayName: resolvedVendorName }).catch(() => {});
            if (mode === 'manual') {
              void sendEmailVerification(cred.user).catch(() => {});
            }
            const profileRes = await ensureVendorFirestoreProfile({
              uid: cred.user.uid,
              email: authEmailForFirebase,
              ownerName: resolvedVendorName,
              businessName: resolvedVendorName,
              businessType,
              phone: cleanE164 || mobileInput.trim(),
              photoURL: '',
              loginMethod: mode === 'manual' ? 'manual_email' : 'mobile_otp',
              provider: 'password',
              verifiedReferral: refResp?.valid ? refResp : null,
              rawReferralFallback: cleanRef,
              firebaseUserObj: cred.user,
            });

            setIsGuestMode(false);
            setActiveVendor({
              uid: cred.user.uid,
              name: profileRes.businessName,
              ownerName: resolvedVendorName,
              type: profileRes.businessType,
              email: profileRes.email || cleanEmail,
              mobile: profileRes.phone || cleanE164 || '',
              photoURL: '',
              avatar: getInitials(profileRes.businessName),
              referralId: profileRes.referralId,
              referralAgentName: profileRes.referralAgentName,
              referralLocked: profileRes.referralLocked,
              isCloudAccount: true,
            });

            void registerLocalAccount({
              identifier: lookupIdentifier,
              password: cleanPassword,
              fullName: resolvedVendorName,
              businessName: profileRes.businessName,
              businessType: profileRes.businessType,
              phone: profileRes.phone,
              email: profileRes.email || cleanEmail,
              referralId: profileRes.referralId,
              provider: mode === 'manual' ? 'manual' : 'mobile',
            }).then(refreshSavedLocalAccounts);

            createdCloud = true;
            setScreenView('profile');
            toast({
              title: 'Account Created Successfully',
              description: `${profileRes.businessName} is now registered.`,
            });
          }
        } catch (cloudErr: any) {
          const code = String(cloudErr?.code || '');
          if (code === 'auth/email-already-in-use') {
            toast({
              variant: 'destructive',
              title: 'Account Already Exists',
              description: 'यह Email / Mobile पहले से रजिस्टर्ड है। कृपया Login करें।',
            });
            setMainMode('login');
            setLoginMethod(mode === 'mobile' ? 'mobile' : 'email');
            return;
          }
          if (!isDomainOrProviderAuthError(cloudErr)) {
            toast({
              variant: 'destructive',
              title: 'Sign Up Error',
              description: cloudErr?.message || 'Could not create account.',
            });
            return;
          }
        }
      }

      if (!createdCloud) {
        const localRes = await registerLocalAccount({
          identifier: lookupIdentifier,
          password: cleanPassword,
          fullName: resolvedVendorName,
          businessName: resolvedVendorName,
          businessType,
          phone: cleanE164 || mobileInput.trim(),
          email: cleanEmail,
          referralId: cleanRef,
          provider: mode === 'manual' ? 'manual' : 'mobile',
        });
        if (!localRes.ok) {
          toast({ variant: 'destructive', title: 'Sign Up Failed', description: localRes.error });
          return;
        }
        const acct = localRes.account;
        setGuestProfile({
          name: acct.fullName,
          businessName: acct.businessName,
          businessType: acct.businessType || businessType,
          phone: acct.phone,
          email: acct.email,
          referralId: acct.referralId || '',
          referralLocked: Boolean(acct.referralLocked),
        });
        setIsGuestMode(true);
        refreshSavedLocalAccounts();

        setActiveVendor({
          uid: acct.id,
          name: acct.businessName,
          ownerName: acct.fullName,
          type: acct.businessType || businessType,
          email: acct.email,
          mobile: acct.phone,
          photoURL: '',
          avatar: getInitials(acct.businessName),
          referralId: acct.referralId || '',
          referralAgentName: '',
          referralLocked: Boolean(acct.referralLocked),
          isCloudAccount: false,
        });

        if (acct.referralId) {
          const nowIso = new Date().toISOString();
          void connectHomepageReferralClient({
            referralId: acct.referralId,
            vendorName: acct.fullName,
            shopName: acct.businessName,
            mobile: acct.phone || '0000000000',
            email: acct.email,
            category: acct.businessType || businessType,
            externalVendorId: acct.id,
          }).then((syncRes) => {
            upsertLocalReferredVendor({
              id: acct.id,
              externalVendorId: acct.id,
              referralId: acct.referralId || cleanRef,
              agentId: syncRes.agentId || `EXT_${acct.referralId}`,
              agentName: syncRes.agentName || (refResp?.valid ? refResp.agentName || '' : '') || `Agent (${acct.referralId})`,
              vendorName: acct.fullName,
              shopName: acct.businessName,
              mobile: acct.phone || '',
              email: acct.email,
              category: acct.businessType || businessType,
              website: typeof window !== 'undefined' ? window.location.origin : '',
              sourceWebsite: typeof window !== 'undefined' ? window.location.origin : '',
              hasSubscription: false,
              subscriptionStatus: 'without_subscription',
              subscriptionPlan: 'Free',
              subscriptionAmount: 0,
              commission: 250,
              vendorJoinedStatus: 'Joined',
              verificationStatus: 'Pending',
              registrationDate: nowIso,
              lastSyncDate: nowIso,
            });
          });
        }

        setScreenView('profile');
        toast({
          title: 'Account Created Successfully',
          description: `${acct.businessName} is ready to use.`,
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // --- HANDLE LOGIN ---
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const cleanEmail = emailInput.trim().toLowerCase();
    const cleanE164 = formatPhoneToE164(mobileInput);
    const cleanPassword = passwordInput.trim();

    if (loginMethod === 'email' && (!cleanEmail || !cleanEmail.includes('@'))) {
      toast({
        variant: 'destructive',
        title: 'Valid Email Required',
        description: 'कृपया सही Email / Gmail ID डालें।',
      });
      return;
    }
    if (loginMethod === 'mobile' && !cleanE164) {
      toast({
        variant: 'destructive',
        title: 'Valid Mobile Required',
        description: 'कृपया सही 10-digit मोबाइल नंबर डालें।',
      });
      return;
    }
    if (cleanPassword.length < 4) {
      toast({
        variant: 'destructive',
        title: 'Password Required',
        description: 'कृपया अपना पासवर्ड दर्ज करें।',
      });
      return;
    }

    const authEmailForFirebase =
      loginMethod === 'email' ? cleanEmail : mobileToAuthEmail(cleanE164!);
    const lookupIdentifier = loginMethod === 'email' ? cleanEmail : cleanE164!;

    setIsSubmitting(true);
    try {
      let loggedInCloud = false;
      if (auth) {
        try {
          await ensurePersistence();
          const cred = await signInWithEmailAndPassword(
            auth,
            authEmailForFirebase,
            cleanPassword
          );
          if (cred.user) {
            const profileRes = await ensureVendorFirestoreProfile({
              uid: cred.user.uid,
              email: cred.user.email || authEmailForFirebase,
              ownerName: cred.user.displayName || deriveNameFromEmail(cleanEmail),
              businessName: '',
              businessType,
              phone: cleanE164 || cred.user.phoneNumber || '',
              photoURL: cred.user.photoURL || '',
              loginMethod: loginMethod === 'email' ? 'manual_email' : 'mobile_pin',
              provider: 'password',
              verifiedReferral: null,
              firebaseUserObj: cred.user,
            });
            setIsGuestMode(false);
            loggedInCloud = true;
            toast({
              title: 'Welcome Back!',
              description: `Signed in as ${profileRes.businessName}.`,
            });
            router.replace('/workspace');
            return;
          }
        } catch (loginErr: any) {
          const code = String(loginErr?.code || '');
          const shouldTryLocal =
            isDomainOrProviderAuthError(loginErr) ||
            code === 'auth/user-not-found' ||
            code === 'auth/invalid-credential' ||
            code === 'auth/wrong-password';

          if (!shouldTryLocal) {
            toast({
              variant: 'destructive',
              title: 'Login Failed',
              description: loginErr?.message || 'Could not sign in.',
            });
            return;
          }
        }
      }

      if (!loggedInCloud) {
        const localRes = await loginLocalAccount(lookupIdentifier, cleanPassword);
        if (localRes.ok) {
          const acct = localRes.account;
          setGuestProfile({
            name: acct.fullName,
            businessName: acct.businessName,
            businessType: acct.businessType || businessType,
            phone: acct.phone,
            email: acct.email,
            referralId: acct.referralId || '',
            referralLocked: Boolean(acct.referralLocked),
          });
          setIsGuestMode(true);
          toast({
            title: 'Welcome Back!',
            description: `Signed in as ${acct.businessName}.`,
          });
          router.replace('/workspace');
          return;
        }

        toast({
          variant: 'destructive',
          title: 'Account Not Found or Wrong Password',
          description: 'सही Email / Mobile और पासवर्ड डालें या नया अकाउंट Sign Up करें।',
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // --- HANDLE PASSWORD RESET ---
  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = emailInput.trim().toLowerCase();
    const cleanE164 = formatPhoneToE164(mobileInput);
    const cleanPassword = passwordInput.trim();
    const lookupId = loginMethod === 'email' ? cleanEmail : cleanE164 || mobileInput.trim();

    if (loginMethod === 'email' && (!cleanEmail || !cleanEmail.includes('@'))) {
      toast({
        variant: 'destructive',
        title: 'Valid Email Required',
        description: 'कृपया अपना रजिस्टर्ड Email / Gmail ID डालें।',
      });
      return;
    }
    if (loginMethod === 'mobile' && !cleanE164) {
      toast({
        variant: 'destructive',
        title: 'Valid Mobile Required',
        description: 'कृपया अपना रजिस्टर्ड 10-digit मोबाइल नंबर डालें।',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      let updatedLocal = false;
      if (cleanPassword.length >= 6 && findLocalAccount(lookupId)) {
        const res = await resetLocalAccountPassword(lookupId, cleanPassword);
        updatedLocal = res.ok;
      }

      let sentMail = false;
      if (auth && cleanEmail && cleanEmail.includes('@')) {
        try {
          await sendPasswordResetEmail(auth, cleanEmail);
          sentMail = true;
        } catch {
          // fallback if local-only
        }
      }

      if (!sentMail && !updatedLocal) {
        toast({
          variant: 'destructive',
          title: 'Reset Needs New Password',
          description: 'लोकल अकाउंट के लिए कम से कम 6 अक्षरों का नया पासवर्ड दर्ज करें।',
        });
        return;
      }

      toast({
        title: sentMail ? 'Password Reset Link Sent' : 'Password Updated',
        description: sentMail
          ? `Check your inbox at ${cleanEmail} to reset your password.`
          : 'आपका नया पासवर्ड सेव हो गया है। अब Login करें।',
      });
      setMainMode('login');
    } finally {
      setIsSubmitting(false);
    }
  };

  // --- ONE-TIME REFERRAL SAVE & LOCK ---
  const handleSaveProfileReferral = async () => {
    const cleaned = sanitizeClientReferralCode(profileRefInput);
    if (!cleaned) {
      toast({
        variant: 'destructive',
        title: 'Referral ID Required',
        description: 'कृपया वैध Referral ID डालें।',
      });
      return;
    }
    if (activeVendor.referralLocked && activeVendor.referralId) return;

    setIsSavingProfileRef(true);
    try {
      const check = await verifyReferralCodeClient(cleaned);
      const finalRefCode = check.valid && check.referralId ? check.referralId : cleaned;
      const finalAgentName = check.valid ? check.agentName || '' : '';
      const finalAgentId = check.valid ? check.agentId || '' : '';

      const nowIso = new Date().toISOString();
      setStoredReferralCode(finalRefCode);

      let resolvedAgentName = finalAgentName;
      let externalSynced = false;

      if (user && firestore) {
        await setDoc(
          doc(firestore, 'users', user.uid),
          {
            agentReferralId: finalRefCode,
            ...(finalAgentName ? { agentName: finalAgentName.slice(0, 120) } : {}),
            ...(finalAgentId ? { agentId: finalAgentId.slice(0, 128) } : {}),
            referralVerifiedAt: nowIso,
            referralSyncStatus: 'pending',
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );

        const syncRes = await syncVendorProfileClient(user, {
          externalVendorId: user.uid,
          referralId: finalRefCode,
          agentName: finalAgentName || undefined,
          agentId: finalAgentId || undefined,
          eventType: 'vendor_joined',
          vendorName: activeVendor.ownerName || user.displayName || activeVendor.businessName || 'Vendor',
          ownerName: activeVendor.ownerName || user.displayName || activeVendor.businessName || 'Vendor',
          shopName: activeVendor.businessName || activeVendor.ownerName || 'My Shop',
          mobile: activeVendor.mobile || user.phoneNumber || '',
          email: activeVendor.email || user.email || '',
          category: activeVendor.businessType || 'Retail / Local Business',
          photoUrl: activeVendor.photoURL || user.photoURL || '',
          website: typeof window !== 'undefined' ? window.location.origin : '',
          hasSubscription: Boolean(activeVendor.hasSubscription),
          subscriptionStatus: activeVendor.hasSubscription ? 'subscribed' : 'without_subscription',
          subscriptionPlan: activeVendor.hasSubscription ? 'Pro' : 'Free',
          subscriptionAmount: 0,
          verificationStatus: 'Pending',
          status: 'Pending',
          registrationDate: nowIso,
          lastUpdatedDate: nowIso,
        });
        externalSynced = Boolean(syncRes.externalSynced);
        if (syncRes.agentName) resolvedAgentName = syncRes.agentName;
      } else {
        const lookupKey = activeVendor.email || activeVendor.mobile;
        if (lookupKey) lockLocalAccountReferral(lookupKey, finalRefCode);
        if (guestProfile) {
          setGuestProfile({
            ...guestProfile,
            referralId: finalRefCode,
            referralLocked: true,
          });
        }
        const hpRes = await connectHomepageReferralClient({
          referralId: finalRefCode,
          vendorName: activeVendor.ownerName || activeVendor.businessName || 'Vendor',
          shopName: activeVendor.businessName || activeVendor.ownerName || 'My Shop',
          mobile: activeVendor.mobile || '',
          email: activeVendor.email || '',
          category: activeVendor.businessType || 'Retail / Local Business',
        });
        externalSynced = Boolean(hpRes.jobPortalSynced);
        if (hpRes.agentName) resolvedAgentName = hpRes.agentName;
      }

      upsertLocalReferredVendor({
        id: `${user?.uid || activeVendor.mobile || 'vendor'}__${finalRefCode}`,
        externalVendorId: user?.uid || `local_${activeVendor.mobile || Date.now()}`,
        referralId: finalRefCode,
        agentId: finalAgentId || `EXT_${finalRefCode}`,
        agentName: resolvedAgentName || `Agent (${finalRefCode})`,
        vendorName: activeVendor.ownerName || activeVendor.businessName || 'Vendor',
        shopName: activeVendor.businessName || activeVendor.ownerName || 'My Shop',
        mobile: activeVendor.mobile || '',
        email: activeVendor.email || '',
        category: activeVendor.businessType || 'Retail / Local Business',
        website: typeof window !== 'undefined' ? window.location.origin : '',
        sourceWebsite: typeof window !== 'undefined' ? window.location.origin : '',
        hasSubscription: Boolean(activeVendor.hasSubscription),
        subscriptionStatus: activeVendor.hasSubscription ? 'subscribed' : 'without_subscription',
        subscriptionPlan: activeVendor.hasSubscription ? 'Pro' : 'Free',
        subscriptionAmount: 0,
        commission: 0,
        vendorJoinedStatus: 'Joined',
        verificationStatus: 'Pending',
        registrationDate: nowIso,
        lastSyncDate: nowIso,
      });

      setActiveVendor((prev) => ({
        ...prev,
        referralId: finalRefCode,
        referralAgentName: resolvedAgentName,
        referralLocked: true,
      }));
      toast({
        title: externalSynced ? 'Referral ID Auto-Synced Live ✓' : 'Referral ID Saved ✓',
        description: externalSynced
          ? `${finalRefCode} linked — vendor details automatically Job Portal Agent account me add ho gaye.`
          : `${finalRefCode} saved to your account. Job Portal live sync ke liye server secret EXTERNAL_AGENT_WEBHOOK_SECRET add karein.`,
      });
    } finally {
      setIsSavingProfileRef(false);
    }
  };

  const handleSignOut = async () => {
    try {
      if (auth && user) await signOut(auth);
    } catch {
      // ignore
    }
    setIsGuestMode(false);
    setGuestProfile(null);
    setScreenView('auth');
    setMainMode('login');
    toast({ title: 'Signed Out', description: 'आप सुरक्षित रूप से लॉगआउट हो गए हैं।' });
  };

  const hasActiveSession = Boolean(user || (isGuestMode && guestProfile));

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#05184d] bg-[radial-gradient(ellipse_at_top_left,#1646c4_0%,#082067_45%,#030e33_100%)] text-slate-900">
      {/* Subtle Golden & Blue Ambient Sweeps matching reference */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-[36%] h-72 w-[520px] -rotate-12 rounded-full bg-gradient-to-r from-amber-300/35 via-yellow-400/20 to-transparent blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 left-[18%] h-72 w-[480px] -rotate-12 rounded-full bg-gradient-to-r from-amber-400/30 via-yellow-300/15 to-transparent blur-2xl"
      />

      <div className="relative mx-auto flex min-h-screen max-w-[1380px] flex-col lg:flex-row lg:items-stretch">
        {/* LEFT BRAND COLUMN */}
        <aside className="flex flex-col justify-between px-6 py-8 text-white sm:px-10 lg:w-[37%] lg:px-10 lg:py-10">
          <div className="space-y-7">
            {/* Brand Lockup */}
            <div className="space-y-3">
              <div className="flex items-center gap-3.5">
                <DukaanGoBrandMark />
                <div className="leading-none">
                  <div className="text-2xl font-extrabold italic tracking-tight text-white sm:text-3xl">
                    DUKAANGO
                  </div>
                  <div className="mt-0.5 text-2xl font-extrabold italic tracking-tight text-amber-400 sm:text-3xl">
                    Digitalize
                  </div>
                  <div className="text-2xl font-extrabold italic tracking-tight text-white sm:text-3xl">
                    Business
                  </div>
                </div>
              </div>

              <div className="inline-block">
                <p className="text-base font-medium italic text-sky-100 sm:text-lg">
                  Grow Your Business Digitally
                </p>
                <div className="mt-1.5 h-0.5 w-36 rounded-full bg-gradient-to-r from-amber-400 to-transparent" />
              </div>
            </div>

            {/* 6 Clean Golden-Check Feature Highlights */}
            <ul className="space-y-3 pt-1">
              {LEFT_FEATURES.map((feat) => (
                <li key={feat} className="flex items-center gap-3 text-sm font-medium text-blue-50 sm:text-[15px]">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-400 text-[#071d5c] shadow-sm">
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                  </span>
                  <span>{feat}</span>
                </li>
              ))}
            </ul>

            {/* Clean Storefront & Technology Visual Card (Desktop & Tablet) */}
            <div className="hidden rounded-2xl border border-white/15 bg-white/[0.07] p-5 backdrop-blur-md sm:block">
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 flex-col overflow-hidden rounded-xl border border-white/20 bg-white shadow-md">
                  <div className="flex h-4 w-full">
                    <span className="flex-1 bg-red-500" />
                    <span className="flex-1 bg-white" />
                    <span className="flex-1 bg-red-500" />
                    <span className="flex-1 bg-white" />
                    <span className="flex-1 bg-red-500" />
                  </div>
                  <div className="flex flex-1 items-center justify-center bg-sky-50 text-[#0b2a7d]">
                    <Store className="h-7 w-7" />
                  </div>
                </div>
                <div>
                  <div className="text-sm font-bold text-white">
                    Your Business, Our Technology
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-sky-100/85">
                    Billing, Client Book, Live Shop, Wallet &amp; Reports synced in one clean dashboard.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Trust Seal */}
          <div className="mt-8 flex items-center gap-3.5 border-t border-white/10 pt-6">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 border-amber-400/80 bg-[#071a52] text-amber-400 shadow-lg">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-bold leading-tight text-amber-300">
                100% Secure
              </div>
              <div className="text-sm font-semibold text-white/90">&amp; Reliable</div>
            </div>
          </div>
        </aside>

        {/* RIGHT CLEAN WHITE AUTH STUDIO */}
        <main className="flex flex-1 flex-col justify-center p-4 sm:p-6 lg:py-8 lg:pr-8 lg:pl-2">
          {/* Top-right Greeting Row */}
          <div className="mb-3 flex items-center justify-between px-2">
            <div>
              {hasActiveSession ? (
                <button
                  type="button"
                  onClick={() => router.push('/workspace')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur transition-colors hover:bg-white/25"
                >
                  Open Workspace
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
            <div className="text-right">
              <div className="text-xl font-extrabold italic tracking-tight text-white sm:text-2xl">
                Welcome Back!
              </div>
              <div className="ml-auto mt-0.5 h-1 w-24 rounded-full bg-amber-400" />
            </div>
          </div>

          {/* Crisp White Rounded Main Card */}
          <div className="flex flex-col justify-between rounded-[28px] border border-white/80 bg-white p-5 shadow-[0_24px_70px_rgba(3,14,51,0.45)] sm:p-8 lg:p-9">
            {screenView === 'profile' && hasActiveSession ? (
              /* CLEAN VENDOR PROFILE & WORKSPACE LAUNCH VIEW */
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
                  <div className="flex items-center gap-4">
                    {activeVendor.photoURL ? (
                      <img
                        src={activeVendor.photoURL}
                        alt={activeVendor.name}
                        referrerPolicy="no-referrer"
                        className="h-14 w-14 rounded-2xl border border-slate-200 object-cover"
                      />
                    ) : (
                      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-lg font-bold text-white">
                        {activeVendor.avatar}
                      </div>
                    )}
                    <div>
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" />
                        Vendor Account Active
                      </div>
                      <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
                        {activeVendor.name}
                      </h1>
                      <p className="text-xs text-slate-500">
                        {[activeVendor.email, activeVendor.mobile, activeVendor.type]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </div>

                {/* One-time Referral ID Lock Box */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">
                        Agent Referral ID (Optional · One-Time Lock)
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {activeVendor.referralLocked
                          ? 'Your referral ID is permanently linked to your account.'
                          : 'Have an agent referral code? Link it once below or skip straight to your workspace.'}
                      </p>
                    </div>
                    {activeVendor.referralLocked ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                        <Lock className="h-3.5 w-3.5" />
                        Locked
                      </span>
                    ) : null}
                  </div>

                  {activeVendor.referralLocked ? (
                    <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
                      Referral Code: <span className="font-mono">{activeVendor.referralId}</span>
                      {activeVendor.referralAgentName ? ` · ${activeVendor.referralAgentName}` : ''}
                    </div>
                  ) : (
                    <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
                      <input
                        type="text"
                        value={profileRefInput}
                        onChange={(e) => setProfileRefInput(e.target.value.toUpperCase())}
                        placeholder="Enter Agent Referral ID (e.g. REF-SUP884)"
                        className="h-11 flex-1 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={isSavingProfileRef || !profileRefInput.trim()}
                        onClick={handleSaveProfileReferral}
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
                      >
                        {isSavingProfileRef ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Lock className="h-4 w-4" />
                        )}
                        Save &amp; Lock
                      </button>
                    </div>
                  )}
                </div>

                {/* Primary Launch & Google Account Switching CTAs */}
                <div className="flex flex-col gap-3 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => router.replace('/workspace')}
                    className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl theme-btn-3d px-6 text-sm font-bold text-white"
                  >
                    Enter Business Workspace
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => void handleGoogleSignIn()}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border-2 border-border bg-white px-4 text-sm font-bold text-slate-800 shadow-sm transition-all hover:border-primary hover:bg-slate-50 disabled:opacity-60"
                  >
                    {isSubmitting && googleAuthStage !== 'idle' ? (
                      <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    ) : (
                      <OfficialGoogleLogo className="h-4 w-4 shrink-0" />
                    )}
                    <span>Switch Gmail</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setScreenView('auth')}
                    className="inline-flex h-12 items-center justify-center rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                  >
                    Other Login
                  </button>
                </div>

                {googleAuthError ? (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900 space-y-2"
                  >
                    <div className="flex items-start gap-2">
                      <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                      <p className="font-semibold leading-relaxed">{googleAuthError.message}</p>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
              /* AUTH SCREEN (EXACT CLEAN REFERENCE LAYOUT) */
              <div className="space-y-6">
                {/* TOP 2-SEGMENT SWITCHER: LOGIN | SIGN UP */}
                <div className="grid grid-cols-2 rounded-2xl border border-blue-100 bg-blue-50/70 p-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMainMode('login');
                      setSignUpSubView('choose');
                    }}
                    className={cn(
                      'flex flex-col items-center justify-center rounded-xl px-4 py-3 text-center transition-all',
                      mainMode === 'login' || mainMode === 'forgot'
                        ? 'bg-gradient-to-r from-blue-600 to-indigo-700 text-white shadow-md shadow-blue-600/25'
                        : 'text-[#0b2360] hover:bg-white/70'
                    )}
                  >
                    <span className="inline-flex items-center gap-2 text-base font-bold sm:text-lg">
                      <User className="h-5 w-5" />
                      Login
                    </span>
                    <span
                      className={cn(
                        'mt-0.5 text-xs font-medium',
                        mainMode === 'login' || mainMode === 'forgot'
                          ? 'text-blue-100'
                          : 'text-slate-600'
                      )}
                    >
                      Access Your Account
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMainMode('signup');
                      setSignUpSubView('choose');
                    }}
                    className={cn(
                      'flex flex-col items-center justify-center rounded-xl px-4 py-3 text-center transition-all',
                      mainMode === 'signup'
                        ? 'bg-gradient-to-r from-blue-600 to-indigo-700 text-white shadow-md shadow-blue-600/25'
                        : 'text-[#0b2360] hover:bg-white/70'
                    )}
                  >
                    <span className="inline-flex items-center gap-2 text-base font-bold sm:text-lg">
                      <UserPlus className="h-5 w-5" />
                      Sign Up
                    </span>
                    <span
                      className={cn(
                        'mt-0.5 text-xs font-medium',
                        mainMode === 'signup' ? 'text-blue-100' : 'text-slate-600'
                      )}
                    >
                      Create New Account
                    </span>
                  </button>
                </div>

                {/* ================= SIGN UP MODE ================= */}
                {mainMode === 'signup' ? (
                  signUpSubView === 'choose' ? (
                    <div className="space-y-6">
                      {/* Centered Section Title with Clean Lines */}
                      <div className="text-center">
                        <div className="flex items-center justify-center gap-4">
                          <span className="hidden h-px flex-1 bg-blue-200 sm:block" />
                          <h1 className="text-2xl font-extrabold tracking-tight text-[#0b1f54] sm:text-3xl">
                            Create Your Account
                          </h1>
                          <span className="hidden h-px flex-1 bg-blue-200 sm:block" />
                        </div>
                        <p className="mt-1 text-sm font-medium text-slate-600">
                          Choose Your Sign Up Method
                        </p>
                      </div>

                      {/* LIVE GOOGLE AUTH PROGRESS BANNER */}
                      {googleAuthStage !== 'idle' ? (
                        <div className="flex items-center justify-center gap-3 rounded-2xl border-2 border-primary/30 bg-primary/5 px-4 py-3 text-sm font-bold text-primary">
                          <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                          <span>{GOOGLE_AUTH_STAGE_LABELS[googleAuthStage]}</span>
                        </div>
                      ) : null}

                      {/* ACTIONABLE GOOGLE AUTH ERROR BANNER (NO DUMMY FALLBACK) */}
                      {googleAuthError ? (
                        <div
                          role="alert"
                          className="rounded-2xl border-2 border-rose-200 bg-rose-50/90 p-4 text-left space-y-2.5"
                        >
                          <div className="flex items-start gap-2.5">
                            <AlertCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-extrabold uppercase tracking-wide text-rose-800">
                                Google Sign-In Could Not Complete
                              </p>
                              <p className="mt-1 text-xs font-medium text-rose-900 leading-relaxed">
                                {googleAuthError.message}
                              </p>
                              {googleAuthError.unauthorizedHost ? (
                                <p className="mt-1.5 text-[11px] font-semibold text-rose-700">
                                  Authorized domain to add:{' '}
                                  <code className="rounded bg-white px-1.5 py-0.5 font-mono text-rose-900 border border-rose-200">
                                    {googleAuthError.unauthorizedHost}
                                  </code>
                                </p>
                              ) : null}
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2 pl-7">
                            <button
                              type="button"
                              disabled={isSubmitting}
                              onClick={() => void handleGoogleSignIn()}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60"
                            >
                              Try Google Sign-In Again
                            </button>
                            <button
                              type="button"
                              onClick={() => setGoogleAuthError(null)}
                              className="inline-flex items-center rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-50"
                            >
                              Dismiss
                            </button>
                          </div>
                        </div>
                      ) : null}

                      {/* 3 NEAT SIGN UP METHOD CARDS (BLUE GOOGLE / GREEN MANUAL / PURPLE MOBILE) */}
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        {/* CARD 1: SIGN UP WITH GOOGLE (REAL OFFICIAL GOOGLE OAUTH ACCOUNT CHOOSER) */}
                        <div className="flex flex-col items-center justify-between rounded-2xl border-2 border-sky-200 bg-gradient-to-b from-sky-50/90 to-blue-50/40 p-5 text-center shadow-sm transition-all hover:border-primary hover:shadow-md">
                          <div className="flex flex-col items-center">
                            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white shadow-md ring-1 ring-sky-100">
                              <OfficialGoogleLogo className="h-10 w-10" />
                            </div>
                            <h2 className="mt-4 text-lg font-bold leading-snug text-[#0b1f54]">
                              Sign Up with Google
                            </h2>
                            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                              Select your Gmail account — existing account opens or new account is created automatically
                            </p>
                          </div>

                          <div className="mt-5 w-full">
                            <GoogleSignInButton
                              onClick={() => void handleGoogleSignIn()}
                              loading={isSubmitting && googleAuthStage !== 'idle'}
                              stage={googleAuthStage}
                              disabled={isSubmitting}
                              variant="primary"
                              label="Continue with Google"
                              className="rounded-xl px-3 py-2.5 text-xs"
                            />
                          </div>
                        </div>

                        {/* CARD 2: SIGN UP MANUALLY */}
                        <div className="flex flex-col items-center justify-between rounded-2xl border border-emerald-200 bg-gradient-to-b from-emerald-50/90 to-green-50/40 p-5 text-center transition-all hover:border-emerald-400 hover:shadow-md">
                          <div className="flex flex-col items-center">
                            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm">
                              <User className="h-9 w-9" />
                            </div>
                            <h2 className="mt-4 text-lg font-bold leading-snug text-[#0b1f54]">
                              Sign Up Manually
                            </h2>
                            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                              Create account with your details
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => setSignUpSubView('manual')}
                            className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-green-700 px-3 text-xs font-bold text-white shadow-sm transition-all hover:brightness-110 whitespace-nowrap"
                          >
                            <PenLine className="h-4 w-4" />
                            Sign Up Manually
                          </button>
                        </div>

                        {/* CARD 3: SIGN UP WITH MOBILE NUMBER */}
                        <div className="flex flex-col items-center justify-between rounded-2xl border border-purple-200 bg-gradient-to-b from-purple-50/90 to-violet-50/40 p-5 text-center transition-all hover:border-purple-400 hover:shadow-md">
                          <div className="flex flex-col items-center">
                            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-indigo-700 shadow-sm ring-1 ring-purple-100">
                              <Smartphone className="h-9 w-9" />
                            </div>
                            <h2 className="mt-4 text-lg font-bold leading-snug text-[#0b1f54]">
                              Sign Up with Mobile Number
                            </h2>
                            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                              Get OTP and create account
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setOtpSentCode(null);
                              setOtpInput('');
                              setSignUpSubView('mobile');
                            }}
                            className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-700 px-3 text-xs font-bold text-white shadow-sm transition-all hover:brightness-110 whitespace-nowrap"
                          >
                            <Smartphone className="h-4 w-4" />
                            Continue with Mobile
                          </button>
                        </div>
                      </div>

                      {/* OR DIVIDER */}
                      <div className="flex items-center gap-4">
                        <span className="h-px flex-1 bg-slate-200" />
                        <span className="rounded-lg bg-blue-50 px-4 py-1 text-xs font-bold text-[#0b1f54]">
                          OR
                        </span>
                        <span className="h-px flex-1 bg-slate-200" />
                      </div>

                      {/* ALREADY HAVE AN ACCOUNT STRIP */}
                      <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-blue-100 bg-blue-50/60 px-5 py-3.5 sm:flex-row">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
                            <ShieldCheck className="h-5 w-5" />
                          </div>
                          <div>
                            <div className="text-sm font-bold text-[#0b1f54]">
                              Already have an account?
                            </div>
                            <p className="text-xs text-slate-600">
                              Login to your account and enjoy all features
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setMainMode('login')}
                          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-5 text-sm font-bold text-[#0b1f54] shadow-sm transition-colors hover:bg-blue-600 hover:text-white whitespace-nowrap shrink-0"
                        >
                          Go to Login
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ) : signUpSubView === 'manual' ? (
                    /* CLEAN MANUAL SIGN UP FORM */
                    <form
                      onSubmit={(e) => handleSignUpSubmit(e, 'manual')}
                      className="space-y-4"
                    >
                      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                        <button
                          type="button"
                          onClick={() => setSignUpSubView('choose')}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" />
                          Back to Sign Up Methods
                        </button>
                        <span className="text-xs font-semibold text-emerald-700">
                          Manual Sign Up
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            Business / Owner Name
                          </label>
                          <input
                            type="text"
                            required
                            value={vendorName}
                            onChange={(e) => setVendorName(e.target.value)}
                            placeholder="e.g. Sharma Electronics"
                            className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            Business Category
                          </label>
                          <select
                            value={businessType}
                            onChange={(e) => setBusinessType(e.target.value)}
                            className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                          >
                            {BUSINESS_TYPES.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            Gmail / Email Address
                          </label>
                          <input
                            type="email"
                            required
                            value={emailInput}
                            onChange={(e) => setEmailInput(e.target.value)}
                            placeholder="yourname@gmail.com"
                            className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            Create Password (6+ chars)
                          </label>
                          <div className="relative">
                            <input
                              type={showPassword ? 'text' : 'password'}
                              required
                              minLength={6}
                              value={passwordInput}
                              onChange={(e) => setPasswordInput(e.target.value)}
                              placeholder="Enter strong password"
                              className="h-11 w-full rounded-xl border border-slate-300 bg-white pl-3.5 pr-10 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword((v) => !v)}
                              aria-label="Toggle password visibility"
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                            >
                              {showPassword ? (
                                <EyeOff className="h-4 w-4" />
                              ) : (
                                <Eye className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            Mobile Number (Optional)
                          </label>
                          <input
                            type="tel"
                            value={mobileInput}
                            onChange={(e) => setMobileInput(e.target.value)}
                            placeholder="10-digit mobile number"
                            className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            Agent Referral ID{' '}
                            {referralIdRequired ? (
                              <span className="text-red-600 font-bold">(Required *)</span>
                            ) : (
                              '(Optional)'
                            )}
                          </label>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              required={referralIdRequired}
                              value={referralInput}
                              onChange={(e) => setReferralInput(e.target.value.toUpperCase())}
                              placeholder="e.g. REF-SUP884"
                              className="h-11 flex-1 rounded-xl border border-slate-300 bg-white px-3.5 text-sm uppercase text-slate-900 focus:border-blue-600 focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={!referralInput.trim() || isVerifyingReferral}
                              onClick={() => void verifyAgentReferral(referralInput)}
                              className="h-11 rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50"
                            >
                              {isVerifyingReferral ? '...' : 'Verify'}
                            </button>
                          </div>
                          {verifiedAgent?.valid ? (
                            <p className="mt-1 text-xs font-medium text-emerald-700">
                              Verified: {verifiedAgent.agentName || verifiedAgent.referralId}
                            </p>
                          ) : referralError ? (
                            <p className="mt-1 text-xs font-medium text-red-600">
                              {referralError}
                            </p>
                          ) : null}
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-green-700 px-5 text-sm font-bold text-white shadow-md shadow-emerald-600/20 transition-all hover:brightness-110 disabled:opacity-60"
                      >
                        {isSubmitting ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" />
                        )}
                        Create Vendor Account
                      </button>
                    </form>
                  ) : (
                    /* CLEAN MOBILE OTP SIGN UP FORM */
                    <form
                      onSubmit={(e) => handleSignUpSubmit(e, 'mobile')}
                      className="space-y-4"
                    >
                      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                        <button
                          type="button"
                          onClick={() => setSignUpSubView('choose')}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" />
                          Back to Sign Up Methods
                        </button>
                        <span className="text-xs font-semibold text-purple-700">
                          Mobile OTP Sign Up
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            Business / Owner Name
                          </label>
                          <input
                            type="text"
                            required
                            value={vendorName}
                            onChange={(e) => setVendorName(e.target.value)}
                            placeholder="e.g. Verma Traders"
                            className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-purple-600 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            Mobile Number (+91)
                          </label>
                          <div className="flex gap-2">
                            <input
                              type="tel"
                              required
                              value={mobileInput}
                              onChange={(e) => setMobileInput(e.target.value)}
                              placeholder="9876543210"
                              className="h-11 flex-1 rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-purple-600 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={handleSendMobileOtp}
                              className="h-11 rounded-xl bg-purple-600 px-4 text-xs font-bold text-white transition-colors hover:bg-purple-700 whitespace-nowrap"
                            >
                              {otpSentCode ? 'Resend OTP' : 'Get OTP'}
                            </button>
                          </div>
                        </div>
                      </div>

                      {otpSentCode ? (
                        <div className="rounded-xl border border-purple-200 bg-purple-50/70 px-4 py-2.5 text-xs text-purple-900">
                          Instant Verification OTP: <strong className="font-mono text-sm">{otpSentCode}</strong>
                        </div>
                      ) : null}

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            6-Digit OTP Code
                          </label>
                          <input
                            type="text"
                            required
                            maxLength={6}
                            value={otpInput}
                            onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                            placeholder="Enter 6-digit OTP"
                            className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm tracking-widest text-slate-900 focus:border-purple-600 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            Set Login Password (6+ chars)
                          </label>
                          <input
                            type={showPassword ? 'text' : 'password'}
                            required
                            minLength={6}
                            value={passwordInput}
                            onChange={(e) => setPasswordInput(e.target.value)}
                            placeholder="Create password"
                            className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-purple-600 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                          Agent Referral ID{' '}
                          {referralIdRequired ? (
                            <span className="text-red-600 font-bold">(Required *)</span>
                          ) : (
                            '(Optional)'
                          )}
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            required={referralIdRequired}
                            value={referralInput}
                            onChange={(e) => setReferralInput(e.target.value.toUpperCase())}
                            placeholder="e.g. REF-SUP884"
                            className="h-11 flex-1 rounded-xl border border-slate-300 bg-white px-3.5 text-sm uppercase text-slate-900 focus:border-purple-600 focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={!referralInput.trim() || isVerifyingReferral}
                            onClick={() => void verifyAgentReferral(referralInput)}
                            className="h-11 rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50"
                          >
                            {isVerifyingReferral ? '...' : 'Verify'}
                          </button>
                        </div>
                        {verifiedAgent?.valid ? (
                          <p className="mt-1 text-xs font-medium text-emerald-700">
                            Verified: {verifiedAgent.agentName || verifiedAgent.referralId}
                          </p>
                        ) : referralError ? (
                          <p className="mt-1 text-xs font-medium text-red-600">
                            {referralError}
                          </p>
                        ) : null}
                      </div>

                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-700 px-5 text-sm font-bold text-white shadow-md shadow-purple-600/20 transition-all hover:brightness-110 disabled:opacity-60"
                      >
                        {isSubmitting ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Smartphone className="h-4 w-4" />
                        )}
                        Verify OTP &amp; Create Account
                      </button>
                    </form>
                  )
                ) : mainMode === 'login' ? (
                  /* ================= LOGIN MODE ================= */
                  <div className="space-y-5">
                    <div className="text-center">
                      <div className="flex items-center justify-center gap-4">
                        <span className="hidden h-px flex-1 bg-blue-200 sm:block" />
                        <h1 className="text-2xl font-extrabold tracking-tight text-[#0b1f54] sm:text-3xl">
                          Login to Your Account
                        </h1>
                        <span className="hidden h-px flex-1 bg-blue-200 sm:block" />
                      </div>
                      <p className="mt-1 text-sm font-medium text-slate-600">
                        Access your DukaanGo business workspace securely
                      </p>
                    </div>

                    {/* Premium 3D 1-Click Google Login / Auto-Signup Button */}
                    <GoogleSignInButton
                      onClick={() => void handleGoogleSignIn()}
                      loading={isSubmitting && googleAuthStage !== 'idle'}
                      stage={googleAuthStage}
                      disabled={isSubmitting}
                      variant="elevated"
                      label="Continue with Google"
                      sublabel="Select Gmail to sign in or auto-create your account"
                    />

                    {googleAuthError ? (
                      <div
                        role="alert"
                        className="rounded-2xl border-2 border-rose-200 bg-rose-50/90 p-3.5 text-left space-y-2"
                      >
                        <div className="flex items-start gap-2.5">
                          <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-rose-900 leading-relaxed">
                              {googleAuthError.message}
                            </p>
                            {googleAuthError.unauthorizedHost ? (
                              <p className="mt-1 text-[11px] font-semibold text-rose-700">
                                Domain:{' '}
                                <code className="rounded bg-white px-1.5 py-0.5 font-mono text-rose-900 border border-rose-200">
                                  {googleAuthError.unauthorizedHost}
                                </code>
                              </p>
                            ) : null}
                          </div>
                        </div>
                        <div className="flex gap-2 pl-6">
                          <button
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => void handleGoogleSignIn()}
                            className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60"
                          >
                            Retry Google Sign-In
                          </button>
                          <button
                            type="button"
                            onClick={() => setGoogleAuthError(null)}
                            className="rounded-lg border border-rose-300 bg-white px-3 py-1 text-xs font-semibold text-rose-800 hover:bg-rose-50"
                          >
                            Dismiss
                          </button>
                        </div>
                      </div>
                    ) : null}

                    <div className="flex items-center gap-3">
                      <span className="h-px flex-1 bg-slate-200" />
                      <span className="text-xs font-semibold text-slate-400">
                        OR LOGIN WITH CREDENTIALS
                      </span>
                      <span className="h-px flex-1 bg-slate-200" />
                    </div>

                    {/* Email vs Mobile Toggle */}
                    <div className="inline-flex w-full rounded-xl bg-slate-100 p-1">
                      <button
                        type="button"
                        onClick={() => setLoginMethod('email')}
                        className={cn(
                          'flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-xs font-bold transition-colors',
                          loginMethod === 'email'
                            ? 'bg-white text-[#0b1f54] shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        )}
                      >
                        <Mail className="h-3.5 w-3.5" />
                        Gmail / Email
                      </button>
                      <button
                        type="button"
                        onClick={() => setLoginMethod('mobile')}
                        className={cn(
                          'flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-xs font-bold transition-colors',
                          loginMethod === 'mobile'
                            ? 'bg-white text-[#0b1f54] shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        )}
                      >
                        <Phone className="h-3.5 w-3.5" />
                        Mobile Number
                      </button>
                    </div>

                    <form onSubmit={handleLoginSubmit} className="space-y-4">
                      {loginMethod === 'email' ? (
                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            Gmail / Email Address
                          </label>
                          <input
                            type="email"
                            required
                            value={emailInput}
                            onChange={(e) => setEmailInput(e.target.value)}
                            placeholder="yourname@gmail.com"
                            className="h-11 w-full rounded-xl border border-slate-300 bg-white px-4 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                          />
                        </div>
                      ) : (
                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            Registered Mobile Number
                          </label>
                          <input
                            type="tel"
                            required
                            value={mobileInput}
                            onChange={(e) => setMobileInput(e.target.value)}
                            placeholder="10-digit mobile number"
                            className="h-11 w-full rounded-xl border border-slate-300 bg-white px-4 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                          />
                        </div>
                      )}

                      <div>
                        <div className="mb-1.5 flex items-center justify-between">
                          <label className="text-xs font-semibold text-slate-700">Password</label>
                          <button
                            type="button"
                            onClick={() => setMainMode('forgot')}
                            className="text-xs font-semibold text-blue-600 hover:underline"
                          >
                            Forgot Password?
                          </button>
                        </div>
                        <div className="relative">
                          <input
                            type={showPassword ? 'text' : 'password'}
                            required
                            value={passwordInput}
                            onChange={(e) => setPasswordInput(e.target.value)}
                            placeholder="Enter your password"
                            className="h-11 w-full rounded-xl border border-slate-300 bg-white pl-4 pr-10 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((v) => !v)}
                            aria-label="Toggle password visibility"
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                          >
                            {showPassword ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-700 px-5 text-sm font-bold text-white shadow-md shadow-blue-600/25 transition-all hover:brightness-110 disabled:opacity-60"
                      >
                        {isSubmitting ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <ArrowRight className="h-4 w-4" />
                        )}
                        Login to Workspace
                      </button>
                    </form>

                    {/* Switch to Sign Up Strip */}
                    <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-blue-100 bg-blue-50/60 px-5 py-3.5 sm:flex-row">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
                          <Sparkles className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="text-sm font-bold text-[#0b1f54]">
                            New to DukaanGo?
                          </div>
                          <p className="text-xs text-slate-600">
                            Create your business account in seconds
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setMainMode('signup');
                          setSignUpSubView('choose');
                        }}
                        className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-5 text-sm font-bold text-[#0b1f54] shadow-sm transition-colors hover:bg-blue-600 hover:text-white whitespace-nowrap shrink-0"
                      >
                        Go to Sign Up
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  /* ================= FORGOT PASSWORD MODE ================= */
                  <form onSubmit={handleForgotPasswordSubmit} className="space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <button
                        type="button"
                        onClick={() => setMainMode('login')}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Back to Login
                      </button>
                      <span className="text-xs font-semibold text-slate-500">Reset Password</span>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                        Registered Email / Gmail
                      </label>
                      <input
                        type="email"
                        required
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        placeholder="yourname@gmail.com"
                        className="h-11 w-full rounded-xl border border-slate-300 bg-white px-4 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                        New Password (Optional for local account instant reset)
                      </label>
                      <input
                        type="password"
                        value={passwordInput}
                        onChange={(e) => setPasswordInput(e.target.value)}
                        placeholder="Enter new 6+ char password"
                        className="h-11 w-full rounded-xl border border-slate-300 bg-white px-4 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-bold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
                    >
                      {isSubmitting ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <KeyRound className="h-4 w-4" />
                      )}
                      Send Reset Link / Update Password
                    </button>
                  </form>
                )}

                {/* BOTTOM 3-PILLAR TRUST BAR (EXACT MATCH TO REFERENCE) */}
                <div className="grid grid-cols-1 divide-y divide-blue-100 rounded-2xl border border-blue-100 bg-slate-50/80 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                  <div className="flex items-center justify-center gap-2.5 px-3 py-3 text-left">
                    <Zap className="h-5 w-5 shrink-0 text-amber-500" />
                    <div className="text-xs font-bold leading-tight text-[#0b1f54]">
                      Quick Access
                      <div className="font-medium text-slate-600">in Seconds</div>
                    </div>
                  </div>
                  <div className="flex items-center justify-center gap-2.5 px-3 py-3 text-left">
                    <Shield className="h-5 w-5 shrink-0 text-blue-600" />
                    <div className="text-xs font-bold leading-tight text-[#0b1f54]">
                      Your Data is
                      <div className="font-medium text-slate-600">100% Secure</div>
                    </div>
                  </div>
                  <div className="flex items-center justify-center gap-2.5 px-3 py-3 text-left">
                    <Headphones className="h-5 w-5 shrink-0 text-indigo-600" />
                    <div className="text-xs font-bold leading-tight text-[#0b1f54]">
                      24x7 Support
                      <div className="font-medium text-slate-600">Always Here</div>
                    </div>
                  </div>
                </div>

                {/* TERMS & PRIVACY LINE */}
                <p className="text-center text-xs text-slate-600">
                  By continuing, you agree to our{' '}
                  <button
                    type="button"
                    onClick={() => setPolicyModal('terms')}
                    className="font-semibold text-blue-700 underline underline-offset-2 hover:text-blue-900"
                  >
                    Terms of Service
                  </button>{' '}
                  and{' '}
                  <button
                    type="button"
                    onClick={() => setPolicyModal('privacy')}
                    className="font-semibold text-blue-700 underline underline-offset-2 hover:text-blue-900"
                  >
                    Privacy Policy
                  </button>
                  .
                </p>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Real Google Account Selection is handled exclusively by Google's official OAuth 2.0 popup */}

      {/* TERMS / PRIVACY MODAL */}
      {policyModal ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
          onClick={() => setPolicyModal(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-base font-bold text-slate-900">
                {policyModal === 'terms' ? 'Terms of Service' : 'Privacy Policy'}
              </h2>
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-slate-600">
              {policyModal === 'terms'
                ? 'By creating a DukaanGo vendor account, you manage your own invoices, client records, bookings, and subscription preferences transparently. You may cancel or update your membership plan anytime from Billing settings.'
                : 'Your business records, customer phone numbers, invoices, and account credentials are isolated to your vendor account with role-based database security rules. We never sell or expose your private client data.'}
            </p>
            <button
              type="button"
              onClick={() => setPolicyModal(null)}
              className="mt-5 h-10 w-full rounded-xl bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Close
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
