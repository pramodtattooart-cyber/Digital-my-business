
'use client';

import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
    Rocket, 
    Wallet, 
    Users, 
    Zap, 
    Share2, 
    Copy, 
    ArrowUpRight, 
    History, 
    UserPlus, 
    Smartphone, 
    ShieldCheck, 
    CheckCircle2, 
    Loader2,
    Ticket,
    TrendingUp,
    Gift,
    QrCode,
    LayoutGrid,
    BarChart3,
    ArrowRight,
    Search,
    ChevronRight,
    Store,
    Banknote,
    Landmark,
    CreditCard,
    FileText,
    ShieldAlert,
    Clock,
    Plus,
    X,
    Camera,
    Save
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { useFirebase, useUser, useDoc, useMemoFirebase, useCollection } from '@/firebase';
import { doc, getDoc, setDoc, collection, query, where, orderBy, serverTimestamp, updateDoc, addDoc } from 'firebase/firestore';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const categories = ['YouTuber', 'Influencer', 'Campus Ambassador', 'Sales Executive', 'Vendor Recruiter'];

export default function AmbassadorDashboardPage() {
    const { toast } = useToast();
    const { firestore, areServicesAvailable } = useFirebase();
    const { user } = useUser();
    
    // UI States
    const [isJoinDialogOpen, setIsJoinDialogOpen] = useState(false);
    const [isWithdrawOpen, setIsWithdrawOpen] = useState(false);
    const [isPayoutSettingsOpen, setIsPayoutSettingsOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    
    // Form States
    const [formData, setFormData] = useState({
        fullName: '', mobile: '', email: '', city: '', category: 'Influencer'
    });

    const [withdrawAmount, setWithdrawAmount] = useState('');
    const [payoutDetails, setPayoutDetails] = useState({
        bankName: '', accountNo: '', ifscCode: '', upiId: '', kycAadhaar: ''
    });

    // --- DATA SYNC WITH STRICT STABILITY GUARDS ---
    const ambDocRef = useMemoFirebase(() => {
        if (!firestore || !user || !areServicesAvailable) return null;
        try {
            return doc(firestore, 'ambassadors', user.uid);
        } catch (e) { console.error("Ambassador doc ref error:", e); return null; }
    }, [firestore, user, areServicesAvailable]);

    const { data: ambassador, isLoading: isAmbLoading } = useDoc(ambDocRef);

    // Fetch Recruited Vendors (strictly scoped to this agent's referred_vendors records)
    const vendorsQuery = useMemoFirebase(() => {
        if (!firestore || !user || !ambassador || !areServicesAvailable) return null;
        try {
            return query(
                collection(firestore, 'referred_vendors'),
                where('agentId', '==', user.uid)
            );
        } catch (e) { console.error("Recruits query error:", e); return null; }
    }, [firestore, user?.uid, ambassador, areServicesAvailable]);

    const { data: recruits } = useCollection(vendorsQuery);

    // Fetch Withdrawal History
    const withdrawalsQuery = useMemoFirebase(() => {
        if (!firestore || !user || !areServicesAvailable) return null;
        try {
            return query(
                collection(firestore, 'withdrawals'),
                where('uid', '==', user.uid)
            );
        } catch (e) { console.error("Withdrawals query error:", e); return null; }
    }, [firestore, user?.uid, areServicesAvailable]);

    const { data: rawWithdrawalHistory } = useCollection(withdrawalsQuery);
    const withdrawalHistory = useMemo(() => {
        if (!rawWithdrawalHistory) return null;
        return [...rawWithdrawalHistory].sort((a: any, b: any) => (b?.createdAt?.seconds ?? 0) - (a?.createdAt?.seconds ?? 0));
    }, [rawWithdrawalHistory]);

    const handleJoin = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!firestore || !user) return;
        if (!formData.fullName || !formData.mobile) {
            toast({ variant: 'destructive', title: "Identity Required", description: "Name and Mobile are mandatory." });
            return;
        }

        setIsSubmitting(true);
        try {
            const masterId = `SUP-M-${Math.floor(1000 + Math.random() * 9000)}`;
            const promoCode = `SUP${formData.mobile.slice(-4)}`.toUpperCase();
            
            await setDoc(doc(firestore, 'ambassadors', user.uid), {
                ...formData,
                id: masterId,
                name: formData.fullName, 
                promoCode,
                wallet: 0,
                earnings: 0,
                vendorsCount: 0,
                subscribersCount: 0,
                status: 'Pending',
                kycStatus: 'Incomplete',
                createdAt: serverTimestamp()
            });
            
            toast({ title: "Mission Joined ✓", description: "Your ambassador signal is live." });
            setIsJoinDialogOpen(false);
        } catch (e) {
            console.error("Ambassador join error:", e);
            toast({ variant: 'destructive', title: "Transmission Failed" });
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleWithdraw = async () => {
        const amount = Number(withdrawAmount);
        if (!amount || amount < 100) {
            toast({ variant: 'destructive', title: "Invalid Magnitude", description: "Minimum withdrawal is ₹100." });
            return;
        }
        if (amount > (ambassador?.wallet || 0)) {
            toast({ variant: 'destructive', title: "Insufficient Capital", description: "You cannot withdraw more than your wallet balance." });
            return;
        }
        if (!ambassador?.bankName && !ambassador?.upiId) {
            toast({ variant: 'destructive', title: "Payout Nodes Missing", description: "Please update your Bank/UPI details first." });
            setIsWithdrawOpen(false);
            setIsPayoutSettingsOpen(true);
            return;
        }

        setIsSubmitting(true);
        try {
            const withdrawalRef = collection(firestore!, 'withdrawals');
            await addDoc(withdrawalRef, {
                uid: user!.uid,
                userId: user!.uid,
                ambassadorId: user!.uid,
                payeeName: ambassador.name,
                amount,
                status: 'Pending',
                method: ambassador.upiId ? 'UPI' : 'BANK',
                payoutDetails: {
                    upiId: ambassador.upiId || null,
                    bankName: ambassador.bankName || null,
                    accountNo: ambassador.accountNo || null
                },
                createdAt: serverTimestamp()
            });
            
            toast({ title: "Request Transmitted ✓", description: "Settlement will be processed in 24-48 hrs." });
            setIsWithdrawOpen(false);
            setWithdrawAmount('');
        } catch (e) {
            console.error("Ambassador withdrawal error:", e);
            toast({ variant: 'destructive', title: "Withdrawal Failed" });
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleSavePayoutDetails = async () => {
        if (!firestore || !user) return;
        setIsSubmitting(true);
        try {
            await updateDoc(doc(firestore, 'ambassadors', user.uid), {
                ...payoutDetails,
                kycStatus: 'Pending Verification',
                updatedAt: serverTimestamp()
            });
            toast({ title: "Payout Matrix Updated ✓", description: "Identity nodes synced." });
            setIsPayoutSettingsOpen(false);
        } catch (e) {
            console.error("Save payout details error:", e);
            toast({ variant: 'destructive', title: "Update Failed" });
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleCopyCode = (code: string) => {
        navigator.clipboard.writeText(code);
        toast({ title: "Signal Copied ✓" });
    };

    // --- RENDER GUARDS ---
    if (!areServicesAvailable || isAmbLoading) {
        return (
            <div className="h-full bg-[#050505] flex flex-col items-center justify-center space-y-6">
                <Loader2 className="w-16 h-16 text-blue-500 animate-spin" />
                <p className="text-[10px] font-black uppercase text-blue-500 tracking-[0.5em] animate-pulse">Synchronizing Universal Hub...</p>
            </div>
        );
    }

    if (!ambassador) {
        return (
            <div className="h-full bg-[#0d1117] flex flex-col items-center justify-center p-10 text-center space-y-8 animate-in zoom-in-95 duration-1000">
                <div className="relative group">
                    <div className="absolute inset-0 bg-blue-500 blur-3xl opacity-10 group-hover:opacity-30 transition-opacity rounded-full animate-pulse"></div>
                    <div className="relative p-12 bg-[#161b22] border-4 border-black rounded-[3rem] shadow-2xl flex flex-col items-center gap-6">
                        <Rocket className="w-24 h-24 text-blue-500 animate-bounce" />
                        <h2 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter text-white drop-shadow-lg">Earn Money With Us</h2>
                    </div>
                </div>
                <div className="space-y-3">
                    <p className="text-lg font-bold text-gray-500 uppercase tracking-widest max-w-sm mx-auto leading-relaxed">
                        Join as YouTuber, Influencer, Campus Ambassador or Recruiter.
                    </p>
                </div>
                <Button onClick={() => setIsJoinDialogOpen(true)} className="h-20 px-12 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-xl rounded-2xl shadow-[0_20px_50px_rgba(37,99,235,0.3)] border-b-[10px] border-blue-950 active:border-b-0 active:translate-y-2 transition-all">
                    START MY MISSION <ChevronRight className="ml-3 w-8 h-8" />
                </Button>

                <Dialog open={isJoinDialogOpen} onOpenChange={setIsJoinDialogOpen}>
                    <DialogContent className="max-w-xl bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[3rem] p-0 overflow-hidden shadow-2xl m-2">
                        <DialogHeader className="p-8 bg-black text-white border-b-8 border-blue-600">
                            <DialogTitle className="text-2xl font-black italic uppercase tracking-tighter">Application Hub</DialogTitle>
                            <DialogDescription className="text-gray-500 font-bold uppercase tracking-widest mt-1">Initialize Marketing Identity</DialogDescription>
                        </DialogHeader>
                        <form onSubmit={handleJoin} className="p-8 sm:p-10 space-y-8 bg-black/5 dark:bg-black/20">
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Identity Name*</Label>
                                <Input value={formData.fullName} onChange={e => setFormData({...formData, fullName: e.target.value})} className="h-14 bg-white dark:bg-black border-2 border-black rounded-xl font-black uppercase italic px-6 text-foreground" required />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Mobile Line*</Label>
                                    <Input value={formData.mobile} onChange={e => setFormData({...formData, mobile: e.target.value})} className="h-14 bg-white dark:bg-black border-2 border-black rounded-xl font-black tracking-widest px-6 text-foreground" required />
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">City Hub*</Label>
                                    <Input value={formData.city} onChange={e => setFormData({...formData, city: e.target.value})} className="h-14 bg-white dark:bg-black border-2 border-black rounded-xl font-black uppercase px-6 text-foreground" required />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Marketing Category*</Label>
                                <Select value={formData.category} onValueChange={v => setFormData({...formData, category: v})}>
                                    <SelectTrigger className="h-14 bg-white dark:bg-black border-2 border-black rounded-xl font-black uppercase text-xs text-foreground">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="bg-[#161b22] border-4 border-black text-white">
                                        {categories.map(c => <SelectItem key={c} value={c} className="text-xs font-black uppercase">{c}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <Button type="submit" disabled={isSubmitting} className="w-full h-16 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase rounded-2xl shadow-xl border-b-8 border-blue-950 active:border-b-0 transition-all">
                                {isSubmitting ? <Loader2 className="animate-spin mr-3" /> : "SUBMIT APPLICATION SIGNAL"}
                            </Button>
                        </form>
                    </DialogContent>
                </Dialog>
            </div>
        );
    }

    return (
        <div className="h-full bg-[#0d1117] text-white flex flex-col overflow-hidden font-sans">
            <ScrollArea className="flex-1">
                <div className="p-4 sm:p-10 max-w-[1400px] mx-auto space-y-10 pb-40">
                    
                    {/* Header */}
                    <div className="flex flex-col lg:flex-row items-center justify-between gap-8 bg-gradient-to-r from-blue-600/30 to-transparent p-8 rounded-[3rem] border border-blue-500/20 shadow-2xl relative overflow-hidden group">
                        <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:rotate-12 transition-transform duration-700"><Rocket className="w-48 h-48 text-blue-500" /></div>
                        <div className="flex items-center gap-8 text-center sm:text-left relative z-10">
                            <div className="w-24 h-24 rounded-[2rem] border-4 border-blue-500 p-1 bg-white shadow-2xl flex-shrink-0">
                                <Avatar className="h-full w-full rounded-[1.5rem]"><AvatarFallback className="bg-blue-600 text-white font-black text-4xl">{ambassador.name?.[0] || 'A'}</AvatarFallback></Avatar>
                            </div>
                            <div className="space-y-2">
                                <Badge className="bg-blue-600 text-white border-none px-6 h-6 font-black uppercase tracking-widest text-[9px] mb-2">{ambassador.category} NODE</Badge>
                                <h1 className="text-4xl sm:text-5xl font-black italic uppercase tracking-tighter text-white leading-none">{ambassador.name}</h1>
                                <p className="text-xs font-black text-blue-400 tracking-[0.3em] uppercase">ID: {ambassador.id}</p>
                            </div>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-4 relative z-10 w-full lg:w-auto">
                            <Card className="bg-black/60 border-2 border-blue-500/30 rounded-2xl p-6 flex-1 lg:w-64 text-center group/wallet">
                                <p className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-1 group-hover/wallet:text-blue-400">AVAILABLE CAPITAL</p>
                                <p className="text-4xl font-black italic text-[#00c853]">₹{ambassador.wallet?.toLocaleString() || 0}</p>
                            </Card>
                            <Button onClick={() => setIsWithdrawOpen(true)} className="h-full px-8 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase rounded-2xl shadow-xl border-b-8 border-blue-950 active:border-b-0">WITHDRAW</Button>
                        </div>
                    </div>

                    {/* Stats */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
                        <StatItem label="TOTAL REVENUE" value={`₹${ambassador.earnings || 0}`} icon={TrendingUp} color="text-emerald-500" bg="bg-emerald-500/10" />
                        <StatItem label="VENDORS RECRUITED" value={ambassador.vendorsCount || 0} icon={UserPlus} color="text-blue-500" bg="bg-blue-500/10" />
                        <StatItem label="KYC STATUS" value={ambassador.kycStatus || 'Incomplete'} icon={ShieldCheck} color="text-orange-500" bg="bg-orange-500/10" />
                        <StatItem label="REWARD SIGNAL" value="10%" icon={Gift} color="text-purple-500" bg="bg-purple-500/10" />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
                        {/* Marketing Kit */}
                        <div className="space-y-10">
                            <Card className="bg-[#161b22] border-[4px] border-black rounded-[3rem] p-10 shadow-2xl border-b-[20px] border-t-blue-600 space-y-10">
                                <div className="space-y-2">
                                    <h3 className="text-2xl font-black italic uppercase text-white tracking-tighter">Marketing Kit</h3>
                                    <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Universal Affiliate Tools</p>
                                </div>
                                
                                <div className="space-y-8">
                                    <div className="space-y-4">
                                        <Label className="text-[10px] font-black uppercase text-blue-500 tracking-widest ml-2">MY MASTER ID (RECRUITER)</Label>
                                        <div className="flex gap-2">
                                            <Input readOnly value={ambassador.id} className="h-16 bg-black/40 border-2 border-black rounded-2xl font-black italic text-xl text-blue-500 px-6 uppercase shadow-inner" />
                                            <Button onClick={() => handleCopyCode(ambassador.id)} size="icon" className="h-16 w-16 bg-black rounded-2xl border-2 border-black hover:bg-blue-600 transition-all shadow-xl"><Copy className="w-6 h-6"/></Button>
                                        </div>
                                    </div>
                                    <div className="space-y-4">
                                        <Label className="text-[10px] font-black uppercase text-orange-500 tracking-widest ml-2">PROMO CODE (OFFERS)</Label>
                                        <div className="flex gap-2">
                                            <Input readOnly value={ambassador.promoCode} className="h-16 bg-black/40 border-2 border-black rounded-2xl font-black italic text-xl text-orange-500 px-6 uppercase shadow-inner" />
                                            <Button onClick={() => handleCopyCode(ambassador.promoCode)} size="icon" className="h-16 w-16 bg-black rounded-2xl border-2 border-black hover:bg-orange-500 transition-all shadow-xl"><Copy className="w-6 h-6"/></Button>
                                        </div>
                                    </div>
                                    <Button onClick={() => handleCopyCode(`${window.location.origin}/join?ref=${ambassador.id}`)} className="w-full h-16 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase rounded-2xl shadow-xl border-b-8 border-blue-950 active:border-b-0 transition-all">
                                        <Share2 className="mr-3 w-6 h-6" /> BROADCAST INVITE LINK
                                    </Button>
                                </div>
                            </Card>

                            <Card className="bg-[#161b22] border-[4px] border-black rounded-[3rem] p-8 shadow-2xl border-b-[15px] border-t-orange-500 text-center space-y-6">
                                <div className="p-4 bg-orange-600/10 rounded-2xl w-fit mx-auto border-2 border-dashed border-orange-600/30">
                                    <ShieldCheck className="w-10 h-10 text-orange-500" />
                                </div>
                                <div className="space-y-1">
                                    <h4 className="font-black italic uppercase text-lg">Settlement Vault</h4>
                                    <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Payout & KYC Configuration</p>
                                </div>
                                <Button onClick={() => setIsPayoutSettingsOpen(true)} variant="outline" className="w-full border-black border-2 bg-white/5 text-white font-black uppercase text-[10px] h-12 rounded-xl">MANAGE PAYOUT NODES</Button>
                            </Card>
                        </div>

                        {/* Recent Recruits & History */}
                        <Card className="lg:col-span-2 bg-[#161b22] border-[4px] border-black rounded-[3rem] overflow-hidden shadow-2xl border-b-[20px] border-t-emerald-600">
                             <Tabs defaultValue="recruits" className="w-full h-full flex flex-col">
                                <TabsList className="bg-black/60 p-4 border-b border-white/5 h-20 rounded-none flex-shrink-0 justify-start gap-4">
                                    <TabsTrigger value="recruits" className="data-[state=active]:bg-emerald-600 text-xs font-black uppercase h-full px-10 rounded-xl">RECRUITMENT PULSE</TabsTrigger>
                                    <TabsTrigger value="settlements" className="data-[state=active]:bg-blue-600 text-xs font-black uppercase h-full px-10 rounded-xl">SETTLEMENT LOGS</TabsTrigger>
                                </TabsList>
                                <TabsContent value="recruits" className="flex-1 overflow-hidden m-0">
                                    {recruits && recruits.length > 0 ? (
                                        <div className="divide-y-2 divide-black/5">
                                            {recruits.map(node => (
                                                <div key={node.id} className="p-6 flex items-center justify-between hover:bg-white/[0.02] transition-colors">
                                                    <div className="flex items-center gap-5">
                                                        <div className="w-12 h-12 bg-white/5 rounded-2xl flex items-center justify-center border-2 border-white/10">
                                                            <Store className="w-6 h-6 text-emerald-500" />
                                                        </div>
                                                        <div className="text-left">
                                                            <h4 className="font-black italic uppercase text-sm">{node.businessDetails?.name || 'NEW NODE'}</h4>
                                                            <p className="text-[9px] font-bold text-gray-500 uppercase tracking-widest">JOINED: {node.createdAt?.toDate ? new Date(node.createdAt.toDate()).toLocaleDateString() : 'N/A'}</p>
                                                        </div>
                                                    </div>
                                                    <div className="text-right space-y-1">
                                                        <Badge className="bg-blue-600/10 text-blue-500 border-none text-[8px] font-black uppercase">REWARD CREDITED ✓</Badge>
                                                        <p className="text-sm font-black italic text-emerald-500">+ ₹200</p>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="py-24 text-center opacity-20 grayscale flex flex-col items-center gap-6">
                                            <div className="p-10 border-4 border-dashed border-white rounded-full"><Users className="w-20 h-20" /></div>
                                            <p className="text-xl font-black uppercase italic tracking-[0.4em]">No Active Recruits Detected</p>
                                        </div>
                                    )}
                                </TabsContent>
                                <TabsContent value="settlements" className="flex-1 overflow-hidden m-0">
                                    {withdrawalHistory && withdrawalHistory.length > 0 ? (
                                        <div className="divide-y-2 divide-black/5">
                                            {withdrawalHistory.map(log => (
                                                <div key={log.id} className="p-6 flex items-center justify-between hover:bg-white/[0.02] transition-colors">
                                                    <div className="flex items-center gap-5">
                                                        <div className="w-12 h-12 bg-blue-500/10 rounded-2xl flex items-center justify-center border-2 border-blue-500/20">
                                                            <Banknote className="w-6 h-6 text-blue-500" />
                                                        </div>
                                                        <div className="text-left">
                                                            <h4 className="font-black italic uppercase text-sm">₹{log.amount.toLocaleString()} Withdrawal</h4>
                                                            <p className="text-[9px] font-bold text-gray-500 uppercase tracking-widest">VIA {log.method} • {log.createdAt?.toDate ? new Date(log.createdAt.toDate()).toLocaleDateString() : 'N/A'}</p>
                                                        </div>
                                                    </div>
                                                    <Badge className={cn("px-4 py-1.5 border-none font-black text-[9px] uppercase shadow-lg", 
                                                        log.status === 'Paid' ? 'bg-green-600' : 'bg-orange-600')}>
                                                        {log.status}
                                                    </Badge>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="py-24 text-center opacity-20 grayscale flex flex-col items-center gap-6">
                                            <div className="p-10 border-4 border-dashed border-white rounded-full"><Clock className="w-20 h-20" /></div>
                                            <p className="text-xl font-black uppercase italic tracking-[0.5em]">No Settlements Processed</p>
                                        </div>
                                    )}
                                </TabsContent>
                             </Tabs>
                        </Card>
                    </div>

                </div>
            </ScrollArea>

            {/* --- WITHDRAWAL DIALOG --- */}
            <Dialog open={isWithdrawOpen} onOpenChange={setIsWithdrawOpen}>
                <DialogContent className="max-w-md bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[3rem] p-0 overflow-hidden shadow-2xl m-2">
                    <DialogHeader className="p-8 bg-black text-white border-b-8 border-blue-600 flex flex-row items-center gap-4">
                        <div className="p-3 bg-blue-600 rounded-2xl shadow-xl transform rotate-[-3deg]"><Wallet className="w-8 h-8 text-white" /></div>
                        <div>
                            <DialogTitle className="text-2xl font-black italic uppercase tracking-tighter">Settlement Hub</DialogTitle>
                            <DialogDescription className="text-gray-500 font-bold uppercase tracking-widest mt-1">Capital Transfer Request</DialogDescription>
                        </div>
                    </DialogHeader>
                    <div className="p-8 sm:p-10 space-y-10">
                        <div className="p-6 bg-emerald-600/10 rounded-[2.5rem] border-4 border-dashed border-emerald-600/30 text-center space-y-1">
                            <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">AVAILABLE TO WITHDRAW</p>
                            <h3 className="text-5xl font-black italic text-emerald-500 leading-none">₹{ambassador?.wallet || 0}</h3>
                        </div>
                        <div className="space-y-4">
                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-2">WITHDRAWAL MAGNITUDE (₹)*</Label>
                            <Input 
                                type="number" 
                                value={withdrawAmount} 
                                onChange={e => setWithdrawAmount(e.target.value)}
                                className="h-16 bg-black/5 border-2 border-black rounded-2xl font-black text-3xl text-center text-blue-600 shadow-inner" 
                                placeholder="MIN 100"
                            />
                            <p className="text-[8px] font-bold text-gray-500 text-center uppercase tracking-widest">Processing Node Fee: ₹0.00</p>
                        </div>
                        <div className="flex gap-4">
                            <DialogClose asChild><Button variant="ghost" className="flex-1 h-16 font-black uppercase text-gray-500">ABORT</Button></DialogClose>
                            <Button onClick={handleWithdraw} disabled={isSubmitting} className="flex-[2] h-16 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase rounded-2xl shadow-xl border-b-8 border-blue-950 active:border-b-0">
                                {isSubmitting ? <Loader2 className="animate-spin" /> : "INITIATE TRANSFER"}
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            {/* --- PAYOUT & KYC SETTINGS DIALOG --- */}
            <Dialog open={isPayoutSettingsOpen} onOpenChange={setIsPayoutSettingsOpen}>
                <DialogContent className="max-w-xl bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[3rem] p-0 overflow-hidden shadow-2xl m-2 flex flex-col h-[90vh]">
                    <DialogHeader className="p-8 bg-black text-white border-b-8 border-orange-500 flex flex-row items-center gap-4">
                        <div className="p-3 bg-orange-500 rounded-2xl shadow-xl transform rotate-3"><Landmark className="w-8 h-8 text-black" /></div>
                        <div>
                            <DialogTitle className="text-2xl font-black italic uppercase tracking-tighter">Settlement Vault</DialogTitle>
                            <DialogDescription className="text-gray-500 font-bold uppercase tracking-widest mt-1">Payout & KYC Configuration</DialogDescription>
                        </div>
                    </DialogHeader>
                    <ScrollArea className="flex-1 bg-black/5 dark:bg-black/20">
                        <div className="p-8 sm:p-10 space-y-10 pb-40">
                            
                            {/* KYC Section */}
                            <div className="space-y-6">
                                <div className="flex items-center gap-3"><ShieldCheck className="w-6 h-6 text-orange-500"/><h4 className="font-black italic uppercase text-lg text-left">Identity Verification (KYC)</h4></div>
                                <div className="space-y-4">
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1 text-left block">AADHAAR / PAN CARD NUMBER*</Label>
                                        <Input value={payoutDetails.kycAadhaar} onChange={e => setPayoutDetails({...payoutDetails, kycAadhaar: e.target.value.toUpperCase()})} className="h-14 bg-white dark:bg-black border-2 border-black rounded-xl font-black tracking-widest px-6" placeholder="XXXX-XXXX-XXXX" />
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="aspect-video rounded-xl border-2 border-dashed border-black/10 bg-black/5 flex flex-col items-center justify-center gap-2 cursor-pointer hover:border-orange-500 transition-all">
                                            <Camera className="w-6 h-6 text-gray-400" />
                                            <span className="text-[8px] font-black uppercase">Front Photo</span>
                                        </div>
                                        <div className="aspect-video rounded-xl border-2 border-dashed border-black/10 bg-black/5 flex flex-col items-center justify-center gap-2 cursor-pointer hover:border-orange-500 transition-all">
                                            <Camera className="w-6 h-6 text-gray-400" />
                                            <span className="text-[8px] font-black uppercase">Back Photo</span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="h-[2px] w-full bg-black/5"></div>

                            {/* Bank Section */}
                            <div className="space-y-6">
                                <div className="flex items-center gap-3"><Landmark className="w-6 h-6 text-blue-500"/><h4 className="font-black italic uppercase text-lg text-left">Bank Settlement Node</h4></div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1 text-left block">BANK NAME</Label>
                                        <Input value={payoutDetails.bankName} onChange={e => setPayoutDetails({...payoutDetails, bankName: e.target.value})} className="h-12 bg-white dark:bg-black border-2 border-black rounded-xl font-bold uppercase italic px-4" />
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1 text-left block">IFSC CODE</Label>
                                        <Input value={payoutDetails.ifscCode} onChange={e => setPayoutDetails({...payoutDetails, ifscCode: e.target.value.toUpperCase()})} className="h-12 bg-white dark:bg-black border-2 border-black rounded-xl font-black tracking-widest px-4" />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1 text-left block">ACCOUNT NUMBER*</Label>
                                    <Input value={payoutDetails.accountNo} onChange={e => setPayoutDetails({...payoutDetails, accountNo: e.target.value})} className="h-14 bg-white dark:bg-black border-2 border-black rounded-xl font-black text-xl tracking-widest px-6" />
                                </div>
                            </div>

                            <div className="h-[2px] w-full bg-black/5"></div>

                            {/* UPI Section */}
                            <div className="space-y-6">
                                <div className="flex items-center gap-3"><QrCode className="w-6 h-6 text-pink-500"/><h4 className="font-black italic uppercase text-lg text-left">UPI Protocol (VPA)</h4></div>
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1 text-left block">UPI IDENTIFIER (VPA)*</Label>
                                    <Input value={payoutDetails.upiId} onChange={e => setPayoutDetails({...payoutDetails, upiId: e.target.value})} className="h-14 bg-white dark:bg-black border-2 border-black rounded-xl font-black italic text-pink-500 text-xl px-6 shadow-inner" placeholder="name@bank" />
                                </div>
                            </div>
                        </div>
                    </ScrollArea>
                    <DialogFooter className="p-8 bg-black border-t-4 border-orange-500">
                        <Button onClick={handleSavePayoutDetails} disabled={isSubmitting} className="w-full h-16 bg-orange-600 hover:bg-orange-700 text-white font-black uppercase text-lg rounded-2xl shadow-xl border-b-8 border-orange-950 active:border-b-0 transition-all">
                            {isSubmitting ? <Loader2 className="animate-spin mr-3" /> : <Save className="mr-3 w-6 h-6" />} SYNCHRONIZE VAULT NODES
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}

function StatItem({ label, value, icon: Icon, color, bg }: any) {
    return (
        <Card className="bg-[#161b22] border-4 border-black rounded-3xl p-6 shadow-xl border-b-[10px] border-black group hover:border-blue-500 transition-all overflow-hidden relative">
            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity"><Icon className="w-16 h-16" /></div>
            <div className="flex flex-col items-center text-center space-y-3 relative z-10">
                <div className={cn("p-4 rounded-2xl shadow-xl transform group-hover:rotate-12 transition-transform", bg)}>
                    <Icon className={cn("w-6 h-6", color)} />
                </div>
                <div className="space-y-1 overflow-hidden w-full text-center">
                    <p className="text-[7px] font-black text-gray-500 uppercase tracking-widest truncate">{label}</p>
                    <h3 className={cn("text-2xl font-black italic tracking-tighter truncate leading-none", color)}>{value}</h3>
                </div>
            </div>
        </Card>
    );
}
