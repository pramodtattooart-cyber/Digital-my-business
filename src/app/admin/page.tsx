'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useCollection, useDoc, useFirebase, useMemoFirebase, useUser, useAuth } from '@/firebase';
import { collection, doc, getDoc, onSnapshot, orderBy, query } from 'firebase/firestore';
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  getRedirectResult,
  linkWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updatePassword,
} from 'firebase/auth';
import {
  clearInMemoryAdminSession,
  getInMemoryAdminToken,
  setInMemoryAdminSession,
} from '@/lib/admin-session-memory';
import { useToast } from '@/hooks/use-toast';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Users,
  Store,
  CreditCard,
  BarChart3,
  ShieldCheck,
  UserCheck,
  Loader2,
  Banknote,
  Sliders,
  CheckCircle2,
  AlertTriangle,
  KeyRound,
  Lock,
  Mail,
  Eye,
  EyeOff,
  LogOut,
  RefreshCw,
  Crown,
  ArrowRight,
  Clock,
  XCircle,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

import { AdminSidebar, type ModuleLiveState } from '@/components/admin/admin-sidebar';
import { AdminHeader } from '@/components/admin/admin-header';
import { FeatureManagement, ALL_VENDOR_FEATURE_KEYS } from '@/components/admin/feature-management';
import { VendorManagement } from '@/components/admin/vendor-management';
import { SubscriptionManagement } from '@/components/admin/subscription-management';
import { SystemSettings } from '@/components/admin/system-settings';
import { ActivityLogs } from '@/components/admin/activity-logs';
import { WebsiteControl } from '@/components/admin/website-control';
import { ProductManagement } from '@/components/admin/product-management';
import { CategoryManagement } from '@/components/admin/category-management';
import { ServiceManagement } from '@/components/admin/service-management';
import { OrderManagement } from '@/components/admin/order-management';
import { BookingManagement } from '@/components/admin/booking-management';
import { AdsManagement } from '@/components/admin/ads-management';
import { PromotionManagement } from '@/components/admin/promotion-management';
import { PaymentManagement } from '@/components/admin/payment-management';
import { FinanceHub } from '@/components/admin/finance-hub';
import { PlanManagement } from '@/components/admin/plan-management';
import { NotificationManagement } from '@/components/admin/notification-management';
import { SocialHubControl } from '@/components/admin/social-hub-control';
import { SeoManager } from '@/components/admin/seo-manager';
import { ApiManager } from '@/components/admin/api-manager';
import { SystemHealth } from '@/components/admin/system-health';
import { SecurityHub } from '@/components/admin/security-hub';
import { MasterReports } from '@/components/admin/master-reports';
import { RecruitmentHub } from '@/components/admin/recruitment-hub';
import { JobApplicationsList } from '@/components/admin/job-applications-list';
import { JobApplicationDetail } from '@/components/admin/job-application-detail';
import { VendorApprovals } from '@/components/admin/vendor-approvals';
import { GatewayManagement } from '@/components/admin/gateway-management';
import { GoogleIntegrationStats } from '@/components/admin/google-integration-stats';
import { ReferralManagement } from '@/components/admin/referral-management';
import { InstagramIntegrationControl } from '@/components/admin/instagram-integration-control';
import { CatalogueDomainManager } from '@/components/admin/catalogue-domain-manager';
import {
  AdminCloudStoreSync,
  AdminOnboardingOverview,
} from '@/components/admin/admin-ops-modules';
import {
  resolveVendorApprovalStatus,
  summarizePaymentGateways,
} from '@/lib/admin-live-utils';

/**
 * Standalone Executive Admin Console
 * Completely isolated from Home/Vendor UI — zero shared components from components/app.
 * All modules share real-time Firestore state and cross-navigation.
 */
