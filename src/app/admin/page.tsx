'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { AdminAccessProvider, useCollection, useDoc, useFirebase, useMemoFirebase, useUser, useAuth } from '@/firebase';
import { collection, doc, getDoc, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc } from 'firebase/firestore';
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
import { VendorApprovals } from '@/components/admin/vendor-approvals';
import { GatewayManagement } from '@/components/admin/gateway-management';
import { GoogleIntegrationStats } from '@/components/admin/google-integration-stats';
import { ReferralManagement } from '@/components/admin/referral-management';
import { InstagramIntegrationControl } from '@/components/admin/instagram-integration-control';
import { CatalogueDomainManager } from '@/components/admin/catalogue-domain-manager';
import { VendorExportApi } from '@/components/admin/vendor-export-api';
import { WebhookSettings } from '@/components/admin/webhook-settings';
import {
  AdminCloudStoreSync,
  AdminOnboardingOverview,
} from '@/components/admin/admin-ops-modules';
import {
  resolveVendorApprovalStatus,
  summarizePaymentGateways,
} from '@/lib/admin-live-utils';
import { useAdminVendorData } from '@/hooks/use-admin-vendor-data';
import { recordAdminSession } from '@/lib/admin-audit';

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
  const { resolvedTheme } = useTheme();
  const isNight = resolvedTheme === 'dark';

  const [currentView, setCurrentView] = useState('dashboard');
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

  // Ensure verified owner always has an /admins/{uid} document synced for server-side checks
  useEffect(() => {
    if (!firestore || !user || !isVerifiedOwnerEmail || isAdminDocLoading || adminRecord) return;
    setDoc(
      doc(firestore, 'admins', user.uid),
      {
        uid: user.uid,
        name: user.displayName || 'Super Admin',
        email: user.email || 'pramodmehandiarts@gmail.com',
        role: 'super_admin',
        status: 'active',
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    ).catch(() => {});
  }, [firestore, user, isVerifiedOwnerEmail, isAdminDocLoading, adminRecord]);

  // Record one live Admin Console access session in Firestore `admin_sessions`
  const sessionLoggedRef = React.useRef<string | null>(null);
  useEffect(() => {
    if (!firestore || !user || !canReadAdminFirestore) return;
    if (sessionLoggedRef.current === user.uid) return;
    sessionLoggedRef.current = user.uid;
    recordAdminSession(firestore, {
      adminUid: user.uid,
      adminName: user.displayName || 'Super Admin',
      adminEmail: user.email || 'pramodmehandiarts@gmail.com',
      action: 'ADMIN_CONSOLE_OPEN',
    });
  }, [firestore, user, canReadAdminFirestore]);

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

  const adsRef = useMemoFirebase(() => {
    if (!firestore || !areServicesAvailable || !canReadAdminFirestore) return null;
    return collection(firestore, 'ads');
  }, [firestore, areServicesAvailable, canReadAdminFirestore]);

  const couponsRef = useMemoFirebase(() => {
    if (!firestore || !areServicesAvailable || !canReadAdminFirestore) return null;
    return collection(firestore, 'coupons');
  }, [firestore, areServicesAvailable, canReadAdminFirestore]);

  const adminsListRef = useMemoFirebase(() => {
    if (!firestore || !areServicesAvailable || !canReadAdminFirestore) return null;
    return collection(firestore, 'admins');
  }, [firestore, areServicesAvailable, canReadAdminFirestore]);

  const auditLogsRef = useMemoFirebase(() => {
    if (!firestore || !areServicesAvailable || !canReadAdminFirestore) return null;
    return query(collection(firestore, 'api_audit_logs'), orderBy('createdAt', 'desc'), limit(100));
  }, [firestore, areServicesAvailable, canReadAdminFirestore]);

  const adminSessionsRef = useMemoFirebase(() => {
    if (!firestore || !areServicesAvailable || !canReadAdminFirestore) return null;
    return query(collection(firestore, 'admin_sessions'), orderBy('timestamp', 'desc'), limit(50));
  }, [firestore, areServicesAvailable, canReadAdminFirestore]);

  const { data: vendors, isLoading: isVendorsLoading } = useCollection<any>(vendorsRef);
  const { data: vendorRequests, isLoading: isRequestsLoading } = useCollection<any>(vendorRequestsRef);
  const { data: subscriptionPlans } = useCollection<any>(plansRef);
  const { data: liveAds } = useCollection<any>(adsRef);
  const { data: liveCoupons } = useCollection<any>(couponsRef);
  const { data: liveAdmins } = useCollection<any>(adminsListRef);
  const { data: liveAuditLogs } = useCollection<any>(auditLogsRef);
  const { data: liveAdminSessions } = useCollection<any>(adminSessionsRef);

  // Live backend integration probes for sidebar status badges
  const [integrationHealth, setIntegrationHealth] = useState<{
    apiHealthy: boolean | null;
    apiLatencyMs: number | null;
    instagramEnabled: boolean | null;
    instagramConnected: number;
    feedApiEnabled: boolean | null;
    feedApiHasKey: boolean;
    webhookEnabled: boolean | null;
    webhookHasUrl: boolean;
    referralEnabled: boolean | null;
  }>({
    apiHealthy: null,
    apiLatencyMs: null,
    instagramEnabled: null,
    instagramConnected: 0,
    feedApiEnabled: null,
    feedApiHasKey: false,
    webhookEnabled: null,
    webhookHasUrl: false,
    referralEnabled: null,
  });

  useEffect(() => {
    if (!isVerifiedAdmin) return;
    let active = true;
    const probeAll = async () => {
      const headers: Record<string, string> = {};
      if (user) {
        try {
          const idToken = await user.getIdToken();
          if (idToken) headers.Authorization = `Bearer ${idToken}`;
        } catch {
          // Fall through
        }
      }
      if (!headers.Authorization) {
        const memToken = getInMemoryAdminToken();
        if (memToken) headers.Authorization = `Bearer ${memToken}`;
      }

      const apiStart = performance.now();
      const [dirRes, igRes, feedRes, whRes, refRes] = await Promise.all([
        fetch('/api/vendors/directory', { cache: 'no-store' }).catch(() => null),
        fetch('/api/instagram/admin', { headers, cache: 'no-store' }).catch(() => null),
        fetch('/api/vendors/feed/config', { headers, cache: 'no-store' }).catch(() => null),
        fetch('/api/admin/webhooks', { headers, cache: 'no-store' }).catch(() => null),
        fetch('/api/external-referral/config', { headers, cache: 'no-store' }).catch(() => null),
      ]);
      const apiLatencyMs = Math.max(1, Math.round(performance.now() - apiStart));

      const [igData, feedData, whData, refData] = await Promise.all([
        igRes && igRes.ok ? igRes.json().catch(() => null) : Promise.resolve(null),
        feedRes && feedRes.ok ? feedRes.json().catch(() => null) : Promise.resolve(null),
        whRes && whRes.ok ? whRes.json().catch(() => null) : Promise.resolve(null),
        refRes && refRes.ok ? refRes.json().catch(() => null) : Promise.resolve(null),
      ]);

      if (!active) return;
      setIntegrationHealth({
        apiHealthy: Boolean(dirRes && dirRes.ok),
        apiLatencyMs,
        instagramEnabled: igData?.settings ? Boolean(igData.settings.enabled) : null,
        instagramConnected: Array.isArray(igData?.connectedAccounts)
          ? igData.connectedAccounts.filter((a: any) => a.status === 'connected').length
          : 0,
        feedApiEnabled: feedData?.config ? Boolean(feedData.config.enabled) : null,
        feedApiHasKey: Boolean(feedData?.config?.hasApiKey),
        webhookEnabled: whData?.config ? Boolean(whData.config.enabled) : null,
        webhookHasUrl: Boolean(whData?.config?.targetUrl),
        referralEnabled: refData?.config ? Boolean(refData.config.enabled) : null,
      });
    };

    void probeAll();
    const timer = window.setInterval(() => void probeAll(), 60_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [isVerifiedAdmin, user]);

  // Unified live vendor subcollections + global platform data aggregator
  const vendorData = useAdminVendorData(firestore, vendors, canReadAdminFirestore);
  const products = vendorData.products;
  const services = vendorData.services;
  const orders = vendorData.orders;
  const bookings = vendorData.bookings;
  const isProductsLoading = vendorData.isLoading;
  const isOrdersLoading = vendorData.isLoading;

  // Automatically sync live Firestore vendor profiles into the External Vendor Export API store
  const lastVendorFeedSyncSigRef = React.useRef<string>('');
  useEffect(() => {
    if (!canReadAdminFirestore || !user || !vendors || vendors.length === 0) return;
    const sig = vendors
      .map((v) => `${v.uid || v.id}:${v.updatedAt?.seconds || v.updatedAt || ''}:${v.businessDetails?.name || ''}`)
      .join('|');
    if (sig === lastVendorFeedSyncSigRef.current) return;
    lastVendorFeedSyncSigRef.current = sig;

    let cancelled = false;
    user
      .getIdToken()
      .then((idToken) => {
        if (cancelled || !idToken) return;
        return fetch('/api/vendors/feed/sync', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            vendors: vendors.map((v) => ({ ...v, vendorId: v.uid || v.id })),
            pullFromFirestore: false,
          }),
        });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [canReadAdminFirestore, user, vendors]);

  const [configDocs, setConfigDocs] = useState<Record<string, any>>({});

  // Public system_config docs
  useEffect(() => {
    if (!firestore || !areServicesAvailable || isUserLoading) return;
    let active = true;
    const publicDocIds = ['global', 'website', 'seo', 'social'] as const;
    const unsubs = publicDocIds.map((docId) =>
      onSnapshot(
        doc(firestore, 'system_config', docId),
        (snap) => {
          if (!active) return;
          setConfigDocs((prev) => ({
            ...prev,
            [docId]: snap.exists() ? snap.data() : null,
          }));
        },
        (err) => {
          if (!active || err?.code === 'permission-denied') return;
          console.warn(`system_config/${docId} listener warning:`, err?.code || err?.message);
        }
      )
    );
    return () => {
      active = false;
      unsubs.forEach((u) => {
        try {
          u();
        } catch {
          // Ignore teardown errors
        }
      });
    };
  }, [firestore, areServicesAvailable, isUserLoading]);

  // Admin-only system_config docs
  useEffect(() => {
    if (!firestore || !areServicesAvailable || isUserLoading || !user || !canReadAdminFirestore) return;
    let active = true;
    const adminDocIds = ['gateways', 'apis'] as const;
    const unsubs = adminDocIds.map((docId) =>
      onSnapshot(
        doc(firestore, 'system_config', docId),
        (snap) => {
          if (!active) return;
          setConfigDocs((prev) => ({
            ...prev,
            [docId]: snap.exists() ? snap.data() : null,
          }));
        },
        () => {}
      )
    );
    return () => {
      active = false;
      unsubs.forEach((u) => {
        try {
          u();
        } catch {
          // Ignore teardown errors
        }
      });
    };
  }, [firestore, areServicesAvailable, isUserLoading, user?.uid, canReadAdminFirestore]);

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
      totalServices: services?.length || 0,
      totalOrders: orders?.length || 0,
      activeSubs,
      totalPlans: plansList.length,
      activePlansCount,
      totalBookings: bookings?.length || 0,
      revenueNum: totalRevenueNum,
      revenueFormatted: totalRevenueNum.toLocaleString('en-IN'),
      gatewaySummary,
    };
  }, [vendors, vendorRequests, orders, products, services, bookings, subscriptionPlans, configDocs.gateways]);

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
    const vendorList = vendors || [];

    const googleConnectedCount = vendorList.filter(
      (v: any) =>
        v.integrations?.googleBusiness?.status === 'Connected' ||
        Boolean(v.businessDetails?.googlePlaceId)
    ).length;

    const syncedStoresCount = vendorList.filter(
      (v: any) => v.businessDetails?.name && resolveVendorApprovalStatus(v) === 'Approved'
    ).length;

    const domainLinkedCount = vendorList.filter(
      (v: any) => Boolean(v.businessDetails?.website || v.slug || v.storeSlug)
    ).length;

    const activeAdsCount = (liveAds || []).filter(
      (a: any) => a.isActive === true || a.status === 'active'
    ).length;

    const activeCouponsCount = (liveCoupons || []).filter(
      (c: any) => c.isActive !== false
    ).length;

    const socialLinkedCount = socialCfg
      ? Object.entries(socialCfg).filter(
          ([k, val]) => k !== 'updatedAt' && typeof val === 'string' && val.trim().length > 0
        ).length
      : 0;

    const totalLogCount = (liveAuditLogs?.length || 0) + (liveAdminSessions?.length || 0);
    const adminCount = Math.max(1, liveAdmins?.length || 0);
    const seoScoreVal = Number(seoCfg?.seoScore || 0);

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
      reports: {
        status: 'live',
        badge: stats.totalOrders > 0 ? `${stats.totalOrders} Inv` : `${stats.totalVendors} Stores`,
      },

      plans: {
        status: stats.totalPlans > 0 ? 'live' : 'setup',
        badge: stats.totalPlans > 0 ? `${stats.totalPlans} Plans` : 'Setup',
      },
      subscribers: {
        status: stats.activeSubs > 0 ? 'live' : 'setup',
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
        badge: isCheckoutLive ? `${stats.totalOrders}` : 'Frozen',
      },
      finance: {
        status: locks['Finance'] === false ? 'off' : 'live',
        badge: locks['Finance'] === false ? 'Locked' : `₹${stats.revenueFormatted}`,
      },

      products: {
        status: locks['Catalog'] === false ? 'off' : 'live',
        badge: locks['Catalog'] === false ? 'Locked' : `${stats.totalProducts}`,
      },
      categories: { status: 'live', badge: `${vendorData.categories.length}` },
      services: {
        status: locks['Service Book'] === false ? 'off' : 'live',
        badge: locks['Service Book'] === false ? 'Locked' : `${stats.totalServices}`,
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
        status: isMaintenance ? 'off' : configDocs.website ? 'live' : 'setup',
        badge: isMaintenance ? 'Paused' : configDocs.website ? 'Live' : 'Setup',
      },
      'catalogue-domains': {
        status: domainLinkedCount > 0 ? 'live' : 'setup',
        badge: domainLinkedCount > 0 ? `${domainLinkedCount} Live` : 'Setup',
      },
      seo: {
        status: hasSeo ? 'live' : 'setup',
        badge: hasSeo ? (seoScoreVal > 0 ? `${seoScoreVal}%` : 'Live') : 'Setup',
      },
      ads: {
        status: locks['Promotion Hub'] === false ? 'off' : activeAdsCount > 0 ? 'live' : 'setup',
        badge: locks['Promotion Hub'] === false ? 'Locked' : `${activeAdsCount} Live`,
      },
      coupons: {
        status: locks['Promotion Hub'] === false ? 'off' : activeCouponsCount > 0 ? 'live' : 'setup',
        badge: locks['Promotion Hub'] === false ? 'Locked' : `${activeCouponsCount} Live`,
      },
      notifications: {
        status: 'live',
        badge: isGlobalBanner || globalCfg.latestBroadcast ? 'Active' : 'Ready',
      },
      social: {
        status:
          locks['Multi Social Media Post'] === false
            ? 'off'
            : hasSocial && socialLinkedCount > 0
            ? 'live'
            : 'setup',
        badge:
          locks['Multi Social Media Post'] === false
            ? 'Locked'
            : socialLinkedCount > 0
            ? `${socialLinkedCount} Links`
            : 'Setup',
      },

      'google-hub': {
        status: googleConnectedCount > 0 ? 'live' : 'setup',
        badge: googleConnectedCount > 0 ? `${googleConnectedCount} Live` : 'Setup',
      },
      'instagram-sync': {
        status:
          integrationHealth.instagramEnabled === false
            ? 'off'
            : integrationHealth.instagramConnected > 0
            ? 'live'
            : 'setup',
        badge:
          integrationHealth.instagramEnabled === false
            ? 'Off'
            : integrationHealth.instagramConnected > 0
            ? `${integrationHealth.instagramConnected} Live`
            : 'Setup',
      },
      'dukaango-hub': {
        status: syncedStoresCount > 0 ? 'live' : 'setup',
        badge: syncedStoresCount > 0 ? `${syncedStoresCount} Synced` : 'Setup',
      },
      'vendor-feed-api': {
        status:
          integrationHealth.feedApiEnabled === false
            ? 'off'
            : integrationHealth.feedApiHasKey
            ? 'live'
            : 'setup',
        badge:
          integrationHealth.feedApiEnabled === false
            ? 'Paused'
            : integrationHealth.feedApiHasKey
            ? 'Live'
            : 'Setup',
      },
      'webhook-settings': {
        status:
          integrationHealth.webhookEnabled && integrationHealth.webhookHasUrl
            ? 'live'
            : integrationHealth.webhookHasUrl
            ? 'off'
            : 'setup',
        badge:
          integrationHealth.webhookEnabled && integrationHealth.webhookHasUrl
            ? 'Live'
            : integrationHealth.webhookHasUrl
            ? 'Paused'
            : 'Setup',
      },
      referrals: {
        status:
          integrationHealth.referralEnabled === true
            ? 'live'
            : integrationHealth.referralEnabled === false
            ? 'off'
            : 'setup',
        badge:
          integrationHealth.referralEnabled === true
            ? 'Live'
            : integrationHealth.referralEnabled === false
            ? 'Off'
            : 'Setup',
      },
      onboarding: {
        status: stats.pendingApprovals > 0 ? 'attention' : 'live',
        badge: stats.pendingApprovals > 0 ? `${stats.pendingApprovals}` : 'Clear',
      },

      apis: { status: hasApis ? 'live' : 'setup', badge: hasApis ? 'Live' : 'Setup' },
      health: {
        status:
          integrationHealth.apiHealthy === false
            ? 'attention'
            : integrationHealth.apiHealthy === true
            ? 'live'
            : 'setup',
        badge:
          integrationHealth.apiHealthy === false
            ? 'Check'
            : integrationHealth.apiLatencyMs
            ? `${integrationHealth.apiLatencyMs}ms`
            : 'Check',
      },
      security: {
        status: stats.suspendedVendors > 0 ? 'attention' : 'live',
        badge: stats.suspendedVendors > 0 ? `${stats.suspendedVendors} Alert` : `${adminCount} Admin`,
      },
      logs: { status: 'live', badge: `${totalLogCount}` },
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
  }, [
    configDocs,
    stats,
    vendorData.categories.length,
    vendors,
    liveAds,
    liveCoupons,
    liveAdmins,
    liveAuditLogs,
    liveAdminSessions,
    integrationHealth,
  ]);

  const isPrimaryDataLoading = isVendorsLoading || isProductsLoading || isOrdersLoading;

  if (!mounted) return null;

  if (isCheckingAdmin) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[radial-gradient(circle_at_15%_15%,rgba(125,211,252,0.5),transparent_50%),radial-gradient(circle_at_85%_85%,rgba(249,168,212,0.35),transparent_50%),linear-gradient(135deg,#BAE6FD_0%,#E0F2FE_52%,#FCE7F3_100%)] dark:bg-[linear-gradient(135deg,#071120_0%,#0B172A_55%,#161026_100%)] p-6 gap-3">
        <Loader2 className="w-8 h-8 text-[#0284C7] dark:text-sky-400 animate-spin" />
        <p className="text-xs font-bold text-[#0369A1] dark:text-sky-300">Verifying Admin Session...</p>
      </div>
    );
  }

  // Standalone Admin Authentication Gate (respects Global Day/Night Mode)
  if (!isVerifiedAdmin) {
    const isUnverifiedOwner = Boolean(isOwnerEmailMatch && !user?.emailVerified);
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-[radial-gradient(circle_at_15%_15%,rgba(125,211,252,0.5),transparent_50%),radial-gradient(circle_at_85%_85%,rgba(249,168,212,0.38),transparent_50%),linear-gradient(135deg,#BAE6FD_0%,#E0F2FE_50%,#FCE7F3_100%)] dark:bg-[linear-gradient(135deg,#071120_0%,#0B172A_55%,#161026_100%)] p-4 sm:p-6">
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
    switch (currentView) {
      case 'features':
        return <FeatureManagement vendors={vendors || []} />;
      case 'referrals':
        return <ReferralManagement />;
      case 'vendor-feed-api':
        return <VendorExportApi vendors={vendors || []} />;
      case 'webhook-settings':
        return <WebhookSettings vendors={vendors || []} />;
      case 'instagram-sync':
        return <InstagramIntegrationControl />;
      case 'dukaango-hub':
        return <AdminCloudStoreSync vendors={vendors || []} onNavigate={setCurrentView} />;
      case 'google-hub':
        return <GoogleIntegrationStats vendors={vendors} isLoading={isVendorsLoading} />;
      case 'gateways':
        return <GatewayManagement initialConfig={configDocs.gateways} />;
      case 'approvals':
        return (
          <VendorApprovals
            vendors={vendors || []}
            vendorRequests={vendorRequests || []}
            isLoading={isVendorsLoading || isRequestsLoading}
            onNavigate={setCurrentView}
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
        return (
          <ProductManagement
            items={vendorData.products}
            vendors={vendors || []}
            isAggregating={vendorData.isLoading}
            onRefresh={vendorData.refresh}
          />
        );
      case 'categories':
        return (
          <CategoryManagement
            items={vendorData.categories}
            isAggregating={vendorData.isLoading}
            onRefresh={vendorData.refresh}
          />
        );
      case 'services':
        return (
          <ServiceManagement
            items={vendorData.services}
            vendors={vendors || []}
            isAggregating={vendorData.isLoading}
            onRefresh={vendorData.refresh}
          />
        );
      case 'orders':
        return (
          <OrderManagement
            orders={vendorData.orders}
            isAggregating={vendorData.isLoading}
            onRefresh={vendorData.refresh}
          />
        );
      case 'bookings':
        return (
          <BookingManagement
            bookings={vendorData.bookings}
            isAggregating={vendorData.isLoading}
            onRefresh={vendorData.refresh}
          />
        );
      case 'ads':
        return <AdsManagement />;
      case 'coupons':
        return <PromotionManagement />;
      case 'payments':
        return (
          <PaymentManagement
            orders={vendorData.orders}
            vendors={vendors || []}
            isAggregating={vendorData.isLoading}
            onRefresh={vendorData.refresh}
          />
        );
      case 'finance':
        return (
          <FinanceHub
            orders={vendorData.orders}
            expenses={vendorData.expenses}
            withdrawals={vendorData.withdrawals}
            vendors={vendors || []}
            isAggregating={vendorData.isLoading}
            onRefresh={vendorData.refresh}
          />
        );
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
        return <ApiManager vendors={vendors || []} />;
      case 'health':
        return (
          <SystemHealth
            vendorsCount={stats.totalVendors}
            ordersCount={vendorData.orders.length}
            productsCount={vendorData.products.length}
            lastSyncedAt={vendorData.lastSyncedAt}
            onRefresh={vendorData.refresh}
          />
        );
      case 'security':
        return <SecurityHub vendors={vendors || []} />;
      case 'reports':
        return (
          <MasterReports
            vendors={vendors || []}
            vendorRequests={vendorRequests || []}
            orders={vendorData.orders}
            bookings={vendorData.bookings}
            products={vendorData.products}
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
            {/* Top 3D Hero Command Center Banner (Light Sky Blue + Soft Pink Shading in Day / Deep Night in Dark) */}
            <div className="rounded-[26px] bg-[radial-gradient(circle_at_12%_12%,rgba(255,255,255,0.92),transparent_48%),radial-gradient(circle_at_90%_85%,rgba(249,168,212,0.34),transparent_52%),linear-gradient(135deg,#FFFFFF_0%,#E0F2FE_52%,#FCE7F3_100%)] dark:bg-[radial-gradient(circle_at_12%_12%,rgba(56,189,248,0.16),transparent_46%),radial-gradient(circle_at_90%_88%,rgba(236,72,153,0.14),transparent_48%),linear-gradient(135deg,#10243D_0%,#0D1C31_58%,#191128_100%)] border-[3px] border-b-[7px] border-[#0284C7] dark:border-[#38BDF8] shadow-[0_7px_0_#0369A1,0_16px_28px_rgba(2,132,199,0.16),inset_0_2px_0_rgba(255,255,255,0.95)] dark:shadow-[0_7px_0_#050B14,0_16px_28px_rgba(0,0,0,0.45)] px-5 sm:px-7 py-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#0284C7] via-[#2563EB] to-[#7C3AED] border-2 border-[#1E3A8A] shadow-[0_4px_0_#1E3A8A] flex items-center justify-center text-[#FACC15] shrink-0">
                  <ShieldCheck className="w-6 h-6 stroke-[2.5]" />
                </div>
                <div className="min-w-0">
                  <h1 className="text-2xl sm:text-3xl font-black italic tracking-tight bg-gradient-to-r from-[#0369A1] via-[#1D4ED8] to-[#7C3AED] dark:from-white dark:via-[#7DD3FC] dark:to-[#FDE047] bg-clip-text text-transparent leading-tight">
                    COMMAND CENTER
                  </h1>
                  <p className="text-xs sm:text-sm font-semibold text-[#0C4A6E]/80 dark:text-slate-300 mt-1">
                    Real-time operational overview connected across Vendor Approvals, All Vendors, Live Features, Subscriptions, and Payment Gateways.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {!canReadAdminFirestore && (
                  <Button
                    type="button"
                    onClick={handleAdminGoogleSignIn}
                    className="h-10 px-4 rounded-xl bg-gradient-to-b from-[#F59E0B] to-[#D97706] hover:brightness-105 text-white border-2 border-[#92400E] border-b-[4px] shadow-[0_4px_0_#92400E] active:translate-y-[2px] active:shadow-none text-xs font-extrabold whitespace-nowrap"
                  >
                    Connect Google for Live Sync
                  </Button>
                )}
                <Button
                  type="button"
                  onClick={() => vendorData.refresh()}
                  disabled={vendorData.isLoading}
                  className="h-10 px-4 rounded-xl bg-gradient-to-b from-white via-[#F0F9FF] to-[#E0F2FE] hover:to-[#BAE6FD] dark:from-[#152542] dark:to-[#0F1B30] text-[#0369A1] dark:text-sky-200 border-2 border-[#38BDF8] border-b-[4px] border-b-[#0284C7] shadow-[0_3px_0_#0284C7] active:translate-y-[2px] active:shadow-none text-xs font-extrabold whitespace-nowrap"
                >
                  <RefreshCw className={cn('w-3.5 h-3.5 mr-1.5', vendorData.isLoading && 'animate-spin')} />
                  Sync Live Data
                </Button>
                <Button
                  type="button"
                  onClick={() => setCurrentView('reports')}
                  className="h-10 px-5 rounded-xl theme-btn-3d text-xs font-black uppercase tracking-wide whitespace-nowrap"
                >
                  Open Live Reports <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                </Button>
              </div>
            </div>

            {/* 5 Colorful 3D KPI Patti Cards (Sky Blue & White Plate in Day / Night Navy in Dark) */}
            <div className="rounded-[26px] bg-gradient-to-b from-white via-[#F0F9FF] to-[#E0F2FE] dark:from-[#122138] dark:to-[#0B1526] border-[3px] border-b-[7px] border-[#38BDF8] dark:border-[#38BDF8]/70 shadow-[0_7px_0_#0284C7,0_14px_24px_rgba(2,132,199,0.14),inset_0_2px_0_rgba(255,255,255,0.95)] dark:shadow-[0_7px_0_#050B14] p-4 grid grid-cols-2 lg:grid-cols-5 gap-3.5">
              <DashboardKpi
                label="All Vendors"
                value={isPrimaryDataLoading ? '—' : stats.totalVendors}
                sub={`${stats.approvedVendors} approved`}
                icon={Store}
                variant="blue"
                onClick={() => setCurrentView('vendors')}
              />
              <DashboardKpi
                label="Vendor Approvals"
                value={isPrimaryDataLoading ? '—' : stats.pendingApprovals}
                sub={stats.pendingApprovals > 0 ? 'Waiting review' : 'All caught up'}
                icon={UserCheck}
                variant={stats.pendingApprovals > 0 ? 'amber' : 'emerald'}
                onClick={() => setCurrentView('approvals')}
              />
              <DashboardKpi
                label="Live Features"
                value={`${activeFeaturesCount}/${ALL_VENDOR_FEATURE_KEYS.length}`}
                sub={`${lockedFeaturesCount} locked`}
                icon={Sliders}
                variant="violet"
                onClick={() => setCurrentView('features')}
              />
              <DashboardKpi
                label="Subscription Plans"
                value={stats.totalPlans}
                sub={`${stats.activeSubs} active subs`}
                icon={Crown}
                variant="rose"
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
                variant="teal"
                onClick={() => setCurrentView('gateways')}
              />
            </div>

            {/* Connected Systems Matrix + Live Revenue Chart */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              {/* Left 7 cols: Sky Blue & White 3D Revenue & Activity Chart Plate */}
              <div className="xl:col-span-7 rounded-[26px] bg-gradient-to-b from-white via-[#F0F9FF] to-[#E0F2FE] dark:from-[#112038] dark:to-[#0B1526] border-[3px] border-b-[7px] border-[#38BDF8] dark:border-[#38BDF8]/80 shadow-[0_7px_0_#0284C7,0_16px_26px_rgba(2,132,199,0.14),inset_0_2px_0_rgba(255,255,255,0.95)] dark:shadow-[0_7px_0_#050B14] p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between border-b-2 border-[#BAE6FD] dark:border-slate-700/80 pb-4 mb-4 gap-3">
                  <div>
                    <h2 className="text-base font-black text-[#0C4A6E] dark:text-white tracking-tight">
                      Platform Revenue &amp; Orders
                    </h2>
                    <p className="text-xs font-semibold text-[#0369A1]/80 dark:text-slate-300 mt-0.5">
                      Total collected:{' '}
                      <span className="font-mono tabular-nums text-[#059669] dark:text-emerald-400 font-black">
                        ₹{stats.revenueFormatted}
                      </span>{' '}
                      · {stats.totalOrders} invoices · {stats.totalBookings} bookings
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setCurrentView('orders')}
                    className="h-9 px-4 rounded-xl bg-gradient-to-b from-white via-[#F0F9FF] to-[#E0F2FE] hover:to-[#BAE6FD] dark:from-[#152542] dark:to-[#0F1B30] text-[#0369A1] dark:text-sky-200 border-2 border-[#38BDF8] border-b-[4px] border-b-[#0284C7] shadow-[0_3px_0_#0284C7] active:translate-y-[2px] active:shadow-none text-xs font-extrabold whitespace-nowrap"
                  >
                    Live Orders
                  </Button>
                </div>

                {liveChartData.length === 0 ? (
                  <div className="h-[280px] flex flex-col items-center justify-center text-center px-4">
                    <div className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 border-2 border-[#7DD3FC] dark:border-sky-700 flex items-center justify-center mb-3 shadow-sm">
                      <BarChart3 className="w-6 h-6 text-[#0284C7] dark:text-sky-400" />
                    </div>
                    <p className="text-sm font-extrabold text-[#0C4A6E] dark:text-slate-200">
                      No invoice data yet
                    </p>
                    <p className="text-xs font-medium text-[#0369A1]/75 dark:text-slate-400 mt-1 max-w-sm">
                      Monthly revenue trends will render here automatically as vendors generate invoices and orders.
                    </p>
                  </div>
                ) : (
                  <div className="h-[280px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={liveChartData}>
                        <defs>
                          <linearGradient id="cmdRevGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#0284c7" stopOpacity={0.34} />
                            <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.03} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke={isNight ? '#1e293b' : '#bae6fd'}
                        />
                        <XAxis
                          dataKey="name"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 11, fill: isNight ? '#94a3b8' : '#0369a1' }}
                        />
                        <YAxis
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 11, fill: isNight ? '#94a3b8' : '#0369a1' }}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: isNight ? '#0f172a' : '#ffffff',
                            border: '2px solid #38bdf8',
                            borderRadius: '14px',
                            color: isNight ? '#f8fafc' : '#0f172a',
                            fontSize: '12px',
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="revenue"
                          stroke="#0284c7"
                          strokeWidth={3}
                          fillOpacity={1}
                          fill="url(#cmdRevGrad)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              {/* Right 5 cols: Colorful 3D Connected Live Modules Patti List */}
              <div className="xl:col-span-5 rounded-[26px] bg-gradient-to-b from-white via-[#FAF7FF] to-[#F3E8FF] dark:from-[#1f1936] dark:to-[#0f172a] border-[3px] border-b-[7px] border-[#8B5CF6] dark:border-[#A78BFA] shadow-[0_7px_0_#6D28D9,0_16px_26px_rgba(124,58,237,0.14),inset_0_2px_0_rgba(255,255,255,0.95)] dark:shadow-[0_7px_0_#0F172A] overflow-hidden">
                <div className="px-5 py-4 border-b-2 border-[#DDD6FE] dark:border-slate-700/80 bg-gradient-to-r from-[#7C3AED] via-[#6366F1] to-[#2563EB] text-white">
                  <h2 className="text-sm font-black uppercase tracking-wide">
                    Connected Live Modules
                  </h2>
                  <p className="text-xs text-indigo-100 font-semibold mt-0.5">
                    Click any colorful 3D patti to manage its live configuration
                  </p>
                </div>

                <div className="p-3.5 space-y-2.5">
                  <ConnectedRow
                    icon={UserCheck}
                    title="Vendor Approvals"
                    detail={`${stats.approvedVendors} Approved · ${stats.pendingApprovals} Pending · ${stats.rejectedVendors} Rejected`}
                    statusLabel={
                      stats.pendingApprovals > 0
                        ? `${stats.pendingApprovals} Pending`
                        : 'All Reviewed'
                    }
                    variant={stats.pendingApprovals > 0 ? 'amber' : 'emerald'}
                    onClick={() => setCurrentView('approvals')}
                  />
                  <ConnectedRow
                    icon={Users}
                    title="All Vendors"
                    detail={`${stats.totalVendors} total accounts · ${stats.suspendedVendors} suspended`}
                    statusLabel={`${stats.totalVendors} Active`}
                    variant="blue"
                    onClick={() => setCurrentView('vendors')}
                  />
                  <ConnectedRow
                    icon={Sliders}
                    title="Live Feature Control"
                    detail={`${activeFeaturesCount} enabled · ${lockedFeaturesCount} locked globally`}
                    statusLabel={`${activeFeaturesCount}/${ALL_VENDOR_FEATURE_KEYS.length} On`}
                    variant="violet"
                    onClick={() => setCurrentView('features')}
                  />
                  <ConnectedRow
                    icon={Crown}
                    title="Subscription Plans"
                    detail={`${stats.totalPlans} plans configured · ${stats.activeSubs} subscribed vendors`}
                    statusLabel={stats.totalPlans > 0 ? `${stats.totalPlans} Plans` : 'Setup Plans'}
                    variant="rose"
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
                    variant="teal"
                    onClick={() => setCurrentView('gateways')}
                  />
                </div>
              </div>
            </div>

            {/* Recent Vendors & Live Approval Status 3D Table Plate */}
            <div className="rounded-[26px] bg-gradient-to-b from-white via-[#F6FEFA] to-[#ECFDF5] dark:from-[#0f2620] dark:to-[#0f172a] border-[3px] border-b-[7px] border-[#10B981] dark:border-[#34D399] shadow-[0_7px_0_#047857,0_16px_26px_rgba(5,150,105,0.14),inset_0_2px_0_rgba(255,255,255,0.95)] dark:shadow-[0_7px_0_#0F172A] overflow-hidden">
              <div className="px-5 py-3.5 border-b-2 border-[#A7F3D0] dark:border-slate-700/80 bg-gradient-to-r from-[#059669] via-[#10B981] to-[#0284C7] text-white flex items-center justify-between gap-3">
                <h2 className="text-sm font-black uppercase tracking-wide">
                  Recent Vendors — Live Approval &amp; Plan Status
                </h2>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setCurrentView('vendors')}
                  className="h-8 px-3.5 rounded-xl bg-white text-[#065F46] hover:bg-emerald-50 border-2 border-[#065F46] shadow-[0_2px_0_#065F46] text-xs font-extrabold whitespace-nowrap"
                >
                  View All ({stats.totalVendors})
                </Button>
              </div>
              <div className="overflow-x-auto bg-white/90 dark:bg-slate-950/60">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b-2 border-[#D1FAE5] dark:border-slate-800 text-xs font-black uppercase tracking-wide text-[#065F46] dark:text-emerald-300 bg-[#ECFDF5]/80 dark:bg-slate-900/70">
                      <th className="px-5 py-3">Vendor</th>
                      <th className="px-5 py-3">Email</th>
                      <th className="px-5 py-3">Approval Status</th>
                      <th className="px-5 py-3">Subscription Plan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/80 text-sm">
                    {(vendors || []).slice(0, 6).map((v: any) => {
                      const approval = resolveVendorApprovalStatus(v);
                      return (
                        <tr
                          key={v.id}
                          onClick={() =>
                            setCurrentView(approval === 'Pending' ? 'approvals' : 'vendors')
                          }
                          className="hover:bg-[#EFF6FF]/80 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                        >
                          <td className="px-5 py-3 font-extrabold text-[#0F172A] dark:text-slate-100">
                            {v.businessDetails?.name || v.displayName || 'Unnamed Vendor'}
                          </td>
                          <td className="px-5 py-3 text-xs font-semibold text-[#475569] dark:text-slate-400">
                            {v.email || '—'}
                          </td>
                          <td className="px-5 py-3">
                            {approval === 'Approved' ? (
                              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#047857] dark:text-emerald-400">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Approved
                              </span>
                            ) : approval === 'Pending' ? (
                              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#B45309] dark:text-amber-400">
                                <Clock className="w-3.5 h-3.5" /> Pending
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#BE123C] dark:text-rose-400">
                                <XCircle className="w-3.5 h-3.5" /> {approval}
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3 text-xs font-bold text-[#1E3A8A] dark:text-sky-300">
                            {v.subscription?.planName || 'Free / None'}
                          </td>
                        </tr>
                      );
                    })}
                    {(vendors || []).length === 0 && (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-5 py-10 text-center text-xs font-semibold text-muted-foreground"
                        >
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
    <AdminAccessProvider canReadAdminFirestore={canReadAdminFirestore}>
      <div className="flex h-screen w-full bg-[radial-gradient(circle_at_12%_12%,rgba(125,211,252,0.52),transparent_48%),radial-gradient(circle_at_88%_88%,rgba(249,168,212,0.36),transparent_52%),linear-gradient(135deg,#BAE6FD_0%,#E0F2FE_48%,#F3FAFF_74%,#FCE7F3_100%)] dark:bg-[radial-gradient(circle_at_15%_12%,rgba(56,189,248,0.16),transparent_46%),radial-gradient(circle_at_88%_88%,rgba(236,72,153,0.14),transparent_48%),linear-gradient(135deg,#071120_0%,#0B172A_55%,#161026_100%)] overflow-hidden text-foreground transition-colors duration-200">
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
          <main className="flex-1 overflow-hidden relative bg-[radial-gradient(circle_at_18%_14%,rgba(186,230,253,0.75),transparent_50%),radial-gradient(circle_at_84%_84%,rgba(251,207,232,0.48),transparent_52%),linear-gradient(150deg,#C8EBFF_0%,#E0F2FE_45%,#F2F9FF_72%,#FCE7F3_100%)] dark:bg-[radial-gradient(circle_at_18%_14%,rgba(56,189,248,0.14),transparent_46%),radial-gradient(circle_at_85%_85%,rgba(236,72,153,0.13),transparent_48%),linear-gradient(150deg,#071120_0%,#0B172A_55%,#161026_100%)] transition-colors duration-200">
            <ScrollArea className="h-full no-scrollbar">
              <div className="p-4 sm:p-6 lg:p-7 max-w-[1440px] mx-auto min-h-full">
                <div className="rounded-[30px] bg-[radial-gradient(circle_at_10%_8%,rgba(255,255,255,0.92),transparent_46%),radial-gradient(circle_at_92%_90%,rgba(249,168,212,0.34),transparent_50%),linear-gradient(145deg,#E0F2FE_0%,#F0F9FF_46%,#F7FBFF_74%,#FDF2F8_100%)] dark:bg-[radial-gradient(circle_at_10%_8%,rgba(56,189,248,0.12),transparent_46%),radial-gradient(circle_at_92%_90%,rgba(236,72,153,0.12),transparent_48%),linear-gradient(145deg,#0F1C32_0%,#0B1424_58%,#161024_100%)] border-[4px] border-[#7DD3FC] dark:border-[#1E3A5F] shadow-[0_10px_0_#38BDF8,0_24px_42px_rgba(2,132,199,0.18),inset_0_3px_0_rgba(255,255,255,0.95)] dark:shadow-[0_10px_0_#050B14,0_24px_42px_rgba(0,0,0,0.55)] p-4 sm:p-6 space-y-5 transition-colors duration-200">
                  {!canReadAdminFirestore && (
                    <div className="rounded-[22px] bg-gradient-to-b from-[#FFFBEB] to-[#FEF3C7] dark:from-[#3d2a12] dark:to-[#291b0a] border-[3px] border-b-[6px] border-[#F59E0B] border-b-[#B45309] shadow-[0_5px_0_#B45309] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3 text-left">
                        <div className="w-10 h-10 rounded-xl bg-white dark:bg-amber-900/50 border-2 border-[#D97706] flex items-center justify-center shrink-0">
                          <ShieldCheck className="w-5 h-5 text-[#D97706] dark:text-amber-300" />
                        </div>
                        <div className="text-xs">
                          <p className="font-black text-[#78350F] dark:text-amber-200">
                            Admin Password Session Active — Connect Google Admin for Live Cloud Firestore Sync
                          </p>
                          <p className="text-[#92400E] dark:text-amber-300/80 font-semibold mt-0.5">
                            Server APIs (Vendor Referral Bridge, Instagram Sync) are active now. Connect {adminEmail} to read &amp; save live Firestore collections (Jobs, Shop Training, Applicants, Vendors, Gateways).
                          </p>
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        disabled={isAdminAuthBusy}
                        onClick={handleAdminGoogleSignIn}
                        className="h-10 px-4 rounded-xl bg-gradient-to-b from-[#F59E0B] to-[#D97706] hover:brightness-105 text-white border-2 border-[#78350F] border-b-[4px] shadow-[0_3px_0_#78350F] active:translate-y-[2px] active:shadow-none font-black text-xs shrink-0"
                      >
                        {isAdminAuthBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                        ) : (
                          <ShieldCheck className="w-3.5 h-3.5 mr-1.5" />
                        )}
                        Connect Google Admin
                      </Button>
                    </div>
                  )}
                  {renderView()}
                </div>
              </div>
            </ScrollArea>
          </main>
        </div>
      </div>
    </AdminAccessProvider>
  );
}

type AdminPattiColor = 'blue' | 'emerald' | 'amber' | 'violet' | 'rose' | 'teal';

const ADMIN_KPI_3D_STYLES: Record<
  AdminPattiColor,
  { card: string; iconBg: string; value: string; sub: string }
> = {
  blue: {
    card: 'bg-gradient-to-b from-white via-[#EFF6FF] to-[#DBEAFE] border-[#2563EB] border-b-[#1E3A8A] shadow-[0_6px_0_#1E3A8A,0_12px_20px_rgba(29,78,216,0.18),inset_0_2px_0_rgba(255,255,255,0.95)] dark:from-[#172540] dark:to-[#0f172a] dark:border-[#38BDF8] dark:border-b-[#0284C7]',
    iconBg: 'bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] text-[#FACC15] border-[#1E3A8A]',
    value: 'text-[#1D4ED8] dark:text-sky-300',
    sub: 'text-[#1E3A8A]/80 dark:text-sky-200/80',
  },
  emerald: {
    card: 'bg-gradient-to-b from-white via-[#ECFDF5] to-[#D1FAE5] border-[#059669] border-b-[#065F46] shadow-[0_6px_0_#065F46,0_12px_20px_rgba(5,150,105,0.18),inset_0_2px_0_rgba(255,255,255,0.95)] dark:from-[#0d261e] dark:to-[#071a14] dark:border-[#34D399] dark:border-b-[#059669]',
    iconBg: 'bg-gradient-to-r from-[#059669] to-[#10B981] text-[#FEF08A] border-[#065F46]',
    value: 'text-[#047857] dark:text-emerald-300',
    sub: 'text-[#065F46]/80 dark:text-emerald-200/80',
  },
  amber: {
    card: 'bg-gradient-to-b from-white via-[#FFFBEB] to-[#FEF3C7] border-[#F59E0B] border-b-[#B45309] shadow-[0_6px_0_#B45309,0_12px_20px_rgba(217,119,6,0.18),inset_0_2px_0_rgba(255,255,255,0.95)] dark:from-[#3d2a12] dark:to-[#291b0a] dark:border-[#FBBF24] dark:border-b-[#D97706]',
    iconBg: 'bg-gradient-to-r from-[#D97706] to-[#F59E0B] text-white border-[#92400E]',
    value: 'text-[#B45309] dark:text-amber-300',
    sub: 'text-[#78350F]/80 dark:text-amber-200/80',
  },
  violet: {
    card: 'bg-gradient-to-b from-white via-[#F5F3FF] to-[#EDE9FE] border-[#7C3AED] border-b-[#5B21B6] shadow-[0_6px_0_#5B21B6,0_12px_20px_rgba(124,58,237,0.18),inset_0_2px_0_rgba(255,255,255,0.95)] dark:from-[#2c1f4d] dark:to-[#1e1538] dark:border-[#A78BFA] dark:border-b-[#7C3AED]',
    iconBg: 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-[#FACC15] border-[#5B21B6]',
    value: 'text-[#6D28D9] dark:text-violet-300',
    sub: 'text-[#4C1D95]/80 dark:text-violet-200/80',
  },
  rose: {
    card: 'bg-gradient-to-b from-white via-[#FFF1F2] to-[#FFE4E6] border-[#E11D48] border-b-[#9F1239] shadow-[0_6px_0_#9F1239,0_12px_20px_rgba(225,29,72,0.18),inset_0_2px_0_rgba(255,255,255,0.95)] dark:from-[#3f1827] dark:to-[#2b121b] dark:border-[#FB7185] dark:border-b-[#E11D48]',
    iconBg: 'bg-gradient-to-r from-[#E11D48] to-[#F97316] text-[#FEF08A] border-[#9F1239]',
    value: 'text-[#BE123C] dark:text-rose-300',
    sub: 'text-[#881337]/80 dark:text-rose-200/80',
  },
  teal: {
    card: 'bg-gradient-to-b from-white via-[#F0FDFA] to-[#CCFBF1] border-[#0D9488] border-b-[#115E59] shadow-[0_6px_0_#115E59,0_12px_20px_rgba(13,148,136,0.18),inset_0_2px_0_rgba(255,255,255,0.95)] dark:from-[#123836] dark:to-[#0c2625] dark:border-[#2DD4BF] dark:border-b-[#0D9488]',
    iconBg: 'bg-gradient-to-r from-[#0D9488] to-[#0284C7] text-[#FEF08A] border-[#115E59]',
    value: 'text-[#0F766E] dark:text-teal-300',
    sub: 'text-[#134E4A]/80 dark:text-teal-200/80',
  },
};

function DashboardKpi({
  label,
  value,
  sub,
  icon: Icon,
  variant,
  onClick,
}: {
  label: string;
  value: string | number;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
  variant: AdminPattiColor;
  onClick: () => void;
}) {
  const style = ADMIN_KPI_3D_STYLES[variant];
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'rounded-[22px] border-[3px] border-b-[7px] p-4 text-left hover:-translate-y-1 active:translate-y-[4px] active:shadow-none transition-all duration-150 group flex flex-col justify-between min-h-[126px]',
        style.card
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-black uppercase tracking-wider text-[#0F172A]/80 dark:text-slate-200 truncate">
          {label}
        </span>
        <div
          className={cn(
            'w-9 h-9 rounded-full border-2 shadow-[0_3px_0_rgba(15,23,42,0.28)] flex items-center justify-center shrink-0',
            style.iconBg
          )}
        >
          <Icon className="w-4 h-4 stroke-[2.5]" />
        </div>
      </div>
      <div>
        <p className={cn('text-2xl font-black font-mono tabular-nums mt-1.5 truncate', style.value)}>
          {value}
        </p>
        <p className={cn('text-[11px] font-bold mt-1 truncate', style.sub)}>{sub}</p>
      </div>
    </button>
  );
}

function ConnectedRow({
  icon: Icon,
  title,
  detail,
  statusLabel,
  variant,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  detail: string;
  statusLabel: string;
  variant: AdminPattiColor;
  onClick: () => void;
}) {
  const style = ADMIN_KPI_3D_STYLES[variant];
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'w-full px-3.5 py-3 rounded-[18px] border-2 border-b-[5px] flex items-center justify-between gap-3 hover:-translate-y-0.5 active:translate-y-[3px] active:shadow-none transition-all duration-150 text-left',
        style.card
      )}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={cn(
            'w-9 h-9 rounded-full border-2 shadow-[0_2px_0_rgba(15,23,42,0.25)] flex items-center justify-center shrink-0',
            style.iconBg
          )}
        >
          <Icon className="w-4 h-4 stroke-[2.5]" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-black text-[#0F172A] dark:text-white truncate">{title}</p>
          <p className={cn('text-xs font-semibold truncate mt-0.5', style.sub)}>{detail}</p>
        </div>
      </div>
      <span className={cn('text-xs font-black font-mono tabular-nums whitespace-nowrap shrink-0', style.value)}>
        {statusLabel}
      </span>
    </button>
  );
}
