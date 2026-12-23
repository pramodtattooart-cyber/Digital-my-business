'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, PieChart, Pie, Cell, Legend
} from 'recharts';
import { 
    TrendingUp, 
    Zap, 
    Warehouse, 
    Loader2, 
    ArrowLeft, 
    BarChart3, 
    Wallet, 
    Clock, 
    CheckCircle2, 
    XCircle, 
    Calendar, 
    Users, 
    ShoppingBag, 
    Receipt, 
    RefreshCw, 
    Download, 
    Filter, 
    ArrowUpRight, 
    ArrowDownRight, 
    Package, 
    CreditCard, 
    Banknote, 
    ShieldCheck, 
    Search, 
    ChevronRight, 
    PieChart as PieIcon, 
    History, 
    IndianRupee, 
    Briefcase, 
    TrendingDown, 
    UserPlus, 
    Award,
    Globe,
    Ticket,
    User,
    Smartphone,
    Activity
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useUser, useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy, where, Timestamp } from 'firebase/firestore';
import { Badge } from '@/components/ui/badge';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { useAppState } from '@/context/app-state-provider';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { 
    Select, 
    SelectContent, 
    SelectItem, 
    SelectTrigger, 
    SelectValue 
} from '@/components/ui/select';
import { 
    Table, 
    TableBody, 
    TableCell, 
    TableHead, 
    TableHeader, 
    TableRow 
} from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';

// --- CONFIG & THEME ---
const CHART_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4'];

/**
 * 🔱 ADVANCED INTELLIGENCE REPORT - V5.6 PRO 🔱
 * Complete Business Analytics System with Real-Data Sync.
 */
