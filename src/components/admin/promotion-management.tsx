'use client';

import React, { useState } from 'react';
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { collection, doc, addDoc, updateDoc, deleteDoc, serverTimestamp, query, orderBy } from 'firebase/firestore';
import { 
    Ticket, 
    Plus, 
    Search, 
    Edit, 
    Trash2, 
    Loader2, 
    Zap, 
    Clock, 
    CheckCircle2, 
    X,
    Save,
    Percent,
    ArrowUpRight,
    Tag,
    History,
    Calendar,
    Users,
    ShieldCheck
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

export function PromotionManagement() {
    const { firestore } = useFirebase();
    const { toast } = useToast();
    const [search, setSearch] = useState('');
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [editingCoupon, setEditingCoupon] = useState<any>(null);

    const couponsRef = useMemoFirebase(() => {
        if (!firestore) return null;
        return query(collection(firestore, 'coupons'), orderBy('createdAt', 'desc'));
    }, [firestore]);

    const { data: coupons, isLoading } = useCollection(couponsRef);

    const initialFormState = {
        code: '',
        description: '',
        discountType: 'PERCENT',
        value: 0,
        usageLimit: 100,
        usedCount: 0,
        startDate: '',
        endDate: '',
        category: 'ALL',
        isActive: true
    };

    const [form, setForm] = useState(initialFormState);

    const handleEdit = (coupon: any) => {
        setEditingCoupon(coupon);
        setForm({ ...coupon });
        setIsDialogOpen(true);
    };

    const handleDelete = async (id: string) => {
        if (!firestore) return;
        if (!confirm("Delete this coupon node?")) return;
        try {
            await deleteDoc(doc(firestore, 'coupons', id));
            toast({ title: "COUPON TERMINATED" });
        } catch (e) { console.error("Delete coupon error:", e); toast({ variant: 'destructive', title: "Action Failed" }); }
    };

    const handleSave = async () => {
        if (!firestore) return;
        setIsSaving(true);
        const payload = {
            ...form,
            value: Number(form.value),
            usageLimit: Number(form.usageLimit),
            updatedAt: serverTimestamp(),
        };

        try {
            if (editingCoupon) {
                await updateDoc(doc(firestore, 'coupons', editingCoupon.id), payload);
                toast({ title: "COUPON SYNCED ✓" });
            } else {
                await addDoc(collection(firestore, 'coupons'), {
                    ...payload,
                    createdAt: serverTimestamp()
                });
                toast({ title: "COUPON CREATED ✓" });
            }
            setIsDialogOpen(false);
            setForm(initialFormState);
        } catch (e) {
            console.error("Save coupon error:", e);
            toast({ variant: 'destructive', title: "Sync Failed" });
        } finally {
            setIsSaving(false);
        }
    };

    const filtered = coupons?.filter(c => c.code.toLowerCase().includes(search.toLowerCase())) || [];

    return (
        <div className="space-y-8 animate-in fade-in duration-500 pb-20">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6 border-b-2 border-white/5 pb-8">
                <div className="flex items-center gap-6 text-left">
                    <div className="p-4 bg-rose-600 rounded-3xl shadow-xl transform -rotate-3 border-2 border-black/10"><Ticket className="w-10 h-10 text-white" /></div>
                    <div>
                        <h2 className="text-3xl font-black italic uppercase tracking-tighter text-white leading-none">Promotion Hub</h2>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-2">Managing Offer Logic</p>
                    </div>
                </div>
                <div className="flex items-center gap-4 w-full md:w-auto">
                    <div className="relative flex-1 md:w-80 group">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 group-focus-within:text-rose-500" />
                        <Input 
                            placeholder="Filter Coupons..." 
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            className="h-14 bg-[#161b22] border-2 border-white/5 pl-12 rounded-2xl font-bold text-xs uppercase"
                        />
                    </div>
                    <Button onClick={() => { setEditingCoupon(null); setForm(initialFormState); setIsDialogOpen(true); }} className="h-14 px-8 bg-rose-600 hover:bg-rose-700 text-white font-black uppercase text-[10px] rounded-2xl shadow-xl border-b-4 border-rose-950 active:border-b-0 transition-all">
                        <Plus className="mr-2 w-5 h-5" /> NEW COUPON
                    </Button>
                </div>
            </div>

            <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] overflow-hidden shadow-2xl border-b-[20px]">
                <Table>
                    <TableHeader className="bg-black/30">
                        <TableRow className="border-b-2 border-white/5 hover:bg-transparent">
                            <TableHead className="px-8 py-6 font-black uppercase text-[10px] tracking-widest text-gray-500">OFFER CODE</TableHead>
                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">DISCOUNT NODE</TableHead>
                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">USAGE PULSE</TableHead>
                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">VALIDITY</TableHead>
                            <TableHead className="text-right px-8 font-black uppercase text-[10px] tracking-widest text-gray-500">ACTIONS</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {isLoading ? (
                            <TableRow><TableCell colSpan={5} className="h-40 text-center"><Loader2 className="animate-spin mx-auto w-10 h-10 text-rose-500" /></TableCell></TableRow>
                        ) : filtered.map(coupon => (
                            <TableRow key={coupon.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors group">
                                <TableCell className="px-8 py-6">
                                    <div className="flex flex-col text-left">
                                        <span className="text-lg font-black uppercase italic text-rose-500 leading-none">{coupon.code}</span>
                                        <span className="text-[8px] font-bold text-gray-500 uppercase mt-1 truncate max-w-[200px]">{coupon.description}</span>
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <div className="flex items-center gap-2 text-left">
                                        <div className="p-2 bg-rose-500/10 rounded-lg"><Percent className="w-4 h-4 text-rose-500" /></div>
                                        <span className="text-sm font-black text-white italic">{coupon.value}{coupon.discountType === 'PERCENT' ? '%' : ' FIX'}</span>
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <div className="flex flex-col text-left">
                                        <span className="text-xs font-black text-white">{coupon.usedCount} / {coupon.usageLimit}</span>
                                        <div className="w-20 h-1 bg-white/5 rounded-full mt-1 overflow-hidden">
                                            <div className="h-full bg-rose-500" style={{ width: `${(coupon.usedCount/coupon.usageLimit)*100}%` }}></div>
                                        </div>
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <span className="text-[9px] font-bold text-gray-500 uppercase">{coupon.endDate || 'LIFETIME'}</span>
                                </TableCell>
                                <TableCell className="px-8 text-right">
                                    <div className="flex justify-end gap-2">
                                        <Button size="icon" variant="ghost" onClick={() => handleEdit(coupon)} className="h-10 w-10 bg-white/5 rounded-xl text-blue-500"><Edit className="w-4 h-4" /></Button>
                                        <Button size="icon" variant="ghost" onClick={() => handleDelete(coupon.id)} className="h-10 w-10 bg-white/5 rounded-xl text-red-500"><Trash2 className="w-4 h-4" /></Button>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </Card>

            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent className="max-w-xl bg-[#161b22] border-4 border-black text-white rounded-[3rem] p-0 overflow-hidden shadow-2xl">
                    <DialogHeader className="p-8 bg-black border-b-8 border-rose-600 flex flex-row items-center justify-between">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-rose-600 rounded-2xl shadow-xl"><Tag className="w-8 h-8 text-white" /></div>
                            <div>
                                <DialogTitle className="text-2xl font-black italic uppercase tracking-tighter">Coupon Matrix</DialogTitle>
                                <DialogDescription className="text-gray-500 font-bold uppercase text-[9px]">Configure Reward Signal</DialogDescription>
                            </div>
                        </div>
                    </DialogHeader>

                    <div className="p-10 space-y-8 text-left">
                        <div className="space-y-4">
                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Offer Code Identity*</Label>
                            <Input value={form.code} onChange={e => setForm({...form, code: e.target.value.toUpperCase()})} className="h-14 bg-black/40 border-2 border-white/5 rounded-xl font-black italic text-xl uppercase px-6 text-rose-500" placeholder="FESTIVAL50" />
                        </div>
                        <div className="grid grid-cols-2 gap-6">
                            <div className="space-y-4">
                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Discount Type</Label>
                                <Select value={form.discountType} onValueChange={v => setForm({...form, discountType: v})}>
                                    <SelectTrigger className="h-14 bg-black/40 border-2 border-white/5 rounded-xl font-black uppercase italic"><SelectValue /></SelectTrigger>
                                    <SelectContent className="bg-[#161b22] border-4 border-black text-white">
                                        <SelectItem value="PERCENT">PERCENTAGE (%)</SelectItem>
                                        <SelectItem value="FIXED">FIXED AMOUNT (₹)</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-4">
                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Discount Value*</Label>
                                <Input type="number" value={form.value} onChange={e => setForm({...form, value: Number(e.target.value)})} className="h-14 bg-black/40 border-2 border-white/5 rounded-xl font-black text-xl px-6" />
                            </div>
                        </div>
                        <div className="space-y-4">
                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Usage Limit (Nodes)*</Label>
                            <Input type="number" value={form.usageLimit} onChange={e => setForm({...form, usageLimit: Number(e.target.value)})} className="h-14 bg-black/40 border-2 border-white/5 rounded-xl font-black text-lg px-6" />
                        </div>
                        <div className="flex items-center justify-between p-6 bg-black/20 rounded-2xl border border-white/5">
                            <Label className="text-xs font-black uppercase italic">SIGNAL ACTIVE</Label>
                            <Switch checked={form.isActive} onCheckedChange={v => setForm({...form, isActive: v})} className="data-[state=checked]:bg-rose-600" />
                        </div>
                    </div>

                    <DialogFooter className="p-8 bg-black border-t-2 border-white/5 flex flex-row items-center justify-between gap-6">
                        <Button variant="ghost" onClick={() => setIsDialogOpen(false)} className="h-14 px-8 font-black uppercase text-[10px] text-gray-500">ABORT</Button>
                        <Button onClick={handleSave} disabled={isSaving} className="flex-1 h-14 bg-rose-600 hover:bg-rose-700 text-white font-black uppercase tracking-widest text-xs rounded-2xl shadow-xl border-b-8 border-rose-950 active:border-b-0 active:translate-y-1 transition-all">
                            {isSaving ? <Loader2 className="animate-spin mr-3 w-5 h-5" /> : <ShieldCheck className="mr-3 w-5 h-5" />} COMMIT COUPON
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}