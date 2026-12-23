'use client';

import React, { useState, useMemo } from 'react';
import { 
    Card, 
    CardContent, 
    CardHeader, 
    CardTitle, 
    CardDescription 
} from '@/components/ui/card';
import { 
    LayoutGrid, 
    Gem, 
    Crown, 
    UserCheck, 
    Store, 
    CreditCard, 
    Settings, 
    Wallet, 
    ShieldCheck, 
    Plus, 
    Zap, 
    Loader2, 
    TrendingUp,
    Clock,
    Activity,
    Banknote,
    QrCode,
    X,
    IndianRupee,
    Search,
    Filter,
    BarChart3
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useFirebase, useCollection, useDoc, useMemoFirebase, useUser } from '@/firebase';
import { collection, doc, query, limit, orderBy } from 'firebase/firestore';
import { useAppState } from '@/context/app-state-provider';
import { cn } from '@/lib/utils';
import { 
    AreaChart, 
    Area, 
    XAxis, 
    YAxis, 
    CartesianGrid, 
    Tooltip, 
    ResponsiveContainer 
} from 'recharts';

// --- SUB-COMPONENTS ---
import { VendorManagement } from '@/components/admin/vendor-management';
import { SubscriptionManagement } from '@/components/admin/subscription-management';
import { FeatureManagement } from '@/components/admin/feature-management';
import { SystemSettings } from '@/components/admin/system-settings';
import { ActivityLogs } from '@/components/admin/activity-logs';

/**
 * 🔱 SUPREME CONTENT HUB
 * Refactored to remove internal sidebar/header to fix duplication bug.
 */
