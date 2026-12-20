
'use client';

import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
    Wallet, 
    Briefcase, 
    History, 
    ArrowUpRight, 
    ArrowDownRight, 
    Zap, 
    TrendingUp, 
    ShieldCheck, 
    CreditCard, 
    IndianRupee, 
    Clock, 
    CheckCircle2, 
    Settings,
    FileText,
    Target,
    Send,
    ChevronRight,
    MapPin,
    ArrowRight,
    Search,
    BadgeCheck,
    Lock,
    Unlock,
    Activity,
    Award,
    Hash,
    Loader2
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useAppState } from '@/context/app-state-provider';
import { useUser, useFirebase, useDoc, useMemoFirebase, useCollection } from '@/firebase';
import { doc, collection, query, where, orderBy, limit } from 'firebase/firestore';
import Image from 'next/image';
import { Progress } from '../ui/progress';

export default function WorkerDashboardPage() {
    const { user } = useUser();
    const { firestore } = useFirebase();
    const { setHomeScreen } = useAppState();

    const workerRef = useMemoFirebase(() => {
        if (!firestore || !user) return null;
        return doc(firestore, 'workers', user.uid);
    }, [firestore, user?.uid]);

    const { data: worker, isLoading } = useDoc(workerRef);

    if (isLoading) {
        return <div className="h-full flex items-center justify-center bg-[#0d1117]"><Loader2 className="w-12 h-12 text-blue-500 animate-spin" /></div>;
    }

    if (!worker) {
        return (
            <div className="h-full flex flex-col items-center justify-center p-10 text-center bg-[#0d1117]">
                <Lock className="w-20 h-20 text-red-500 mb-6 opacity-30" />
                <h2 className="text-3xl font-black italic uppercase text-white">Access Denied</h2>
                <p className="text-gray-500 font-bold uppercase text-[10px] mt-2 tracking-widest max-w-xs">You are not registered as a Verified Worker. Please complete the onboarding protocol.</p>
                <Button onClick={() => setHomeScreen('Job House')} className="mt-8 bg-blue-600 text-white font-black h-14 px-10 rounded-xl shadow-xl">FIND JOBS</Button>
            </div>
        );
    }

    return (
        <div className="h-full bg-[#0d1117] text-white flex flex-col overflow-hidden font-sans">
            <ScrollArea className="flex-1">
                <div className="p-4 sm:p-10 max-w-[1400px] mx-auto space-y-12 pb-40">
                    
                    {/* Header */}
                    <div className="flex flex-col lg:flex-row items-center justify-between gap-8 border-b-4 border-black bg-[#161b22] p-8 rounded-[3rem] shadow-2xl relative overflow-hidden group">
                        <div className="absolute top-0 right-0 p-10 opacity-5 group-hover:rotate-12 transition-transform duration-1000"><ShieldCheck className="w-48 h-48 text-blue-600" /></div>
                        <div className="flex flex-col sm:flex-row items-center gap-8 relative z-10 text-center sm:text-left">
                            <div className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-[2.5rem] border-4 border-blue-600 p-1 bg-white shadow-2xl shrink-0 overflow-hidden">
                                <Image src={worker.profilePhoto || "https://i.imgur.com/7k12EPD.png"} alt="P" fill className="object-cover rounded-[2.3rem]" unoptimized />
                            </div>
                            <div className="space-y-2 overflow-hidden">
                                <Badge className="bg-blue-600 text-white border-none font-black text-[10px] uppercase h-6 px-6 shadow-lg italic">VERIFIED WORKER ✓</Badge>
                                <h1 className="text-4xl sm:text-6xl font-black italic uppercase tracking-tighter text-white drop-shadow-lg leading-none truncate">{worker.name}</h1>
                                <p className="text-[10px] font-black text-gray-500 uppercase tracking-[0.4em] flex items-center justify-center sm:justify-start gap-2 italic"><Hash className="w-3 h-3"/> {worker.regId || 'WRK-SYNC'}</p>
                            </div>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-4 relative z-10 w-full lg:w-auto">
                            <Card className="bg-black/60 border-2 border-blue-600/30 rounded-2xl p-6 sm:w-64 text-center shadow-xl border-b-8 border-black">
                                <p className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-1">AVAILABLE CAPITAL</p>
                                <p className="text-4xl font-black italic text-[#00c853]">₹{worker.wallet?.available || 0}</p>
                            </Card>
                            <Button className="h-full bg-blue-600 hover:bg-blue-700 text-white font-black uppercase rounded-2xl shadow-xl border-b-8 border-blue-900 active:border-b-0 transition-all px-8">WITHDRAW</Button>
                        </div>
                    </div>

                    {/* Quick Stats */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
                        <StatItem label="MISSIONS DONE" value="12" icon={CheckCircle2} color="text-emerald-500" bg="bg-emerald-500/10" />
                        <StatItem label="LIFETIME GAIN" value="₹45,800" icon={TrendingUp} color="text-blue-500" bg="bg-blue-500/10" />
                        <StatItem label="RATING NODE" value="4.9/5" icon={Award} color="text-yellow-500" bg="bg-yellow-500/10" />
                        <StatItem label="KYC STATUS" value="VERIFIED" icon={ShieldCheck} color="text-purple-500" bg="bg-purple-500/10" />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                        {/* LEFT: JOBS & TRAINING */}
                        <div className="lg:col-span-8 space-y-12">
                            <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] overflow-hidden shadow-2xl border-b-[20px] border-t-blue-600">
                                <CardHeader className="bg-black/30 p-8 border-b border-white/5 flex flex-row items-center justify-between">
                                    <div className="flex items-center gap-4">
                                        <Briefcase className="w-8 h-8 text-blue-500" />
                                        <CardTitle className="text-2xl font-black italic uppercase tracking-tighter">My Active Missions</CardTitle>
                                    </div>
                                    <Button variant="ghost" className="text-[9px] font-black uppercase text-blue-400">VIEW ALL</Button>
                                </CardHeader>
                                <CardContent className="p-0">
                                    <div className="divide-y-2 divide-white/5">
                                        <ActiveJobNode title="Field Audit Specialist" salary="18,000" location="South Hub" status="In Progress" />
                                        <ActiveJobNode title="Neural Asset Auditor" salary="24,000" location="Global Node" status="Indexing" />
                                    </div>
                                </CardContent>
                            </Card>

                            <Card className="bg-gradient-to-r from-purple-600 to-indigo-700 border-[8px] border-black rounded-[3rem] p-10 text-white shadow-2xl relative overflow-hidden group">
                                <div className="absolute top-0 right-0 p-10 opacity-10 group-hover:rotate-12 transition-transform duration-1000"><Award className="w-48 h-48 text-white" /></div>
                                <div className="relative z-10 space-y-8">
                                    <div className="space-y-2">
                                        <h3 className="text-3xl font-black italic uppercase tracking-tighter drop-shadow-lg">Training Vault</h3>
                                        <p className="text-xs font-bold text-white/60 uppercase tracking-[0.3em]">Master your skills node</p>
                                    </div>
                                    <div className="space-y-3">
                                        <div className="flex justify-between text-[10px] font-black uppercase">
                                            <span>Course Progress</span>
                                            <span>100% COMPLETE ✓</span>
                                        </div>
                                        <Progress value={100} className="h-4 bg-black/40 border-2 border-white/10" />
                                    </div>
                                    <Button className="h-16 px-10 bg-white text-purple-700 hover:bg-gray-100 font-black uppercase rounded-2xl shadow-2xl border-b-8 border-gray-300 active:border-b-0 transition-all">
                                        DOWNLOAD CERTIFICATE <Award className="ml-3 w-6 h-6" />
                                    </Button>
                                </div>
                            </Card>
                        </div>

                        {/* RIGHT: WALLET & ACTIVITY */}
                        <div className="lg:col-span-4 space-y-12">
                            <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-8 shadow-2xl border-b-[20px] border-t-emerald-600 text-center space-y-8">
                                <div className="p-6 bg-emerald-600/10 rounded-[2rem] border-4 border-dashed border-emerald-500/20 w-fit mx-auto relative group">
                                    <IndianRupee className="w-16 h-16 text-[#00c853] animate-pulse" />
                                    <div className="absolute -inset-2 bg-emerald-500/5 blur-xl rounded-full opacity-50"></div>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-[10px] font-black text-gray-500 uppercase tracking-[0.4em]">Available Capital</p>
                                    <h4 className="text-6xl font-black italic text-[#00c853] drop-shadow-lg">₹{worker.wallet?.available || 0}</h4>
                                </div>
                                <div className="flex flex-col gap-3">
                                    <Button className="h-16 bg-[#00c853] hover:bg-green-600 text-white font-black uppercase tracking-widest rounded-2xl shadow-xl border-b-8 border-green-950 active:border-b-0 active:translate-y-2 transition-all">WITHDRAW TO BANK</Button>
                                    <p className="text-[8px] font-bold text-gray-600 uppercase tracking-widest">MINIMUM WITHDRAWAL: ₹500</p>
                                </div>
                            </Card>

                            <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] overflow-hidden shadow-2xl">
                                <CardHeader className="bg-black/30 p-6 border-b border-white/5">
                                    <CardTitle className="text-lg font-black italic uppercase flex items-center gap-3"><History className="w-5 h-5 text-blue-500" /> Activity Node</CardTitle>
                                </CardHeader>
                                <div className="divide-y divide-white/5">
                                    <ActivityRow label="Training Fee Paid" date="2 days ago" amount="- ₹1,999" type="debit" />
                                    <ActivityRow label="Onboarding Bonus" date="2 days ago" amount="+ ₹500" type="credit" />
                                    <ActivityRow label="KYC Verification" date="3 days ago" amount="SUCCESS" type="status" />
                                </div>
                            </Card>
                        </div>
                    </div>
                </div>
            </ScrollArea>
        </div>
    );
}

