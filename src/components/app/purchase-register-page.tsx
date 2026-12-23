'use client';

import React, { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { 
    ArrowLeft,
    PlusCircle,
    History,
    Zap,
    IndianRupee,
    Save,
    ShieldCheck,
    Database,
    Loader2,
    Table as TableIcon
} from 'lucide-react';
import { useAppState } from '@/context/app-state-provider';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useUser, useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy, addDoc, serverTimestamp } from 'firebase/firestore';

export default function PurchaseRegisterPage() {
    const [view, setView] = useState<'dashboard' | 'create'>('dashboard');
    const { user } = useUser();
    const { firestore, areServicesAvailable } = useFirebase();
    const { toast } = useToast();
    const { setHomeScreen, currentUser } = useAppState();
    
    const targetUid = currentUser && !currentUser.isGuest ? currentUser.uid : null;

    // --- FIRESTORE DATA ---
    const purchasesRef = useMemoFirebase(() => {
        if (!firestore || !targetUid || !areServicesAvailable) return null;
        return query(collection(firestore, 'users', targetUid, 'purchases'), orderBy('createdAt', 'desc'));
    }, [firestore, targetUid, areServicesAvailable]);

    const { data: purchases, isLoading } = useCollection(purchasesRef);

    // --- FORM STATE ---
    const [vendorName, setVendorName] = useState('');
    const [billNo, setBillNo] = useState('');
    const [purchaseDate, setPurchaseDate] = useState('');
    const [totalMagnitude, setTotalMagnitude] = useState('');
    const [isSaving, setIsSaving] = useState(false);

    React.useEffect(() => {
        setPurchaseDate(new Date().toISOString().split('T')[0]);
    }, []);

    const handleSavePurchase = async () => {
        if (!targetUid || !firestore) return;
        if (!vendorName || !totalMagnitude) {
            toast({ variant: 'destructive', title: 'Details Needed' });
            return;
        }

        setIsSaving(true);
        const purchaseData = {
            vendorName: vendorName.toUpperCase(),
            purchaseDate,
            billNo: billNo.toUpperCase(),
            grandTotal: Number(totalMagnitude),
            createdAt: serverTimestamp(),
            vendorId: targetUid
        };

        try {
            await addDoc(collection(firestore, 'users', targetUid, 'purchases'), purchaseData);
            toast({ title: 'PURCHASE ARCHIVED ✓' });
            setView('dashboard');
            setVendorName(''); setBillNo(''); setTotalMagnitude('');
        } catch (e) { console.error("Save purchase error:", e); toast({ variant: 'destructive', title: 'Archive Error' }); }
        finally { setIsSaving(false); }
    };

    if (view === 'dashboard') {
        return (
            <div className="h-full bg-slate-50 dark:bg-[#050505] p-4 sm:p-8 space-y-10 font-sans transition-all duration-500 overflow-x-hidden pb-40 text-left">
                <Button onClick={() => setView('create')} className="w-full h-16 sm:h-24 bg-gradient-to-r from-emerald-600 to-green-600 text-white font-black uppercase text-sm sm:text-xl rounded-2xl sm:rounded-3xl shadow-xl border-b-8 border-green-950 active:border-b-0 transition-all group overflow-hidden relative">
                    <div className="absolute inset-0 bg-white/10 -translate-x-full group-hover:animate-shimmer pointer-events-none"></div>
                    <PlusCircle className="mr-3 w-6 h-6 sm:w-10 sm:h-10" /> ADD NEW INFLOW
                </Button>

                <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                    <SummaryCard label="Total Inflow" value={`₹${purchases?.reduce((acc, p) => acc + Number(p.grandTotal), 0).toLocaleString() || 0}`} icon={Database} color="text-blue-500" />
                    <SummaryCard label="Recent Bills" value={purchases?.length || 0} icon={History} color="text-purple-500" />
                    <SummaryCard label="Protocol" value="ACTIVE" icon={ShieldCheck} color="text-emerald-500" />
                </div>

                <Card className="border-[4px] border-black rounded-[2rem] sm:rounded-[3rem] overflow-hidden shadow-2xl bg-white dark:bg-[#161b22] border-b-[20px]">
                    <CardHeader className="p-4 sm:p-8 border-b-2 border-black/5 bg-black/[0.02]">
                        <CardTitle className="text-base sm:text-xl font-black italic uppercase tracking-widest text-foreground flex items-center gap-3"><History className="w-8 h-8 text-emerald-500" /> Procurement History</CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        <ScrollArea orientation="horizontal" className="w-full">
                            <Table className="min-w-[800px]">
                                <TableHeader className="bg-gray-50 dark:bg-black/20">
                                    <TableRow className="border-b-[4px] border-black/5 hover:bg-transparent">
                                        <TableHead className="px-8 py-4 font-black uppercase text-[10px] text-gray-500">BILL ID</TableHead>
                                        <TableHead className="font-black uppercase text-[10px] text-gray-500">VENDOR NODE</TableHead>
                                        <TableHead className="font-black uppercase text-[10px] text-gray-500">MAGNITUDE</TableHead>
                                        <TableHead className="text-right px-8 font-black uppercase text-[10px] text-gray-500">STATUS</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {isLoading ? (
                                        <TableRow><TableCell colSpan={4} className="h-40 text-center"><Loader2 className="animate-spin mx-auto text-emerald-500 w-10 h-10" /></TableCell></TableRow>
                                    ) : (purchases || []).map((p) => (
                                        <TableRow key={p.id} className="border-b-2 border-black/5 hover:bg-emerald-50/20 transition-colors">
                                            <TableCell className="px-8 py-8 font-black text-emerald-600 italic text-lg">#{p.billNo}</TableCell>
                                            <TableCell className="font-black uppercase text-xs italic">{p.vendorName}</TableCell>
                                            <TableCell className="font-black italic text-2xl">₹{Number(p.grandTotal).toLocaleString()}</TableCell>
                                            <TableCell className="px-8 text-right">
                                                <Badge className="bg-black text-white border-none font-black text-[9px] uppercase px-4 py-1.5 shadow-lg">INDEXED</Badge>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </ScrollArea>
                    </CardContent>
                </Card>
            </div>
        );
    }

    if (view === 'create') {
        return (
            <div className="h-full bg-[#f8f9fa] dark:bg-[#050505] flex flex-col animate-in slide-in-from-right duration-500 font-sans overflow-hidden text-left">
                <header className="p-4 sm:p-8 bg-white dark:bg-[#161b22] border-b-[8px] border-black flex items-center justify-between gap-6 z-50 sticky top-0 shadow-2xl shrink-0">
                    <div className="flex items-center gap-4 sm:gap-6">
                        <Button onClick={() => setView('dashboard')} variant="ghost" className="h-10 w-10 sm:h-14 sm:w-14 rounded-2xl bg-black/5 border-[3px] border-black hover:bg-black hover:text-white transition-all"><ArrowLeft className="w-5 h-5 sm:w-8 h-8" /></Button>
                        <h2 className="text-base sm:text-2xl font-black italic uppercase tracking-tighter text-foreground leading-none">REGISTER INFLOW</h2>
                    </div>
                    <Button onClick={handleSavePurchase} disabled={isSaving} className="h-12 sm:h-16 px-6 sm:px-10 bg-[#00c853] text-white font-black uppercase text-[10px] sm:text-sm rounded-xl border-b-6 border-green-950 active:border-b-0 transition-all">
                        {isSaving ? <Loader2 className="animate-spin" /> : <Save className="w-5 h-5 mr-2" />} SYNC HUB
                    </Button>
                </header>

                <ScrollArea className="flex-1">
                    <div className="p-4 sm:p-10 max-w-2xl mx-auto space-y-8 pb-60">
                        <Card className="bg-white dark:bg-[#161b22] border-[4px] border-black rounded-[2.5rem] p-8 shadow-xl border-b-[15px] border-black text-left space-y-8">
                            <div className="space-y-4">
                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Vendor Identity*</Label>
                                <Input value={vendorName} onChange={e => setVendorName(e.target.value)} className="h-14 bg-black/5 dark:bg-black/40 border-none rounded-xl font-black italic text-lg uppercase px-6 focus-visible:ring-[#00c853]" />
                            </div>
                            <div className="grid grid-cols-2 gap-6">
                                <div className="space-y-2"><Label className="text-[10px] font-black uppercase">Bill ID*</Label><Input value={billNo} onChange={e => setBillNo(e.target.value.toUpperCase())} className="h-12 bg-black/5 border-none rounded-xl font-black italic uppercase px-4" /></div>
                                <div className="space-y-2"><Label className="text-[10px] font-black uppercase">Date*</Label><Input type="date" value={purchaseDate} onChange={e => setPurchaseDate(e.target.value)} className="h-12 bg-black/5 border-none rounded-xl font-black italic px-4" /></div>
                            </div>
                            <div className="space-y-4">
                                <Label className="text-[10px] font-black uppercase text-emerald-600 tracking-widest ml-1">Net Magnitude (₹)*</Label>
                                <Input type="number" value={totalMagnitude} onChange={e => setTotalMagnitude(e.target.value)} className="h-20 bg-emerald-500/5 border-4 border-black rounded-3xl font-black text-4xl text-center text-[#00c853] shadow-inner" placeholder="0.00" />
                            </div>
                        </Card>
                        <Button onClick={handleSavePurchase} disabled={isSaving} className="w-full h-20 bg-[#00c853] hover:bg-green-600 text-white font-black uppercase text-xl rounded-[2rem] shadow-2xl border-b-[12px] border-green-950 active:border-b-0 active:translate-y-2 transition-all">
                             ARCHIVE PROTOCOL ✓
                        </Button>
                    </div>
                </ScrollArea>
            </div>
        );
    }
    return null;
}

function SummaryCard({ label, value, icon: Icon, color }: any) {
    return (
        <Card className="bg-card border-[3px] border-black rounded-2xl p-4 sm:p-6 text-left border-b-[10px] border-black relative overflow-hidden group hover:scale-105 transition-all">
            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity"><Icon className="w-16 h-16" /></div>
            <div className={cn("p-2 sm:p-3 rounded-xl shadow-lg border-2 border-black/5 mb-3 w-fit bg-black/5")}><Icon className={cn("w-5 h-5", color)} /></div>
            <p className="text-[7px] sm:text-[9px] font-black text-gray-500 uppercase tracking-widest leading-none mb-1">{label}</p>
            <h3 className="text-lg sm:text-2xl font-black italic tracking-tighter text-foreground">{value}</h3>
        </Card>
    );
}