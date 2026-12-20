'use client';

import React from 'react';
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy, limit } from 'firebase/firestore';
import { 
    Wallet, 
    IndianRupee, 
    TrendingUp, 
    TrendingDown, 
    Zap, 
    BarChart3, 
    ArrowUpRight, 
    ArrowDownRight,
    Loader2,
    ShieldCheck,
    Briefcase,
    Building2,
    CheckCircle2,
    History
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
    AreaChart, 
    Area, 
    XAxis, 
    YAxis, 
    CartesianGrid, 
    Tooltip, 
    ResponsiveContainer,
    BarChart,
    Bar
} from 'recharts';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';

const FINANCE_DATA = [
    { name: 'Mon', revenue: 45000, commission: 9000, settlement: 36000 },
    { name: 'Tue', revenue: 52000, commission: 10400, settlement: 41600 },
    { name: 'Wed', revenue: 48000, commission: 9600, settlement: 38400 },
    { name: 'Thu', revenue: 61000, commission: 12200, settlement: 48800 },
    { name: 'Fri', revenue: 59000, commission: 11800, settlement: 47200 },
    { name: 'Sat', revenue: 72000, commission: 14400, settlement: 57600 },
    { name: 'Sun', revenue: 68000, commission: 13600, settlement: 54400 },
];

export function FinanceHub() {
    return (
        <div className="space-y-10 animate-in fade-in duration-500 pb-20">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6 border-b-2 border-white/5 pb-8">
                <div className="flex items-center gap-6 text-left">
                    <div className="p-4 bg-emerald-600 rounded-3xl shadow-xl transform rotate-[-3deg] border-2 border-black/10"><Wallet className="w-10 h-10 text-white" /></div>
                    <div>
                        <h2 className="text-3xl font-black italic uppercase tracking-tighter text-white leading-none">Finance Hub</h2>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-2">Network Liquidity & Settlement Control</p>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <FinanceStat label="GROSS REVENUE" value="₹2.4M" icon={TrendingUp} color="text-emerald-500" />
                <FinanceStat label="PLATFORM COMM" value="₹480K" icon={Zap} color="text-blue-500" />
                <FinanceStat label="VENDOR EARNINGS" value="₹1.9M" icon={Briefcase} color="text-purple-500" />
                <FinanceStat label="PENDING TAX" value="₹124K" icon={History} color="text-orange-500" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                <Card className="lg:col-span-8 bg-[#161b22] border-4 border-black rounded-[3rem] p-8 sm:p-12 shadow-2xl border-b-[20px] text-left">
                    <CardHeader className="p-0 mb-10 flex flex-row items-center justify-between border-b border-white/5 pb-6">
                        <div className="space-y-1">
                            <CardTitle className="text-2xl font-black italic uppercase text-white">Revenue Distribution Matrix</CardTitle>
                            <p className="text-[9px] font-bold text-gray-500 uppercase tracking-widest">Commission vs Settlement Node Sync</p>
                        </div>
                        <div className="flex gap-4">
                            <LegendNode color="bg-emerald-500" label="Gross Revenue" />
                            <LegendNode color="bg-blue-600" label="Settlements" />
                        </div>
                    </CardHeader>
                    <div className="h-[450px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={FINANCE_DATA}>
                                <defs>
                                    <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#10b981" stopOpacity={0.2}/><stop offset="95%" stopColor="#10b981" stopOpacity={0}/></linearGradient>
                                    <linearGradient id="colorSet" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#2563eb" stopOpacity={0.2}/><stop offset="95%" stopColor="#2563eb" stopOpacity={0}/></linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ffffff" opacity={0.05} />
                                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b', fontWeight: 900 }} />
                                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b', fontWeight: 900 }} />
                                <Tooltip contentStyle={{ backgroundColor: '#0b0e14', border: '1px solid #1e293b', borderRadius: '16px' }} />
                                <Area type="monotone" dataKey="revenue" stroke="#10b981" strokeWidth={5} fillOpacity={1} fill="url(#colorRev)" />
                                <Area type="monotone" dataKey="settlement" stroke="#2563eb" strokeWidth={5} fillOpacity={1} fill="url(#colorSet)" />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </Card>

                <div className="lg:col-span-4 space-y-8 text-left">
                    <Card className="bg-black border-4 border-black rounded-[2.5rem] p-10 text-white relative overflow-hidden group border-b-[20px] border-emerald-900">
                        <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:rotate-12 transition-transform duration-1000"><ShieldCheck className="w-48 h-48 text-emerald-500" /></div>
                        <div className="relative z-10 space-y-8">
                            <div className="space-y-2">
                                <h4 className="text-3xl font-black italic uppercase tracking-tighter leading-none text-emerald-500">Financial Integrity</h4>
                                <p className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.4em]">Audit Complete ✓</p>
                            </div>
                            <div className="space-y-6 pt-6 border-t border-white/5">
                                <FinAuditRow label="Platform Margin" value="20%" color="text-blue-500" />
                                <FinAuditRow label="Gateway Leakage" value="0.02%" color="text-emerald-500" />
                                <FinAuditRow label="Taxation Provision" value="18%" color="text-orange-500" />
                                <FinAuditRow label="Settlement Latency" value="24ms" color="text-purple-500" />
                            </div>
                        </div>
                    </Card>

                    <Card className="bg-[#161b22] border-4 border-black rounded-[2.5rem] p-8 space-y-6 shadow-2xl">
                        <h4 className="text-sm font-black uppercase text-white italic tracking-widest border-b border-white/5 pb-4">Recent Settlements</h4>
                        <div className="space-y-4">
                            {[1, 2, 3].map(i => (
                                <div key={i} className="flex justify-between items-center p-4 bg-black/40 rounded-2xl border-2 border-transparent hover:border-emerald-500/20 transition-all cursor-pointer group">
                                    <div className="flex items-center gap-4">
                                        <div className="p-2 bg-emerald-500/10 rounded-lg group-hover:scale-110 transition-transform"><CheckCircle2 className="w-4 h-4 text-emerald-500" /></div>
                                        <div className="flex flex-col">
                                            <span className="text-[10px] font-black uppercase text-white">VEND_NODE_0{i}</span>
                                            <span className="text-[7px] font-bold text-gray-600 uppercase">BATCH SYNC COMPLETE</span>
                                        </div>
                                    </div>
                                    <span className="text-xs font-black text-emerald-500 italic">₹45,800</span>
                                </div>
                            ))}
                        </div>
                    </Card>
                </div>
            </div>
        </div>
    );
}

