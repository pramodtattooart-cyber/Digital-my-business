'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  linkWithCredential,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendPasswordResetEmail,
  signOut,
  updatePassword,
} from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Phone,
  RefreshCw,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useAuth, useFirebase, useUser } from '@/firebase';
import { useAppState } from '@/context/app-state-provider';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { OFFICIAL_BRAND_LOGO } from '@/lib/brand-logo';
import { VendorLoginCredentialsCard } from '@/components/app/vendor-login-credentials-card';
import {
  extractDisplayUserId,
  isSyntheticMobileEmail,
  mapVendorAuthError,
  resolveVendorLoginIdentifier,
} from '@/lib/vendor-auth-helpers';

type SecurityTab = 'change' | 'reset';

function getPasswordStrength(pwd: string): { score: number; label: string; color: string } {
  if (!pwd) return { score: 0, label: '', color: 'bg-slate-200' };
  let score = 0;
  if (pwd.length >= 6) score++;
  if (pwd.length >= 10) score++;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score++;
  if (/\d/.test(pwd) || /[^A-Za-z0-9]/.test(pwd)) score++;
  if (score <= 1) return { score: 1, label: 'Weak', color: 'bg-rose-500' };
  if (score === 2) return { score: 2, label: 'Fair', color: 'bg-amber-500' };
  if (score === 3) return { score: 3, label: 'Good', color: 'bg-sky-500' };
  return { score: 4, label: 'Strong', color: 'bg-emerald-500' };
}

