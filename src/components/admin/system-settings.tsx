'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { 
    Settings, 
    Globe, 
    ShieldCheck, 
    Lock,
    RefreshCw,
    Loader2,
    Zap,
    Bell,
    Server,
    ShieldAlert,
    Cpu,
    Power,
    Ban,
    ShoppingCart,
    CalendarX,
    UserX
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useFirebase } from '@/firebase';
import { doc, setDoc, serverTimestamp, onSnapshot } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { ScrollArea } from '@/components/ui/scroll-area';

export function SystemSettings() {
    const { firestore } = useFirebase();
    const { toast } = useToast();
    const [isSaving, setIsSaving] = useState(false);
    
    const [settings, setSettings] = useState({
        appName: 'DIGITAL MY BUSINESS',
        supportEmail: 'support@supreme.app',
        maintenanceMode: false,
        newRegistrations: true,
        vendorEnrollment: true,
        checkoutActive: true,
        buttonActive: true,
        bookingActive: true,
        globalBannerMessage: '🔥 SUPREME V16.0 MASTER UPDATE IS NOW LIVE!',
        isGlobalBannerActive: true,
        systemVersion: 'V16.0 MASTER'
    });

    useEffect(() => {
        if (!firestore) return;
        const unsub = onSnapshot(doc(firestore, 'system_config', 'global'), (snap) => {
            if (snap.exists()) setSettings(prev => ({ ...prev, ...snap.data() }));
        }, (error) => {
            console.error("System settings snapshot error:", error);
        });
        return () => unsub();
    }, [firestore]);

    const handleSave = async () => {
        if (!firestore) return;
        setIsSaving(true);
        try {
            await setDoc(doc(firestore, 'system_config', 'global'), {
                ...settings,
                updatedAt: serverTimestamp()
            }, { merge: true });
            toast({ title: "MASTER PROTOCOL UPDATED ✓" });
        } catch (e) {
            console.error("Save system settings error:", e);
            toast({ variant: 'destructive', title: "Sync Failed" });
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="space-y-12 animate-in fade-in duration-700">
            <div className="flex flex-col md:flex-row items-center justify-between gap-8 border-b-2 border-white/5 pb-10 text-left">
                <div className="flex items-center gap-6">
                    <div className="p-5 bg-red-600 rounded-3xl shadow-xl transform rotate-3 border-2 border-white/10"><ShieldAlert className="w-12 h-12 text-white" /></div>
                    <div className="text-left">
                        <h2 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter text-white leading-none">Emergency Command</h2>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-3">Universal Kill-Switches & Global Overrides</p>
                    </div>
                </div>
                <Button onClick={handleSave} disabled={isSaving} className="h-16 px-12 bg-white text-black hover:bg-gray-100 font-black uppercase rounded-2xl shadow-xl border-b-8 border-gray-300 active:border-b-0 transition-all text-sm">
                    {isSaving ? <Loader2 className="animate-spin mr-3 w-6 h-6" /> : <ShieldCheck className="mr-3 w-6 h-6 text-emerald-600" />} PUBLISH COMMANDS
                </Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                <div className="lg:col-span-8 space-y-10">
                    <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-8 sm:p-10 border-b-[20px] border-b-red-600 text-left shadow-2xl">
                        <h4 className="text-sm font-black uppercase text-red-600 italic tracking-widest flex items-center gap-4 border-b border-white/5 pb-6 mb-10">
                             <Power className="w-5 h-5 text-red-600 animate-pulse" /> Active Kill-Switch Matrix
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                            <DangerToggle 
                                icon={Ban}
                                label="Maintenance Mode" 
                                desc="Block all public access immediately." 
                                active={settings.maintenanceMode}
                                onChange={(v: boolean) => setSettings({...settings, maintenanceMode: v})}
                            />
                            <DangerToggle 
                                icon={UserX}
                                label="Inhibit New Users" 
                                desc="Disable all new customer registration signals." 
                                active={!settings.newRegistrations}
                                onChange={(v: boolean) => setSettings({...settings, newRegistrations: !v})}
                            />
                            <DangerToggle 
                                icon={ShoppingCart}
                                label="Freeze Checkout" 
                                desc="Disable all payment & transaction nodes." 
                                active={!settings.checkoutActive}
                                onChange={(v: boolean) => setSettings({...settings, checkoutActive: !v})}
                            />
                            <DangerToggle 
                                icon={CalendarX}
                                label="Suspend Bookings" 
                                desc="Temporarily stop all appointment logic." 
                                active={!settings.bookingActive}
                                onChange={(v: boolean) => setSettings({...settings, bookingActive: !v})}
                            />
                        </div>
                    </Card>

                    <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-8 sm:p-10 border-b-[20px] text-left shadow-2xl">
                         <h4 className="text-sm font-black uppercase text-blue-500 italic tracking-widest flex items-center gap-4 border-b border-white/5 pb-6 mb-10">
                             <Globe className="w-5 h-5 text-blue-500" /> Global Public Signal
                        </h4>
                        <div className="space-y-6">
                            <div className="space-y-3">
                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-2">App Master Name</Label>
                                <Input 
                                    value={settings.appName}
                                    onChange={e => setSettings({...settings, appName: e.target.value.toUpperCase()})}
                                    className="h-16 bg-black/40 border-none rounded-2xl font-black italic uppercase text-2xl px-8 text-white shadow-inner" 
                                />
                            </div>
                            <div className="flex items-center justify-between p-6 bg-black/20 rounded-2xl border border-white/5">
                                <div className="space-y-1">
                                    <Label className="text-xs font-black uppercase italic text-white">Universal Banner Sync</Label>
                                    <p className="text-[8px] font-bold text-gray-500 uppercase tracking-widest">Broadcast message to all public screens</p>
                                </div>
                                <Switch checked={settings.isGlobalBannerActive} onCheckedChange={v => setSettings({...settings, isGlobalBannerActive: v})} />
                            </div>
                            <Input 
                                value={settings.globalBannerMessage} 
                                onChange={e => setSettings({...settings, globalBannerMessage: e.target.value})}
                                className="h-14 bg-black/40 border-2 border-white/5 rounded-xl font-bold text-xs px-6 text-emerald-400"
                                disabled={!settings.isGlobalBannerActive}
                            />
                        </div>
                    </Card>
                </div>

                <div className="lg:col-span-4 space-y-10 text-left">
                    <Card className="bg-[#0b0e14] border-4 border-black rounded-[3rem] p-10 text-white space-y-10 border-b-[15px] border-b-blue-600 relative overflow-hidden group text-center shadow-2xl">
                        <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:rotate-12 transition-transform duration-1000"><Server className="w-48 h-48" /></div>
                        <div className="text-center space-y-8 relative z-10">
                            <div className="p-6 bg-white rounded-3xl shadow-xl w-fit mx-auto transform -rotate-3 border-4 border-black/10"><RefreshCw className="w-12 h-12 text-blue-600 animate-spin" /></div>
                            <div className="space-y-2">
                                <h3 className="text-3xl font-black italic uppercase text-white leading-none">CORE V16.0</h3>
                                <Badge className="bg-emerald-600 text-white border-none px-6 h-6 font-black uppercase tracking-widest text-[8px]">MASTER SIGNAL SYNCED ✓</Badge>
                            </div>
                        </div>
                        <div className="space-y-5 relative z-10 text-left border-t border-white/5 pt-8">
                            <div className="flex justify-between items-center"><span className="text-[10px] font-bold text-gray-500 uppercase">Engine Status</span><span className="text-xs font-black text-emerald-500 italic">OPTIMIZED</span></div>
                            <div className="flex justify-between items-center"><span className="text-[10px] font-bold text-gray-500 uppercase">Neural Latency</span><span className="text-xs font-black text-blue-400 italic">14ms</span></div>
                            <div className="flex justify-between items-center"><span className="text-[10px] font-bold text-gray-500 uppercase">Registry Nodes</span><span className="text-xs font-black text-purple-400 italic">ACTIVE</span></div>
                        </div>
                    </Card>
                </div>
            </div>
        </div>
    );
}

function DangerToggle({ label, desc, active, onChange, icon: Icon }: any) {
    return (
        <div className={cn(
            "flex items-center justify-between p-6 rounded-3xl border-2 transition-all group",
            active ? "bg-red-600/5 border-red-500/20 shadow-[0_0_20px_rgba(239,68,68,0.1)]" : "bg-black/20 border-transparent hover:border-red-500/10"
        )}>
            <div className="flex items-center gap-4">
                <div className={cn("p-2 rounded-xl transition-all", active ? "bg-red-600 text-white shadow-lg scale-110" : "bg-black/40 text-gray-700")}>
                    <Icon className="w-5 h-5" />
                </div>
                <div className="space-y-0.5 text-left">
                    <span className={cn("text-xs font-black uppercase italic", active ? "text-red-500" : "text-white")}>{label}</span>
                    <p className="text-[7px] font-bold text-gray-600 uppercase tracking-widest leading-none mt-1">{desc}</p>
                </div>
            </div>
            <Switch checked={active} onCheckedChange={onChange} className="data-[state=checked]:bg-red-600" />
        </div>
    );
}