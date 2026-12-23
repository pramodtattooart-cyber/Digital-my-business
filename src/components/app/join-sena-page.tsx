
'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { useAppState } from '@/context/app-state-provider';
import { User, Phone, MapPin, ShieldCheck, Upload, X, Lock, LogIn, UserPlus, Send, Loader2, Zap, CheckCircle2, ShieldAlert, Crown, QrCode, CreditCard, Banknote, Landmark, CheckCircle, PartyPopper, ChevronRight } from 'lucide-react';
import Image from 'next/image';
import placeholderImages from '@/lib/placeholder-images.json';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth, useFirebase, useUser } from '@/firebase';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc, getDoc, serverTimestamp, updateDoc, collection, query, where, getDocs, increment } from 'firebase/firestore';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

// Full Structure Plans
const movementPlans = [
    { id: 'member', name: 'Normal Member (Yuva)', price: 100, level: 'Member', description: 'Join and invite others' },
    { id: 'village', name: 'Village Lead', price: 500, level: 'Village', description: 'Target: 10+ members' },
    { id: 'area', name: 'Area Head', price: 5000, level: 'Area', description: 'Target: 50+ team' },
    { id: 'dist_support', name: 'District Member', price: 2000, level: 'District Support', description: 'Local support' },
    { id: 'dist_pres', name: 'District Head', price: 11000, level: 'District', description: 'Target: 100+ team' },
    { id: 'state_support', name: 'State Committee Member', price: 5000, level: 'State Support', description: 'Event management' },
    { id: 'state_pres', name: 'State Head', price: 21000, level: 'State', description: 'Target: 1,000+ team' },
    { id: 'national_pres', name: 'National Head', price: 50000, level: 'National', description: 'Target: 10,000+ team' },
    { id: 'main_admin', name: 'Main Admin', price: 100000, level: 'National Core', description: 'All India Control' },
];

