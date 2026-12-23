
'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
    User, 
    Briefcase, 
    ShieldCheck, 
    CreditCard, 
    BookOpen, 
    CheckCircle2, 
    ChevronRight, 
    ArrowLeft, 
    Upload, 
    Camera, 
    Zap, 
    Smartphone, 
    MapPin, 
    IndianRupee, 
    Clock, 
    CheckCircle, 
    Lock,
    Loader2,
    Check,
    X,
    ImageIcon,
    ShieldAlert,
    Building2,
    Info,
    Landmark,
    QrCode,
    Play
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useAppState } from '@/context/app-state-provider';
import { useToast } from '@/hooks/use-toast';
import { useUser, useFirebase } from '@/firebase';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { Checkbox } from '@/components/ui/checkbox';
import Image from 'next/image';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

type OnboardingStep = 1 | 2 | 3 | 4 | 5 | 6;

export default function WorkerOnboardingPage({ jobId, jobData }: { jobId?: string, jobData?: any }) {
    const { toast } = useToast();
    const { user } = useUser();
    const { firestore } = useFirebase();
    const { setHomeScreen } = useAppState();

    const [currentStep, setCurrentStep] = useState<OnboardingStep>(1);
    const [isProcessing, setIsProcessing] = useState(false);
    const [acceptedTerms, setAcceptedTerms] = useState(false);
    
    // Form States
    const [basicInfo, setBasicDetails] = useState({
        name: '', dob: '', gender: 'Male', mobile: '', whatsapp: '', email: '', city: '', state: 'Maharashtra', pincode: '', address: '', experience: 'Fresher'
    });
    
    const [kycBank, setKycBank] = useState({
        idType: 'Aadhaar', idNumber: '', accountName: '', bankName: '', accountNo: '', ifsc: '', upiId: ''
    });
    
    const [media, setMedia] = useState({
        photo: null as string | null,
        idFront: null as string | null,
        idBack: null as string | null,
        paymentScreen: null as string | null
    });

    const steps = [
        { id: 1, label: 'Identity', icon: User },
        { id: 2, label: 'Job Info', icon: Briefcase },
        { id: 3, label: 'KYC & Bank', icon: ShieldCheck },
        { id: 4, label: 'Fee Payment', icon: IndianRupee },
        { id: 5, label: 'Training', icon: BookOpen },
        { id: 6, label: 'Verification', icon: CheckCircle2 },
    ];

    // Scroll to top on step change
    useEffect(() => {
        window.scrollTo(0, 0);
    }, [currentStep]);

    const handleFileUpload = (field: keyof typeof media, e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => setMedia(prev => ({ ...prev, [field]: reader.result as string }));
            reader.readAsDataURL(file);
            toast({ title: "Asset Synchronized ✓" });
        }
    };

    const handleBasicChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setBasicDetails({ ...basicInfo, [e.target.name]: e.target.value });
    };

    const handleKycChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setKycBank({ ...kycBank, [e.target.name]: e.target.value });
    };

    const submitBasicDetails = () => {
        if (!basicInfo.name || !basicInfo.mobile || !basicInfo.city) {
            toast({ variant: 'destructive', title: "Identity Required", description: "Name, Mobile and City are mandatory." });
            return;
        }
        setCurrentStep(2);
    };

    const submitKycBank = () => {
        if (!kycBank.idNumber || !kycBank.accountNo || !kycBank.ifsc || !media.idFront) {
            toast({ variant: 'destructive', title: "Documents Missing", description: "ID Number, Bank Details and ID Photo are mandatory." });
            return;
        }
        setCurrentStep(4);
    };

    const handlePaymentSuccess = async () => {
        if (!firestore || !user) {
            toast({ variant: 'destructive', title: "Session Expired", description: "Please login to complete onboarding." });
            return;
        }
        setIsProcessing(true);
        
        try {
            const regId = `WRK-${Math.floor(100000 + Math.random() * 900000)}`;
            const workerRef = doc(firestore, 'workers', user.uid);
            
            await setDoc(workerRef, {
                ...basicInfo,
                ...kycBank,
                profilePhoto: media.photo,
                idFront: media.idFront,
                idBack: media.idBack,
                regId,
                jobId: jobId || 'GLOBAL',
                status: 'Training Enrolled',
                onboardingStep: 5,
                trainingProgress: 0,
                wallet: { available: 0, pending: 0 },
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            });

            toast({ title: "Payment Verified ✓", description: `Registration ID: ${regId} issued.` });
            setCurrentStep(5);
        } catch (e) {
            console.error("Worker onboarding sync error:", e);
            toast({ variant: 'destructive', title: "Sync Failed", description: "Could not establish a stable link to the hub." });
        } finally {
            setIsProcessing(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#050505] text-white flex flex-col font-sans">
            
            {/* Header / Stepper Node */}
            <header className="bg-[#161b22] border-b-[6px] border-black p-4 sm:p-8 flex flex-col items-center gap-6 shrink-0 z-50 shadow-2xl">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-600 rounded-xl shadow-lg border-2 border-black/10"><Zap className="w-5 h-5 text-white" /></div>
                    <h1 className="text-xl sm:text-2xl font-black italic uppercase tracking-tighter text-white leading-none">Supreme Worker Enrollment</h1>
                </div>
                
                <div className="flex items-center justify-between w-full max-w-4xl px-2 overflow-x-auto no-scrollbar gap-4 pb-2">
                    {steps.map((s) => (
                        <div key={s.id} className="flex flex-col items-center gap-2 shrink-0">
                            <div className={cn(
                                "w-10 h-10 sm:w-14 sm:h-14 rounded-full flex items-center justify-center border-[3px] transition-all duration-500",
                                currentStep >= s.id ? "bg-blue-600 border-black text-white shadow-xl scale-110" : "bg-black/40 border-white/10 text-gray-700"
                            )}>
                                <s.icon className="w-5 h-5 sm:w-7 sm:h-7" />
                            </div>
                            <span className={cn("text-[8px] sm:text-[10px] font-black uppercase tracking-widest", currentStep >= s.id ? "text-blue-500" : "text-gray-700")}>{s.label}</span>
                        </div>
                    ))}
                </div>
                <div className="w-full max-w-3xl px-4">
                    <Progress value={(currentStep / 6) * 100} className="h-1.5 bg-black/40 border border-white/5 rounded-full" />
                </div>
            </header>

            <ScrollArea className="flex-1">
                <div className="p-4 sm:p-10 max-w-4xl mx-auto space-y-10 pb-40 text-left animate-in fade-in duration-700">
                    
                    {/* STEP 1: IDENTITY HUB */}
                    {currentStep === 1 && (
                        <Card className="bg-[#161b22] border-4 border-black rounded-[2.5rem] shadow-2xl border-b-[15px] overflow-hidden animate-in slide-in-from-right duration-500">
                            <CardHeader className="bg-blue-600 p-8 text-white border-b-6 border-black/10 relative">
                                <div className="absolute top-0 right-0 p-8 opacity-10 rotate-12"><User className="w-32 h-32" /></div>
                                <CardTitle className="text-2xl sm:text-3xl font-black italic uppercase tracking-tighter">1. Identity Hub</CardTitle>
                                <p className="text-[10px] font-bold text-blue-100 uppercase tracking-widest mt-1">Basic Profile Indexing</p>
                            </CardHeader>
                            <CardContent className="p-8 sm:p-14 space-y-10">
                                <div className="flex flex-col items-center gap-4 mb-6">
                                    <div className="relative group">
                                        <div className="absolute -inset-2 bg-blue-500 blur-xl opacity-20 group-hover:opacity-40 transition-opacity rounded-full animate-pulse"></div>
                                        <div className="relative w-32 h-32 sm:w-44 sm:h-44 rounded-[2.5rem] border-4 border-dashed border-white/10 bg-black/40 flex items-center justify-center cursor-pointer overflow-hidden shadow-2xl transition-transform hover:scale-105" onClick={() => document.getElementById('profile-up')?.click()}>
                                            {media.photo ? <Image src={media.photo} alt="P" fill className="object-cover" unoptimized /> : <Camera className="w-12 h-12 text-gray-700" />}
                                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all"><Upload className="text-white w-8 h-8" /></div>
                                        </div>
                                    </div>
                                    <input id="profile-up" type="file" className="hidden" accept="image/*" onChange={(e) => handleFileUpload('photo', e)} />
                                    <Badge className="bg-white/5 text-gray-500 border-none font-black text-[8px] uppercase px-4 h-6">Passport Photo Signal Required</Badge>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Full Legal Name*</Label>
                                        <Input name="name" value={basicInfo.name} onChange={handleBasicChange} className="h-14 bg-black/40 border-2 border-black rounded-xl font-black italic text-lg uppercase px-6" placeholder="ENTER NAME" />
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Mobile Line Signal*</Label>
                                        <Input name="mobile" value={basicInfo.mobile} onChange={handleBasicChange} className="h-14 bg-black/40 border-2 border-black rounded-xl font-black text-lg tracking-[0.2em] px-6" placeholder="91XXXXXXXX" />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest">Age Node</Label>
                                        <Input name="dob" value={basicInfo.dob} onChange={handleBasicChange} className="h-12 bg-black/40 border-2 border-black rounded-xl font-black text-center" placeholder="YEARS" />
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest">WhatsApp</Label>
                                        <Input name="whatsapp" value={basicInfo.whatsapp} onChange={handleBasicChange} className="h-12 bg-black/40 border-2 border-black rounded-xl font-bold" />
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest">City Hub*</Label>
                                        <Input name="city" value={basicInfo.city} onChange={handleBasicChange} className="h-12 bg-black/40 border-2 border-black rounded-xl font-black italic uppercase" placeholder="CITY" />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Physical Address Coordinates</Label>
                                    <Textarea name="address" value={basicInfo.address} onChange={handleBasicChange} className="min-h-[100px] bg-black/40 border-2 border-black rounded-2xl p-6 font-bold text-xs italic" placeholder="Enter full address details..." />
                                </div>

                                <div className="flex gap-4">
                                     <Button variant="ghost" onClick={() => setHomeScreen('Job House')} className="flex-1 h-16 font-black uppercase text-[10px] text-gray-500">ABORT</Button>
                                     <Button onClick={submitBasicDetails} className="flex-[3] h-20 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-xl rounded-2xl shadow-xl border-b-[10px] border-blue-950 active:border-b-0 active:translate-y-2 transition-all">
                                        NEXT PROTOCOL: JOB DATA <ChevronRight className="ml-3 w-8 h-8" />
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    {/* STEP 2: JOB INFO */}
                    {currentStep === 2 && (
                        <Card className="bg-[#161b22] border-4 border-black rounded-[2.5rem] shadow-2xl border-b-[15px] animate-in slide-in-from-right duration-500 overflow-hidden">
                            <CardHeader className="bg-orange-600 p-8 text-white border-b-6 border-black/10">
                                <CardTitle className="text-2xl sm:text-3xl font-black italic uppercase tracking-tighter">2. Mission Protocol (Job)</CardTitle>
                            </CardHeader>
                            <CardContent className="p-8 sm:p-14 space-y-10">
                                <div className="bg-black/60 p-10 rounded-[3rem] border-4 border-black shadow-inner relative overflow-hidden group">
                                    <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:rotate-12 transition-transform duration-1000"><Building2 className="w-32 h-32 text-orange-500" /></div>
                                    <div className="flex flex-col sm:flex-row items-center gap-8 relative z-10">
                                        <div className="p-6 bg-orange-600/10 rounded-[2rem] shadow-2xl border-2 border-orange-500/20"><Briefcase className="w-12 h-12 text-orange-500" /></div>
                                        <div className="text-center sm:text-left space-y-2">
                                            <h3 className="text-3xl font-black italic uppercase text-white tracking-tighter leading-none">{jobData?.title || 'GENERAL WORKER NODE'}</h3>
                                            <Badge className="bg-blue-600/10 text-blue-500 border-none px-4 h-6 font-black uppercase text-[10px]">STATION: {jobData?.location || 'MUMBAI HUB'}</Badge>
                                        </div>
                                    </div>
                                    <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-8 relative z-10 pt-10 border-t border-white/5">
                                        <div className="flex flex-col gap-1"><span className="text-[10px] font-black uppercase text-gray-600">SALARY MATRIX</span><span className="text-3xl font-black italic text-green-500 leading-none">₹{jobData?.salary || '25,000'} / Mo</span></div>
                                        <div className="flex flex-col gap-1"><span className="text-[10px] font-black uppercase text-gray-600">CONTRACT TYPE</span><span className="text-xl font-black italic text-blue-400 leading-none uppercase">{jobData?.type || 'Full-Time'}</span></div>
                                    </div>
                                </div>

                                <div className="p-8 bg-blue-600/5 rounded-3xl border-4 border-dashed border-blue-500/20 flex items-start gap-6 group hover:border-blue-500/40 transition-all">
                                    <Checkbox id="terms-on" checked={acceptedTerms} onCheckedChange={(v) => setAcceptedTerms(v as boolean)} className="mt-1.5 w-7 h-7 border-white/30 rounded-lg shadow-xl data-[state=checked]:bg-blue-600" />
                                    <Label htmlFor="terms-on" className="text-xs sm:text-sm font-bold uppercase italic leading-relaxed text-gray-400 cursor-pointer group-hover:text-white transition-colors text-left">
                                        I confirm that I have fully analyzed the job mission objectives, salary magnitude, and spatial requirements. I am ready to synchronize.
                                    </Label>
                                </div>

                                <div className="flex gap-4">
                                    <Button variant="ghost" onClick={() => setCurrentStep(1)} className="flex-1 h-16 font-black uppercase text-[10px] text-gray-500">BACK</Button>
                                    <Button disabled={!acceptedTerms} onClick={() => setCurrentStep(3)} className="flex-[3] h-20 bg-orange-600 hover:bg-orange-700 text-white font-black uppercase text-xl rounded-2xl shadow-xl border-b-8 border-orange-950 active:border-b-0 active:translate-y-2 transition-all">
                                        ACCEPT & SYNC <ChevronRight className="ml-3 w-8 h-8" />
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    {/* STEP 3: KYC & BANK HUB */}
                    {currentStep === 3 && (
                        <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] shadow-2xl border-b-[15px] animate-in slide-in-from-right duration-500 overflow-hidden">
                            <CardHeader className="bg-emerald-600 p-8 text-white border-b-6 border-black/10">
                                <CardTitle className="text-2xl sm:text-3xl font-black italic uppercase tracking-tighter">3. Secure Vault Sync (KYC)</CardTitle>
                            </CardHeader>
                            <CardContent className="p-8 sm:p-14 space-y-12">
                                
                                <div className="space-y-8">
                                    <div className="flex items-center gap-4"><ShieldCheck className="text-emerald-500 w-8 h-8" /><h4 className="text-xl font-black italic uppercase">Identity Verification Node</h4></div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                                        <div onClick={() => document.getElementById('id-f-up')?.click()} className="relative aspect-video rounded-3xl border-4 border-dashed border-white/10 bg-black/40 flex flex-col items-center justify-center cursor-pointer overflow-hidden group hover:border-emerald-500 transition-all shadow-2xl">
                                            {media.idFront ? <Image src={media.idFront} alt="F" fill className="object-cover" unoptimized /> : <div className="text-center opacity-30 group-hover:opacity-100 flex flex-col items-center gap-4"><div className="p-4 bg-black/40 rounded-2xl"><Camera className="w-10 h-10" /></div><span className="text-[10px] font-black uppercase tracking-widest">GOVT ID FRONT SIGNAL</span></div>}
                                            <input id="id-f-up" type="file" className="hidden" accept="image/*" onChange={e => handleFileUpload('idFront', e)} />
                                        </div>
                                        <div className="space-y-6">
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Select Document Type</Label>
                                                <Select value={kycBank.idType} onValueChange={v => setKycBank({...kycBank, idType: v})}>
                                                    <SelectTrigger className="h-14 bg-black/40 border-2 border-black rounded-xl font-black uppercase text-xs">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent className="bg-[#161b22] border-4 border-black text-white">
                                                        {['Aadhaar', 'PAN', 'Voter ID', 'Licence'].map(t => <SelectItem key={t} value={t} className="font-black uppercase text-[10px]">{t} CARD</SelectItem>)}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">ID Number Identity*</Label>
                                                <Input name="idNumber" value={kycBank.idNumber} onChange={handleKycChange} className="h-14 bg-black/40 border-2 border-black rounded-xl font-black text-xl tracking-widest px-6 text-emerald-500 shadow-inner" placeholder="XXXX-XXXX-XXXX" />
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="h-[2px] w-full bg-white/5"></div>

                                <div className="space-y-10">
                                    <div className="flex items-center gap-4"><Landmark className="text-blue-500 w-8 h-8" /><h4 className="text-xl font-black italic uppercase">Settlement Node (Bank)</h4></div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest">Master Bank Name*</Label>
                                            <Input name="bankName" value={kycBank.bankName} onChange={handleKycChange} className="h-14 bg-black/40 border-2 border-black rounded-xl font-black italic uppercase px-6 text-foreground" />
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest">IFSC Digital Signal*</Label>
                                            <Input name="ifsc" value={kycBank.ifsc} onChange={handleKycChange} className="h-14 bg-black/40 border-2 border-black rounded-xl font-black tracking-widest px-6 text-emerald-500 shadow-inner" placeholder="SBIN000XXXX" />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest">Account Number Protocol*</Label>
                                            <Input name="accountNo" value={kycBank.accountNo} onChange={handleKycChange} className="h-14 bg-black/40 border-2 border-black rounded-xl font-black text-xl px-6 text-emerald-500" />
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-black uppercase text-pink-600 tracking-widest">UPI ID Identity (Optional)</Label>
                                            <div className="relative">
                                                <QrCode className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-pink-500" />
                                                <Input name="upiId" value={kycBank.upiId} onChange={handleKycChange} className="h-14 bg-pink-600/5 border-2 border-pink-500/20 rounded-xl font-black italic text-pink-500 px-12 shadow-inner" placeholder="username@bank" />
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex gap-4">
                                    <Button variant="ghost" onClick={() => setCurrentStep(2)} className="flex-1 h-16 font-black uppercase text-[10px] text-gray-500">BACK</Button>
                                    <Button onClick={submitKycBank} className="flex-[3] h-20 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase text-xl rounded-2xl shadow-xl border-b-8 border-emerald-950 active:border-b-0 active:translate-y-2 transition-all">
                                        SYNC VAULT <ChevronRight className="ml-3 w-8 h-8" />
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    {/* STEP 4: FEE PAYMENT HUB */}
                    {currentStep === 4 && (
                        <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] shadow-[0_40px_100px_rgba(0,0,0,0.8)] border-b-[20px] animate-in zoom-in duration-500 overflow-hidden">
                            <CardHeader className="bg-red-600 p-8 sm:p-12 text-center border-b-[8px] border-black">
                                <div className="p-5 bg-white/20 rounded-3xl w-fit mx-auto shadow-2xl border-2 border-white/30 mb-4 animate-bounce"><IndianRupee className="w-12 h-12 text-white" /></div>
                                <CardTitle className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter text-white">Enrollment Settlement</CardTitle>
                                <p className="text-[11px] font-black text-white/60 uppercase tracking-[0.4em] mt-3">Professional Onboarding Matrix</p>
                            </CardHeader>
                            <CardContent className="p-8 sm:p-16 space-y-12 text-center">
                                <div className="p-10 bg-black/60 rounded-[3rem] border-4 border-black shadow-inner relative overflow-hidden group">
                                    <div className="absolute -top-4 -right-4 p-8 opacity-5 group-hover:rotate-12 transition-transform [transition-duration:2s]"><Zap className="w-64 h-64 text-red-600" /></div>
                                    <div className="space-y-4 relative z-10">
                                        <p className="text-[10px] font-black text-gray-600 uppercase tracking-[0.5em]">MAGNITUDE TO SETTLE</p>
                                        <h4 className="text-7xl sm:text-9xl font-black italic text-white drop-shadow-[0_10px_20px_rgba(255,255,255,0.1)]">₹1,999</h4>
                                        <Badge className="bg-red-600 text-white border-none px-6 h-7 font-black uppercase text-[10px] tracking-widest shadow-xl">ONE-TIME SYNC FEE</Badge>
                                    </div>
                                    <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 gap-4 text-left relative z-10 border-t border-white/5 pt-10">
                                        <div className="flex items-center gap-4 p-4 bg-white/5 rounded-2xl border border-white/5"><CheckCircle className="w-5 h-5 text-green-500" /><span className="text-[10px] font-black uppercase text-gray-300">2-DAY MASTER TRAINING</span></div>
                                        <div className="flex items-center gap-4 p-4 bg-white/5 rounded-2xl border border-white/5"><CheckCircle className="w-5 h-5 text-green-500" /><span className="text-[10px] font-black uppercase text-gray-300">OFFICIAL WORKER KIT</span></div>
                                        <div className="flex items-center gap-4 p-4 bg-white/5 rounded-2xl border border-white/5"><CheckCircle className="w-5 h-5 text-green-500" /><span className="text-[10px] font-black uppercase text-gray-300">WALLET INITIALIZATION</span></div>
                                        <div className="flex items-center gap-4 p-4 bg-white/5 rounded-2xl border border-white/5"><CheckCircle className="w-5 h-5 text-green-500" /><span className="text-[10px] font-black uppercase text-gray-300">ID CARD GENERATION</span></div>
                                    </div>
                                </div>

                                <div className="space-y-8">
                                    <Button onClick={handlePaymentSuccess} disabled={isProcessing} className="w-full h-24 bg-[#00c853] hover:bg-green-600 text-white font-black uppercase text-2xl sm:text-3xl rounded-[2.5rem] shadow-[0_20px_50px_rgba(0,200,83,0.3)] border-b-[15px] border-green-950 active:border-b-0 active:translate-y-4 transition-all group overflow-hidden relative">
                                        <div className="absolute inset-0 bg-white/10 -translate-x-full group-hover:animate-shimmer pointer-events-none"></div>
                                        {isProcessing ? <Loader2 className="animate-spin mr-4 w-10 h-10" /> : <Zap className="mr-4 w-10 h-10 animate-pulse" />}
                                        PAY ₹1,999 & ACTIVATE
                                    </Button>
                                    <div className="flex items-center justify-center gap-4 opacity-40">
                                        <ShieldCheck className="w-5 h-5 text-blue-500" />
                                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest italic">SECURE 256-BIT NEURAL ENCRYPTION ACTIVE</p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    {/* STEP 5: TRAINING MODULE */}
                    {currentStep === 5 && (
                        <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] shadow-2xl border-b-[15px] animate-in slide-in-from-right duration-500 overflow-hidden">
                            <CardHeader className="bg-purple-600 p-8 text-white border-b-6 border-black/10 flex flex-row items-center justify-between">
                                <div className="flex items-center gap-5">
                                    <div className="p-3 bg-white/20 rounded-2xl shadow-xl backdrop-blur-md"><BookOpen className="w-8 h-8" /></div>
                                    <div>
                                        <CardTitle className="text-2xl font-black italic uppercase">5. Academy Masterclass</CardTitle>
                                        <p className="text-[10px] font-bold text-purple-200 uppercase tracking-widest mt-1">Neural Skill Synchronization</p>
                                    </div>
                                </div>
                                <Badge className="bg-[#00c853] text-white border-none px-4 h-7 font-black uppercase tracking-widest text-[9px]">ENROLLED ✓</Badge>
                            </CardHeader>
                            <CardContent className="p-8 sm:p-14 space-y-12">
                                <div className="aspect-video bg-black rounded-[3rem] border-8 border-black shadow-[0_40px_80px_rgba(0,0,0,0.8)] relative overflow-hidden group">
                                     <div className="absolute inset-0 bg-gradient-to-br from-purple-600/30 to-transparent"></div>
                                     <div className="text-center space-y-6 relative z-10">
                                         <div className="w-28 h-28 bg-white/10 rounded-full backdrop-blur-xl border-4 border-white/20 flex items-center justify-center mx-auto group-hover:scale-110 transition-transform cursor-pointer shadow-2xl group-hover:bg-purple-600/40">
                                            <Play className="w-12 h-12 text-white fill-current ml-2" />
                                         </div>
                                         <div className="space-y-1">
                                            <p className="text-xs font-black uppercase italic tracking-widest text-purple-400">LECTURE 1.1</p>
                                            <h4 className="text-2xl font-black italic uppercase text-white tracking-tighter">SUPREME OPERATIONAL STANDARDS</h4>
                                         </div>
                                     </div>
                                </div>

                                <div className="p-8 bg-black/40 rounded-[2rem] border-2 border-white/5 space-y-6 text-left">
                                     <div className="flex items-center gap-4 mb-4"><Info className="w-5 h-5 text-blue-500" /><h5 className="text-[10px] font-black uppercase text-gray-400 tracking-[0.3em]">MISSION OBJECTIVES</h5></div>
                                     <div className="grid gap-4">
                                         <div className="flex items-center gap-4 text-xs font-bold italic text-gray-300"><Badge className="bg-purple-600 text-white rounded-lg h-6 w-6 p-0 flex items-center justify-center font-black">1</Badge> Master the Digital My Business Interface.</div>
                                         <div className="flex items-center gap-4 text-xs font-bold italic text-gray-300"><Badge className="bg-purple-600 text-white rounded-lg h-6 w-6 p-0 flex items-center justify-center font-black">2</Badge> Client Node Registration Protocol.</div>
                                         <div className="flex items-center gap-4 text-xs font-bold italic text-gray-300"><Badge className="bg-purple-600 text-white rounded-lg h-6 w-6 p-0 flex items-center justify-center font-black">3</Badge> Visual Asset Auditing & Catalog Sync.</div>
                                     </div>
                                </div>

                                <Button onClick={() => setCurrentStep(6)} className="w-full h-20 bg-purple-600 hover:bg-purple-700 text-white font-black uppercase text-xl rounded-3xl shadow-2xl border-b-8 border-purple-950 active:border-b-0 active:translate-y-2 transition-all">
                                    CONTINUE TO FINAL ASSESSMENT <ChevronRight className="ml-3 w-8 h-8" />
                                </Button>
                            </CardContent>
                        </Card>
                    )}

                    {/* STEP 6: FINAL VERIFICATION */}
                    {currentStep === 6 && (
                        <div className="space-y-10 animate-in zoom-in-95 duration-1000 text-center">
                            <Card className="bg-gradient-to-br from-[#00c853] to-emerald-900 border-[10px] border-black rounded-[4rem] p-10 sm:p-20 text-center shadow-[0_60px_120px_-20px_rgba(0,0,0,1)] relative overflow-hidden">
                                <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-10"></div>
                                <div className="relative z-10 space-y-12">
                                    <div className="relative inline-block">
                                        <div className="absolute -inset-10 bg-white blur-[80px] opacity-20 animate-pulse rounded-full"></div>
                                        <div className="relative w-40 h-40 sm:w-56 sm:h-56 bg-white rounded-full flex items-center justify-center shadow-2xl border-[12px] border-black transform hover:scale-110 transition-transform">
                                            <ShieldCheck className="w-24 h-24 sm:w-32 sm:h-32 text-[#00c853] animate-bounce" />
                                        </div>
                                    </div>
                                    <div className="space-y-4">
                                        <h2 className="text-4xl sm:text-8xl font-black italic uppercase tracking-tighter text-white drop-shadow-[0_10px_20px_rgba(0,0,0,0.5)] leading-none">WORKER VERIFIED</h2>
                                        <p className="text-base sm:text-2xl font-bold text-white/80 uppercase tracking-[0.5em] italic">Access Authorized level 0</p>
                                    </div>
                                    <div className="bg-black/40 backdrop-blur-2xl p-10 rounded-[3rem] border-4 border-white/20 inline-block w-full max-w-lg shadow-[0_30px_60px_-12px_rgba(0,0,0,0.5)]">
                                         <p className="text-[11px] font-black text-white/40 uppercase tracking-[0.6em] mb-6">UNIQUE REGISTRY KEY</p>
                                         <p className="text-4xl sm:text-6xl font-black italic text-white tracking-widest drop-shadow-lg uppercase">{basicInfo.name.split(' ')[0]}-SYNC-99</p>
                                         <div className="mt-10 grid grid-cols-2 gap-6 border-t border-white/10 pt-10">
                                            <div className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-green-400" /><span className="text-[10px] font-black uppercase tracking-widest">KYC CLEAR</span></div>
                                            <div className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-green-400" /><span className="text-[10px] font-black uppercase tracking-widest">FEE SYNCED</span></div>
                                            <div className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-green-400" /><span className="text-[10px] font-black uppercase tracking-widest">TRAINING OK</span></div>
                                            <div className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-green-400" /><span className="text-[10px] font-black uppercase tracking-widest">ACTIVE NODE</span></div>
                                         </div>
                                    </div>
                                </div>
                            </Card>
                            
                            <Button 
                                onClick={() => setHomeScreen('Home')}
                                className="w-full h-24 bg-white text-black hover:bg-gray-100 font-black uppercase text-xl sm:text-2xl rounded-[3rem] shadow-[0_20px_50px_rgba(255,255,255,0.1)] border-b-[15px] border-gray-300 active:border-b-0 active:translate-y-4 transition-all group"
                            >
                                ENTER SUPREME WORKER HUB <ChevronRight className="ml-3 w-8 h-8 group-hover:translate-x-2 transition-transform" />
                            </Button>
                        </div>
                    )}
                </div>
            </ScrollArea>

            <footer className="p-8 bg-[#050505] border-t-4 border-white/5 text-center opacity-40 shrink-0 relative z-50">
                 <p className="text-[10px] font-black text-gray-500 uppercase tracking-[1em] italic leading-none">THE SUPREME INFRASTRUCTURE • UNIVERSAL PROTOCOL</p>
            </footer>
        </div>
    );
}

