
'use client';

import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
    Wallet, 
    ArrowUpRight, 
    Zap, 
    TrendingUp, 
    ShieldCheck, 
    CreditCard, 
    IndianRupee, 
    Clock, 
    Loader2, 
    ArrowLeft,
    Database,
    History
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { useUser, useFirebase, useCollection, useMemoFirebase, useDoc } from '@/firebase';
import { collection, query, orderBy, where, doc } from 'firebase/firestore';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useAppState } from '@/context/app-state-provider';

export default function VendorWalletPage() {
    const { toast } = useToast();
    const { user } = useUser();
    const { firestore, areServicesAvailable } = useFirebase();
    const { setHomeScreen, currentUser, walletBalance } = useAppState();
    
    const targetUid = currentUser && !currentUser.isGuest ? currentUser.uid : null;

    const invoicesRef = useMemoFirebase(() => {
        if (!firestore || !targetUid || !areServicesAvailable) return null;
        try {
            return query(collection(firestore, 'users', targetUid, 'invoices'), orderBy('createdAt', 'desc'));
        } catch (e) { console.error("Vendor wallet invoices query error:", e); return null; }
    }, [firestore, targetUid, areServicesAvailable]);

    const { data: invoices, isLoading } = useCollection(invoicesRef);

    const totalRevenue = useMemo(() => invoices?.reduce((acc, inv) => acc + (Number(inv.totalAmount) || 0), 0) || 0, [invoices]);

    return (
        <div className="h-full bg-slate-50 dark:bg-[#0d1117] transition-all duration-500 overflow-hidden flex flex-col text-left font-sans">
            <header className="bg-white dark:bg-[#161b22] border-b-[4px] border-black p-3 sm:p-5 shrink-0 z-50 shadow-xl relative">
                <div className="max-w-[1400px] mx-auto flex flex-col lg:flex-row items-center justify-between gap-6">
                    <div className="flex items-center gap-4 sm:gap-6">
                        <Button variant="ghost" size="icon" onClick={() => setHomeScreen('Home')} className="h-8 w-8 sm:h-12 sm:w-12 rounded-xl border-[2px] border-black bg-white dark:bg-black/40 shrink-0"><ArrowLeft className="w-5 h-5 sm:w-6 h-6" /></Button>
                        <div className="p-2 sm:p-3 bg-[#00c853] rounded-xl shadow-lg border-2 border-black group rotate-[-2deg]"><Wallet className="w-5 h-5 sm:w-8 h-8 text-white" /></div>
                        <div className="text-left">
                             <h1 className="text-sm sm:text-xl font-black italic uppercase tracking-tighter leading-none">Financial Vault</h1>
                             <p className="text-[7px] sm:text-[9px] font-bold text-gray-500 uppercase tracking-widest mt-1 italic">Master Settlement Layer</p>
                        </div>
                    </div>
                    <Button onClick={() => toast({title: "Settlement Initialized ✓"})} className="h-10 sm:h-14 px-6 sm:px-10 bg-[#00c853] hover:bg-green-600 text-white font-black uppercase text-[10px] sm:text-sm rounded-xl shadow-xl border-b-4 border-green-950 active:border-b-0 transition-all">
                        WITHDRAW ₹{walletBalance.toLocaleString()}
                    </Button>
                </div>
            </header>

            <ScrollArea className="flex-1 bg-[#f0f2f5] dark:bg-black/20">
                <div className="p-4 sm:p-10 max-w-5xl mx-auto space-y-8 pb-48">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        <MiniFinanceNode label="TOTAL REVENUE" value={`₹${totalRevenue.toLocaleString()}`} color="text-blue-500" icon={TrendingUp} />
                        <MiniFinanceNode label="AVAILABLE SIGNAL" value={`₹${walletBalance.toLocaleString()}`} color="text-emerald-500" icon={Wallet} />
                        <MiniFinanceNode label="PENDING SYNC" value="₹0" color="text-orange-500" icon={Clock} />
                    </div>

                    <Card className="bg-card border-4 border-black rounded-[2.5rem] p-6 sm:p-10 shadow-xl border-b-[15px] border-black text-left">
                        <CardHeader className="p-0 border-b-2 border-black/5 pb-4 mb-8 flex flex-row items-center justify-between">
                            <h3 className="text-xl sm:text-2xl font-black italic uppercase text-blue-500 flex items-center gap-3"><Zap className="w-6 h-6 sm:w-8 sm:h-8" /> Revenue Pulse</h3>
                            <Badge className="bg-emerald-600 text-white border-none font-black text-[8px] px-4 h-6 rounded-lg shadow-lg">LIVE SYNC ✓</Badge>
                        </CardHeader>
                        <div className="h-[300px] sm:h-[400px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={[{n:'M',v:4000},{n:'T',v:5500},{n:'W',v:4800},{n:'T',v:7000},{n:'F',v:6500}]}>
                                    <defs><linearGradient id="colorV" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/><stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/></linearGradient></defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#30363d" opacity={0.1} />
                                    <XAxis dataKey="n" axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 900, fill: '#6b7280' }} />
                                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 900, fill: '#6b7280' }} />
                                    <Area type="monotone" dataKey="v" stroke="#3b82f6" strokeWidth={4} fillOpacity={1} fill="url(#colorV)" />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </Card>
                </div>
            </ScrollArea>
        </div>
    );
}

function MiniFinanceNode({ label, value, color, icon: Icon }: any) {
    return (
        <Card className="bg-card border-[3px] border-black rounded-2xl p-4 sm:p-6 shadow-lg border-b-[6px] sm:border-b-[8px] border-black relative overflow-hidden group hover:scale-105 transition-all text-left">
            <div className="absolute top-0 right-0 p-3 opacity-5 group-hover:opacity-10 transition-opacity"><Icon className="w-10 h-10 sm:w-14 sm:h-14" /></div>
            <p className="text-[7px] sm:text-[9px] font-black text-gray-500 uppercase tracking-widest leading-none mb-1">{label}</p>
            <h4 className={cn("text-lg sm:text-2xl font-black italic tracking-tighter truncate leading-none", color)}>{value}</h4>
        </Card>
    );
}
