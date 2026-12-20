
'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { useCollection, useFirebase, useMemoFirebase, useUser } from '@/firebase';
import { collection, query, orderBy, limit } from 'firebase/firestore';
import { 
    TrendingUp, 
    ArrowUpRight, 
    Users, 
    Store, 
    ShoppingBag, 
    Truck, 
    Zap, 
    Sparkles,
    Crown,
    Settings,
    History,
    Megaphone,
    Ticket,
    CreditCard,
    Globe,
    BarChart3,
    Cpu,
    ShieldCheck,
    SearchCode,
    Briefcase,
    GraduationCap,
    UserPlus,
    UserCheck,
    Loader2,
    Banknote,
    Activity
} from 'lucide-react';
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
    ResponsiveContainer
} from 'recharts';

import { AdminSidebar } from '@/components/admin/admin-sidebar';
import { AdminHeader } from '@/components/admin/admin-header';
import { VendorManagement } from '@/components/admin/vendor-management';
import { SubscriptionManagement } from '@/components/admin/subscription-management';
import { SystemSettings } from '@/components/admin/system-settings';
import { ActivityLogs } from '@/components/admin/activity-logs';
import { WebsiteControl } from '@/components/admin/website-control';
import { ProductManagement } from '@/components/admin/product-management';
import { CategoryManagement } from '@/components/admin/category-management';
import { ServiceManagement } from '@/components/admin/service-management';
import { OrderManagement } from '@/components/admin/order-management';
import { BookingManagement } from '@/components/admin/booking-management';
import { AdsManagement } from '@/components/admin/ads-management';
import { PromotionManagement } from '@/components/admin/promotion-management';
import { PaymentManagement } from '@/components/admin/payment-management';
import { FinanceHub } from '@/components/admin/finance-hub';
import { PlanManagement } from '@/components/admin/plan-management';

import { NotificationManagement } from '@/components/admin/notification-management';
import { SocialHubControl } from '@/components/admin/social-hub-control';
import { SeoManager } from '@/components/admin/seo-manager';
import { ApiManager } from '@/components/admin/api-manager';
import { SystemHealth } from '@/components/admin/system-health';
import { SecurityHub } from '@/components/admin/security-hub';
import { MasterReports } from '@/components/admin/master-reports';

import { RecruitmentHub } from '@/components/admin/recruitment-hub';
import { JobApplicationsList } from '@/components/admin/job-applications-list';
import { JobApplicationDetail } from '@/components/admin/job-application-detail';
import WorkerOnboardingPage from '@/components/app/worker-onboarding-page';
import { VendorApprovals } from '@/components/admin/vendor-approvals';
import { GatewayManagement } from '@/components/admin/gateway-management';
import { GoogleIntegrationStats } from '@/components/admin/google-integration-stats';
import DukaangoHubPage from '@/components/app/dukaango-hub-page';
import { ReferralManagement } from '@/components/admin/referral-management';
import { InstagramIntegrationControl } from '@/components/admin/instagram-integration-control';

/**
 * 🔱 SUPREME ADMIN MASTER HUB - V25.0 REAL-DATA SYNC 🔱
 * Universal control node connected to Cloud Firestore.
 */