export default function JoinSenaPage() {
    const { toast } = useToast();
    const { setHomeScreen } = useAppState();
    const { firestore } = useFirebase();
    const auth = useAuth();
    const { user: firebaseUser, isUserLoading } = useUser();
    
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isProcessingPayment, setIsProcessingPayment] = useState(false);
    const [isPaymentVerified, setIsPaymentVerified] = useState(false);
    const [isAccountVerified, setIsAccountVerified] = useState(false);
    const [profilePhoto, setProfilePhoto] = useState<string | null>(null);
    const [paymentScreenshot, setPaymentScreenshot] = useState<string | null>(null);
    const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
    const [selectedPlan, setSelectedPlan] = useState(movementPlans[0]);
    const [isPaymentOpen, setIsPaymentOpen] = useState(false);

    const profileInputRef = useRef<HTMLInputElement>(null);
    const screenshotInputRef = useRef<HTMLInputElement>(null);

    const [formData, setFormData] = useState({
        name: '',
        fatherName: '',
        age: '',
        gender: 'Male',
        mobile: '',
        password: '',
        altMobile: '',
        email: '',
        state: 'Maharashtra',
        district: '',
        tehsil: '',
        village: '',
        address: '',
        idType: 'Aadhaar',
        idNumber: '',
        referralCode: '',
    });

    useEffect(() => {
        const checkMembership = async () => {
            if (firebaseUser && firestore && !isSubmitting && !isAccountVerified) {
                try {
                    const senaDoc = await getDoc(doc(firestore, 'sena_members', firebaseUser.uid));
                    if (senaDoc.exists()) {
                        const data = senaDoc.data();
                        if (data.status === 'Active' || data.status === 'Pending Verification' || data.status === 'Joined') {
                            setHomeScreen('Movement Dashboard');
                        } else if (data.status === 'Payment Required') {
                            setIsAccountVerified(true);
                            setIsPaymentOpen(true);
                        }
                    }
                } catch (e: any) {
                    console.error("Check membership failed:", e);
                }
            }
        };
        if (!isUserLoading) {
            checkMembership();
        }
    }, [firebaseUser, firestore, isUserLoading, setHomeScreen, isSubmitting, isAccountVerified]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSelectChange = (name: string, value: string) => {
        setFormData({ ...formData, [name]: value });
    };

    const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setProfilePhoto(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleScreenshotUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setPaymentScreenshot(reader.result as string);
                setIsPaymentVerified(false);
            };
            reader.readAsDataURL(file);
        }
    };

    const formatMobileToEmail = (mobile: string) => `${mobile}@suprememovement.app`;

    const handleRegisterAndVerify = async (e: React.FormEvent) => {
        e.preventDefault();
        
        if (!formData.name || !formData.mobile || !formData.district || !formData.village) {
            toast({ variant: "destructive", title: "Missing Fields", description: "Please fill all required fields." });
            return;
        }
        if (parseInt(formData.age) < 18) {
            toast({ variant: "destructive", title: "Age Restriction", description: "Minimum age required is 18 years." });
            return;
        }
        if (formData.password.length < 6) {
            toast({ variant: "destructive", title: "Weak Password", description: "Password must be at least 6 characters." });
            return;
        }
        if (!profilePhoto) {
            toast({ variant: "destructive", title: "Profile Photo Required", description: "Please upload your profile photo first." });
            return;
        }

        setIsSubmitting(true);
        try {
            let referrerUid = null;
            if (formData.referralCode && firestore) {
                try {
                    const membersRef = collection(firestore, 'sena_members');
                    const q = query(membersRef, where("referralCode", "==", formData.referralCode.toUpperCase()));
                    const querySnapshot = await getDocs(q);
                    if (!querySnapshot.empty) {
                        referrerUid = querySnapshot.docs[0].id;
                    } else {
                        toast({ variant: "destructive", title: "Invalid Referral", description: "The referral code you entered does not exist. Leave blank if joining directly." });
                        setIsSubmitting(false);
                        return;
                    }
                } catch (lookupError: any) {
                    console.warn("Referral lookup restricted for unauthenticated signup:", lookupError?.code || lookupError?.message);
                }
            }

            const userCredential = await createUserWithEmailAndPassword(
                auth, 
                formatMobileToEmail(formData.mobile), 
                formData.password
            );
            const newUser = userCredential.user;

            if (firestore) {
                const generatedCode = `SUP${formData.mobile.slice(-4)}${Math.floor(10 + Math.random() * 90)}`;
                const memberData = {
                    ...formData,
                    uid: newUser.uid,
                    profilePhoto,
                    role: selectedPlan.name,
                    level: selectedPlan.level,
                    wallet: 0,
                    earnings: 0,
                    teamCount: 0,
                    directJoins: 0,
                    referrerUid: referrerUid,
                    packPrice: selectedPlan.price,
                    idCardNumber: `SUP-2026-${Math.floor(1000 + Math.random() * 9000)}`,
                    createdAt: serverTimestamp(),
                    status: 'Payment Required', 
                    referralCode: generatedCode.toUpperCase()
                };
                const { password, ...safeData } = memberData;
                const memberDocRef = doc(firestore, 'sena_members', newUser.uid);
                
                await setDoc(memberDocRef, safeData);

                if (referrerUid) {
                    try {
                        const referrerDocRef = doc(firestore, 'sena_members', referrerUid);
                        await updateDoc(referrerDocRef, {
                            directJoins: increment(1),
                            teamCount: increment(1)
                        });
                    } catch (refUpdateError: any) {
                        console.warn("Referrer counter update skipped due to rules:", refUpdateError?.code || refUpdateError?.message);
                    }
                }
            }

            setIsAccountVerified(true);
            setIsPaymentOpen(true);
            toast({ title: "Account Created!", description: "Verify your payment to activate official ID." });
        } catch (error: any) {
            console.error("Registration Error:", error);
            if (error.code === 'auth/email-already-in-use') {
                toast({ variant: "destructive", title: "Existing User", description: "This mobile is already registered. Please Login." });
                setAuthMode('login');
            } else {
                toast({ variant: "destructive", title: "Error", description: error.message || "Failed to create account." });
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleFinalizeJoining = () => {
        if (!isPaymentVerified || !firebaseUser || !firestore) return;

        setIsSubmitting(true);
        const memberRef = doc(firestore, 'sena_members', firebaseUser.uid);
        const updateData = {
            status: 'Pending Verification',
            paymentScreenshot: paymentScreenshot,
            paidAt: serverTimestamp()
        };

        updateDoc(memberRef, updateData)
            .then(() => {
                toast({ title: "Welcome to the Movement!", description: "Account activated successfully ✅" });
                setIsPaymentOpen(false);
                setHomeScreen('Movement Dashboard');
            })
            .catch(async (error) => {
                console.error("Sena member activation update error:", error);
                errorEmitter.emit('permission-error', new FirestorePermissionError({
                    path: memberRef.path,
                    operation: 'update',
                    requestResourceData: updateData,
                }));
            })
            .finally(() => {
                setIsSubmitting(false);
            });
    };

    const simulatePayment = () => {
        setIsProcessingPayment(true);
        setTimeout(() => {
            setIsProcessingPayment(false);
            setIsPaymentVerified(true);
            toast({ title: "Payment Recorded!", description: "Verification mark added successfully." });
        }, 1500);
    };

    const handleSkipPayment = () => {
        setIsPaymentOpen(false);
        setHomeScreen('Movement Dashboard');
        toast({ title: "Welcome!", description: "You can complete your payment later from the dashboard." });
    };

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.mobile || !formData.password) {
            toast({ variant: "destructive", title: "Missing Fields", description: "Please enter mobile and password." });
            return;
        }

        setIsSubmitting(true);
        try {
            await signInWithEmailAndPassword(auth, formatMobileToEmail(formData.mobile), formData.password);
            toast({ title: "Welcome Back!", description: "Logged in successfully." });
        } catch (error: any) {
            console.error("Sena member login error:", error);
            toast({ variant: "destructive", title: "Login Failed", description: "Invalid mobile number or password." });
        } finally {
            setIsSubmitting(false);
        }
    };

    const supremeLogo = placeholderImages.logos[0].src;

    return (
        <div className="h-full bg-[#0d1117] text-white">
            <ScrollArea className="h-full">
                <div className="p-4 sm:p-8 max-w-5xl mx-auto space-y-8 pb-20">
                    
                    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#FF8C00] via-[#FFCC33] to-[#FF8C00] p-1 shadow-[0_0_50px_rgba(255,140,0,0.3)]">
                        <div className="bg-[#161b22] rounded-[22px] p-6 sm:p-10 flex flex-col items-center text-center space-y-6">
                            <div className="relative group">
                                <div className="absolute inset-0 bg-white blur-xl opacity-20 group-hover:opacity-40 transition-opacity rounded-full animate-pulse"></div>
                                <div className="relative w-32 h-32 rounded-full border-4 border-[#FF8C00] p-1 bg-white shadow-2xl overflow-hidden">
                                    <Image src={supremeLogo} alt="Logo" width={128} height={128} className="rounded-full object-cover scale-110" unoptimized />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <h1 className="text-4xl sm:text-6xl font-black text-[#FF8C00] uppercase italic tracking-tighter drop-shadow-lg">
                                    Supreme Movement
                                </h1>
                                <p className="text-gray-400 font-bold tracking-[0.3em] uppercase text-xs sm:text-sm">
                                    Dharma • Nation • Youth Power
                                </p>
                            </div>
                        </div>
                    </div>

                    <Tabs value={authMode} className="w-full" onValueChange={(v) => setAuthMode(v as any)}>
                        <TabsList className="grid w-full grid-cols-2 bg-[#161b22] border border-[#30363d] h-14 p-1 rounded-xl">
                            <TabsTrigger value="register" className="data-[state=active]:bg-[#FF8C00] data-[state=active]:text-black font-black uppercase tracking-widest text-xs">
                                <UserPlus className="mr-2 w-4 h-4" /> Create Account
                            </TabsTrigger>
                            <TabsTrigger value="login" className="data-[state=active]:bg-[#FF8C00] data-[state=active]:text-black font-black uppercase tracking-widest text-xs">
                                <LogIn className="mr-2 w-4 h-4" /> Member Login
                            </TabsTrigger>
                        </TabsList>

                        <TabsContent value="register" className="mt-8">
                            <form onSubmit={handleRegisterAndVerify} className="space-y-8">
                                
                                <Card className="bg-[#161b22] border-[#30363d] shadow-2xl rounded-2xl overflow-hidden border-t-4 border-t-[#FF8C00]">
                                    <CardHeader>
                                        <CardTitle className="text-xl text-[#FF8C00] flex items-center gap-2 uppercase italic font-black">
                                            <ShieldAlert className="w-5 h-5" /> Choose Your Post
                                        </CardTitle>
                                        <CardDescription className="text-gray-500 font-bold">Select your responsibility level.</CardDescription>
                                    </CardHeader>
                                    <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                        {movementPlans.map((plan) => (
                                            <div 
                                                key={plan.id}
                                                onClick={() => setSelectedPlan(plan)}
                                                className={cn(
                                                    "cursor-pointer p-4 rounded-xl border-2 transition-all flex flex-col gap-1 relative overflow-hidden h-full",
                                                    selectedPlan.id === plan.id 
                                                        ? "border-[#FF8C00] bg-[#FF8C00]/10 shadow-[0_0_15px_rgba(255,140,0,0.3)]" 
                                                        : "border-[#30363d] bg-[#0d1117] hover:border-gray-600"
                                                )}
                                            >
                                                <div className="flex justify-between items-start relative z-10">
                                                    <span className={cn(
                                                        "font-black italic uppercase text-xs leading-tight mb-1",
                                                        selectedPlan.id === plan.id ? "text-[#FF8C00]" : "text-gray-300"
                                                    )}>{plan.name}</span>
                                                    {plan.id.includes('national') || plan.id.includes('admin') ? <Crown className="w-4 h-4 text-yellow-500" /> : null}
                                                </div>
                                                <div className="flex justify-between items-center mt-auto">
                                                    <span className="text-[10px] text-gray-500 font-bold uppercase">{plan.level}</span>
                                                    <span className="text-[#FF8C00] font-black">₹{plan.price}</span>
                                                </div>
                                                {selectedPlan.id === plan.id && <div className="absolute top-0 right-0 p-1"><CheckCircle2 className="w-4 h-4 text-[#FF8C00]" /></div>}
                                            </div>
                                        ))}
                                    </CardContent>
                                </Card>

                                <Card className="bg-[#161b22] border-[#30363d] shadow-2xl rounded-2xl overflow-hidden border-t-4 border-t-[#FF8C00]">
                                    <CardHeader><CardTitle className="text-xl text-[#FF8C00] flex items-center gap-2 uppercase italic font-black"><User className="w-5 h-5" /> Yuva Details</CardTitle></CardHeader>
                                    <CardContent className="space-y-6">
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                            <div className="space-y-2">
                                                <Label className="text-gray-400 font-bold uppercase text-[10px] tracking-widest">Full Name*</Label>
                                                <Input name="name" value={formData.name} onChange={handleChange} className="bg-[#0d1117] border-[#30363d] h-12 focus:border-[#FF8C00] text-white" placeholder="Enter Full Name" required />
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="text-gray-400 font-bold uppercase text-[10px] tracking-widest">Father's Name</Label>
                                                <Input name="fatherName" value={formData.fatherName} onChange={handleChange} className="bg-[#0d1117] border-[#30363d] h-12 text-white" placeholder="Guardian name" />
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="text-gray-400 font-bold uppercase text-[10px] tracking-widest">Age* (18+)</Label>
                                                <Input type="number" name="age" value={formData.age} onChange={handleChange} className="bg-[#0d1117] border-[#30363d] h-12 text-white" placeholder="Min 18" required />
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="text-gray-400 font-bold uppercase text-[10px] tracking-widest">Gender*</Label>
                                                <Select value={formData.gender} onValueChange={(v) => handleSelectChange('gender', v)}>
                                                    <SelectTrigger className="bg-[#0d1117] border-[#30363d] h-12 text-white"><SelectValue /></SelectTrigger>
                                                    <SelectContent className="bg-[#161b22] border-[#30363d] text-white">
                                                        <SelectItem value="Male">Male</SelectItem>
                                                        <SelectItem value="Female">Female</SelectItem>
                                                        <SelectItem value="Other">Other</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>

                                <Card className="bg-[#161b22] border-[#30363d] shadow-2xl rounded-2xl overflow-hidden border-t-4 border-t-[#FF8C00]">
                                    <CardHeader><CardTitle className="text-xl text-[#FF8C00] flex items-center gap-2 uppercase italic font-black"><Lock className="w-5 h-5" /> Security Credentials</CardTitle></CardHeader>
                                    <CardContent className="space-y-6">
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                            <div className="space-y-2">
                                                <Label className="text-gray-400 font-bold uppercase text-[10px] tracking-widest">Mobile Number*</Label>
                                                <Input type="tel" name="mobile" value={formData.mobile} onChange={handleChange} className="bg-[#0d1117] border-[#30363d] h-12 text-white" placeholder="Enter 10 digits" required />
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="text-gray-400 font-bold uppercase text-[10px] tracking-widest">Create PIN / Password*</Label>
                                                <Input type="password" name="password" value={formData.password} onChange={handleChange} className="bg-[#0d1117] border-[#30363d] h-12 text-white" placeholder="Security Password" required />
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>

                                <Card className="bg-[#161b22] border-[#30363d] shadow-2xl rounded-2xl overflow-hidden border-t-4 border-t-[#FF8C00]">
                                    <CardHeader><CardTitle className="text-xl text-[#FF8C00] flex items-center gap-2 uppercase italic font-black"><MapPin className="w-5 h-5" /> Location & Network</CardTitle></CardHeader>
                                    <CardContent className="space-y-6">
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                            <div className="space-y-2"><Label className="text-gray-400 font-bold uppercase text-[10px] tracking-widest">District*</Label><Input name="district" value={formData.district} onChange={handleChange} className="bg-[#0d1117] border-[#30363d] h-12 text-white" placeholder="Zila" required /></div>
                                            <div className="space-y-2"><Label className="text-gray-400 font-bold uppercase text-[10px] tracking-widest">Village / Area*</Label><Input name="village" value={formData.village} onChange={handleChange} className="bg-[#0d1117] border-[#30363d] h-12 text-white" placeholder="Gaon / Shehar" required /></div>
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-gray-400 font-bold uppercase text-[10px] tracking-widest">Referral Code (Optional - Leave blank for Direct Admin)</Label>
                                            <Input name="referralCode" value={formData.referralCode} onChange={handleChange} className="bg-[#0d1117] border-[#30363d] h-12 border-orange-500/30 text-orange-500 font-bold placeholder:text-gray-700" placeholder="ENTER REFERRAL CODE" />
                                        </div>
                                    </CardContent>
                                </Card>

                                <Card className="bg-[#161b22] border-[#30363d] shadow-2xl rounded-2xl overflow-hidden border-t-4 border-t-[#FF8C00]">
                                    <CardHeader><CardTitle className="text-xl text-[#FF8C00] flex items-center gap-2 uppercase italic font-black"><ShieldCheck className="w-5 h-5" /> Identity Verification</CardTitle></CardHeader>
                                    <CardContent className="flex flex-col sm:flex-row gap-8 items-center">
                                        <div className="flex flex-col items-center gap-4">
                                            <div className="relative w-32 h-32 rounded-2xl overflow-hidden border-2 border-[#FF8C00] shadow-xl bg-[#0d1117] flex items-center justify-center group cursor-pointer" onClick={() => profileInputRef.current?.click()}>
                                                {profilePhoto ? <Image src={profilePhoto} alt="Preview" fill className="object-cover" unoptimized /> : <User className="w-12 h-12 text-gray-700" />}
                                                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"><Upload className="w-6 h-6 text-white" /></div>
                                            </div>
                                            <Label className="text-gray-400 font-bold uppercase text-[9px] tracking-widest">Upload Profile Photo*</Label>
                                            <input ref={profileInputRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
                                        </div>
                                        <div className="flex-1 space-y-4 w-full">
                                            <div className="space-y-2">
                                                <Label className="text-gray-400 font-bold uppercase text-[10px] tracking-widest">ID Card Number*</Label>
                                                <Input name="idNumber" value={formData.idNumber} onChange={handleChange} className="bg-[#0d1117] border-[#30363d] h-12 text-white" placeholder="ID Number" required />
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>

                                <div className="space-y-4">
                                    <Button 
                                        type="submit" 
                                        className="w-full bg-[#FF8C00] hover:bg-[#FFCC33] text-black font-black text-2xl py-10 rounded-2xl transition-all shadow-[0_10px_30px_rgba(255,140,0,0.4)] transform hover:scale-[1.02] active:scale-95"
                                        disabled={isSubmitting}
                                    >
                                        {isSubmitting ? <Loader2 className="w-8 h-8 animate-spin" /> : "VERIFY & CREATE ACCOUNT"}
                                        <Zap className="ml-3 w-6 h-6" />
                                    </Button>
                                    <p className="text-center text-gray-500 text-[10px] font-bold uppercase tracking-widest">"Victory of Truth • United for Growth"</p>
                                </div>
                            </form>
                        </TabsContent>

                        <TabsContent value="login" className="mt-8">
                            <Card className="bg-[#161b22] border-[#30363d] shadow-2xl rounded-2xl overflow-hidden border-t-4 border-t-[#FF8C00]">
                                <CardHeader className="text-center pb-2"><CardTitle className="text-2xl font-black text-[#FF8C00] italic uppercase">Member Login</CardTitle></CardHeader>
                                <CardContent className="space-y-6 pt-6">
                                    <div className="space-y-4">
                                        <div className="space-y-2">
                                            <Label className="text-gray-400 font-bold uppercase text-[10px] tracking-widest">Mobile Number</Label>
                                            <Input name="mobile" value={formData.mobile} onChange={handleChange} className="bg-[#0d1117] border-[#30363d] h-14 text-xl font-bold text-white" placeholder="98XXXXXXXX" required />
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-gray-400 font-bold uppercase text-[10px] tracking-widest">Password PIN</Label>
                                            <Input type="password" name="password" value={formData.password} onChange={handleChange} className="bg-[#0d1117] border-[#30363d] h-14 text-xl text-white" placeholder="••••••••" required />
                                        </div>
                                    </div>
                                    <Button onClick={handleLogin} className="w-full bg-[#FF8C00] hover:bg-[#FFCC33] text-black font-black text-xl h-16 rounded-xl transition-all shadow-xl active:scale-95" disabled={isSubmitting}>
                                        {isSubmitting ? <Loader2 className="w-6 h-6 animate-spin" /> : "ENTER DASHBOARD"}
                                    </Button>
                                </CardContent>
                            </Card>
                        </TabsContent>
                    </Tabs>
                </div>
            </ScrollArea>

            <Dialog open={isPaymentOpen} onOpenChange={(open) => !open && !isPaymentVerified ? toast({title: "Payment Pending", description: "Please complete payment later."}) : setIsPaymentOpen(open)}>
                <DialogContent className="bg-[#161b22] border-[#30363d] text-white sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle className="text-2xl font-black text-[#FF8C00] italic uppercase">Complete Registration</DialogTitle>
                        <DialogDescription className="text-gray-400">
                            Account verified! Now pay <span className="text-white font-bold">₹{selectedPlan.price}</span> to join as <span className="text-white font-bold">{selectedPlan.name}</span>.
                        </DialogDescription>
                    </DialogHeader>
                    
                    {!isPaymentVerified ? (
                        <Tabs defaultValue="upi" className="w-full mt-4">
                            <TabsList className="grid w-full grid-cols-2 bg-[#0d1117] border border-[#30363d]">
                                <TabsTrigger value="upi" className="data-[state=active]:bg-[#FF8C00] data-[state=active]:text-black font-bold uppercase text-[10px]"><QrCode className="mr-2 w-4 h-4" /> Scanner (UPI)</TabsTrigger>
                                <TabsTrigger value="gateway" className="data-[state=active]:bg-[#FF8C00] data-[state=active]:text-black font-bold uppercase text-[10px]"><CreditCard className="mr-2 w-4 h-4" /> Gateway</TabsTrigger>
                            </TabsList>

                            <TabsContent value="upi" className="space-y-6 pt-6">
                                <div className="flex flex-col items-center gap-4 bg-white p-6 rounded-2xl text-center">
                                    <p className="text-black font-black text-xs uppercase tracking-widest">Scan & Pay ₹{selectedPlan.price}</p>
                                    <Image src="https://placehold.co/400x400?text=Scan+To+Join" alt="Payment QR" width={200} height={200} className="rounded-lg shadow-inner" unoptimized />
                                    <div className="flex items-center gap-2 px-4 py-2 border-2 border-dashed border-gray-300 rounded-lg"><span className="text-black font-bold text-xs">UPI ID: supreme@bank</span></div>
                                </div>
                                <div className="space-y-3">
                                    <Label className="text-gray-400 font-bold uppercase text-[10px] tracking-widest block text-center">Upload Screenshot*</Label>
                                    <div className="relative w-full h-32 rounded-xl border-2 border-dashed border-[#30363d] bg-[#0d1117] flex items-center justify-center cursor-pointer" onClick={() => screenshotInputRef.current?.click()}>
                                        {paymentScreenshot ? <Image src={paymentScreenshot} alt="Receipt" fill className="object-contain" unoptimized /> : <div className="flex flex-col items-center gap-2 text-gray-500"><Upload className="w-8 h-8" /><span className="text-[10px] font-bold">CLICK TO UPLOAD</span></div>}
                                    </div>
                                    <input ref={screenshotInputRef} type="file" accept="image/*" className="hidden" onChange={handleScreenshotUpload} />
                                </div>
                            </TabsContent>

                            <div className="mt-6 flex flex-col gap-3">
                                <Button onClick={simulatePayment} className="w-full bg-[#FF8C00] hover:bg-[#FFCC33] text-black font-black text-xl py-8 rounded-xl shadow-lg transition-all" disabled={isProcessingPayment || (!paymentScreenshot && authMode === 'register')}>
                                    {isProcessingPayment ? <Loader2 className="w-6 h-6 animate-spin" /> : "PAY NOW & JOIN"}
                                </Button>
                                <Button onClick={handleSkipPayment} variant="ghost" className="text-gray-500 hover:text-white font-bold uppercase tracking-widest text-[10px]">
                                    Skip for now & Pay later <ChevronRight className="ml-1 w-3 h-3" />
                                </Button>
                            </div>
                        </Tabs>
                    ) : (
                        <div className="flex flex-col items-center py-10 space-y-6 animate-in zoom-in duration-500">
                            <div className="relative">
                                <CheckCircle className="w-24 h-24 text-green-500" />
                                <div className="absolute -inset-4 bg-green-500 blur-2xl opacity-20 rounded-full animate-pulse"></div>
                            </div>
                            <div className="text-center space-y-2">
                                <h3 className="text-2xl font-black text-white uppercase italic">Payment Successful!</h3>
                                <p className="text-gray-400 font-bold text-sm uppercase tracking-widest">You are now a registered member ✅</p>
                            </div>
                            <Button onClick={handleFinalizeJoining} className="w-full bg-green-600 hover:bg-green-700 text-white font-black text-xl py-8 rounded-xl shadow-xl transition-all" disabled={isSubmitting}>
                                {isSubmitting ? <Loader2 className="w-8 h-8 animate-spin" /> : "ENTER DASHBOARD"}
                                <PartyPopper className="ml-3 w-6 h-6" />
                            </Button>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}
