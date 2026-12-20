'use client';

import React, { useState, useEffect } from 'react';
import { useFirebase } from '@/firebase';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { 
    CreditCard, 
    Save, 
    Loader2, 
    ShieldCheck, 
    Zap, 
    Key, 
    Lock, 
    RefreshCw,
    Wallet,
    IndianRupee,
    CheckCircle2,
    X,
    QrCode,
    Smartphone,
    Globe,
    ExternalLink,
    Banknote,
    Building2,
    ShieldAlert
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';

/**
 * 🔱 SUPREME PAYMENT GATEWAY MANAGER - V1.0 🔱
 * Supports Razorpay, Cashfree, and Paytm Integration Nodes.
 */
export function GatewayManagement() {
    const { firestore } = useFirebase();
    const { toast } = useToast();
    const [isSaving, setIsSaving] = useState(false);
    
    const [config, setConfig] = useState<any>({
        razorpay: {
            enabled: true,
            keyId: '',
            keySecret: '',
            mode: 'test',
            merchantId: ''
        },
        cashfree: {
            enabled: false,
            appId: '',
            secretKey: '',
            mode: 'sandbox'
        },
        paytm: {
            enabled: false,
            merchantId: '',
            merchantKey: '',
            website: 'WEBSTAGING',
            industryType: 'Retail'
        }
    });

    useEffect(() => {
        if (!firestore) return;
        const unsub = onSnapshot(doc(firestore, 'system_config', 'gateways'), (snap) => {
            if (snap.exists()) setConfig(prev => ({ ...prev, ...snap.data() }));
        }, (error) => {
            console.error("Gateways config snapshot error:", error);
        });
        return () => unsub();
    }, [firestore]);

    const handleSave = async () => {
        if (!firestore) return;
        setIsSaving(true);
        try {
            await setDoc(doc(firestore, 'system_config', 'gateways'), {
                ...config,
                updatedAt: serverTimestamp()
            }, { merge: true });
            toast({ title: "GATEWAY PROTOCOL SYNCHRONIZED ✓" });
        } catch (e) {
            console.error("Save gateways config error:", e);
            toast({ variant: 'destructive', title: "Sync Failed" });
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="space-y-10 animate-in fade-in duration-700 pb-40 text-left">
            
            {/* HUB HEADER */}
            <div className="flex flex-col md:flex-row items-center justify-between gap-6 border-b-2 border-white/5 pb-8">
                <div className="flex items-center gap-6">
                    <div className="p-4 bg-emerald-600 rounded-3xl shadow-xl transform rotate-3 border-2 border-black/10"><CreditCard className="w-10 h-10 text-white" /></div>
                    <div>
                        <h2 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter text-white leading-none">Gateway Control Hub</h2>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-2">Global Payment Infrastructure Management</p>
                    </div>
                </div>
                <div className="flex gap-4">
                    <Button onClick={handleSave} disabled={isSaving} className="h-16 px-10 bg-[#00c853] hover:bg-green-600 text-white font-black uppercase rounded-2xl shadow-xl border-b-8 border-green-950 active:border-b-0 transition-all">
                        {isSaving ? <Loader2 className="animate-spin mr-3 w-6 h-6" /> : <Save className="mr-3 w-6 h-6" />} PUBLISH GATEWAY SYNC
                    </Button>
                </div>
            </div>

            <Tabs defaultValue="razorpay" className="w-full">
                <TabsList className="bg-[#161b22] border-4 border-black p-1 rounded-2xl h-16 mb-10 w-full lg:w-fit shadow-2xl flex-wrap">
                    <TabsTrigger value="razorpay" className="data-[state=active]:bg-blue-600 font-black uppercase text-[10px] h-full px-10 rounded-xl tracking-widest">RAZORPAY</TabsTrigger>
                    <TabsTrigger value="cashfree" className="data-[state=active]:bg-cyan-600 font-black uppercase text-[10px] h-full px-10 rounded-xl tracking-widest">CASHFREE</TabsTrigger>
                    <TabsTrigger value="paytm" className="data-[state=active]:bg-blue-800 font-black uppercase text-[10px] h-full px-10 rounded-xl tracking-widest">PAYTM</TabsTrigger>
                </TabsList>

                {/* 🔱 RAZORPAY CONFIG 🔱 */}
                <TabsContent value="razorpay" className="animate-in slide-in-from-bottom-4 duration-500">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                        <div className="lg:col-span-8 space-y-10">
                            <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-8 sm:p-12 border-b-[20px] shadow-2xl">
                                <div className="flex items-center justify-between mb-10 pb-6 border-b border-white/5">
                                    <div className="flex items-center gap-4">
                                        <div className="p-3 bg-blue-600/10 rounded-2xl"><Zap className="w-6 h-6 text-blue-500" /></div>
                                        <h3 className="text-2xl font-black italic uppercase text-white">Razorpay Node Sync</h3>
                                    </div>
                                    <Switch checked={config.razorpay.enabled} onCheckedChange={v => setConfig({...config, razorpay: {...config.razorpay, enabled: v}})} className="data-[state=checked]:bg-blue-600" />
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                                    <div className="space-y-3">
                                        <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">Key ID Identity*</Label>
                                        <Input value={config.razorpay.keyId} onChange={e => setConfig({...config, razorpay: {...config.razorpay, keyId: e.target.value}})} className="h-14 bg-black/40 border-2 border-white/5 rounded-xl font-mono text-xs text-blue-400" placeholder="rzp_live_..." />
                                    </div>
                                    <div className="space-y-3">
                                        <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">Key Secret Hash*</Label>
                                        <Input type="password" value={config.razorpay.keySecret} onChange={e => setConfig({...config, razorpay: {...config.razorpay, keySecret: e.target.value}})} className="h-14 bg-black/40 border-2 border-white/5 rounded-xl font-mono text-xs" placeholder="••••••••••••••••" />
                                    </div>
                                    <div className="space-y-3">
                                        <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">Merchant ID</Label>
                                        <Input value={config.razorpay.merchantId} onChange={e => setConfig({...config, razorpay: {...config.razorpay, merchantId: e.target.value}})} className="h-14 bg-black/40 border-2 border-white/5 rounded-xl font-mono text-xs" placeholder="M-12345" />
                                    </div>
                                    <div className="space-y-3">
                                        <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">Temporal Mode</Label>
                                        <Select value={config.razorpay.mode} onValueChange={v => setConfig({...config, razorpay: {...config.razorpay, mode: v}})}>
                                            <SelectTrigger className="h-14 bg-black/40 border-2 border-white/5 rounded-xl font-black uppercase text-xs italic"><SelectValue /></SelectTrigger>
                                            <SelectContent className="bg-[#161b22] border-4 border-black text-white">
                                                <SelectItem value="test" className="font-black uppercase text-[10px]">TEST (SANDBOX)</SelectItem>
                                                <SelectItem value="live" className="font-black uppercase text-[10px]">LIVE (PRODUCTION)</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>
                            </Card>
                        </div>
                        <div className="lg:col-span-4">
                            <GatewayOverview icon={CreditCard} label="RAZORPAY" color="text-blue-500" desc="Standard gateway for cards, UPI, and wallets." status={config.razorpay.enabled} />
                        </div>
                    </div>
                </TabsContent>

                {/* 🔱 CASHFREE CONFIG 🔱 */}
                <TabsContent value="cashfree" className="animate-in slide-in-from-bottom-4 duration-500">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                        <div className="lg:col-span-8 space-y-10">
                            <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-8 sm:p-12 border-b-[20px] shadow-2xl">
                                <div className="flex items-center justify-between mb-10 pb-6 border-b border-white/5">
                                    <div className="flex items-center gap-4">
                                        <div className="p-3 bg-cyan-600/10 rounded-2xl"><Banknote className="w-6 h-6 text-cyan-500" /></div>
                                        <h3 className="text-2xl font-black italic uppercase text-white">Cashfree Protocol Hub</h3>
                                    </div>
                                    <Switch checked={config.cashfree.enabled} onCheckedChange={v => setConfig({...config, cashfree: {...config.cashfree, enabled: v}})} className="data-[state=checked]:bg-cyan-600" />
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                                    <div className="space-y-3">
                                        <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">Application ID*</Label>
                                        <Input value={config.cashfree.appId} onChange={e => setConfig({...config, cashfree: {...config.cashfree, appId: e.target.value}})} className="h-14 bg-black/40 border-2 border-white/5 rounded-xl font-mono text-xs text-cyan-400" placeholder="CF_APP_..." />
                                    </div>
                                    <div className="space-y-3">
                                        <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">Secret Identity*</Label>
                                        <Input type="password" value={config.cashfree.secretKey} onChange={e => setConfig({...config, cashfree: {...config.cashfree, secretKey: e.target.value}})} className="h-14 bg-black/40 border-2 border-white/5 rounded-xl font-mono text-xs" placeholder="••••••••••••••••" />
                                    </div>
                                    <div className="space-y-3">
                                        <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">Neural Mode</Label>
                                        <Select value={config.cashfree.mode} onValueChange={v => setConfig({...config, cashfree: {...config.cashfree, mode: v}})}>
                                            <SelectTrigger className="h-14 bg-black/40 border-2 border-white/5 rounded-xl font-black uppercase text-xs italic"><SelectValue /></SelectTrigger>
                                            <SelectContent className="bg-[#161b22] border-4 border-black text-white">
                                                <SelectItem value="sandbox" className="font-black uppercase text-[10px]">SANDBOX HUB</SelectItem>
                                                <SelectItem value="production" className="font-black uppercase text-[10px]">PRODUCTION NODE</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>
                            </Card>
                        </div>
                        <div className="lg:col-span-4">
                            <GatewayOverview icon={Banknote} label="CASHFREE" color="text-cyan-500" desc="Native support for settlements and bulk payouts." status={config.cashfree.enabled} />
                        </div>
                    </div>
                </TabsContent>

                {/* 🔱 PAYTM CONFIG 🔱 */}
                <TabsContent value="paytm" className="animate-in slide-in-from-bottom-4 duration-500">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                        <div className="lg:col-span-8 space-y-10">
                            <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-8 sm:p-12 border-b-[20px] shadow-2xl">
                                <div className="flex items-center justify-between mb-10 pb-6 border-b border-white/5">
                                    <div className="flex items-center gap-4">
                                        <div className="p-3 bg-blue-800/10 rounded-2xl"><QrCode className="w-6 h-6 text-blue-800" /></div>
                                        <h3 className="text-2xl font-black italic uppercase text-white">Paytm Payment Node</h3>
                                    </div>
                                    <Switch checked={config.paytm.enabled} onCheckedChange={v => setConfig({...config, paytm: {...config.paytm, enabled: v}})} className="data-[state=checked]:bg-blue-800" />
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                                    <div className="space-y-3">
                                        <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">Merchant Identity (MID)*</Label>
                                        <Input value={config.paytm.merchantId} onChange={e => setConfig({...config, paytm: {...config.paytm, merchantId: e.target.value}})} className="h-14 bg-black/40 border-2 border-white/5 rounded-xl font-mono text-xs text-blue-600" />
                                    </div>
                                    <div className="space-y-3">
                                        <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">Merchant Key Node*</Label>
                                        <Input type="password" value={config.paytm.merchantKey} onChange={e => setConfig({...config, paytm: {...config.paytm, merchantKey: e.target.value}})} className="h-14 bg-black/40 border-2 border-white/5 rounded-xl font-mono text-xs" />
                                    </div>
                                    <div className="space-y-3">
                                        <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">Website Protocol</Label>
                                        <Input value={config.paytm.website} onChange={e => setConfig({...config, paytm: {...config.paytm, website: e.target.value}})} className="h-14 bg-black/40 border-2 border-white/5 rounded-xl font-black text-xs italic" />
                                    </div>
                                    <div className="space-y-3">
                                        <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">Industry Logic</Label>
                                        <Input value={config.paytm.industryType} onChange={e => setConfig({...config, paytm: {...config.paytm, industryType: e.target.value}})} className="h-14 bg-black/40 border-2 border-white/5 rounded-xl font-black text-xs italic" />
                                    </div>
                                </div>
                            </Card>
                        </div>
                        <div className="lg:col-span-4">
                            <GatewayOverview icon={QrCode} label="PAYTM" color="text-blue-800" desc="Massive Indian user base with QR and wallet sync." status={config.paytm.enabled} />
                        </div>
                    </div>
                </TabsContent>
            </Tabs>

            <div className="text-center opacity-30 pt-10">
                <p className="text-[8px] font-black uppercase tracking-[1em] italic text-gray-500">SUPREME UNIVERSAL GATEWAY HUB • V17.0 PRO • AES-256 ENCRYPTED</p>
            </div>
        </div>
    );
}

function GatewayOverview({ icon: Icon, label, color, desc, status }: any) {
    return (
        <Card className="bg-[#0b0e14] border-4 border-black rounded-[2.5rem] p-10 text-white relative overflow-hidden group border-b-[15px] shadow-2xl h-full flex flex-col justify-center text-center space-y-8">
            <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:rotate-12 transition-transform duration-1000"><Icon className="w-48 h-48" /></div>
            <div className={cn("p-6 rounded-3xl mx-auto shadow-2xl border-4 border-white/10 group-hover:scale-110 transition-transform", color.replace('text-', 'bg-').concat('/10'))}>
                <Icon className={cn("w-12 h-12", color)} />
            </div>
            <div className="space-y-3 relative z-10">
                <h4 className="text-3xl font-black italic uppercase tracking-tighter leading-none">{label}</h4>
                <p className="text-[9px] font-bold text-gray-500 uppercase tracking-widest leading-relaxed max-w-[200px] mx-auto">{desc}</p>
            </div>
            <Badge className={cn("mx-auto h-8 px-8 font-black uppercase text-[10px] tracking-widest border-none shadow-xl", status ? 'bg-emerald-600' : 'bg-red-600')}>
                {status ? 'NODE ACTIVE ✓' : 'NODE LOCKED'}
            </Badge>
        </Card>
    );
}
