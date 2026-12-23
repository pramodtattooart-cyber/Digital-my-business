'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth, useFirebase, useUser } from '@/firebase';
import { doc, getDoc } from 'firebase/firestore';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  sendPasswordResetEmail,
} from 'firebase/auth';
import { setInMemoryAdminSession } from '@/lib/admin-session-memory';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Mail, Lock, Loader2, Zap, UserPlus, UserCircle2, ShieldCheck, KeyRound, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import Image from 'next/image';
import placeholderImages from '@/lib/placeholder-images.json';

const ADMIN_OWNER_EMAIL = 'pramodmehandiarts@gmail.com';

const adminAuthSchema = z.object({
  email: z.string().trim().email({ message: 'Master Identity Email Required.' }),
  password: z.string().min(6, { message: 'Security password must be at least 6 characters.' }),
  name: z.string().trim().optional().or(z.literal('')),
});

function formatAdminAuthError(error: any): string {
  const code = String(error?.code || '');
  if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
    return 'Invalid email or password. Try your Admin password or use "Continue with Google (Admin)".';
  }
  if (code === 'auth/user-not-found') {
    return 'No Firebase password login found for this email. Use "Continue with Google (Admin)" or set up your Admin password.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Firebase Email/Password login is disabled on this project. Use "Continue with Google (Admin)" or the Admin Password setup.';
  }
  if (code === 'auth/unauthorized-domain') {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return `Google Sign-In is not authorized on "${host}" yet. Add it in Firebase Console -> Authentication -> Authorized domains, or sign in with Admin Password below.`;
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Google Sign-In popup was closed before finishing. Click the button again to continue.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Popup was blocked by your browser. Allow popups or sign in with Admin Password below.';
  }
  return error?.message || 'Could not complete admin login. Please try again.';
}

