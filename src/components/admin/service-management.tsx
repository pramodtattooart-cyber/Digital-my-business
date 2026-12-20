
'use client';

import React, { useState } from 'react';
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { collection, doc, addDoc, updateDoc, deleteDoc, serverTimestamp, query, orderBy } from 'firebase/firestore';
import { 
    UserCog, 
    Plus, 
    Search, 
    Edit, 
    Trash2, 
    Loader2, 
    Clock, 
    Zap, 
    X,
    IndianRupee,
    ShieldCheck,
    Save,
    CalendarCheck
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Switch } from '@/components/ui/switch';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError, type SecurityRuleContext } from '@/firebase/errors';

export function ServiceManagement() {
    const { firestore } = useFirebase();
    const { toast } = useToast();
    const [search, setSearch] = useState('');
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [editingService, setEditingService] = useState<any>(null);

    const servicesRef = useMemoFirebase(() => {
        if (!firestore) return null;
        return query(collection(firestore, 'services'), orderBy('createdAt', 'desc'));
    }, [firestore]);

    const { data: services, isLoading } = useCollection(servicesRef);

    const initialFormState = {
        name: '',
        price: '',
        duration: '60',
        category: '',
        description: '',
        status: 'active',
        allowBooking: true
    };

    const [form, setForm] = useState(initialFormState);

    const handleEdit = (service: any) => {
        setEditingService(service);
        setForm({
            ...service,
            price: service.price?.toString() || '0',
            duration: service.duration?.toString() || '60',
        });
        setIsDialogOpen(true);
    };

    const handleDelete = (id: string) => {
        if (!firestore) return;
        if (!confirm("Confirm permanent termination of this service?")) return;
        
        const docRef = doc(firestore, 'services', id);
        deleteDoc(docRef)
            .then(() => {
                toast({ title: "SERVICE TERMINATED", variant: 'destructive' });
            })
            .catch(async (error) => {
                console.error("Delete service error:", error);
                const permissionError = new FirestorePermissionError({
                    path: docRef.path,
                    operation: 'delete',
                } satisfies SecurityRuleContext);
                errorEmitter.emit('permission-error', permissionError);
            });
    };

    const handleSave = () => {
        if (!firestore) return;
        setIsSaving(true);
        const payload = {
            ...form,
            price: Number(form.price),
            duration: Number(form.duration),
            updatedAt: serverTimestamp(),
        };

        if (editingService) {
            const docRef = doc(firestore, 'services', editingService.id);
            updateDoc(docRef, payload)
                .then(() => {
                    toast({ title: "SERVICE UPDATED ✓" });
                    setIsDialogOpen(false);
                })
                .catch(async (error) => {
                    console.error("Update service error:", error);
                    const permissionError = new FirestorePermissionError({
                        path: docRef.path,
                        operation: 'update',
                        requestResourceData: payload,
                    } satisfies SecurityRuleContext);
                    errorEmitter.emit('permission-error', permissionError);
                })
                .finally(() => setIsSaving(false));
        } else {
            const colRef = collection(firestore, 'services');
            addDoc(colRef, { ...payload, createdAt: serverTimestamp() })
                .then(() => {
                    toast({ title: "SERVICE ENROLLED ✓" });
                    setIsDialogOpen(false);
                })
                .catch(async (error) => {
                    console.error("Create service error:", error);
                    const permissionError = new FirestorePermissionError({
                        path: colRef.path,
                        operation: 'create',
                        requestResourceData: payload,
                    } satisfies SecurityRuleContext);
                    errorEmitter.emit('permission-error', permissionError);
                })
                .finally(() => setIsSaving(false));
        }
    };

    const filtered = services?.filter(s => s.name.toLowerCase().includes(search.toLowerCase())) || [];

    return (
        <div className="space-y-8 animate-in fade-in duration-500 pb-20 text-left">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6 border-b-2 border-border pb-8">
                <div className="flex items-center gap-6">
                    <div className="p-4 bg-purple-600 rounded-3xl shadow-xl transform rotate-3 border-2 border-black/10"><UserCog className="w-10 h-10 text-white" /></div>
                    <div>
                        <h2 className="text-3xl font-black italic uppercase tracking-tighter text-foreground leading-none">Service Master</h2>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-2">Managing {services?.length || 0} Professional Offerings</p>
                    </div>
                </div>
                <div className="flex items-center gap-4 w-full md:w-auto">
                    <div className="relative flex-1 md:w-80 group">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 group-focus-within:text-purple-500 transition-colors" />
                        <Input 
                            placeholder="Filter Services..." 
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            className="h-14 bg-accent/50 border-2 border-border pl-12 rounded-2xl font-bold text-xs uppercase"
                        />
                    </div>
                    <Button onClick={() => { setEditingService(null); setForm(initialFormState); setIsDialogOpen(true); }} className="h-14 px-8 bg-purple-600 hover:bg-purple-700 text-white font-black uppercase text-[10px] rounded-2xl shadow-xl border-b-4 border-purple-950 active:border-b-0 transition-all">
                        <Plus className="mr-2 w-5 h-5" /> ADD SERVICE
                    </Button>
                </div>
            </div>

            <Card className="bg-card border-2 border-border rounded-[3rem] overflow-hidden shadow-xl border-b-[20px] border-b-border">
                <Table>
                    <TableHeader className="bg-muted">
                        <TableRow className="border-b-2 border-border hover:bg-transparent">
                            <TableHead className="px-8 py-6 font-black uppercase text-[10px] tracking-widest text-gray-500">SERVICE IDENTITY</TableHead>
                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">DURATION NODE</TableHead>
                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">MAGNITUDE (₹)</TableHead>
                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">STATUS</TableHead>
                            <TableHead className="text-right px-8 font-black uppercase text-[10px] tracking-widest text-gray-500">ACTIONS</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {isLoading ? (
                            <TableRow><TableCell colSpan={5} className="h-40 text-center"><Loader2 className="animate-spin mx-auto w-10 h-10 text-purple-500" /></TableCell></TableRow>
                        ) : filtered.length > 0 ? (
                            filtered.map(service => (
                                <TableRow key={service.id} className="border-b border-border hover:bg-accent/50 transition-colors group">
                                    <TableCell className="px-8 py-6">
                                        <div className="flex flex-col text-left">
                                            <span className="text-sm font-black uppercase italic text-foreground leading-none">{service.name}</span>
                                            <span className="text-[9px] font-bold text-gray-500 uppercase mt-1 tracking-widest">{service.category || 'GENERAL'}</span>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-2 text-xs font-black text-muted-foreground">
                                            <Clock className="w-3 h-3 text-purple-500" /> {service.duration || '0'} MINS
                                        </div>
                                    </TableCell>
                                    <TableCell><span className="text-lg font-black text-foreground italic">₹{service.price || '0'}</span></TableCell>
                                    <TableCell>
                                        <Badge className={cn("px-3 py-1 font-black text-[8px] uppercase", service.status === 'active' ? "bg-emerald-600 text-white" : "bg-gray-700 text-white")}>{service.status || 'active'}</Badge>
                                    </TableCell>
                                    <TableCell className="px-8 text-right">
                                        <div className="flex justify-end gap-2">
                                            <Button size="icon" variant="ghost" onClick={() => handleEdit(service)} className="h-10 w-10 bg-accent rounded-xl text-blue-500 hover:bg-blue-600 hover:text-white transition-all"><Edit className="w-4 h-4" /></Button>
                                            <Button size="icon" variant="ghost" onClick={() => handleDelete(service.id)} className="h-10 w-10 bg-accent rounded-xl text-red-500 hover:bg-destructive hover:text-white transition-all"><Trash2 className="w-4 h-4" /></Button>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))
                        ) : (
                            <TableRow><TableCell colSpan={5} className="h-40 text-center opacity-30 italic font-black uppercase text-sm">Service Hub Clear • Awaiting Signal</TableCell></TableRow>
                        )}
                    </TableBody>
                </Table>
            </Card>

            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent className="max-w-2xl bg-background border-4 border-black text-foreground rounded-[3rem] p-0 overflow-hidden shadow-2xl m-2">
                    <DialogHeader className="p-8 bg-muted border-b-8 border-purple-600 flex flex-row items-center justify-between">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-purple-600 rounded-2xl shadow-xl text-white"><Zap className="w-8 h-8" /></div>
                            <div className="text-left">
                                <DialogTitle className="text-2xl font-black italic uppercase tracking-tighter">Service Profile</DialogTitle>
                                <DialogDescription className="text-gray-500 font-bold uppercase text-[9px]">Configure Professional Offering</DialogDescription>
                            </div>
                        </div>
                        <Button variant="ghost" size="icon" onClick={() => setIsDialogOpen(false)} className="rounded-full h-10 w-10 p-0 hover:bg-black/5"><X className="w-6 h-6"/></Button>
                    </DialogHeader>

                    <ScrollArea className="max-h-[70vh]">
                        <div className="p-10 space-y-10 text-left">
                            <div className="space-y-4">
                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Service Name Identity*</Label>
                                <Input value={form.name} onChange={e => setForm({...form, name: e.target.value.toUpperCase()})} className="h-14 bg-accent/50 border-2 border-border rounded-xl font-black italic text-lg uppercase px-6" />
                            </div>
                            <div className="grid grid-cols-2 gap-8">
                                <div className="space-y-4">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Magnitude (Price ₹)*</Label>
                                    <Input type="number" value={form.price} onChange={e => setForm({...form, price: e.target.value})} className="h-14 bg-accent/50 border-2 border-border rounded-xl font-black italic text-lg px-6 text-emerald-600" />
                                </div>
                                <div className="space-y-4">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Temporal Duration (Mins)*</Label>
                                    <Input type="number" value={form.duration} onChange={e => setForm({...form, duration: e.target.value})} className="h-14 bg-accent/50 border-2 border-border rounded-xl font-black italic text-lg px-6" />
                                </div>
                            </div>
                            <div className="space-y-4">
                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Narrative Description</Label>
                                <Textarea value={form.description} onChange={e => setForm({...form, description: e.target.value})} className="min-h-[100px] bg-accent/50 border-2 border-border rounded-xl p-6 font-bold text-sm italic" />
                            </div>
                            <div className="grid grid-cols-2 gap-6 p-6 bg-muted rounded-2xl border border-border">
                                <div className="flex items-center justify-between">
                                    <Label className="text-[10px] font-black uppercase italic">SIGNAL ACTIVE</Label>
                                    <Switch checked={form.status === 'active'} onCheckedChange={v => setForm({...form, status: v ? 'active' : 'inactive'})} className="data-[state=checked]:bg-purple-600" />
                                </div>
                                <div className="flex items-center justify-between">
                                    <Label className="text-[10px] font-black uppercase italic">ALLOW BOOKING</Label>
                                    <Switch checked={form.allowBooking} onCheckedChange={v => setForm({...form, allowBooking: v})} className="data-[state=checked]:bg-blue-600" />
                                </div>
                            </div>
                        </div>
                    </ScrollArea>

                    <DialogFooter className="p-8 bg-muted border-t-2 border-border flex flex-row items-center justify-between gap-6">
                        <Button variant="ghost" onClick={() => setIsDialogOpen(false)} className="h-14 px-8 font-black uppercase text-[10px] text-gray-500">ABORT</Button>
                        <Button onClick={handleSave} disabled={isSaving} className="flex-1 h-14 bg-purple-600 hover:bg-purple-700 text-white font-black uppercase tracking-widest text-xs rounded-2xl shadow-xl border-b-8 border-purple-950 active:border-b-0 active:translate-y-1 transition-all">
                            {isSaving ? <Loader2 className="animate-spin mr-3 w-5 h-5" /> : <ShieldCheck className="mr-3 w-5 h-5" />} ARCHIVE SERVICE
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
