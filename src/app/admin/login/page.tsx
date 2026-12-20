'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth, useFirebase, useUser } from '@/firebase';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { Mail, Lock, Loader2, Zap, UserPlus, UserCircle2, ChevronRight, ShieldCheck, Rocket } from 'lucide-react';
import { cn } from '@/lib/utils';
import Image from 'next/image';
import placeholderImages from '@/lib/placeholder-images.json';

const adminAuthSchema = z.object({
  email: z.string().trim().email({ message: "Master Identity Email Required." }),
  password: z.string().min(6, { message: "Security PIN must be at least 6 digits." }),
  name: z.string().trim().optional().or(z.literal('')),
});

export default function AdminLoginPage() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const router = useRouter();
  const { toast } = useToast();
  const auth = useAuth();
  const { firestore } = useFirebase();
  const { user, isUserLoading } = useUser();

  // Redirect if already logged in
  useEffect(() => {
    if (!isUserLoading && user) {
        router.push('/admin');
    }
  }, [user, isUserLoading, router]);

  const form = useForm<z.infer<typeof adminAuthSchema>>({
    resolver: zodResolver(adminAuthSchema),
    defaultValues: { email: '', password: '', name: '' },
  });

  const onSubmit = async (values: z.infer<typeof adminAuthSchema>) => {
    if (!auth || !firestore) return;
    setIsSubmitting(true);
    
    try {
      if (authMode === 'login') {
        await signInWithEmailAndPassword(auth, values.email, values.password);
        toast({ title: "HANDSHAKE SUCCESS ✓", description: "Admin Session Initialized." });
        router.push('/admin');
      } else {
        const userCred = await createUserWithEmailAndPassword(auth, values.email, values.password);
        if (userCred.user) {
            await updateProfile(userCred.user, { displayName: values.name });
            await setDoc(doc(firestore, 'admins', userCred.user.uid), {
                uid: userCred.user.uid,
                name: values.name,
                email: values.email,
                role: 'staff',
                status: 'active',
                createdAt: serverTimestamp()
            });
            toast({ title: "ADMIN ENROLLED ✓", description: "Your identity has been indexed as Staff." });
            router.push('/admin');
        }
      }
    } catch (error: any) {
      console.error("Admin authentication error:", error);
      if (error.code === 'auth/email-already-in-use') {
          toast({ 
            variant: 'destructive', 
            title: "Identity Conflict", 
            description: "This email is already in the hub. Please use the LOGIN tab." 
          });
          setAuthMode('login');
      } else {
          toast({ variant: 'destructive', title: "Auth Failed", description: error.message || "Invalid Credentials." });
      }
      setIsSubmitting(false);
    }
  };

  const loginAsGuest = () => {
    setIsSubmitting(true);
    toast({ 
      title: "DIRECT BYPASS ACTIVE", 
      description: "Entering Master Hub via Neural Tunnel..." 
    });
    // Instant redirect to bypass all auth barriers for testing
    router.push('/admin');
  };

  const dukaangoLogo = placeholderImages.logos[0].src;

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#050505] relative overflow-hidden font-sans p-4 text-white">
      <div className="absolute inset-0 z-0 pointer-events-none">
          <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] bg-blue-600/10 blur-[180px] rounded-full"></div>
          <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] bg-[#e91e63]/10 blur-[180px] rounded-full"></div>
      </div>
      
      <div className="w-full max-w-[480px] relative z-10 space-y-8 animate-in fade-in zoom-in duration-700">
        
        <div className="text-center space-y-4 mb-6">
            <div className="w-64 sm:w-72 h-36 sm:h-40 relative bg-white rounded-3xl mx-auto p-3 shadow-2xl border-[5px] border-black transition-transform hover:scale-[1.02] overflow-hidden">
                <Image src={dukaangoLogo} alt="Digital My Business" fill className="object-contain p-2" unoptimized />
            </div>
            <div className="space-y-1">
                <h1 className="text-3xl sm:text-4xl font-black italic uppercase tracking-tighter text-white">Digital My Business</h1>
                <p className="text-[10px] font-black text-blue-500 uppercase tracking-[0.4em] animate-pulse">Admin Control Gateway</p>
            </div>
        </div>

        <div className="space-y-6">
            {/* 🔱 DIRECT LOGIN BUTTON - PRIMARY 🔱 */}
            <Button 
                onClick={loginAsGuest} 
                disabled={isSubmitting} 
                className="w-full h-24 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-600 hover:scale-[1.02] text-white font-black uppercase text-xl rounded-[2rem] shadow-[0_20px_50px_rgba(37,99,235,0.3)] border-b-[12px] border-blue-950 active:border-b-0 active:translate-y-2 transition-all flex flex-col items-center justify-center gap-1 group"
            >
                <div className="flex items-center gap-3">
                    <Rocket className="w-8 h-8 group-hover:animate-bounce" />
                    <span>DIRECT GUEST LOGIN</span>
                </div>
                <span className="text-[8px] font-bold tracking-[0.4em] opacity-60">BYPASS ALL PROTOCOLS</span>
            </Button>

            <div className="relative py-2">
                <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-white/10"></span></div>
                <div className="relative flex justify-center text-[9px] font-black uppercase"><span className="bg-[#050505] px-4 text-gray-500">OR USE LEGACY AUTH</span></div>
            </div>

            <Card className="bg-[#161b22] border-[6px] border-black rounded-[3rem] overflow-hidden shadow-2xl border-b-[25px] border-black">
                <div className="bg-black p-6 text-center border-b-[6px] border-blue-600">
                    <Tabs value={authMode} onValueChange={(v: any) => setAuthMode(v)} className="w-full">
                        <TabsList className="grid w-full grid-cols-2 bg-white/5 h-12 p-1 rounded-xl">
                            <TabsTrigger value="login" className="data-[state=active]:bg-blue-600 font-black uppercase text-[10px]">LOGIN</TabsTrigger>
                            <TabsTrigger value="signup" className="data-[state=active]:bg-[#e91e63] font-black uppercase text-[10px]">SIGN UP</TabsTrigger>
                        </TabsList>
                    </Tabs>
                </div>
                <CardContent className="p-8 sm:p-10 space-y-8">
                    <Form {...form}>
                        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                            {authMode === 'signup' && (
                                <FormField control={form.control} name="name" render={({ field }) => (
                                    <FormItem className="text-left">
                                        <FormLabel className="text-[9px] font-black uppercase text-gray-500 ml-1">ADMIN LEGAL NAME</FormLabel>
                                        <FormControl>
                                            <div className="relative">
                                                <UserCircle2 className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-600 w-5 h-5" />
                                                <Input placeholder="FULL NAME" {...field} className="h-14 bg-black/40 border-none rounded-2xl pl-14 font-black italic text-sm text-white" />
                                            </div>
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )} />
                            )}

                            <FormField control={form.control} name="email" render={({ field }) => (
                                <FormItem className="text-left">
                                    <FormLabel className="text-[9px] font-black uppercase text-gray-500 ml-1">MASTER EMAIL NODE</FormLabel>
                                    <FormControl>
                                        <div className="relative">
                                            <Mail className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-600 w-5 h-5" />
                                            <Input placeholder="ADMIN@HUB.APP" {...field} className="h-14 bg-black/40 border-none rounded-2xl pl-14 font-black italic text-sm text-blue-500" />
                                        </div>
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )} />
                            
                            <FormField control={form.control} name="password" render={({ field }) => (
                                <FormItem className="text-left">
                                    <FormLabel className="text-[9px] font-black uppercase text-gray-500 ml-1">SECURITY PIN</FormLabel>
                                    <FormControl>
                                        <div className="relative">
                                            <Lock className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-600 w-5 h-5" />
                                            <Input type="password" placeholder="••••••••" {...field} className="h-14 bg-black/40 border-none rounded-2xl pl-14 font-black tracking-[0.5em] text-lg text-white" />
                                        </div>
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )} />

                            <Button type="submit" disabled={isSubmitting} className={cn(
                                "w-full h-18 text-white font-black uppercase text-base rounded-2xl shadow-xl border-b-10 active:border-b-0 active:translate-y-2 transition-all mt-4",
                                authMode === 'login' ? "bg-blue-600 hover:bg-blue-700 border-blue-950" : "bg-[#e91e63] hover:bg-pink-700 border-pink-950"
                            )}>
                                {isSubmitting ? <Loader2 className="animate-spin mr-3" /> : (authMode === 'login' ? <Zap className="mr-3 w-5 h-5" /> : <UserPlus className="mr-3 w-5 h-5" />)}
                                {authMode === 'login' ? 'AUTHORIZE SESSION' : 'ENROLL AS ADMIN'}
                            </Button>
                        </form>
                    </Form>
                </CardContent>
                <div className="bg-black/40 py-4 text-center border-t border-white/5">
                    <p className="text-[8px] font-black uppercase tracking-[0.4em] text-gray-600 italic">256-BIT NEURAL ENCRYPTION ACTIVE</p>
                </div>
            </Card>
        </div>

        <div className="text-center opacity-30">
            <p className="text-[10px] font-black text-gray-500 uppercase tracking-[1em] italic">SUPREME HUB • ADMIN PROTOCOL</p>
        </div>
      </div>
    </div>
  );
}
