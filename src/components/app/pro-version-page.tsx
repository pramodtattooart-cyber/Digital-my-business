
'use client';

import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { 
    CheckCircle, 
    Zap, 
    ShieldCheck, 
    Crown, 
    CreditCard, 
    Loader2, 
    Sparkles, 
    X, 
    ChevronRight,
    Lock,
    Globe,
    Activity,
    Smartphone,
    Star,
    Rocket,
    Gift,
    IndianRupee,
    ArrowUpRight
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useAppState, type SubscriptionPlan } from '@/context/app-state-provider';
import { useUser, useFirebase } from '@/firebase';
import { doc, updateDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';

export default function ProVersionPage() {
    const { toast } = useToast();
    const { firestore } = useFirebase();
    const { user } = useUser();
    const { vendorSubscription, setHomeScreen, subscriptionPlans, t } = useAppState();

    const [isPaymentSheetOpen, setIsPaymentSheetOpen] = useState(false);
    const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan | null>(null);
    const [isProcessing, setIsProcessing] = useState(false);

    const handleUpgradeTrigger = (plan: SubscriptionPlan) => {
        setSelectedPlan(plan);
        setIsPaymentSheetOpen(true);
    };

    const handleFinalPayment = async () => {
        if (!firestore || !user || !selectedPlan) return;
        setIsProcessing(true);
        
        const expiryDate = new Date(Date.now() + (selectedPlan.durationDays || 30) * 24 * 60 * 60 * 1000).toISOString();

        const subData = {
            planId: selectedPlan.id,
            planName: selectedPlan.name,
            status: selectedPlan.isTrial ? 'TRIAL' : 'ACTIVE',
            startDate: new Date().toISOString(),
            expiryDate: expiryDate,
            nextBillingDate: expiryDate,
            autoRenew: selectedPlan.isRecurring,
            amount: selectedPlan.offerPrice || selectedPlan.price,
            updatedAt: serverTimestamp()
        };

        try {
            await updateDoc(doc(firestore, 'users', user.uid), {
                subscription: subData,
                updatedAt: serverTimestamp()
            });

            setIsProcessing(false);
            setIsPaymentSheetOpen(false);
            toast({
                title: "SUBSCRIPTION ACTIVATED ✓",
                description: `Successfully synchronized with ${selectedPlan.name} node.`,
            });
            setHomeScreen('Home');
        } catch (e) {
            console.error(e);
            setIsProcessing(false);
            toast({ variant: 'destructive', title: 'Settlement Error', description: 'Payment recorded but node sync failed.' });
        }
    };

    if (vendorSubscription?.status === 'ACTIVE' || vendorSubscription?.status === 'TRIAL') {
        return (
            <div className="h-full bg-[#0d1117] flex flex-col items-center justify-center p-10 text-center space-y-8 animate-in fade-in zoom-in duration-700">
                 <div className="relative">
                    <div className="absolute inset-0 bg-yellow-500 blur-3xl opacity-20 rounded-full animate-pulse"></div>
                    <div className="relative p-10 bg-gradient-to-br from-yellow-400 to-orange-600 rounded-[3rem] shadow-2xl border-4 border-black transform hover:rotate-6 transition-all">
                        <Crown className="w-24 h-24 text-black" />
                    </div>
                </div>
                <div className="space-y-3">
                    <h1 className="text-4xl sm:text-6xl font-black italic uppercase tracking-tighter text-white">SUPREME STATUS ACTIVE</h1>
                    <p className="text-[#FF8C00] font-black tracking-[0.4em] uppercase text-xs sm:text-sm">UNLIMITED NEURAL ACCESS ENABLED ✓</p>
                </div>
                <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-10 shadow-[0_40px_80px_rgba(0,0,0,0.8)] border-b-[20px] max-w-md w-full">
                    <div className="space-y-6">
                        <div className="flex justify-between items-center border-b border-white/5 pb-4">
                            <span className="text-[10px] font-black uppercase text-gray-500 tracking-widest">ACTIVE PLAN</span>
                            <Badge className="bg-blue-600 text-white border-none font-black text-[10px] px-6 h-8 rounded-xl shadow-lg">{vendorSubscription.planName}</Badge>
                        </div>
                        <div className="flex justify-between items-center border-b border-white/5 pb-4">
                            <span className="text-[10px] font-black uppercase text-gray-500 tracking-widest">VALID UNTIL</span>
                            <span className="text-sm font-black text-white italic">{new Date(vendorSubscription.expiryDate).toLocaleDateString()}</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-[10px] font-black uppercase text-gray-500 tracking-widest">STATUS</span>
                            <Badge className="bg-green-600 text-white border-none font-black text-[9px] uppercase px-4 h-6 animate-pulse">LIVE SYNC</Badge>
                        </div>
                    </div>
                </Card>
                <div className="flex gap-4">
                    <Button onClick={() => setHomeScreen('Home')} className="h-16 px-10 bg-white text-black font-black uppercase italic rounded-2xl shadow-xl border-b-8 border-gray-300 active:border-b-0 transition-all">BACK TO HUB</Button>
                    <Button variant="outline" className="h-16 px-10 border-4 border-black bg-black text-white font-black uppercase italic rounded-2xl shadow-xl">MANAGE BILLING</Button>
                </div>
            </div>
        );
    }

    return (
        <div className="p-4 sm:p-10 bg-[#050505] h-full overflow-y-auto selection:bg-[#e91e63] font-sans">
            <div className="max-w-[1500px] mx-auto space-y-16 pb-48 text-left">
                
                <div className="text-center space-y-6 animate-in slide-in-from-top-10 duration-1000">
                    <Badge className="bg-gradient-to-r from-blue-600 to-[#e91e63] text-white border-none px-10 py-2 rounded-full font-black uppercase text-[10px] tracking-[0.4em] shadow-2xl animate-bounce">THE SUPREME UPGRADE</Badge>
                    <h1 className="text-4xl sm:text-8xl font-black italic uppercase tracking-tighter text-white leading-none drop-shadow-[0_10px_30px_rgba(255,255,255,0.1)]">Choose Your Plan</h1>
                    <p className="text-lg sm:text-3xl font-black text-gray-500 max-w-3xl mx-auto leading-tight italic uppercase tracking-widest">
                        Unlock powerful neural tools to scale your empire to the next dimension.
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
                    {subscriptionPlans.map((plan) => (
                        <Card key={plan.id} className="bg-[#161b22] border-[4px] border-black rounded-[3.5rem] shadow-[0_50px_100px_rgba(0,0,0,0.5)] flex flex-col h-full hover:border-[#FF8C00] transition-all border-b-[25px] group relative overflow-hidden active:translate-y-2 active:shadow-none">
                            <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:rotate-12 transition-transform duration-1000 group-hover:opacity-10"><Crown className="w-40 h-40 text-[#FF8C00]" /></div>
                            
                            <CardHeader className="p-8 sm:p-10 text-center border-b border-white/5 relative z-10">
                                <Badge style={{ backgroundColor: plan.badgeColor }} className="text-black font-black uppercase text-[8px] px-6 h-6 mb-6 mx-auto w-fit shadow-xl border-2 border-black/20">{plan.badge}</Badge>
                                <CardTitle className="text-2xl sm:text-3xl font-black text-white italic uppercase tracking-tighter drop-shadow-md">{plan.name}</CardTitle>
                                <p className="text-[9px] font-bold text-gray-600 uppercase tracking-[0.5em] mt-3">TIER: {plan.id.toUpperCase()} NODE</p>
                            </CardHeader>

                            <CardContent className="p-8 sm:p-10 space-y-10 flex-1 relative z-10">
                                <div className="text-center space-y-2">
                                    <div className="flex items-baseline justify-center gap-3">
                                        {plan.offerPrice < plan.price && (
                                            <span className="text-gray-600 font-bold line-through text-xl">₹{plan.price}</span>
                                        )}
                                        <span className="text-6xl sm:text-7xl font-black text-white italic tracking-tighter drop-shadow-[0_10px_20px_rgba(255,255,255,0.1)]">
                                            ₹{plan.offerPrice ?? plan.price}
                                        </span>
                                    </div>
                                    <p className="text-[10px] font-black text-blue-500 uppercase tracking-widest bg-blue-500/5 py-2 rounded-xl border border-blue-500/10">Valid for {plan.durationDays} Days</p>
                                </div>

                                <div className="space-y-4 pt-6">
                                    {plan.features?.map((feat, idx) => (
                                        <div key={idx} className="flex items-center gap-4 group/item">
                                            <div className="p-1.5 bg-green-500/10 rounded-lg group-hover/item:scale-110 transition-transform"><CheckCircle className="w-3.5 h-3.5 text-green-500" /></div>
                                            <span className="text-[11px] font-black uppercase italic text-gray-400 group-hover/item:text-white transition-colors">{feat}</span>
                                        </div>
                                    ))}
                                </div>

                                {plan.isTrial && (
                                    <div className="p-4 bg-pink-600/10 rounded-2xl border-2 border-dashed border-pink-500/30 text-center animate-pulse">
                                        <p className="text-[9px] font-black text-pink-500 uppercase leading-relaxed tracking-widest">
                                            Renews at ₹299/Mo after 1 month unless cancelled.
                                        </p>
                                    </div>
                                )}
                            </CardContent>

                            <CardFooter className="p-8 sm:p-10 pt-0 relative z-10">
                                <Button 
                                    onClick={() => handleUpgradeTrigger(plan)}
                                    className="w-full h-16 sm:h-20 bg-white hover:bg-[#FF8C00] text-black font-black uppercase italic tracking-[0.2em] rounded-2xl shadow-[0_20px_40px_rgba(0,0,0,0.3)] border-b-[10px] border-gray-300 active:border-b-0 active:translate-y-2 transition-all text-xs sm:text-sm group"
                                >
                                    ACTIVATE PROTOCOL <ChevronRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
                                </Button>
                            </CardFooter>
                        </Card>
                    ))}
                </div>
            </div>

            {/* Payment Gateway Sheet */}
            <Dialog open={isPaymentSheetOpen} onOpenChange={setIsPaymentSheetOpen}>
                <DialogContent className="max-w-lg bg-[#0d1117] border-4 border-black text-white rounded-[3.5rem] p-0 overflow-hidden shadow-[0_60px_120px_-20px_rgba(0,0,0,1)]">
                    <DialogHeader className="p-8 sm:p-12 bg-[#161b22] border-b-8 border-[#FF8C00] flex flex-row items-center justify-between">
                        <div className="space-y-2">
                            <Badge className="bg-[#FF8C00] text-black font-black uppercase text-[8px] px-4 mb-2 shadow-lg">SECURE NODE</Badge>
                            <DialogTitle className="text-3xl font-black italic uppercase tracking-tighter text-white">Settlement Hub</DialogTitle>
                            <DialogDescription className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-1">
                                Processing {selectedPlan?.name} Sync
                            </DialogDescription>
                        </div>
                        <div className="p-5 bg-black/40 rounded-3xl border-2 border-white/5 shadow-2xl"><CreditCard className="w-10 h-10 text-[#FF8C00]" /></div>
                    </DialogHeader>
                    
                    <div className="p-8 sm:p-12 space-y-10">
                        {isProcessing ? (
                            <div className="py-20 text-center space-y-10 animate-in zoom-in duration-500">
                                <div className="relative inline-block">
                                     <div className="absolute inset-0 bg-blue-500 blur-[80px] opacity-20 animate-pulse rounded-full"></div>
                                     <Loader2 className="w-32 h-32 text-blue-500 animate-spin relative z-10" />
                                </div>
                                <div className="space-y-4">
                                     <h4 className="text-3xl font-black italic uppercase tracking-widest text-white animate-pulse">Synchronizing Capital</h4>
                                     <p className="text-[10px] font-bold text-blue-600 uppercase tracking-[0.5em] italic">Handshake Protocol: SECURE GATEWAY</p>
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-12">
                                <div className="p-10 bg-black/60 border-4 border-black rounded-[2.5rem] space-y-8 relative overflow-hidden group shadow-inner">
                                    <div className="absolute -right-4 -top-4 opacity-5 group-hover:rotate-12 transition-transform"><Zap className="w-40 h-40" /></div>
                                    <div className="flex justify-between items-center text-[10px] font-black uppercase text-gray-600 tracking-[0.3em] relative z-10">
                                        <span>PROTOCOL ID</span>
                                        <span className="text-blue-500">#{Math.floor(100000 + Math.random() * 900000)}</span>
                                    </div>
                                    <div className="h-[2px] w-full bg-white/10 my-2"></div>
                                    <div className="flex justify-between items-end relative z-10">
                                        <div className="space-y-1">
                                            <span className="text-[10px] font-black uppercase text-gray-500 mb-1 block tracking-widest">NET MAGNITUDE</span>
                                            <span className="text-7xl font-black italic text-[#00c853] drop-shadow-2xl">₹{selectedPlan?.offerPrice || selectedPlan?.price}</span>
                                        </div>
                                        <Badge className="bg-white/5 text-gray-400 border-none font-black text-[9px] mb-2 px-3 h-6 uppercase">{selectedPlan?.durationDays === 365 ? 'YEARLY' : '30-DAY SYNC'}</Badge>
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    <Button onClick={handleFinalPayment} className="w-full h-24 bg-[#00c853] hover:bg-green-600 text-white font-black uppercase tracking-[0.4em] text-xl rounded-3xl shadow-[0_20px_50px_rgba(0,128,0,0.3)] border-b-[15px] border-green-950 active:border-b-0 active:translate-y-3 transition-all group overflow-hidden relative">
                                        <div className="absolute inset-0 bg-white/10 -translate-x-full group-hover:animate-shimmer pointer-events-none"></div>
                                        INITIATE SETTLEMENT <ChevronRight className="ml-3 w-8 h-8 group-hover:translate-x-2 transition-transform" />
                                    </Button>
                                    <p className="text-[8px] font-bold text-gray-600 uppercase text-center tracking-widest italic">By clicking, you authorize the neural handshake with the central clearing hub.</p>
                                </div>
                            </div>
                        )}
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
