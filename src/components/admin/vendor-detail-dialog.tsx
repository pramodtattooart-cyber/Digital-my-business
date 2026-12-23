'use client';

import React, { useState, useEffect } from 'react';
import { 
    Dialog, 
    DialogContent, 
    DialogHeader, 
    DialogTitle,
    DialogDescription,
    DialogFooter,
    DialogClose
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
    Store, 
    User, 
    Smartphone, 
    Mail, 
    MapPin, 
    Zap, 
    ShieldCheck, 
    CreditCard, 
    Activity, 
    Lock,
    X,
    Clock,
    LayoutGrid,
    Briefcase,
    Save,
    Camera,
    Upload,
    Loader2,
    Palette,
    ImageIcon,
    Tag,
    Globe,
    FileText,
    Fingerprint,
    Rocket,
    Settings,
    IndianRupee,
    Wallet,
    Trash2,
    CheckCircle2
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Card } from '@/components/ui/card';
import { useFirebase } from '@/firebase';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { syncVendorProfileClient } from '@/lib/referral-client';
import { useToast } from '@/hooks/use-toast';
import { Textarea } from '@/components/ui/textarea';
import Image from 'next/image';

const ALL_APP_TOOLS = [
    'My Catalogue', 'Bill Book', 'Chat', 'My Wallet', 'Consultation', 'Appointments', 
    'Service Book', 'Supreme AI Assistant', 'Catalog', 'Promotion Hub', 'Client Book', 
    'Daily Report', 'Finance', 'Job House', 'AI Design Studio', 
    'Digital Album', 'Multi Social Media Post', 'Diary / Notes', 'Tasks', 'Calculator', 
    'Watch', 'My Vault', 'Staff Management', 'AI Visual Counter'
];

/**
 * 🔱 VENDOR MASTER CONTROL DIALOG - V50.5 PRO
 * Full profile management including branding, permissions, and financials.
 */
