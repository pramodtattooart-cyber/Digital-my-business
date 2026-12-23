
'use client';

import React, { useState } from 'react';
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { collection, doc, addDoc, updateDoc, deleteDoc, serverTimestamp, query, orderBy } from 'firebase/firestore';
import { 
    ShoppingBag, 
    Plus, 
    Search, 
    Edit, 
    Trash2, 
    Loader2, 
    ImageIcon, 
    Package, 
    Tag, 
    IndianRupee, 
    Zap, 
    X,
    Filter,
    ArrowUpRight,
    Star,
    Sparkles,
    ShieldCheck
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError, type SecurityRuleContext } from '@/firebase/errors';

export function ProductManagement() {
    const { firestore, user } = useFirebase();
    const { toast } = useToast();
    const [search, setSearch] = useState('');
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [editingProduct, setEditingProduct] = useState<any>(null);

    const productsRef = useMemoFirebase(() => {
        if (!firestore || !user) return null;
        return query(collection(firestore, 'products'), orderBy('updatedAt', 'desc'));
    }, [firestore, user?.uid]);

    const { data: products, isLoading } = useCollection(productsRef);

    const initialFormState = {
        name: '',
        sku: '',
        price: '',
        salePrice: '',
        stock: '',
        category: '',
        vendor: '',
        description: '',
        isFeatured: false,
        isBestseller: false,
        isNew: false,
        status: 'published',
        imageUrl: ''
    };

    const [form, setForm] = useState(initialFormState);

    const handleEdit = (product: any) => {
        setEditingProduct(product);
        setForm({
            ...product,
            price: product.price?.toString() || '0',
            salePrice: product.salePrice?.toString() || '0',
            stock: product.stock?.toString() || '0',
        });
        setIsDialogOpen(true);
    };

    const handleDelete = (id: string) => {
        if (!firestore) return;
        if (!confirm("Confirm permanent purge of this product?")) return;
        
        const docRef = doc(firestore, 'products', id);
        deleteDoc(docRef)
            .then(() => {
                toast({ title: "PRODUCT PURGED", description: "Node removed from global registry." });
            })
            .catch(async (error) => {
                console.error("Delete product error:", error);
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
            salePrice: Number(form.salePrice),
            stock: Number(form.stock),
            updatedAt: serverTimestamp(),
        };

        if (editingProduct) {
            const docRef = doc(firestore, 'products', editingProduct.id);
            updateDoc(docRef, payload)
                .then(() => {
                    toast({ title: "PRODUCT SYNCED", description: "Identity updated successfully." });
                    setIsDialogOpen(false);
                })
                .catch(async (error) => {
                    console.error("Update product error:", error);
                    const permissionError = new FirestorePermissionError({
                        path: docRef.path,
                        operation: 'update',
                        requestResourceData: payload,
                    } satisfies SecurityRuleContext);
                    errorEmitter.emit('permission-error', permissionError);
                })
                .finally(() => setIsSaving(false));
        } else {
            const colRef = collection(firestore, 'products');
            addDoc(colRef, { ...payload, createdAt: serverTimestamp() })
                .then(() => {
                    toast({ title: "PRODUCT ENROLLED", description: "New node added to the network." });
                    setIsDialogOpen(false);
                })
                .catch(async (error) => {
                    console.error("Create product error:", error);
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

    const filtered = products?.filter(p => p.name.toLowerCase().includes(search.toLowerCase()) || p.sku?.toLowerCase().includes(search.toLowerCase())) || [];

    return (
        <div className="space-y-8 animate-in fade-in duration-500 pb-20 text-left">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6 border-b-2 border-border pb-8">
                <div className="flex items-center gap-6">
                    <div className="p-4 bg-yellow-600 rounded-3xl shadow-xl transform rotate-3 border-2 border-black/10"><ShoppingBag className="w-10 h-10 text-white" /></div>
                    <div className="text-left">
                        <h2 className="text-3xl font-black italic uppercase tracking-tighter text-foreground leading-none">Product Master</h2>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-2">Managing {products?.length || 0} Global Assets</p>
                    </div>
                </div>
                <div className="flex items-center gap-4 w-full md:w-auto">
                    <div className="relative flex-1 md:w-80 group">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 group-focus-within:text-yellow-500" />
                        <Input 
                            placeholder="Search SKU or Name..." 
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            className="h-14 bg-accent/50 border-2 border-border rounded-2xl pl-12 font-bold text-xs uppercase"
                        />
                    </div>
                    <Button onClick={() => { setEditingProduct(null); setForm(initialFormState); setIsDialogOpen(true); }} className="h-14 px-8 bg-yellow-600 hover:bg-yellow-700 text-white font-black uppercase text-[10px] rounded-2xl shadow-xl border-b-4 border-yellow-950 active:border-b-0 transition-all">
                        <Plus className="mr-2 w-5 h-5" /> ENROLL ASSET
                    </Button>
                </div>
            </div>

            <Card className="bg-card border-2 border-border rounded-[3rem] overflow-hidden shadow-xl border-b-[20px] border-b-border">
                <Table>
                    <TableHeader className="bg-muted">
                        <TableRow className="border-b-2 border-border hover:bg-transparent">
                            <TableHead className="px-8 py-6 font-black uppercase text-[10px] tracking-widest text-gray-500">ASSET NODE</TableHead>
                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">SKU IDENTITY</TableHead>
                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500 text-center">STOCK PULSE</TableHead>
                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">CAPITAL (₹)</TableHead>
                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">STATUS</TableHead>
                            <TableHead className="text-right px-8 font-black uppercase text-[10px] tracking-widest text-gray-500">ACTIONS</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {isLoading ? (
                            <TableRow><TableCell colSpan={6} className="h-40 text-center"><Loader2 className="animate-spin mx-auto w-10 h-10 text-yellow-500" /></TableCell></TableRow>
                        ) : filtered.map(product => (
                            <TableRow key={product.id} className="border-b border-border hover:bg-accent/50 transition-colors group">
                                <TableCell className="px-8 py-6">
                                    <div className="flex items-center gap-4">
                                        <div className="w-12 h-12 rounded-xl bg-background border-2 border-border overflow-hidden flex items-center justify-center shadow-md">
                                            {product.imageUrl ? <img src={product.imageUrl} className="object-cover w-full h-full" /> : <Package className="w-6 h-6 text-muted-foreground/30" />}
                                        </div>
                                        <div className="flex flex-col text-left">
                                            <span className="text-sm font-black uppercase italic text-foreground leading-none">{product.name}</span>
                                            <span className="text-[9px] font-bold text-gray-500 uppercase mt-1 tracking-widest">{product.category}</span>
                                        </div>
                                    </div>
                                </TableCell>
                                <TableCell><code className="text-[10px] font-mono text-yellow-600 bg-yellow-500/10 px-2 py-0.5 rounded">{product.sku || 'N/A'}</code></TableCell>
                                <TableCell className="text-center">
                                    <Badge className={cn("px-3 py-0.5 font-black text-[9px] border-none", (product.stock || 0) < 5 ? "bg-red-600" : "bg-emerald-600")}>
                                        {product.stock || 0} UNITS
                                    </Badge>
                                </TableCell>
                                <TableCell>
                                    <div className="flex flex-col text-left leading-none">
                                        <span className="text-lg font-black text-foreground italic">₹{product.salePrice}</span>
                                        <span className="text-[8px] text-muted-foreground line-through">₹{product.price}</span>
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <Badge className={cn("px-3 py-1 font-black text-[8px] uppercase", product.status === 'published' ? "bg-blue-600" : "bg-gray-700")}>{product.status || 'draft'}</Badge>
                                </TableCell>
                                <TableCell className="px-8 text-right">
                                    <div className="flex justify-end gap-2">
                                        <Button size="icon" variant="ghost" onClick={() => handleEdit(product)} className="h-10 w-10 bg-accent rounded-xl hover:bg-primary hover:text-white text-blue-500"><Edit className="w-4 h-4" /></Button>
                                        <Button size="icon" variant="ghost" onClick={() => handleDelete(product.id)} className="h-10 w-10 bg-accent rounded-xl hover:bg-destructive hover:text-white text-red-500"><Trash2 className="w-4 h-4" /></Button>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </Card>

            {/* Product Dialog */}
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent className="max-w-4xl bg-background border-4 border-black text-foreground rounded-[3rem] p-0 overflow-hidden shadow-2xl m-2">
                    <DialogHeader className="p-8 bg-muted border-b-8 border-yellow-600 flex flex-row items-center justify-between">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-yellow-600 rounded-2xl shadow-xl text-white"><Package className="w-8 h-8" /></div>
                            <div className="text-left">
                                <DialogTitle className="text-2xl font-black italic uppercase tracking-tighter">Asset Indexing</DialogTitle>
                                <DialogDescription className="text-gray-500 font-bold uppercase text-[9px] tracking-widest">Configure Global Product Node</DialogDescription>
                            </div>
                        </div>
                        <Button variant="ghost" onClick={() => setIsDialogOpen(false)} className="rounded-full h-10 w-10 p-0 hover:bg-black/5"><X className="w-6 h-6"/></Button>
                    </DialogHeader>

                    <ScrollArea className="max-h-[70vh]">
                        <div className="p-10 space-y-10">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-left">
                                <div className="space-y-4">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Asset Identity Name*</Label>
                                    <Input value={form.name} onChange={e => setForm({...form, name: e.target.value.toUpperCase()})} className="h-14 bg-accent/50 border-2 border-border rounded-xl font-black italic text-lg uppercase px-6" />
                                </div>
                                <div className="space-y-4">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">SKU Identification Node*</Label>
                                    <Input value={form.sku} onChange={e => setForm({...form, sku: e.target.value.toUpperCase()})} className="h-14 bg-accent/50 border-2 border-border rounded-xl font-black italic text-lg uppercase px-6 text-yellow-600" />
                                </div>
                                <div className="space-y-4">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">MRP Price (₹)*</Label>
                                    <Input type="number" value={form.price} onChange={e => setForm({...form, price: e.target.value})} className="h-14 bg-accent/50 border-2 border-border rounded-xl font-black italic text-lg px-6" />
                                </div>
                                <div className="space-y-4">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Supreme Offer Price (₹)*</Label>
                                    <Input type="number" value={form.salePrice} onChange={e => setForm({...form, salePrice: e.target.value})} className="h-14 bg-accent/50 border-2 border-border rounded-xl font-black italic text-lg px-6 text-emerald-600" />
                                </div>
                                <div className="space-y-4">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Current Stock Load*</Label>
                                    <Input type="number" value={form.stock} onChange={e => setForm({...form, stock: e.target.value})} className="h-14 bg-accent/50 border-2 border-border rounded-xl font-black italic text-lg px-6" />
                                </div>
                                <div className="space-y-4">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Category Hub</Label>
                                    <Select value={form.category} onValueChange={v => setForm({...form, category: v})}>
                                        <SelectTrigger className="h-14 bg-accent/50 border-2 border-border rounded-xl font-black uppercase italic">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent className="bg-background border-4 border-black">
                                            <SelectItem value="ELECTRONICS">ELECTRONICS</SelectItem>
                                            <SelectItem value="FASHION">FASHION</SelectItem>
                                            <SelectItem value="SERVICES">SERVICES</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            <div className="space-y-4 text-left">
                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Asset Narrative (Description)</Label>
                                <Textarea value={form.description} onChange={e => setForm({...form, description: e.target.value})} className="min-h-[120px] bg-accent/50 border-2 border-border rounded-2xl p-6 font-bold text-sm italic" />
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 p-6 bg-muted rounded-[2rem] border-2 border-dashed border-border">
                                <ToggleNode label="FEATURED" active={form.isFeatured} onChange={v => setForm({...form, isFeatured: v})} />
                                <ToggleNode label="BESTSELLER" active={form.isBestseller} onChange={v => setForm({...form, isBestseller: v})} />
                                <ToggleNode label="NEW NODE" active={form.isNew} onChange={v => setForm({...form, isNew: v})} />
                                <div className="space-y-2 text-left">
                                    <Label className="text-[8px] font-black uppercase text-gray-500 tracking-widest">NODE STATUS</Label>
                                    <Switch checked={form.status === 'published'} onCheckedChange={v => setForm({...form, status: v ? 'published' : 'draft'})} />
                                </div>
                            </div>
                        </div>
                    </ScrollArea>

                    <DialogFooter className="p-8 bg-muted border-t-2 border-border flex flex-row items-center justify-between gap-6">
                        <div className="flex gap-4">
                            <Button variant="ghost" onClick={() => setIsDialogOpen(false)} className="h-14 px-8 font-black uppercase text-[10px] text-gray-500">ABORT</Button>
                        </div>
                        <Button onClick={handleSave} disabled={isSaving} className="flex-1 h-14 bg-yellow-600 hover:bg-yellow-700 text-white font-black uppercase tracking-widest text-xs rounded-2xl shadow-xl border-b-8 border-yellow-950 active:border-b-0 active:translate-y-1 transition-all">
                            {isSaving ? <Loader2 className="animate-spin mr-3 w-5 h-5" /> : <ShieldCheck className="mr-3 w-5 h-5" />} SYNC PRODUCT PROTOCOL
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}

function ToggleNode({ label, active, onChange }: any) {
    return (
        <div className="space-y-2 text-left">
            <Label className="text-[8px] font-black uppercase text-gray-500 tracking-widest">{label}</Label>
            <div className="flex items-center gap-3">
                <Switch checked={active} onCheckedChange={onChange} className="data-[state=checked]:bg-yellow-600" />
            </div>
        </div>
    );
}
