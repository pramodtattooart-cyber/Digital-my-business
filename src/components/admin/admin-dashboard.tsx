
'use client';

import React, { useMemo } from 'react';
import { 
    Card, 
    CardContent, 
    CardHeader, 
    CardTitle 
} from '@/components/ui/card';
import { 
    Store, 
    Zap, 
    IndianRupee, 
    Calendar,
    Loader2,
    TrendingUp,
    Users,
    Activity
} from 'lucide-react';
import { 
    AreaChart, 
    Area, 
    XAxis, 
    YAxis, 
    CartesianGrid, 
    Tooltip, 
    ResponsiveContainer,
    PieChart,
    Pie,
    Cell
} from 'recharts';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';

interface DashboardProps {
    vendors: any[];
    isLoading: boolean;
}

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

export function AdminDashboard({ vendors, isLoading }: DashboardProps) {
    const stats = useMemo(() => {
        if (!vendors) return { total: 0, active: 0, suspended: 0, trial: 0, paid: 0, expired: 0, revenue: 0 };
        
        const active = vendors.filter(v => v.businessDetails?.accountStatus !== 'suspended').length;
        const suspended = vendors.length - active;
        const trial = vendors.filter(v => v.subscription?.status === 'TRIAL').length;
        const paid = vendors.filter(v => v.subscription?.status === 'ACTIVE').length;
        const expired = vendors.filter(v => v.subscription?.status === 'EXPIRED').length;

        // Total revenue estimation from paid subscribers
        const totalRev = paid * 299 + trial * 2; 

        return {
            total: vendors.length,
            active,
            suspended,
            trial,
            paid,
            expired,
            revenue: totalRev
        };
    }, [vendors]);

    const chartData = [
        { name: 'Mon', revenue: 4500 },
        { name: 'Tue', revenue: 5200 },
        { name: 'Wed', revenue: 4800 },
        { name: 'Thu', revenue: 6100 },
        { name: 'Fri', revenue: 5900 },
        { name: 'Sat', revenue: 7200 },
        { name: 'Sun', revenue: 6800 },
    ];

    const planDistribution = [
        { name: 'Trial', value: stats.trial },
        { name: 'Monthly', value: stats.paid },
        { name: 'Yearly', value: 5 }, 
        { name: 'Expired', value: stats.expired },
    ].filter(d => d.value > 0);

    if (isLoading) {
        return (
            <div className="flex flex-col items-center justify-center h-full py-40 gap-4">
                <Loader2 className="w-12 h-12 text-blue-600 animate-spin" />
                <p className="text-slate-400 font-bold uppercase tracking-widest text-xs">Syncing Master Node Dashboard...</p>
            </div>
        );
    }

    return (
        <div className="space-y-10 animate-in fade-in duration-700 pb-20">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard label="Total Vendors" value={stats.total} icon={Store} color="text-blue-600" bg="bg-blue-50" />
                <StatCard label="Paid Subscribers" value={stats.paid} icon={Zap} color="text-yellow-600" bg="bg-yellow-50" />
                <StatCard label="Total Revenue" value={`₹${stats.revenue.toLocaleString()}`} icon={IndianRupee} color="text-emerald-600" bg="bg-emerald-50" />
                <StatCard label="Trial Users" value={stats.trial} icon={Calendar} color="text-purple-600" bg="bg-purple-50" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <Card className="lg:col-span-2 border-slate-200 shadow-sm rounded-3xl overflow-hidden bg-white">
                    <CardHeader className="p-8 border-b border-slate-100 flex flex-row items-center justify-between">
                        <div className="space-y-1">
                            <CardTitle className="text-xl font-black italic text-slate-900 tracking-tight">Revenue Pulse</CardTitle>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Global Inflow Matrix (Last 7 Days)</p>
                        </div>
                        <Badge className="bg-emerald-500/10 text-emerald-600 border-none font-black text-[10px] px-4 py-1.5">+12.5% Signal Up</Badge>
                    </CardHeader>
                    <CardContent className="p-8 h-[400px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={chartData}>
                                <defs>
                                    <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.1}/>
                                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 700, fill: '#64748b' }} />
                                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 700, fill: '#64748b' }} />
                                <Tooltip contentStyle={{ backgroundColor: '#fff', borderRadius: '16px', border: '1px solid #e2e8f0', boxShadow: '0 10px 30px rgba(0,0,0,0.05)' }} />
                                <Area type="monotone" dataKey="revenue" stroke="#3b82f6" strokeWidth={4} fillOpacity={1} fill="url(#colorRev)" />
                            </AreaChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>

                <Card className="border-slate-200 shadow-sm rounded-3xl overflow-hidden bg-white">
                    <CardHeader className="p-8 border-b border-slate-100">
                        <CardTitle className="text-xl font-black italic text-slate-900 tracking-tight">Plan Distribution</CardTitle>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Subscription Tier Share</p>
                    </CardHeader>
                    <CardContent className="p-8 h-[400px] flex flex-col justify-between">
                        <div className="h-[250px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={planDistribution}
                                        innerRadius={60}
                                        outerRadius={80}
                                        paddingAngle={10}
                                        dataKey="value"
                                    >
                                        {planDistribution.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                        <div className="space-y-4">
                            {planDistribution.map((p, i) => (
                                <div key={i} className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }}></div>
                                        <span className="text-xs font-bold text-slate-600 uppercase">{p.name}</span>
                                    </div>
                                    <span className="text-sm font-black text-slate-900">{p.value} Nodes</span>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                <OverviewPanel title="Active vs Suspended" v1={stats.active} v2={stats.suspended} l1="Active" l2="Suspended" c1="bg-emerald-500" c2="bg-red-500" />
                <OverviewPanel title="Subscription Health" v1={stats.paid + stats.trial} v2={stats.expired} l1="Valid" l2="Expired" c1="bg-blue-500" c2="bg-slate-300" />
                <OverviewPanel title="System Uptime" v1={99.9} v2={0.1} l1="Operational" l2="Incident" c1="bg-indigo-500" c2="bg-orange-500" />
            </div>
        </div>
    );
}