export function VendorManagementDialog({ isOpen, onOpenChange, vendor }: any) {
    const { firestore, auth } = useFirebase();
    const { toast } = useToast();
    const [isSaving, setIsSaving] = useState(false);
    const [localData, setLocalData] = useState<any>(null);

    useEffect(() => {
        if (vendor) {
            setLocalData({ ...vendor });
        }
    }, [vendor]);

    if (!localData) return null;

    const handleSave = async () => {
        if (!firestore) return;
        setIsSaving(true);
        try {
            await updateDoc(doc(firestore, 'users', localData.id), {
                ...localData,
                updatedAt: serverTimestamp()
            });

            // Sync vendor profile, verification, and subscription changes if referred by an agent
            const refId = localData.agentReferralId || localData.referralId || '';
            if (refId && auth?.currentUser) {
                const prevSub = vendor?.subscription || {};
                const nextSub = localData.subscription || {};
                const subChanged =
                    prevSub.status !== nextSub.status ||
                    prevSub.planName !== nextSub.planName ||
                    Number(prevSub.amount || 0) !== Number(nextSub.amount || 0);
                const statusChanged =
                    vendor?.businessDetails?.accountStatus !== localData.businessDetails?.accountStatus;

                const eventType = subChanged
                    ? 'subscription_updated'
                    : statusChanged
                    ? 'vendor_status_changed'
                    : 'profile_updated';

                const rawSubStatus = String(nextSub.status || '').toUpperCase();
                const isPaidActive = rawSubStatus === 'ACTIVE';

                await syncVendorProfileClient(auth.currentUser, {
                    externalVendorId: localData.uid || localData.id,
                    referralId: refId,
                    eventType,
                    vendorName: localData.displayName || localData.businessDetails?.ownerName || '',
                    shopName: localData.businessDetails?.name || '',
                    mobile: localData.phoneNumber || localData.businessDetails?.phone || '',
                    email: localData.email || '',
                    category: localData.businessDetails?.businessType || localData.businessDetails?.category || '',
                    address: localData.businessDetails?.address || '',
                    city: localData.businessDetails?.city || '',
                    state: localData.businessDetails?.state || '',
                    pincode: localData.businessDetails?.pincode || '',
                    gst: localData.businessDetails?.gstin || '',
                    pan: localData.businessDetails?.pan || '',
                    website: localData.businessDetails?.website || '',
                    hasSubscription: isPaidActive,
                    subscriptionStatus: isPaidActive
                        ? 'subscribed'
                        : rawSubStatus === 'EXPIRED'
                        ? 'expired'
                        : rawSubStatus === 'CANCELLED'
                        ? 'cancelled'
                        : rawSubStatus === 'TRIAL'
                        ? 'trial'
                        : 'without_subscription',
                    subscriptionPlan: nextSub.planName || (isPaidActive ? 'Pro' : 'Free'),
                    subscriptionAmount: Number(nextSub.amount || 0),
                    paymentStatus: isPaidActive ? 'paid' : 'unpaid',
                    subscriptionStartDate: nextSub.startDate || '',
                    subscriptionExpiryDate: nextSub.expiryDate || '',
                    verificationStatus:
                        localData.businessDetails?.accountStatus === 'active'
                            ? 'Verified'
                            : localData.businessDetails?.accountStatus === 'suspended'
                            ? 'Rejected'
                            : 'Pending',
                });
            }

            toast({ title: "MASTER PROTOCOL SYNCHRONIZED ✓", description: "Vendor node state updated globally." });
            onOpenChange(false);
        } catch (e) {
            console.error("Save vendor details error:", e);
            toast({ variant: 'destructive', title: "Sync Failed", description: "Could not establish a stable link to the database." });
        } finally {
            setIsSaving(false);
        }
    };

    const updateNestedField = (path: string, value: any) => {
        const keys = path.split('.');
        setLocalData((prev: any) => {
            const next = { ...prev };
            let current = next;
            for (let i = 0; i < keys.length - 1; i++) {
                if (!current[keys[i]]) current[keys[i]] = {};
                current[keys[i]] = { ...current[keys[i]] };
                current = current[keys[i]];
            }
            current[keys[keys.length - 1]] = value;
            return next;
        });
    };

    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-[95vw] lg:max-w-7xl h-[92vh] bg-white dark:bg-[#0b0e14] border-none p-0 overflow-hidden rounded-[3rem] shadow-2xl flex flex-col m-2 transition-colors duration-500">
                <DialogHeader className="p-8 bg-slate-900 border-b-8 border-blue-600 flex flex-row items-center justify-between shrink-0 relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-10 opacity-5 pointer-events-none rotate-12"><Zap className="w-64 h-64 text-blue-500" /></div>
                    <div className="flex items-center gap-6 relative z-10">
                        <div className="w-20 h-20 rounded-3xl bg-white border-4 border-white shadow-2xl flex items-center justify-center overflow-hidden shrink-0 group">
                            {localData.businessDetails?.logo ? (
                                <img src={localData.businessDetails.logo} className="object-contain p-2 group-hover:scale-110 transition-transform" alt="logo" />
                            ) : (
                                <Store className="w-10 h-10 text-slate-200" />
                            )}
                        </div>
                        <div className="text-left space-y-1">
                            <div className="flex flex-wrap items-center gap-3">
                                <DialogTitle className="text-3xl font-black italic uppercase tracking-tighter text-white">{localData.businessDetails?.name || 'VEND_NODE'}</DialogTitle>
                                <Badge className="bg-emerald-500 text-white border-none font-black text-[10px] uppercase px-4 h-6 rounded-lg shadow-lg animate-pulse">ACTIVE NODE</Badge>
                                {localData.agentReferralId && (
                                    <Badge className="bg-indigo-500 text-white border-none font-black text-[11px] uppercase px-3 h-6 rounded-lg shadow-lg">
                                        AGENT REF: {localData.agentReferralId}
                                    </Badge>
                                )}
                            </div>
                            <DialogDescription className="text-[11px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-3">
                                <Fingerprint className="w-3 h-3 text-blue-500" /> NODE_ID: {localData.id} • MASTER SYNC V50.5
                            </DialogDescription>
                        </div>
                    </div>
                    <div className="flex items-center gap-3 z-10">
                        <Button onClick={handleSave} disabled={isSaving} className="h-14 px-8 bg-[#00c853] hover:bg-green-600 text-white font-black uppercase rounded-2xl shadow-xl border-b-8 border-green-950 active:border-b-0 transition-all">
                             {isSaving ? <Loader2 className="animate-spin mr-2" /> : <Save className="mr-2" />} SAVE MASTER SYNC
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => onOpenChange(false)} className="h-12 w-12 bg-white/10 rounded-2xl shadow-sm border border-white/5 hover:bg-red-500 text-white transition-all"><X className="w-6 h-6"/></Button>
                    </div>
                </DialogHeader>

                <Tabs defaultValue="overview" className="flex-1 flex overflow-hidden">
                    <TabsList className="w-72 border-r border-black/5 dark:border-white/5 bg-gray-50 dark:bg-[#161b22]/40 p-6 flex flex-col gap-2 shrink-0 h-full justify-start rounded-none">
                        <TabTrigger value="overview" icon={LayoutGrid} label="Full Profile" color="data-[state=active]:text-blue-600" />
                        <TabTrigger value="branding" icon={Palette} label="Visual Branding" color="data-[state=active]:text-pink-600" />
                        <TabTrigger value="permissions" icon={ShieldCheck} label="Module Access" color="data-[state=active]:text-orange-500" />
                        <TabTrigger value="financials" icon={Wallet} label="Wallet & Payouts" color="data-[state=active]:text-emerald-600" />
                        <TabTrigger value="subscription" icon={Zap} label="Subscription" color="data-[state=active]:text-purple-600" />
                    </TabsList>

                    <div className="flex-1 bg-white dark:bg-[#0d1117] overflow-hidden relative">
                        <ScrollArea className="h-full">
                            <div className="p-8 sm:p-14 space-y-12 pb-40">
                                
                                {/* --- OVERVIEW: IDENTITY & LOCATION --- */}
                                <TabsContent value="overview" className="space-y-12 animate-in fade-in duration-500 m-0">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-10 text-left">
                                        <div className="space-y-6">
                                            <SectionHeader icon={Briefcase} title="Core Identity" color="text-blue-500" />
                                            <div className="space-y-4">
                                                <div className="space-y-2">
                                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Business Brand Name*</Label>
                                                    <Input value={localData.businessDetails?.name || ''} onChange={e => updateNestedField('businessDetails.name', e.target.value.toUpperCase())} className="h-14 bg-black/5 dark:bg-black/40 border-2 border-black/5 rounded-2xl font-black italic uppercase text-lg px-6 text-foreground" />
                                                </div>
                                                <div className="space-y-2">
                                                    <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">Owner Full Name</Label>
                                                    <Input value={localData.businessDetails?.ownerName || ''} onChange={e => updateNestedField('businessDetails.ownerName', e.target.value.toUpperCase())} className="h-14 bg-black/5 dark:bg-black/40 border-2 border-black/5 rounded-2xl font-black italic text-lg px-6 text-foreground" />
                                                </div>
                                                <div className="space-y-2">
                                                    <Label className="text-[11px] font-black uppercase text-indigo-600 tracking-widest ml-1">Linked Agent Refer ID</Label>
                                                    <Input
                                                        value={localData.agentReferralId || ''}
                                                        onChange={e => setLocalData({ ...localData, agentReferralId: e.target.value.trim().toUpperCase() })}
                                                        placeholder="e.g. REF-AGENT01"
                                                        className="h-14 bg-indigo-50/70 dark:bg-indigo-950/30 border-2 border-indigo-200 rounded-2xl font-black uppercase text-lg px-6 text-indigo-900 dark:text-indigo-200"
                                                    />
                                                </div>
                                            </div>
                                        </div>

                                        <div className="space-y-6">
                                            <SectionHeader icon={Smartphone} title="Digital Signal Nodes" color="text-emerald-500" />
                                            <div className="space-y-4">
                                                <div className="space-y-2">
                                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Mobile Line*</Label>
                                                    <Input value={localData.businessDetails?.phone || ''} onChange={e => updateNestedField('businessDetails.phone', e.target.value)} className="h-14 bg-black/5 dark:bg-black/40 border-2 border-black/5 rounded-2xl font-black text-lg tracking-[0.2em] px-6 text-foreground" />
                                                </div>
                                                <div className="space-y-2">
                                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Registered Email</Label>
                                                    <Input value={localData.email || ''} onChange={e => setLocalData({...localData, email: e.target.value})} className="h-14 bg-black/5 dark:bg-black/40 border-2 border-black/5 rounded-2xl font-bold text-xs px-6 text-foreground" />
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="space-y-6 text-left">
                                        <SectionHeader icon={MapPin} title="Spatial Hub (Location)" color="text-red-500" />
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">City Hub</Label>
                                                <Input value={localData.businessDetails?.city || ''} onChange={e => updateNestedField('businessDetails.city', e.target.value.toUpperCase())} className="h-12 bg-black/5 dark:bg-black/40 border-none rounded-xl px-6 font-black italic uppercase text-sm" />
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">State Node</Label>
                                                <Input value={localData.businessDetails?.state || ''} onChange={e => updateNestedField('businessDetails.state', e.target.value.toUpperCase())} className="h-12 bg-black/5 dark:bg-black/40 border-none rounded-xl px-6 font-black italic uppercase text-sm" />
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Full Physical Coordinates</Label>
                                            <Textarea value={localData.businessDetails?.address || ''} onChange={e => updateNestedField('businessDetails.address', e.target.value)} className="min-h-[100px] bg-black/5 dark:bg-black/40 border-2 border-black/5 rounded-3xl p-6 font-bold text-xs italic text-foreground" placeholder="Enter full physical address..." />
                                        </div>
                                    </div>
                                </TabsContent>

                                {/* --- BRANDING: LOGO & POSTER EDITOR --- */}
                                <TabsContent value="branding" className="space-y-12 animate-in slide-in-from-right-5 duration-500 m-0">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                                        <Card className="bg-black/5 dark:bg-black/20 border-4 border-dashed border-black/10 rounded-[3rem] p-8 space-y-6 text-left">
                                            <SectionHeader icon={ImageIcon} title="Official Hub Logo" color="text-pink-500" />
                                            <div className="relative aspect-square w-48 mx-auto rounded-3xl overflow-hidden border-4 border-white shadow-2xl bg-white group cursor-pointer">
                                                {localData.businessDetails?.logo ? (
                                                    <Image src={localData.businessDetails.logo} alt="L" fill className="object-contain p-4" unoptimized />
                                                ) : (
                                                    <div className="flex flex-col items-center justify-center h-full opacity-20"><Camera className="w-12 h-12" /></div>
                                                )}
                                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all">
                                                    <Upload className="text-white w-8 h-8" />
                                                </div>
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="text-[9px] font-black text-gray-500 uppercase">Logo Signal Source (URL/DataURI)</Label>
                                                <Input value={localData.businessDetails?.logo || ''} onChange={e => updateNestedField('businessDetails.logo', e.target.value)} className="h-11 font-mono text-[9px] bg-white dark:bg-black border-none rounded-xl text-pink-500" />
                                            </div>
                                        </Card>

                                        <Card className="bg-black/5 dark:bg-black/20 border-4 border-dashed border-black/10 rounded-[3rem] p-8 space-y-6 text-left">
                                            <SectionHeader icon={ImageIcon} title="Master Poster (Banner)" color="text-blue-500" />
                                            <div className="relative aspect-video w-full rounded-3xl overflow-hidden border-4 border-white shadow-2xl bg-white group cursor-pointer">
                                                {localData.businessDetails?.banner ? (
                                                    <Image src={localData.businessDetails.banner} alt="B" fill className="object-cover" unoptimized />
                                                ) : (
                                                    <div className="flex flex-col items-center justify-center h-full opacity-20"><Camera className="w-12 h-12" /></div>
                                                )}
                                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-10 flex items-center justify-center transition-all">
                                                    <Upload className="text-white w-8 h-8" />
                                                </div>
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="text-[9px] font-black text-gray-500 uppercase">Poster Signal Source (URL/DataURI)</Label>
                                                <Input value={localData.businessDetails?.banner || ''} onChange={e => updateNestedField('businessDetails.banner', e.target.value)} className="h-11 font-mono text-[9px] bg-white dark:bg-black border-none rounded-xl text-blue-500" />
                                            </div>
                                        </Card>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-10 text-left">
                                        <div className="space-y-4">
                                            <SectionHeader icon={Palette} title="Brand Color Hue" color="text-orange-500" />
                                            <div className="flex gap-6 p-6 bg-black/5 dark:bg-black/40 rounded-2xl border-2 border-black/5 items-center">
                                                <div className="flex-1 space-y-2">
                                                    <Label className="text-[10px] font-black text-gray-500 uppercase">Primary Theme Color</Label>
                                                    <div className="flex gap-3 items-center">
                                                        <Input type="color" value={localData.businessDetails?.themeColor || '#FF8C00'} onChange={e => updateNestedField('businessDetails.themeColor', e.target.value)} className="w-12 h-12 p-1 bg-transparent border-none cursor-pointer" />
                                                        <Input value={localData.businessDetails?.themeColor || '#FF8C00'} onChange={e => updateNestedField('businessDetails.themeColor', e.target.value)} className="h-10 font-mono text-xs uppercase" />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="space-y-4">
                                            <SectionHeader icon={Tag} title="Studio Narrative" color="text-purple-500" />
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black uppercase text-gray-500">Official Tagline Node</Label>
                                                <Input value={localData.businessDetails?.tagline || ''} onChange={e => updateNestedField('businessDetails.tagline', e.target.value.toUpperCase())} className="h-14 font-black italic uppercase text-sm px-6 bg-black/5 dark:bg-black/40 border-none rounded-xl" placeholder="THE ULTIMATE STUDIO EXPERIENCE" />
                                            </div>
                                        </div>
                                    </div>
                                </TabsContent>

                                {/* --- PERMISSIONS: MODULE LOCKS --- */}
                                <TabsContent value="permissions" className="space-y-10 animate-in slide-in-from-bottom-5 duration-500 m-0">
                                    <Card className="p-8 bg-orange-600/5 rounded-[3rem] border-4 border-dashed border-orange-500/20 flex flex-col md:flex-row items-center gap-10 shadow-inner text-left">
                                        <div className="p-6 bg-orange-600 rounded-[2rem] shadow-2xl transform -rotate-3 border-2 border-white/20"><ShieldCheck className="w-12 h-12 text-white" /></div>
                                        <div className="space-y-2">
                                            <h4 className="text-2xl font-black italic uppercase text-foreground leading-none">Universal Module Control</h4>
                                            <p className="text-xs font-bold text-gray-500 uppercase tracking-widest leading-relaxed">
                                                Master Override: Disable specific modules for this vendor across all devices instantly.
                                            </p>
                                        </div>
                                    </Card>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                                        {ALL_APP_TOOLS.map(label => {
                                            const isLocked = localData.softwareLocks?.[label] === false;
                                            return (
                                                <div key={label} className={cn(
                                                    "p-6 rounded-[2rem] border-2 transition-all flex items-center justify-between group",
                                                    isLocked ? "bg-red-500/5 border-red-500/20" : "bg-black/5 dark:bg-black/40 border-transparent hover:border-blue-500/20 shadow-md"
                                                )}>
                                                    <div className="flex flex-col text-left overflow-hidden">
                                                        <span className="text-[11px] font-black uppercase italic text-foreground tracking-tight truncate">{label}</span>
                                                        <span className={cn("text-[7px] font-black uppercase mt-1", isLocked ? "text-red-500" : "text-emerald-500")}>
                                                            {isLocked ? 'SIGNAL LOCKED' : 'MODULE ACTIVE ✓'}
                                                        </span>
                                                    </div>
                                                    <Switch 
                                                        checked={!isLocked} 
                                                        onCheckedChange={(v) => {
                                                            updateNestedField(`softwareLocks.${label}`, v);
                                                        }}
                                                        className="data-[state=checked]:bg-emerald-600 data-[state=unchecked]:bg-red-600"
                                                    />
                                                </div>
                                            );
                                        })}
                                    </div>
                                </TabsContent>

                                {/* --- FINANCIALS: WALLET & GATEWAYS --- */}
                                <TabsContent value="financials" className="space-y-12 animate-in fade-in duration-500 m-0">
                                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 text-left">
                                        <div className="space-y-10">
                                            <div className="space-y-6">
                                                <SectionHeader icon={CreditCard} title="Gateway Protocol Hub" color="text-blue-500" />
                                                <div className="space-y-6">
                                                    <div className="space-y-2">
                                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Razorpay LIVE Key</Label>
                                                        <Input type="password" value={localData.businessDetails?.razorpayKey || ''} onChange={e => updateNestedField('businessDetails.razorpayKey', e.target.value)} className="h-14 bg-black/5 dark:bg-black/40 border-none rounded-2xl font-mono text-xs px-6 text-blue-500 shadow-inner" placeholder="rzp_live_..." />
                                                    </div>
                                                    <div className="space-y-2">
                                                        <Label className="text-[10px] font-black uppercase text-[#e91e63] tracking-widest ml-1">Official VPA (UPI ID)</Label>
                                                        <Input value={localData.businessDetails?.upiId || ''} onChange={e => updateNestedField('businessDetails.upiId', e.target.value)} className="h-14 bg-pink-600/5 border-2 border-pink-500/20 rounded-2xl font-black italic text-[#e91e63] text-xl px-6 text-center" placeholder="username@bank" />
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="space-y-6">
                                                <SectionHeader icon={ShieldCheck} title="GST Calibration" color="text-emerald-500" />
                                                <div className="grid grid-cols-2 gap-4">
                                                    <div className="space-y-2">
                                                        <Label className="text-[9px] font-black uppercase text-gray-400">GSTIN NODE</Label>
                                                        <Input value={localData.businessDetails?.gstin || ''} onChange={e => updateNestedField('businessDetails.gstin', e.target.value.toUpperCase())} className="h-12 bg-black/5 dark:bg-black/40 border-none rounded-xl px-4 font-mono text-xs" />
                                                    </div>
                                                    <div className="flex items-center justify-between p-4 bg-black/5 dark:bg-black/40 rounded-xl mt-4">
                                                        <Label className="text-[9px] font-black uppercase text-gray-500">ENABLE GST</Label>
                                                        <Switch checked={localData.businessDetails?.tax?.enabled} onCheckedChange={v => updateNestedField('businessDetails.tax.enabled', v)} />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="space-y-8">
                                            <SectionHeader icon={Wallet} title="Capital Magnitude Control" color="text-emerald-500" />
                                            <Card className="bg-[#00c853]/5 border-[4px] border-black rounded-[3rem] p-10 text-center space-y-8 group overflow-hidden border-b-[20px] border-[#00c853]">
                                                <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:rotate-12 transition-transform duration-1000"><IndianRupee className="w-32 h-32 text-emerald-500" /></div>
                                                <div className="space-y-1 relative z-10">
                                                    <p className="text-[10px] font-black text-gray-500 uppercase tracking-[0.4em]">CURRENT SETTLEMENT POOL</p>
                                                    <h3 className="text-7xl font-black italic text-[#00c853] drop-shadow-2xl">₹{localData.wallet || 0}</h3>
                                                </div>
                                                <div className="space-y-4 relative z-10 pt-6 border-t border-black/5">
                                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest">Update Ledger Magnitude</Label>
                                                    <div className="flex gap-4">
                                                        <Input type="number" placeholder="Magnitude to add/sub" className="h-14 bg-white dark:bg-black border-4 border-black rounded-2xl font-black text-2xl text-center shadow-xl" onBlur={(e) => {
                                                            const val = Number(e.target.value);
                                                            if (val !== 0) setLocalData({...localData, wallet: (localData.wallet || 0) + val});
                                                            e.target.value = '';
                                                        }} />
                                                    </div>
                                                    <p className="text-[8px] font-bold text-gray-400 uppercase italic">Changes apply instantly to vendor hub wallet.</p>
                                                </div>
                                            </Card>
                                        </div>
                                    </div>
                                </TabsContent>
                            </div>
                        </ScrollArea>
                    </div>
                </Tabs>

                <DialogFooter className="p-8 bg-slate-900 border-t-8 border-blue-600 flex flex-row items-center justify-between gap-6 shrink-0 shadow-2xl relative z-50">
                    <div className="flex gap-4">
                        <DialogClose asChild><Button variant="ghost" className="h-16 px-10 font-black uppercase text-[10px] tracking-widest text-gray-500 hover:text-white">ABORT OPERATION</Button></DialogClose>
                        <Button variant="destructive" className="h-16 px-10 bg-red-600 text-white font-black uppercase text-[10px] tracking-widest rounded-2xl shadow-xl border-b-8 border-red-950 active:border-b-0 active:translate-y-2 transition-all">SUSPEND NODE</Button>
                    </div>
                    <Button onClick={handleSave} disabled={isSaving} className="flex-1 h-16 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase tracking-[0.3em] text-sm rounded-2xl shadow-xl border-b-8 border-blue-950 active:border-b-0 active:translate-y-2 transition-all group overflow-hidden">
                        <div className="absolute inset-0 bg-white/10 -translate-x-full group-hover:animate-shimmer pointer-events-none"></div>
                        {isSaving ? <Loader2 className="animate-spin mr-3 w-6 h-6" /> : <ShieldCheck className="mr-3 w-6 h-6" />} COMMIT MASTER PROTOCOL
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

function TabTrigger({ value, icon: Icon, label, color }: any) {
    return (
        <TabsTrigger value={value} className={cn(
            "w-full flex items-center gap-4 px-6 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all",
            "data-[state=active]:bg-white dark:data-[state=active]:bg-[#0d1117] data-[state=active]:shadow-2xl data-[state=active]:scale-[1.05] border-2 border-transparent data-[state=active]:border-black/5 dark:data-[state=active]:border-white/5",
            "hover:bg-black/5 dark:hover:bg-white/5",
            color
        )}>
            <Icon className="w-5 h-5 shrink-0" /> {label}
        </TabsTrigger>
    );
}

function SectionHeader({ icon: Icon, title, color }: any) {
    return (
        <div className="flex items-center gap-3 border-b-2 border-black/5 dark:border-white/5 pb-3">
            <Icon className={cn("w-5 h-5", color)} />
            <h4 className="font-black uppercase italic text-sm text-foreground tracking-tight">{title}</h4>
        </div>
    );
}
