
'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { 
    LayoutDashboard, 
    Settings, 
    Layers, 
    Image as ImageIcon, 
    MessageSquare, 
    Users, 
    Store, 
    ShoppingBag, 
    ListTree, 
    Truck, 
    Calendar, 
    Megaphone, 
    Ticket, 
    Share2, 
    Bell, 
    CreditCard, 
    Wallet, 
    Gem, 
    BarChart3, 
    UserCog, 
    History, 
    ShieldCheck, 
    Settings2, 
    Power,
    ChevronRight,
    Sparkles,
    SearchCode,
    Cpu,
    ShieldAlert,
    Globe,
    ExternalLink,
    LineChart,
    Briefcase,
    UserPlus,
    GraduationCap,
    ArrowLeft,
    UserCheck,
    FileCheck,
    Banknote,
    Cloud,
    Instagram
} from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useRouter } from 'next/navigation';

interface AdminSidebarProps {
    activeView: string;
    onViewChange: (view: string) => void;
}

const navGroups = [
    {
        title: "DASHBOARD",
        items: [
            { id: 'dashboard', label: 'Command Center', icon: LayoutDashboard },
            { id: 'reports', label: 'Master Reports', icon: BarChart3 },
            { id: 'approvals', label: 'Approvals', icon: UserCheck },
        ]
    },
    {
        title: "RECRUITMENT HUB",
        items: [
            { id: 'recruitment', label: 'Job & Training', icon: Briefcase },
            { id: 'applicants', label: 'Applicants', icon: UserPlus },
            { id: 'onboarding', label: 'Onboarding Flow', icon: GraduationCap },
        ]
    },
    {
        title: "WEBSITE & SEO",
        items: [
            { id: 'website', label: 'Public UI', icon: Settings },
            { id: 'seo', label: 'SEO Manager', icon: Globe },
        ]
    },
    {
        title: "BUSINESS CORE",
        items: [
            { id: 'vendors', label: 'Vendors', icon: Store },
            { id: 'products', label: 'Products', icon: ShoppingBag },
            { id: 'orders', label: 'Orders', icon: Truck },
            { id: 'bookings', label: 'Bookings', icon: Calendar },
        ]
    },
    {
        title: "FINANCE & MARKETING",
        items: [
            { id: 'gateways', label: 'Gateway Control', icon: Banknote },
            { id: 'ads', label: 'Ads Manager', icon: Megaphone },
            { id: 'coupons', label: 'Promotion Hub', icon: Ticket },
            { id: 'finance', label: 'Finance Hub', icon: Wallet },
            { id: 'plans', label: 'Subscription Master', icon: Gem },
        ]
    },
    {
        title: "REFERRAL MANAGEMENT",
        items: [
            { id: 'referrals', label: 'External Website Connections', icon: Share2 },
        ]
    },
    {
        title: "TECHNICAL & SECURITY",
        items: [
            { id: 'dukaango-hub', label: 'Dukaango Cloud', icon: Cloud },
            { id: 'instagram-sync', label: 'Instagram Auto Sync', icon: Instagram },
            { id: 'apis', label: 'API Control', icon: SearchCode },
            { id: 'health', label: 'System Health', icon: Cpu },
            { id: 'security', label: 'Security Hub', icon: ShieldCheck },
        ]
    },
    {
        title: "SYSTEM",
        items: [
            { id: 'logs', label: 'Audit Logs', icon: History },
            { id: 'settings', label: 'Emergency Controls', icon: Settings2 },
        ]
    }
];

export function AdminSidebar({ activeView, onViewChange }: AdminSidebarProps) {
    const router = useRouter();

    return (
        <aside className="w-[280px] bg-card border-r-2 border-border h-screen flex flex-col shrink-0 z-[100] transition-all overflow-hidden">
            <div className="p-6 border-b border-border flex items-center gap-3">
                <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center shadow-lg shadow-primary/20">
                    <Crown className="w-6 h-6 text-primary-foreground" />
                </div>
                <div className="flex flex-col text-left">
                    <span className="text-[14px] font-black tracking-widest text-foreground leading-none">SUPREME ADMIN</span>
                    <span className="text-[8px] font-bold text-muted-foreground uppercase tracking-widest mt-1">Master Control Center</span>
                </div>
            </div>

            <ScrollArea className="flex-1 px-4 py-6 no-scrollbar">
                <div className="space-y-8 text-left">
                    {navGroups.map((group, idx) => (
                        <div key={idx} className="space-y-3">
                            <h4 className="text-[9px] font-black text-muted-foreground/60 px-3 tracking-[0.2em] uppercase">{group.title}</h4>
                            <div className="space-y-1">
                                {group.items.map((item) => (
                                    <button
                                        key={item.id}
                                        onClick={() => onViewChange(item.id)}
                                        className={cn(
                                            "w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-[11px] font-bold tracking-tight transition-all text-left group",
                                            activeView === item.id 
                                                ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20" 
                                                : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                                        )}
                                    >
                                        <div className="flex items-center gap-3">
                                            <item.icon className={cn("w-4 h-4", activeView === item.id ? "text-primary-foreground" : "text-muted-foreground group-hover:text-primary")} />
                                            <span>{item.label}</span>
                                        </div>
                                        {activeView !== item.id && <ChevronRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />}
                                    </button>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            </ScrollArea>

            <div className="p-4 mt-auto border-t border-border">
                <button 
                    onClick={() => router.push('/')}
                    className="w-full h-12 flex items-center gap-3 px-4 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all bg-accent/50 text-muted-foreground hover:bg-destructive hover:text-destructive-foreground"
                >
                    <ArrowLeft className="w-4 h-4" />
                    Exit Master Hub
                </button>
            </div>
        </aside>
    );
}

function Crown({ className }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
            <path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7z" />
            <path d="M5 20h14" />
        </svg>
    );
}
