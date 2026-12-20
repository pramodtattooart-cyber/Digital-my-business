'use client';

import React, { useState } from 'react';
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { collection, doc, addDoc, updateDoc, deleteDoc, serverTimestamp, query, orderBy } from 'firebase/firestore';
import { 
    Megaphone, 
    Plus, 
    Search, 
    Edit, 
    Trash2, 
    Loader2, 
    ImageIcon, 
    Play, 
    ExternalLink, 
    Calendar, 
    Zap, 
    ShieldCheck, 
    Clock, 
    BarChart3,
    MousePointer2,
    Eye,
    X,
    Save
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const adPositions = ['TOP', 'MIDDLE', 'BOTTOM', 'SIDEBAR', 'POPUP', 'CATALOGUE'];
const adTypes = ['BANNER', 'VIDEO', 'SPONSORED', 'POPUP'];

export function AdsManagement() {
    const { firestore } = useFirebase();
    const { toast } = useToast();
    const [search, setSearch] = useState('');
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [editingAd, setEditingAd] = useState<any>(null);

    const adsRef = useMemoFirebase(() => {
        if (!firestore) return null;
        return query(collection(firestore, 'ads'), orderBy('createdAt', 'desc'));
    }, [firestore]);

    const { data: ads, isLoading } = useCollection(adsRef);

    const initialFormState = {
        title: '',
        type: 'BANNER',
        imageUrl: '',
        videoUrl: '',
        targetUrl: '',
        position: 'TOP',
        priority: 1,
        startDate: '',
        endDate: '',
        isActive: true,
        stats: { clicks: 0, impressions: 0 }
    };

    const [form, setForm] = useState(initialFormState);

    const handleEdit = (ad: any) => {
        setEditingAd(ad);
        setForm({ ...ad });
        setIsDialogOpen(true);
    };

    const handleDelete = async (id: string) => {
        if (!firestore) return;
        if (!confirm("Confirm permanent removal of this AD node?")) return;
        try {
            await deleteDoc(doc(firestore, 'ads', id));
            toast({ title: "AD TERMINATED" });
        } catch (e) { console.error("Delete ad error:", e); toast({ variant: 'destructive', title: "Action Failed" }); }
    };

    const handleSave = async () => {
        if (!firestore) return;
        setIsSaving(true);
        const payload = {
            ...form,
            priority: Number(form.priority),
            updatedAt: serverTimestamp(),
        };

        try {
            if (editingAd) {
                await updateDoc(doc(firestore, 'ads', editingAd.id), payload);
                toast({ title: "AD PROTOCOL UPDATED" });
            } else {
                await addDoc(collection(firestore, 'ads'), {
                    ...payload,
                    createdAt: serverTimestamp()
                });
                toast({ title: "AD BROADCASTED ✓" });
            }
            setIsDialogOpen(false);
            setForm(initialFormState);
        } catch (e) {
            console.error("Save ad error:", e);
            toast({ variant: 'destructive', title: "Sync Failed" });
        } finally {
            setIsSaving(false);
        }
    };

    const filtered = ads?.filter(a => a.title.toLowerCase().includes(search.toLowerCase())) || [];

    return (
        <div className="space-y-8 animate-in fade-in duration-500 pb-20">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6 border-b-2 border-white/5 pb-8">
                <div className="flex items-center gap-6 text-left">
                    <div className="p-4 bg-pink-600 rounded-3xl shadow-xl transform -rotate-3 border-2 border-black/10"><Megaphone className="w-10 h-10 text-white" /></div>
                    <div>
                        <h2 className="text-3xl font-black italic uppercase tracking-tighter text-white leading-none">Ads Manager</h2>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-2">Managing Broadcast Signals</p>
                    </div>
                </div>
                <div className="flex items-center gap-4 w-full md:w-auto">
                    <div className="relative flex-1 md:w-80 group">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 group-focus-within:text-pink-500" />
                        <Input 
                            placeholder="Filter Ads..." 
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            className="h-14 bg-[#161b22] border-2 border-white/5 pl-12 rounded-2xl font-bold text-xs uppercase"
                        />
                    </div>
                    <Button onClick={() => { setEditingAd(null); setForm(initialFormState); setIsDialogOpen(true); }} className="h-14 px-8 bg-pink-600 hover:bg-pink-700 text-white font-black uppercase text-[10px] rounded-2xl shadow-xl border-b-4 border-pink-950 active:border-b-0 transition-all">
                        <Plus className="mr-2 w-5 h-5" /> NEW AD NODE
                    </Button>
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <MiniStat label="ACTIVE ADS" value={ads?.filter(a => a.isActive).length || 0} icon={Zap} color="text-pink-500" />
                <MiniStat label="IMPRESSIONS" value="1.2M" icon={Eye} color="text-blue-500" />
                <MiniStat label="CLICKS" value="45.8K" icon={MousePointer2} color="text-emerald-500" />
                <MiniStat label="AVG CTR" value="3.8%" icon={BarChart3} color="text-purple-500" />
            </div>

            <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] overflow-hidden shadow-2xl border-b-[20px]">
                <Table>
                    <TableHeader className="bg-black/30">
                        <TableRow className="border-b-2 border-white/5 hover:bg-transparent">
                            <TableHead className="px-8 py-6 font-black uppercase text-[10px] tracking-widest text-gray-500">AD IDENTITY</TableHead>
                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">TYPE / POS</TableHead>
                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">STATS (IMP/CLK)</TableHead>
                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">STATUS</TableHead>
                            <TableHead className="text-right px-8 font-black uppercase text-[10px] tracking-widest text-gray-500">ACTIONS</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {isLoading ? (
                            <TableRow><TableCell colSpan={5} className="h-40 text-center"><Loader2 className="animate-spin mx-auto w-10 h-10 text-pink-500" /></TableCell></TableRow>
                        ) : filtered.map(ad => (
                            <TableRow key={ad.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors group">
                                <TableCell className="px-8 py-6">
                                    <div className="flex items-center gap-4">
                                        <div className="w-16 h-10 rounded-lg bg-black/40 flex items-center justify-center border-2 border-white/5 overflow-hidden">
                                            {ad.imageUrl ? <img src={ad.imageUrl} className="object-cover w-full h-full" /> : <ImageIcon className="w-5 h-5 text-gray-600" />}
                                        </div>
                                        <div className="flex flex-col text-left">
                                            <span className="text-sm font-black uppercase italic text-white leading-none">{ad.title}</span>
                                            <span className="text-[8px] font-bold text-gray-500 uppercase mt-1">PRIORITY: {ad.priority}</span>
                                        </div>
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <div className="flex flex-col gap-1 text-left">
                                        <Badge className="bg-blue-600/10 text-blue-500 border-none font-black text-[8px] px-2 h-4 w-fit">{ad.type}</Badge>
                                        <Badge variant="outline" className="border-white/5 text-gray-500 text-[7px] font-black px-2 h-4 w-fit">{ad.position}</Badge>
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <div className="flex flex-col text-left leading-none">
                                        <span className="text-xs font-black text-white italic">{(ad.stats?.impressions || 0).toLocaleString()}</span>
                                        <span className="text-[8px] text-pink-500 font-bold">{(ad.stats?.clicks || 0).toLocaleString()} CLKS</span>
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <Badge className={cn("px-3 py-1 font-black text-[8px] uppercase", ad.isActive ? "bg-emerald-600" : "bg-red-600")}>{ad.isActive ? 'ACTIVE' : 'OFFLINE'}</Badge>
                                </TableCell>
                                <TableCell className="px-8 text-right">
                                    <div className="flex justify-end gap-2">
                                        <Button size="icon" variant="ghost" onClick={() => handleEdit(ad)} className="h-10 w-10 bg-white/5 rounded-xl text-blue-500"><Edit className="w-4 h-4" /></Button>
                                        <Button size="icon" variant="ghost" onClick={() => handleDelete(ad.id)} className="h-10 w-10 bg-white/5 rounded-xl text-red-500"><Trash2 className="w-4 h-4" /></Button>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </Card>

            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent className="max-w-4xl bg-[#161b22] border-4 border-black text-white rounded-[3rem] p-0 overflow-hidden shadow-2xl">
                    <DialogHeader className="p-8 bg-black border-b-8 border-pink-600 flex flex-row items-center justify-between">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-pink-600 rounded-2xl shadow-xl"><Megaphone className="w-8 h-8 text-white" /></div>
                            <div>
                                <DialogTitle className="text-2xl font-black italic uppercase tracking-tighter">Ad Configuration</DialogTitle>
                                <DialogDescription className="text-gray-500 font-bold uppercase text-[9px]">Neural Broadcast Node</DialogDescription>
                            </div>
                        </div>
                    </DialogHeader>

                    <ScrollArea className="max-h-[70vh]">
                        <div className="p-10 space-y-10 text-left">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="space-y-4">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Campaign Title*</Label>
                                    <Input value={form.title} onChange={e => setForm({...form, title: e.target.value.toUpperCase()})} className="h-14 bg-black/40 border-2 border-white/5 rounded-xl font-black italic text-lg px-6" />
                                </div>
                                <div className="space-y-4">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Ad Type</Label>
                                    <Select value={form.type} onValueChange={v => setForm({...form, type: v})}>
                                        <SelectTrigger className="h-14 bg-black/40 border-2 border-white/5 rounded-xl font-black uppercase italic"><SelectValue /></SelectTrigger>
                                        <SelectContent className="bg-[#161b22] border-4 border-black text-white">
                                            {adTypes.map(t => <SelectItem key={t} value={t} className="font-black uppercase text-[10px]">{t}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-4">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Asset Node (Image URL)</Label>
                                    <Input value={form.imageUrl} onChange={e => setForm({...form, imageUrl: e.target.value})} className="h-14 bg-black/40 border-2 border-white/5 rounded-xl font-mono text-xs px-6" />
                                </div>
                                <div className="space-y-4">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Target Link (Click Action)</Label>
                                    <Input value={form.targetUrl} onChange={e => setForm({...form, targetUrl: e.target.value})} className="h-14 bg-black/40 border-2 border-white/5 rounded-xl font-mono text-xs px-6" />
                                </div>
                                <div className="space-y-4">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Placement Grid</Label>
                                    <Select value={form.position} onValueChange={v => setForm({...form, position: v})}>
                                        <SelectTrigger className="h-14 bg-black/40 border-2 border-white/5 rounded-xl font-black uppercase italic"><SelectValue /></SelectTrigger>
                                        <SelectContent className="bg-[#161b22] border-4 border-black text-white">
                                            {adPositions.map(p => <SelectItem key={p} value={p} className="font-black uppercase text-[10px]">{p}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-4">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Priority Signal (1-10)</Label>
                                    <Input type="number" min="1" max="10" value={form.priority} onChange={e => setForm({...form, priority: Number(e.target.value)})} className="h-14 bg-black/40 border-2 border-white/5 rounded-xl font-black text-lg px-6" />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-8 p-6 bg-black/20 rounded-2xl border border-white/5">
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest">START TEMPORAL</Label>
                                    <Input type="date" value={form.startDate} onChange={e => setForm({...form, startDate: e.target.value})} className="h-10 bg-black/40 border-none rounded-lg text-xs" />
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest">END TEMPORAL</Label>
                                    <Input type="date" value={form.endDate} onChange={e => setForm({...form, endDate: e.target.value})} className="h-10 bg-black/40 border-none rounded-lg text-xs" />
                                </div>
                            </div>

                            <div className="flex items-center justify-between p-6 bg-black/20 rounded-2xl border border-white/5">
                                <Label className="text-xs font-black uppercase italic">BROADCAST ACTIVE</Label>
                                <Switch checked={form.isActive} onCheckedChange={v => setForm({...form, isActive: v})} className="data-[state=checked]:bg-pink-600" />
                            </div>
                        </div>
                    </ScrollArea>

                    <DialogFooter className="p-8 bg-black border-t-2 border-white/5 flex flex-row items-center justify-between gap-6">
                        <Button variant="ghost" onClick={() => setIsDialogOpen(false)} className="h-14 px-8 font-black uppercase text-[10px] text-gray-500">ABORT</Button>
                        <Button onClick={handleSave} disabled={isSaving} className="flex-1 h-14 bg-pink-600 hover:bg-pink-700 text-white font-black uppercase tracking-widest text-xs rounded-2xl shadow-xl border-b-8 border-pink-950 active:border-b-0 active:translate-y-1 transition-all">
                            {isSaving ? <Loader2 className="animate-spin mr-3 w-5 h-5" /> : <ShieldCheck className="mr-3 w-5 h-5" />} SYNC AD PROTOCOL
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}

function MiniStat({ label, value, icon: Icon, color }: any) {
    return (
        <Card className="bg-[#161b22] border-none rounded-2xl p-4 shadow-2xl relative overflow-hidden group border-b-4 border-black text-left">
            <div className="flex items-center gap-4 relative z-10">
                <div className={cn("p-2 rounded-xl bg-black/40", color)}>
                    <Icon className="w-5 h-5" />
                </div>
                <div className="space-y-0.5">
                    <p className="text-[8px] font-black text-gray-500 uppercase tracking-widest leading-none">{label}</p>
                    <h3 className="text-xl font-black italic text-white tracking-tighter">{value}</h3>
                </div>
            </div>
        </Card>
    );
}