export default function SenaAdminPage() {
    const [activeView, setActiveView] = useState('dashboard');
    const { firestore, areServicesAvailable } = useFirebase();
    const { user } = useUser();
    const adminDocRef = useMemoFirebase(() => {
        if (!firestore || !areServicesAvailable || !user) return null;
        return doc(firestore, 'admins', user.uid);
    }, [firestore, areServicesAvailable, user?.uid]);
    const { data: adminRecord, isLoading: isAdminDocLoading } = useDoc(adminDocRef);
    const isVerifiedOwnerEmail = Boolean(
        user &&
        user.email?.toLowerCase() === 'pramodmehandiarts@gmail.com' &&
        user.emailVerified === true
    );
    const isVerifiedAdmin = Boolean(isVerifiedOwnerEmail || adminRecord);

    // --- LIVE DATA NODES ---
    const vendorsRef = useMemoFirebase(() => {
        if (!firestore || !areServicesAvailable || !isVerifiedAdmin) return null;
        return query(collection(firestore, 'users'), limit(500));
    }, [firestore, areServicesAvailable, isVerifiedAdmin]);
    const { data: vendors, isLoading: isVendorsLoading } = useCollection(vendorsRef);

    const withdrawalsRef = useMemoFirebase(() => {
        if (!firestore || !areServicesAvailable || !isVerifiedAdmin) return null;
        return collection(firestore, 'withdrawals');
    }, [firestore, areServicesAvailable, isVerifiedAdmin]);
    const { data: withdrawals } = useCollection(withdrawalsRef);

    const workersRef = useMemoFirebase(() => {
        if (!firestore || !areServicesAvailable || !isVerifiedAdmin) return null;
        return collection(firestore, 'workers');
    }, [firestore, areServicesAvailable, isVerifiedAdmin]);
    const { data: workers } = useCollection(workersRef);

    const stats = useMemo(() => ({
        vendors: vendors?.length || 0,
        subscribers: vendors?.filter(v => v.subscription?.status === 'ACTIVE').length || 0,
        workers: workers?.length || 0,
        pendingPayouts: withdrawals?.filter(w => w.status === 'Pending').length || 0,
    }), [vendors, withdrawals, workers]);

    const controlModules = [
        { id: 'dashboard', label: 'DASHBOARD', icon: LayoutGrid, color: 'text-blue-600', bg: 'bg-blue-50' },
        { id: 'vendors', label: 'VENDORS', icon: Store, color: 'text-pink-600', bg: 'bg-pink-50' },
        { id: 'subscriptions', label: 'PLANS', icon: Gem, color: 'text-yellow-600', bg: 'bg-yellow-50' },
        { id: 'subscribers', label: 'CLIENTS', icon: Crown, color: 'text-purple-600', bg: 'bg-purple-50' },
        { id: 'features', label: 'LOCKS', icon: Settings, color: 'text-orange-600', bg: 'bg-orange-50' },
        { id: 'payments', label: 'REVENUE', icon: Wallet, color: 'text-emerald-600', bg: 'bg-emerald-50' },
    ];

    if (isAdminDocLoading || isVendorsLoading) {
        return (
            <div className="flex flex-col items-center justify-center py-40 gap-6">
                <Loader2 className="w-16 h-16 text-blue-600 animate-spin" />
                <p className="text-slate-400 font-black uppercase tracking-[0.4em] text-xs">Syncing Master Node Dashboard...</p>
            </div>
        );
    }

    if (!isVerifiedAdmin) {
        return (
            <div className="flex flex-col items-center justify-center py-28 px-6 text-center space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-sky-50 border-2 border-sky-200 flex items-center justify-center">
                    <ShieldCheck className="w-9 h-9 text-sky-600" />
                </div>
                <h2 className="text-xl font-black uppercase text-slate-900">Verified Admin Access Required</h2>
                <p className="text-xs font-semibold text-slate-600 max-w-md">
                    Please sign in with the verified Admin Google account (pramodmehandiarts@gmail.com) to load vendors, payouts, and network workers.
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-12 animate-in fade-in duration-700">
            {/* MODULE SELECTOR GRID */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                {controlModules.map((mod) => (
                    <Card 
                        key={mod.id}
                        onClick={() => setActiveView(mod.id)}
                        className={cn(
                            "border-2 border-slate-100 rounded-2xl p-4 flex flex-col items-center justify-center text-center gap-3 cursor-pointer transition-all hover:border-blue-500 shadow-sm hover:shadow-md",
                            activeView === mod.id && "border-blue-600 bg-blue-50/50 shadow-lg ring-2 ring-blue-100 scale-105"
                        )}
                    >
                        <div className={cn("p-3 rounded-xl", mod.bg)}>
                            <mod.icon className={cn("w-6 h-6", mod.color)} />
                        </div>
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-600">{mod.label}</span>
                    </Card>
                ))}
            </div>

            {/* RENDER ACTIVE MODULE CONTENT */}
            <div className="min-h-[600px]">
                {activeView === 'dashboard' && (
                    <div className="space-y-10">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
                            <AdminStatCard label="TOTAL VENDORS" value={stats.vendors} icon={Store} color="text-blue-600" />
                            <AdminStatCard label="ACTIVE SUBSCRIBERS" value={stats.subscribers} icon={Crown} color="text-yellow-600" />
                            <AdminStatCard label="NETWORK WORKERS" value={stats.workers} icon={UserCheck} color="text-purple-600" />
                            <AdminStatCard label="PENDING PAYOUTS" value={stats.pendingPayouts} icon={Wallet} color="text-emerald-600" />
                        </div>

                        <Card className="border-2 border-slate-100 rounded-[2.5rem] p-8 shadow-sm bg-white">
                            <CardHeader className="p-0 mb-8 border-b border-slate-50 pb-4">
                                <CardTitle className="text-xl font-black italic uppercase flex items-center gap-3">
                                    <TrendingUp className="w-6 h-6 text-blue-600" /> Revenue Pulse Matrix
                                </CardTitle>
                            </CardHeader>
                            <div className="h-[400px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={[
                                        { name: 'Mon', revenue: 4500 },
                                        { name: 'Tue', revenue: 5200 },
                                        { name: 'Wed', revenue: 4800 },
                                        { name: 'Thu', revenue: 6100 },
                                        { name: 'Fri', revenue: 5900 },
                                        { name: 'Sat', revenue: 7200 },
                                        { name: 'Sun', revenue: 6800 },
                                    ]}>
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
                            </div>
                        </Card>
                    </div>
                )}

                {activeView === 'vendors' && <VendorManagement vendors={vendors} isLoading={isVendorsLoading} />}
                {activeView === 'subscriptions' && <SubscriptionManagement vendors={vendors} isLoading={isVendorsLoading} />}
                {activeView === 'features' && <FeatureManagement vendors={vendors} />}
                {activeView === 'system' && <SystemSettings />}
                {activeView === 'logs' && <ActivityLogs />}
            </div>
            
            <div className="text-center opacity-30 pt-10 border-t border-slate-100">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[1em] italic">SUPREME ADMIN INFRASTRUCTURE © 2026</p>
            </div>
        </div>
    );
}

function AdminStatCard({ label, value, icon: Icon, color }: any) {
    return (
        <Card className="bg-white border-2 border-slate-100 rounded-3xl p-8 shadow-sm hover:shadow-md transition-all group overflow-hidden border-b-8 border-b-slate-100 hover:border-b-blue-500">
            <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-10 transition-opacity">
                <Icon className="w-20 h-20" />
            </div>
            <div className="space-y-2 relative z-10 text-left">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none">{label}</p>
                <h3 className={cn("text-5xl font-black italic tracking-tighter leading-none mt-2", color)}>{value}</h3>
                <div className="flex items-center gap-2 pt-4">
                    <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                    <span className="text-[8px] font-bold text-slate-400 uppercase">Live Signal Sync</span>
                </div>
            </div>
        </Card>
    );
}