export default function AdminPage() {
  const { firestore, areServicesAvailable } = useFirebase();
  const { user, isUserLoading } = useUser();
  const auth = useAuth();
  const router = useRouter();
  const { toast } = useToast();

  const [currentView, setCurrentView] = useState('dashboard');
  const [selectedApplicantId, setSelectedApplicantId] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  const [isAdminAuthBusy, setIsAdminAuthBusy] = useState(false);
  const [adminAuthTab, setAdminAuthTab] = useState<'login' | 'password'>('login');
  const [adminEmail, setAdminEmail] = useState('pramodmehandiarts@gmail.com');
  const [adminPassword, setAdminPassword] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [confirmAdminPassword, setConfirmAdminPassword] = useState('');
  const [showAdminPass, setShowAdminPass] = useState(false);
  const [adminAuthNotice, setAdminAuthNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [authTokenTick, setAuthTokenTick] = useState(0);
  const [isAutoReloadingOwner, setIsAutoReloadingOwner] = useState(false);
  const autoReloadAttemptedUidRef = React.useRef<string | null>(null);
  const [serverAuthStatus, setServerAuthStatus] = useState<{
    loaded: boolean;
    source: 'env' | 'claimed' | 'unclaimed';
    needsSetup: boolean;
    authenticated: boolean;
    sessionEmail: string | null;
  }>({
    loaded: false,
    source: 'unclaimed',
    needsSetup: false,
    authenticated: false,
    sessionEmail: null,
  });
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirmPassword, setSetupConfirmPassword] = useState('');

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const handleAdminNavigate = (event: Event) => {
      const detail = (event as CustomEvent<{ view?: string }>).detail;
      if (detail?.view) {
        setCurrentView(detail.view);
      }
    };
    window.addEventListener('dmb:admin-navigate', handleAdminNavigate);
    return () => window.removeEventListener('dmb:admin-navigate', handleAdminNavigate);
  }, []);

  // Load server-side admin passcode status & verify any in-memory Bearer token
  useEffect(() => {
    let active = true;
    const token = getInMemoryAdminToken();
    fetch('/api/admin/auth', {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (!data.authenticated && token) {
          clearInMemoryAdminSession();
        }
        setServerAuthStatus({
          loaded: true,
          source: data.source || 'unclaimed',
          needsSetup: Boolean(data.needsSetup),
          authenticated: Boolean(data.authenticated),
          sessionEmail: data.sessionEmail || null,
        });
      })
      .catch(() => {
        if (active) {
          setServerAuthStatus((prev) => ({ ...prev, loaded: true }));
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const mapAdminAuthErr = (err: any) => {
    const code = String(err?.code || '');
    if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
      return 'Incorrect password. Use your Admin password below or sign in with Google.';
    }
    if (code === 'auth/user-not-found') {
      return 'No password account found in Firebase. Sign in with Google or set up an Admin password below.';
    }
    if (code === 'auth/operation-not-allowed') {
      return 'Firebase Email/Password sign-in is disabled on this project. Use "Continue with Google (Admin)" or the Admin Password login below.';
    }
    if (code === 'auth/unauthorized-domain') {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      return `Google Sign-In is not authorized on "${host}" yet. Add "${host}" in Firebase Console -> Authentication -> Authorized domains, or unlock using Admin Password below.`;
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return 'Google Sign-In window was closed before finishing. Click "Continue with Google (Admin)" again.';
    }
    if (code === 'auth/requires-recent-login') {
      return 'Please sign in again with Google first, then set your new password.';
    }
    if (code === 'auth/provider-already-linked') {
      return 'Password is already linked. Enter your new password to update it.';
    }
    if (code === 'auth/popup-blocked') {
      return 'Popup was blocked by the browser. Allow popups or use Admin Password below.';
    }
    return err?.message || 'Authentication failed. Please try again.';
  };

  // Handle Google redirect sign-in return if popup was blocked
  useEffect(() => {
    if (!auth || !mounted) return;
    let hasPendingRedirect = false;
    try {
      hasPendingRedirect = window.sessionStorage.getItem('pending_admin_google_redirect') === '1';
      if (hasPendingRedirect) window.sessionStorage.removeItem('pending_admin_google_redirect');
    } catch {
      hasPendingRedirect = false;
    }
    if (!hasPendingRedirect) return;

    getRedirectResult(auth)
      .then(async (res) => {
        if (!res?.user) return;
        await res.user.reload().catch(() => {});
        await res.user.getIdToken(true).catch(() => {});
        setAuthTokenTick((t) => t + 1);
      })
      .catch((err) => {
        const msg = mapAdminAuthErr(err);
        setAdminAuthNotice({ type: 'error', text: msg });
      });
  }, [auth, mounted]);

  // Check trusted /admins/{uid} document
  const adminDocRef = useMemoFirebase(() => {
    if (!firestore || !areServicesAvailable || !user) return null;
    return doc(firestore, 'admins', user.uid);
  }, [firestore, areServicesAvailable, user?.uid]);
  const { data: adminRecord, isLoading: isAdminDocLoading } = useDoc(adminDocRef);

  const isOwnerEmailMatch = Boolean(
    user && user.email?.toLowerCase() === 'pramodmehandiarts@gmail.com'
  );

  useEffect(() => {
    if (!user || !isOwnerEmailMatch || user.emailVerified) return;
    if (autoReloadAttemptedUidRef.current === user.uid) return;
    autoReloadAttemptedUidRef.current = user.uid;
    let active = true;
    setIsAutoReloadingOwner(true);
    user
      .reload()
      .then(() => user.getIdToken(true))
      .catch(() => {})
      .finally(() => {
        if (active) {
          setAuthTokenTick((t) => t + 1);
          setIsAutoReloadingOwner(false);
        }
      });
    return () => {
      active = false;
    };
  }, [user, isOwnerEmailMatch]);

  const isVerifiedOwnerEmail = Boolean(
    isOwnerEmailMatch && (user?.emailVerified === true || auth?.currentUser?.emailVerified === true)
  );
  const hasPasswordProvider = Boolean(
    user?.providerData?.some((p) => p.providerId === 'password')
  );
  const canReadAdminFirestore = Boolean(isVerifiedOwnerEmail || adminRecord);
  const isVerifiedAdmin = Boolean(canReadAdminFirestore || serverAuthStatus.authenticated);
  const isCheckingAdmin =
    isUserLoading ||
    isAutoReloadingOwner ||
    !serverAuthStatus.loaded ||
    Boolean(user && !isVerifiedOwnerEmail && !serverAuthStatus.authenticated && isAdminDocLoading);
  void authTokenTick;

  const handleAdminGoogleSignIn = async () => {
    if (!auth) {
      setAdminAuthNotice({
        type: 'error',
        text: 'Firebase Auth is not initialized yet. Please refresh and try again.',
      });
      return;
    }
    setIsAdminAuthBusy(true);
    setAdminAuthNotice(null);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({
        prompt: 'select_account',
        login_hint: 'pramodmehandiarts@gmail.com',
      });
      const res = await signInWithPopup(auth, provider);
      await res.user.reload().catch(() => {});
      await res.user.getIdToken(true).catch(() => {});
      setAuthTokenTick((t) => t + 1);

      const signedEmail = (res.user.email || '').toLowerCase();
      let hasAdminDoc = false;
      if (firestore && signedEmail !== 'pramodmehandiarts@gmail.com') {
        try {
          const snap = await getDoc(doc(firestore, 'admins', res.user.uid));
          hasAdminDoc = snap.exists();
        } catch {
          hasAdminDoc = false;
        }
      }

      if ((signedEmail === 'pramodmehandiarts@gmail.com' && res.user.emailVerified) || hasAdminDoc) {
        toast({ title: 'Admin Sign-In Verified', description: `Welcome, ${res.user.email}` });
        setAdminAuthNotice({
          type: 'success',
          text: `Signed in as ${res.user.email}. Opening Admin Console...`,
        });
      } else {
        const msg = `Signed in as ${res.user.email || 'unknown account'}, which does not have Admin access. Please choose pramodmehandiarts@gmail.com.`;
        setAdminAuthNotice({ type: 'error', text: msg });
        toast({ variant: 'destructive', title: 'Not an Admin Account', description: msg });
      }
    } catch (err: any) {
      if (err?.code === 'auth/popup-blocked') {
        try {
          const provider = new GoogleAuthProvider();
          provider.setCustomParameters({
            prompt: 'select_account',
            login_hint: 'pramodmehandiarts@gmail.com',
          });
          window.sessionStorage.setItem('pending_admin_google_redirect', '1');
          await signInWithRedirect(auth, provider);
          return;
        } catch (redirectErr: any) {
          const msg = mapAdminAuthErr(redirectErr);
          setAdminAuthNotice({ type: 'error', text: msg });
          toast({ variant: 'destructive', title: 'Sign-In Failed', description: msg });
        }
      } else {
        const msg = mapAdminAuthErr(err);
        setAdminAuthNotice({ type: 'error', text: msg });
        toast({ variant: 'destructive', title: 'Sign-In Failed', description: msg });
      }
    } finally {
      setIsAdminAuthBusy(false);
    }
  };

  const handleFirstRunAdminSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = adminEmail.trim().toLowerCase();
    if (setupPassword.length < 6) {
      setAdminAuthNotice({ type: 'error', text: 'Admin password must be at least 6 characters.' });
      return;
    }
    if (setupPassword !== setupConfirmPassword) {
      setAdminAuthNotice({ type: 'error', text: 'Passwords do not match.' });
      return;
    }
    setIsAdminAuthBusy(true);
    setAdminAuthNotice(null);
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'setup', email, password: setupPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok || !data?.token) {
        const msg = data?.error || 'Could not complete admin password setup.';
        setAdminAuthNotice({ type: 'error', text: msg });
        toast({ variant: 'destructive', title: 'Setup Failed', description: msg });
        return;
      }
      setInMemoryAdminSession(data.token, data.adminEmail || email);
      setSetupPassword('');
      setSetupConfirmPassword('');
      setServerAuthStatus({
        loaded: true,
        source: 'claimed',
        needsSetup: false,
        authenticated: true,
        sessionEmail: data.adminEmail || email,
      });
      toast({ title: 'Admin Password Created', description: 'Opening Admin Console...' });
    } catch {
      setAdminAuthNotice({
        type: 'error',
        text: 'Network error during admin setup. Please try again.',
      });
    } finally {
      setIsAdminAuthBusy(false);
    }
  };

  const handleAdminPasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = adminEmail.trim().toLowerCase();
    if (!email || !adminPassword) {
      setAdminAuthNotice({ type: 'error', text: 'Please enter both admin email and password.' });
      return;
    }
    setIsAdminAuthBusy(true);
    setAdminAuthNotice(null);
    try {
      if (!serverAuthStatus.needsSetup) {
        const serverRes = await fetch('/api/admin/auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'login', email, password: adminPassword }),
        }).catch(() => null);

        if (serverRes && serverRes.ok) {
          const data = await serverRes.json().catch(() => ({}));
          if (data?.ok && data?.token) {
            setInMemoryAdminSession(data.token, data.adminEmail || email);
            setAdminPassword('');
            setServerAuthStatus((prev) => ({
              ...prev,
              loaded: true,
              needsSetup: false,
              authenticated: true,
              sessionEmail: data.adminEmail || email,
            }));
            toast({ title: 'Admin Login Successful' });
            return;
          }
        }
      }

      if (auth) {
        const res = await signInWithEmailAndPassword(auth, email, adminPassword);
        await res.user.reload().catch(() => {});
        await res.user.getIdToken(true).catch(() => {});
        setAuthTokenTick((t) => t + 1);
        setAdminPassword('');
        if (res.user.email?.toLowerCase() === 'pramodmehandiarts@gmail.com' && !res.user.emailVerified) {
          setAdminAuthNotice({
            type: 'error',
            text: 'Password accepted, but Firebase needs a verified email token. Click "Send Verify Email" or "Continue with Google (Admin)" once to unlock.',
          });
        } else {
          toast({ title: 'Admin Login Successful' });
        }
        return;
      }

      setAdminAuthNotice({ type: 'error', text: 'Invalid admin email or password.' });
    } catch (err: any) {
      const msg = mapAdminAuthErr(err);
      setAdminAuthNotice({ type: 'error', text: msg });
      toast({ variant: 'destructive', title: 'Login Failed', description: msg });
    } finally {
      setIsAdminAuthBusy(false);
    }
  };

  const handleSendAdminPasswordReset = async () => {
    if (!auth) return;
    const email = (adminEmail || user?.email || 'pramodmehandiarts@gmail.com').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      setAdminAuthNotice({ type: 'error', text: 'Enter a valid admin email address.' });
      return;
    }
    setIsAdminAuthBusy(true);
    setAdminAuthNotice(null);
    try {
      await sendPasswordResetEmail(auth, email);
      const msg = `Password reset link sent to ${email}.`;
      setAdminAuthNotice({ type: 'success', text: msg });
      toast({ title: 'Reset Link Sent', description: msg });
    } catch (err: any) {
      const msg = mapAdminAuthErr(err);
      setAdminAuthNotice({ type: 'error', text: msg });
      toast({ variant: 'destructive', title: 'Reset Failed', description: msg });
    } finally {
      setIsAdminAuthBusy(false);
    }
  };

  const handleSetOrUpdateAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth || !user || !user.email) {
      setAdminAuthNotice({ type: 'error', text: 'Please sign in first.' });
      return;
    }
    if (newAdminPassword.length < 6) {
      setAdminAuthNotice({ type: 'error', text: 'New password must be at least 6 characters.' });
      return;
    }
    if (newAdminPassword !== confirmAdminPassword) {
      setAdminAuthNotice({ type: 'error', text: 'Passwords do not match.' });
      return;
    }
    setIsAdminAuthBusy(true);
    setAdminAuthNotice(null);
    try {
      if (hasPasswordProvider) {
        await updatePassword(user, newAdminPassword);
      } else {
        const cred = EmailAuthProvider.credential(user.email, newAdminPassword);
        await linkWithCredential(user, cred);
      }
      setNewAdminPassword('');
      setConfirmAdminPassword('');
      const msg = `Admin password saved for ${user.email}.`;
      setAdminAuthNotice({ type: 'success', text: msg });
      toast({ title: 'Admin Password Saved', description: msg });
    } catch (err: any) {
      const msg = mapAdminAuthErr(err);
      setAdminAuthNotice({ type: 'error', text: msg });
      toast({ variant: 'destructive', title: 'Password Update Failed', description: msg });
    } finally {
      setIsAdminAuthBusy(false);
    }
  };

  const handleSendVerification = async () => {
    if (!user) return;
    setIsAdminAuthBusy(true);
    setAdminAuthNotice(null);
    try {
      await sendEmailVerification(user);
      const msg = `Verification email sent to ${user.email}.`;
      setAdminAuthNotice({ type: 'success', text: msg });
      toast({ title: 'Verification Email Sent', description: msg });
    } catch (err: any) {
      const msg = err?.message || 'Please try again shortly.';
      setAdminAuthNotice({ type: 'error', text: msg });
      toast({ variant: 'destructive', title: 'Could Not Send Verification', description: msg });
    } finally {
      setIsAdminAuthBusy(false);
    }
  };

  const handleRefreshVerification = async () => {
    if (!user) return;
    setIsAdminAuthBusy(true);
    setAdminAuthNotice(null);
    try {
      await user.reload();
      await user.getIdToken(true);
      setAuthTokenTick((t) => t + 1);
      if (user.emailVerified) {
        toast({ title: 'Email Verified', description: 'Opening Admin Console...' });
      } else {
        setAdminAuthNotice({
          type: 'error',
          text: 'Still showing unverified. Open the email link in your inbox, or click "Continue with Google (Admin)".',
        });
      }
    } catch (err: any) {
      setAdminAuthNotice({ type: 'error', text: err?.message || 'Could not refresh status.' });
    } finally {
      setIsAdminAuthBusy(false);
    }
  };

  const handleSwitchAdminAccount = async () => {
    if (!auth) return;
    setIsAdminAuthBusy(true);
    try {
      await signOut(auth);
      setAdminAuthNotice({ type: 'success', text: 'Signed out. Now sign in with your Admin account.' });
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Sign-Out Failed', description: err?.message });
    } finally {
      setIsAdminAuthBusy(false);
    }
  };

  // --- REAL-TIME FIRESTORE SUBSCRIPTIONS (STRICTLY GATED TO VERIFIED FIRESTORE ADMINS) ---
  const vendorsRef = useMemoFirebase(() => {
    if (!firestore || !areServicesAvailable || !canReadAdminFirestore) return null;
    return collection(firestore, 'users');
  }, [firestore, areServicesAvailable, canReadAdminFirestore]);

  const vendorRequestsRef = useMemoFirebase(() => {
    if (!firestore || !areServicesAvailable || !canReadAdminFirestore) return null;
    return collection(firestore, 'vendor_requests');
  }, [firestore, areServicesAvailable, canReadAdminFirestore]);

  const plansRef = useMemoFirebase(() => {
    if (!firestore || !areServicesAvailable || !canReadAdminFirestore) return null;
    return query(collection(firestore, 'subscription_plans'), orderBy('price', 'asc'));
  }, [firestore, areServicesAvailable, canReadAdminFirestore]);

  const productsRef = useMemoFirebase(() => {
    if (!firestore || !areServicesAvailable || !canReadAdminFirestore) return null;
    return collection(firestore, 'products');
  }, [firestore, areServicesAvailable, canReadAdminFirestore]);

  const ordersRef = useMemoFirebase(() => {
    if (!firestore || !areServicesAvailable || !canReadAdminFirestore) return null;
    return collection(firestore, 'invoices');
  }, [firestore, areServicesAvailable, canReadAdminFirestore]);

  const bookingsRef = useMemoFirebase(() => {
    if (!firestore || !areServicesAvailable || !canReadAdminFirestore) return null;
    return collection(firestore, 'bookings');
  }, [firestore, areServicesAvailable, canReadAdminFirestore]);

  const { data: vendors, isLoading: isVendorsLoading } = useCollection<any>(vendorsRef);
  const { data: vendorRequests, isLoading: isRequestsLoading } = useCollection<any>(vendorRequestsRef);
  const { data: subscriptionPlans } = useCollection<any>(plansRef);
  const { data: products, isLoading: isProductsLoading } = useCollection<any>(productsRef);
  const { data: orders, isLoading: isOrdersLoading } = useCollection<any>(ordersRef);
  const { data: bookings } = useCollection<any>(bookingsRef);

  const [configDocs, setConfigDocs] = useState<Record<string, any>>({});

  // Public system_config docs
  useEffect(() => {
    if (!firestore || !areServicesAvailable) return;
    const publicDocIds = ['global', 'website', 'seo', 'social'] as const;
    const unsubs = publicDocIds.map((docId) =>
      onSnapshot(
        doc(firestore, 'system_config', docId),
        (snap) => {
          setConfigDocs((prev) => ({
            ...prev,
            [docId]: snap.exists() ? snap.data() : null,
          }));
        },
        (err) => {
          console.warn(`system_config/${docId} listener warning:`, err?.code || err?.message);
        }
      )
    );
    return () => unsubs.forEach((u) => u());
  }, [firestore, areServicesAvailable]);

  // Admin-only system_config docs
  useEffect(() => {
    if (!firestore || !areServicesAvailable || !canReadAdminFirestore) return;
    const adminDocIds = ['gateways', 'apis'] as const;
    const unsubs = adminDocIds.map((docId) =>
      onSnapshot(
        doc(firestore, 'system_config', docId),
        (snap) => {
          setConfigDocs((prev) => ({
            ...prev,
            [docId]: snap.exists() ? snap.data() : null,
          }));
        },
        () => {}
      )
    );
    return () => unsubs.forEach((u) => u());
  }, [firestore, areServicesAvailable, canReadAdminFirestore]);

  // --- UNIFIED LIVE METRICS ACROSS ALL MODULES ---
  const stats = useMemo(() => {
    const vendorList = vendors || [];
    const reqList = vendorRequests || [];
    const reqByUid = new Map<string, any>();
    reqList.forEach((r) => {
      const uid = r.userId || r.vendorId;
      if (uid) reqByUid.set(uid, r);
    });

    let approvedVendors = 0;
    let pendingVendors = 0;
    let rejectedVendors = 0;
    let suspendedVendors = 0;

    vendorList.forEach((v) => {
      const status = resolveVendorApprovalStatus(v, reqByUid.get(v.uid || v.id));
      if (status === 'Approved') approvedVendors += 1;
      else if (status === 'Pending') pendingVendors += 1;
      else if (status === 'Rejected') rejectedVendors += 1;
      else suspendedVendors += 1;
    });

    // Include standalone pending vendor_requests whose user doc does not exist yet
    const existingUids = new Set(vendorList.map((v) => v.uid || v.id));
    const standalonePending = reqList.filter((r) => {
      const uid = r.userId || r.vendorId;
      const isPending = String(r.status || 'Pending').toLowerCase() === 'pending';
      return isPending && (!uid || !existingUids.has(uid));
    }).length;

    const totalPendingApprovals = pendingVendors + standalonePending;
    const totalRevenueNum = (orders || []).reduce(
      (acc, o) => acc + (Number(o.totalAmount) || 0),
      0
    );
    const activeSubs = vendorList.filter(
      (v) => v.subscription?.status === 'ACTIVE' || v.subscription?.status === 'TRIAL'
    ).length;

    const plansList = subscriptionPlans || [];
    const activePlansCount = plansList.filter((p) => p.isActive !== false).length;
    const gatewaySummary = summarizePaymentGateways(configDocs.gateways);

    return {
      totalVendors: vendorList.length,
      approvedVendors,
      pendingApprovals: totalPendingApprovals,
      rejectedVendors,
      suspendedVendors,
      totalProducts: products?.length || 0,
      totalOrders: orders?.length || 0,
      activeSubs,
      totalPlans: plansList.length,
      activePlansCount,
      totalBookings: bookings?.length || 0,
      revenueNum: totalRevenueNum,
      revenueFormatted: totalRevenueNum.toLocaleString('en-IN'),
      gatewaySummary,
    };
  }, [vendors, vendorRequests, orders, products, bookings, subscriptionPlans, configDocs.gateways]);

  // Real monthly chart data computed from Firestore invoices
  const liveChartData = useMemo(() => {
    const buckets = new Map<string, { name: string; revenue: number }>();
    (orders || []).forEach((o: any) => {
      const raw = o.createdAt?.toDate
        ? o.createdAt.toDate()
        : o.date
        ? new Date(o.date)
        : null;
      if (!raw || Number.isNaN(raw.getTime())) return;
      const key = `${raw.getFullYear()}-${String(raw.getMonth() + 1).padStart(2, '0')}`;
      const label = raw.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      const cur = buckets.get(key) || { name: label, revenue: 0 };
      cur.revenue += Number(o.totalAmount) || 0;
      buckets.set(key, cur);
    });
    return Array.from(buckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([, v]) => v);
  }, [orders]);

  // Real-time sidebar badge & status map
  const { liveStatus, liveSummary } = useMemo(() => {
    const globalCfg = configDocs.global || {};
    const seoCfg = configDocs.seo || null;
    const socialCfg = configDocs.social || null;
    const apisCfg = configDocs.apis || null;

    const locks: Record<string, boolean> = globalCfg.globalLocks || {};
    const totalFeatures = ALL_VENDOR_FEATURE_KEYS.length;
    const lockedFeatureCount = ALL_VENDOR_FEATURE_KEYS.filter((k) => locks[k] === false).length;
    const activeFeatureCount = totalFeatures - lockedFeatureCount;

    const isMaintenance = Boolean(globalCfg.maintenanceMode);
    const isCheckoutLive = globalCfg.checkoutActive !== false;
    const isBookingsLive = globalCfg.bookingActive !== false;
    const isGlobalBanner = Boolean(globalCfg.isGlobalBannerActive);

    const hasApis = Boolean(
      apisCfg && Object.keys(apisCfg).filter((k) => k !== 'updatedAt').length > 0
    );
    const hasSeo = Boolean(
      seoCfg && (seoCfg.title || seoCfg.metaTitle || seoCfg.description || Object.keys(seoCfg).length > 1)
    );
    const hasSocial = Boolean(
      socialCfg && Object.keys(socialCfg).filter((k) => k !== 'updatedAt').length > 0
    );

    const gwCount = stats.gatewaySummary.enabledCount;

    const map: Record<string, ModuleLiveState> = {
      dashboard: {
        status: isMaintenance ? 'off' : 'live',
        badge: isMaintenance ? 'Maint' : 'Live',
      },
      approvals: {
        status: stats.pendingApprovals > 0 ? 'attention' : 'live',
        badge: stats.pendingApprovals > 0 ? `${stats.pendingApprovals} Pending` : 'Clear',
        detail: `${stats.pendingApprovals} pending, ${stats.approvedVendors} approved`,
      },
      vendors: {
        status: 'live',
        badge: `${stats.totalVendors}`,
        detail: `${stats.totalVendors} total vendors (${stats.approvedVendors} approved)`,
      },
      features: {
        status: lockedFeatureCount === totalFeatures ? 'off' : 'live',
        badge: `${activeFeatureCount}/${totalFeatures}`,
        detail: `${activeFeatureCount} vendor features live, ${lockedFeatureCount} locked`,
      },
      reports: { status: 'live', badge: 'Live' },

      plans: {
        status: stats.totalPlans > 0 ? 'live' : 'setup',
        badge: stats.totalPlans > 0 ? `${stats.totalPlans} Plans` : 'Setup',
      },
      subscribers: {
        status: 'live',
        badge: `${stats.activeSubs}`,
      },
      gateways: {
        status: gwCount > 0 ? 'live' : 'setup',
        badge: gwCount > 0 ? `${gwCount} Live` : 'Setup',
        detail:
          stats.gatewaySummary.liveNames.length > 0
            ? stats.gatewaySummary.liveNames.join(', ')
            : 'No payment gateway enabled',
      },
      payments: {
        status: isCheckoutLive ? 'live' : 'off',
        badge: isCheckoutLive ? 'Live' : 'Frozen',
      },
      finance: {
        status: locks['Finance'] === false ? 'off' : 'live',
        badge: locks['Finance'] === false ? 'Locked' : 'Live',
      },

      products: {
        status: locks['Catalog'] === false ? 'off' : 'live',
        badge: locks['Catalog'] === false ? 'Locked' : `${stats.totalProducts}`,
      },
      categories: { status: 'live', badge: 'Live' },
      services: {
        status: locks['Service Book'] === false ? 'off' : 'live',
        badge: locks['Service Book'] === false ? 'Locked' : 'Live',
      },
      orders: {
        status: isCheckoutLive ? 'live' : 'off',
        badge: isCheckoutLive ? `${stats.totalOrders}` : 'Frozen',
      },
      bookings: {
        status: isBookingsLive && locks['Appointments'] !== false ? 'live' : 'off',
        badge: isBookingsLive && locks['Appointments'] !== false ? `${stats.totalBookings}` : 'Paused',
      },
      website: {
        status: isMaintenance ? 'off' : 'live',
        badge: isMaintenance ? 'Paused' : 'Live',
      },
      seo: { status: hasSeo ? 'live' : 'setup', badge: hasSeo ? 'Live' : 'Setup' },
      ads: {
        status: locks['Promotion Hub'] === false ? 'off' : 'live',
        badge: locks['Promotion Hub'] === false ? 'Locked' : 'Live',
      },
      coupons: {
        status: locks['Promotion Hub'] === false ? 'off' : 'live',
        badge: locks['Promotion Hub'] === false ? 'Locked' : 'Live',
      },
      notifications: { status: 'live', badge: isGlobalBanner ? 'Active' : 'Live' },
      social: {
        status: locks['Multi Social Media Post'] === false ? 'off' : hasSocial ? 'live' : 'setup',
        badge:
          locks['Multi Social Media Post'] === false ? 'Locked' : hasSocial ? 'Live' : 'Setup',
      },

      'google-hub': { status: 'live', badge: 'Live' },
      'instagram-sync': { status: 'live', badge: 'Live' },
      'dukaango-hub': { status: 'live', badge: 'Live' },
      referrals: { status: 'live', badge: 'Live' },
      recruitment: {
        status: locks['Job House'] === false ? 'off' : 'live',
        badge: locks['Job House'] === false ? 'Locked' : 'Live',
      },
      applicants: {
        status: locks['Job House'] === false ? 'off' : 'live',
        badge: locks['Job House'] === false ? 'Locked' : 'Live',
      },
      onboarding: {
        status: stats.pendingApprovals > 0 ? 'attention' : 'live',
        badge: stats.pendingApprovals > 0 ? `${stats.pendingApprovals}` : 'Live',
      },

      apis: { status: hasApis ? 'live' : 'setup', badge: hasApis ? 'Live' : 'Setup' },
      health: { status: 'live', badge: 'Live' },
      security: { status: 'live', badge: 'Live' },
      logs: { status: 'live', badge: 'Live' },
      settings: {
        status: isMaintenance ? 'off' : 'live',
        badge: isMaintenance ? 'Maint' : 'Normal',
      },
    };

    const values = Object.values(map);
    return {
      liveStatus: map,
      liveSummary: {
        working: values.filter((v) => v.status === 'live').length,
        off: lockedFeatureCount,
        setup: values.filter((v) => v.status === 'setup').length,
        pendingApprovals: stats.pendingApprovals,
        totalVendors: stats.totalVendors,
        activePlans: stats.activePlansCount,
        activeGateways: gwCount,
      },
    };
  }, [configDocs, stats]);

  const isPrimaryDataLoading = isVendorsLoading || isProductsLoading || isOrdersLoading;

  if (!mounted) return null;

  if (isCheckingAdmin) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#090E1A] p-6 gap-3">
        <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
        <p className="text-xs font-medium text-slate-400">Verifying Admin Session...</p>
      </div>
    );
  }

  // Standalone Dark Admin Authentication Gate
  if (!isVerifiedAdmin) {
    const isUnverifiedOwner = Boolean(isOwnerEmailMatch && !user?.emailVerified);
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-[#090E1A] p-4 sm:p-6">
        <Card className="max-w-md w-full bg-[#111827] border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-5 shadow-2xl">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-xl bg-blue-600/15 border border-blue-500/30 flex items-center justify-center mx-auto">
              <ShieldCheck className="w-6 h-6 text-blue-400" />
            </div>
            <h1 className="text-xl font-semibold text-slate-50">Admin Console Sign In</h1>
            <p className="text-xs text-slate-400 leading-relaxed">
              {isUnverifiedOwner
                ? 'Verify your email once or sign in with Google to access the Admin Console.'
                : 'Sign in with your verified Admin Google account or Admin Password.'}
            </p>
          </div>

          {user?.email && (
            <div className="px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-800 flex items-center justify-between gap-2">
              <div className="min-w-0 text-left">
                <p className="text-[11px] text-slate-400">Current Session</p>
                <p className="text-xs font-medium text-slate-100 truncate">{user.email}</p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isAdminAuthBusy}
                onClick={handleSwitchAdminAccount}
                className="h-8 px-2.5 rounded-md border-slate-700 bg-slate-900 text-rose-400 hover:bg-slate-800 text-xs shrink-0"
              >
                <LogOut className="w-3 h-3 mr-1" /> Switch
              </Button>
            </div>
          )}

          {adminAuthNotice && (
            <div
              className={cn(
                'p-3 rounded-lg border flex items-start gap-2 text-xs text-left',
                adminAuthNotice.type === 'success'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
              )}
            >
              {adminAuthNotice.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              )}
              <span className="leading-snug">{adminAuthNotice.text}</span>
            </div>
          )}

          <Button
            type="button"
            disabled={isAdminAuthBusy}
            onClick={handleAdminGoogleSignIn}
            className="w-full h-11 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium text-sm"
          >
            {isAdminAuthBusy ? (
              <Loader2 className="w-4 h-4 animate-spin mr-2" />
            ) : (
              <ShieldCheck className="w-4 h-4 mr-2" />
            )}
            Continue with Google (Admin)
          </Button>

          {isUnverifiedOwner && (
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isAdminAuthBusy}
                onClick={handleSendVerification}
                className="h-9 rounded-lg border-slate-700 bg-slate-900 text-slate-200 text-xs"
              >
                Send Verify Email
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isAdminAuthBusy}
                onClick={handleRefreshVerification}
                className="h-9 rounded-lg border-emerald-700 bg-emerald-950/40 text-emerald-300 text-xs"
              >
                <RefreshCw className="w-3.5 h-3.5 mr-1" /> Refresh Status
              </Button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-1 bg-[#0B1120] p-1 rounded-lg border border-slate-800">
            <button
              type="button"
              onClick={() => {
                setAdminAuthTab('login');
                setAdminAuthNotice(null);
              }}
              className={cn(
                'py-1.5 rounded-md text-xs font-medium transition-colors',
                adminAuthTab === 'login' ? 'bg-slate-800 text-white' : 'text-slate-400'
              )}
            >
              Password Login
            </button>
            <button
              type="button"
              onClick={() => {
                setAdminAuthTab('password');
                setAdminAuthNotice(null);
              }}
              className={cn(
                'py-1.5 rounded-md text-xs font-medium transition-colors',
                adminAuthTab === 'password' ? 'bg-slate-800 text-white' : 'text-slate-400'
              )}
            >
              Reset / New Password
            </button>
          </div>

          {adminAuthTab === 'login' ? (
            serverAuthStatus.needsSetup ? (
              <form onSubmit={handleFirstRunAdminSetup} className="space-y-3 text-left">
                <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300">
                  First-Time Setup: Create an Admin password for {adminEmail}.
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-slate-300">Admin Email</Label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input
                      type="email"
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      className="h-10 pl-9 bg-[#0B1120] border-slate-800 rounded-lg text-xs text-slate-100"
                      required
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-slate-300">Create Admin Password</Label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input
                      type={showAdminPass ? 'text' : 'password'}
                      value={setupPassword}
                      onChange={(e) => setSetupPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="h-10 pl-9 pr-9 bg-[#0B1120] border-slate-800 rounded-lg text-xs text-slate-100"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminPass((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                    >
                      {showAdminPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-slate-300">Confirm Password</Label>
                  <Input
                    type={showAdminPass ? 'text' : 'password'}
                    value={setupConfirmPassword}
                    onChange={(e) => setSetupConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="h-10 px-3 bg-[#0B1120] border-slate-800 rounded-lg text-xs text-slate-100"
                    required
                  />
                </div>
                <Button
                  type="submit"
                  disabled={isAdminAuthBusy}
                  className="w-full h-10 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium"
                >
                  {isAdminAuthBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  ) : (
                    <KeyRound className="w-4 h-4 mr-2" />
                  )}
                  Save Password &amp; Open Admin
                </Button>
              </form>
            ) : (
              <form onSubmit={handleAdminPasswordLogin} className="space-y-3 text-left">
                <div className="space-y-1">
                  <Label className="text-xs text-slate-300">Admin Email</Label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input
                      type="email"
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      className="h-10 pl-9 bg-[#0B1120] border-slate-800 rounded-lg text-xs text-slate-100"
                      required
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-slate-300">Password</Label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input
                      type={showAdminPass ? 'text' : 'password'}
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="Enter admin password"
                      className="h-10 pl-9 pr-9 bg-[#0B1120] border-slate-800 rounded-lg text-xs text-slate-100"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminPass((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                    >
                      {showAdminPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <Button
                  type="submit"
                  disabled={isAdminAuthBusy}
                  className="w-full h-10 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium"
                >
                  {isAdminAuthBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  ) : (
                    <Lock className="w-4 h-4 mr-2" />
                  )}
                  Open Admin Console
                </Button>
              </form>
            )
          ) : (
            <div className="space-y-3 text-left">
              <div className="space-y-1">
                <Label className="text-xs text-slate-300">Send Password Reset Email</Label>
                <div className="flex gap-2">
                  <Input
                    type="email"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className="h-9 bg-[#0B1120] border-slate-800 rounded-lg text-xs text-slate-100"
                  />
                  <Button
                    type="button"
                    disabled={isAdminAuthBusy}
                    onClick={handleSendAdminPasswordReset}
                    className="h-9 px-3 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs shrink-0"
                  >
                    Send Link
                  </Button>
                </div>
              </div>

              {user && (
                <form
                  onSubmit={handleSetOrUpdateAdminPassword}
                  className="space-y-2.5 pt-2 border-t border-slate-800"
                >
                  <p className="text-xs text-slate-300">
                    {hasPasswordProvider ? 'Change Password' : 'Create Password for This Session'}
                  </p>
                  <Input
                    type={showAdminPass ? 'text' : 'password'}
                    value={newAdminPassword}
                    onChange={(e) => setNewAdminPassword(e.target.value)}
                    placeholder="New password (min 6 chars)"
                    className="h-9 bg-[#0B1120] border-slate-800 rounded-lg text-xs text-slate-100"
                    required
                  />
                  <Input
                    type={showAdminPass ? 'text' : 'password'}
                    value={confirmAdminPassword}
                    onChange={(e) => setConfirmAdminPassword(e.target.value)}
                    placeholder="Confirm new password"
                    className="h-9 bg-[#0B1120] border-slate-800 rounded-lg text-xs text-slate-100"
                    required
                  />
                  <Button
                    type="submit"
                    disabled={isAdminAuthBusy}
                    className="w-full h-9 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs"
                  >
                    <KeyRound className="w-3.5 h-3.5 mr-1.5" /> Save New Password
                  </Button>
                </form>
              )}
            </div>
          )}

          <Button
            type="button"
            variant="ghost"
            onClick={() => router.push('/')}
            className="w-full h-9 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/70 text-xs"
          >
            Back to Website
          </Button>
        </Card>
      </div>
    );
  }

  const renderView = () => {
    const publicOrLocalViews = new Set(['dashboard', 'health']);
    if (!canReadAdminFirestore && !publicOrLocalViews.has(currentView)) {
      return (
        <div className="max-w-lg mx-auto mt-12 rounded-2xl bg-[#111827] border border-slate-800 p-8 text-center space-y-5">
          <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mx-auto">
            <ShieldCheck className="w-6 h-6 text-amber-400" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-semibold text-slate-50">
              Connect Google Admin for Live Cloud Data
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              You are signed in with your Admin Password. Connect your verified Admin Google account ({adminEmail}) once to read and manage live Firestore records in this module.
            </p>
          </div>
          <Button
            type="button"
            disabled={isAdminAuthBusy}
            onClick={handleAdminGoogleSignIn}
            className="h-10 px-5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium"
          >
            {isAdminAuthBusy ? (
              <Loader2 className="w-4 h-4 animate-spin mr-2" />
            ) : (
              <ShieldCheck className="w-4 h-4 mr-2" />
            )}
            Continue with Google (Admin)
          </Button>
        </div>
      );
    }

    switch (currentView) {
      case 'features':
        return <FeatureManagement vendors={vendors || []} />;
      case 'referrals':
        return <ReferralManagement />;
      case 'instagram-sync':
        return <InstagramIntegrationControl />;
      case 'dukaango-hub':
        return <AdminCloudStoreSync vendors={vendors || []} onNavigate={setCurrentView} />;
      case 'google-hub':
        return <GoogleIntegrationStats vendors={vendors} isLoading={isVendorsLoading} />;
      case 'gateways':
        return <GatewayManagement />;
      case 'approvals':
        return (
          <VendorApprovals
            vendors={vendors || []}
            vendorRequests={vendorRequests || []}
            isLoading={isVendorsLoading || isRequestsLoading}
            onNavigate={setCurrentView}
          />
        );
      case 'applicant-detail':
        return (
          <JobApplicationDetail
            applicationId={selectedApplicantId!}
            onBack={() => {
              setSelectedApplicantId(null);
              setCurrentView('applicants');
            }}
          />
        );
      case 'recruitment':
        return <RecruitmentHub onOnboard={() => setCurrentView('onboarding')} />;
      case 'applicants':
        return (
          <JobApplicationsList
            onViewDetail={(id) => {
              setSelectedApplicantId(id);
              setCurrentView('applicant-detail');
            }}
          />
        );
      case 'onboarding':
        return <AdminOnboardingOverview vendors={vendors || []} onNavigate={setCurrentView} />;
      case 'vendors':
        return (
          <VendorManagement
            vendors={vendors || []}
            vendorRequests={vendorRequests || []}
            plans={subscriptionPlans || []}
            isLoading={isVendorsLoading}
            onNavigate={setCurrentView}
          />
        );
      case 'subscribers':
        return (
          <SubscriptionManagement
            vendors={vendors || []}
            plans={subscriptionPlans || []}
            isLoading={isVendorsLoading}
            onNavigate={setCurrentView}
          />
        );
      case 'website':
        return <WebsiteControl />;
      case 'logs':
        return <ActivityLogs />;
      case 'settings':
        return <SystemSettings />;
      case 'products':
        return <ProductManagement />;
      case 'categories':
        return <CategoryManagement />;
      case 'services':
        return <ServiceManagement />;
      case 'orders':
        return <OrderManagement />;
      case 'bookings':
        return <BookingManagement />;
      case 'ads':
        return <AdsManagement />;
      case 'coupons':
        return <PromotionManagement />;
      case 'payments':
        return <PaymentManagement />;
      case 'finance':
        return <FinanceHub />;
      case 'plans':
        return (
          <PlanManagement
            vendors={vendors || []}
            plans={subscriptionPlans || []}
            onNavigate={setCurrentView}
          />
        );
      case 'notifications':
        return <NotificationManagement />;
      case 'social':
        return <SocialHubControl />;
      case 'catalogue-domains':
        return <CatalogueDomainManager vendors={vendors || []} />;
      case 'seo':
        return <SeoManager />;
      case 'apis':
        return <ApiManager />;
      case 'health':
        return <SystemHealth />;
      case 'security':
        return <SecurityHub />;
      case 'reports':
        return (
          <MasterReports
            vendors={vendors || []}
            vendorRequests={vendorRequests || []}
            orders={orders || []}
            bookings={bookings || []}
            products={products || []}
            plans={subscriptionPlans || []}
            configDocs={configDocs}
            onNavigate={setCurrentView}
          />
        );

      case 'dashboard':
      default: {
        const globalLocks: Record<string, boolean> = configDocs?.global?.globalLocks || {};
        const lockedFeaturesCount = ALL_VENDOR_FEATURE_KEYS.filter(
          (k) => globalLocks[k] === false
        ).length;
        const activeFeaturesCount = ALL_VENDOR_FEATURE_KEYS.length - lockedFeaturesCount;

        return (
          <div className="space-y-6 pb-20 text-left">
            {/* Top Overview Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-5">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
                  Command Center
                </h1>
                <p className="text-sm text-slate-400 mt-1">
                  Real-time operational overview connected across Vendor Approvals, All Vendors, Live Features, Subscriptions, and Payment Gateways.
                </p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                {!canReadAdminFirestore && (
                  <Button
                    type="button"
                    onClick={handleAdminGoogleSignIn}
                    className="h-9 px-4 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-medium"
                  >
                    Connect Google for Live Sync
                  </Button>
                )}
                <Button
                  type="button"
                  onClick={() => setCurrentView('reports')}
                  className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium whitespace-nowrap"
                >
                  Open Live Reports <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                </Button>
              </div>
            </div>

            {/* Primary Live KPI Grid (Every KPI Clicks Directly to Its Connected Module) */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              <DashboardKpi
                label="All Vendors"
                value={isPrimaryDataLoading ? '—' : stats.totalVendors}
                sub={`${stats.approvedVendors} approved`}
                icon={Store}
                tone="text-slate-100"
                onClick={() => setCurrentView('vendors')}
              />
              <DashboardKpi
                label="Vendor Approvals"
                value={isPrimaryDataLoading ? '—' : stats.pendingApprovals}
                sub={stats.pendingApprovals > 0 ? 'Waiting review' : 'All caught up'}
                icon={UserCheck}
                tone={stats.pendingApprovals > 0 ? 'text-amber-400' : 'text-emerald-400'}
                onClick={() => setCurrentView('approvals')}
              />
              <DashboardKpi
                label="Live Features"
                value={`${activeFeaturesCount}/${ALL_VENDOR_FEATURE_KEYS.length}`}
                sub={`${lockedFeaturesCount} locked`}
                icon={Sliders}
                tone={lockedFeaturesCount > 0 ? 'text-amber-400' : 'text-emerald-400'}
                onClick={() => setCurrentView('features')}
              />
              <DashboardKpi
                label="Subscription Plans"
                value={stats.totalPlans}
                sub={`${stats.activeSubs} active subs`}
                icon={Crown}
                tone="text-blue-400"
                onClick={() => setCurrentView('plans')}
              />
              <DashboardKpi
                label="Payment Gateways"
                value={`${stats.gatewaySummary.enabledCount} Live`}
                sub={
                  stats.gatewaySummary.liveNames.length > 0
                    ? stats.gatewaySummary.liveNames.join(', ')
                    : 'Configure now'
                }
                icon={CreditCard}
                tone={stats.gatewaySummary.enabledCount > 0 ? 'text-emerald-400' : 'text-amber-400'}
                onClick={() => setCurrentView('gateways')}
              />
            </div>

            {/* Connected Systems Matrix + Live Revenue Chart */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              {/* Left 7 cols: Live Revenue & Activity Chart */}
              <div className="xl:col-span-7 rounded-xl bg-[#111827] border border-slate-800 p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-4">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-100">
                      Platform Revenue &amp; Orders
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Total collected:{' '}
                      <span className="font-mono tabular-nums text-emerald-400 font-medium">
                        ₹{stats.revenueFormatted}
                      </span>{' '}
                      · {stats.totalOrders} invoices · {stats.totalBookings} bookings
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setCurrentView('orders')}
                    className="h-8 px-3 border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs"
                  >
                    Live Orders
                  </Button>
                </div>

                {liveChartData.length === 0 ? (
                  <div className="h-[280px] flex flex-col items-center justify-center text-center px-4">
                    <BarChart3 className="w-8 h-8 text-slate-600 mb-2" />
                    <p className="text-sm font-medium text-slate-300">No invoice data yet</p>
                    <p className="text-xs text-slate-500 mt-1 max-w-sm">
                      Monthly revenue trends will render here automatically as vendors generate invoices and orders.
                    </p>
                  </div>
                ) : (
                  <div className="h-[280px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={liveChartData}>
                        <defs>
                          <linearGradient id="cmdRevGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.28} />
                            <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e293b" />
                        <XAxis
                          dataKey="name"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 11, fill: '#94a3b8' }}
                        />
                        <YAxis
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 11, fill: '#94a3b8' }}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0f172a',
                            border: '1px solid #334155',
                            borderRadius: '10px',
                            color: '#f8fafc',
                            fontSize: '12px',
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="revenue"
                          stroke="#3b82f6"
                          strokeWidth={2.5}
                          fillOpacity={1}
                          fill="url(#cmdRevGrad)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              {/* Right 5 cols: Connected Core Modules Live Status */}
              <div className="xl:col-span-5 rounded-xl bg-[#111827] border border-slate-800 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-800 bg-[#0B1120]/60">
                  <h2 className="text-sm font-semibold text-slate-100">
                    Connected Live Modules
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Click any module to manage its live configuration
                  </p>
                </div>

                <div className="divide-y divide-slate-800/80">
                  <ConnectedRow
                    icon={UserCheck}
                    title="Vendor Approvals"
                    detail={`${stats.approvedVendors} Approved · ${stats.pendingApprovals} Pending · ${stats.rejectedVendors} Rejected`}
                    statusLabel={
                      stats.pendingApprovals > 0
                        ? `${stats.pendingApprovals} Pending`
                        : 'All Reviewed'
                    }
                    statusTone={stats.pendingApprovals > 0 ? 'text-amber-400' : 'text-emerald-400'}
                    onClick={() => setCurrentView('approvals')}
                  />
                  <ConnectedRow
                    icon={Users}
                    title="All Vendors"
                    detail={`${stats.totalVendors} total accounts · ${stats.suspendedVendors} suspended`}
                    statusLabel={`${stats.totalVendors} Active`}
                    statusTone="text-blue-400"
                    onClick={() => setCurrentView('vendors')}
                  />
                  <ConnectedRow
                    icon={Sliders}
                    title="Live Feature Control"
                    detail={`${activeFeaturesCount} enabled · ${lockedFeaturesCount} locked globally`}
                    statusLabel={`${activeFeaturesCount}/${ALL_VENDOR_FEATURE_KEYS.length} On`}
                    statusTone={lockedFeaturesCount > 0 ? 'text-amber-400' : 'text-emerald-400'}
                    onClick={() => setCurrentView('features')}
                  />
                  <ConnectedRow
                    icon={Crown}
                    title="Subscription Plans"
                    detail={`${stats.totalPlans} plans configured · ${stats.activeSubs} subscribed vendors`}
                    statusLabel={stats.totalPlans > 0 ? `${stats.totalPlans} Plans` : 'Setup Plans'}
                    statusTone={stats.totalPlans > 0 ? 'text-emerald-400' : 'text-amber-400'}
                    onClick={() => setCurrentView('plans')}
                  />
                  <ConnectedRow
                    icon={Banknote}
                    title="Payment Gateways"
                    detail={
                      stats.gatewaySummary.liveNames.length > 0
                        ? `Active: ${stats.gatewaySummary.liveNames.join(', ')}`
                        : 'Razorpay, UPI, Cashfree, Paytm ready to configure'
                    }
                    statusLabel={
                      stats.gatewaySummary.enabledCount > 0
                        ? `${stats.gatewaySummary.enabledCount} Live`
                        : 'Setup Required'
                    }
                    statusTone={
                      stats.gatewaySummary.enabledCount > 0 ? 'text-emerald-400' : 'text-amber-400'
                    }
                    onClick={() => setCurrentView('gateways')}
                  />
                </div>
              </div>
            </div>

            {/* Recent Vendors & Live Approval Status Table */}
            <div className="rounded-xl bg-[#111827] border border-slate-800 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-800 bg-[#0B1120]/60 flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-slate-100">
                  Recent Vendors — Live Approval &amp; Plan Status
                </h2>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setCurrentView('vendors')}
                  className="h-8 px-3 border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs"
                >
                  View All ({stats.totalVendors})
                </Button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-xs font-medium text-slate-400 bg-[#0B1120]/40">
                      <th className="px-5 py-3">Vendor</th>
                      <th className="px-5 py-3">Email</th>
                      <th className="px-5 py-3">Approval Status</th>
                      <th className="px-5 py-3">Subscription Plan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 text-sm">
                    {(vendors || []).slice(0, 6).map((v: any) => {
                      const approval = resolveVendorApprovalStatus(v);
                      return (
                        <tr
                          key={v.id}
                          onClick={() =>
                            setCurrentView(approval === 'Pending' ? 'approvals' : 'vendors')
                          }
                          className="hover:bg-slate-800/40 cursor-pointer transition-colors"
                        >
                          <td className="px-5 py-3 font-medium text-slate-100">
                            {v.businessDetails?.name || v.displayName || 'Unnamed Vendor'}
                          </td>
                          <td className="px-5 py-3 text-xs text-slate-400">{v.email || '—'}</td>
                          <td className="px-5 py-3">
                            {approval === 'Approved' ? (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Approved
                              </span>
                            ) : approval === 'Pending' ? (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400">
                                <Clock className="w-3.5 h-3.5" /> Pending
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400">
                                <XCircle className="w-3.5 h-3.5" /> {approval}
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3 text-xs text-slate-300">
                            {v.subscription?.planName || 'Free / None'}
                          </td>
                        </tr>
                      );
                    })}
                    {(vendors || []).length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-5 py-10 text-center text-xs text-slate-500">
                          {isPrimaryDataLoading
                            ? 'Loading live vendor accounts...'
                            : 'No vendor accounts registered yet.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      }
    }
  };

  return (
    <div className="flex h-screen w-full bg-[#090E1A] overflow-hidden text-slate-100">
      <AdminSidebar
        activeView={currentView}
        onViewChange={setCurrentView}
        liveStatus={liveStatus}
        liveSummary={liveSummary}
      />
      <div className="flex-1 flex flex-col min-w-0 relative">
        <AdminHeader
          adminProfile={{
            name: user?.displayName || 'Super Admin',
            email: user?.email || serverAuthStatus.sessionEmail || adminEmail,
            role: 'Super Admin',
          }}
          activeView={currentView}
          pendingApprovalsCount={stats.pendingApprovals}
          onNavigate={setCurrentView}
        />
        <main className="flex-1 overflow-hidden relative bg-[#090E1A]">
          <ScrollArea className="h-full no-scrollbar">
            <div className="p-5 sm:p-8 max-w-[1440px] mx-auto min-h-full">
              {renderView()}
            </div>
          </ScrollArea>
        </main>
      </div>
    </div>
  );
}

function DashboardKpi({
  label,
  value,
  sub,
  icon: Icon,
  tone,
  onClick,
}: {
  label: string;
  value: string | number;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-xl bg-[#111827] border border-slate-800 hover:border-blue-500/50 p-4 text-left transition-colors group"
    >
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span className="truncate">{label}</span>
        <Icon className="w-4 h-4 text-slate-500 group-hover:text-blue-400 shrink-0 transition-colors" />
      </div>
      <p className={cn('text-2xl font-semibold font-mono tabular-nums mt-2 truncate', tone)}>
        {value}
      </p>
      <p className="text-[11px] text-slate-500 mt-1 truncate">{sub}</p>
    </button>
  );
}

function ConnectedRow({
  icon: Icon,
  title,
  detail,
  statusLabel,
  statusTone,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  detail: string;
  statusLabel: string;
  statusTone: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-800/40 transition-colors text-left"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0">
          <Icon className="w-4 h-4 text-slate-400" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-100 truncate">{title}</p>
          <p className="text-xs text-slate-400 truncate mt-0.5">{detail}</p>
        </div>
      </div>
      <span className={cn('text-xs font-medium font-mono whitespace-nowrap shrink-0', statusTone)}>
        {statusLabel}
      </span>
    </button>
  );
}