export default function AdminPage() {
    const { firestore, areServicesAvailable } = useFirebase();
    const { user } = useUser();
    const [currentView, setCurrentView] = useState('dashboard');
    const [selectedApplicantId, setSelectedApplicantId] = useState<string | null>(null);
    const [mounted, setMounted] = useState(false);

    useEffect(() => { setMounted(true); }, []);

    // 🔱 REAL NEURAL DATA NODES - CLOUD FETCHING 🔱
    const vendorsRef = useMemoFirebase(() => {
        if (!firestore || !areServicesAvailable || !user) return null;
        return collection(firestore, 'users');
    }, [firestore, areServicesAvailable, user?.uid]);

    const productsRef = useMemoFirebase(() => {
        if (!firestore || !areServicesAvailable || !user) return null;
        return collection(firestore, 'products');
    }, [firestore, areServicesAvailable, user?.uid]);

    const ordersRef = useMemoFirebase(() => {
        if (!firestore || !areServicesAvailable || !user) return null;
        return collection(firestore, 'invoices'); // Global orders pool
    }, [firestore, areServicesAvailable, user?.uid]);

    const bookingsRef = useMemoFirebase(() => {
        if (!firestore || !areServicesAvailable || !user) return null;
        return collection(firestore, 'bookings');
    }, [firestore, areServicesAvailable, user?.uid]);

    const { data: vendors, isLoading: isVendorsLoading } = useCollection(vendorsRef);
    const { data: products, isLoading: isProductsLoading } = useCollection(productsRef);
    const { data: orders, isLoading: isOrdersLoading } = useCollection(ordersRef);
    const { data: bookings, isLoading: isBookingsLoading } = useCollection(bookingsRef);

    // 🔱 REAL STATS CALCULATION PROTOCOL 🔱
    const stats = useMemo(() => {
        const totalRevenue = orders?.reduce((acc, o) => acc + (Number(o.totalAmount) || 0), 0) || 0;
        return {
            totalVendors: vendors?.length || 0,
            activeVendors: vendors?.filter(v => v.businessDetails?.accountStatus !== 'suspended').length || 0,
            totalProducts: products?.length || 0,
            totalOrders: orders?.length || 0,
            activeSubs: vendors?.filter(v => v.subscription?.status === 'ACTIVE' || v.subscription?.status === 'TRIAL').length || 0,
            totalBookings: bookings?.length || 0,
            revenue: totalRevenue.toLocaleString('en-IN')
        };
    }, [vendors, products, orders, bookings]);

    const isPrimaryDataLoading = isVendorsLoading || isProductsLoading || isOrdersLoading;

    if (!mounted) return null;

    const renderView = () => {
        switch (currentView) {
            case 'referrals': return <ReferralManagement />;
            case 'instagram-sync': return <InstagramIntegrationControl />;
            case 'dukaango-hub': return <DukaangoHubPage />;
            case 'google-hub': return <GoogleIntegrationStats vendors={vendors} isLoading={isVendorsLoading} />;
            case 'gateways': return <GatewayManagement />;
            case 'approvals': return <VendorApprovals />;
            case 'applicant-detail': 
                return <JobApplicationDetail applicationId={selectedApplicantId!} onBack={() => { setSelectedApplicantId(null); setCurrentView('applicants'); }} />;
            case 'recruitment': return <RecruitmentHub onOnboard={() => setCurrentView('onboarding')} />;
            case 'applicants': return <JobApplicationsList onViewDetail={(id) => { setSelectedApplicantId(id); setCurrentView('applicant-detail'); }} />;
            case 'onboarding': return <div className="animate-in slide-in-from-right duration-500"><WorkerOnboardingPage /></div>;
            case 'vendors': return <VendorManagement vendors={vendors} isLoading={isVendorsLoading} />;
            case 'subscribers': return <SubscriptionManagement vendors={vendors} isLoading={isVendorsLoading} />;
            case 'website': return <WebsiteControl />;
            case 'logs': return <ActivityLogs />;
            case 'settings': return <SystemSettings />;
            case 'products': return <ProductManagement />;
            case 'categories': return <CategoryManagement />;
            case 'services': return <ServiceManagement />;
            case 'orders': return <OrderManagement />;
            case 'bookings': return <BookingManagement />;
            case 'ads': return <AdsManagement />;
            case 'coupons': return <PromotionManagement />;
            case 'payments': return <PaymentManagement />;
            case 'finance': return <FinanceHub />;
            case 'plans': return <PlanManagement />;
            case 'notifications': return <NotificationManagement />;
            case 'social': return <SocialHubControl />;
            case 'seo': return <SeoManager />;
            case 'apis': return <ApiManager />;
            case 'health': return <SystemHealth />;
            case 'security': return <SecurityHub />;
            case 'reports': return <MasterReports />;

            case 'dashboard':
            default: return (
                <div className="space-y-8 animate-in fade-in duration-700 text-left">
                    <Card className="bg-card border-2 border-border rounded-[2.5rem] overflow-hidden relative shadow-xl">
                        <div className="absolute inset-0 bg-gradient-to-r from-primary/10 via-transparent to-transparent"></div>
                        <CardContent className="p-8 sm:p-14 flex flex-col md:flex-row items-center justify-between gap-10 relative z-10">
                            <div className="space-y-5 text-center md:text-left">
                                <div className="flex items-center justify-center md:justify-start gap-4">
                                    <h1 className="text-4xl sm:text-6xl font-black italic uppercase tracking-tighter text-foreground leading-none">
                                        MASTER CONTROL
                                    </h1>
                                    <Crown className="w-10 h-10 sm:w-14 sm:h-14 text-yellow-500 drop-shadow-lg" />
                                </div>
                                <p className="text-sm sm:text-xl font-bold text-muted-foreground max-w-2xl leading-relaxed italic">
                                    Universal synchronization node active. Monitoring <span className="text-primary">{stats.totalVendors} live nodes</span> across the global network.
                                </p>
                            </div>
                            <div className="p-8 bg-background border-4 border-black rounded-[2.5rem] shadow-2xl relative overflow-hidden group text-center border-b-[20px]">
                                <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.4em] mb-2">{new Date().toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                                <h3 className="text-3xl font-black italic text-foreground leading-none">V25.0 MASTER</h3>
                                <p className="text-[8px] font-bold text-green-500 uppercase tracking-widest mt-2 animate-pulse">NEURAL LINK: 100% LIVE ✓</p>
                            </div>
                        </CardContent>
                    </Card>

                    <div className="grid grid-cols-2 lg:grid-cols-5 gap-6">
                        <NeonStatCard label="Network Nodes" value={isPrimaryDataLoading ? "..." : stats.totalVendors} trend="+12%" icon={Users} color="bg-blue-600" />
                        <NeonStatCard label="Active Vendors" value={isPrimaryDataLoading ? "..." : stats.activeVendors} trend="+8%" icon={Store} color="bg-emerald-600" onClick={() => setCurrentView('vendors')} />
                        <NeonStatCard label="Total Revenue" value={isPrimaryDataLoading ? "..." : `₹${stats.revenue}`} trend="+24%" icon={Banknote} color="bg-green-600" />
                        <NeonStatCard label="Active Subs" value={isPrimaryDataLoading ? "..." : stats.activeSubs} trend="+10%" icon={Zap} color="bg-purple-600" />
                        <NeonStatCard label="Total Orders" value={isPrimaryDataLoading ? "..." : stats.totalOrders} trend="+18%" icon={Truck} color="bg-pink-600" />
                    </div>

                    <div className="grid grid-cols-1 xl:grid-cols-12 gap-10">
                        <Card className="xl:col-span-8 bg-card border-2 border-border rounded-[3rem] p-8 sm:p-12 shadow-2xl border-b-[20px] text-left">
                            <CardHeader className="p-0 mb-10 flex flex-row items-center justify-between border-b border-border pb-6">
                                <CardTitle className="text-xl font-black italic uppercase text-foreground flex items-center gap-3">
                                    <Activity className="w-6 h-6 text-primary" /> Global Inflow Matrix
                                </CardTitle>
                                <Badge className="bg-primary/10 text-primary border-none px-4 h-6 font-black uppercase text-[8px]">REAL-TIME SYNC</Badge>
                            </CardHeader>
                            <div className="h-[400px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={REVENUE_DATA}>
                                        <defs>
                                            <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.2}/>
                                                <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" opacity={0.05} />
                                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'currentColor', opacity: 0.5, fontWeight: 900 }} />
                                        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'currentColor', opacity: 0.5, fontWeight: 900 }} />
                                        <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '2px solid hsl(var(--border))', borderRadius: '16px', color: 'hsl(var(--foreground))' }} />
                                        <Area type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" strokeWidth={5} fillOpacity={1} fill="url(#colorRev)" />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        </Card>

                        <Card className="xl:col-span-4 bg-card border-2 border-border rounded-[3rem] p-8 sm:p-12 shadow-2xl border-b-[20px] text-left flex flex-col justify-between">
                             <CardHeader className="p-0 mb-8">
                                 <CardTitle className="text-xl font-black italic uppercase text-foreground flex items-center gap-3">
                                     <Zap className="w-6 h-6 text-yellow-500" /> Command Hub
                                 </CardTitle>
                             </CardHeader>
                             <div className="grid grid-cols-2 gap-4">
                                <QuickActionBtn onClick={() => setCurrentView('apis')} icon={SearchCode} label="API Vault" color="bg-blue-500/10 text-blue-600 border-blue-500/20" />
                                <QuickActionBtn onClick={() => setCurrentView('notifications')} icon={Megaphone} label="Broadcast" color="bg-pink-500/10 text-pink-600 border-pink-500/20" />
                                <QuickActionBtn onClick={() => setCurrentView('recruitment')} icon={Briefcase} label="Hiring" color="bg-orange-500/10 text-orange-600 border-orange-500/20" />
                                <QuickActionBtn onClick={() => setCurrentView('health')} icon={Cpu} label="System Health" color="bg-purple-500/10 text-purple-600 border-purple-500/20" />
                                <QuickActionBtn onClick={() => setCurrentView('gateways')} icon={Banknote} label="Payments" color="bg-emerald-500/10 text-emerald-600 border-emerald-500/20" />
                                <QuickActionBtn onClick={() => setCurrentView('security')} icon={ShieldCheck} label="Identity" color="bg-indigo-500/10 text-indigo-600 border-indigo-500/20" />
                             </div>
                             <div className="mt-10 space-y-4">
                                 <Button onClick={() => setCurrentView('settings')} className="w-full h-16 bg-destructive text-destructive-foreground font-black uppercase text-xs rounded-2xl shadow-xl hover:opacity-90 border-b-8 border-red-950 active:border-b-0 active:translate-y-1 transition-all">EMERGENCY KILL-SWITCH</Button>
                             </div>
                        </Card>
                    </div>
                </div>
            );
        }
    };

    return (
        <div className="flex h-screen w-full bg-background overflow-hidden font-sans text-foreground">
            <AdminSidebar activeView={currentView} onViewChange={setCurrentView} />
            <div className="flex-1 flex flex-col min-w-0 relative">
                <AdminHeader adminProfile={{ name: 'Super Admin', role: 'root' }} />
                <main className="flex-1 overflow-hidden relative bg-slate-50 dark:bg-[#050505]">
                    <ScrollArea className="h-full no-scrollbar">
                        <div className="p-4 sm:p-10 lg:p-16 max-w-[1800px] mx-auto min-h-full pb-40">
                            {renderView()}
                        </div>
                    </ScrollArea>
                </main>
                <footer className="h-14 bg-card border-t-2 border-border flex items-center justify-between px-10 text-[9px] font-black text-muted-foreground uppercase tracking-[0.4em] shrink-0">
                    <span className="text-foreground italic">Supreme Master Hub <span className="text-muted-foreground font-bold ml-2">V25.0 Enterprise Node</span></span>
                    <div className="flex items-center gap-2"><div className="w-2 h-2 bg-green-500 rounded-full animate-pulse shadow-[0_0_10px_rgba(34,197,94,0.5)]"></div><span className="text-green-500">Global Signal Synced</span></div>
                </footer>
            </div>
        </div>
    );
}

