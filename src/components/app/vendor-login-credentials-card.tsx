'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  linkWithCredential,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  updateProfile,
} from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Mail,
  Phone,
  ShieldCheck,
  UserPlus,
  AlertCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useAuth, useFirebase, useUser } from '@/firebase';
import { useAppState } from '@/context/app-state-provider';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
  extractDisplayUserId,
  isSyntheticMobileEmail,
  mapVendorAuthError,
  resolveVendorLoginIdentifier,
} from '@/lib/vendor-auth-helpers';

interface VendorLoginCredentialsCardProps {
  suggestedEmail?: string;
  suggestedPhone?: string;
  suggestedBusinessName?: string;
  businessDetailsSnapshot?: Record<string, any>;
  onAccountReady?: (info: { uid: string; displayId: string; authEmail: string; kind: 'email' | 'mobile' }) => void;
  compact?: boolean;
}

type CardTab = 'setup' | 'login' | 'forgot';

export function VendorLoginCredentialsCard({
  suggestedEmail,
  suggestedPhone,
  suggestedBusinessName,
  businessDetailsSnapshot,
  onAccountReady,
  compact = false,
}: VendorLoginCredentialsCardProps) {
  const auth = useAuth();
  const { firestore } = useFirebase();
  const { user } = useUser();
  const { setIsGuestMode, businessDetails, setBusinessDetails } = useAppState();
  const { toast } = useToast();
  const router = useRouter();

  const [tab, setTab] = useState<CardTab>('setup');
  const [idType, setIdType] = useState<'email' | 'mobile'>('email');
  const [userIdInput, setUserIdInput] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetIdInput, setResetIdInput] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const hasPasswordProvider = Boolean(
    user?.providerData?.some((p) => p.providerId === 'password')
  );
  const activeDisplayId = user
    ? extractDisplayUserId(user.email, user.phoneNumber || suggestedPhone)
    : '';

  // Smartly pre-fill User ID from vendor email or imported Google Business phone
  useEffect(() => {
    if (userIdInput) return;
    const candidateEmail =
      suggestedEmail && !isSyntheticMobileEmail(suggestedEmail)
        ? suggestedEmail
        : user?.email && !isSyntheticMobileEmail(user.email)
          ? user.email
          : '';
    if (candidateEmail) {
      setIdType('email');
      setUserIdInput(candidateEmail);
      setResetIdInput(candidateEmail);
      return;
    }
    const candidatePhone = suggestedPhone || user?.phoneNumber || '';
    if (candidatePhone) {
      setIdType('mobile');
      setUserIdInput(candidatePhone);
      setResetIdInput(candidatePhone);
    }
  }, [suggestedEmail, suggestedPhone, user?.email, user?.phoneNumber, userIdInput]);

  const switchIdType = (next: 'email' | 'mobile') => {
    setIdType(next);
    setFeedback(null);
    if (next === 'email') {
      const candidate =
        suggestedEmail && !isSyntheticMobileEmail(suggestedEmail)
          ? suggestedEmail
          : user?.email && !isSyntheticMobileEmail(user.email)
            ? user.email
            : '';
      setUserIdInput(candidate);
    } else {
      setUserIdInput(suggestedPhone || user?.phoneNumber || '');
    }
  };

  const handleCopyId = async () => {
    if (!activeDisplayId) return;
    try {
      await navigator.clipboard.writeText(activeDisplayId);
      setCopiedId(true);
      toast({ title: 'Login User ID Copied ✓', description: activeDisplayId });
      setTimeout(() => setCopiedId(false), 2000);
    } catch {
      toast({ title: 'Copy Failed', variant: 'destructive' });
    }
  };

  // Create new Firebase Auth account OR link/update Password on existing signed-in vendor account
  const handleSetupAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth) {
      setFeedback({ type: 'error', text: 'Firebase Auth is not initialized yet.' });
      return;
    }
    setFeedback(null);

    if (password.length < 6) {
      setFeedback({ type: 'error', text: 'Password must be at least 6 characters.' });
      return;
    }
    if (password !== confirmPassword) {
      setFeedback({ type: 'error', text: 'Password and Confirm Password do not match.' });
      return;
    }

    setIsBusy(true);
    try {
      // CASE 1: Vendor is already signed in -> Link password credential OR update existing password
      if (user) {
        if (hasPasswordProvider) {
          if (currentPassword && user.email) {
            const cred = EmailAuthProvider.credential(user.email, currentPassword);
            await reauthenticateWithCredential(user, cred);
          }
          await updatePassword(user, password);
          setPassword('');
          setConfirmPassword('');
          setCurrentPassword('');
          const msg = `Password updated for ${activeDisplayId || 'your account'}.`;
          setFeedback({ type: 'success', text: msg });
          toast({ title: 'Password Updated ✓', description: msg });
          return;
        }

        const resolved = resolveVendorLoginIdentifier(userIdInput);
        if (!resolved.ok) {
          setFeedback({ type: 'error', text: resolved.error });
          return;
        }

        const credential = EmailAuthProvider.credential(resolved.authEmail, password);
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

        setPassword('');
        setConfirmPassword('');
        const msg = `Login ID (${resolved.displayId}) & Password linked successfully! You can now log in anytime with this ID & password.`;
        setFeedback({ type: 'success', text: msg });
        toast({ title: 'User ID & Password Ready ✓', description: resolved.displayId });
        onAccountReady?.({
          uid: user.uid,
          displayId: resolved.displayId,
          authEmail: resolved.authEmail,
          kind: resolved.kind,
        });
        return;
      }

      // CASE 2: No signed-in account yet (e.g. Guest importing from Google My Business) -> Auto-create account!
      const resolved = resolveVendorLoginIdentifier(userIdInput);
      if (!resolved.ok) {
        setFeedback({ type: 'error', text: resolved.error });
        return;
      }

      const cred = await createUserWithEmailAndPassword(auth, resolved.authEmail, password);
      const newUser = cred.user;
      const bizName = suggestedBusinessName?.trim() || 'Digital My Business Vendor';

      await updateProfile(newUser, { displayName: bizName });

      if (firestore) {
        const mergedBizDetails = {
          ...(businessDetailsSnapshot || {}),
          name: bizName,
          ...(resolved.publicEmail ? { email: resolved.publicEmail } : {}),
          ...(resolved.phoneNumber ? { phone: resolved.phoneNumber } : {}),
          accountStatus: 'active',
        };
        await setDoc(
          doc(firestore, 'users', newUser.uid),
          {
            uid: newUser.uid,
            email: resolved.publicEmail,
            authEmail: resolved.authEmail,
            displayName: bizName,
            phoneNumber: resolved.phoneNumber || suggestedPhone || '',
            role: 'user',
            wallet: 0,
            loginMethod: resolved.kind === 'mobile' ? 'mobile_password' : 'password',
            provider: 'password',
            businessDetails: mergedBizDetails,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        setBusinessDetails({ ...businessDetails, ...mergedBizDetails });
      }

      setIsGuestMode(false);
      setPassword('');
      setConfirmPassword('');
      const msg = `Account created automatically! Your Login User ID is ${resolved.displayId}.`;
      setFeedback({ type: 'success', text: msg });
      toast({ title: 'Vendor Account Created ✓', description: msg });
      onAccountReady?.({
        uid: newUser.uid,
        displayId: resolved.displayId,
        authEmail: resolved.authEmail,
        kind: resolved.kind,
      });
    } catch (err: any) {
      const msg = mapVendorAuthError(err);
      setFeedback({ type: 'error', text: msg });
      toast({ variant: 'destructive', title: 'Setup Failed', description: msg });
    } finally {
      setIsBusy(false);
    }
  };

  // Sign in using Email OR Mobile User ID + Password
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth) return;
    setFeedback(null);

    const resolved = resolveVendorLoginIdentifier(userIdInput);
    if (!resolved.ok) {
      setFeedback({ type: 'error', text: resolved.error });
      return;
    }
    if (password.length < 6) {
      setFeedback({ type: 'error', text: 'Enter your password (min 6 characters).' });
      return;
    }

    setIsBusy(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, resolved.authEmail, password);
      setIsGuestMode(false);
      setPassword('');
      const msg = `Signed in as ${resolved.displayId}`;
      setFeedback({ type: 'success', text: msg });
      toast({ title: 'Login Successful ✓', description: msg });
      onAccountReady?.({
        uid: cred.user.uid,
        displayId: resolved.displayId,
        authEmail: resolved.authEmail,
        kind: resolved.kind,
      });
    } catch (err: any) {
      const msg = mapVendorAuthError(err);
      setFeedback({ type: 'error', text: msg });
      toast({ variant: 'destructive', title: 'Login Failed', description: msg });
    } finally {
      setIsBusy(false);
    }
  };

  // Forgot Password -> Official Firebase Email Reset Link (for Email IDs) or direct signed-in reset guidance
  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth) return;
    setFeedback(null);

    const raw = (resetIdInput || userIdInput).trim();
    const resolved = resolveVendorLoginIdentifier(raw);
    if (!resolved.ok) {
      setFeedback({ type: 'error', text: resolved.error });
      return;
    }

    if (resolved.kind === 'mobile') {
      const msg = user
        ? 'You are signed in with a Mobile Login ID. Use the "Create / Change Password" tab above to set a new password right away.'
        : 'Mobile-number Login IDs do not have an email inbox. Please reset using your linked Email ID, or sign in with Google / contact admin to reset.';
      setFeedback({ type: user ? 'success' : 'error', text: msg });
      toast({
        variant: user ? 'default' : 'destructive',
        title: user ? 'Use Change Password Tab' : 'Email Required for Reset Link',
        description: msg,
      });
      return;
    }

    setIsBusy(true);
    try {
      await sendPasswordResetEmail(auth, resolved.authEmail);
      const msg = `Password reset link sent to ${resolved.displayId}. Check your inbox (and spam folder) to set a new password.`;
      setFeedback({ type: 'success', text: msg });
      toast({ title: 'Reset Link Sent ✓', description: msg });
    } catch (err: any) {
      const msg = mapVendorAuthError(err);
      setFeedback({ type: 'error', text: msg });
      toast({ variant: 'destructive', title: 'Reset Failed', description: msg });
    } finally {
      setIsBusy(false);
    }
  };

  const handleLogout = async () => {
    if (!auth) return;
    setIsBusy(true);
    try {
      await signOut(auth);
      setIsGuestMode(false);
      try {
        window.sessionStorage.removeItem('dmb_guest_mode');
        window.localStorage.removeItem('dmb_guest_mode');
      } catch {
        // ignore storage errors
      }
      toast({ title: 'Logged Out ✓', description: 'You have been signed out safely.' });
      router.push('/login');
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Logout Failed', description: mapVendorAuthError(err) });
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div
      className={cn(
        'bg-gradient-to-br from-white via-[#F0F9FF] to-[#E0F2FE] border-[3px] border-sky-400 border-b-[7px] border-b-sky-600 rounded-[24px] shadow-[0_10px_24px_rgba(14,165,233,0.16)] overflow-hidden text-left',
        compact && 'rounded-2xl border-2 border-b-[5px]'
      )}
    >
      {/* Header */}
      <div className="bg-gradient-to-r from-sky-600 via-blue-600 to-indigo-600 text-white px-5 py-3.5 border-b-[3px] border-blue-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-white/20 border-2 border-white/40 flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <h4 className="text-sm sm:text-base font-black uppercase tracking-wide leading-tight">
              Vendor Login ID, Password &amp; Security
            </h4>
            <p className="text-[11px] font-bold text-sky-100 truncate">
              Email ya Mobile Number se User ID banayein • Forgot Password • Login / Logout
            </p>
          </div>
        </div>
        {user ? (
          <Badge className="bg-emerald-400 text-slate-950 font-black uppercase text-[10px] px-3 py-1 rounded-lg border border-emerald-700 shrink-0">
            {hasPasswordProvider ? 'Password Active ✓' : 'Link Password'}
          </Badge>
        ) : (
          <Badge className="bg-amber-300 text-slate-950 font-black uppercase text-[10px] px-3 py-1 rounded-lg border border-amber-600 shrink-0">
            Auto Account Ready
          </Badge>
        )}
      </div>

      <div className="p-4 sm:p-5 space-y-4">
        {/* Active Signed-In Session Strip */}
        {user && (
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-white border-2 border-sky-200 shadow-sm">
            <div className="min-w-0 space-y-0.5">
              <p className="text-[10px] font-black uppercase tracking-wider text-sky-700">
                Active Vendor Login ID
              </p>
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-sm font-black text-slate-900 truncate">
                  {activeDisplayId || user.email || user.uid}
                </span>
                {activeDisplayId && (
                  <button
                    type="button"
                    onClick={handleCopyId}
                    className="p-1 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 shrink-0"
                    title="Copy Login ID"
                  >
                    {copiedId ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                )}
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              disabled={isBusy}
              onClick={handleLogout}
              className="h-9 px-3.5 rounded-xl border-2 border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 font-black uppercase text-[11px] shrink-0"
            >
              <LogOut className="w-3.5 h-3.5 mr-1.5" /> Logout
            </Button>
          </div>
        )}

        {/* Mode Switch Tabs */}
        <div className="grid grid-cols-3 gap-2 bg-sky-100/80 p-1.5 rounded-2xl border-2 border-sky-200">
          <button
            type="button"
            onClick={() => {
              setTab('setup');
              setFeedback(null);
            }}
            className={cn(
              'py-2 px-2 rounded-xl text-[11px] font-black uppercase transition-all flex items-center justify-center gap-1.5',
              tab === 'setup'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-700 hover:bg-white/70'
            )}
          >
            <UserPlus className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{user && hasPasswordProvider ? 'Change Pass' : 'Create ID'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setFeedback(null);
            }}
            className={cn(
              'py-2 px-2 rounded-xl text-[11px] font-black uppercase transition-all flex items-center justify-center gap-1.5',
              tab === 'login'
                ? 'bg-emerald-600 text-white shadow-md'
                : 'text-slate-700 hover:bg-white/70'
            )}
          >
            <LogIn className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Login</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('forgot');
              setFeedback(null);
              if (!resetIdInput && userIdInput) setResetIdInput(userIdInput);
            }}
            className={cn(
              'py-2 px-2 rounded-xl text-[11px] font-black uppercase transition-all flex items-center justify-center gap-1.5',
              tab === 'forgot'
                ? 'bg-amber-500 text-slate-950 shadow-md'
                : 'text-slate-700 hover:bg-white/70'
            )}
          >
            <KeyRound className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Forgot Pass</span>
          </button>
        </div>

        {/* Status Feedback */}
        {feedback && (
          <div
            className={cn(
              'p-3 rounded-xl border-2 flex items-start gap-2.5 text-xs font-bold',
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                : 'bg-rose-50 border-rose-300 text-rose-700'
            )}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            )}
            <span className="leading-snug">{feedback.text}</span>
          </div>
        )}

        {/* TAB 1: CREATE ACCOUNT / LINK OR CHANGE PASSWORD */}
        {tab === 'setup' && (
          <form onSubmit={handleSetupAccount} className="space-y-3.5 bg-white p-4 rounded-2xl border-2 border-sky-200 shadow-sm">
            {!(user && hasPasswordProvider) && (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => switchIdType('email')}
                    className={cn(
                      'px-3 py-1.5 rounded-xl text-[11px] font-black uppercase border-2 flex items-center gap-1.5 transition-all',
                      idType === 'email'
                        ? 'bg-sky-600 text-white border-sky-700'
                        : 'bg-sky-50 text-slate-700 border-sky-200 hover:bg-sky-100'
                    )}
                  >
                    <Mail className="w-3.5 h-3.5" /> Use Email ID
                  </button>
                  <button
                    type="button"
                    onClick={() => switchIdType('mobile')}
                    className={cn(
                      'px-3 py-1.5 rounded-xl text-[11px] font-black uppercase border-2 flex items-center gap-1.5 transition-all',
                      idType === 'mobile'
                        ? 'bg-sky-600 text-white border-sky-700'
                        : 'bg-sky-50 text-slate-700 border-sky-200 hover:bg-sky-100'
                    )}
                  >
                    <Phone className="w-3.5 h-3.5" /> Use Mobile No.
                  </button>
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] font-black uppercase text-slate-700">
                    {idType === 'email' ? 'Vendor User ID (Email)' : 'Vendor User ID (Mobile Number)'}
                  </Label>
                  <Input
                    value={userIdInput}
                    onChange={(e) => setUserIdInput(e.target.value)}
                    placeholder={idType === 'email' ? 'vendor@gmail.com' : '9876543210'}
                    className="h-11 bg-sky-50/50 border-2 border-sky-200 rounded-xl font-bold text-slate-900"
                    required
                  />
                </div>
              </>
            )}

            {user && hasPasswordProvider && (
              <div className="space-y-1">
                <Label className="text-[11px] font-black uppercase text-slate-700">
                  Current Password (if asked for re-login)
                </Label>
                <Input
                  type={showPass ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Optional unless security check required"
                  className="h-11 bg-sky-50/50 border-2 border-sky-200 rounded-xl font-bold text-slate-900"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-[11px] font-black uppercase text-slate-700">
                  {user && hasPasswordProvider ? 'New Password (6+ chars)' : 'Create Password (6+ chars)'}
                </Label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-sky-600 absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    className="h-11 pl-9 pr-9 bg-sky-50/50 border-2 border-sky-200 rounded-xl font-bold text-slate-900"
                    required
                    minLength={6}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-[11px] font-black uppercase text-slate-700">
                  Confirm Password
                </Label>
                <Input
                  type={showPass ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••"
                  className="h-11 bg-sky-50/50 border-2 border-sky-200 rounded-xl font-bold text-slate-900"
                  required
                  minLength={6}
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={isBusy}
              className="w-full h-11 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:brightness-105 text-white font-black uppercase text-xs tracking-wider shadow-md"
            >
              {isBusy ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <ShieldCheck className="w-4 h-4 mr-2" />}
              {user && hasPasswordProvider
                ? 'Save New Password'
                : user
                  ? 'Enable User ID & Password Login'
                  : 'Create Vendor Account Automatically'}
            </Button>
          </form>
        )}

        {/* TAB 2: LOGIN WITH USER ID & PASSWORD */}
        {tab === 'login' && (
          <form onSubmit={handleLogin} className="space-y-3.5 bg-white p-4 rounded-2xl border-2 border-emerald-200 shadow-sm">
            <div className="space-y-1">
              <Label className="text-[11px] font-black uppercase text-slate-700">
                User ID (Email or 10-digit Mobile)
              </Label>
              <Input
                value={userIdInput}
                onChange={(e) => setUserIdInput(e.target.value)}
                placeholder="vendor@gmail.com or 9876543210"
                className="h-11 bg-emerald-50/40 border-2 border-emerald-200 rounded-xl font-bold text-slate-900"
                required
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] font-black uppercase text-slate-700">Password</Label>
              <div className="relative">
                <Input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="h-11 pr-9 bg-emerald-50/40 border-2 border-emerald-200 rounded-xl font-bold text-slate-900"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <Button
              type="submit"
              disabled={isBusy}
              className="w-full h-11 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-105 text-white font-black uppercase text-xs tracking-wider shadow-md"
            >
              {isBusy ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <LogIn className="w-4 h-4 mr-2" />}
              Login with This User ID
            </Button>
          </form>
        )}

        {/* TAB 3: FORGOT PASSWORD */}
        {tab === 'forgot' && (
          <form onSubmit={handleForgotPassword} className="space-y-3.5 bg-white p-4 rounded-2xl border-2 border-amber-200 shadow-sm">
            <div className="space-y-1">
              <Label className="text-[11px] font-black uppercase text-slate-700">
                Registered Email ID (or Mobile No.)
              </Label>
              <Input
                value={resetIdInput}
                onChange={(e) => setResetIdInput(e.target.value)}
                placeholder="vendor@gmail.com"
                className="h-11 bg-amber-50/40 border-2 border-amber-200 rounded-xl font-bold text-slate-900"
                required
              />
              <p className="text-[11px] font-semibold text-slate-500 leading-snug pt-0.5">
                Email ID par Firebase password reset link bheja jayega. Agar aap pehle se login hain to &ldquo;Change Pass&rdquo; tab se turant naya password set kar sakte hain.
              </p>
            </div>
            <Button
              type="submit"
              disabled={isBusy}
              className="w-full h-11 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 text-slate-950 font-black uppercase text-xs tracking-wider shadow-md"
            >
              {isBusy ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <KeyRound className="w-4 h-4 mr-2" />}
              Send Password Reset Link
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
