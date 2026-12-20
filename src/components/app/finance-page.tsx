'use client';

import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
    Landmark, 
    TrendingUp, 
    TrendingDown, 
    Wallet, 
    ArrowUpRight, 
    ArrowDownRight, 
    Plus, 
    FileText, 
    PieChart, 
    History,
    IndianRupee,
    Briefcase,
    Calendar,
    ChevronRight,
    RefreshCw,
    Download,
    Filter,
    Truck,
    Package,
    MapPin,
    CheckCircle2,
    Zap,
    Clock,
    Activity,
    Smartphone,
    Loader2,
    ShieldCheck,
    ArrowLeft,
    ShieldAlert
} from 'lucide-react';
import { useAppState } from '@/context/app-state-provider';
import { cn } from '@/lib/utils';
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
import { Badge } from '@/components/ui/badge';
import { useUser, useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy } from 'firebase/firestore';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export default function FinancePage() {
    const { user } = useUser();
    const { firestore, areServicesAvailable } = useFirebase();
    const { setHomeScreen, currentUser } = useAppState();

    const targetUid = currentUser && !currentUser.isGuest ? currentUser.uid : null;

    // --- FETCH SALES DATA (INVOICES) ---
    const invoicesRef = useMemoFirebase(() => {
        if (!firestore || !targetUid || !areServicesAvailable) return null;
        try {
            return query(collection(firestore, 'users', targetUid, 'invoices'), orderBy('createdAt', 'desc'));
        } catch (e) { console.error("Finance invoices query error:", e); return null; }
    }, [firestore, targetUid, areServicesAvailable]);

    const { data: invoices, isLoading: isInvoicesLoading } = useCollection(invoicesRef);

    // --- FETCH EXPENSE DATA ---
    const expensesRef = useMemoFirebase(() => {
        if (!firestore || !targetUid || !areServicesAvailable) return null;
        try {
            return query(collection(firestore, 'users', targetUid, 'expenses'), orderBy('date', 'desc'));
        } catch (e) { console.error("Finance expenses query error:", e); return null; }
    }, [firestore, targetUid, areServicesAvailable]);

    const { data: dbExpenses, isLoading: isExpensesLoading } = useCollection(expensesRef);
    const expenses = useMemo(() => dbExpenses || [], [dbExpenses]);

    // --- CALCULATIONS ---
    const stats = useMemo(() => {
        if (!invoices) return { totalRevenue: 0, pendingBalance: 0, totalOrders: 0, chartData: [] };
        
        let rev = 0;
        let pending = 0;
        const monthMap: Record<string, number> = {};

        invoices.forEach(inv => {
            const amt = Number(inv.totalAmount) || 0;
            const bal = Number(inv.balanceDue) || 0;
            rev += amt;
            pending += bal;

            const date = inv.createdAt?.toDate ? inv.createdAt.toDate() : new Date(inv.createdAt);
            const month = date.toLocaleString('default', { month: 'short' });
            monthMap[month] = (monthMap[month] || 0) + amt;
        });

        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const chart = months.map(m => ({ name: m, income: monthMap[m] || 0 }))
            .filter((d, i) => d.income > 0 || i <= new Date().getMonth()).slice(-7);

        return { totalRevenue: rev, pendingBalance: pending, totalOrders: invoices.length, chartData: chart };
    }, [invoices]);

    const totalExpense = useMemo(() => {
        return (expenses || []).reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
    }, [expenses]);

    const netBalance = stats.totalRevenue - totalExpense;

    if (!areServicesAvailable) return <div className="h-full flex items-center justify-center"><Loader2 className="animate-spin" /></div>;

    return (
        <div className="h-full bg-white dark:bg-[#0d1117] text-foreground transition-colors duration-500">
            <ScrollArea className="h-full">
                <div className="p-4 sm:p-10 max-w-7xl mx-auto space-y-12 pb-40">
                    
                    {/* --- FINANCE HEADER --- */}
                    <div className="relative overflow-hidden rounded-[3rem] bg-gradient-to-r from-emerald-600 to-teal-600 p-1 shadow-2xl">
                        <div className="bg-white dark:bg-[#161b22] rounded-[2.8rem] p-6 sm:p-12 flex flex-col lg:flex-row items-center justify-between gap-10">
                            <div className="flex items-center gap-8 text-center lg:text-left">
                                <Button onClick={() => setHomeScreen('Business Hub')} variant="ghost" size="icon" className="h-10 w-10 sm:h-14 sm:w-14 rounded-2xl border-4 border-black bg-black/5 shrink-0"><ArrowLeft className="w-5 h-5 sm:w-8 h-8" /></Button>
                                <div className="p-6 bg-emerald-500 rounded-[2rem] shadow-2xl transform rotate-[-3deg]"><Landmark className="w-12 h-12 text-white" /></div>
                                <div>
                                    <h1 className="text-3xl sm:text-6xl font-black italic uppercase tracking-tighter text-foreground">Revenue Command</h1>
                                    <p className="text-gray-500 font-bold uppercase tracking-[0.3em] text-[8px] sm:text-xs mt-2 italic">Neural Ledger Controller V9.0</p>
                                </div>
                            </div>
                            <div className="flex gap-4">
                                <Badge className="bg-green-600 text-white font-black px-6 py-2 uppercase tracking-widest border-none animate-pulse">SYSTEM SYNCED ✓</Badge>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                        <StatNode label="Total Sales Value" value={`₹${stats.totalRevenue.toLocaleString()}`} icon={IndianRupee} color="text-emerald-500" bg="bg-emerald-500/10" />
                        <StatNode label="Capital Balance" value={`₹${netBalance.toLocaleString()}`} icon={Wallet} color="text-blue-500" bg="bg-blue-500/10" />
                        <StatNode label="Pending Dues" value={`₹${stats.pendingBalance.toLocaleString()}`} icon={Clock} color="text-red-500" bg="bg-red-500/10" />
                        <StatNode label="Total Orders" value={stats.totalOrders} icon={Package} color="text-purple-500" bg="bg-purple-500/10" />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                        <Card className="bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[3rem] overflow-hidden p-8 sm:p-12 shadow-2xl border-b-[20px]">
                            <h3 className="text-2xl font-black italic uppercase text-foreground mb-8 flex items-center gap-4"><TrendingUp className="w-8 h-8 text-emerald-500" /> Revenue Flow Matrix</h3>
                            <div className="h-[350px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={stats.chartData}>
                                        <defs>
                                            <linearGradient id="colorInc" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/><stop offset="95%" stopColor="#10b981" stopOpacity={0}/></linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                                        <XAxis dataKey="name" stroke="#6b7280" fontSize={10} fontWeight="900" axisLine={false} tickLine={false} />
                                        <YAxis stroke="#6b7280" fontSize={10} fontWeight="900" axisLine={false} tickLine={false} />
                                        <Tooltip contentStyle={{ backgroundColor: '#000', border: 'none', borderRadius: '15px', color: '#fff' }} />
                                        <Area type="monotone" dataKey="income" stroke="#10b981" fillOpacity={1} fill="url(#colorInc)" strokeWidth={5} />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        </Card>

                        <Card className="bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[3rem] p-8 sm:p-12 shadow-2xl border-b-[20px]">
                             <h3 className="text-2xl font-black italic uppercase text-foreground mb-8 flex items-center gap-4"><Activity className="w-8 h-8 text-blue-500" /> Capital Insights</h3>
                             <div className="space-y-8">
                                 <ProgressBar label="Order Completion Rate" value={92} color="bg-emerald-500" />
                                 <ProgressBar label="Customer Retention" value={78} color="bg-blue-500" />
                                 <ProgressBar label="Inventory Turn" value={65} color="bg-orange-500" />
                                 <ProgressBar label="Digital Sync Uptime" value={99.9} color="bg-purple-600" />
                             </div>
                             <div className="mt-10 p-6 bg-black text-white rounded-3xl border-b-8 border-gray-700">
                                 <p className="text-[10px] font-black uppercase text-gray-500 mb-2">PRO ADVICE</p>
                                 <p className="text-sm font-bold italic leading-relaxed">"Your revenue has grown by 15% this month. Increase inventory nodes for high-demand assets to maximize capital signal."</p>
                             </div>
                        </Card>
                    </div>

                    <div className="space-y-8">
                        <div className="flex items-center gap-5 px-2">
                            <div className="p-3 bg-black text-white rounded-xl shadow-xl"><Zap className="w-6 h-6" /></div>
                            <div>
                                <h2 className="text-3xl font-black italic uppercase tracking-tighter">Detailed Sales Ledger</h2>
                                <p className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.4em]">Audit Trail & Logistics Sync</p>
                            </div>
                        </div>

                        <Card className="bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[3rem] overflow-hidden shadow-2xl border-b-[20px]">
                            <ScrollArea orientation="horizontal" className="w-full">
                                <Table className="min-w-[1200px]">
                                    <TableHeader className="bg-black/5 dark:bg-black/20">
                                        <TableRow className="border-b-4 border-black/5">
                                            <TableHead className="px-10 py-8 font-black uppercase text-[10px] tracking-widest text-gray-500">Invoice ID</TableHead>
                                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">Asset & Item Details</TableHead>
                                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">Client Hub (Location)</TableHead>
                                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">Sales Magnitude</TableHead>
                                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500 text-center">Logistics Status</TableHead>
                                            <TableHead className="text-right px-10 font-black uppercase text-[10px] tracking-widest text-gray-500">Verification</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {isInvoicesLoading ? (
                                            <TableRow><TableCell colSpan={6} className="h-40 text-center"><Loader2 className="animate-spin mx-auto text-[#e91e63] w-12 h-12"/></TableCell></TableRow>
                                        ) : invoices && invoices.length > 0 ? (
                                            invoices.map((inv) => (
                                                <TableRow key={inv.id} className="border-b-2 border-black/5 hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors">
                                                    <TableCell className="px-10 py-10 font-black text-blue-500 italic">#{inv.serialId || inv.invoiceNo || 'N/A'}</TableCell>
                                                    <TableCell>
                                                        <div className="flex flex-col gap-1 max-w-[300px]">
                                                            <span className="font-black uppercase italic text-sm truncate">{inv.items?.[0]?.description || 'Multiple Assets'}</span>
                                                            <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
                                                                <Smartphone className="w-3 h-3"/> {inv.clientMobile || 'NO_SIGNAL'}
                                                            </span>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="flex items-center gap-3">
                                                            <MapPin className="w-4 h-4 text-red-500" />
                                                            <span className="text-[10px] font-black uppercase italic text-gray-600 truncate w-40">{inv.clientAddress || 'Direct Hub Sale'}</span>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="space-y-1">
                                                            <span className="text-lg font-black text-emerald-600 italic">₹{inv.totalAmount?.toLocaleString()}</span>
                                                            <p className="text-[7px] font-black text-gray-400 uppercase">Settled on {inv.billDate || 'N/A'}</p>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="text-center">
                                                        <Badge className={cn(
                                                            "px-5 py-2 border-none font-black text-[9px] uppercase shadow-lg",
                                                            inv.status === 'Paid' ? "bg-green-600 text-white" : "bg-orange-500 text-white"
                                                        )}>
                                                            {inv.status || 'PROCESSING'}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="text-right px-10">
                                                        <div className="p-2 bg-black/5 dark:bg-white/5 rounded-xl w-fit ml-auto border border-black/5">
                                                            <ShieldCheck className={cn("w-6 h-6", inv.status === 'Paid' ? 'text-green-500' : 'text-gray-300')} />
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        ) : (
                                            <TableRow><TableCell colSpan={6} className="h-60 text-center opacity-30 italic font-black uppercase text-gray-500 tracking-[0.5em]">No Sales Signals Indexed</TableCell></TableRow>
                                        )}
                                    </TableBody>
                                </Table>
                            </ScrollArea>
                        </Card>
                    </div>

                </div>
            </ScrollArea>
        </div>
    );
}

function StatNode({ label, value, icon: Icon, color, bg }: any) {
    return (
        <Card className="bg-white dark:bg-[#161b22] border-4 border-black rounded-[2rem] p-6 shadow-xl border-b-[10px] group hover:border-[#e91e63] transition-all overflow-hidden relative">
            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity"><Icon className="w-16 h-16" /></div>
            <div className="flex flex-col items-center text-center space-y-3 relative z-10">
                <div className={cn("p-4 rounded-2xl w-fit shadow-xl transform group-hover:rotate-12 transition-transform", bg)}>
                    <Icon className={cn("w-8 h-8", color)} />
                </div>
                <div className="space-y-1 overflow-hidden w-full">
                    <p className="text-[7px] sm:text-[9px] font-black text-gray-500 uppercase tracking-widest truncate">{label}</p>
                    <h3 className={cn("text-lg sm:text-2xl font-black italic tracking-tighter truncate leading-none", color)}>{value}</h3>
                </div>
            </div>
        </Card>
    );
}

function ProgressBar({ label, value, color }: { label: string, value: number, color: string }) {
    return (
        <div className="space-y-2">
            <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-gray-400">
                <span>{label}</span>
                <span className="text-foreground">{value}%</span>
            </div>
            <div className="h-4 bg-black/5 dark:bg-white/5 rounded-full overflow-hidden border-2 border-black/5 p-0.5">
                <div 
                    className={cn("h-full rounded-full transition-all duration-1000 shadow-xl", color)} 
                    style={{ width: `${value}%` }}
                />
            </div>
        </div>
    );
}
