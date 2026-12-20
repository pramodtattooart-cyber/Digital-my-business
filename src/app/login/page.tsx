'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth, useFirebase, useUser } from '@/firebase';
import { useAppState } from '@/context/app-state-provider';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  inMemoryPersistence,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  sendPasswordResetEmail,
  sendEmailVerification,
  type ConfirmationResult,
} from 'firebase/auth';
import { doc, serverTimestamp, setDoc, getDoc } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Form, FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { useToast } from '@/hooks/use-toast';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  Zap,
  UserPlus,
  Smartphone,
  Key,
  ArrowLeft,
  ShieldCheck,
  AlertCircle,
  Copy,
  CheckCircle2,
  UserCheck,
  XCircle,
  ExternalLink,
  MessageSquare,
} from 'lucide-react';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { OFFICIAL_BRAND_LOGO, BRAND_NAME, BRAND_TAGLINE } from '@/lib/brand-logo';
import {
  captureReferralFromUrl,
  clearStoredReferralCode,
  sanitizeClientReferralCode,
  setStoredReferralCode,
  syncVendorProfileClient,
  verifyReferralCodeClient,
  type ReferralVerifyResponse,
} from '@/lib/referral-client';

// --- SCHEMAS ---
const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(5, { message: 'Enter your Gmail/Email or 10-digit Mobile Number.' }),
  password: z.string().min(6, { message: 'Password / PIN must be at least 6 characters.' }),
});

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, { message: 'Full Name required (min 2 characters).' }),
    businessName: z.string().trim().optional().or(z.literal('')),
    phone: z.string().trim().optional().or(z.literal('')),
    email: z.string().trim().email({ message: 'Valid Gmail / Email address required.' }),
    password: z.string().min(6, { message: 'Create a password / PIN (6+ characters).' }),
    confirmPassword: z.string().min(6, { message: 'Confirm password / PIN (6+ characters).' }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

/**
 * Formats Indian or international phone numbers into strict E.164 format (+91XXXXXXXXXX).
 */
function formatPhoneToE164(raw: string): string | null {
  const trimmed = raw.trim().replace(/[\s\-()]/g, '');
  if (!trimmed) return null;

  if (trimmed.startsWith('+')) {
    const digits = trimmed.slice(1).replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 15) return null;
    return `+${digits}`;
  }

  let digits = trimmed.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  } else if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  }

  if (digits.length !== 10) return null;
  return `+91${digits}`;
}

/**
 * Deterministic Firebase Auth email alias for instant Mobile + PIN authentication.
 * Allows mobile-number signup & login on any Firebase tier without SMS billing blockers.
 */
function mobileToAuthEmail(e164Phone: string): string {
  const digits = e164Phone.replace(/\D/g, '');
  return `${digits}@mobile.digitalmybusiness.app`;
}