function FinanceStat({ label, value, icon: Icon, color }: any) {
    return (
        <Card className="bg-[#161b22] border-none rounded-3xl p-6 shadow-2xl relative overflow-hidden group border-b-[8px] border-black text-left">
            <div className="flex items-center gap-6 relative z-10">
                <div className={cn("p-4 rounded-2xl bg-black/40 shadow-inner group-hover:rotate-12 transition-transform", color)}>
                    <Icon className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                    <p className="text-[9px] font-black text-gray-500 uppercase tracking-widest leading-none">{label}</p>
                    <h3 className="text-3xl font-black italic text-white tracking-tighter">{value}</h3>
                </div>
            </div>
        </Card>
    );
}

function FinAuditRow({ label, value, color }: any) {
    return (
        <div className="flex justify-between items-center group">
            <span className="text-[10px] font-black text-gray-500 uppercase group-hover:text-white transition-colors">{label}</span>
            <span className={cn("text-xs font-black italic", color)}>{value}</span>
        </div>
    );
}

function LegendNode({ color, label }: any) {
    return (
        <div className="flex items-center gap-2">
            <div className={cn("w-2.5 h-2.5 rounded-full shadow-lg", color)}></div>
            <span className="text-[9px] font-black text-gray-500 uppercase">{label}</span>
        </div>
    );
}