export default function ProfilePage() {
  const { user, isUserLoading } = useUser();
  const auth = useAuth();
  const { firestore } = useFirebase();
  const { businessDetails, setHomeScreen, setIsGuestMode } = useAppState();
  const { toast } = useToast();
  const router = useRouter();

  const [tab, setTab] = useState<SecurityTab>('change');
  const [idType, setIdType] = useState<'email' | 'mobile'>('email');
  const [loginIdInput, setLoginIdInput] = useState('');
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetEmailInput, setResetEmailInput] = useState('');

  const [showOldPass, setShowOldPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);

  const [isBusy, setIsBusy] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [requiresReauth, setRequiresReauth] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const providerIds = useMemo(
    () => (user?.providerData || []).map((p) => p.providerId),
    [user?.providerData]
  );
  const hasPasswordProvider = providerIds.includes('password');
  const hasGoogleProvider = providerIds.includes('google.com');

  const displayLoginId = useMemo(() => {
    if (!user) return '';
    return extractDisplayUserId(user.email, user.phoneNumber || businessDetails?.phone || '');
  }, [user, businessDetails?.phone]);

  const realEmail = useMemo(() => {
    if (user?.email && !isSyntheticMobileEmail(user.email)) return user.email;
    const bizEmail = String(businessDetails?.email || '').trim();
    if (bizEmail && !isSyntheticMobileEmail(bizEmail)) return bizEmail;
    return '';
  }, [user?.email, businessDetails?.email]);

  useEffect(() => {
    if (loginIdInput) return;
    if (realEmail) {
      setIdType('email');
      setLoginIdInput(realEmail);
      setResetEmailInput(realEmail);
      return;
    }
    const phone = user?.phoneNumber || String(businessDetails?.phone || '').trim();
    if (phone) {
      setIdType('mobile');
      setLoginIdInput(phone);
    }
  }, [realEmail, user?.phoneNumber, businessDetails?.phone, loginIdInput]);

  const strength = getPasswordStrength(newPassword);
  const passwordsMatch =
    confirmPassword.length > 0 && newPassword.length > 0 && newPassword === confirmPassword;

  const handleCopyId = async () => {
    if (!displayLoginId) return;
    try {
      await navigator.clipboard.writeText(displayLoginId);
      setCopiedId(true);
      toast({ title: 'Login ID Copied ✓', description: displayLoginId });
      setTimeout(() => setCopiedId(false), 2000);
    } catch {
      toast({ title: 'Copy Failed', variant: 'destructive' });
    }
  };

  const handleLogout = async () => {
    if (!auth) return;
    setIsBusy(true);
    try {
      await signOut(auth);
      setIsGuestMode(false);
      toast({ title: 'Logged Out ✓', description: 'You have been signed out safely.' });
      router.push('/login');
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Logout Failed',
        description: mapVendorAuthError(error),
      });
    } finally {
      setIsBusy(false);
    }
  };

  // Create NEW password (for Google-only accounts) OR Change EXISTING password (reauth old -> set new)
  const handleCreateOrChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth || !user) return;
    setFeedback(null);
    setRequiresReauth(false);

    if (newPassword.length < 6) {
      setFeedback({ type: 'error', text: 'Naya password kam se kam 6 characters ka hona chahiye.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setFeedback({ type: 'error', text: 'New Password aur Confirm Password match nahi kar rahe.' });
      return;
    }

    setIsBusy(true);
    try {
      if (hasPasswordProvider) {
        // If user entered old password, verify it first to replace cleanly
        if (oldPassword.trim()) {
          const authEmail = user.email;
          if (!authEmail) {
            setFeedback({
              type: 'error',
              text: 'Is account ka login email/ID verify nahi ho paya. Kripya dubara login karein.',
            });
            return;
          }
          const oldCred = EmailAuthProvider.credential(authEmail, oldPassword);
          await reauthenticateWithCredential(user, oldCred);
        }

        await updatePassword(user, newPassword);

        setOldPassword('');
        setNewPassword('');
        setConfirmPassword('');
        const msg =
          'Purana password hatakar naya password successfully set ho gaya! Ab aap naye password se login kar sakte hain.';
        setFeedback({ type: 'success', text: msg });
        toast({ title: 'Password Changed ✓', description: msg });
        return;
      }

      // Google-only / no password yet -> Link new Email/Mobile Login ID + Password
      const resolved = resolveVendorLoginIdentifier(loginIdInput);
      if (!resolved.ok) {
        setFeedback({ type: 'error', text: resolved.error });
        return;
      }

      const credential = EmailAuthProvider.credential(resolved.authEmail, newPassword);
      await linkWithCredential(user, credential);

      if (firestore) {
        await setDoc(
          doc(firestore, 'users', user.uid),
          {
            authEmail: resolved.authEmail,
            ...(resolved.publicEmail ? { email: resolved.publicEmail } : {}),
            ...(resolved.phoneNumber ? { phoneNumber: resolved.phoneNumber } : {}),
            loginMethod: resolved.kind === 'mobile' ? 'mobile_password' : 'password',
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }

      setNewPassword('');
      setConfirmPassword('');
      const msg = `Naya Password create ho gaya! Ab aap "${resolved.displayId}" aur is password se anytime login kar sakte hain.`;
      setFeedback({ type: 'success', text: msg });
      toast({ title: 'Password Created ✓', description: resolved.displayId });
    } catch (err: any) {
      const code = String(err?.code || '');
      if (code === 'auth/requires-recent-login') {
        setRequiresReauth(true);
        const msg =
          'Security ke liye pehle apna Purana Password daalein (ya neeche "Verify with Google" click karein), phir naya password save karein.';
        setFeedback({ type: 'error', text: msg });
        toast({ variant: 'destructive', title: 'Verification Required', description: msg });
      } else if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        const msg = 'Purana password galat hai. Agar purana password yaad nahi hai to "Reset Old Password" tab use karein.';
        setFeedback({ type: 'error', text: msg });
        toast({ variant: 'destructive', title: 'Wrong Old Password', description: msg });
      } else {
        const msg = mapVendorAuthError(err);
        setFeedback({ type: 'error', text: msg });
        toast({ variant: 'destructive', title: 'Failed', description: msg });
      }
    } finally {
      setIsBusy(false);
    }
  };

  // Replace forgotten old password by verifying via Google popup
  const handleReauthWithGoogleAndSetNew = async () => {
    if (!auth || !user) return;
    setFeedback(null);

    if (newPassword.length < 6) {
      setFeedback({
        type: 'error',
        text: 'Pehle neeche New Password aur Confirm Password (6+ characters) bharein.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setFeedback({ type: 'error', text: 'New Password aur Confirm Password match nahi kar rahe.' });
      return;
    }

    setIsBusy(true);
    try {
      const provider = new GoogleAuthProvider();
      await reauthenticateWithPopup(user, provider);
      await updatePassword(user, newPassword);

      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setRequiresReauth(false);
      const msg =
        'Google verification complete! Purana password hatakar naya password set kar diya gaya hai.';
      setFeedback({ type: 'success', text: msg });
      toast({ title: 'Password Replaced ✓', description: msg });
    } catch (err: any) {
      const msg = mapVendorAuthError(err);
      setFeedback({ type: 'error', text: msg });
      toast({ variant: 'destructive', title: 'Verification Failed', description: msg });
    } finally {
      setIsBusy(false);
    }
  };

  // Send Firebase Password Reset Link to Email
  const handleSendResetEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth) return;
    setFeedback(null);

    const resolved = resolveVendorLoginIdentifier(resetEmailInput || realEmail);
    if (!resolved.ok || resolved.kind !== 'email') {
      setFeedback({
        type: 'error',
        text: 'Reset link ke liye valid Email ID daalein. Mobile login ke liye "Change Password" tab se ya Google verify karke naya password set karein.',
      });
      return;
    }

    setIsBusy(true);
    try {
      await sendPasswordResetEmail(auth, resolved.authEmail);
      const msg = `Password reset link "${resolved.displayId}" par bhej diya gaya hai. Inbox (ya Spam folder) kholkar purana password hata kar naya password bana lein.`;
      setFeedback({ type: 'success', text: msg });
      toast({ title: 'Reset Link Sent ✓', description: resolved.displayId });
    } catch (err: any) {
      const msg = mapVendorAuthError(err);
      setFeedback({ type: 'error', text: msg });
      toast({ variant: 'destructive', title: 'Reset Failed', description: msg });
    } finally {
      setIsBusy(false);
    }
  };

  if (isUserLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-slate-600 dark:text-slate-300">
          <Loader2 className="w-8 h-8 animate-spin text-sky-600" />
          <p className="text-xs font-black uppercase tracking-wider">Loading Account Security...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="theme-page-bg min-h-screen p-3 sm:p-6 font-sans text-foreground pb-20">
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Top Navigation Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setHomeScreen('Home')}
              className="h-10 w-10 rounded-xl border-2 border-black bg-white dark:bg-[#161b22] shadow-[0_3px_0_#000]"
            >
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <div className="text-left">
              <h1 className="text-lg sm:text-2xl font-black uppercase tracking-tight leading-none flex items-center gap-2">
                <KeyRound className="w-5 h-5 sm:w-6 sm:h-6 text-rose-500" />
                Password &amp; Security
              </h1>
              <p className="text-[11px] font-bold text-muted-foreground mt-1">
                Naya password banayein • Purana password badlein • Reset karein
              </p>
            </div>
          </div>

          {user && (
            <Button
              type="button"
              variant="destructive"
              onClick={handleLogout}
              disabled={isBusy}
              className="rounded-xl h-10 px-4 font-black uppercase text-xs border-2 border-black shadow-[0_3px_0_#000]"
            >
              <LogOut className="mr-1.5 h-4 w-4" />
              Logout
            </Button>
          )}
        </div>

        {/* If NOT signed in -> Full Create Account / Login / Forgot Password Card */}
        {!user ? (
          <VendorLoginCredentialsCard
            suggestedEmail={String(businessDetails?.email || '')}
            suggestedPhone={String(businessDetails?.phone || '')}
            suggestedBusinessName={String(businessDetails?.name || '')}
            businessDetailsSnapshot={businessDetails || undefined}
          />
        ) : (
          <>
            {/* Active User Account Strip */}
            <Card className="border-[3px] border-black rounded-3xl shadow-[0_6px_0_#000] bg-white dark:bg-[#161b22] overflow-hidden">
              <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-4">
                <img
                  src={user.photoURL || businessDetails?.logo || OFFICIAL_BRAND_LOGO}
                  alt={user.displayName || 'User'}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-[3px] border-sky-500 bg-white shrink-0"
                />
                <div className="flex-1 min-w-0 text-center sm:text-left space-y-1.5">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <h2 className="text-lg font-black truncate">
                      {user.displayName || businessDetails?.name || 'Vendor Account'}
                    </h2>
                    {hasPasswordProvider ? (
                      <Badge className="bg-emerald-500 text-slate-950 font-black uppercase text-[10px] px-2.5">
                        Password Active ✓
                      </Badge>
                    ) : (
                      <Badge className="bg-amber-400 text-slate-950 font-black uppercase text-[10px] px-2.5">
                        No Password Yet
                      </Badge>
                    )}
                    {hasGoogleProvider && (
                      <Badge variant="outline" className="font-bold text-[10px] border-sky-400 text-sky-700 dark:text-sky-300">
                        Google Linked
                      </Badge>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1.5 bg-slate-100 dark:bg-white/10 px-2.5 py-1 rounded-lg">
                      <UserIcon className="w-3.5 h-3.5 text-sky-600" />
                      {displayLoginId || user.email || user.uid}
                    </span>
                    {displayLoginId && (
                      <button
                        type="button"
                        onClick={handleCopyId}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 dark:bg-sky-900/40 text-sky-700 dark:text-sky-300 border border-sky-300 text-[11px] font-black"
                      >
                        {copiedId ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedId ? 'Copied' : 'Copy ID'}
                      </button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Password Create / Change / Reset Manager */}
            <Card className="border-[3px] border-black rounded-3xl shadow-[0_8px_0_#000] bg-gradient-to-br from-white via-[#F0F9FF] to-[#FFF1F2] dark:from-[#161b22] dark:via-[#161b22] dark:to-[#1e1b29] overflow-hidden text-left">
              <CardHeader className="bg-gradient-to-r from-sky-600 via-blue-600 to-indigo-600 text-white border-b-[3px] border-black p-4 sm:p-5">
                <CardTitle className="text-base sm:text-lg font-black uppercase flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-300" />
                  {hasPasswordProvider
                    ? 'Change Password / Replace Old Password'
                    : 'Create Your Login Password'}
                </CardTitle>
                <CardDescription className="text-xs font-bold text-sky-100">
                  {hasPasswordProvider
                    ? 'Purana password daal kar naya password set karein, ya bhool gaye hain to Google verify / Email link se naya banayein.'
                    : 'Apne account ke liye Email ya Mobile Number ke saath ek strong password create karein.'}
                </CardDescription>
              </CardHeader>

              <CardContent className="p-4 sm:p-6 space-y-5">
                {/* Mode Tabs */}
                <div className="grid grid-cols-2 gap-2 bg-white/80 dark:bg-black/30 p-1.5 rounded-2xl border-2 border-black/15">
                  <button
                    type="button"
                    onClick={() => {
                      setTab('change');
                      setFeedback(null);
                      setRequiresReauth(false);
                    }}
                    className={cn(
                      'py-2.5 px-3 rounded-xl text-xs font-black uppercase flex items-center justify-center gap-1.5 transition',
                      tab === 'change'
                        ? 'bg-blue-600 text-white shadow-md'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10'
                    )}
                  >
                    <KeyRound className="w-4 h-4" />
                    {hasPasswordProvider ? 'Change Password' : 'Create Password'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('reset');
                      setFeedback(null);
                    }}
                    className={cn(
                      'py-2.5 px-3 rounded-xl text-xs font-black uppercase flex items-center justify-center gap-1.5 transition',
                      tab === 'reset'
                        ? 'bg-amber-500 text-slate-950 shadow-md'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10'
                    )}
                  >
                    <RefreshCw className="w-4 h-4" />
                    Forgot / Reset Old
                  </button>
                </div>

                {/* Status Feedback */}
                {feedback && (
                  <div
                    className={cn(
                      'p-3.5 rounded-2xl border-2 flex items-start gap-2.5 text-xs font-bold',
                      feedback.type === 'success'
                        ? 'bg-emerald-50 border-emerald-400 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                        : 'bg-rose-50 border-rose-400 text-rose-800 dark:bg-rose-950/50 dark:text-rose-200'
                    )}
                  >
                    {feedback.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                    )}
                    <span className="leading-relaxed">{feedback.text}</span>
                  </div>
                )}

                {/* TAB 1: CREATE OR CHANGE PASSWORD */}
                {tab === 'change' && (
                  <form
                    onSubmit={handleCreateOrChangePassword}
                    className="space-y-4 bg-white dark:bg-[#0d1117] p-4 sm:p-5 rounded-2xl border-2 border-sky-200 dark:border-white/10 shadow-sm"
                  >
                    {/* Login ID selector ONLY when creating password for first time */}
                    {!hasPasswordProvider && (
                      <div className="space-y-3 pb-2 border-b border-slate-200 dark:border-white/10">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setIdType('email');
                              setLoginIdInput(realEmail);
                            }}
                            className={cn(
                              'px-3 py-1.5 rounded-xl text-[11px] font-black uppercase border-2 flex items-center gap-1.5',
                              idType === 'email'
                                ? 'bg-sky-600 text-white border-sky-700'
                                : 'bg-slate-50 dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-white/15'
                            )}
                          >
                            <Mail className="w-3.5 h-3.5" /> Email Login ID
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setIdType('mobile');
                              setLoginIdInput(
                                user.phoneNumber || String(businessDetails?.phone || '')
                              );
                            }}
                            className={cn(
                              'px-3 py-1.5 rounded-xl text-[11px] font-black uppercase border-2 flex items-center gap-1.5',
                              idType === 'mobile'
                                ? 'bg-sky-600 text-white border-sky-700'
                                : 'bg-slate-50 dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-white/15'
                            )}
                          >
                            <Phone className="w-3.5 h-3.5" /> Mobile Number ID
                          </button>
                        </div>

                        <div className="space-y-1">
                          <Label className="text-[11px] font-black uppercase">
                            {idType === 'email'
                              ? 'Your Login Email ID'
                              : 'Your 10-Digit Mobile Number'}
                          </Label>
                          <Input
                            value={loginIdInput}
                            onChange={(e) => setLoginIdInput(e.target.value)}
                            placeholder={idType === 'email' ? 'you@gmail.com' : '9876543210'}
                            className="h-11 rounded-xl border-2 border-sky-200 dark:border-white/15 font-bold"
                            required
                          />
                        </div>
                      </div>
                    )}

                    {/* Current / Old Password field when changing password */}
                    {hasPasswordProvider && (
                      <div className="space-y-1.5">
                        <Label className="text-xs font-black uppercase flex items-center gap-1.5">
                          <Lock className="w-3.5 h-3.5 text-rose-500" />
                          Old / Current Password (Purana Password)
                        </Label>
                        <div className="relative">
                          <Input
                            type={showOldPass ? 'text' : 'password'}
                            value={oldPassword}
                            onChange={(e) => setOldPassword(e.target.value)}
                            placeholder="Apna purana password daalein"
                            className="h-11 pr-10 rounded-xl border-2 border-slate-300 dark:border-white/15 font-bold"
                          />
                          <button
                            type="button"
                            onClick={() => setShowOldPass((v) => !v)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
                            aria-label="Toggle old password visibility"
                          >
                            {showOldPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Agar purana password yaad nahi hai, to upar &ldquo;Forgot / Reset Old&rdquo; tab ya neeche Google verify use karein.
                        </p>
                      </div>
                    )}

                    {/* New Password */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-black uppercase">
                          New Password (Naya Password) *
                        </Label>
                        <div className="relative">
                          <Input
                            type={showNewPass ? 'text' : 'password'}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="Min 6 characters"
                            minLength={6}
                            required
                            className="h-11 pr-10 rounded-xl border-2 border-sky-300 dark:border-white/15 font-bold"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewPass((v) => !v)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
                            aria-label="Toggle new password visibility"
                          >
                            {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>

                        {newPassword.length > 0 && (
                          <div className="space-y-1 pt-0.5">
                            <div className="grid grid-cols-4 gap-1">
                              {[1, 2, 3, 4].map((step) => (
                                <div
                                  key={step}
                                  className={cn(
                                    'h-1.5 rounded-full transition-colors',
                                    strength.score >= step ? strength.color : 'bg-slate-200 dark:bg-white/10'
                                  )}
                                />
                              ))}
                            </div>
                            <p className="text-[10px] font-black uppercase text-slate-600 dark:text-slate-300">
                              Strength: {strength.label}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <Label className="text-xs font-black uppercase">
                          Confirm New Password *
                        </Label>
                        <div className="relative">
                          <Input
                            type={showConfirmPass ? 'text' : 'password'}
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Dobara wahi password daalein"
                            minLength={6}
                            required
                            className="h-11 pr-10 rounded-xl border-2 border-sky-300 dark:border-white/15 font-bold"
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPass((v) => !v)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
                            aria-label="Toggle confirm password visibility"
                          >
                            {showConfirmPass ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                        {confirmPassword.length > 0 && (
                          <p
                            className={cn(
                              'text-[10px] font-black uppercase',
                              passwordsMatch ? 'text-emerald-600' : 'text-rose-600'
                            )}
                          >
                            {passwordsMatch ? 'Passwords Match ✓' : 'Passwords Do Not Match'}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                      <Button
                        type="submit"
                        disabled={isBusy}
                        className="flex-1 h-12 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:brightness-105 text-white font-black uppercase text-xs border-2 border-black shadow-[0_4px_0_#000] active:translate-y-0.5 active:shadow-none"
                      >
                        {isBusy ? (
                          <Loader2 className="w-4 h-4 animate-spin mr-2" />
                        ) : (
                          <ShieldCheck className="w-4 h-4 mr-2" />
                        )}
                        {hasPasswordProvider
                          ? 'Replace Old & Save New Password'
                          : 'Create My New Password'}
                      </Button>

                      {hasGoogleProvider && (requiresReauth || hasPasswordProvider) && (
                        <Button
                          type="button"
                          variant="outline"
                          disabled={isBusy}
                          onClick={handleReauthWithGoogleAndSetNew}
                          className="h-12 px-4 rounded-xl border-2 border-sky-500 bg-sky-50 hover:bg-sky-100 text-sky-900 dark:bg-sky-950/50 dark:text-sky-200 font-black uppercase text-[11px]"
                        >
                          <RefreshCw className="w-4 h-4 mr-1.5" />
                          Verify with Google
                        </Button>
                      )}
                    </div>
                  </form>
                )}

                {/* TAB 2: FORGOT / RESET OLD PASSWORD */}
                {tab === 'reset' && (
                  <div className="space-y-4">
                    <form
                      onSubmit={handleSendResetEmail}
                      className="space-y-3.5 bg-white dark:bg-[#0d1117] p-4 sm:p-5 rounded-2xl border-2 border-amber-300 dark:border-amber-800/60 shadow-sm"
                    >
                      <div className="space-y-1">
                        <h3 className="text-sm font-black uppercase flex items-center gap-1.5">
                          <Mail className="w-4 h-4 text-amber-600" />
                          Reset Password via Email Link
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          Purana password bhool gaye? Apna registered Email ID daalein — Firebase se official link aayega jisse aap purana password hata kar naya bana sakte hain.
                        </p>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs font-black uppercase">Registered Email ID</Label>
                        <Input
                          type="email"
                          value={resetEmailInput}
                          onChange={(e) => setResetEmailInput(e.target.value)}
                          placeholder="vendor@gmail.com"
                          required
                          className="h-11 rounded-xl border-2 border-amber-300 dark:border-white/15 font-bold"
                        />
                      </div>

                      <Button
                        type="submit"
                        disabled={isBusy}
                        className="w-full h-11 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 text-slate-950 font-black uppercase text-xs border-2 border-black shadow-[0_4px_0_#000]"
                      >
                        {isBusy ? (
                          <Loader2 className="w-4 h-4 animate-spin mr-2" />
                        ) : (
                          <KeyRound className="w-4 h-4 mr-2" />
                        )}
                        Send Password Reset Link
                      </Button>
                    </form>

                    {hasGoogleProvider && hasPasswordProvider && (
                      <div className="p-4 rounded-2xl border-2 border-sky-300 bg-sky-50/70 dark:bg-sky-950/30 space-y-2">
                        <p className="text-xs font-black uppercase text-sky-900 dark:text-sky-200">
                          Google Account Se Turant Reset Karein
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          Aapka account Google se linked hai! &ldquo;Change Password&rdquo; tab mein New Password daalein aur <strong>Verify with Google</strong> dabayein — bina purana password ya email link ke naya password set ho jayega.
                        </p>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => setTab('change')}
                          className="rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-black text-xs"
                        >
                          Go to Change Password
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