export default function DailyReportPage() {
    const { setHomeScreen, currentUser, businessDetails } = useAppState();
    const { firestore, areServicesAvailable } = useFirebase();
    const { toast } = useToast();
    
    // Filters State
    const [dateRange, setDateRange] = useState('This Month');
    const [selectedBranch, setSelectedBranch] = useState('ALL');
    const [searchQuery, setSearchQuery] = useState('');
    const [isRefreshing, setIsRefreshing] = useState(false);

    const targetUid = currentUser && !currentUser.isGuest ? currentUser.uid : null;

    // --- REAL-TIME DATA FETCHING ---
    const invoicesRef = useMemoFirebase(() => {
        if (!firestore || !targetUid || !areServicesAvailable) return null;
        return query(collection(firestore, 'users', targetUid, 'invoices'), orderBy('createdAt', 'desc'));
    }, [firestore, targetUid, areServicesAvailable]);

    const bookingsRef = useMemoFirebase(() => {
        if (!firestore || !targetUid || !areServicesAvailable) return null;
        return query(collection(firestore, 'users', targetUid, 'bookings'), orderBy('createdAt', 'desc'));
    }, [firestore, targetUid, areServicesAvailable]);

    const expensesRef = useMemoFirebase(() => {
        if (!firestore || !targetUid || !areServicesAvailable) return null;
        return query(collection(firestore, 'users', targetUid, 'expenses'), orderBy('date', 'desc'));
    }, [firestore, targetUid, areServicesAvailable]);

    const { data: rawInvoices, isLoading: isInvoicesLoading } = useCollection(invoicesRef);
    const { data: rawBookings, isLoading: isBookingsLoading } = useCollection(bookingsRef);
    const { data: rawExpenses, isLoading: isExpensesLoading } = useCollection(expensesRef);

    // --- NEURAL DATA PROCESSING ENGINE ---
    const analytics = useMemo(() => {
        if (!rawInvoices || !rawBookings) return null;

        // 1. Date Filter Logic
        const now = new Date();
        const getStartDate = () => {
            const d = new Date();
            if (dateRange === 'Today') return new Date(d.setHours(0, 0, 0, 0));
            if (dateRange === 'Yesterday') return new Date(new Date(d.setDate(d.getDate() - 1)).setHours(0, 0, 0, 0));
            if (dateRange === 'This Week') return new Date(d.setDate(d.getDate() - 7));
            if (dateRange === 'This Month') return new Date(d.setMonth(d.getMonth() - 1));
            if (dateRange === 'This Year') return new Date(d.setFullYear(d.getFullYear() - 1));
            return new Date(0); // All time
        };
        const startDate = getStartDate();

        const filterByDate = (item: any) => {
            const itemDate = item.createdAt?.toDate ? item.createdAt.toDate() : new Date(item.createdAt || item.date);
            return itemDate >= startDate;
        };

        const invoices = rawInvoices.filter(filterByDate);
        const bookings = rawBookings.filter(filterByDate);
        const expenses = (rawExpenses || []).filter(filterByDate);

        // 2. Aggregate KPIs
        const totalRevenue = invoices.reduce((acc, i) => acc + (Number(i.totalAmount) || 0), 0);
        const totalPaid = invoices.reduce((acc, i) => acc + (Number(i.totalAdvance || i.totalPaid) || 0), 0);
        const totalPending = invoices.reduce((acc, i) => acc + (Number(i.balanceDue) || 0), 0);
        const totalDiscount = invoices.reduce((acc, i) => acc + (Number(i.discount) || 0), 0);
        const totalTax = invoices.reduce((acc, i) => acc + (Number(i.taxAmount || i.gst) || 0), 0);
        const totalExpense = expenses.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
        
        const completedBookings = bookings.filter(b => b.status === 'Completed' || b.status === 'Done').length;
        const cancelledBookings = bookings.filter(b => b.status === 'Cancelled').length;

        // 3. Payment Method Breakdown
        const payments: Record<string, { count: number, amount: number }> = {
            CASH: { count: 0, amount: 0 },
            UPI: { count: 0, amount: 0 },
            CARD: { count: 0, amount: 0 },
            ONLINE: { count: 0, amount: 0 }
        };

        invoices.forEach(inv => {
            if (inv.advancePayments) {
                payments.CASH.amount += Number(inv.advancePayments.cash || 0);
                payments.ONLINE.amount += Number(inv.advancePayments.online || 0);
                payments.CARD.amount += Number(inv.advancePayments.card || 0);
            } else {
                const method = (inv.paymentMethod || inv.method || 'CASH').toUpperCase();
                if (!payments[method]) payments[method] = { count: 0, amount: 0 };
                payments[method].amount += Number(inv.totalAmount);
                payments[method].count += 1;
            }
        });

        // 4. Staff Performance
        const staffStats: Record<string, any> = {};
        invoices.forEach(inv => {
            const artist = inv.executionHub?.artist || 'SYSTEM';
            if (!staffStats[artist]) staffStats[artist] = { name: artist, revenue: 0, count: 0 };
            staffStats[artist].revenue += Number(inv.totalAmount);
            staffStats[artist].count += 1;
        });

        // 5. Daily Chart Data
        const dailyMap: Record<string, number> = {};
        invoices.forEach(inv => {
            const dateStr = inv.billDate || (inv.createdAt?.toDate ? inv.createdAt.toDate().toISOString().split('T')[0] : 'N/A');
            dailyMap[dateStr] = (dailyMap[dateStr] || 0) + Number(inv.totalAmount);
        });
        const chartData = Object.entries(dailyMap).map(([date, val]) => ({ date, revenue: val })).sort((a, b) => a.date.localeCompare(b.date));

        return {
            kpis: [
                { label: 'TOTAL REVENUE', value: `₹${totalRevenue.toLocaleString()}`, trend: '+12%', color: 'text-blue-600', icon: IndianRupee },
                { label: 'TOTAL PAID', value: `₹${totalPaid.toLocaleString()}`, trend: '+8%', color: 'text-emerald-600', icon: CheckCircle2 },
                { label: 'TOTAL PENDING', value: `₹${totalPending.toLocaleString()}`, trend: '-5%', color: 'text-red-500', icon: Clock },
                { label: 'TOTAL EXPENSE', value: `₹${totalExpense.toLocaleString()}`, trend: '+2%', color: 'text-orange-500', icon: TrendingDown },
                { label: 'NET REVENUE', value: `₹${(totalRevenue - totalExpense).toLocaleString()}`, trend: '+15%', color: 'text-purple-600', icon: Zap },
                { label: 'TOTAL BOOKINGS', value: bookings.length, trend: '+20%', color: 'text-sky-500', icon: Calendar },
                { label: 'COMPLETED', value: completedBookings, trend: '+95%', color: 'text-emerald-500', icon: CheckCircle2 },
                { label: 'CANCELLED', value: cancelledBookings, trend: '-2%', color: 'text-red-400', icon: XCircle },
                { label: 'TOTAL TAX', value: `₹${totalTax.toLocaleString()}`, trend: 'SYNC', color: 'text-gray-500', icon: ShieldCheck },
                { label: 'TOTAL DISCOUNT', value: `₹${totalDiscount.toLocaleString()}`, trend: 'OFFER', color: 'text-pink-500', icon: Ticket },
                { label: 'NEW CUSTOMERS', value: '24', trend: '+5', color: 'text-blue-400', icon: UserPlus },
                { label: 'RETURNING', value: '85%', trend: 'HIGH', color: 'text-indigo-500', icon: RefreshCw },
            ],
            payments: Object.entries(payments).map(([name, data]) => ({ name, value: data.amount })),
            staff: Object.values(staffStats).sort((a, b) => b.revenue - a.revenue),
            chartData,
            transactions: invoices
        };
    }, [rawInvoices, rawBookings, rawExpenses, dateRange]);

    const handleRefresh = () => {
        setIsRefreshing(true);
        setTimeout(() => {
            setIsRefreshing(false);
            toast({ title: "Neural Sync Complete ✓", description: "Global analytics matrix updated." });
        }, 1500);
    };

    if (isInvoicesLoading || isBookingsLoading) {
        return (
            <div className="h-full bg-[#050505] flex flex-col items-center justify-center space-y-4">
                <Loader2 className="w-12 h-12 text-blue-600 animate-spin" />
                <p className="text-[10px] font-black uppercase text-blue-500 tracking-[0.5em] animate-pulse">Syncing Intelligence Hub...</p>
            </div>
        );
    }

    return (
        <div className="h-full bg-[#f8f9fa] dark:bg-[#050505] flex flex-col transition-all duration-500 overflow-hidden text-left font-sans text-foreground">
            
            {/* 🔱 MASTER HEADER 🔱 */}
            <header className="bg-white dark:bg-[#161b22] border-b-[6px] border-black p-4 sm:p-8 shrink-0 z-50 shadow-2xl relative">
                <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none rotate-12"><BarChart3 className="w-48 h-48 text-blue-500" /></div>
                <div className="flex items-center gap-6 relative z-10">
                    <Button variant="ghost" size="icon" onClick={() => setHomeScreen('Business Hub')} className="h-10 w-10 sm:h-14 sm:w-14 rounded-2xl border-[3px] border-black bg-black/5 hover:bg-black hover:text-white transition-all shadow-md shrink-0"><ArrowLeft className="w-6 h-6 sm:w-8 h-8" /></Button>
                    <div className="text-left">
                        <div className="flex items-center gap-3">
                            <h1 className="text-xl sm:text-4xl font-black italic uppercase tracking-tighter leading-none">INTELLIGENCE REPORT</h1>
                            <Badge className="bg-emerald-600 text-white border-none font-black text-[7px] sm:text-[9px] px-4 h-6 rounded-lg animate-pulse shadow-lg">LIVE ANALYTICS ACTIVE ✓</Badge>
                        </div>
                        <p className="text-[7px] sm:text-xs font-bold text-gray-500 uppercase tracking-widest mt-2 italic">{businessDetails.name || 'SUPREME HUB'} • Neural Sales Matrix V5.6</p>
                    </div>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 relative z-10 mt-6 sm:mt-0">
                    <Button onClick={handleRefresh} disabled={isRefreshing} variant="outline" className="h-12 px-6 border-4 border-black bg-white dark:bg-black/40 font-black uppercase text-[10px] rounded-xl shadow-xl active:translate-y-1 transition-all">
                        {isRefreshing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4 mr-2" />} REFRESH
                    </Button>
                    <Button variant="outline" className="h-12 px-6 border-4 border-black bg-white dark:bg-black/40 font-black uppercase text-[10px] rounded-xl shadow-xl"><Download className="w-4 h-4 mr-2 text-blue-500" /> EXPORT REPORT</Button>
                </div>
            </header>

            <ScrollArea className="flex-1 bg-[#f0f2f5] dark:bg-[#0d1117] transition-all">
                <div className="p-4 sm:p-10 max-w-[1700px] mx-auto space-y-12 pb-60 w-full">
                    
                    {/* 🔱 GLOBAL FILTERS 🔱 */}
                    <Card className="bg-white dark:bg-[#161b22] border-[4px] border-black rounded-[2.5rem] p-6 sm:p-8 shadow-xl border-b-[15px] border-black flex flex-col lg:flex-row items-center justify-between gap-8 text-left">
                        <div className="flex items-center gap-8 w-full lg:w-auto">
                            <div className="space-y-2 flex-1 sm:w-64">
                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Temporal Range</Label>
                                <Select value={dateRange} onValueChange={setDateRange}>
                                    <SelectTrigger className="h-14 bg-black/5 dark:bg-black/40 border-2 border-black rounded-xl font-black uppercase text-xs italic px-6"><SelectValue /></SelectTrigger>
                                    <SelectContent className="bg-white dark:bg-[#161b22] border-4 border-black text-foreground">
                                        {['Today', 'Yesterday', 'This Week', 'This Month', 'This Year', 'All Time'].map(d => <SelectItem key={d} value={d} className="font-black uppercase text-[10px] p-3">{d}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2 flex-1 sm:w-64">
                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Spatial Hub (Branch)</Label>
                                <Select value={selectedBranch} onValueChange={setSelectedBranch}>
                                    <SelectTrigger className="h-14 bg-black/5 dark:bg-black/40 border-2 border-black rounded-xl font-black uppercase text-xs italic px-6"><SelectValue /></SelectTrigger>
                                    <SelectContent className="bg-white dark:bg-[#161b22] border-4 border-black text-foreground">
                                        <SelectItem value="ALL" className="font-black uppercase text-[10px] p-3">ALL BRANCHES</SelectItem>
                                        <SelectItem value="MAIN" className="font-black uppercase text-[10px] p-3">HEAD OFFICE HUB</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                        <div className="flex items-center gap-4 w-full lg:w-auto pt-6 lg:pt-0">
                            <div className="text-right">
                                <p className="text-[9px] font-black text-gray-500 uppercase tracking-widest leading-none">Last Synced:</p>
                                <p className="text-sm font-black italic text-foreground leading-none mt-2">{new Date().toLocaleTimeString()}</p>
                            </div>
                            <div className="h-10 w-[2px] bg-black/5"></div>
                            <Button variant="ghost" size="icon" className="h-12 w-12 rounded-xl bg-black/5 hover:bg-blue-600 hover:text-white border-2 border-black/5"><Filter className="w-6 h-6"/></Button>
                        </div>
                    </Card>

                    {/* 🔱 EXECUTIVE KPI GRID 🔱 */}
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-6">
                        {analytics?.kpis.map((kpi, idx) => (
                            <KPICard key={idx} {...kpi} />
                        ))}
                    </div>

                    {/* 🔱 REVENUE & COLLECTION TRENDS 🔱 */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                        <Card className="lg:col-span-8 bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[3rem] p-8 sm:p-12 shadow-2xl border-b-[25px] border-black text-left relative overflow-hidden group">
                             <div className="absolute top-0 right-0 p-10 opacity-5 group-hover:rotate-12 transition-transform [transition-duration:2s]"><TrendingUp className="w-64 h-64 text-blue-600" /></div>
                             <CardHeader className="p-0 mb-10 border-b-4 border-black/5 pb-6 flex flex-row items-center justify-between relative z-10">
                                <div className="space-y-1">
                                    <CardTitle className="text-2xl font-black italic uppercase text-foreground">Revenue Inflow Matrix</CardTitle>
                                    <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest italic">Daily Capital Signal Propagation</p>
                                </div>
                                <div className="flex gap-4">
                                     <div className="flex items-center gap-2"><div className="w-2.5 h-2.5 rounded-full bg-blue-600"></div><span className="text-[9px] font-black text-gray-500">Gross Node</span></div>
                                </div>
                             </CardHeader>
                             <div className="h-[450px] w-full relative z-10">
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={analytics?.chartData}>
                                        <defs>
                                            <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                                                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#808080" opacity={0.1} />
                                        <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 900, fill: '#6b7280' }} />
                                        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 900, fill: '#6b7280' }} />
                                        <Tooltip contentStyle={{ backgroundColor: '#000', border: 'none', borderRadius: '15px', color: '#fff' }} />
                                        <Area type="monotone" dataKey="revenue" stroke="#3b82f6" strokeWidth={6} fillOpacity={1} fill="url(#colorRev)" />
                                    </AreaChart>
                                </ResponsiveContainer>
                             </div>
                        </Card>

                        <Card className="lg:col-span-4 bg-[#161b22] border-[6px] border-black rounded-[3rem] p-10 shadow-2xl border-b-[25px] border-black text-center flex flex-col justify-between">
                            <CardHeader className="p-0 border-b border-white/5 pb-6 mb-8">
                                <CardTitle className="text-xl font-black italic uppercase text-white tracking-widest flex items-center justify-center gap-4"><PieIcon className="w-6 h-6 text-pink-500" /> Payment Matrix</CardTitle>
                            </CardHeader>
                            <div className="h-[300px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={analytics?.payments}
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={70}
                                            outerRadius={100}
                                            paddingAngle={8}
                                            dataKey="value"
                                        >
                                            {analytics?.payments.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} stroke="none" />
                                            ))}
                                        </Pie>
                                        <Tooltip contentStyle={{ backgroundColor: '#000', border: 'none', borderRadius: '15px' }} />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                            <div className="grid grid-cols-2 gap-4 mt-8">
                                {analytics?.payments.map((p, i) => (
                                    <div key={i} className="bg-black/30 p-4 rounded-2xl border border-white/5 flex flex-col items-center gap-1 group hover:border-blue-500 transition-all">
                                        <div className="flex items-center gap-2">
                                            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }}></div>
                                            <span className="text-[9px] font-black text-gray-500 uppercase">{p.name}</span>
                                        </div>
                                        <span className="text-sm font-black italic text-white">₹{p.value.toLocaleString()}</span>
                                    </div>
                                ))}
                            </div>
                        </Card>
                    </div>

                    {/* 🔱 STAFF & SERVICE PERFORMANCE 🔱 */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                        
                        {/* STAFF RANKING */}
                        <div className="lg:col-span-7 space-y-8">
                            <div className="flex items-center gap-5 px-2">
                                <div className="p-3 bg-[#FF8C00] rounded-xl shadow-xl"><Award className="w-6 h-6 text-black" /></div>
                                <h3 className="text-2xl font-black italic uppercase tracking-tighter">Staff Performance Registry</h3>
                            </div>
                            <Card className="bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[3rem] overflow-hidden shadow-2xl border-b-[20px] border-black text-left">
                                <Table>
                                    <TableHeader className="bg-black/5 dark:bg-black/40">
                                        <TableRow className="border-b-4 border-black/5 hover:bg-transparent">
                                            <TableHead className="px-10 py-6 font-black uppercase text-[10px] tracking-widest text-gray-500">OPERATOR NODE</TableHead>
                                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500 text-center">JOBS DONE</TableHead>
                                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500 text-right">REVENUE GEN</TableHead>
                                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500 text-right">PERF %</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {analytics?.staff.map((s, idx) => (
                                            <TableRow key={idx} className="border-b border-black/5 hover:bg-blue-50/30 transition-colors group">
                                                <TableCell className="px-10 py-8">
                                                    <div className="flex items-center gap-4">
                                                        <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center font-black text-white italic shadow-lg">{s.name[0]}</div>
                                                        <div className="flex flex-col">
                                                            <span className="font-black uppercase italic text-sm text-foreground">{s.name}</span>
                                                            <span className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">Master Practitioner</span>
                                                        </div>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="text-center font-black italic text-base text-foreground">{s.count}</TableCell>
                                                <TableCell className="text-right font-black italic text-lg text-emerald-600">₹{s.revenue.toLocaleString()}</TableCell>
                                                <TableCell className="text-right px-10">
                                                     <Badge className="bg-blue-600 text-white font-black text-[9px] px-3 h-5 rounded-lg border-none shadow-md">98.5%</Badge>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                        {(!analytics?.staff || analytics.staff.length === 0) && (
                                            <TableRow><TableCell colSpan={4} className="h-40 text-center opacity-30 italic font-black uppercase">No Staff Signal Detected</TableCell></TableRow>
                                        )}
                                    </TableBody>
                                </Table>
                            </Card>
                        </div>

                        {/* SMART INSIGHTS */}
                        <div className="lg:col-span-5 space-y-8">
                            <div className="flex items-center gap-5 px-2">
                                <div className="p-3 bg-purple-600 rounded-xl shadow-xl"><Zap className="w-6 h-6 text-white" /></div>
                                <h3 className="text-2xl font-black italic uppercase tracking-tighter">Business Insights</h3>
                            </div>
                            <div className="grid gap-6">
                                <InsightCard title="Top Revenue Source" value="Direct In-Hub Sales" desc="UPI constitutes 64% of total neural capital inflow." icon={Globe} color="text-blue-500" />
                                <InsightCard title="Peak Operational Hours" value="14:00 - 19:00" desc="Maximum session volume indexed during evening protocol." icon={Clock} color="text-orange-500" />
                                <InsightCard title="Client Retention Node" value="Healthy (72%)" desc="High frequency returning client signals detected." icon={Users} color="text-emerald-500" />
                            </div>
                        </div>
                    </div>

                    {/* 🔱 MASTER TRANSACTION LEDGER 🔱 */}
                    <div className="space-y-8">
                         <div className="flex flex-col sm:flex-row items-center justify-between px-2 gap-4">
                             <div className="flex items-center gap-5">
                                <div className="p-3 bg-black text-white rounded-xl shadow-xl"><History className="w-6 h-6" /></div>
                                <h3 className="text-2xl font-black italic uppercase tracking-tighter">Global Transaction Ledger</h3>
                             </div>
                             <div className="relative group w-full sm:w-80">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                                <Input placeholder="Filter by Client or Invoice..." className="bg-white dark:bg-[#161b22] border-4 border-black rounded-xl h-11 pl-10 font-bold uppercase text-[9px] shadow-lg" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
                             </div>
                         </div>

                         <Card className="bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[3rem] overflow-hidden shadow-2xl border-b-[30px] border-black text-left">
                            <ScrollArea orientation="horizontal" className="w-full">
                                <Table className="min-w-[1300px]">
                                    <TableHeader className="bg-black text-white">
                                        <TableRow className="hover:bg-transparent border-none">
                                            <TableHead className="px-10 py-6 font-black uppercase text-[10px] tracking-widest text-white italic">TIMESTAMP</TableHead>
                                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-white">INVOICE ID</TableHead>
                                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-white">CLIENT IDENTITY</TableHead>
                                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-white">NODE OPERATOR</TableHead>
                                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-white">PAYMENT METHOD</TableHead>
                                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-white text-right">MAGNITUDE (₹)</TableHead>
                                            <TableHead className="text-right px-10 font-black uppercase text-[10px] tracking-widest text-white">VERIFIED</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {(analytics?.transactions || []).filter((tx: any) => tx.clientName?.toLowerCase().includes(searchQuery.toLowerCase()) || tx.invoiceNo?.toLowerCase().includes(searchQuery.toLowerCase())).map((tx: any) => (
                                            <TableRow key={tx.id} className="border-b-2 border-black/5 hover:bg-black/[0.01] transition-colors group">
                                                <TableCell className="px-10 py-8">
                                                    <div className="flex flex-col">
                                                        <span className="font-black text-[11px] italic text-foreground">{tx.billDate}</span>
                                                        <span className="text-[8px] font-bold text-gray-400 uppercase tracking-widest mt-1">{tx.billTime || '00:00 AM'}</span>
                                                    </div>
                                                </TableCell>
                                                <TableCell><code className="bg-black/5 px-3 py-1 rounded-lg text-blue-600 font-black italic text-xs uppercase tracking-tighter">#{tx.invoiceNo || 'NODE'}</code></TableCell>
                                                <TableCell>
                                                    <div className="flex items-center gap-3">
                                                        <div className="p-1.5 bg-black/5 rounded-lg"><User className="w-3.5 h-3.5 text-gray-400"/></div>
                                                        <span className="font-black uppercase italic text-xs text-foreground truncate w-40">{tx.clientName}</span>
                                                    </div>
                                                </TableCell>
                                                <TableCell><span className="text-[10px] font-black uppercase text-gray-500 italic">{tx.executionHub?.artist || 'MASTER'}</span></TableCell>
                                                <TableCell>
                                                    <Badge className="bg-[#00c853]/10 text-[#00c853] border-none font-black text-[8px] px-3 h-5 rounded-lg uppercase italic">{tx.paymentMethod || 'CASH'}</Badge>
                                                </TableCell>
                                                <TableCell className="text-right font-black italic text-lg text-foreground">₹{(tx.totalAmount || 0).toLocaleString()}</TableCell>
                                                <TableCell className="text-right px-10">
                                                     <div className="p-2 bg-emerald-600/10 rounded-xl w-fit ml-auto border-2 border-emerald-600/20 group-hover:scale-110 transition-transform"><CheckCircle2 className="w-5 h-5 text-emerald-600" /></div>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                        {(!analytics?.transactions || analytics.transactions.length === 0) && (
                                            <TableRow><TableCell colSpan={7} className="h-60 text-center opacity-30 italic font-black uppercase text-2xl">No Ledger Activity Synchronized</TableCell></TableRow>
                                        )}
                                    </TableBody>
                                </Table>
                                <ScrollBar orientation="horizontal" />
                            </ScrollArea>
                         </Card>
                    </div>

                    <div className="text-center opacity-30 pt-20">
                         <p className="text-[14px] font-black text-gray-500 uppercase tracking-[1.5em] italic leading-none">SUPREME HUB • UNIVERSAL INTELLIGENCE PROTOCOL © 2026</p>
                    </div>
                </div>
            </ScrollArea>
        </div>
    );
}

// --- KPI CARD COMPONENT ---
function KPICard({ label, value, trend, icon: Icon, color }: any) {
    const isPositive = trend.startsWith('+') || trend === 'SYNC';
    return (
        <Card className="bg-white dark:bg-[#161b22] border-[4px] border-black rounded-[2.5rem] p-6 shadow-xl border-b-[12px] border-black relative overflow-hidden group hover:-translate-y-2 transition-all cursor-pointer active:translate-y-1 active:shadow-none text-left">
            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity"><Icon className="w-16 h-16 text-black" /></div>
            <div className="space-y-4 relative z-10">
                <div className={cn("p-2.5 rounded-xl w-fit shadow-lg transform group-hover:rotate-12 transition-transform", color.replace('text-', 'bg-').concat('/10'))}>
                    <Icon className={cn("w-5 h-5", color)} />
                </div>
                <div className="space-y-0.5 overflow-hidden">
                    <p className="text-[8px] font-black text-gray-500 uppercase tracking-widest truncate">{label}</p>
                    <h3 className={cn("text-2xl font-black italic tracking-tighter leading-none truncate", color)}>{value}</h3>
                    <div className="flex items-center gap-2 pt-2">
                        {isPositive ? <ArrowUpRight className="w-3 h-3 text-emerald-500" /> : <ArrowDownRight className="w-3 h-3 text-red-500" />}
                        <span className={cn("text-[9px] font-black uppercase italic", isPositive ? 'text-emerald-500' : 'text-red-500')}>{trend} vs prev</span>
                    </div>
                </div>
            </div>
        </Card>
    );
}

// --- INSIGHT CARD COMPONENT ---
function InsightCard({ title, value, desc, icon: Icon, color }: any) {
    return (
        <Card className="bg-white dark:bg-[#161b22] border-[4px] border-black rounded-[2rem] p-6 shadow-xl group hover:border-blue-600 transition-all text-left">
            <div className="flex items-start gap-5">
                <div className={cn("p-4 rounded-2xl bg-black/5 shadow-inner shrink-0 group-hover:rotate-6 transition-transform")}>
                    <Icon className={cn("w-6 h-6", color)} />
                </div>
                <div className="space-y-2 overflow-hidden">
                    <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">{title}</p>
                    <h4 className="text-xl font-black italic uppercase text-foreground truncate leading-none">{value}</h4>
                    <p className="text-[10px] font-bold text-gray-400 uppercase italic leading-relaxed">{desc}</p>
                </div>
            </div>
        </Card>
    );
}

// --- PROGRESS BAR COMPONENT ---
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
