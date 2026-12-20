'use client';

import React, { useState } from 'react';
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { collection, doc, updateDoc, query, orderBy, limit, serverTimestamp } from 'firebase/firestore';
import { 
    Calendar, 
    Search, 
    Clock, 
    CheckCircle2, 
    X, 
    Loader2, 
    User, 
    Zap, 
    History,
    CalendarCheck,
    Smartphone,
    MoreVertical,
    FileText,
    ArrowUpRight,
    MapPin,
    ShieldCheck
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
    DropdownMenu, 
    DropdownMenuContent, 
    DropdownMenuItem, 
    DropdownMenuTrigger 
} from '@/components/ui/dropdown-menu';

const statusColors: any = {
    pending: 'bg-orange-500',
    confirmed: 'bg-blue-600',
    cancelled: 'bg-red-600',
    completed: 'bg-emerald-600'
};

export function BookingManagement() {
    const { firestore } = useFirebase();
    const { toast } = useToast();
    const [search, setSearch] = useState('');
    const [selectedBooking, setSelectedBooking] = useState<any>(null);
    const [isDetailsOpen, setIsDetailsOpen] = useState(false);

    const bookingsRef = useMemoFirebase(() => {
        if (!firestore) return null;
        return query(collection(firestore, 'bookings'), orderBy('createdAt', 'desc'), limit(100));
    }, [firestore]);

    const { data: bookings, isLoading } = useCollection(bookingsRef);

    const handleUpdateStatus = async (id: string, newStatus: string) => {
        if (!firestore) return;
        try {
            await updateDoc(doc(firestore, 'bookings', id), { status: newStatus, updatedAt: serverTimestamp() });
            toast({ title: "BOOKING UPDATED", description: `Signal moved to ${newStatus.toUpperCase()}.` });
        } catch (e) {
            console.error("Update booking status error:", e);
            toast({ variant: 'destructive', title: "Action Failed" });
        }
    };

    const filtered = bookings?.filter(b => (b.customerName?.toLowerCase() || '').includes(search.toLowerCase())) || [];

    return (
        <div className="space-y-8 animate-in fade-in duration-500 pb-20">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6 border-b-2 border-white/5 pb-8">
                <div className="flex items-center gap-6 text-left">
                    <div className="p-4 bg-blue-600 rounded-3xl shadow-xl transform -rotate-3 border-2 border-black/10"><CalendarCheck className="w-10 h-10 text-white" /></div>
                    <div>
                        <h2 className="text-3xl font-black italic uppercase tracking-tighter text-white leading-none">Booking Hub</h2>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-2">Managing Temporal Sequences</p>
                    </div>
                </div>
                <div className="relative w-full md:w-96 group">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 group-focus-within:text-blue-500" />
                    <Input 
                        placeholder="Search Customer..." 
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
                            <TableHead className="px-8 py-6 font-black uppercase text-[10px] tracking-widest text-gray-500">CLIENT IDENTITY</TableHead>
                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">SERVICE SIGNAL</TableHead>
                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500 text-center">TEMPORAL SLOT</TableHead>
                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">STATUS</TableHead>
                            <TableHead className="text-right px-8 font-black uppercase text-[10px] tracking-widest text-gray-500">ACTIONS</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {isLoading ? (
                            <TableRow><TableCell colSpan={5} className="h-40 text-center"><Loader2 className="animate-spin mx-auto w-10 h-10 text-blue-500" /></TableCell></TableRow>
                        ) : filtered.map(booking => (
                            <TableRow key={booking.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors group">
                                <TableCell className="px-8 py-8">
                                    <div className="flex flex-col text-left leading-none">
                                        <span className="text-sm font-black uppercase italic text-white">{booking.customerName}</span>
                                        <span className="text-[10px] font-bold text-gray-500 mt-1">{booking.mobile}</span>
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <Badge variant="outline" className="border-blue-500/20 bg-blue-500/5 text-blue-400 font-black text-[8px] px-3 uppercase tracking-tighter">
                                        {booking.serviceName || 'GENERAL SERVICE'}
                                    </Badge>
                                </TableCell>
                                <TableCell className="text-center">
                                    <div className="flex flex-col leading-none">
                                        <span className="text-xs font-black text-white italic uppercase">{booking.date}</span>
                                        <span className="text-[9px] font-bold text-gray-500 uppercase mt-1 tracking-widest">{booking.time}</span>
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <Badge className={cn("px-4 py-1 font-black text-[8px] uppercase border-none shadow-lg", statusColors[booking.status?.toLowerCase()] || 'bg-gray-600')}>
                                        {booking.status}
                                    </Badge>
                                </TableCell>
                                <TableCell className="px-8 text-right">
                                    <div className="flex justify-end gap-2">
                                        <Button onClick={() => { setSelectedBooking(booking); setIsDetailsOpen(true); }} size="sm" variant="ghost" className="bg-white/5 rounded-xl h-10 px-4 font-black uppercase text-[8px] text-blue-400">VIEW MISSION</Button>
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button variant="ghost" size="icon" className="h-10 w-10 bg-white/5 rounded-xl text-gray-500 hover:text-white"><MoreVertical className="w-4 h-4" /></Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end" className="bg-[#161b22] border-4 border-black text-white rounded-2xl p-2 w-48">
                                                {Object.keys(statusColors).map(st => (
                                                    <DropdownMenuItem key={st} onClick={() => handleUpdateStatus(booking.id, st)} className="p-3 font-black uppercase text-[9px] hover:bg-white/5 cursor-pointer rounded-xl">{st}</DropdownMenuItem>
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
                <DialogContent className="max-w-2xl bg-[#0d1117] border-4 border-black text-white rounded-[3rem] p-0 overflow-hidden shadow-2xl">
                    <DialogHeader className="p-8 bg-black border-b-8 border-blue-600 flex flex-row items-center justify-between">
                         <div className="flex items-center gap-4">
                            <div className="p-3 bg-blue-600 rounded-2xl shadow-xl"><CalendarCheck className="w-8 h-8" /></div>
                            <div>
                                <DialogTitle className="text-2xl font-black italic uppercase tracking-tighter">Booking Identity</DialogTitle>
                                <DialogDescription className="text-gray-500 font-bold uppercase text-[9px]">Neural Temporal Logic Node</DialogDescription>
                            </div>
                        </div>
                    </DialogHeader>

                    <div className="p-10 space-y-10 text-left">
                        <div className="p-8 bg-black/40 rounded-[2rem] border-2 border-white/5 flex flex-col sm:flex-row items-center justify-between gap-6">
                            <div className="flex items-center gap-5">
                                <div className="p-4 bg-white/5 rounded-2xl"><User className="w-8 h-8 text-blue-500" /></div>
                                <div className="space-y-1">
                                    <h4 className="text-2xl font-black italic uppercase text-white leading-none">{selectedBooking?.customerName}</h4>
                                    <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2"><Smartphone className="w-3 h-3"/> {selectedBooking?.mobile}</p>
                                </div>
                            </div>
                            <Badge className={cn("px-6 py-2 font-black text-[10px] uppercase border-none shadow-xl", statusColors[selectedBooking?.status?.toLowerCase()] || 'bg-gray-600')}>
                                {selectedBooking?.status}
                            </Badge>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                            <div className="space-y-4">
                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Temporal Data</Label>
                                <div className="p-6 bg-black/20 rounded-2xl border border-white/5 space-y-4">
                                    <div className="flex items-center justify-between"><span className="text-[10px] font-black text-gray-500 uppercase">Mission Date</span><span className="text-sm font-black italic text-white">{selectedBooking?.date}</span></div>
                                    <div className="flex items-center justify-between"><span className="text-[10px] font-black text-gray-500 uppercase">Neural Time</span><span className="text-sm font-black italic text-white">{selectedBooking?.time}</span></div>
                                </div>
                            </div>
                            <div className="space-y-4">
                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Service Node</Label>
                                <div className="p-6 bg-black/20 rounded-2xl border border-white/5 flex flex-col justify-center gap-2">
                                    <span className="text-lg font-black italic uppercase text-[#FF8C00] leading-none">{selectedBooking?.serviceName || 'General Service'}</span>
                                    <p className="text-[8px] font-bold text-gray-500 uppercase tracking-[0.4em]">PRO_SERVICE_INDEX_04</p>
                                </div>
                            </div>
                        </div>

                        <div className="space-y-4">
                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Mission Notes</Label>
                            <p className="p-6 bg-white/5 rounded-2xl text-xs font-bold leading-relaxed italic text-gray-400 border border-white/5">
                                "{selectedBooking?.notes || 'No protocol instructions indexed for this session.'}"
                            </p>
                        </div>
                    </div>

                    <DialogFooter className="p-8 bg-black border-t-2 border-white/5">
                        <Button variant="ghost" onClick={() => setIsDetailsOpen(false)} className="w-full h-14 bg-white/5 rounded-2xl font-black uppercase text-[10px] text-gray-500">CLOSE MISSION LOG</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}