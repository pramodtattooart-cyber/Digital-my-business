'use client';

import React, { useState } from 'react';
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { collection, doc, addDoc, updateDoc, deleteDoc, serverTimestamp, query, orderBy } from 'firebase/firestore';
import { 
    Gem, 
    Plus, 
    Search, 
    Edit, 
    Trash2, 
    Loader2, 
    CheckCircle2, 
    X,
    Save,
    Crown,
    Zap,
    Clock,
    ShieldCheck,
    LayoutGrid,
    IndianRupee,
    FileText,
    History,
    Sparkles,
    Settings,
    Palette,
    Eye,
    Globe,
    Smartphone,
    Monitor,
    MousePointer2,
    Layers,
    Move
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const planCategories = ['General', 'Business', 'Creator', 'Enterprise', 'Special Offer'];
const visibilityNodes = ['Public', 'Hidden (Direct Link Only)', 'Internal (Admin Only)'];

export function PlanManagement() {
    const { firestore } = useFirebase();
    const { toast } = useToast();
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [editingPlan, setEditingPlan] = useState<any>(null);

    // --- DATA SYNC ---
    const plansRef = useMemoFirebase(() => {
        if (!firestore) return null;
        return query(collection(firestore, 'subscription_plans'), orderBy('price', 'asc'));
    }, [firestore]);

    const { data: plans, isLoading } = useCollection<any>(plansRef);

    const initialFormState = {
        name: '',
        category: 'Business',
        price: 0,
        offerPrice: 0,
        durationDays: 30,
        isRecurring: true,
        isTrial: false,
        badge: 'POPULAR',
        badgeColor: '#3b82f6',
        themeColor: '#FF8C00',
        features: [] as string[],
        storageLimit: '5 GB',
        isActive: true,
        visibility: 'Public',
        supportLevel: 'Standard'
    };

    const [form, setForm] = useState(initialFormState);
    const [featureInput, setFeatureInput] = useState('');

    const handleEdit = (plan: any) => {
        setEditingPlan(plan);
        setForm({ ...plan });
        setIsDialogOpen(true);
    };

    const handleSave = async () => {
        if (!firestore) return;
        setIsSaving(true);
        const payload = {
            ...form,
            price: Number(form.price),
            offerPrice: Number(form.offerPrice),
            durationDays: Number(form.durationDays),
            updatedAt: serverTimestamp(),
        };

        try {
            if (editingPlan) {
                await updateDoc(doc(firestore, 'subscription_plans', editingPlan.id), payload);
                toast({ title: "PLAN SYNCED ✓", description: "Tier updated in global matrix." });
            } else {
                await addDoc(collection(firestore, 'subscription_plans'), {
                    ...payload,
                    createdAt: serverTimestamp()
                });
                toast({ title: "NEW TIER ESTABLISHED ✓", description: "Signal added to network." });
            }
            setIsDialogOpen(false);
            setForm(initialFormState);
        } catch (e) {
            console.error("Save subscription plan error:", e);
            toast({ variant: 'destructive', title: "Sync Failed" });
        } finally {
            setIsSaving(false);
        }
    };

    const addFeature = () => {
        if (!featureInput.trim()) return;
        setForm({ ...form, features: [...form.features, featureInput.trim()] });
        setFeatureInput('');
    };

    const removeFeature = (idx: number) => {
        setForm({ ...form, features: form.features.filter((_, i) => i !== idx) });
    };

    const handlePurge = async (id: string) => {
        if (!firestore) return;
        if (!confirm("Confirm permanent purge of this tier? This cannot be undone.")) return;
        try {
            await deleteDoc(doc(firestore, 'subscription_plans', id));
            toast({ title: "TIER PURGED", variant: 'destructive' });
        } catch (e) {
            console.error("Purge subscription plan error:", e);
            toast({ variant: 'destructive', title: "Purge Failed" });
        }
    };

    return (
        <div className="space-y-12 animate-in fade-in duration-700 pb-20 text-left">
            
            {/* 🔱 HEADER PROTOCOL 🔱 */}
            <div className="flex flex-col md:flex-row items-center justify-between gap-8 border-b-2 border-white/5 pb-10">
                <div className="flex items-center gap-6">
                    <div className="p-5 bg-blue-600 rounded-3xl shadow-xl transform rotate-3 border-2 border-black/10">
                        <Crown className="w-12 h-12 text-white" />
                    </div>
                    <div className="text-left">
                        <h2 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter text-white leading-none">Subscription Master</h2>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-3 italic">Managing Tier Infrastructure & Revenue Nodes</p>
                    </div>
                </div>
                <Button 
                    onClick={() => { setEditingPlan(null); setForm(initialFormState); setIsDialogOpen(true); }} 
                    className="h-16 px-10 bg-[#FF8C00] hover:bg-orange-600 text-black font-black uppercase text-xs rounded-2xl shadow-[0_15px_40px_rgba(255,140,0,0.3)] border-b-8 border-orange-950 active:border-b-0 active:translate-y-2 transition-all"
                >
                    <Plus className="mr-3 w-6 h-6" /> CREATE ADVANCED TIER
                </Button>
            </div>

            {/* 🔱 GRID DISPLAY 🔱 */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
                {isLoading ? (
                    Array(3).fill(0).map((_, i) => <div key={i} className="h-[450px] bg-white/5 animate-pulse rounded-[3rem]"></div>)
                ) : plans?.map(plan => (
                    <Card key={plan.id} className="bg-[#161b22] border-4 border-black rounded-[3rem] overflow-hidden group hover:border-blue-500 transition-all border-b-[20px] shadow-2xl relative flex flex-col active:translate-x-0.5 active:translate-y-0.5 active:shadow-none text-left">
                        <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:rotate-12 transition-transform duration-1000"><Zap className="w-40 h-40 text-blue-500" /></div>
                        
                        <CardHeader className="p-8 sm:p-10 border-b border-white/5 bg-black/20 flex flex-row items-center justify-between relative z-10">
                            <div className="space-y-1">
                                <Badge style={{ backgroundColor: plan.badgeColor }} className="text-black font-black uppercase text-[8px] px-4 h-6 mb-3 border-2 border-black/20 shadow-xl">{plan.badge}</Badge>
                                <CardTitle className="text-2xl font-black italic uppercase text-white tracking-tighter leading-none">{plan.name}</CardTitle>
                                <p className="text-[8px] font-bold text-gray-500 uppercase tracking-widest mt-2 italic">NODE: {plan.id.slice(0, 10).toUpperCase()}</p>
                            </div>
                            <div className="p-4 bg-white/5 rounded-2xl shadow-inner border border-white/10" style={{ color: plan.themeColor || '#3b82f6' }}>
                                <Crown className="w-8 h-8" />
                            </div>
                        </CardHeader>

                        <CardContent className="p-8 sm:p-10 space-y-8 flex-1 relative z-10">
                            <div className="space-y-1">
                                <div className="flex items-baseline gap-3">
                                    <span className="text-6xl font-black italic text-emerald-500 tracking-tighter">₹{plan.offerPrice || plan.price}</span>
                                    {plan.offerPrice < plan.price && <span className="text-xl font-bold text-gray-600 line-through">₹{plan.price}</span>}
                                </div>
                                <p className="text-[9px] font-black text-blue-400 uppercase tracking-[0.3em] mt-2 bg-blue-500/5 py-2 rounded-xl text-center border border-blue-500/10 italic">MAGNITUDE FOR {plan.durationDays} DAYS</p>
                            </div>

                            <div className="space-y-4">
                                <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest border-b border-white/5 pb-2">Enabled Modules</p>
                                <div className="space-y-3">
                                    {plan.features?.map((f: any, i: number) => (
                                        <div key={i} className="flex items-center gap-4 group/item">
                                            <div className="p-1.5 bg-emerald-500/10 rounded-lg group-hover/item:scale-110 transition-transform border border-emerald-500/20"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /></div>
                                            <span className="text-[11px] font-black uppercase italic text-gray-400 group-hover/item:text-white transition-colors truncate">
                                                {typeof f === 'string' ? f : (f?.label || 'Feature Node')}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="pt-6 border-t border-white/5 flex items-center justify-between">
                                <div className="flex flex-col gap-1">
                                    <span className="text-[8px] font-black text-gray-600 uppercase tracking-widest leading-none">Storage Vault</span>
                                    <span className="text-xs font-black italic text-blue-500">{plan.storageLimit || '0 GB'} Node</span>
                                </div>
                                <div className="flex gap-2">
                                    <Badge className={cn("px-4 py-1 font-black text-[8px] uppercase", plan.isActive ? "bg-emerald-600" : "bg-red-600")}>{plan.isActive ? 'ACTIVE' : 'LOCKED'}</Badge>
                                    <Badge variant="outline" className="text-[7px] font-black border-white/10 uppercase">{plan.visibility}</Badge>
                                </div>
                            </div>
                        </CardContent>

                        <CardFooter className="p-8 bg-black/40 border-t-2 border-white/5 flex gap-4 relative z-10">
                             <Button onClick={() => handleEdit(plan)} className="flex-1 h-14 bg-white text-black hover:bg-gray-200 font-black uppercase text-[10px] rounded-xl shadow-xl border-b-6 border-gray-400 active:border-b-0 active:translate-y-1 transition-all">
                                <Edit className="w-4 h-4 mr-2" /> MODIFY TIER
                             </Button>
                             <Button onClick={() => handlePurge(plan.id)} variant="ghost" size="icon" className="h-14 w-14 bg-red-600/10 text-red-500 hover:bg-red-600 hover:text-white rounded-xl border-2 border-red-500/20"><Trash2 className="w-5 h-5"/></Button>
                        </CardFooter>
                    </Card>
                ))}
            </div>

            {/* 🔱 ADVANCED EDIT DIALOG (FULL SCREEN) 🔱 */}
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent className="max-w-[98vw] h-[95vh] bg-white dark:bg-[#0b0e14] border-none p-0 overflow-hidden rounded-[3rem] shadow-[0_50px_100px_-20px_rgba(0,0,0,1)] flex flex-col m-1 sm:m-2">
                    <DialogHeader className="p-8 sm:p-10 bg-slate-900 text-white border-b-[10px] border-blue-600 flex flex-row items-center justify-between shrink-0 relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-10 opacity-5 pointer-events-none rotate-12"><Zap className="w-64 h-64 text-blue-500" /></div>
                        <div className="flex items-center gap-8 relative z-10">
                            <div className="p-4 sm:p-6 bg-blue-600 rounded-[2rem] shadow-2xl transform rotate-[-4deg] border-2 border-white/20"><Crown className="w-10 h-10 sm:w-14 sm:h-14 text-white" /></div>
                            <div className="text-left">
                                <DialogTitle className="text-2xl sm:text-5xl font-black italic uppercase tracking-tighter leading-none">Subscription Architect</DialogTitle>
                                <DialogDescription className="text-gray-400 font-bold uppercase text-[9px] sm:text-xs tracking-[0.6em] mt-3 italic">Universal Membership Protocol V30.0 PRO</DialogDescription>
                            </div>
                        </div>
                        <div className="flex items-center gap-4 z-10">
                            <Button onClick={handleSave} disabled={isSaving} className="h-16 px-12 bg-[#00c853] hover:bg-green-600 text-white font-black uppercase text-base rounded-2xl shadow-xl border-b-8 border-green-950 active:border-b-0 active:translate-y-2 transition-all">
                                {isSaving ? <Loader2 className="animate-spin mr-3" /> : <ShieldCheck className="mr-3 w-6 h-6" />} DEPLOY TIER PROTOCOL
                            </Button>
                            <DialogClose asChild><Button variant="ghost" size="icon" className="text-white hover:bg-white/10 rounded-full h-14 w-14"><X className="w-8 h-8"/></Button></DialogClose>
                        </div>
                    </DialogHeader>

                    <div className="flex-1 flex overflow-hidden">
                        {/* LEFT: FORM INPUTS */}
                        <ScrollArea className="flex-1 bg-white dark:bg-[#0d1117]">
                            <div className="p-8 sm:p-16 space-y-16 pb-40 text-left">
                                
                                {/* IDENTITY SECTION */}
                                <div className="space-y-10">
                                    <SectionProtocolHeader icon={Settings} title="Identity & Classification" color="text-blue-500" />
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                                        <div className="space-y-3">
                                            <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">Plan Identity Name*</Label>
                                            <Input value={form.name} onChange={e => setForm({...form, name: e.target.value.toUpperCase()})} className="h-16 bg-black/5 dark:bg-black/40 border-4 border-black rounded-2xl font-black italic text-xl uppercase px-8 text-blue-600 focus-visible:ring-2 focus-visible:ring-blue-600 shadow-inner" placeholder="e.g. ULTIMATE ELITE" />
                                        </div>
                                        <div className="space-y-3">
                                            <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">Market Classification</Label>
                                            <Select value={form.category} onValueChange={v => setForm({...form, category: v})}>
                                                <SelectTrigger className="h-16 bg-black/5 dark:bg-black/40 border-4 border-black rounded-2xl font-black uppercase text-sm italic px-8">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent className="bg-white dark:bg-[#161b22] border-4 border-black">
                                                    {planCategories.map(cat => <SelectItem key={cat} value={cat} className="font-black uppercase text-xs p-4">{cat} HUB</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                                        <div className="space-y-3">
                                            <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">Badge Narrative & Visual</Label>
                                            <div className="flex gap-4">
                                                <Input value={form.badge} onChange={e => setForm({...form, badge: e.target.value.toUpperCase()})} className="h-16 bg-black/5 dark:bg-black/40 border-4 border-black rounded-2xl font-black text-sm uppercase px-6 flex-1 shadow-inner" placeholder="BEST VALUE" />
                                                <div className="relative w-16 h-16 rounded-2xl border-4 border-black overflow-hidden shadow-lg cursor-pointer">
                                                    <input type="color" value={form.badgeColor} onChange={e => setForm({...form, badgeColor: e.target.value})} className="absolute inset-[-10px] w-[200%] h-[200%] cursor-pointer" />
                                                </div>
                                            </div>
                                        </div>
                                        <div className="space-y-3">
                                            <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">Tier Brand DNA (Theme Color)</Label>
                                            <div className="flex gap-4 items-center p-2 bg-black/5 dark:bg-black/20 rounded-2xl border-4 border-black">
                                                <div className="relative w-12 h-12 rounded-xl border-2 border-black overflow-hidden shadow-lg cursor-pointer ml-2">
                                                    <input type="color" value={form.themeColor} onChange={e => setForm({...form, themeColor: e.target.value})} className="absolute inset-[-10px] w-[200%] h-[200%] cursor-pointer" />
                                                </div>
                                                <Input value={form.themeColor} onChange={e => setForm({...form, themeColor: e.target.value})} className="border-none bg-transparent font-mono text-xs uppercase" />
                                                <Badge className="ml-auto mr-4 text-[8px] font-black uppercase" style={{ backgroundColor: form.themeColor }}>SAMPLE THEME</Badge>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* FINANCIALS SECTION */}
                                <div className="space-y-10">
                                    <SectionProtocolHeader icon={IndianRupee} title="Capital Magnitude Calibration" color="text-emerald-500" />
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-10">
                                        <div className="space-y-3">
                                            <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">Gross Price (₹)*</Label>
                                            <Input type="number" value={form.price} onChange={e => setForm({...form, price: Number(e.target.value)})} className="h-16 bg-black/5 dark:bg-black/40 border-4 border-black rounded-2xl font-black text-3xl px-8 shadow-inner" />
                                        </div>
                                        <div className="space-y-3">
                                            <Label className="text-[11px] font-black uppercase text-emerald-600 tracking-widest ml-1">Supreme Offer Magnitude (₹)*</Label>
                                            <Input type="number" value={form.offerPrice} onChange={e => setForm({...form, offerPrice: Number(e.target.value)})} className="h-16 bg-white dark:bg-black border-4 border-emerald-500 rounded-2xl font-black text-4xl px-8 text-emerald-500 shadow-inner" />
                                        </div>
                                        <div className="space-y-3">
                                            <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">Temporal Duration (Days)*</Label>
                                            <Input type="number" value={form.durationDays} onChange={e => setForm({...form, durationDays: Number(e.target.value)})} className="h-16 bg-black/5 dark:bg-black/40 border-4 border-black rounded-2xl font-black text-3xl px-8 shadow-inner" />
                                        </div>
                                    </div>
                                </div>

                                {/* FEATURES MATRIX */}
                                <div className="space-y-10">
                                    <SectionProtocolHeader icon={Zap} title="Neural Feature Matrix" color="text-orange-500" />
                                    <div className="space-y-6">
                                        <div className="flex gap-4">
                                            <div className="relative flex-1">
                                                <Sparkles className="absolute left-6 top-1/2 -translate-y-1/2 w-6 h-6 text-orange-500" />
                                                <Input 
                                                    value={featureInput} 
                                                    onChange={e => setFeatureInput(e.target.value)} 
                                                    onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addFeature())} 
                                                    className="h-18 bg-black/5 dark:bg-black/40 border-4 border-black rounded-[1.5rem] pl-16 pr-8 font-black italic text-lg uppercase shadow-inner placeholder:text-gray-600" 
                                                    placeholder="Inject New Feature Node..." 
                                                />
                                            </div>
                                            <Button onClick={addFeature} type="button" className="h-18 px-12 bg-black text-white dark:bg-white dark:text-black font-black uppercase text-sm rounded-[1.5rem] shadow-xl border-b-8 border-gray-600 active:border-b-0 active:translate-y-1 transition-all">INJECT NODE</Button>
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            {form.features.map((f, i) => (
                                                <div key={i} className="bg-white dark:bg-black border-4 border-black text-foreground font-black text-[11px] p-5 rounded-2xl flex items-center justify-between shadow-md group transition-all hover:border-red-500">
                                                    <div className="flex items-center gap-4">
                                                        <div className="p-2 bg-emerald-500/10 rounded-lg"><CheckCircle2 className="w-5 h-5 text-emerald-500" /></div>
                                                        <span className="italic uppercase truncate max-w-[300px]">{f}</span>
                                                    </div>
                                                    <Button variant="ghost" size="icon" onClick={() => removeFeature(i)} className="text-gray-300 hover:text-red-500 hover:bg-red-500/10 rounded-xl"><X className="w-5 h-5"/></Button>
                                                </div>
                                            ))}
                                            {form.features.length === 0 && <p className="text-[11px] font-black text-gray-500 uppercase italic py-8 border-2 border-dashed border-black/10 rounded-2xl text-center w-full col-span-2">No Neural Feature Signals Indexed.</p>}
                                        </div>
                                    </div>
                                </div>

                                {/* PROTOCOLS & LIMITS */}
                                <div className="space-y-10">
                                    <SectionProtocolHeader icon={ShieldCheck} title="Operational Protocols" color="text-purple-600" />
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                                        <div className="p-8 bg-black/5 dark:bg-black/40 rounded-[2.5rem] border-4 border-black flex flex-col justify-between gap-6 group hover:border-blue-600 transition-all">
                                            <div className="space-y-1">
                                                <Label className="text-xs font-black uppercase italic text-foreground">Trial Logic</Label>
                                                <p className="text-[9px] font-bold text-gray-500 uppercase tracking-widest leading-relaxed">Enable for node exploration</p>
                                            </div>
                                            <div className="flex items-center justify-between pt-4 border-t border-black/5">
                                                <span className={cn("text-[10px] font-black uppercase", form.isTrial ? "text-blue-500" : "text-gray-500")}>{form.isTrial ? 'ENABLED' : 'DISABLED'}</span>
                                                <Switch checked={form.isTrial} onCheckedChange={v => setForm({...form, isTrial: v})} className="data-[state=checked]:bg-blue-600" />
                                            </div>
                                        </div>
                                        <div className="p-8 bg-black/5 dark:bg-black/40 rounded-[2.5rem] border-4 border-black flex flex-col justify-between gap-6 group hover:border-emerald-600 transition-all">
                                            <div className="space-y-1">
                                                <Label className="text-xs font-black uppercase italic text-foreground">Global Signal</Label>
                                                <p className="text-[9px] font-bold text-gray-500 uppercase tracking-widest leading-relaxed">Broadcast to public hub</p>
                                            </div>
                                            <div className="flex items-center justify-between pt-4 border-t border-black/5">
                                                <span className={cn("text-[10px] font-black uppercase", form.isActive ? "text-emerald-500" : "text-gray-500")}>{form.isActive ? 'ACTIVE ✓' : 'LOCKED'}</span>
                                                <Switch checked={form.isActive} onCheckedChange={v => setForm({...form, isActive: v})} className="data-[state=checked]:bg-emerald-600" />
                                            </div>
                                        </div>
                                        <div className="p-8 bg-black/5 dark:bg-black/40 rounded-[2.5rem] border-4 border-black space-y-6">
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Storage Node Cap</Label>
                                                <Input value={form.storageLimit} onChange={e => setForm({...form, storageLimit: e.target.value.toUpperCase()})} className="h-12 bg-white dark:bg-black border-2 border-black rounded-xl font-black text-lg px-6" placeholder="e.g. 50 GB" />
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Visibility Hub</Label>
                                                <Select value={form.visibility} onValueChange={v => setForm({...form, visibility: v})}>
                                                    <SelectTrigger className="h-12 bg-white dark:bg-black border-2 border-black rounded-xl font-black uppercase text-[9px]">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent className="bg-white dark:bg-[#161b22] border-4 border-black">
                                                        {visibilityNodes.map(v => <SelectItem key={v} value={v} className="text-[9px] font-black uppercase">{v}</SelectItem>)}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </ScrollArea>

                        {/* RIGHT: LIVE MOBILE PREVIEW HUB */}
                        <aside className="hidden xl:flex w-[450px] bg-slate-50 dark:bg-black border-l-[10px] border-black flex-col p-10 items-center justify-center shrink-0 z-40 shadow-inner relative overflow-hidden">
                            <div className="absolute top-0 left-0 w-full h-full bg-blue-500/5 blur-[120px] pointer-events-none"></div>
                            
                            <div className="space-y-4 mb-10 text-center relative z-10">
                                <Badge className="bg-black text-white border-none font-black uppercase text-[8px] px-6 h-7 rounded-full shadow-lg">LIVE RENDER PREVIEW</Badge>
                                <p className="text-[9px] font-black text-gray-500 uppercase tracking-[0.4em] italic">Visual Identity Simulation</p>
                            </div>

                            <div className="relative w-full max-w-[320px] aspect-[9/18.5] bg-[#050505] rounded-[3.5rem] border-[12px] border-black shadow-[0_50px_100px_-20px_rgba(0,0,0,1)] flex flex-col overflow-hidden group/phone scale-110">
                                {/* Status Bar */}
                                <div className="h-10 w-full flex items-center justify-between px-8 pt-4">
                                    <span className="text-[10px] font-bold text-white/50">9:41</span>
                                    <div className="flex gap-2">
                                        <div className="w-3 h-3 rounded-full bg-white/20"></div>
                                        <div className="w-6 h-3 rounded-full bg-white/20"></div>
                                    </div>
                                </div>

                                <div className="flex-1 p-5 overflow-hidden flex flex-col items-center">
                                    <div className="w-full mt-10 space-y-6">
                                        {/* THE ACTUAL PREVIEW CARD */}
                                        <Card className="bg-[#161b22] border-[3px] border-black rounded-[2.5rem] overflow-hidden flex flex-col shadow-2xl relative border-b-[15px]" style={{ borderColor: form.themeColor || 'black' }}>
                                            <div className="p-6 text-center space-y-4">
                                                <Badge style={{ backgroundColor: form.badgeColor }} className="text-black font-black uppercase text-[7px] px-3 h-5 border border-black/10 mx-auto">{form.badge || 'PRO'}</Badge>
                                                <h4 className="text-lg font-black text-white italic uppercase tracking-tighter leading-none">{form.name || 'NEW PLAN'}</h4>
                                                <div className="flex items-baseline justify-center gap-1.5">
                                                    <span className="text-3xl font-black italic text-emerald-500">₹{form.offerPrice || form.price}</span>
                                                    {form.offerPrice < form.price && <span className="text-[10px] text-gray-600 line-through">₹{form.price}</span>}
                                                </div>
                                            </div>
                                            <div className="px-6 pb-6 space-y-3">
                                                <div className="h-[1px] w-full bg-white/5 mb-4"></div>
                                                {form.features.slice(0, 5).map((f, i) => (
                                                    <div key={i} className="flex items-center gap-3">
                                                        <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                                                        <span className="text-[8px] font-black uppercase text-gray-400 truncate">{f}</span>
                                                    </div>
                                                ))}
                                                {form.features.length > 5 && <p className="text-[7px] text-center text-blue-500 font-bold uppercase mt-2">+{form.features.length - 5} More Signals</p>}
                                                
                                                <Button className="w-full h-10 mt-4 font-black uppercase text-[8px] rounded-xl shadow-lg border-b-4 border-black/20" style={{ backgroundColor: form.themeColor || '#3b82f6', color: '#fff' }}>ACTIVATE PROTOCOL</Button>
                                            </div>
                                        </Card>
                                    </div>
                                </div>

                                {/* Home Indicator */}
                                <div className="h-1.5 w-32 bg-white/10 rounded-full mx-auto mb-3"></div>
                            </div>
                        </aside>
                    </div>

                    <DialogFooter className="p-8 sm:p-14 bg-slate-900 border-t-[10px] border-blue-600 flex flex-row items-center justify-between gap-6 shrink-0 shadow-2xl relative z-50">
                        <div className="flex items-center gap-6">
                            <DialogClose asChild>
                                <Button variant="ghost" className="h-16 px-10 font-black uppercase text-[10px] tracking-[0.4em] text-gray-500 hover:text-white transition-all">ABORT MISSION</Button>
                            </DialogClose>
                            <Button variant="ghost" size="icon" className="h-16 w-16 bg-red-600/10 text-red-500 hover:bg-red-600 hover:text-white rounded-2xl border-2 border-red-500/20"><Trash2 className="w-6 h-6"/></Button>
                        </div>
                        <Button 
                            onClick={handleSave} 
                            disabled={isSaving} 
                            className="flex-1 h-20 sm:h-24 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-xl sm:text-3xl rounded-[1.5rem] sm:rounded-[2.5rem] shadow-[0_20px_60px_rgba(37,99,235,0.4)] border-b-[15px] border-blue-950 active:border-b-0 active:translate-y-3 transition-all group overflow-hidden relative"
                        >
                            <div className="absolute inset-0 bg-white/10 -translate-x-full group-hover:animate-[shimmer_3s_infinite] pointer-events-none"></div>
                            {isSaving ? <Loader2 className="animate-spin mr-4 w-10 h-10" /> : <ShieldCheck className="mr-4 w-10 h-10 group-hover:rotate-12 transition-transform" />}
                            ESTABLISH TIER ARCHITECTURE
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <div className="text-center opacity-30 pt-20">
                <p className="text-[12px] font-black text-gray-500 uppercase tracking-[1.5em] italic">SUPREME INFRASTRUCTURE • SUBSCRIPTION V30.0 PRO</p>
            </div>
        </div>
    );
}

function SectionProtocolHeader({ icon: Icon, title, color }: any) {
    return (
        <div className="flex items-center gap-5 border-b-4 border-black/5 dark:border-white/5 pb-6">
            <div className={cn("p-3 rounded-2xl shadow-xl", color.replace('text-', 'bg-').concat('/10'))}>
                <Icon className={cn("w-7 h-7", color)} />
            </div>
            <h4 className="text-2xl font-black italic uppercase tracking-tighter text-foreground leading-none">{title}</h4>
        </div>
    );
}

function StatNode({ label, value, icon: Icon, color, bg }: any) {
    return (
        <Card className="bg-white dark:bg-[#161b22] border-4 border-black rounded-[2rem] p-6 shadow-xl border-b-[10px] group hover:border-[#e91e63] transition-all overflow-hidden relative">
            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity"><Icon className="w-16 h-16" /></div>
            <div className="flex flex-col items-center text-center space-y-3 relative z-10">
                <div className={cn("p-4 rounded-2xl shadow-xl transform group-hover:rotate-12 transition-transform", bg)}>
                    <Icon className={cn("w-6 h-6", color)} />
                </div>
                <div className="space-y-1 overflow-hidden w-full text-center">
                    <p className="text-[7px] sm:text-[9px] font-black text-gray-500 uppercase tracking-widest truncate">{label}</p>
                    <h3 className={cn("text-2xl font-black italic tracking-tighter truncate leading-none", color)}>{value}</h3>
                </div>
            </div>
        </Card>
    );
}
