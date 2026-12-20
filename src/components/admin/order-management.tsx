'use client';

import React, { useState } from 'react';
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { collection, doc, updateDoc, query, orderBy, limit, serverTimestamp } from 'firebase/firestore';
import { 
    Truck, 
    Search, 
    Eye, 
    Loader2, 
    Package, 
    Clock, 
    CheckCircle2, 
    X,
    Filter,
    ArrowUpRight,
    Smartphone,
    User,
    CreditCard,
    MoreVertical,
    FileText,
    History,
    MapPin
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
    DropdownMenu, 
    DropdownMenuContent, 
    DropdownMenuItem, 
    DropdownMenuTrigger,
    DropdownMenuSeparator
} from '@/components/ui/dropdown-menu';

const statusColors: any = {
    pending: 'bg-orange-500',
    confirmed: 'bg-blue-500',
    processing: 'bg-purple-500',
    delivered: 'bg-green-600',
    cancelled: 'bg-red-600',
    refunded: 'bg-gray-600'
};

export function OrderManagement() {
    const { firestore } = useFirebase();
    const { toast } = useToast();
    const [search, setSearch] = useState('');
    const [selectedOrder, setSelectedOrder] = useState<any>(null);
    const [isDetailsOpen, setIsDetailsOpen] = useState(false);

    const ordersRef = useMemoFirebase(() => {
        if (!firestore) return null;
        return query(collection(firestore, 'invoices'), orderBy('createdAt', 'desc'), limit(100));
    }, [firestore]);

    const { data: orders, isLoading } = useCollection(ordersRef);

    const handleUpdateStatus = async (id: string, newStatus: string) => {
        if (!firestore) return;
        try {
            await updateDoc(doc(firestore, 'invoices', id), { status: newStatus, updatedAt: serverTimestamp() });
            toast({ title: "ORDER SIGNAL UPDATED", description: `Node moved to ${newStatus.toUpperCase()} protocol.` });
        } catch (e) {
            console.error("Update order status error:", e);
            toast({ variant: 'destructive', title: "Update Failed" });
        }
    };

    const filtered = orders?.filter(o => 
        (o.clientName?.toLowerCase() || '').includes(search.toLowerCase()) || 
        (o.invoiceNo?.toLowerCase() || '').includes(search.toLowerCase())
    ) || [];

    return (
        <div className="space-y-8 animate-in fade-in duration-500 pb-20">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6 border-b-2 border-white/5 pb-8">
                <div className="flex items-center gap-6 text-left">
                    <div className="p-4 bg-orange-600 rounded-3xl shadow-xl transform rotate-3 border-2 border-black/10"><Truck className="w-10 h-10 text-white" /></div>
                    <div>
                        <h2 className="text-3xl font-black italic uppercase tracking-tighter text-white leading-none">Order Logic Hub</h2>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-2">Managing Flow Transitions</p>
                    </div>
                </div>
                <div className="relative w-full md:w-96 group">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 group-focus-within:text-orange-500" />
                    <Input 
                        placeholder="Search Identity or ID..." 
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        className="h-14 bg-[#161b22] border-2 border-white/5 pl-12 rounded-2xl font-bold text-xs uppercase"
                    />
                </div>
            </div>

            <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] overflow-hidden shadow-2xl border-b-[20px]">
                <Table>
                    <TableHeader className="bg-black/30">
                        <TableRow className="border-b-2 border-white/5 hover:bg-transparent">
                            <TableHead className="px-8 py-6 font-black uppercase text-[10px] tracking-widest text-gray-500">MISSION ID</TableHead>
                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">CLIENT NODE</TableHead>
                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">MAGNITUDE (₹)</TableHead>
                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">FLOW STATUS</TableHead>
                            <TableHead className="text-right px-8 font-black uppercase text-[10px] tracking-widest text-gray-500">ACTIONS</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {isLoading ? (
                            <TableRow><TableCell colSpan={5} className="h-40 text-center"><Loader2 className="animate-spin mx-auto w-10 h-10 text-orange-500" /></TableCell></TableRow>
                        ) : filtered.map(order => (
                            <TableRow key={order.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors group">
                                <TableCell className="px-8 py-8 font-black text-orange-500 italic text-base">#{order.invoiceNo || order.id.slice(0, 8).toUpperCase()}</TableCell>
                                <TableCell>
                                    <div className="flex flex-col text-left">
                                        <span className="text-sm font-black uppercase italic text-white">{order.clientName}</span>
                                        <span className="text-[10px] font-bold text-gray-500">{order.clientMobile}</span>
                                    </div>
                                </TableCell>
                                <TableCell><span className="text-lg font-black text-white italic">₹{order.totalAmount}</span></TableCell>
                                <TableCell>
                                    <Badge className={cn("px-4 py-1 font-black text-[8px] uppercase border-none", statusColors[order.status?.toLowerCase()] || 'bg-gray-600')}>
                                        {order.status}
                                    </Badge>
                                </TableCell>
                                <TableCell className="px-8 text-right">
                                    <div className="flex justify-end gap-2">
                                        <Button onClick={() => { setSelectedOrder(order); setIsDetailsOpen(true); }} size="sm" variant="ghost" className="bg-white/5 rounded-xl h-10 px-4 font-black uppercase text-[8px] text-blue-400">VIEW NODE</Button>
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button variant="ghost" size="icon" className="h-10 w-10 bg-white/5 rounded-xl text-gray-500 hover:text-white"><MoreVertical className="w-4 h-4" /></Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end" className="bg-[#161b22] border-4 border-black text-white rounded-2xl p-2 w-48">
                                                {Object.keys(statusColors).map(st => (
                                                    <DropdownMenuItem key={st} onClick={() => handleUpdateStatus(order.id, st)} className="p-3 font-black uppercase text-[9px] hover:bg-white/5 cursor-pointer rounded-xl">{st}</DropdownMenuItem>
                                                ))}
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </Card>

            <Dialog open={isDetailsOpen} onOpenChange={setIsDetailsOpen}>
                <DialogContent className="max-w-3xl bg-[#0d1117] border-4 border-black text-white rounded-[3rem] p-0 overflow-hidden shadow-2xl">
                    <DialogHeader className="p-8 bg-black border-b-8 border-orange-600 flex flex-row items-center justify-between">
                         <div className="flex items-center gap-4">
                            <div className="p-3 bg-orange-600 rounded-2xl shadow-xl"><Package className="w-8 h-8" /></div>
                            <div>
                                <DialogTitle className="text-2xl font-black italic uppercase tracking-tighter">Order Signal Analysis</DialogTitle>
                                <DialogDescription className="text-gray-500 font-bold uppercase text-[9px]">ID: {selectedOrder?.id}</DialogDescription>
                            </div>
                        </div>
                    </DialogHeader>

                    <ScrollArea className="max-h-[70vh]">
                        <div className="p-10 space-y-10 text-left">
                            <div className="grid grid-cols-2 gap-8">
                                <div className="space-y-4">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Customer Profile</Label>
                                    <div className="p-6 bg-black/40 rounded-[2rem] border-2 border-white/5 space-y-3">
                                        <div className="flex items-center gap-3"><User className="w-4 h-4 text-blue-500" /><span className="text-sm font-black italic uppercase">{selectedOrder?.clientName}</span></div>
                                        <div className="flex items-center gap-3"><Smartphone className="w-4 h-4 text-emerald-500" /><span className="text-sm font-black font-mono">{selectedOrder?.clientMobile}</span></div>
                                        <div className="flex items-center gap-3"><MapPin className="w-4 h-4 text-red-500" /><span className="text-[10px] font-bold text-gray-400 uppercase">{selectedOrder?.clientAddress}</span></div>
                                    </div>
                                </div>
                                <div className="space-y-4">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Financial Settlement</Label>
                                    <div className="p-6 bg-black/40 rounded-[2rem] border-2 border-white/5 space-y-3">
                                        <div className="flex justify-between items-center"><span className="text-[10px] font-black text-gray-500 uppercase">Subtotal</span><span className="text-sm font-black italic">₹{selectedOrder?.subtotal}</span></div>
                                        <div className="flex justify-between items-center"><span className="text-[10px] font-black text-gray-500 uppercase">Tax Sync</span><span className="text-sm font-black italic">₹{selectedOrder?.taxAmount || 0}</span></div>
                                        <div className="h-[1px] bg-white/5"></div>
                                        <div className="flex justify-between items-center"><span className="text-[10px] font-black text-emerald-500 uppercase">Total Load</span><span className="text-2xl font-black italic text-emerald-500">₹{selectedOrder?.totalAmount}</span></div>
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-4">
                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Asset Matrix (Items)</Label>
                                <div className="space-y-3">
                                    {selectedOrder?.items?.map((item: any, i: number) => (
                                        <div key={i} className="p-4 bg-white/5 rounded-2xl flex justify-between items-center border border-white/5">
                                            <div className="flex items-center gap-4">
                                                <div className="w-10 h-10 bg-black rounded-lg flex items-center justify-center font-black text-xs text-orange-500 border border-orange-500/20">{i+1}</div>
                                                <span className="font-black italic uppercase text-xs">{item.description || item.name}</span>
                                            </div>
                                            <div className="text-right">
                                                <span className="text-[10px] font-black text-gray-500 uppercase">{item.qty} UNITS x ₹{item.rate}</span>
                                                <p className="text-sm font-black text-white italic leading-none mt-1">₹{item.amount}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </ScrollArea>

                    <DialogFooter className="p-8 bg-black border-t-2 border-white/5">
                        <Button variant="ghost" onClick={() => setIsDetailsOpen(false)} className="w-full h-14 bg-white/5 rounded-2xl font-black uppercase text-[10px] text-gray-400">CLOSE LOG</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}