export default function LoginPage() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [showMobilePin, setShowMobilePin] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'phone' | 'guest' | 'forgot'>('login');
  const [isMounted, setIsMounted] = useState(false);
  const [domainError, setDomainError] = useState<string | null>(null);
  const [resetEmail, setResetEmail] = useState('');

  // Guest Sign Up State (Explore All Features Free)
  const [guestName, setGuestName] = useState('');
  const [guestBusinessName, setGuestBusinessName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');

  // Mobile Auth State (Supports Instant Mobile + PIN AND SMS OTP)
  const [mobileMethod, setMobileMethod] = useState<'pin' | 'otp'>('pin');
  const [mobilePinIntent, setMobilePinIntent] = useState<'login' | 'signup'>('login');
  const [phoneName, setPhoneName] = useState('');
  const [phoneBusinessName, setPhoneBusinessName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [mobilePin, setMobilePin] = useState('');
  const [mobileConfirmPin, setMobileConfirmPin] = useState('');
  const [formattedPhone, setFormattedPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [showOtpScreen, setShowOtpScreen] = useState(false);
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [resendTimer, setResendTimer] = useState(0);

  // Agent Referral Bridge State
  const [referralIdInput, setReferralIdInput] = useState('');
  const [verifiedAgent, setVerifiedAgent] = useState<ReferralVerifyResponse | null>(null);
  const [referralError, setReferralError] = useState<string | null>(null);
  const [isVerifyingReferral, setIsVerifyingReferral] = useState(false);

  const router = useRouter();
  const { toast } = useToast();
  const auth = useAuth();
  const { firestore } = useFirebase();
  const { user, isUserLoading } = useUser();
  const { setIsGuestMode, setGuestProfile } = useAppState();

  const verifyAgentReferral = async (rawCode: string, silent = false): Promise<ReferralVerifyResponse | null> => {
    const cleaned = sanitizeClientReferralCode(rawCode);
    setReferralIdInput(cleaned);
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
            title: 'Agent Referral Verified ✓',
            description: `Verified Agent: ${res.agentName || res.referralId}`,
          });
        }
        return res;
      } else {
        setVerifiedAgent(null);
        const errText = res.error || 'Invalid Agent Referral ID. Please check and enter a valid ID.';
        setReferralError(errText);
        if (!silent) {
          toast({
            variant: 'destructive',
            title: 'Invalid Referral ID',
            description: errText,
          });
        }
        return res;
      }
    } finally {
      setIsVerifyingReferral(false);
    }
  };

  useEffect(() => {
    setIsMounted(true);
    try {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab');
      if (tab === 'register' || tab === 'phone' || tab === 'guest' || tab === 'login') {
        setAuthMode(tab);
      }
    } catch {
      // ignore URL parse error
    }
    const captured = captureReferralFromUrl();
    if (captured) {
      setReferralIdInput(captured);
      try {
        const params = new URLSearchParams(window.location.search);
        if (params.get('ref') || params.get('referralId') || params.get('code')) {
          setAuthMode('register');
        }
      } catch {
        // ignore URL parse error
      }
      verifyAgentReferral(captured, true);
    }
    return () => {
      try {
        if (typeof window !== 'undefined' && (window as any).recaptchaVerifier) {
          (window as any).recaptchaVerifier.clear();
          (window as any).recaptchaVerifier = null;
        }
      } catch (e) {
        console.error('Cleanup reCAPTCHA failed:', e);
      }
    };
  }, []);

  // Handle Redirect Results only when a redirect login was actually initiated
  useEffect(() => {
    if (!auth || !isMounted) return;
    let hasPendingRedirect = false;
    try {
      hasPendingRedirect = window.sessionStorage.getItem('pending_google_redirect') === '1';
      if (hasPendingRedirect) {
        window.sessionStorage.removeItem('pending_google_redirect');
      }
    } catch (e) {
      console.error('Session storage check failed:', e);
    }
    if (!hasPendingRedirect) return;

    getRedirectResult(auth)
      .then(async (result) => {
        if (result?.user) {
          const captured = captureReferralFromUrl();
          let refResp: ReferralVerifyResponse | null = null;
          if (captured) {
            const check = await verifyReferralCodeClient(captured);
            if (check.valid) refResp = check;
          }
          await ensureUserDoc(
            result.user.uid,
            result.user.email || '',
            result.user.displayName || 'Google User',
            result.user.photoURL || '',
            '',
            result.user.phoneNumber || '',
            refResp,
            result.user
          );
          setIsGuestMode(false);
          toast({ title: 'Google Sign-In Successful ✓' });
          router.replace('/');
        }
      })
      .catch(handleAuthError);
  }, [auth, isMounted]);

  // Global Redirect if logged in
  useEffect(() => {
    if (isMounted && !isUserLoading && user) {
      router.replace('/');
    }
  }, [user, isUserLoading, isMounted, router]);

  // Resend Timer Logic
  useEffect(() => {
    if (resendTimer > 0) {
      const timer = setTimeout(() => setResendTimer(resendTimer - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendTimer]);

  const loginForm = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: '', password: '' },
  });

  const registerForm = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', businessName: '', phone: '', email: '', password: '', confirmPassword: '' },
  });

  // Safe persistence helper (avoids failures in restricted/partitioned iframe storage)
  const ensurePersistence = async () => {
    if (!auth) return;
    try {
      await setPersistence(auth, browserLocalPersistence);
    } catch (localErr) {
      console.error('Local persistence unavailable, falling back to session persistence:', localErr);
      try {
        await setPersistence(auth, browserSessionPersistence);
      } catch (sessionErr) {
        console.error('Session persistence unavailable, falling back to in-memory persistence:', sessionErr);
        await setPersistence(auth, inMemoryPersistence).catch((memErr) => {
          console.error('In-memory persistence error:', memErr);
        });
      }
    }
  };

  // Ensure referral ID (if provided) is verified before completing registration
  const resolveVerifiedReferralForRegistration = async (): Promise<{
    ok: boolean;
    referral: ReferralVerifyResponse | null;
  }> => {
    const cleaned = sanitizeClientReferralCode(referralIdInput);
    if (!cleaned) {
      return { ok: true, referral: null };
    }
    if (verifiedAgent?.valid && sanitizeClientReferralCode(verifiedAgent.referralId) === cleaned) {
      return { ok: true, referral: verifiedAgent };
    }
    const check = await verifyAgentReferral(cleaned, false);
    if (!check?.valid) {
      return { ok: false, referral: null };
    }
    return { ok: true, referral: check };
  };

  // --- DATABASE PROFILE CREATION PROTOCOL ---
  const ensureUserDoc = async (
    uid: string,
    email: string,
    name: string,
    photo: string = '',
    businessName: string = '',
    phone: string = '',
    verifiedReferral: ReferralVerifyResponse | null = null,
    firebaseUserObj?: any,
    loginMethod?: string
  ) => {
    if (!firestore) return;
    const userRef = doc(firestore, 'users', uid);
    const activeReferral = verifiedReferral?.valid ? verifiedReferral : null;
    const resolvedReferralCode = activeReferral?.referralId || '';
    const resolvedAgentName = activeReferral?.agentName || '';
    const resolvedAgentId = activeReferral?.agentId || '';
    const finalBusinessName = businessName || `${name} Business`;
    const publicEmail = email.endsWith('@mobile.digitalmybusiness.app') ? '' : email;

    try {
      const snap = await getDoc(userRef);
      const existingData = snap.exists() ? snap.data() : null;
      const shouldSyncNewReferral = Boolean(
        resolvedReferralCode && (!existingData || !existingData.agentReferralId)
      );

      if (!snap.exists()) {
        const docPayload: Record<string, any> = {
          uid,
          email: publicEmail,
          authEmail: email,
          displayName: name,
          photoURL: photo,
          phoneNumber: phone,
          businessDetails: {
            name: finalBusinessName,
            ownerName: name,
            phone: phone,
            email: publicEmail,
            address: '',
            logo: OFFICIAL_BRAND_LOGO,
            themeColor: '#FF8C00',
            accountStatus: 'active',
          },
          role: 'user',
          wallet: 0,
          loginMethod: loginMethod || auth?.currentUser?.providerData[0]?.providerId || 'password',
          provider: auth?.currentUser?.providerData[0]?.providerId || 'password',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          emailVerified: auth?.currentUser?.emailVerified || false,
        };
        if (resolvedReferralCode) {
          docPayload.agentReferralId = resolvedReferralCode;
          docPayload.agentName = resolvedAgentName;
          if (resolvedAgentId) docPayload.agentId = resolvedAgentId;
          docPayload.referralVerifiedAt = new Date().toISOString();
          docPayload.referralSyncStatus = 'pending';
        }
        await setDoc(userRef, docPayload, { merge: true });
      } else if (shouldSyncNewReferral) {
        await setDoc(
          userRef,
          {
            agentReferralId: resolvedReferralCode,
            agentName: resolvedAgentName,
            ...(resolvedAgentId ? { agentId: resolvedAgentId } : {}),
            referralVerifiedAt: new Date().toISOString(),
            referralSyncStatus: 'pending',
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }

      const activeUser = firebaseUserObj || auth?.currentUser;
      if (shouldSyncNewReferral && activeUser && resolvedReferralCode) {
        const syncResult = await syncVendorProfileClient(activeUser, {
          externalVendorId: uid,
          referralId: resolvedReferralCode,
          eventType: 'vendor_joined',
          vendorName: name,
          shopName: finalBusinessName,
          mobile: phone,
          email: publicEmail,
          category: existingData?.businessDetails?.businessType || 'General',
          address: existingData?.businessDetails?.address || '',
          city: existingData?.businessDetails?.city || '',
          state: existingData?.businessDetails?.state || '',
          pincode: existingData?.businessDetails?.pincode || '',
          website: typeof window !== 'undefined' ? window.location.origin : '',
          hasSubscription: false,
          subscriptionStatus: 'without_subscription',
          subscriptionPlan: 'Free',
          subscriptionAmount: 0,
          verificationStatus: 'Pending',
          status: 'Pending',
          registrationDate: new Date().toISOString(),
        });
        await setDoc(
          userRef,
          {
            referralSyncStatus: syncResult.success ? 'synced' : 'failed',
            referralLastSyncAt: new Date().toISOString(),
            ...(syncResult.error ? { referralSyncError: syncResult.error } : { referralSyncError: '' }),
          },
          { merge: true }
        );
        if (syncResult.success) {
          clearStoredReferralCode();
        }
      }
    } catch (e) {
      console.error('User Doc creation deferred:', e);
    }
  };

  const handleAuthError = (error: any, contextIdentifier?: string) => {
    const currentDomain = typeof window !== 'undefined' ? window.location.hostname : 'unknown';
    const code = error?.code || '';
    console.warn(`Auth Notice on [${currentDomain}]:`, code, error?.message);

    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      toast({
        title: 'Sign-In Cancelled',
        description: 'Google sign-in popup was closed before completing. Tap again to continue.',
      });
      return;
    }

    if (code === 'auth/unauthorized-domain' || code === 'auth/internal-error' || code === 'auth/captcha-check-failed') {
      setDomainError(currentDomain);
      toast({
        variant: 'destructive',
        title: 'Authorize Domain for Google / SMS OTP',
        description: `Add [${currentDomain}] in Firebase Console → Authentication → Settings → Authorized domains. Mobile + PIN & Manual Email login work immediately right now!`,
      });
      return;
    }

    if (code === 'auth/popup-blocked') {
      toast({
        variant: 'destructive',
        title: 'Popup Blocked',
        description: 'Please allow popups for this site or try again in a full browser tab.',
      });
      return;
    }

    if (code === 'auth/email-already-in-use') {
      if (contextIdentifier) {
        loginForm.setValue('identifier', contextIdentifier);
      }
      toast({
        variant: 'destructive',
        title: 'Account Already Registered',
        description: 'This Email or Mobile number already has an account. Please Sign In with your Password / PIN.',
      });
      if (authMode === 'phone') {
        setMobilePinIntent('login');
      } else {
        setAuthMode('login');
      }
      return;
    }

    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      toast({
        variant: 'destructive',
        title: 'Wrong Email / Mobile or Password',
        description: 'Credentials did not match. New user? Switch to Create Account or Mobile Sign Up.',
      });
      return;
    }

    if (code === 'auth/weak-password') {
      toast({
        variant: 'destructive',
        title: 'Weak Password / PIN',
        description: 'Please use a Password or PIN of at least 6 characters.',
      });
      return;
    }

    if (code === 'auth/operation-not-allowed') {
      toast({
        variant: 'destructive',
        title: 'Sign-In Method Not Enabled',
        description: 'Enable Email/Password, Google, and Phone in Firebase Console → Authentication → Sign-in method.',
      });
      return;
    }

    if (code === 'auth/billing-not-enabled') {
      setMobileMethod('pin');
      toast({
        variant: 'destructive',
        title: 'Switched to Instant Mobile + PIN',
        description: 'Real SMS OTP requires Firebase Blaze plan. Use Instant Mobile + PIN right now — no SMS charges needed!',
      });
      return;
    }

    if (code === 'auth/invalid-phone-number') {
      toast({
        variant: 'destructive',
        title: 'Invalid Mobile Number',
        description: 'Enter a valid 10-digit Indian mobile number (e.g. 9876543210).',
      });
      return;
    }

    if (code === 'auth/invalid-verification-code') {
      toast({
        variant: 'destructive',
        title: 'Incorrect OTP',
        description: 'The 6-digit OTP code does not match. Please check and try again.',
      });
      return;
    }

    if (code === 'auth/code-expired' || code === 'auth/session-expired') {
      toast({
        variant: 'destructive',
        title: 'OTP Expired',
        description: 'This OTP expired. Tap Resend OTP to get a fresh code.',
      });
      return;
    }

    if (code === 'auth/too-many-requests' || code === 'auth/quota-exceeded') {
      toast({
        variant: 'destructive',
        title: 'Too Many Attempts',
        description: 'Temporarily rate-limited. Wait a few minutes and try again.',
      });
      return;
    }

    if (code === 'auth/network-request-failed') {
      toast({
        variant: 'destructive',
        title: 'Network Error',
        description: 'Unable to reach Firebase Auth. Check your internet connection.',
      });
      return;
    }

    toast({
      variant: 'destructive',
      title: 'Authentication Failed',
      description: error?.message || 'Invalid credentials or configuration error.',
    });
  };

  const copyDomainToClipboard = () => {
    if (domainError) {
      navigator.clipboard.writeText(domainError).catch((err) => {
        console.error('Clipboard copy failed:', err);
      });
      toast({
        title: 'Domain Copied ✓',
        description: 'Paste this inside Firebase Console → Authentication → Settings → Authorized domains.',
      });
    }
  };

  // --- 1. GOOGLE / GMAIL SIGN IN & SIGN UP ---
  const handleGoogleLogin = async () => {
    if (!auth) {
      toast({ variant: 'destructive', title: 'Auth Not Ready', description: 'Firebase Auth is loading. Please try again.' });
      return;
    }
    const refCheck = await resolveVerifiedReferralForRegistration();
    if (!refCheck.ok) {
      return;
    }
    setIsSubmitting(true);
    setDomainError(null);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    try {
      await ensurePersistence();
      const result = await signInWithPopup(auth, provider);
      if (result.user) {
        await ensureUserDoc(
          result.user.uid,
          result.user.email || '',
          result.user.displayName || 'Google User',
          result.user.photoURL || '',
          '',
          result.user.phoneNumber || '',
          refCheck.referral,
          result.user,
          'google'
        );
        setIsGuestMode(false);
        toast({ title: 'Gmail Sign-In Successful ✓', description: `Welcome, ${result.user.displayName || result.user.email}!` });
        router.replace('/');
      }
    } catch (error: any) {
      if (
        error?.code === 'auth/popup-blocked' ||
        error?.code === 'auth/operation-not-supported-in-this-environment'
      ) {
        try {
          window.sessionStorage.setItem('pending_google_redirect', '1');
          await signInWithRedirect(auth, provider);
          return;
        } catch (redirectErr) {
          handleAuthError(redirectErr);
        }
      } else {
        handleAuthError(error);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // --- 2A. INSTANT MOBILE NUMBER + PIN SIGN IN / SIGN UP (WORKS EVERYWHERE, ZERO SMS CHARGES) ---
  const handleMobilePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth) {
      toast({ variant: 'destructive', title: 'Auth Not Ready', description: 'Firebase Auth is loading. Please retry.' });
      return;
    }
    const e164 = formatPhoneToE164(phoneNumber);
    if (!e164) {
      toast({
        variant: 'destructive',
        title: 'Invalid Mobile Number',
        description: 'Enter a valid 10-digit mobile number (e.g. 9876543210).',
      });
      return;
    }
    if (mobilePin.length < 6) {
      toast({
        variant: 'destructive',
        title: 'PIN / Password Too Short',
        description: 'Enter at least 6 characters for your Mobile PIN / Password.',
      });
      return;
    }

    const authAliasEmail = mobileToAuthEmail(e164);

    if (mobilePinIntent === 'signup') {
      if (phoneName.trim().length < 2) {
        toast({ variant: 'destructive', title: 'Name Required', description: 'Please enter your Full Name.' });
        return;
      }
      if (mobilePin !== mobileConfirmPin) {
        toast({ variant: 'destructive', title: 'PIN Mismatch', description: 'Confirm PIN / Password must match.' });
        return;
      }
      const refCheck = await resolveVerifiedReferralForRegistration();
      if (!refCheck.ok) {
        return;
      }

      setIsSubmitting(true);
      setDomainError(null);
      try {
        await ensurePersistence();
        const cred = await createUserWithEmailAndPassword(auth, authAliasEmail, mobilePin);
        if (cred.user) {
          const cleanName = phoneName.trim();
          await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
          await ensureUserDoc(
            cred.user.uid,
            authAliasEmail,
            cleanName,
            '',
            phoneBusinessName.trim(),
            e164,
            refCheck.referral,
            cred.user,
            'mobile_pin'
          );
          setIsGuestMode(false);
          toast({ title: 'Mobile Account Created ✓', description: `Signed up with ${e164}.` });
          router.replace('/');
        }
      } catch (error: any) {
        handleAuthError(error, phoneNumber.trim());
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Mobile + PIN Sign In
    setIsSubmitting(true);
    setDomainError(null);
    try {
      await ensurePersistence();
      const cred = await signInWithEmailAndPassword(auth, authAliasEmail, mobilePin);
      if (cred.user) {
        await ensureUserDoc(
          cred.user.uid,
          authAliasEmail,
          cred.user.displayName || 'Mobile User',
          cred.user.photoURL || '',
          '',
          e164,
          null,
          cred.user,
          'mobile_pin'
        );
      }
      setIsGuestMode(false);
      toast({ title: 'Mobile Login Successful ✓', description: `Logged in with ${e164}.` });
      router.replace('/');
    } catch (error: any) {
      handleAuthError(error, phoneNumber.trim());
    } finally {
      setIsSubmitting(false);
    }
  };

  // --- 2B. PHONE SMS OTP AUTH PROTOCOL ---
  const clearRecaptcha = () => {
    if (typeof window === 'undefined') return;
    try {
      if ((window as any).recaptchaVerifier) {
        (window as any).recaptchaVerifier.clear();
        (window as any).recaptchaVerifier = null;
      }
    } catch (e) {
      console.error('Failed to clear previous reCAPTCHA verifier:', e);
    }
    const container = document.getElementById('recaptcha-container');
    if (container) {
      container.innerHTML = '';
    }
  };

  const setupRecaptcha = () => {
    if (!auth || typeof window === 'undefined') return null;
    clearRecaptcha();
    const parent = document.getElementById('recaptcha-container');
    if (!parent) return null;

    const child = document.createElement('div');
    child.id = `recaptcha-widget-${Date.now()}`;
    parent.appendChild(child);

    const verifier = new RecaptchaVerifier(auth, child, {
      size: 'invisible',
      callback: () => {},
      'expired-callback': () => {
        clearRecaptcha();
      },
    });
    (window as any).recaptchaVerifier = verifier;
    return verifier;
  };

  const handleSendOtp = async () => {
    if (!auth) {
      toast({ variant: 'destructive', title: 'Auth Not Ready', description: 'Firebase Auth is still loading. Please retry.' });
      return;
    }

    const e164 = formatPhoneToE164(phoneNumber);
    if (!e164) {
      toast({ variant: 'destructive', title: 'Invalid Mobile Number', description: 'Enter a valid 10-digit mobile number (e.g. 9876543210).' });
      return;
    }

    setIsSubmitting(true);
    setDomainError(null);

    try {
      await ensurePersistence();
      const appVerifier = setupRecaptcha();
      if (!appVerifier) {
        throw new Error('reCAPTCHA initialization failed.');
      }
      const confirmation = await signInWithPhoneNumber(auth, e164, appVerifier);
      setFormattedPhone(e164);
      setConfirmationResult(confirmation);
      setShowOtpScreen(true);
      setResendTimer(60);
      toast({ title: 'OTP Sent ✓', description: `6-digit verification code sent to ${e164}.` });
    } catch (error: any) {
      clearRecaptcha();
      handleAuthError(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!confirmationResult) {
      toast({ variant: 'destructive', title: 'Session Missing', description: 'Please request a new OTP first.' });
      return;
    }
    const cleanOtp = otp.replace(/\D/g, '').trim();
    if (cleanOtp.length !== 6) {
      toast({ variant: 'destructive', title: 'Invalid OTP', description: 'Enter the complete 6-digit OTP code.' });
      return;
    }

    const refCheck = await resolveVerifiedReferralForRegistration();
    if (!refCheck.ok) {
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await confirmationResult.confirm(cleanOtp);
      if (result.user) {
        const finalName = phoneName.trim() || result.user.displayName || 'Mobile User';
        if (phoneName.trim() && !result.user.displayName) {
          await updateProfile(result.user, { displayName: finalName }).catch(() => {});
        }
        await ensureUserDoc(
          result.user.uid,
          result.user.email || '',
          finalName,
          result.user.photoURL || '',
          phoneBusinessName.trim(),
          result.user.phoneNumber || formattedPhone,
          refCheck.referral,
          result.user,
          'phone_otp'
        );
        setIsGuestMode(false);
        toast({ title: 'Mobile Verified ✓', description: 'Welcome to Digital My Business!' });
        router.replace('/');
      }
    } catch (error: any) {
      handleAuthError(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  // --- 3. MANUAL EMAIL / MOBILE + PASSWORD AUTH ---
  const onLogin = async (values: z.infer<typeof loginSchema>) => {
    if (!auth) {
      toast({ variant: 'destructive', title: 'Auth Not Ready', description: 'Firebase Auth is still initializing.' });
      return;
    }
    const rawId = values.identifier.trim();
    let resolvedEmail = rawId;
    let resolvedPhone = '';

    if (!rawId.includes('@')) {
      const e164 = formatPhoneToE164(rawId);
      if (!e164) {
        toast({
          variant: 'destructive',
          title: 'Invalid Email or Mobile',
          description: 'Enter a valid Gmail/Email address or 10-digit Indian mobile number.',
        });
        return;
      }
      resolvedPhone = e164;
      resolvedEmail = mobileToAuthEmail(e164);
    }

    setIsSubmitting(true);
    setDomainError(null);
    try {
      await ensurePersistence();
      const cred = await signInWithEmailAndPassword(auth, resolvedEmail, values.password);
      if (cred.user) {
        await ensureUserDoc(
          cred.user.uid,
          cred.user.email || resolvedEmail,
          cred.user.displayName || 'User',
          cred.user.photoURL || '',
          '',
          resolvedPhone || cred.user.phoneNumber || ''
        );
      }
      setIsGuestMode(false);
      toast({ title: 'Login Successful ✓' });
      router.replace('/');
    } catch (error: any) {
      handleAuthError(error, rawId);
    } finally {
      setIsSubmitting(false);
    }
  };

  const onRegister = async (values: z.infer<typeof registerSchema>) => {
    if (!auth) {
      toast({ variant: 'destructive', title: 'Auth Not Ready', description: 'Firebase Auth is still initializing.' });
      return;
    }
    const refCheck = await resolveVerifiedReferralForRegistration();
    if (!refCheck.ok) {
      return;
    }
    setIsSubmitting(true);
    setDomainError(null);
    try {
      await ensurePersistence();
      const cleanEmail = values.email.trim();
      const userCred = await createUserWithEmailAndPassword(auth, cleanEmail, values.password);
      if (userCred.user) {
        await updateProfile(userCred.user, { displayName: values.fullName.trim() }).catch(() => {});
        // Send genuine email verification link in the background (non-blocking)
        void sendEmailVerification(userCred.user).catch(() => {});
        const cleanPhone = values.phone ? formatPhoneToE164(values.phone) || values.phone.trim() : '';
        await ensureUserDoc(
          userCred.user.uid,
          cleanEmail,
          values.fullName.trim(),
          '',
          values.businessName?.trim() || '',
          cleanPhone,
          refCheck.referral,
          userCred.user,
          'manual_email'
        );
        setIsGuestMode(false);
        toast({
          title: 'Account Created ✓',
          description: 'Welcome to Digital My Business! A verification link has been sent to your email.',
        });
        router.replace('/');
      }
    } catch (error: any) {
      handleAuthError(error, values.email.trim());
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPassword = async () => {
    if (!auth) return;
    const raw = (resetEmail || loginForm.getValues('identifier')).trim();
    if (!raw || !raw.includes('@')) {
      toast({
        variant: 'destructive',
        title: 'Valid Email Required',
        description: 'Enter your registered Gmail / Email address to receive a password reset link.',
      });
      return;
    }
    setIsSubmitting(true);
    try {
      await sendPasswordResetEmail(auth, raw);
      toast({
        title: 'Reset Link Sent ✓',
        description: 'Check your Gmail inbox (and spam folder) for the password reset link.',
      });
      setAuthMode('login');
    } catch (e) {
      handleAuthError(e);
    } finally {
      setIsSubmitting(false);
    }
  };

  // =========================================================================
  // 7. GUEST SIGN UP / INSTANT DEMO ACCESS (ALL FEATURES UNLOCKED)
  // =========================================================================
  const handleGuestLogin = (customName?: string, customBusiness?: string, customPhone?: string) => {
    setDomainError(null);
    const resolvedName = (customName ?? guestName).trim() || 'Guest Explorer';
    const resolvedBusiness = (customBusiness ?? guestBusinessName).trim() || 'Demo Business Hub';
    const resolvedPhone = (customPhone ?? guestPhone).trim();

    setGuestProfile({
      name: resolvedName,
      businessName: resolvedBusiness,
      phone: resolvedPhone,
    });
    setIsGuestMode(true);
    toast({
      title: 'Guest Sign Up Complete ✓',
      description: `Welcome ${resolvedName}! All features of Digital My Business are unlocked for preview.`,
    });
    router.replace('/');
  };

  const handleGuestFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleGuestLogin(guestName, guestBusinessName, guestPhone);
  };

  if (!isMounted) return null;

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#070b14] relative overflow-hidden font-sans p-4 sm:p-6 text-white text-left">
      <div id="recaptcha-container"></div>

      <div className="absolute inset-0 z-0 pointer-events-none">
        <div className="absolute top-[-20%] left-1/4 w-[80%] h-[80%] bg-blue-600/15 blur-[180px] rounded-full opacity-60"></div>
        <div className="absolute bottom-[-20%] right-1/4 w-[80%] h-[80%] bg-orange-500/15 blur-[180px] rounded-full opacity-50"></div>
      </div>

      <div className="w-full max-w-[560px] relative z-10 animate-in fade-in duration-700">
        {/* DOMAIN AUTHORIZATION HELPER */}
        {domainError && (
          <Card className="mb-6 bg-red-600/10 border-4 border-red-600 rounded-3xl p-6 flex flex-col items-center gap-4">
            <div className="flex items-center gap-3 text-red-400">
              <AlertCircle className="w-6 h-6" />
              <h4 className="font-black uppercase tracking-wider text-sm">Authorize Domain for Google / SMS OTP</h4>
            </div>
            <p className="text-[11px] font-semibold text-gray-300 text-center leading-relaxed">
              Add this domain in Firebase Console (Project: <span className="font-mono text-white">studio-6818823599-7cbda</span>) → Authentication → Settings → Authorized domains:
            </p>
            <div className="w-full bg-black/60 border border-red-500/40 rounded-xl px-4 py-2.5 text-center font-mono text-xs text-red-300 break-all select-all">
              {domainError}
            </div>
            <p className="text-[11px] font-bold text-emerald-400 text-center">
              Mobile + PIN &amp; Manual Email Sign Up / Login work immediately without waiting!
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button
                type="button"
                onClick={() => handleGuestLogin()}
                className="bg-emerald-500 hover:bg-emerald-600 text-black font-black uppercase text-[10px] rounded-xl h-10 px-5 flex items-center gap-2"
              >
                <Zap className="w-4 h-4" /> Continue as Guest
              </Button>
              <Button
                type="button"
                onClick={copyDomainToClipboard}
                className="bg-red-600 hover:bg-red-700 text-white font-black uppercase text-[10px] rounded-xl h-10 px-5 flex items-center gap-2"
              >
                <Copy className="w-4 h-4" /> Copy Domain
              </Button>
              <a
                href="https://console.firebase.google.com/project/studio-6818823599-7cbda/authentication/settings"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-white text-black hover:bg-gray-100 font-black uppercase text-[10px] rounded-xl h-10 px-5"
              >
                Open Firebase Settings <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </Card>
        )}

        {/* OFFICIAL DIGITAL MY BUSINESS LOGO HEADER */}
        <div className="text-center space-y-3 mb-7">
          <div className="w-full max-w-[360px] h-40 sm:h-48 relative bg-white rounded-3xl mx-auto p-3 shadow-[0_20px_60px_rgba(0,0,0,0.65)] border-[5px] border-black/80 overflow-hidden">
            <Image
              src={OFFICIAL_BRAND_LOGO}
              alt={`${BRAND_NAME} — ${BRAND_TAGLINE}`}
              fill
              className="object-contain p-2"
              priority
              unoptimized
            />
          </div>
          <p className="text-[11px] font-black text-sky-400 uppercase tracking-[0.35em]">
            {BRAND_NAME} • {BRAND_TAGLINE}
          </p>
        </div>

        <Card className="bg-[#121826] border-[6px] border-black rounded-[3rem] overflow-hidden relative border-b-[18px] shadow-[0_40px_90px_-20px_rgba(0,0,0,0.95)]">
          <div className="h-2 w-full bg-gradient-to-r from-blue-600 via-orange-500 to-emerald-500"></div>

          <CardContent className="p-6 sm:p-10">
            {verifiedAgent?.valid && (
              <div className="mb-5 p-4 rounded-2xl bg-emerald-500/10 border-2 border-emerald-500/40 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[9px] font-black uppercase tracking-widest text-emerald-400">
                      Agent Referral Active
                    </p>
                    <p className="text-xs font-black text-white truncate">
                      {verifiedAgent.agentName}{' '}
                      <span className="text-emerald-300 font-mono">({verifiedAgent.referralId})</span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setReferralIdInput('');
                    setVerifiedAgent(null);
                    setReferralError(null);
                    clearStoredReferralCode();
                  }}
                  className="text-[10px] font-black uppercase text-gray-400 hover:text-white shrink-0"
                >
                  Clear
                </button>
              </div>
            )}

            <Tabs
              value={authMode}
              onValueChange={(v) => {
                setAuthMode(v as any);
                setShowOtpScreen(false);
              }}
              className="w-full"
            >
              <TabsList className="grid grid-cols-4 bg-black/50 border-2 border-white/10 h-14 p-1.5 rounded-2xl mb-7 shadow-inner gap-1">
                <TabsTrigger
                  value="login"
                  className="data-[state=active]:bg-blue-600 data-[state=active]:text-white font-black uppercase text-[10px] rounded-xl tracking-wider transition-all"
                >
                  Sign In
                </TabsTrigger>
                <TabsTrigger
                  value="register"
                  className="data-[state=active]:bg-emerald-600 data-[state=active]:text-white font-black uppercase text-[10px] rounded-xl tracking-wider transition-all"
                >
                  Sign Up
                </TabsTrigger>
                <TabsTrigger
                  value="phone"
                  className="data-[state=active]:bg-orange-600 data-[state=active]:text-white font-black uppercase text-[10px] rounded-xl tracking-wider transition-all"
                >
                  Mobile
                </TabsTrigger>
                <TabsTrigger
                  value="guest"
                  className="data-[state=active]:bg-teal-500 data-[state=active]:text-slate-950 text-emerald-300 font-black uppercase text-[10px] rounded-xl tracking-wider transition-all"
                >
                  Guest
                </TabsTrigger>
              </TabsList>

              {/* TAB 1: SIGN IN (GMAIL + EMAIL OR MOBILE) */}
              <TabsContent value="login" className="space-y-6 animate-in fade-in duration-300">
                <GoogleAuthButton
                  onClick={handleGoogleLogin}
                  label="Continue with Gmail (Google)"
                  disabled={isSubmitting}
                />

                <div className="relative py-1">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-white/10"></span>
                  </div>
                  <div className="relative flex justify-center text-[10px] font-black uppercase">
                    <span className="bg-[#121826] px-4 text-gray-400 tracking-widest">
                      OR EMAIL / MOBILE LOGIN
                    </span>
                  </div>
                </div>

                <Form {...loginForm}>
                  <form onSubmit={loginForm.handleSubmit(onLogin)} className="space-y-4">
                    <FormField
                      control={loginForm.control}
                      name="identifier"
                      render={({ field }) => (
                        <FormItem className="text-left">
                          <Label className="text-[10px] font-black uppercase text-gray-400 tracking-widest ml-1">
                            Gmail / Email or 10-Digit Mobile
                          </Label>
                          <FormControl>
                            <div className="relative group/field">
                              <Mail className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within/field:text-blue-400 transition-colors" />
                              <Input
                                type="text"
                                autoComplete="username"
                                placeholder="you@gmail.com or 9876543210"
                                {...field}
                                className="h-14 bg-black/50 border-2 border-white/10 rounded-xl pl-12 font-semibold text-sm text-white focus:border-blue-500 transition-all"
                              />
                            </div>
                          </FormControl>
                          <FormMessage className="text-[11px] font-bold text-red-400 ml-1" />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={loginForm.control}
                      name="password"
                      render={({ field }) => (
                        <FormItem className="text-left">
                          <Label className="text-[10px] font-black uppercase text-gray-400 tracking-widest ml-1">
                            Password / PIN
                          </Label>
                          <FormControl>
                            <div className="relative group/field">
                              <Lock className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within/field:text-blue-400 transition-colors" />
                              <Input
                                type={showPassword ? 'text' : 'password'}
                                autoComplete="current-password"
                                placeholder="Enter Password / PIN"
                                {...field}
                                className="h-14 bg-black/50 border-2 border-white/10 rounded-xl pl-12 pr-12 font-semibold text-sm text-white focus:border-blue-500 transition-all"
                              />
                              <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition-colors"
                              >
                                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                              </button>
                            </div>
                          </FormControl>
                          <FormMessage className="text-[11px] font-bold text-red-400 ml-1" />
                        </FormItem>
                      )}
                    />
                    <div className="flex justify-between items-center px-1 pt-1">
                      <button
                        type="button"
                        onClick={() => setAuthMode('register')}
                        className="text-[11px] font-bold text-emerald-400 hover:underline"
                      >
                        New User? Create Account
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setResetEmail(loginForm.getValues('identifier'));
                          setAuthMode('forgot');
                        }}
                        className="text-[11px] font-bold text-sky-400 hover:underline"
                      >
                        Forgot Password?
                      </button>
                    </div>
                    <Button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full h-14 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase tracking-wider text-base rounded-2xl shadow-xl border-b-4 border-blue-900 active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-3"
                    >
                      {isSubmitting ? <Loader2 className="animate-spin w-5 h-5" /> : <Zap className="w-5 h-5" />}
                      Sign In
                    </Button>
                  </form>
                </Form>
              </TabsContent>

              {/* TAB 2: MANUAL & GMAIL SIGN UP */}
              <TabsContent value="register" className="space-y-5 animate-in fade-in duration-300">
                <GoogleAuthButton
                  onClick={handleGoogleLogin}
                  label="Quick Sign Up with Gmail (Google)"
                  disabled={isSubmitting}
                />

                <div className="relative py-1">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-white/10"></span>
                  </div>
                  <div className="relative flex justify-center text-[10px] font-black uppercase">
                    <span className="bg-[#121826] px-4 text-gray-400 tracking-widest">
                      OR MANUAL SIGN UP
                    </span>
                  </div>
                </div>

                <Form {...registerForm}>
                  <form onSubmit={registerForm.handleSubmit(onRegister)} className="space-y-3.5">
                    <FormField
                      control={registerForm.control}
                      name="fullName"
                      render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <Input
                              placeholder="Full Name *"
                              {...field}
                              className="h-12 bg-black/50 border-2 border-white/10 rounded-xl px-4 font-semibold text-sm text-white"
                            />
                          </FormControl>
                          <FormMessage className="text-[11px] font-bold text-red-400 ml-1" />
                        </FormItem>
                      )}
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <FormField
                        control={registerForm.control}
                        name="businessName"
                        render={({ field }) => (
                          <FormItem>
                            <FormControl>
                              <Input
                                placeholder="Shop / Business Name"
                                {...field}
                                className="h-12 bg-black/50 border-2 border-white/10 rounded-xl px-4 font-semibold text-sm text-white"
                              />
                            </FormControl>
                            <FormMessage className="text-[11px] font-bold text-red-400 ml-1" />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={registerForm.control}
                        name="phone"
                        render={({ field }) => (
                          <FormItem>
                            <FormControl>
                              <Input
                                type="tel"
                                placeholder="Mobile Number (10 digits)"
                                {...field}
                                className="h-12 bg-black/50 border-2 border-white/10 rounded-xl px-4 font-semibold text-sm text-white"
                              />
                            </FormControl>
                            <FormMessage className="text-[11px] font-bold text-red-400 ml-1" />
                          </FormItem>
                        )}
                      />
                    </div>
                    <FormField
                      control={registerForm.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <Input
                              type="email"
                              autoComplete="email"
                              placeholder="Gmail / Email Address *"
                              {...field}
                              className="h-12 bg-black/50 border-2 border-white/10 rounded-xl px-4 font-semibold text-sm text-white"
                            />
                          </FormControl>
                          <FormMessage className="text-[11px] font-bold text-red-400 ml-1" />
                        </FormItem>
                      )}
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <FormField
                        control={registerForm.control}
                        name="password"
                        render={({ field }) => (
                          <FormItem>
                            <FormControl>
                              <div className="relative">
                                <Input
                                  type={showRegisterPassword ? 'text' : 'password'}
                                  autoComplete="new-password"
                                  placeholder="Create Password *"
                                  {...field}
                                  className="h-12 bg-black/50 border-2 border-white/10 rounded-xl px-4 pr-10 font-semibold text-sm text-white"
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowRegisterPassword(!showRegisterPassword)}
                                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                                >
                                  {showRegisterPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                              </div>
                            </FormControl>
                            <FormMessage className="text-[11px] font-bold text-red-400 ml-1" />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={registerForm.control}
                        name="confirmPassword"
                        render={({ field }) => (
                          <FormItem>
                            <FormControl>
                              <Input
                                type={showRegisterPassword ? 'text' : 'password'}
                                autoComplete="new-password"
                                placeholder="Confirm Password *"
                                {...field}
                                className="h-12 bg-black/50 border-2 border-white/10 rounded-xl px-4 font-semibold text-sm text-white"
                              />
                            </FormControl>
                            <FormMessage className="text-[11px] font-bold text-red-400 ml-1" />
                          </FormItem>
                        )}
                      />
                    </div>

                    {/* AGENT REFERRAL ID VERIFICATION FIELD */}
                    <AgentReferralField
                      referralIdInput={referralIdInput}
                      verifiedAgent={verifiedAgent}
                      referralError={referralError}
                      isVerifyingReferral={isVerifyingReferral}
                      onChange={(nextVal) => {
                        setReferralIdInput(nextVal);
                        setReferralError(null);
                        if (
                          verifiedAgent &&
                          sanitizeClientReferralCode(nextVal) !== sanitizeClientReferralCode(verifiedAgent.referralId)
                        ) {
                          setVerifiedAgent(null);
                        }
                      }}
                      onVerify={() => verifyAgentReferral(referralIdInput, false)}
                    />

                    <div className="p-3 bg-black/30 rounded-xl border border-white/5 flex items-start gap-3">
                      <Checkbox id="terms" defaultChecked className="mt-0.5" />
                      <Label htmlFor="terms" className="text-[10px] font-semibold text-gray-400 leading-relaxed cursor-pointer">
                        I agree to the {BRAND_NAME} Terms of Service and Privacy Policy.
                      </Label>
                    </div>
                    <Button
                      type="submit"
                      disabled={isSubmitting || isVerifyingReferral}
                      className="w-full h-14 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase tracking-wider text-base rounded-2xl shadow-xl border-b-4 border-emerald-900 active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-2"
                    >
                      {isSubmitting ? <Loader2 className="animate-spin w-5 h-5" /> : <UserPlus className="w-5 h-5" />}
                      Create Account
                    </Button>
                  </form>
                </Form>
              </TabsContent>

              {/* TAB 3: MOBILE NUMBER LOGIN & SIGN UP (INSTANT PIN + SMS OTP) */}
              <TabsContent value="phone" className="space-y-5 animate-in fade-in duration-300">
                {/* Method Switcher: Instant Mobile + PIN vs SMS OTP */}
                <div className="grid grid-cols-2 gap-2 p-1 bg-black/50 rounded-xl border border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMethod('pin');
                      setShowOtpScreen(false);
                    }}
                    className={cn(
                      'py-2.5 px-3 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5',
                      mobileMethod === 'pin'
                        ? 'bg-orange-600 text-white shadow'
                        : 'text-gray-400 hover:text-white'
                    )}
                  >
                    <Smartphone className="w-3.5 h-3.5" /> Mobile + PIN (Fast)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMethod('otp');
                      setShowOtpScreen(false);
                    }}
                    className={cn(
                      'py-2.5 px-3 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5',
                      mobileMethod === 'otp'
                        ? 'bg-orange-600 text-white shadow'
                        : 'text-gray-400 hover:text-white'
                    )}
                  >
                    <MessageSquare className="w-3.5 h-3.5" /> SMS OTP
                  </button>
                </div>

                {mobileMethod === 'pin' ? (
                  <form onSubmit={handleMobilePinSubmit} className="space-y-4">
                    <div className="flex items-center justify-between gap-2 bg-white/5 p-1.5 rounded-xl">
                      <button
                        type="button"
                        onClick={() => setMobilePinIntent('login')}
                        className={cn(
                          'flex-1 py-2 rounded-lg text-xs font-bold transition-all',
                          mobilePinIntent === 'login' ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white'
                        )}
                      >
                        Existing Mobile Login
                      </button>
                      <button
                        type="button"
                        onClick={() => setMobilePinIntent('signup')}
                        className={cn(
                          'flex-1 py-2 rounded-lg text-xs font-bold transition-all',
                          mobilePinIntent === 'signup' ? 'bg-emerald-600 text-white' : 'text-gray-400 hover:text-white'
                        )}
                      >
                        New Mobile Sign Up
                      </button>
                    </div>

                    {mobilePinIntent === 'signup' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <Label className="text-[10px] font-black uppercase text-gray-400 ml-1">Full Name *</Label>
                          <Input
                            value={phoneName}
                            onChange={(e) => setPhoneName(e.target.value)}
                            placeholder="Your Full Name"
                            className="h-12 mt-1 bg-black/50 border-2 border-white/10 rounded-xl px-4 font-semibold text-sm text-white"
                          />
                        </div>
                        <div>
                          <Label className="text-[10px] font-black uppercase text-gray-400 ml-1">Shop / Business Name</Label>
                          <Input
                            value={phoneBusinessName}
                            onChange={(e) => setPhoneBusinessName(e.target.value)}
                            placeholder="Optional"
                            className="h-12 mt-1 bg-black/50 border-2 border-white/10 rounded-xl px-4 font-semibold text-sm text-white"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <Label className="text-[10px] font-black uppercase text-gray-400 ml-1">Mobile Number (+91) *</Label>
                      <div className="relative mt-1">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-orange-400 text-base">
                          +91
                        </span>
                        <Input
                          type="tel"
                          inputMode="tel"
                          value={phoneNumber}
                          onChange={(e) => setPhoneNumber(e.target.value)}
                          placeholder="9876543210"
                          className="h-14 bg-black/50 border-2 border-white/10 rounded-xl pl-14 font-bold text-lg tracking-wider text-white focus:border-orange-500"
                        />
                      </div>
                    </div>

                    <div className={cn('grid gap-3', mobilePinIntent === 'signup' ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1')}>
                      <div>
                        <Label className="text-[10px] font-black uppercase text-gray-400 ml-1">
                          {mobilePinIntent === 'signup' ? 'Create 6+ Digit PIN / Password *' : 'Enter PIN / Password *'}
                        </Label>
                        <div className="relative mt-1">
                          <Input
                            type={showMobilePin ? 'text' : 'password'}
                            value={mobilePin}
                            onChange={(e) => setMobilePin(e.target.value)}
                            placeholder="Min 6 characters"
                            className="h-12 bg-black/50 border-2 border-white/10 rounded-xl px-4 pr-10 font-semibold text-sm text-white"
                          />
                          <button
                            type="button"
                            onClick={() => setShowMobilePin(!showMobilePin)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                          >
                            {showMobilePin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      {mobilePinIntent === 'signup' && (
                        <div>
                          <Label className="text-[10px] font-black uppercase text-gray-400 ml-1">Confirm PIN *</Label>
                          <Input
                            type={showMobilePin ? 'text' : 'password'}
                            value={mobileConfirmPin}
                            onChange={(e) => setMobileConfirmPin(e.target.value)}
                            placeholder="Re-enter PIN"
                            className="h-12 mt-1 bg-black/50 border-2 border-white/10 rounded-xl px-4 font-semibold text-sm text-white"
                          />
                        </div>
                      )}
                    </div>

                    {mobilePinIntent === 'signup' && (
                      <AgentReferralField
                        referralIdInput={referralIdInput}
                        verifiedAgent={verifiedAgent}
                        referralError={referralError}
                        isVerifyingReferral={isVerifyingReferral}
                        onChange={(nextVal) => {
                          setReferralIdInput(nextVal);
                          setReferralError(null);
                          if (
                            verifiedAgent &&
                            sanitizeClientReferralCode(nextVal) !== sanitizeClientReferralCode(verifiedAgent.referralId)
                          ) {
                            setVerifiedAgent(null);
                          }
                        }}
                        onVerify={() => verifyAgentReferral(referralIdInput, false)}
                      />
                    )}

                    <Button
                      type="submit"
                      disabled={isSubmitting || isVerifyingReferral}
                      className={cn(
                        'w-full h-14 text-white font-black uppercase tracking-wider text-base rounded-2xl shadow-xl border-b-4 active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-2',
                        mobilePinIntent === 'signup'
                          ? 'bg-emerald-600 hover:bg-emerald-700 border-emerald-900'
                          : 'bg-orange-600 hover:bg-orange-700 border-orange-900'
                      )}
                    >
                      {isSubmitting ? (
                        <Loader2 className="animate-spin w-5 h-5" />
                      ) : mobilePinIntent === 'signup' ? (
                        <UserPlus className="w-5 h-5" />
                      ) : (
                        <Zap className="w-5 h-5" />
                      )}
                      {mobilePinIntent === 'signup' ? 'Create Mobile Account' : 'Login with Mobile'}
                    </Button>
                  </form>
                ) : !showOtpScreen ? (
                  <div className="space-y-4">
                    <div className="space-y-3 text-left">
                      <div>
                        <Label className="text-[10px] font-black uppercase text-gray-400 ml-1">
                          Your Name (Optional for New Account)
                        </Label>
                        <Input
                          value={phoneName}
                          onChange={(e) => setPhoneName(e.target.value)}
                          placeholder="Enter your name"
                          className="h-12 mt-1 bg-black/50 border-2 border-white/10 rounded-xl px-4 font-semibold text-sm text-white"
                        />
                      </div>
                      <div>
                        <Label className="text-[10px] font-black uppercase text-gray-400 ml-1">Mobile Number (+91)</Label>
                        <div className="relative mt-1">
                          <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-orange-400 text-base">
                            +91
                          </span>
                          <Input
                            type="tel"
                            inputMode="tel"
                            value={phoneNumber}
                            onChange={(e) => setPhoneNumber(e.target.value)}
                            placeholder="9876543210"
                            className="h-14 bg-black/50 border-2 border-white/10 rounded-xl pl-14 font-bold text-lg tracking-wider text-white focus:border-orange-500"
                          />
                        </div>
                      </div>
                    </div>
                    <Button
                      type="button"
                      onClick={handleSendOtp}
                      disabled={isSubmitting}
                      className="w-full h-14 bg-orange-600 hover:bg-orange-700 text-white font-black uppercase text-base rounded-2xl shadow-xl border-b-4 border-orange-900 active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-2"
                    >
                      {isSubmitting ? <Loader2 className="animate-spin w-5 h-5" /> : <Zap className="w-5 h-5" />}
                      Send SMS OTP
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-6 text-center">
                    <div className="space-y-1">
                      <h3 className="text-xl font-black uppercase text-orange-400">Verify 6-Digit OTP</h3>
                      <p className="text-xs font-semibold text-gray-400">
                        Code sent to {formattedPhone || `+91 ${phoneNumber}`}
                      </p>
                    </div>
                    <Input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="000000"
                      maxLength={6}
                      className="h-16 bg-black/50 border-2 border-white/15 rounded-2xl font-black text-3xl tracking-[0.5em] text-center text-sky-400"
                    />
                    <div className="flex flex-col gap-3">
                      <Button
                        type="button"
                        onClick={handleVerifyOtp}
                        disabled={isSubmitting}
                        className="w-full h-14 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase text-base rounded-2xl shadow-xl border-b-4 border-emerald-900"
                      >
                        {isSubmitting ? <Loader2 className="animate-spin w-5 h-5" /> : 'Verify & Login'}
                      </Button>
                      <div className="flex justify-between items-center px-1">
                        <button
                          type="button"
                          onClick={() => {
                            setShowOtpScreen(false);
                            setOtp('');
                          }}
                          className="text-xs font-bold text-gray-400 hover:text-white"
                        >
                          Change Number
                        </button>
                        <button
                          type="button"
                          disabled={resendTimer > 0 || isSubmitting}
                          onClick={handleSendOtp}
                          className={cn(
                            'text-xs font-bold',
                            resendTimer > 0 ? 'text-gray-600' : 'text-sky-400 underline'
                          )}
                        >
                          {resendTimer > 0 ? `Resend in ${resendTimer}s` : 'Resend OTP'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </TabsContent>

              {/* TAB 4: GUEST SIGN UP — CHECK ALL FEATURES FREE */}
              <TabsContent value="guest" className="space-y-5 animate-in fade-in duration-300">
                <div className="p-4 rounded-2xl bg-emerald-500/10 border-2 border-emerald-500/30 space-y-2 text-left">
                  <div className="flex items-center gap-2 text-emerald-400">
                    <Zap className="w-5 h-5 shrink-0" />
                    <h3 className="text-sm font-black uppercase tracking-wider">
                      Guest Sign Up — Explore All Features
                    </h3>
                  </div>
                  <p className="text-xs font-semibold text-gray-300 leading-relaxed">
                    Bina Gmail, OTP ya password ke turant Guest Sign Up karein aur poora app aur saare features check karein.
                  </p>
                </div>

                <form onSubmit={handleGuestFormSubmit} className="space-y-4 text-left">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <Label className="text-[10px] font-black uppercase text-gray-400 ml-1">
                        Your Name (Optional)
                      </Label>
                      <Input
                        type="text"
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                        placeholder="e.g. Guest Explorer"
                        className="h-12 mt-1 bg-black/50 border-2 border-white/10 rounded-xl px-4 font-semibold text-sm text-white focus:border-teal-400"
                      />
                    </div>
                    <div>
                      <Label className="text-[10px] font-black uppercase text-gray-400 ml-1">
                        Shop / Business Name (Optional)
                      </Label>
                      <Input
                        type="text"
                        value={guestBusinessName}
                        onChange={(e) => setGuestBusinessName(e.target.value)}
                        placeholder="e.g. Demo Business Hub"
                        className="h-12 mt-1 bg-black/50 border-2 border-white/10 rounded-xl px-4 font-semibold text-sm text-white focus:border-teal-400"
                      />
                    </div>
                  </div>

                  <div>
                    <Label className="text-[10px] font-black uppercase text-gray-400 ml-1">
                      Mobile Number (Optional)
                    </Label>
                    <Input
                      type="tel"
                      value={guestPhone}
                      onChange={(e) => setGuestPhone(e.target.value)}
                      placeholder="Optional — 10-digit mobile"
                      className="h-12 mt-1 bg-black/50 border-2 border-white/10 rounded-xl px-4 font-semibold text-sm text-white focus:border-teal-400"
                    />
                  </div>

                  <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-widest text-teal-400">
                      Unlocked in Guest Mode:
                    </p>
                    <div className="grid grid-cols-2 gap-2 text-[11px] font-semibold text-gray-300">
                      <span className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> Bill Book &amp; Invoices
                      </span>
                      <span className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> Website &amp; Catalog
                      </span>
                      <span className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> Client &amp; Staff Hub
                      </span>
                      <span className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> Business Dashboard
                      </span>
                      <span className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> Stock &amp; Reports
                      </span>
                      <span className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> All Pro Tools Preview
                      </span>
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full h-14 bg-gradient-to-r from-emerald-500 via-teal-400 to-sky-500 hover:from-emerald-400 hover:to-sky-400 text-slate-950 font-black uppercase tracking-wider text-sm sm:text-base rounded-2xl shadow-xl border-b-4 border-emerald-800 active:border-b-0 active:translate-y-0.5 transition-all flex items-center justify-center gap-2.5"
                  >
                    <Zap className="w-5 h-5" />
                    Guest Sign Up — Open All Features
                  </Button>
                </form>
              </TabsContent>

              {/* FORGOT PASSWORD VIEW */}
              {authMode === 'forgot' && (
                <div className="space-y-6 animate-in slide-in-from-bottom-4 duration-300 text-left">
                  <button
                    type="button"
                    onClick={() => setAuthMode('login')}
                    className="flex items-center gap-2 text-xs font-black uppercase text-sky-400 hover:text-white transition-colors"
                  >
                    <ArrowLeft className="w-4 h-4" /> Back to Sign In
                  </button>
                  <div className="space-y-1">
                    <h3 className="text-2xl font-black uppercase text-white">Password Recovery</h3>
                    <p className="text-xs text-gray-400">
                      Enter your Gmail / Email address to receive a password reset link.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-[10px] font-black uppercase text-gray-400 ml-1">Email Address</Label>
                    <Input
                      type="email"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      className="h-14 bg-black/50 border-2 border-white/10 rounded-xl font-semibold px-4 text-white"
                      placeholder="you@gmail.com"
                    />
                  </div>
                  <Button
                    type="button"
                    onClick={handleResetPassword}
                    disabled={isSubmitting}
                    className="w-full h-14 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase rounded-2xl shadow-xl border-b-4 border-blue-900 flex items-center justify-center gap-2"
                  >
                    {isSubmitting ? <Loader2 className="animate-spin w-5 h-5" /> : <Key className="w-5 h-5" />}
                    Send Reset Link
                  </Button>
                </div>
              )}
            </Tabs>

            {/* ONE-CLICK GUEST SIGN UP BAR (VISIBLE ON ALL OTHER TABS) */}
            {authMode !== 'guest' && (
              <div className="mt-6 pt-5 border-t border-white/10 space-y-2.5">
                <div className="flex items-center justify-center gap-3">
                  <span className="h-px flex-1 bg-white/10" />
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-400">
                    Instant Guest Sign Up
                  </span>
                  <span className="h-px flex-1 bg-white/10" />
                </div>
                <Button
                  type="button"
                  onClick={() => handleGuestLogin()}
                  disabled={isSubmitting}
                  className="w-full h-14 bg-gradient-to-r from-emerald-500 via-teal-500 to-sky-500 hover:from-emerald-400 hover:to-sky-400 text-slate-950 font-black uppercase text-xs sm:text-sm tracking-wider rounded-2xl shadow-xl border-b-4 border-emerald-800 active:border-b-0 active:translate-y-0.5 transition-all flex items-center justify-center gap-2.5"
                >
                  <Zap className="w-5 h-5" />
                  Guest Sign Up — Check All Features Free
                </Button>
                <p className="text-[11px] font-semibold text-gray-400 text-center">
                  Bina Gmail ya Mobile ke 1 click mein Guest Sign Up karein (Saare features unlocked).
                </p>
              </div>
            )}
          </CardContent>

          <div className="bg-black/60 py-4 text-center flex items-center justify-center gap-3">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">
              Secure Gmail • Mobile • Manual • Guest Access
            </p>
          </div>
        </Card>

        <div className="mt-6 text-center opacity-50">
          <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.4em]">
            {BRAND_NAME} • {BRAND_TAGLINE}
          </p>
        </div>
      </div>
    </div>
  );
}

function GoogleAuthButton({
  label,
  onClick,
  disabled,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <Button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="w-full h-14 rounded-2xl bg-white hover:bg-gray-100 text-slate-900 font-black text-xs sm:text-sm tracking-wide flex items-center justify-center gap-3 shadow-xl border-b-4 border-gray-300 active:border-b-0 active:translate-y-0.5 transition-all"
    >
      <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.3v3.09A12 12 0 0 0 12 24z"
        />
        <path
          fill="#FBBC05"
          d="M5.29 14.29A7.18 7.18 0 0 1 4.91 12c0-.79.14-1.56.38-2.29V6.62H1.3A12 12 0 0 0 0 12c0 1.94.46 3.77 1.3 5.38l3.99-3.09z"
        />
        <path
          fill="#EA4335"
          d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.3 6.62l3.99 3.09C6.23 6.87 8.88 4.76 12 4.76z"
        />
      </svg>
      <span>{label}</span>
    </Button>
  );
}

function AgentReferralField({
  referralIdInput,
  verifiedAgent,
  referralError,
  isVerifyingReferral,
  onChange,
  onVerify,
}: {
  referralIdInput: string;
  verifiedAgent: ReferralVerifyResponse | null;
  referralError: string | null;
  isVerifyingReferral: boolean;
  onChange: (nextVal: string) => void;
  onVerify: () => void;
}) {
  return (
    <div className="space-y-2 p-3.5 bg-black/40 rounded-2xl border border-white/10">
      <Label
        htmlFor="agent-referral-id"
        className="text-[10px] font-black uppercase tracking-widest text-sky-400 flex items-center gap-1.5"
      >
        <UserCheck className="w-3.5 h-3.5" /> Agent Referral ID (Optional)
      </Label>
      <div className="flex gap-2">
        <Input
          id="agent-referral-id"
          type="text"
          value={referralIdInput}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          placeholder="e.g. REF-SUP884 or JRS8218"
          className="h-11 bg-black/50 border border-white/15 rounded-xl px-3.5 font-mono font-bold text-xs uppercase text-white"
        />
        <Button
          type="button"
          disabled={isVerifyingReferral || !referralIdInput.trim()}
          onClick={onVerify}
          className="h-11 px-4 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-[10px] rounded-xl shrink-0"
        >
          {isVerifyingReferral ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Verify'}
        </Button>
      </div>
      {verifiedAgent?.valid && (
        <p className="text-[11px] font-bold text-emerald-400 flex items-center gap-1.5 pt-0.5">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          Verified Agent: {verifiedAgent.agentName} ({verifiedAgent.referralId})
        </p>
      )}
      {referralError && (
        <p className="text-[11px] font-bold text-red-400 flex items-center gap-1.5 pt-0.5">
          <XCircle className="w-4 h-4 shrink-0" />
          {referralError}
        </p>
      )}
    </div>
  );
}
