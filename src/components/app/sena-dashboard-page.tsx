
'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
    Flag, 
    Users, 
    Calendar, 
    MessageCircle, 
    Star, 
    ShieldCheck, 
    Share2, 
    Download, 
    Trophy, 
    Bell, 
    Wallet, 
    Target, 
    User, 
    MapPin, 
    Zap, 
    ChevronRight, 
    QrCode, 
    LogOut, 
    Loader2, 
    Crown, 
    TrendingUp, 
    HandHeart, 
    AlertTriangle, 
    CreditCard, 
    Banknote, 
    Landmark, 
    Upload, 
    CheckCircle, 
    PartyPopper,
    Send,
    ArrowRight,
    Clock,
    CheckCircle2,
    Layers,
    GanttChart,
    ChevronDown,
    ShieldAlert
} from 'lucide-react';
import Image from 'next/image';
import placeholderImages from '@/lib/placeholder-images.json';
import { useAppState } from '@/context/app-state-provider';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useUser, useFirebase, useAuth } from '@/firebase';
import { doc, getDoc, updateDoc, serverTimestamp, collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { Skeleton } from '../ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { Label } from '@/components/ui/label';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';
import { Progress } from '../ui/progress';
import { AgentReferredVendorsSection } from './agent-referred-vendors-section';

const hierarchyStages = [
    { level: 1, target: 2, income: '₹50,000 Each', label: 'Direct Pair' },
    { level: 2, target: 9, income: '₹10,000 Each', label: 'Team Building' },
    { level: 3, target: 60, income: '₹5,000 Avg Each', label: 'Tattoo Income Mastery', extra: 'Black Ink: ₹500/sqin, Color Ink: ₹700/sqin' },
    { level: 4, target: 360, income: '₹1,000 Each', label: 'Network Leader' },
    { level: 5, target: 1800, income: '₹500 Each', label: 'Regional Head' },
    { level: 6, target: Infinity, income: '₹100 Each', label: 'National Elite' },
];

export default function SenaDashboardPage() {
    const { toast } = useToast();
    const { setHomeScreen } = useAppState();
    const { user: firebaseUser, isUserLoading } = useUser();
    const { firestore } = useFirebase();
    const auth = useAuth();
    
    const [memberData, setMemberData] = useState<any>(null);
    const [teamMembers, setTeamMembers] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isTeamLoading, setIsTeamLoading] = useState(false);
    
    // Payment UI State
    const [isPaymentDialogOpen, setIsPaymentDialogOpen] = useState(false);
    const [isProcessingPayment, setIsProcessingPayment] = useState(false);
    const [isPaymentVerified, setIsPaymentVerified] = useState(false);
    const [paymentScreenshot, setPaymentScreenshot] = useState<string | null>(null);
    const screenshotInputRef = useRef<HTMLInputElement>(null);

    const supremeLogo = placeholderImages.logos[0].src;

    const fetchMemberData = async () => {
        if (!firebaseUser || !firestore) return;
        setIsLoading(true);
        try {
            const docRef = doc(firestore, 'sena_members', firebaseUser.uid);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
                setMemberData(docSnap.data());
                fetchTeamMembers(firebaseUser.uid);
            }
        } catch (e: any) {
            console.error("Fetch member failed:", e);
        } finally {
            setIsLoading(false);
        }
    };

    const fetchTeamMembers = async (uid: string) => {
        if (!firestore) return;
        setIsTeamLoading(true);
        try {
            const membersRef = collection(firestore, 'sena_members');
            const q = query(membersRef, where("referrerUid", "==", uid), orderBy("createdAt", "desc"));
            const querySnapshot = await getDocs(q);
            const team = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setTeamMembers(team);
        } catch (e) {
            console.error("Fetch team failed:", e);
        } finally {
            setIsTeamLoading(false);
        }
    };

    useEffect(() => {
        if (!isUserLoading) {
            fetchMemberData();
        }
    }, [firebaseUser, firestore, isUserLoading]);

    const handleLogout = async () => {
        await signOut(auth);
        setHomeScreen('Join Movement');
    };

    const handleFinalizePayment = () => {
        if (!isPaymentVerified || !firebaseUser || !firestore) return;

        setIsProcessingPayment(true);
        const memberRef = doc(firestore, 'sena_members', firebaseUser.uid);
        const updateData = {
            status: 'Pending Verification',
            paymentScreenshot: paymentScreenshot,
            paidAt: serverTimestamp()
        };

        updateDoc(memberRef, updateData)
            .then(() => {
                toast({ title: "Payment Submitted", description: "Admins will verify your receipt shortly." });
                setIsPaymentDialogOpen(false);
                fetchMemberData(); 
            })
            .catch(async (error) => {
                console.error("Sena dashboard payment update error:", error);
                errorEmitter.emit('permission-error', new FirestorePermissionError({
                    path: memberRef.path,
                    operation: 'update',
                    requestResourceData: updateData,
                }));
            })
            .finally(() => {
                setIsProcessingPayment(false);
            });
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

    const simulatePayment = () => {
        setIsProcessingPayment(true);
        setTimeout(() => {
            setIsProcessingPayment(false);
            setIsPaymentVerified(true);
            toast({ title: "Payment Recorded!", description: "Verification mark added successfully." });
        }, 1500);
    };

    const handleShareInvite = async () => {
        if (!memberData) return;
        const baseUrl = window.location.origin;
        const referralLink = `${baseUrl}/join?ref=${memberData.referralCode}`;
        const inviteText = `🚩 *SUPREME MOVEMENT* 🚩\n\nJoin the movement for Growth and Professionalism! 🔱\n\nBuild your network and earn leadership ranks.\n\nUse my Referral Code: *${memberData.referralCode}*\n\n👇 Register here now:\n${referralLink}`;
        
        if (navigator.share) {
            try {
                await navigator.share({
                    title: 'Invitation to Join Supreme Movement',
                    text: inviteText,
                    url: referralLink
                });
            } catch (e) {
                console.error("Navigator share invite error:", e);
                navigator.clipboard.writeText(inviteText);
                toast({ title: "Link Copied", description: "Invitation text copied to clipboard!" });
            }
        } else {
            navigator.clipboard.writeText(inviteText);
            toast({ title: "Link Copied", description: "Invitation text copied to clipboard!" });
        }
    };

    const currentLevel = useMemo(() => {
        const count = memberData?.teamCount || 0;
        if (count >= 1800) return 6;
        if (count >= 360) return 5;
        if (count >= 60) return 4;
        if (count >= 9) return 3;
        if (count >= 2) return 2;
        return 1;
    }, [memberData]);

    if (isUserLoading || isLoading) {
        return (
            <div className="h-full bg-[#0d1117] flex flex-col items-center justify-center space-y-4 text-white">
                <Loader2 className="w-12 h-12 text-[#FF8C00] animate-spin" />
                <p className="text-[#FF8C00] font-black italic animate-pulse tracking-widest uppercase">Syncing Supreme Dashboard...</p>
            </div>
        );
    }

    if (!memberData && !isLoading) {
        return (
            <div className="h-full bg-[#0d1117] flex flex-col items-center justify-center p-10 text-center space-y-6">
                <ShieldAlert className="w-20 h-20 text-orange-500 opacity-40 animate-pulse" />
                <div className="space-y-2">
                    <h2 className="text-3xl font-black italic uppercase tracking-tighter text-white">Identity Missing</h2>
                    <p className="text-xs text-gray-500 max-w-xs mx-auto leading-relaxed font-bold uppercase tracking-widest">
                        We could not find your membership node. Please register or contact Admin.
                    </p>
                </div>
                <Button onClick={() => setHomeScreen('Join Movement')} className="bg-blue-600 text-white rounded-xl font-black uppercase text-[10px] h-12 px-8 shadow-xl">
                    JOIN THE MOVEMENT
                </Button>
            </div>
        );
    }

    const isVerified = memberData.status === 'Active';
    const isUnpaid = memberData.status === 'Payment Required';

    return (
        <div className="h-full bg-[#0d1117] text-white overflow-x-hidden">
            <ScrollArea className="h-full">
                <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6 sm:space-y-10 pb-24">
                    
                    {/* Payment Warning Banner */}
                    {isUnpaid && (
                        <Card className="bg-red-900/30 border-red-500/50 rounded-2xl overflow-hidden animate-in slide-in-from-top duration-500">
                            <CardContent className="p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                                <div className="flex items-center gap-3">
                                    <AlertTriangle className="w-6 h-6 text-red-500 flex-shrink-0" />
                                    <div className="text-center sm:text-left">
                                        <p className="text-sm font-black uppercase italic tracking-tight text-white">Verification Pending!</p>
                                        <p className="text-[10px] font-bold text-gray-400">Complete payment of ₹{memberData.packPrice} to get your Official Green Tick.</p>
                                    </div>
                                </div>
                                <Button onClick={() => setIsPaymentDialogOpen(true)} className="w-full sm:w-auto bg-red-600 hover:bg-red-700 text-white font-black text-xs px-6 rounded-xl h-10 shadow-lg border-b-4 border-red-950 active:border-b-0">
                                    VERIFY ACCOUNT NOW
                                </Button>
                            </CardContent>
                        </Card>
                    )}

                    {/* Top Profile Card */}
                    <div className="flex flex-col md:flex-row items-center justify-between gap-6 bg-gradient-to-r from-orange-600/30 via-[#161b22] to-transparent p-5 sm:p-8 rounded-3xl border border-orange-500/20 shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
                        <div className="flex flex-col sm:flex-row items-center gap-6 w-full sm:w-auto text-center sm:text-left">
                            <div className="relative flex-shrink-0">
                                <div className="absolute inset-0 bg-orange-500 blur-2xl opacity-20 rounded-full animate-pulse"></div>
                                <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-2xl border-2 border-orange-500 p-1 bg-[#0d1117] overflow-hidden">
                                    <Image src={memberData.profilePhoto || "https://i.imgur.com/7k12EPD.png"} alt="Profile" width={96} height={96} className="object-cover h-full w-full rounded-xl" unoptimized />
                                </div>
                                <div className={cn(
                                    "absolute -bottom-2 -right-2 rounded-full p-1.5 border-2 border-[#0d1117] shadow-lg transition-colors",
                                    isVerified ? "bg-green-500" : "bg-orange-500"
                                )}>
                                    {isVerified ? <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-black" /> : <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-black" />}
                                </div>
                            </div>
                            <div className="space-y-2 overflow-hidden w-full">
                                <h1 className="text-2xl sm:text-3xl font-black text-white italic tracking-tighter uppercase drop-shadow-md truncate">{memberData.name}</h1>
                                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                                    <Badge className="bg-[#FF8C00] text-black font-black hover:bg-[#FFCC33] px-3">{memberData.role}</Badge>
                                    <span className="text-gray-500 text-[10px] font-black tracking-widest uppercase truncate">{memberData.idCardNumber}</span>
                                </div>
                            </div>
                        </div>
                        <div className="grid grid-cols-2 md:flex gap-3 w-full md:w-auto">
                            <Button onClick={handleShareInvite} className="bg-blue-600 hover:bg-blue-700 text-white font-black rounded-xl px-4 sm:px-6 shadow-lg border-b-4 border-blue-900 active:border-b-0 transition-all text-[10px] sm:text-xs">
                                <Share2 className="mr-1 sm:mr-2 w-4 h-4" /> SHARE LINK
                            </Button>
                            <Button onClick={handleLogout} variant="outline" className="border-red-500/30 text-red-500 hover:bg-red-500 hover:text-white rounded-xl font-black bg-transparent text-[10px] sm:text-xs tracking-widest">
                                <LogOut className="mr-1 sm:mr-2 w-4 h-4" /> LOGOUT
                            </Button>
                            <Button className="col-span-2 bg-green-600 text-white hover:bg-green-700 font-black rounded-xl px-6 shadow-lg border-b-4 border-green-900 active:border-b-0 transition-all">
                                <Wallet className="mr-2 h-4 w-4" /> ₹{memberData.wallet || 0}
                            </Button>
                        </div>
                    </div>

                    {/* Prominent Share Link Card */}
                    <Card className="bg-gradient-to-r from-orange-600 via-orange-500 to-red-600 border-none rounded-3xl shadow-[0_20px_60px_-10px_rgba(255,140,0,0.5)] p-6 sm:p-10 flex flex-col lg:flex-row items-center justify-between gap-8 overflow-hidden relative group">
                        <div className="absolute top-0 left-0 w-full h-full bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-10"></div>
                        <div className="relative z-10 flex flex-col sm:flex-row items-center gap-6 w-full lg:w-auto">
                            <div className="p-6 bg-white/20 rounded-[2rem] backdrop-blur-md shadow-2xl group-hover:scale-110 transition-transform">
                                <Zap className="w-10 h-10 sm:w-12 sm:h-12 text-white animate-pulse" />
                            </div>
                            <div className="text-center sm:text-left">
                                <h3 className="text-2xl sm:text-3xl font-black italic uppercase text-white tracking-tighter drop-shadow-lg">Spread the Movement</h3>
                                <p className="text-orange-50 text-[10px] sm:text-xs font-bold uppercase tracking-[0.2em] mt-1 opacity-90">Refer and Build Your Team</p>
                                <div className="mt-4 flex items-center justify-center sm:justify-start gap-2 bg-black/20 py-2 px-4 rounded-full border border-white/10 w-fit mx-auto sm:mx-0">
                                    <span className="text-orange-200 text-[10px] font-black uppercase">Code:</span>
                                    <span className="text-white font-black text-xs sm:text-sm tracking-widest uppercase">{memberData.referralCode}</span>
                                </div>
                            </div>
                        </div>
                        <Button 
                            onClick={handleShareInvite} 
                            className="relative z-10 w-full sm:w-auto bg-white text-black hover:bg-gray-100 font-black px-8 sm:px-12 py-8 sm:py-10 rounded-2xl shadow-[0_15px_30px_rgba(0,0,0,0.3)] transition-all transform hover:scale-105 active:scale-95 text-lg sm:text-xl border-b-8 border-gray-300 active:border-b-0 active:translate-y-2"
                        >
                            INVITE NOW <ArrowRight className="ml-2 w-6 h-6 sm:w-8 sm:h-8 group-hover:translate-x-2 transition-transform" />
                        </Button>
                    </Card>

                    {/* Network Hierarchy Section */}
                    <div className="space-y-6">
                        <div className="flex items-center gap-3">
                            <Layers className="w-5 h-5 text-[#FF8C00]" />
                            <h2 className="text-xl font-black italic uppercase tracking-tighter text-white">Network Progress</h2>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
                            {hierarchyStages.map((stage, i) => {
                                const isActive = currentLevel >= stage.level;
                                const isUnlimited = stage.target === Infinity;
                                const progress = isUnlimited ? (isActive ? 100 : 0) : Math.min(100, (memberData.teamCount / stage.target) * 100);
                                
                                return (
                                    <Card key={i} className={cn(
                                        "bg-[#161b22] border-[#30363d] rounded-3xl shadow-xl border-b-8 border-black transition-all relative overflow-hidden group h-full",
                                        isActive ? "border-green-500/50" : "opacity-60 grayscale"
                                    )}>
                                        {isActive && <div className="absolute top-0 right-0 p-2"><CheckCircle2 className="w-5 h-5 text-green-500" /></div>}
                                        <CardContent className="p-5 sm:p-6 space-y-4">
                                            <div className="flex justify-between items-start">
                                                <div>
                                                    <p className="text-[10px] text-gray-500 font-black uppercase tracking-widest">Level {stage.level}</p>
                                                    <h3 className="text-base sm:text-lg font-black italic uppercase text-white tracking-tight">{stage.label}</h3>
                                                </div>
                                                <Badge className={cn("border-none text-[8px] sm:text-[10px]", isActive ? "bg-green-600" : "bg-gray-800 text-gray-500")}>
                                                    {isActive ? 'ACTIVE' : 'LOCKED'}
                                                </Badge>
                                            </div>
                                            
                                            <div className="space-y-2">
                                                <div className="flex justify-between text-[8px] sm:text-[9px] font-black uppercase">
                                                    <span className="text-gray-400">Team: {memberData.teamCount} / {isUnlimited ? '∞' : stage.target}</span>
                                                    <span className={isActive ? "text-green-500" : "text-gray-600"}>{Math.round(progress)}%</span>
                                                </div>
                                                <Progress value={progress} className="h-1.5 bg-gray-800" />
                                            </div>

                                            <div className="p-3 bg-black/40 rounded-xl border border-white/5 h-full">
                                                <p className="text-[8px] text-gray-500 uppercase font-black mb-1">Potential Income</p>
                                                <p className="text-sm font-black text-[#FF8C00] italic">{stage.income}</p>
                                                {stage.extra && <p className="text-[7px] text-blue-400 font-bold uppercase mt-1 leading-tight">{stage.extra}</p>}
                                            </div>
                                        </CardContent>
                                    </Card>
                                );
                            })}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                        {/* ID Card */}
                        <div className="w-full">
                            <Card className={cn(
                                "border-none shadow-[0_25px_50px_-12px_rgba(255,100,0,0.5)] overflow-hidden relative group rounded-[2.5rem] w-full max-w-sm mx-auto",
                                isVerified ? "bg-gradient-to-br from-[#FF8C00] to-red-700" : "bg-gray-800 grayscale"
                            )}>
                                <div className="absolute top-0 left-0 w-full h-full bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-10"></div>
                                <CardHeader className="relative z-10 pb-2">
                                    <div className="flex justify-between items-start">
                                        <div className="bg-white p-1.5 rounded-xl w-12 h-12 shadow-2xl flex items-center justify-center border-2 border-orange-950/20">
                                            <Image src={supremeLogo} alt="Logo" width={50} height={50} className="rounded-lg"/>
                                        </div>
                                        <div className="flex flex-col items-end">
                                            <Badge className="bg-white/20 backdrop-blur-md text-white font-black border-none px-2 py-0.5 shadow-sm mb-1 uppercase text-[7px] tracking-tighter">
                                                YUVA CREATION
                                            </Badge>
                                            <span className="text-[9px] font-black text-orange-950 uppercase italic tracking-widest">
                                                {isVerified ? 'VERIFIED ✓' : 'LOCKED'}
                                            </span>
                                        </div>
                                    </div>
                                    <CardTitle className="text-white mt-4 text-2xl sm:text-3xl font-black italic tracking-tighter uppercase drop-shadow-lg">Supreme Movement</CardTitle>
                                    <p className="text-orange-950/60 text-[7px] font-black tracking-[0.4em] -mt-1 uppercase">OFFICIAL ID CARD</p>
                                </CardHeader>
                                <CardContent className="relative z-10 space-y-6 pt-4 text-white">
                                    <div className="flex items-center gap-4">
                                        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl border-4 border-white/20 flex items-center justify-center overflow-hidden shadow-2xl bg-white p-1 flex-shrink-0">
                                            <Image src={memberData.profilePhoto || "https://i.imgur.com/7k12EPD.png"} alt="User" width={90} height={90} className="rounded-xl object-cover h-full w-full" unoptimized />
                                        </div>
                                        <div className="space-y-1 overflow-hidden">
                                            <p className="text-xl sm:text-2xl font-black italic drop-shadow-md truncate uppercase">{memberData.name}</p>
                                            <p className="text-orange-100 text-[8px] sm:text-[9px] font-bold uppercase tracking-[0.2em] opacity-90 truncate">{memberData.role}</p>
                                            <p className="text-orange-100 text-[8px] sm:text-[9px] font-bold uppercase tracking-[0.2em] opacity-70">ID: {memberData.idCardNumber}</p>
                                        </div>
                                    </div>
                                    <div className="pt-4 border-t border-white/20 flex items-center justify-between text-white">
                                        <div className="space-y-2 overflow-hidden">
                                            <div>
                                                <p className="text-[8px] text-orange-200 uppercase font-black tracking-widest opacity-70">District Area</p>
                                                <p className="text-[10px] sm:text-xs font-bold uppercase italic truncate">{memberData.district} / {memberData.village}</p>
                                            </div>
                                        </div>
                                        <div className="bg-white p-1.5 rounded-xl shadow-2xl transform rotate-3 flex-shrink-0">
                                            <QrCode className="w-10 h-10 text-black" />
                                        </div>
                                    </div>
                                </CardContent>
                                <div className="p-3 bg-black/30 relative z-10 flex justify-center backdrop-blur-md border-t border-white/10">
                                    {!isVerified ? (
                                        <p className="text-[8px] font-black text-red-400 uppercase tracking-widest animate-pulse">Wait for Admin Verification</p>
                                    ) : (
                                        <Button size="sm" variant="ghost" className="text-white hover:bg-white/10 font-black tracking-[0.2em] uppercase italic text-[8px]">
                                            <Download className="mr-1.5 h-3 w-3" /> Download Digital ID
                                        </Button>
                                    )}
                                </div>
                            </Card>
                        </div>

                        {/* Network List */}
                        <div className="lg:col-span-2 w-full">
                            <Card className="bg-[#161b22] border-[#30363d] rounded-3xl shadow-2xl overflow-hidden h-full">
                                <CardHeader className="border-b border-[#30363d] bg-white/[0.02] p-5">
                                    <div className="flex justify-between items-center">
                                        <div className="overflow-hidden">
                                            <CardTitle className="text-lg sm:text-xl font-black text-[#FF8C00] italic uppercase tracking-tighter">My Network Hub</CardTitle>
                                            <CardDescription className="text-gray-500 font-bold text-[9px] uppercase">Recruitment using your code</CardDescription>
                                        </div>
                                        <div className="p-2 bg-blue-500/10 rounded-xl flex-shrink-0"><Users className="w-5 h-5 text-blue-500" /></div>
                                    </div>
                                </CardHeader>
                                <CardContent className="p-0">
                                    {isTeamLoading ? (
                                        <div className="p-10 text-center space-y-4">
                                            <Loader2 className="w-8 h-8 animate-spin mx-auto text-gray-600" />
                                            <p className="text-[9px] font-black uppercase text-gray-600 tracking-widest">Fetching Network...</p>
                                        </div>
                                    ) : teamMembers.length > 0 ? (
                                        <div className="divide-y divide-[#30363d] max-h-[400px] overflow-y-auto custom-scrollbar">
                                            {teamMembers.map((member) => (
                                                <div key={member.id} className="p-4 flex items-center justify-between hover:bg-white/[0.02] transition-colors group">
                                                    <div className="flex items-center gap-3 overflow-hidden">
                                                        <div className="relative w-10 h-10 sm:w-12 sm:h-12 rounded-xl overflow-hidden border border-orange-500/20 bg-[#0d1117] flex-shrink-0">
                                                            <Image src={member.profilePhoto || "https://i.imgur.com/7k12EPD.png"} alt="Member" fill className="object-cover" unoptimized />
                                                        </div>
                                                        <div className="overflow-hidden">
                                                            <p className="font-black italic text-xs sm:text-sm text-white uppercase tracking-tight truncate">{member.name}</p>
                                                            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                                                <Badge className="text-[7px] bg-gray-800 text-orange-500 px-1.5 h-3.5 border-none font-black">{member.role}</Badge>
                                                                <span className="text-[8px] text-gray-600 font-bold uppercase truncate">{member.district}</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className="text-right flex-shrink-0">
                                                        <Badge variant="outline" className={cn("text-[7px] font-black border-none", member.status === 'Active' ? 'text-green-500' : 'text-yellow-500')}>
                                                            {member.status === 'Active' ? 'ACTIVE' : 'PENDING'}
                                                        </Badge>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="p-12 text-center space-y-4">
                                            <p className="text-[10px] font-black text-gray-500 uppercase italic">Your network is empty</p>
                                            <Button onClick={handleShareInvite} variant="outline" className="border-orange-500/30 text-orange-500 hover:bg-orange-500 hover:text-black rounded-xl font-black text-[9px] px-6">
                                                SHARE CODE NOW <ArrowRight className="ml-2 w-3 h-3" />
                                            </Button>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                    {/* External Website Referred Vendors Section */}
                    {firebaseUser && (
                        <AgentReferredVendorsSection
                            agentUid={firebaseUser.uid}
                            referralCode={memberData.referralCode || ''}
                            agentName={memberData.name || ''}
                        />
                    )}
                </div>
            </ScrollArea>

            {/* Payment Dialog */}
            <Dialog open={isPaymentDialogOpen} onOpenChange={setIsPaymentDialogOpen}>
                <DialogContent className="bg-[#161b22] border-[#30363d] text-white w-[95%] sm:max-w-lg rounded-3xl mx-auto">
                    <DialogHeader>
                        <DialogTitle className="text-xl sm:text-2xl font-black text-[#FF8C00] italic uppercase text-center sm:text-left">Account Payment</DialogTitle>
                        <DialogDescription className="text-gray-400 text-center sm:text-left">
                            Pay <span className="text-white font-bold">₹{memberData?.packPrice}</span> to activate your official ID.
                        </DialogDescription>
                    </DialogHeader>
                    
                    {!isPaymentVerified ? (
                        <Tabs defaultValue="upi" className="w-full mt-4">
                            <TabsList className="grid w-full grid-cols-2 bg-[#0d1117] border border-[#30363d]">
                                <TabsTrigger value="upi" className="data-[state=active]:bg-[#FF8C00] data-[state=active]:text-black font-bold uppercase text-[9px]"><QrCode className="mr-1.5 w-4 h-4" /> Scanner</TabsTrigger>
                                <TabsTrigger value="gateway" className="data-[state=active]:bg-[#FF8C00] data-[state=active]:text-black font-bold uppercase text-[9px]"><CreditCard className="mr-1.5 w-4 h-4" /> Gateway</TabsTrigger>
                            </TabsList>

                            <TabsContent value="upi" className="space-y-6 pt-6 text-white">
                                <div className="flex flex-col items-center gap-4 bg-white p-5 rounded-2xl text-center">
                                    <p className="text-black font-black text-[10px] uppercase tracking-widest">Scan & Pay ₹{memberData?.packPrice}</p>
                                    <Image src="https://placehold.co/400x400?text=Scan+To+Pay" alt="Payment QR" width={180} height={180} className="rounded-lg shadow-inner" unoptimized />
                                    <div className="flex items-center gap-2 px-4 py-2 border-2 border-dashed border-gray-300 rounded-lg">
                                        <span className="text-black font-bold text-[10px] uppercase">supreme@paytm</span>
                                    </div>
                                </div>
                                <div className="space-y-3">
                                    <Label className="text-gray-400 font-bold uppercase text-[9px] tracking-widest block text-center">Upload Screenshot*</Label>
                                    <div className="relative w-full h-28 rounded-xl border-2 border-dashed border-[#30363d] bg-[#0d1117] flex items-center justify-center cursor-pointer overflow-hidden" onClick={() => screenshotInputRef.current?.click()}>
                                        {paymentScreenshot ? <Image src={paymentScreenshot} alt="Receipt" fill className="object-contain" unoptimized /> : <div className="flex flex-col items-center gap-1 text-gray-500"><Upload className="w-6 h-6" /><span className="text-[9px] font-bold">CLICK TO UPLOAD</span></div>}
                                    </div>
                                    <input ref={screenshotInputRef} type="file" accept="image/*" className="hidden" onChange={handleScreenshotUpload} />
                                </div>
                            </TabsContent>

                            <div className="mt-6">
                                <Button onClick={simulatePayment} className="w-full bg-[#FF8C00] hover:bg-[#FFCC33] text-black font-black text-lg py-7 rounded-xl shadow-lg transition-all" disabled={isProcessingPayment || !paymentScreenshot}>
                                    {isProcessingPayment ? <Loader2 className="w-5 h-5 animate-spin" /> : "PAY NOW & ACTIVATE"}
                                </Button>
                            </div>
                        </Tabs>
                    ) : (
                        <div className="flex flex-col items-center py-8 space-y-6 animate-in zoom-in duration-500">
                            <div className="relative">
                                <CheckCircle className="w-20 h-20 text-green-500" />
                                <div className="absolute -inset-4 bg-green-500 blur-2xl opacity-20 rounded-full animate-pulse"></div>
                            </div>
                            <div className="text-center space-y-2">
                                <h3 className="text-xl font-black text-white uppercase italic">Receipt Recorded!</h3>
                                <p className="text-gray-400 font-bold text-[10px] uppercase tracking-widest">Our admin team will verify this shortly ✅</p>
                            </div>
                            <Button onClick={handleFinalizePayment} className="w-full bg-green-600 hover:bg-green-700 text-white font-black text-lg py-7 rounded-xl shadow-xl transition-all" disabled={isProcessingPayment}>
                                {isProcessingPayment ? <Loader2 className="w-5 h-5 animate-spin" /> : "FINISH & SUBMIT"}
                                <PartyPopper className="ml-2 w-5 h-5" />
                            </Button>
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            {/* Footer Tagline */}
            <div className="fixed bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-[#0d1117] to-transparent pointer-events-none z-20">
                <p className="text-center text-gray-600 font-black italic tracking-[0.3em] uppercase text-[7px] opacity-40">
                    Supreme Movement Community • Supreme Network
                </p>
            </div>
        </div>
    );
}
