'use client';

import React from 'react';
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy, limit } from 'firebase/firestore';
import { BarChart3, LineChart, TrendingUp, TrendingDown, Users, Store, ShoppingBag, Truck, Calendar, Wallet, Zap, Clock, ShieldCheck, Download, RefreshCw, BarChart } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { 
    AreaChart, 
    Area, 
    XAxis, 
    YAxis, 
    CartesianGrid, 
    Tooltip, 
    ResponsiveContainer,
    BarChart as RechartsBarChart,
    Bar as RechartsBar,
    PieChart,
    Pie,
    Cell
} from 'recharts';

const CHART_COLORS = ['#3b82f6', '#ec4899', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444'];

export function MasterReports() {
    return (
        <div className="space-y-12 animate-in fade-in duration-500">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6 border-b-2 border-white/5 pb-8 text-left">
                <div className="flex items-center gap-6">
                    <div className="p-4 bg-[#FF8C00] rounded-3xl shadow-xl transform -rotate-3"><BarChart3 className="w-10 h-10 text-black" /></div>
                    <div>
                        <h2 className="text-3xl font-black italic uppercase tracking-tighter text-white">Universal Analytics Grid</h2>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-2">Deep Intelligence Matrix V16.0</p>
                    </div>
                </div>
                <div className="flex gap-4">
                    <Button variant="outline" className="h-16 px-8 border-2 border-white/5 text-gray-500 font-black uppercase text-[10px] rounded-2xl hover:text-white transition-all"><Download className="w-4 h-4 mr-2"/> EXPORT DATASET</Button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                <ReportGridCard title="Monthly Sales Velocity" icon={LineChart} color="text-blue-500">
                    <div className="h-[350px] w-full mt-6">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={REPORT_DATA}>
                                <defs>
                                    <linearGradient id="colorRepRev" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2}/><stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/></linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ffffff" opacity={0.05} />
                                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b', fontWeight: 900 }} />
                                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b', fontWeight: 900 }} />
                                <Tooltip contentStyle={{ backgroundColor: '#0b0e14', border: 'none', borderRadius: '16px' }} />
                                <Area type="monotone" dataKey="sales" stroke="#3b82f6" strokeWidth={5} fillOpacity={1} fill="url(#colorRepRev)" />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </ReportGridCard>

                <ReportGridCard title="Category Dominance" icon={BarChart} color="text-pink-500">
                     <div className="h-[350px] w-full mt-6">
                        <ResponsiveContainer width="100%" height="100%">
                            <RechartsBarChart data={CATEGORY_DATA}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ffffff" opacity={0.05} />
                                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b', fontWeight: 900 }} />
                                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b', fontWeight: 900 }} />
                                <Tooltip cursor={{ fill: 'rgba(255,255,255,0.05)' }} contentStyle={{ backgroundColor: '#0b0e14', border: 'none', borderRadius: '16px' }} />
                                <RechartsBar dataKey="value" fill="#ec4899" radius={[10, 10, 0, 0]} />
                            </RechartsBarChart>
                        </ResponsiveContainer>
                    </div>
                </ReportGridCard>

                <ReportGridCard title="Subscription Share" icon={Zap} color="text-yellow-500">
                     <div className="h-[350px] w-full mt-6">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={PIE_DATA}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={80}
                                    outerRadius={120}
                                    paddingAngle={8}
                                    dataKey="value"
                                >
                                    {PIE_DATA.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} stroke="none" />
                                    ))}
                                </Pie>
                                <Tooltip contentStyle={{ backgroundColor: '#0b0e14', border: 'none', borderRadius: '16px' }} />
                            </PieChart>
                        </ResponsiveContainer>
                        <div className="flex justify-center gap-6 mt-4 flex-wrap">
                            {PIE_DATA.map((p, i) => (
                                <div key={i} className="flex items-center gap-2"><div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }}></div><span className="text-[9px] font-black uppercase text-gray-500">{p.name}</span></div>
                            ))}
                        </div>
                    </div>
                </ReportGridCard>

                <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-10 shadow-2xl border-b-[20px] relative overflow-hidden">
                     <div className="absolute top-0 right-0 p-8 opacity-5"><ShieldCheck className="w-48 h-48 text-emerald-500" /></div>
                     <div className="space-y-10 relative z-10 text-left">
                        <div className="space-y-1">
                             <h4 className="text-3xl font-black italic uppercase text-white tracking-tighter">Business Health Audit</h4>
                             <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Global Node Performance Index</p>
                        </div>
                        <div className="grid grid-cols-2 gap-8">
                             <HealthMetric label="USER RETENTION" value="84%" status="STABLE" />
                             <HealthMetric label="VENDORS UPTIME" value="99.9%" status="ACTIVE" />
                             <HealthMetric label="ORDER THROUGHPUT" value="1.4M" status="HIGH" />
                             <HealthMetric label="API LATENCY" value="18ms" status="OPTIMAL" />
                        </div>
                        <Button className="w-full h-16 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase rounded-2xl shadow-xl border-b-8 border-emerald-950">PERFORM DEEP SYSTEM SCAN</Button>
                     </div>
                </Card>
            </div>
        </div>
    );
}

function ReportGridCard({ title, icon: Icon, color, children }: any) {
    return (
        <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-8 sm:p-10 shadow-2xl border-b-[20px] text-left">
            <CardHeader className="p-0 border-b border-white/5 pb-6">
                <div className="flex items-center gap-4">
                    <div className={cn("p-3 rounded-2xl bg-black/40", color.replace('text-', 'bg-').concat('/10'))}><Icon className={cn("w-6 h-6", color)} /></div>
                    <CardTitle className="text-xl font-black italic uppercase text-white tracking-tighter">{title}</CardTitle>
                </div>
            </CardHeader>
            {children}
        </Card>
    );
}

function HealthMetric({ label, value, status }: any) {
    return (
        <div className="p-6 bg-black/40 rounded-3xl border-2 border-white/5 space-y-2">
            <p className="text-[8px] font-black text-gray-500 uppercase tracking-widest leading-none">{label}</p>
            <h5 className="text-2xl font-black italic text-white leading-none">{value}</h5>
            <Badge className="bg-emerald-600/10 text-emerald-500 border-none text-[7px] font-black h-4 px-2 uppercase">{status}</Badge>
        </div>
    );
}

const REPORT_DATA = [
    { name: 'Jan', sales: 45000 }, { name: 'Feb', sales: 52000 }, { name: 'Mar', sales: 48000 }, { name: 'Apr', sales: 61000 }, { name: 'May', sales: 59000 }, { name: 'Jun', sales: 72000 },
];
const CATEGORY_DATA = [
    { name: 'Tattoo', value: 4500 }, { name: 'Mehandi', value: 3200 }, { name: 'Piercing', value: 1800 }, { name: 'Removal', value: 2400 }, { name: 'Training', value: 1200 },
];
const PIE_DATA = [
    { name: 'Elite', value: 45 }, { name: 'Pro', value: 35 }, { name: 'Trial', value: 15 }, { name: 'Legacy', value: 5 },
];