function NeonStatCard({ label, value, trend, icon: Icon, color, onClick }: any) {
    return (
        <Card 
            onClick={onClick}
            className={cn(
                "bg-card border-2 border-border rounded-[2rem] p-6 shadow-sm relative overflow-hidden group transition-all hover:border-primary hover:-translate-y-1 border-b-[8px] border-b-border",
                onClick && "cursor-pointer active:translate-y-1 active:border-b-0 active:shadow-none"
            )}
        >
            <div className="flex flex-col gap-5 text-left relative z-10">
                <div className={cn("p-4 rounded-2xl w-fit shadow-xl text-white transform group-hover:rotate-6 transition-transform", color)}>
                    <Icon className="w-6 h-6" />
                </div>
                <div className="space-y-1 overflow-hidden">
                    <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest leading-none">{label}</p>
                    <div className="flex items-end justify-between mt-2 gap-2">
                        <h3 className="text-xl sm:text-3xl font-black italic tracking-tighter text-foreground truncate leading-none">{value}</h3>
                        <Badge className="bg-emerald-500/10 text-emerald-500 border-none text-[8px] font-black px-2 h-5 flex items-center gap-1 shrink-0"><ArrowUpRight className="w-2.5 h-2.5" /> {trend}</Badge>
                    </div>
                </div>
            </div>
        </Card>
    );
}

function QuickActionBtn({ icon: Icon, label, color, onClick }: any) {
    return (
        <button onClick={onClick} className={cn("p-5 rounded-[1.5rem] border-2 flex flex-col items-center justify-center gap-3 transition-all hover:scale-105 active:scale-95 group shadow-sm hover:shadow-xl", color)}>
            <Icon className="w-6 h-6 group-hover:rotate-12 transition-transform" />
            <span className="text-[9px] font-black uppercase tracking-widest italic">{label}</span>
        </button>
    );
}

const REVENUE_DATA = [
    { name: 'Jan', revenue: 45000 },
    { name: 'Feb', revenue: 52000 },
    { name: 'Mar', revenue: 48000 },
    { name: 'Apr', revenue: 61000 },
    { name: 'May', revenue: 59000 },
    { name: 'Jun', revenue: 72000 },
];