function StatCard({ label, value, icon: Icon, color, bg }: any) {
    return (
        <Card className="border-slate-200 shadow-sm rounded-3xl group hover:border-blue-600 transition-all duration-300 bg-white">
            <CardContent className="p-8 flex flex-col gap-4">
                <div className={cn("p-4 rounded-2xl w-fit transition-transform group-hover:rotate-6", bg)}>
                    <Icon className={cn("w-8 h-8", color)} />
                </div>
                <div className="space-y-1">
                    <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest">{label}</p>
                    <h3 className="text-3xl font-black italic tracking-tighter text-slate-900 leading-none">{value}</h3>
                </div>
            </CardContent>
        </Card>
    );
}

function OverviewPanel({ title, v1, v2, l1, l2, c1, c2 }: any) {
    const total = (v1 + v2) || 1;
    const p1 = (v1 / total) * 100;
    return (
        <Card className="border-slate-200 shadow-sm rounded-3xl p-8 space-y-6 bg-white">
            <h4 className="text-sm font-black uppercase text-slate-900 tracking-widest italic">{title}</h4>
            <div className="h-10 flex w-full rounded-2xl overflow-hidden border-2 border-white shadow-inner">
                <div className={cn("h-full", c1)} style={{ width: `${p1}%` }}></div>
                <div className={cn("h-full", c2)} style={{ flex: 1 }}></div>
            </div>
            <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                    <div className={cn("w-2 h-2 rounded-full", c1)}></div>
                    <span className="text-[10px] font-bold text-slate-500 uppercase">{l1}: {v1}</span>
                </div>
                <div className="flex items-center gap-2">
                    <div className={cn("w-2 h-2 rounded-full", c2)}></div>
                    <span className="text-[10px] font-bold text-slate-500 uppercase">{l2}: {v2}</span>
                </div>
            </div>
        </Card>
    );
}
