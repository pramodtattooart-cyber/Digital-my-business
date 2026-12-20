'use client';

import React, { useState } from 'react';
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy, limit } from 'firebase/firestore';
import { 
    CreditCard, 
    Search, 
    Loader2, 
    ArrowUpRight, 
    CheckCircle2, 
    Clock, 
    X,
    Filter,
    ShieldCheck,
    Banknote,
    QrCode,
    Smartphone,
    History,
    IndianRupee,
    TrendingUp
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';

export function PaymentManagement() {
    const { firestore } = useFirebase();
    const [search, setSearch] = useState('');

    const transactionsRef = useMemoFirebase(() => {
        if (!firestore) return null;
        return query(collection(firestore, 'invoices'), orderBy('createdAt', 'desc'), limit(100));
    }, [firestore]);

    const { data: transactions, isLoading } = useCollection(transactionsRef);

    const filtered = transactions?.filter(t => 
        (t.clientName?.toLowerCase() || '').includes(search.toLowerCase()) || 
        (t.invoiceNo?.toLowerCase() || '').includes(search.toLowerCase())
    ) || [];

    return (
        <div className="space-y-8 animate-in fade-in duration-500 pb-20">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6 border-b-2 border-white/5 pb-8">
                <div className="flex items-center gap-6 text-left">
                    <div className="p-4 bg-emerald-600 rounded-3xl shadow-xl transform rotate-3 border-2 border-black/10"><CreditCard className="w-10 h-10 text-white" /></div>
                    <div>
                        <h2 className="text-3xl font-black italic uppercase tracking-tighter text-white leading-none">Payment Center</h2>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-2">Financial Flow Auditor</p>
                    </div>
                </div>
                <div className="relative w-full md:w-96 group">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 group-focus-within:text-emerald-500" />
                    <Input 
                        placeholder="Search Txn ID or Client..." 
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        className="h-14 bg-[#161b22] border-2 border-white/5 pl-12 rounded-2xl font-bold text-xs uppercase"
                    />
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <MiniStat label="TOTAL REVENUE" value="₹12.4M" icon={IndianRupee} color="text-emerald-500" />
                <MiniStat label="PENDING SYNC" value="₹450K" icon={Clock} color="text-orange-500" />
                <MiniStat label="SUCCESS RATE" value="99.2%" icon={ShieldCheck} color="text-blue-500" />
                <MiniStat label="REVENUE GROWTH" value="+15%" icon={TrendingUp} color="text-purple-500" />
            </div>

            <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] overflow-hidden shadow-2xl border-b-[20px]">
                <Table>
                    <TableHeader className="bg-black/30">
                        <TableRow className="border-b-2 border-white/5 hover:bg-transparent">
                            <TableHead className="px-8 py-6 font-black uppercase text-[10px] tracking-widest text-gray-500">TRANSACTION ID</TableHead>
                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">CLIENT / HUB</TableHead>
                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">MAGNITUDE (₹)</TableHead>
                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500 text-center">GATEWAY NODE</TableHead>
                            <TableHead className="text-right px-8 font-black uppercase text-[10px] tracking-widest text-gray-500">STATUS</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {isLoading ? (
                            <TableRow><TableCell colSpan={5} className="h-40 text-center"><Loader2 className="animate-spin mx-auto w-10 h-10 text-emerald-500" /></TableCell></TableRow>
                        ) : filtered.map(txn => (
                            <TableRow key={txn.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors group">
                                <TableCell className="px-8 py-6 font-mono text-emerald-500 font-bold uppercase text-[10px]">TXN-{txn.id.slice(0, 10).toUpperCase()}</TableCell>
                                <TableCell>
                                    <div className="flex flex-col text-left leading-none">
                                        <span className="text-sm font-black uppercase italic text-white">{txn.clientName}</span>
                                        <span className="text-[8px] font-bold text-gray-500 uppercase mt-1 tracking-widest">{txn.storeName || 'MAIN HUB'}</span>
                                    </div>
                                </TableCell>
                                <TableCell><span className="text-lg font-black text-white italic">₹{Number(txn.totalAmount).toLocaleString()}</span></TableCell>
                                <TableCell className="text-center">
                                    <Badge className="bg-white/5 text-gray-400 border-none font-black text-[9px] uppercase px-3 h-5">{txn.paymentMethod || 'UPI SCAN'}</Badge>
                                </TableCell>
                                <TableCell className="px-8 text-right">
                                    <Badge className={cn("px-4 py-1 font-black text-[8px] uppercase border-none shadow-lg", txn.status === 'Paid' ? 'bg-emerald-600' : 'bg-orange-500')}>
                                        {txn.status || 'PENDING'}
                                    </Badge>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </Card>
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