
'use client';

import React, { useState, useMemo } from 'react';
import { 
    Card, 
    CardContent, 
    CardHeader, 
    CardTitle,
} from '@/components/ui/card';
import { 
    Table, 
    TableBody, 
    TableCell, 
    TableHead, 
    TableHeader, 
    TableRow 
} from '@/components/ui/table';
import { 
    Crown, 
    Edit, 
    Search, 
    Calendar, 
    Zap, 
    Loader2,
    Smartphone,
    Download
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';

export function SubscriptionManagement({ vendors, isLoading }: any) {
    const [search, setSearch] = useState('');

    const subscribers = useMemo(() => {
        if (!vendors) return [];
        return vendors.filter((v: any) => 
            v.subscription?.status === 'ACTIVE' || 
            v.subscription?.status === 'TRIAL'
        ).filter((v: any) => 
            (v.businessDetails?.name?.toLowerCase() || '').includes(search.toLowerCase()) ||
            (v.email?.toLowerCase() || '').includes(search.toLowerCase())
        );
    }, [vendors, search]);

    if (isLoading) {
        return (
            <div className="py-40 text-center">
                <Loader2 className="w-12 h-12 text-blue-600 animate-spin mx-auto" />
                <p className="text-[10px] font-black uppercase text-slate-400 tracking-[0.4em] mt-4">Indexing Financial Hub...</p>
            </div>
        );
    }

    return (
        <div className="space-y-12 animate-in fade-in duration-700 pb-32">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="flex items-center gap-6 text-center md:text-left text-black">
                    <div className="p-5 bg-blue-600 rounded-3xl shadow-xl transform rotate-[-3deg] border-2 border-black/10"><Crown className="w-12 h-12 text-white" /></div>
                    <div>
                        <h2 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter text-slate-900 leading-none">Active Subscribers</h2>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-3">Live Membership Network Nodes</p>
                    </div>
                </div>
                <div className="relative w-full md:w-80 group">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-blue-600" />
                    <Input 
                        placeholder="Search subscribers..." 
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="h-14 bg-white border-2 border-slate-100 pl-12 rounded-2xl font-bold text-xs uppercase"
                    />
                </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-10">
                <div className="xl:col-span-8">
                    <Card className="border-slate-200 shadow-sm rounded-[3rem] overflow-hidden bg-white border-b-[20px]">
                        <ScrollArea orientation="horizontal" className="w-full">
                            <Table className="min-w-[1000px]">
                                <TableHeader className="bg-slate-50 border-b-2 border-slate-100">
                                    <TableRow className="hover:bg-transparent">
                                        <TableHead className="px-10 py-8 font-black uppercase text-[10px] tracking-widest text-slate-500">SUBSCRIBER HUB</TableHead>
                                        <TableHead className="font-black uppercase text-[10px] tracking-widest text-slate-500">PLAN NODE</TableHead>
                                        <TableHead className="font-black uppercase text-[10px] tracking-widest text-slate-500">TEMPORAL DATA</TableHead>
                                        <TableHead className="font-black uppercase text-[10px] tracking-widest text-slate-500">SETTLEMENT</TableHead>
                                        <TableHead className="text-right px-10 font-black uppercase text-[10px] tracking-widest text-slate-500">ACTIONS</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {subscribers.map((v: any) => (
                                        <TableRow key={v.id} className="border-b border-slate-50 hover:bg-blue-50/20 transition-colors">
                                            <TableCell className="px-10 py-8">
                                                <div className="flex items-center gap-4">
                                                    <div className="w-10 h-10 rounded-xl bg-slate-100 overflow-hidden flex items-center justify-center border-2 border-white shadow-sm">
                                                        <img src={v.businessDetails?.logo || `https://api.dicebear.com/7.x/avataaars/svg?seed=${v.id}`} className="object-contain p-1" alt="logo" />
                                                    </div>
                                                    <div className="flex flex-col text-left">
                                                        <span className="text-sm font-black uppercase italic text-slate-900">{v.businessDetails?.name || 'VEND_NODE'}</span>
                                                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter flex items-center gap-2"><Smartphone className="w-3 h-3 text-blue-500" /> {v.businessDetails?.phone || 'N/A'}</span>
                                                    </div>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <Badge className="bg-blue-600 text-white border-none font-black text-[9px] uppercase px-4 h-6 rounded-lg shadow-sm">{v.subscription?.planName || 'TRIAL'}</Badge>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex flex-col gap-1 text-left">
                                                    <span className="text-[10px] font-bold text-slate-600 uppercase flex items-center gap-2"><Calendar className="w-3 h-3 text-blue-400" /> Exp: {v.subscription?.expiryDate ? new Date(v.subscription.expiryDate).toLocaleDateString() : 'N/A'}</span>
                                                    <span className="text-[8px] font-black text-blue-500 uppercase tracking-widest italic">ACTIVE SIGNAL</span>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex flex-col gap-1 text-left">
                                                    <span className="text-sm font-black italic text-emerald-600">₹{Number(v.subscription?.amount || 0).toLocaleString()}</span>
                                                    <Badge variant="outline" className="w-fit bg-emerald-50 text-emerald-600 border-emerald-100 text-[6px] font-black h-4 px-2">PAID ✓</Badge>
                                                </div>
                                            </TableCell>
                                            <TableCell className="px-10 text-right">
                                                <Button size="icon" variant="ghost" className="rounded-xl h-10 w-10 hover:bg-slate-100"><Edit className="w-4 h-4 text-slate-400"/></Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                    {subscribers.length === 0 && (
                                        <TableRow><TableCell colSpan={5} className="h-60 text-center opacity-20 italic font-black uppercase text-xl">No Subscriber Signal Detected</TableCell></TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </ScrollArea>
                    </Card>
                </div>

                <div className="xl:col-span-4 space-y-8">
                    <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-10 shadow-2xl border-b-[20px] border-blue-600 text-white relative overflow-hidden group">
                        <div className="absolute top-0 right-0 p-10 opacity-5 group-hover:rotate-12 transition-transform duration-1000"><Zap className="w-48 h-48 text-white" /></div>
                        <div className="relative z-10 space-y-10 text-left">
                            <div className="space-y-3">
                                <h4 className="text-3xl font-black italic uppercase tracking-tighter leading-none">Finance Hub</h4>
                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.4em]">Live Revenue Projection</p>
                            </div>
                            
                            <div className="space-y-6">
                                <StatItem label="ARR Projection" value="₹12.4L" />
                                <StatItem label="MRR Signal" value="₹1.05L" />
                                <StatItem label="Churn Node" value="2.4%" color="text-red-500" />
                                <StatItem label="LTV Average" value="₹8,400" />
                            </div>

                            <Button className="w-full h-16 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase tracking-widest text-xs rounded-2xl shadow-xl border-b-8 border-blue-950 active:border-b-0 transition-all">
                                DOWNLOAD FISCAL REPORT <Download className="ml-3 w-5 h-5" />
                            </Button>
                        </div>
                    </Card>
                </div>
            </div>
        </div>
    );
}

function StatItem({ label, value, color = "text-emerald-500" }: any) {
    return (
        <div className="flex justify-between items-end border-b border-white/5 pb-4">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{label}</span>
            <span className={cn("text-2xl font-black italic tracking-tighter", color)}>{value}</span>
        </div>
    );
}
