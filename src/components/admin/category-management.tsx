
'use client';

import React, { useState } from 'react';
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { collection, doc, addDoc, updateDoc, deleteDoc, serverTimestamp, query, orderBy } from 'firebase/firestore';
import { 
    ListTree, 
    Plus, 
    Search, 
    Edit, 
    Trash2, 
    Loader2, 
    ImageIcon, 
    Layers, 
    X,
    ShieldCheck,
    Save
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Switch } from '@/components/ui/switch';

export function CategoryManagement() {
    const { firestore } = useFirebase();
    const { toast } = useToast();
    const [search, setSearch] = useState('');
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [editingCategory, setEditingCategory] = useState<any>(null);

    const categoriesRef = useMemoFirebase(() => {
        if (!firestore) return null;
        return query(collection(firestore, 'categories'), orderBy('createdAt', 'desc'));
    }, [firestore]);

    const { data: categories, isLoading } = useCollection(categoriesRef);

    const initialFormState = {
        name: '',
        parentId: 'none',
        status: 'active',
        imageUrl: ''
    };

    const [form, setForm] = useState(initialFormState);

    const handleEdit = (cat: any) => {
        setEditingCategory(cat);
        setForm({
            ...cat,
            parentId: cat.parentId || 'none'
        });
        setIsDialogOpen(true);
    };

    const handleSave = async () => {
        if (!firestore) return;
        setIsSaving(true);
        const payload = {
            ...form,
            updatedAt: serverTimestamp(),
        };

        try {
            if (editingCategory) {
                await updateDoc(doc(firestore, 'categories', editingCategory.id), payload);
                toast({ title: "CATEGORY UPDATED" });
            } else {
                await addDoc(collection(firestore, 'categories'), {
                    ...payload,
                    createdAt: serverTimestamp()
                });
                toast({ title: "CATEGORY CREATED" });
            }
            setIsDialogOpen(false);
            setForm(initialFormState);
        } catch (e) {
            console.error("Save category error:", e);
            toast({ variant: 'destructive', title: "Save Failed" });
        } finally {
            setIsSaving(false);
        }
    };

    const filtered = categories?.filter(c => c.name.toLowerCase().includes(search.toLowerCase())) || [];

    return (
        <div className="space-y-8 animate-in fade-in duration-500 pb-20">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6 border-b-2 border-white/5 pb-8">
                <div className="flex items-center gap-6 text-left">
                    <div className="p-4 bg-emerald-600 rounded-3xl shadow-xl transform -rotate-3 border-2 border-black/10"><ListTree className="w-10 h-10 text-white" /></div>
                    <div>
                        <h2 className="text-3xl font-black italic uppercase tracking-tighter text-white leading-none">Category Manager</h2>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-2">Managing Hierarchy Nodes</p>
                    </div>
                </div>
                <div className="flex items-center gap-4 w-full md:w-auto">
                    <div className="relative flex-1 md:w-80 group">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 group-focus-within:text-emerald-500" />
                        <Input 
                            placeholder="Filter Categories..." 
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            className="h-14 bg-[#161b22] border-2 border-white/5 pl-12 rounded-2xl font-bold text-xs uppercase"
                        />
                    </div>
                    <Button onClick={() => { setEditingCategory(null); setForm(initialFormState); setIsDialogOpen(true); }} className="h-14 px-8 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase text-[10px] rounded-2xl shadow-xl border-b-4 border-emerald-950 active:border-b-0 transition-all">
                        <Plus className="mr-2 w-5 h-5" /> NEW NODE
                    </Button>
                </div>
            </div>

            <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] overflow-hidden shadow-2xl border-b-[20px]">
                <Table>
                    <TableHeader className="bg-black/30">
                        <TableRow className="border-b-2 border-white/5 hover:bg-transparent">
                            <TableHead className="px-8 py-6 font-black uppercase text-[10px] tracking-widest text-gray-500">CATEGORY NAME</TableHead>
                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">PARENT NODE</TableHead>
                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">STATUS</TableHead>
                            <TableHead className="text-right px-8 font-black uppercase text-[10px] tracking-widest text-gray-500">ACTIONS</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {isLoading ? (
                            <TableRow><TableCell colSpan={4} className="h-40 text-center"><Loader2 className="animate-spin mx-auto w-10 h-10 text-emerald-500" /></TableCell></TableRow>
                        ) : filtered.map(cat => (
                            <TableRow key={cat.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors group">
                                <TableCell className="px-8 py-6">
                                    <div className="flex items-center gap-4">
                                        <div className="w-10 h-10 rounded-lg bg-black/40 flex items-center justify-center border-2 border-white/5 overflow-hidden">
                                            {cat.imageUrl ? <img src={cat.imageUrl} className="object-cover w-full h-full" /> : <Layers className="w-5 h-5 text-gray-600" />}
                                        </div>
                                        <span className="text-sm font-black uppercase italic text-white leading-none">{cat.name}</span>
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <Badge className="bg-white/5 text-gray-500 border-none font-black text-[9px] uppercase px-3 h-5">
                                        {cat.parentId === 'none' ? 'ROOT HUB' : categories?.find(c => c.id === cat.parentId)?.name || 'UNKNOWN'}
                                    </Badge>
                                </TableCell>
                                <TableCell>
                                    <Badge className={cn("px-3 py-1 font-black text-[8px] uppercase", cat.status === 'active' ? "bg-emerald-600" : "bg-gray-700")}>{cat.status}</Badge>
                                </TableCell>
                                <TableCell className="px-8 text-right">
                                    <div className="flex justify-end gap-2">
                                        <Button size="icon" variant="ghost" onClick={() => handleEdit(cat)} className="h-10 w-10 bg-white/5 rounded-xl text-blue-500"><Edit className="w-4 h-4" /></Button>
                                        <Button size="icon" variant="ghost" className="h-10 w-10 bg-white/5 rounded-xl text-red-500"><Trash2 className="w-4 h-4" /></Button>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </Card>

            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent className="max-w-xl bg-[#161b22] border-4 border-black text-white rounded-[3rem] p-0 overflow-hidden shadow-2xl">
                    <DialogHeader className="p-8 bg-black border-b-8 border-emerald-600 flex flex-row items-center justify-between">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-emerald-600 rounded-2xl shadow-xl"><Layers className="w-8 h-8" /></div>
                            <div>
                                <DialogTitle className="text-2xl font-black italic uppercase tracking-tighter">Hierarchy Node</DialogTitle>
                                <DialogDescription className="text-gray-500 font-bold uppercase text-[9px]">Configure Logic Structure</DialogDescription>
                            </div>
                        </div>
                    </DialogHeader>

                    <div className="p-10 space-y-8 text-left">
                        <div className="space-y-4">
                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Category Label*</Label>
                            <Input value={form.name} onChange={e => setForm({...form, name: e.target.value.toUpperCase()})} className="h-14 bg-black/40 border-2 border-white/5 rounded-xl font-black italic text-lg uppercase px-6" />
                        </div>
                        <div className="space-y-4">
                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Parent Identity</Label>
                            <Select value={form.parentId} onValueChange={v => setForm({...form, parentId: v})}>
                                <SelectTrigger className="h-14 bg-black/40 border-2 border-white/5 rounded-xl font-black uppercase italic"><SelectValue /></SelectTrigger>
                                <SelectContent className="bg-[#161b22] border-4 border-black text-white">
                                    <SelectItem value="none">ROOT HUB (NO PARENT)</SelectItem>
                                    {categories?.filter(c => c.id !== editingCategory?.id).map(c => (
                                        <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="flex items-center justify-between p-6 bg-black/20 rounded-2xl border border-white/5">
                            <Label className="text-xs font-black uppercase italic">SIGNAL ACTIVE</Label>
                            <Switch checked={form.status === 'active'} onCheckedChange={v => setForm({...form, status: v ? 'active' : 'inactive'})} className="data-[state=checked]:bg-emerald-600" />
                        </div>
                    </div>

                    <DialogFooter className="p-8 bg-black border-t-2 border-white/5 flex flex-row items-center justify-between gap-6">
                        <Button variant="ghost" onClick={() => setIsDialogOpen(false)} className="h-14 px-8 font-black uppercase text-[10px] text-gray-500">ABORT</Button>
                        <Button onClick={handleSave} disabled={isSaving} className="flex-1 h-14 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase tracking-widest text-xs rounded-2xl shadow-xl border-b-8 border-emerald-950 active:border-b-0 active:translate-y-1 transition-all">
                            {isSaving ? <Loader2 className="animate-spin mr-3 w-5 h-5" /> : <ShieldCheck className="mr-3 w-5 h-5" />} COMMIT HIERARCHY
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