export function WorkerWalletTab() {
    return <WorkerDashboardPage />;
}

function StatItem({ label, value, icon: Icon, color, bg }: any) {
    return (
        <Card className="bg-[#161b22] border-4 border-black rounded-3xl p-6 shadow-xl border-b-8 border-black group hover:border-blue-600 transition-all overflow-hidden relative">
            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity"><Icon className="w-16 h-16" /></div>
            <div className="flex flex-col items-center text-center space-y-3 relative z-10">
                <div className={cn("p-4 rounded-2xl shadow-lg transform group-hover:rotate-12 transition-transform", bg)}>
                    <Icon className={cn("w-6 h-6", color)} />
                </div>
                <div className="space-y-0.5 w-full">
                    <p className="text-[8px] font-black text-gray-500 uppercase tracking-widest truncate">{label}</p>
                    <h3 className={cn("text-2xl font-black italic tracking-tighter truncate", color)}>{value}</h3>
                </div>
            </div>
        </Card>
    );
}

function ActiveJobNode({ title, salary, location, status }: any) {
    return (
        <div className="p-6 flex items-center justify-between hover:bg-white/[0.02] transition-colors group">
            <div className="flex items-center gap-5">
                <div className="w-12 h-12 bg-blue-600/10 rounded-2xl flex items-center justify-center border-2 border-blue-500/20 group-hover:scale-110 transition-transform">
                    <Briefcase className="w-6 h-6 text-blue-500" />
                </div>
                <div>
                    <h4 className="font-black italic uppercase text-sm text-white">{title}</h4>
                    <p className="text-[9px] font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2"><MapPin className="w-3 h-3 text-red-500" /> {location}</p>
                </div>
            </div>
            <div className="text-right space-y-1">
                <Badge className="bg-[#00c853]/10 text-[#00c853] border-none text-[8px] font-black uppercase px-3">{status}</Badge>
                <p className="text-sm font-black italic text-emerald-500">₹{salary}</p>
            </div>
        </div>
    );
}

function ActivityRow({ label, date, amount, type }: any) {
    return (
        <div className="p-5 flex items-center justify-between">
            <div className="space-y-0.5">
                <p className="text-[10px] font-black uppercase text-white italic">{label}</p>
                <p className="text-[8px] font-bold text-gray-500 uppercase tracking-widest">{date}</p>
            </div>
            <span className={cn(
                "text-[11px] font-black italic",
                type === 'credit' ? "text-green-500" : type === 'debit' ? "text-red-500" : "text-blue-500"
            )}>{amount}</span>
        </div>
    );
}

