'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { 
    ShieldCheck, 
    Zap, 
    Settings2, 
    Loader2,
    ShieldAlert,
    Cpu,
    History,
    Lock,
    Wand2,
    ImageIcon,
    LayoutGrid,
    MessageSquare,
    Receipt,
    Share2,
    Contact,
    Calendar,
    UserCog,
    BookOpen,
    ListTodo,
    Calculator,
    Clock,
    Binary,
    Store,
    Rocket,
    Briefcase,
    Megaphone,
    ShoppingBag,
    Users,
    Heart,
    FileText,
    Landmark
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { useFirebase } from '@/firebase';
import { doc, setDoc, serverTimestamp, onSnapshot } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';

const FEATURE_CATEGORIES = [
    {
        title: "CORE INTELLIGENCE",
        items: [
            { label: 'Supreme AI Assistant', icon: Wand2, color: 'text-purple-600' },
            { label: 'AI Visual Counter', icon: Binary, color: 'text-orange-600' },
            { label: 'Business Hub', icon: LayoutGrid, color: 'text-blue-600' },
        ]
    },
    {
        title: "ENTERPRISE NODES",
        items: [
            { label: 'Bill Book', icon: Receipt, color: 'text-emerald-600' },
            { label: 'Catalog', icon: ShoppingBag, color: 'text-pink-600' },
            { label: 'Promotion Hub', icon: Megaphone, color: 'text-yellow-600' },
            { label: 'Client Book', icon: Contact, color: 'text-cyan-600' },
        ]
    },
    {
        title: "STUDIO & MEDIA",
        items: [
            { label: 'My Catalogue', icon: Store, color: 'text-pink-500' },
            { label: 'Chat', icon: MessageSquare, color: 'text-sky-500' },
            { label: 'AI Design Studio', icon: Zap, color: 'text-purple-500' },
            { label: 'Digital Album', icon: ImageIcon, color: 'text-indigo-500' },
        ]
    }
];

/**
 * 🔱 FEATURE MANAGEMENT HUB - V22.0
 * Universal signal kill-switches for all system modules.
 */
