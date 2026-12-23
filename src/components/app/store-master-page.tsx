
'use client';

import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
    Plus, 
    Building2, 
    Trash2, 
    Edit, 
    MapPin, 
    Smartphone, 
    Globe, 
    ShieldCheck, 
    Zap, 
    RefreshCw, 
    CheckCircle2, 
    Loader2,
    MoreVertical,
    Search,
    Store,
    Ticket,
    Fingerprint,
    X,
    ArrowLeft
} from 'lucide-react';
import { useUser, useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import { collection, addDoc, doc, deleteDoc, updateDoc, serverTimestamp, query, orderBy, getDoc, increment } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export default function StoreMasterPage() {
    const { user } = useUser();
    const { firestore } = useFirebase();
    const { toast } = useToast();
    
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [editingStore, setEditingStore] = useState<any>(null);

    const storesRef = useMemoFirebase(() => {
        if (!firestore || !user) return null;
        return query(collection(firestore, 'users', user.uid, 'stores'), orderBy('createdAt', 'desc'));
    }, [firestore, user]);

    const { data: stores, isLoading } = useCollection(storesRef);

    const [formData, setFormData] = useState({
        name: '',
        code: '',
        branch: '',
        owner: '',
        mobile: '',
        email: '',
        address: '',
        city: '',
        state: '',
        gstin: '',
        affiliateId: '',
        promoCode: '',
        status: 'Active'
    });

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user || !firestore) return;
        setIsSaving(true);

        const payload = {
            ...formData,
            updatedAt: serverTimestamp(),
            createdAt: editingStore ? editingStore.createdAt : serverTimestamp()
        };

        try {
            // Reward Affiliate Logic (Only on New Store Enrollment; gracefully skipped if restricted by rules)
            if (!editingStore && formData.affiliateId) {
                try {
                    const affiliateRef = doc(firestore, 'sena_members', formData.affiliateId);
                    const affDoc = await getDoc(affiliateRef);
                    if (affDoc.exists()) {
                        await updateDoc(affiliateRef, {
                            wallet: increment(500), // Commission for adding a vendor
                            onboardedCount: increment(1)
                        });
                        toast({ title: "Affiliate Reward Synced ✓" });
                    }
                } catch (affErr: any) {
                    console.warn("Affiliate reward update skipped:", affErr?.code || affErr?.message);
                }
            }

            // Reward Promo Code Logic (gracefully skipped if restricted by rules)
            if (!editingStore && formData.promoCode) {
                try {
                    const promoRef = doc(firestore, 'promo_codes', formData.promoCode.toUpperCase());
                    const promoDoc = await getDoc(promoRef);
                    if (promoDoc.exists()) {
                        await updateDoc(promoRef, { uses: increment(1) });
                    }
                } catch (promoErr: any) {
                    console.warn("Promo code update skipped:", promoErr?.code || promoErr?.message);
                }
            }

            if (editingStore) {
                await updateDoc(doc(firestore, 'users', user.uid, 'stores', editingStore.id), payload);
                toast({ title: "Store Node Updated ✓" });
            } else {
                await addDoc(collection(firestore, 'users', user.uid, 'stores'), payload);
                toast({ title: "New Store Synchronized ✓" });
            }
            setIsFormOpen(false);
            setEditingStore(null);
            setFormData({ name: '', code: '', branch: '', owner: '', mobile: '', email: '', address: '', city: '', state: '', gstin: '', affiliateId: '', promoCode: '', status: 'Active' });
        } catch (e) {
            console.error("Save store node error:", e);
            toast({ variant: 'destructive', title: "Sync Failed" });
        } finally {
            setIsSaving(false);
        }
    };

    const handleEdit = (store: any) => {
        setEditingStore(store);
        setFormData({ ...store });
        setIsFormOpen(true);
    };

    const handleDelete = async (id: string) => {
        if (!user || !firestore) return;
        if (!confirm("Purge this store node?")) return;
        try {
            await deleteDoc(doc(firestore, 'users', user.uid, 'stores', id));
            toast({ title: "Node Terminated", variant: 'destructive' });
        } catch (e) { console.error("Delete store node error:", e); toast({ variant: 'destructive', title: "Action Failed" }); }
    };

    const filteredStores = stores?.filter(s => 
        s.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
        s.city.toLowerCase().includes(searchQuery.toLowerCase())
    ) || [];

    return (
        <div className="h-full bg-[#f8f9fa] dark:bg-[#0a0a0b] flex flex-col transition-all duration-500 overflow-hidden">
            <div className="p-4 sm:p-10 max-w-[1600px] mx-auto w-full space-y-10 pb-32">
                
                <div className="flex flex-col md:flex-row items-center justify-between gap-8 border-b-4 border-black bg-white dark:bg-[#161b22] p-8 rounded-[3rem] shadow-2xl border-b-[15px]">
                    <div className="flex items-center gap-6">
                        <div className="p-4 bg-blue-600 rounded-3xl shadow-xl transform -rotate-3"><Building2 className="w-12 h-12 text-white" /></div>
                        <div>
                            <h1 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter leading-none text-foreground">Store Master Hub</h1>
                            <p className="text-[10px] font-black text-gray-500 uppercase tracking-[0.5em] mt-3 italic">Universal Multi-Branch ERP Suite V15.0</p>
                        </div>
                    </div>
                    <Button 
                        onClick={() => { setEditingStore(null); setIsFormOpen(true); }}
                        className="w-full md:w-auto h-16 px-10 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-sm rounded-2xl shadow-xl border-b-8 border-blue-950 active:border-b-0 transition-all"
                    >
                        <Plus className="mr-3 w-6 h-6" /> ENROLL NEW BRANCH
                    </Button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
                    {isLoading ? (
                        Array(3).fill(0).map((_, i) => <div key={i} className="h-64 bg-black/5 animate-pulse rounded-[3rem]"></div>)
                    ) : filteredStores.map((store) => (
                        <Card key={store.id} className="bg-white dark:bg-[#161b22] border-[4px] border-black rounded-[3rem] overflow-hidden group hover:border-blue-600 transition-all border-b-[15px] shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] relative active:translate-x-1 active:translate-y-1 active:shadow-none">
                            <div className="p-8 space-y-6">
                                <div className="flex justify-between items-start">
                                    <div className="p-4 bg-blue-500/10 rounded-2xl border-2 border-black/5 group-hover:rotate-6 transition-all">
                                        <Store className="w-8 h-8 text-blue-500" />
                                    </div>
                                    <Badge className={cn("px-4 py-1 border-none font-black text-[9px] uppercase", store.status === 'Active' ? 'bg-green-600 text-white' : 'bg-red-600 text-white')}>
                                        {store.status}
                                    </Badge>
                                </div>
                                <div className="space-y-2">
                                    <h3 className="text-2xl font-black italic uppercase text-foreground leading-none truncate">{store.name}</h3>
                                    <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2 italic">
                                        <Zap className="w-3 h-3 text-yellow-500" /> ID: {store.code || 'SUP-000'}
                                    </p>
                                </div>
                                <div className="space-y-4 pt-4 border-t-2 border-black/5">
                                    <p className="text-xs font-black text-gray-400 flex items-center gap-3 italic"><MapPin className="w-4 h-4 text-emerald-500" /> {store.city}, {store.state}</p>
                                    <p className="text-xs font-black text-gray-400 flex items-center gap-3 italic"><Smartphone className="w-4 h-4 text-blue-500" /> {store.mobile}</p>
                                </div>
                                <div className="flex gap-2 pt-4">
                                    <Button onClick={() => handleEdit(store)} variant="ghost" className="flex-1 bg-black text-white hover:bg-gray-800 rounded-xl font-black uppercase text-[9px] h-11 border-b-4 border-gray-700">EDIT NODE</Button>
                                    <Button onClick={() => handleDelete(store.id)} variant="ghost" size="icon" className="h-11 w-11 bg-red-500/10 text-red-500 rounded-xl hover:bg-red-500 hover:text-white transition-all"><Trash2 className="w-4 h-4" /></Button>
                                </div>
                            </div>
                        </Card>
                    ))}
                </div>
            </div>

            <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
                <DialogContent className="max-w-[95vw] sm:max-w-4xl bg-white dark:bg-[#161b22] border-[4px] border-black rounded-[2rem] sm:rounded-[3rem] p-0 overflow-hidden shadow-2xl m-1 sm:m-2 flex flex-col h-[92vh]">
                    <DialogHeader className="p-5 sm:p-8 bg-black text-white border-b-[6px] border-blue-600 shrink-0">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4">
                                <div className="p-2 sm:p-3 bg-blue-600 rounded-xl shadow-lg transform rotate-[-3deg]"><Store className="w-5 h-5 sm:w-8 h-8 text-white" /></div>
                                <div>
                                    <DialogTitle className="text-lg sm:text-2xl font-black italic uppercase tracking-tighter">Enroll Store Node</DialogTitle>
                                    <DialogDescription className="text-[7px] sm:text-[9px] font-bold text-gray-500 uppercase tracking-widest mt-1">Multi-Branch Indexing Protocol</DialogDescription>
                                </div>
                            </div>
                            <DialogClose asChild>
                                <Button variant="ghost" size="icon" className="h-10 w-10 text-gray-500 hover:bg-white/5 rounded-full"><X className="w-6 h-6"/></Button>
                            </DialogClose>
                        </div>
                    </DialogHeader>

                    <ScrollArea className="flex-1">
                        <form onSubmit={handleSave} className="p-6 sm:p-10 space-y-10 pb-32">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-10">
                                <div className="space-y-3">
                                    <Label className="text-[9px] font-black uppercase text-gray-500 tracking-widest ml-1">Master Store Name*</Label>
                                    <Input value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="h-14 sm:h-16 bg-black/5 dark:bg-black/20 border-2 border-black rounded-xl font-black italic text-base sm:text-xl uppercase px-6" required />
                                </div>
                                <div className="space-y-3">
                                    <Label className="text-[9px] font-black uppercase text-gray-500 tracking-widest ml-1">Branch Code (Unique ID)*</Label>
                                    <Input value={formData.code} onChange={e => setFormData({...formData, code: e.target.value.toUpperCase()})} className="h-14 sm:h-16 bg-black/5 dark:bg-black/20 border-2 border-black rounded-xl font-black text-base sm:text-xl tracking-[0.2em] px-6" placeholder="e.g. MUM-G-01" required />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-10 p-6 sm:p-8 bg-blue-600/5 rounded-[2rem] border-2 border-dashed border-blue-500/20">
                                <div className="space-y-3">
                                    <Label className="text-[9px] font-black uppercase text-blue-600 tracking-widest ml-2 flex items-center gap-2"><Fingerprint className="w-4 h-4"/> Affiliate ID (Master ID)</Label>
                                    <Input value={formData.affiliateId} onChange={e => setFormData({...formData, affiliateId: e.target.value})} className="h-12 sm:h-14 bg-white dark:bg-black border-2 border-blue-600 rounded-xl font-black italic text-blue-600 px-6 uppercase" placeholder="SUP-M-XXXX" />
                                    <p className="text-[7px] font-bold text-gray-500">Crediting Commission to this Operator Node.</p>
                                </div>
                                <div className="space-y-3">
                                    <Label className="text-[9px] font-black uppercase text-[#FF8C00] tracking-widest ml-2 flex items-center gap-2"><Ticket className="w-4 h-4"/> YouTuber / Promo Code</Label>
                                    <Input value={formData.promoCode} onChange={e => setFormData({...formData, promoCode: e.target.value.toUpperCase()})} className="h-12 sm:h-14 bg-white dark:bg-black border-2 border-[#FF8C00] rounded-xl font-black italic text-[#FF8C00] px-6" placeholder="PROMO50" />
                                    <p className="text-[7px] font-bold text-gray-500">Tracking Influencer Outreach Signal.</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-8">
                                <div className="space-y-2">
                                    <Label className="text-[9px] font-black uppercase text-gray-500 tracking-widest ml-1">Owner Name</Label>
                                    <Input value={formData.owner} onChange={e => setFormData({...formData, owner: e.target.value})} className="h-12 bg-black/5 border-none rounded-xl font-bold uppercase" />
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-[9px] font-black uppercase text-gray-500 tracking-widest ml-1">Signal Line (Mobile)*</Label>
                                    <Input value={formData.mobile} onChange={e => setFormData({...formData, mobile: e.target.value})} className="h-12 bg-black/5 border-none rounded-xl font-black tracking-widest" required />
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-[9px] font-black uppercase text-gray-500 tracking-widest ml-1">City Hub</Label>
                                    <Input value={formData.city} onChange={e => setFormData({...formData, city: e.target.value})} className="h-12 bg-black/5 border-none rounded-xl font-black uppercase italic" />
                                </div>
                            </div>
                        </form>
                    </ScrollArea>

                    <DialogFooter className="p-6 sm:p-10 bg-black border-t-[6px] border-blue-600 flex flex-row items-center justify-between gap-4 shrink-0">
                        <DialogClose asChild><Button variant="ghost" className="h-12 sm:h-14 px-6 sm:px-10 font-black uppercase text-[8px] sm:text-[10px] text-gray-500 hover:text-white">ABORT</Button></DialogClose>
                        <Button onClick={handleSave} disabled={isSaving} className="flex-1 h-12 sm:h-16 bg-green-600 hover:bg-green-700 text-white font-black uppercase tracking-widest text-xs sm:text-base rounded-2xl shadow-xl border-b-6 border-green-950 active:border-b-0 active:translate-y-1 transition-all">
                            {isSaving ? <Loader2 className="animate-spin mr-3" /> : <ShieldCheck className="mr-3 w-6 h-6" />} AUTHORIZE NODE
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