export default function AdminLoginPage() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [notice, setNotice] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [needsServerSetup, setNeedsServerSetup] = useState(false);
  const router = useRouter();
  const { toast } = useToast();
  const auth = useAuth();
  const { firestore } = useFirebase();
  const { user, isUserLoading } = useUser();

  useEffect(() => {
    let active = true;
    fetch('/api/admin/auth', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) {
          setNeedsServerSetup(Boolean(data.needsSetup));
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  // Handle Google redirect sign-in return if popup was blocked
  useEffect(() => {
    if (!auth) return;
    let hasPending = false;
    try {
      hasPending = window.sessionStorage.getItem('pending_admin_google_redirect') === '1';
      if (hasPending) window.sessionStorage.removeItem('pending_admin_google_redirect');
    } catch {
      hasPending = false;
    }
    if (!hasPending) return;

    getRedirectResult(auth)
      .then(async (res) => {
        if (!res?.user) return;
        await res.user.reload().catch(() => {});
        await res.user.getIdToken(true).catch(() => {});
        router.push('/admin');
      })
      .catch((err) => {
        setNotice({ type: 'error', text: formatAdminAuthError(err) });
      });
  }, [auth, router]);

  // Only auto-redirect if already signed in as verified owner email
  useEffect(() => {
    if (!isUserLoading && user && user.email?.toLowerCase() === ADMIN_OWNER_EMAIL && user.emailVerified) {
      router.push('/admin');
    }
  }, [user, isUserLoading, router]);

  const form = useForm<z.infer<typeof adminAuthSchema>>({
    resolver: zodResolver(adminAuthSchema),
    defaultValues: { email: ADMIN_OWNER_EMAIL, password: '', name: '' },
  });

  const onSubmit = async (values: z.infer<typeof adminAuthSchema>) => {
    setIsSubmitting(true);
    setNotice(null);
    const cleanEmail = values.email.trim().toLowerCase();

    try {
      if (authMode === 'login') {
        // 1. If server admin passcode is not yet claimed, claim it on first-run for owner email
        if (needsServerSetup && cleanEmail === ADMIN_OWNER_EMAIL) {
          const setupRes = await fetch('/api/admin/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'setup', email: cleanEmail, password: values.password }),
          });
          const setupData = await setupRes.json().catch(() => ({}));
          if (setupRes.ok && setupData?.ok && setupData?.token) {
            setInMemoryAdminSession(setupData.token, setupData.adminEmail || cleanEmail);
            setNeedsServerSetup(false);
            toast({ title: 'ADMIN PASSWORD CREATED ✓', description: 'Opening Admin Control Hub...' });
            router.push('/admin');
            return;
          }
        }

        // 2. Try server-verified admin passcode login
        const serverRes = await fetch('/api/admin/auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'login', email: cleanEmail, password: values.password }),
        }).catch(() => null);

        if (serverRes && serverRes.ok) {
          const serverData = await serverRes.json().catch(() => ({}));
          if (serverData?.ok && serverData?.token) {
            setInMemoryAdminSession(serverData.token, serverData.adminEmail || cleanEmail);
            toast({ title: 'ADMIN LOGIN SUCCESS ✓', description: 'Admin Session Initialized.' });
            router.push('/admin');
            return;
          }
        }

        // 3. Fallback to Firebase Email/Password sign-in
        if (!auth) {
          throw new Error('Authentication service is not ready yet.');
        }
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, values.password);
        await cred.user.reload().catch(() => {});
        await cred.user.getIdToken(true).catch(() => {});
        toast({ title: 'HANDSHAKE SUCCESS ✓', description: 'Admin Session Initialized.' });
        router.push('/admin');
      } else {
        if (!auth) {
          throw new Error('Authentication service is not ready yet.');
        }
        const userCred = await createUserWithEmailAndPassword(auth, cleanEmail, values.password);
        if (userCred.user) {
          if (values.name) {
            await updateProfile(userCred.user, { displayName: values.name });
          }
          toast({
            title: 'ACCOUNT CREATED — APPROVAL NEEDED',
            description: 'Ask an existing verified admin to grant your UID access under /admins in Firebase Console.',
          });
          router.push('/admin');
        }
      }
    } catch (error: any) {
      console.error('Admin authentication error:', error);
      if (error?.code === 'auth/email-already-in-use') {
        const msg = 'This email is already registered. Please switch to the LOGIN tab.';
        setNotice({ type: 'error', text: msg });
        toast({ variant: 'destructive', title: 'Identity Conflict', description: msg });
        setAuthMode('login');
      } else {
        const msg = formatAdminAuthError(error);
        setNotice({ type: 'error', text: msg });
        toast({ variant: 'destructive', title: 'Auth Failed', description: msg });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (!auth) {
      setNotice({ type: 'error', text: 'Firebase Auth is not initialized yet. Please refresh.' });
      return;
    }
    setIsSubmitting(true);
    setNotice(null);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({
        prompt: 'select_account',
        login_hint: ADMIN_OWNER_EMAIL,
      });
      const res = await signInWithPopup(auth, provider);
      await res.user.reload().catch(() => {});
      await res.user.getIdToken(true).catch(() => {});

      const signedEmail = (res.user.email || '').toLowerCase();
      let hasAdminDoc = false;
      if (firestore && signedEmail !== ADMIN_OWNER_EMAIL) {
        try {
          const snap = await getDoc(doc(firestore, 'admins', res.user.uid));
          hasAdminDoc = snap.exists();
        } catch {
          hasAdminDoc = false;
        }
      }

      if ((signedEmail === ADMIN_OWNER_EMAIL && res.user.emailVerified) || hasAdminDoc) {
        toast({ title: 'VERIFIED ADMIN SIGN-IN ✓', description: `Session initialized as ${res.user.email}.` });
        router.push('/admin');
      } else {
        const msg = `Signed in as ${res.user.email || 'another account'}, which does not have Admin access. Please choose ${ADMIN_OWNER_EMAIL}.`;
        setNotice({ type: 'error', text: msg });
        toast({ variant: 'destructive', title: 'Not an Admin Account', description: msg });
      }
    } catch (error: any) {
      if (error?.code === 'auth/popup-blocked') {
        try {
          const provider = new GoogleAuthProvider();
          provider.setCustomParameters({
            prompt: 'select_account',
            login_hint: ADMIN_OWNER_EMAIL,
          });
          window.sessionStorage.setItem('pending_admin_google_redirect', '1');
          await signInWithRedirect(auth, provider);
          return;
        } catch (redirectErr: any) {
          const msg = formatAdminAuthError(redirectErr);
          setNotice({ type: 'error', text: msg });
          toast({ variant: 'destructive', title: 'Google Sign-In Failed', description: msg });
        }
      } else {
        console.error('Admin Google sign-in error:', error);
        const msg = formatAdminAuthError(error);
        setNotice({ type: 'error', text: msg });
        toast({ variant: 'destructive', title: 'Google Sign-In Failed', description: msg });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!auth) return;
    const targetEmail = (form.getValues('email') || ADMIN_OWNER_EMAIL).trim().toLowerCase();
    if (!targetEmail || !targetEmail.includes('@')) {
      toast({ variant: 'destructive', title: 'Enter Admin Email', description: 'Please enter your admin email first.' });
      return;
    }
    setIsSubmitting(true);
    setNotice(null);
    try {
      await sendPasswordResetEmail(auth, targetEmail);
      const msg = `Check ${targetEmail} inbox (or spam) to create a new password.`;
      setNotice({ type: 'success', text: msg });
      toast({ title: 'Password Reset Link Sent ✓', description: msg });
    } catch (error: any) {
      const msg = formatAdminAuthError(error);
      setNotice({ type: 'error', text: msg });
      toast({ variant: 'destructive', title: 'Reset Failed', description: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  const dukaangoLogo = placeholderImages.logos[0].src;

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-white via-[#F0F9FF] to-[#DFF2FE] relative overflow-hidden font-sans p-4 text-slate-900">
      <div className="absolute inset-0 z-0 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] bg-sky-300/20 blur-[140px] rounded-full"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] bg-blue-300/20 blur-[140px] rounded-full"></div>
      </div>

      <div className="w-full max-w-[480px] relative z-10 space-y-8 animate-in fade-in zoom-in duration-700">
        <div className="text-center space-y-4 mb-6">
          <div className="w-64 sm:w-72 h-36 sm:h-40 relative bg-white rounded-3xl mx-auto p-3 shadow-2xl border-[5px] border-black transition-transform hover:scale-[1.02] overflow-hidden">
            <Image src={dukaangoLogo} alt="Digital My Business" fill className="object-contain p-2" unoptimized />
          </div>
          <div className="space-y-1">
            <h1 className="text-3xl sm:text-4xl font-black italic uppercase tracking-tighter text-slate-900">Digital My Business</h1>
            <p className="text-[11px] font-black text-sky-600 uppercase tracking-[0.35em]">Admin Control Gateway</p>
          </div>
        </div>

        <div className="space-y-6">
          {notice && (
            <div
              className={cn(
                'p-3.5 rounded-2xl border-2 flex items-start gap-2.5 text-xs font-bold text-left',
                notice.type === 'success'
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : 'bg-rose-50 border-rose-300 text-rose-700'
              )}
            >
              {notice.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              )}
              <span className="leading-snug">{notice.text}</span>
            </div>
          )}

          <Button
            onClick={handleGoogleSignIn}
            disabled={isSubmitting}
            className="w-full h-20 bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 hover:brightness-105 text-white font-black uppercase text-base rounded-[1.5rem] shadow-[0_14px_30px_rgba(37,99,235,0.25)] border-b-[6px] border-blue-900 active:border-b-0 active:translate-y-1 transition-all flex flex-col items-center justify-center gap-0.5"
          >
            <div className="flex items-center gap-2.5">
              {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <ShieldCheck className="w-6 h-6" />}
              <span>Continue with Google (Admin)</span>
            </div>
            <span className="text-[9px] font-bold tracking-[0.18em] opacity-90">{ADMIN_OWNER_EMAIL}</span>
          </Button>

          <div className="relative py-1">
            <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-sky-200"></span></div>
            <div className="relative flex justify-center text-[10px] font-black uppercase"><span className="bg-[#F0F9FF] px-4 text-slate-500">OR USE EMAIL &amp; PASSWORD</span></div>
          </div>

          <Card className="bg-white border-[3px] border-sky-200 border-b-[8px] border-b-sky-500 rounded-[2rem] overflow-hidden shadow-xl">
            <div className="bg-sky-50 p-4 text-center border-b-2 border-sky-200">
              <Tabs value={authMode} onValueChange={(v: any) => { setAuthMode(v); setNotice(null); }} className="w-full">
                <TabsList className="grid w-full grid-cols-2 bg-sky-100 h-11 p-1 rounded-xl">
                  <TabsTrigger value="login" className="data-[state=active]:bg-blue-600 data-[state=active]:text-white font-black uppercase text-[10px]">
                    {needsServerSetup ? 'SETUP / LOGIN' : 'LOGIN'}
                  </TabsTrigger>
                  <TabsTrigger value="signup" className="data-[state=active]:bg-sky-600 data-[state=active]:text-white font-black uppercase text-[10px]">SIGN UP</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
            <CardContent className="p-6 sm:p-8 space-y-5">
              {needsServerSetup && authMode === 'login' && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-900 text-left">
                  First-Time Admin Setup: Enter a password (6+ chars) for {ADMIN_OWNER_EMAIL} to set your Admin password and sign in immediately.
                </div>
              )}

              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  {authMode === 'signup' && (
                    <FormField control={form.control} name="name" render={({ field }) => (
                      <FormItem className="text-left">
                        <FormLabel className="text-[10px] font-black uppercase text-slate-600 ml-1">ADMIN LEGAL NAME</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <UserCircle2 className="absolute left-4 top-1/2 -translate-y-1/2 text-sky-600 w-5 h-5" />
                            <Input placeholder="FULL NAME" {...field} className="h-12 bg-sky-50/50 border-2 border-sky-200 rounded-xl pl-12 font-bold text-sm text-slate-900" />
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  )}

                  <FormField control={form.control} name="email" render={({ field }) => (
                    <FormItem className="text-left">
                      <FormLabel className="text-[10px] font-black uppercase text-slate-600 ml-1">MASTER EMAIL NODE</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-sky-600 w-5 h-5" />
                          <Input placeholder={ADMIN_OWNER_EMAIL} {...field} className="h-12 bg-sky-50/50 border-2 border-sky-200 rounded-xl pl-12 font-bold text-sm text-blue-700" />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="password" render={({ field }) => (
                    <FormItem className="text-left">
                      <FormLabel className="text-[10px] font-black uppercase text-slate-600 ml-1">PASSWORD</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-sky-600 w-5 h-5" />
                          <Input type="password" placeholder="••••••••" {...field} className="h-12 bg-sky-50/50 border-2 border-sky-200 rounded-xl pl-12 font-bold tracking-[0.25em] text-base text-slate-900" />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <Button type="submit" disabled={isSubmitting} className={cn(
                    'w-full h-12 text-white font-black uppercase text-sm rounded-xl shadow-md border-b-4 active:border-b-0 transition-all mt-2',
                    authMode === 'login' ? 'bg-blue-600 hover:bg-blue-700 border-blue-900' : 'bg-sky-600 hover:bg-sky-700 border-sky-900'
                  )}>
                    {isSubmitting ? <Loader2 className="animate-spin mr-2 w-4 h-4" /> : (authMode === 'login' ? <Zap className="mr-2 w-4 h-4" /> : <UserPlus className="mr-2 w-4 h-4" />)}
                    {authMode === 'login' ? (needsServerSetup ? 'SET PASSWORD & OPEN ADMIN' : 'OPEN ADMIN PANEL') : 'CREATE ADMIN REQUEST'}
                  </Button>

                  {authMode === 'login' && (
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={isSubmitting}
                      onClick={handleForgotPassword}
                      className="w-full h-9 text-amber-700 hover:text-amber-800 hover:bg-amber-50 font-black uppercase text-[11px] rounded-xl"
                    >
                      <KeyRound className="w-3.5 h-3.5 mr-1.5" /> Forgot / Create New Password
                    </Button>
                  )}
                </form>
              </Form>
            </CardContent>
          </Card>
        </div>

        <div className="text-center">
          <Button variant="ghost" onClick={() => router.push('/workspace')} className="text-xs font-black uppercase text-slate-600 hover:text-slate-900">
            Back to Dashboard
          </Button>
        </div>
      </div>
    </div>
  );
}