export function FeatureManagement({ vendors }: any) {
    const { firestore } = useFirebase();
    const { toast } = useToast();
    const [globalLocks, setGlobalLocks] = useState<any>({});
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (!firestore) return;
        const unsub = onSnapshot(doc(firestore, 'system_config', 'global'), (snap) => {
            if (snap.exists()) setGlobalLocks(snap.data().globalLocks || {});
        }, (error) => {
            console.error("Global feature locks snapshot error:", error);
        });
        return () => unsub();
    }, [firestore]);

    const handleSaveGlobal = async () => {
        if (!firestore) return;
        setIsSaving(true);
        try {
            await setDoc(doc(firestore, 'system_config', 'global'), {
                globalLocks,
                updatedAt: serverTimestamp()
            }, { merge: true });
            toast({ title: "UNIVERSAL PROTOCOL SYNCHRONIZED ✓" });
        } catch (e) {
            console.error("Save global feature locks error:", e);
            toast({ variant: 'destructive', title: "Sync Failed" });
        } finally {
            setIsSaving(false);
        }
    };

    const toggleGlobalLock = (label: string) => {
        setGlobalLocks((prev: any) => ({
            ...prev,
            [label]: prev[label] === false ? true : false
        }));
    };

    return (
        <div className="space-y-12 animate-in fade-in duration-700 pb-32">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6 border-b-2 border-white/5 pb-10 text-left">
                <div className="flex items-center gap-6">
                    <div className="p-5 bg-purple-600 rounded-3xl shadow-xl transform -rotate-3 border-2 border-black/10"><Settings2 className="w-12 h-12 text-white" /></div>
                    <div className="text-left">
                        <h2 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter text-white leading-none">Feature Hub Console</h2>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-3">Global Access Control & Signal Kill-Switches</p>
                    </div>
                </div>
                <Button onClick={handleSaveGlobal} disabled={isSaving} className="h-16 px-10 bg-purple-600 hover:bg-purple-700 text-white font-black uppercase rounded-2xl shadow-xl border-b-8 border-purple-950 active:border-b-0 transition-all">
                    {isSaving ? <Loader2 className="animate-spin mr-3 w-6 h-6" /> : <ShieldCheck className="mr-3 w-6 h-6" />} SYNC GLOBAL LOCKS
                </Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                <div className="lg:col-span-8 space-y-10">
                    <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-8 sm:p-12 overflow-hidden border-b-[15px] text-left">
                        <div className="flex items-center gap-4 mb-10 pb-6 border-b border-white/5">
                            <div className="p-3 bg-red-500/10 rounded-2xl"><ShieldAlert className="w-6 h-6 text-red-500" /></div>
                            <div className="space-y-1 text-left">
                                <h3 className="text-2xl font-black italic uppercase text-white">Universal Signal Lockdown</h3>
                                <p className="text-[9px] font-bold text-gray-500 uppercase tracking-widest">Master Override for ALL active nodes in the network</p>
                            </div>
                        </div>

                        <div className="space-y-12">
                            {FEATURE_CATEGORIES.map((cat, idx) => (
                                <div key={idx} className="space-y-6">
                                    <div className="flex items-center gap-3">
                                        <Badge className="bg-white/5 text-gray-400 border-none font-black text-[9px] px-4 py-1.5 rounded-lg uppercase tracking-[0.2em]">{cat.title}</Badge>
                                        <div className="h-[2px] flex-1 bg-white/5"></div>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                                        {cat.items.map(item => (
                                            <div key={item.label} className={cn(
                                                "p-6 rounded-[2rem] border-2 transition-all flex items-center justify-between group",
                                                globalLocks[item.label] === false ? "bg-red-500/5 border-red-500/20" : "bg-black/20 border-transparent hover:border-purple-500/20"
                                            )}>
                                                <div className="flex items-center gap-4 text-left">
                                                    <div className={cn("p-2.5 bg-black/40 rounded-xl shadow-sm group-hover:rotate-6 transition-transform flex items-center justify-center")}>
                                                        <item.icon className={cn("w-5 h-5", item.color)} />
                                                    </div>
                                                    <span className="text-[10px] font-black uppercase italic text-white tracking-tight">{item.label}</span>
                                                </div>
                                                <div className="flex items-center gap-4">
                                                    <span className={cn("text-[8px] font-black uppercase", globalLocks[item.label] === false ? "text-red-500" : "text-emerald-500")}>
                                                        {globalLocks[item.label] === false ? 'LOCKED' : 'ACTIVE'}
                                                    </span>
                                                    <Switch 
                                                        checked={globalLocks[item.label] !== false} 
                                                        onCheckedChange={() => toggleGlobalLock(item.label)}
                                                        className="data-[state=checked]:bg-emerald-500 data-[state=unchecked]:bg-red-500"
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </Card>
                </div>

                <div className="lg:col-span-4 space-y-8 text-left">
                    <Card className="bg-[#0b0e14] border-4 border-black rounded-[2.5rem] p-10 text-white relative overflow-hidden group border-b-[15px] border-slate-800">
                        <div className="absolute top-0 right-0 p-10 opacity-5 group-hover:rotate-12 transition-transform duration-1000"><Cpu className="w-48 h-48 text-white" /></div>
                        <div className="relative z-10 space-y-10 text-center">
                            <div className="p-6 bg-blue-600 rounded-[2rem] w-fit mx-auto shadow-2xl border-4 border-white/20 transform -rotate-3"><Zap className="w-12 h-12 text-white fill-current" /></div>
                            <div className="space-y-3">
                                <h4 className="text-3xl font-black italic uppercase tracking-tighter leading-none">Protocol Priority</h4>
                                <p className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.4em] leading-relaxed text-center">Global locks override any local user-level permissions instantly.</p>
                            </div>
                            <div className="pt-6 border-t border-white/5 space-y-4">
                                <div className="flex justify-between items-center text-[10px] font-black uppercase text-gray-500">
                                    <span>Signal Integrity</span>
                                    <span className="text-emerald-500">100% SECURE ✓</span>
                                </div>
                                <Progress value={100} className="h-2 bg-white/5 rounded-full overflow-hidden" />
                            </div>
                        </div>
                    </Card>

                    <Card className="bg-[#161b22] border-4 border-black rounded-[2.5rem] p-10 space-y-8 border-b-[15px]">
                        <h4 className="text-xs font-black uppercase text-white tracking-widest italic flex items-center gap-4 border-b border-white/5 pb-4">
                             <History className="w-4 h-4 text-purple-600" /> Recent Sync Log
                        </h4>
                        <div className="space-y-6">
                             <LogicLog label="AI Assistant" action="Signal Re-Synced" admin="SuperAdmin" time="15m ago" color="text-emerald-500" />
                             <LogicLog label="Digital Album" action="Node Locked" admin="System" time="2h ago" color="text-red-500" />
                             <LogicLog label="Bill Book" action="Module Updated" admin="Admin01" time="1d ago" color="text-blue-500" />
                        </div>
                    </Card>
                </div>
            </div>
        </div>
    );
}

function LogicLog({ label, action, admin, time, color }: any) {
    return (
        <div className="flex justify-between items-start group cursor-pointer text-left">
            <div className="space-y-1 overflow-hidden">
                <p className="text-[10px] font-black uppercase italic text-white truncate">{label}</p>
                <p className={cn("text-[9px] font-bold uppercase tracking-widest", color)}>{action}</p>
            </div>
            <div className="text-right flex flex-col items-end">
                <span className="text-[8px] font-bold text-gray-600 uppercase">{time}</span>
                <Badge variant="outline" className="text-[7px] font-black border-white/5 p-0 px-2 h-4 mt-1 uppercase text-gray-500">{admin}</Badge>
            </div>
        </div>
    );
}
