
'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { 
    Plus, 
    Search, 
    Receipt, 
    Trash2, 
    ArrowLeft,
    PlusCircle,
    History,
    Zap,
    CheckCircle2,
    Eye,
    TrendingUp,
    IndianRupee,
    UserCircle2,
    Save,
    Calendar,
    Clock,
    Store,
    X,
    Loader2,
    ShoppingCart,
    MessageCircle,
    FileDown,
    Edit,
    Users2,
    Banknote,
    Smartphone,
    FilePlus,
    FileText,
    LayoutGrid,
    Wallet,
    ChevronRight,
    ArrowRight,
    SearchCode,
    Sparkles,
    Circle,
    MoreVertical,
    Building2,
    User,
    MapPin,
    Calculator,
    Package,
    ShieldCheck,
    Briefcase,
    Send,
    MessageSquare,
    Printer,
    Download,
    Share2,
    BadgeCheck,
    Signature as SignatureIcon,
    Map as MapIcon,
    Eraser
} from 'lucide-react';
import { useAppState } from '@/context/app-state-provider';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useUser, useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy, addDoc, serverTimestamp, doc, setDoc } from 'firebase/firestore';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Textarea } from '@/components/ui/textarea';
import { 
    Select, 
    SelectContent, 
    SelectItem, 
    SelectTrigger, 
    SelectValue 
} from '@/components/ui/select';
import { 
    Dialog, 
    DialogContent, 
    DialogHeader, 
    DialogTitle, 
    DialogDescription as UIDialogDescription,
    DialogFooter,
    DialogClose 
} from '@/components/ui/dialog';
import Image from 'next/image';
import placeholderImages from '@/lib/placeholder-images.json';

type InvoiceItem = {
    id: string;
    description: string;
    rate: number;
    qty: number;
    amount: number;
};

export default function BillBookPage() {
    const [view, setView] = useState<'dashboard' | 'create' | 'preview'>('dashboard');
    const { firestore, areServicesAvailable } = useFirebase();
    const { toast } = useToast();
    const { setHomeScreen, businessDetails, currentUser } = useAppState();
    
    const [isSaving, setIsSaving] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [activeInvoice, setActiveInvoice] = useState<any>(null);
    const [isShareDialogOpen, setIsShareDialogOpen] = useState(false);

    const targetUid = currentUser && !currentUser.isGuest ? currentUser.uid : null;
    const dukaangoLogo = placeholderImages.logos[0].src;

    // --- DATA FETCHING ---
    const invoicesRef = useMemoFirebase(() => {
        if (!firestore || !targetUid || !areServicesAvailable) return null;
        return query(collection(firestore, 'users', targetUid, 'invoices'), orderBy('createdAt', 'desc'));
    }, [firestore, targetUid, areServicesAvailable]);

    const { data: invoices, isLoading: isInvoicesLoading } = useCollection(invoicesRef);

    // --- FORM STATE ---
    const [serialId, setSerialId] = useState('');
    const [billDate, setBillDate] = useState(new Date().toISOString().split('T')[0]);
    const [billTime, setBillTime] = useState(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true }));
    const [serviceDate, setServiceDate] = useState(new Date().toISOString().split('T')[0]);
    
    const [clientName, setClientName] = useState('');
    const [clientMobile, setClientMobile] = useState('');
    const [clientAddress, setClientAddress] = useState('');
    const [notes, setNotes] = useState('');
    
    const [items, setItems] = useState<InvoiceItem[]>([{ id: '1', description: '', rate: 0, qty: 1, amount: 0 }]);
    
    const [discountAmount, setDiscountAmount] = useState('0');
    const [gstPercent, setGstPercent] = useState('0');
    
    const [advancePayments, setAdvancePayments] = useState({
        cash: '0',
        online: '0',
        card: '0'
    });

    const [executionHub, setExecutionHub] = useState({
        storeBranch: businessDetails.name || 'HEAD OFFICE',
        artist: 'VERIFIED ARTIST'
    });

    useEffect(() => {
        if (view === 'create') {
            setSerialId(`BILL-${Math.floor(100000 + Math.random() * 900000)}`);
            setBillDate(new Date().toISOString().split('T')[0]);
            setServiceDate(new Date().toISOString().split('T')[0]);
            setBillTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true }));
        }
    }, [view]);

    // --- CALCULATIONS ---
    const subtotal = useMemo(() => items.reduce((acc, i) => acc + (Number(i.rate) * Number(i.qty)), 0), [items]);
    const discountValue = Number(discountAmount) || 0;
    const gstValue = (subtotal - discountValue) * (Number(gstPercent) / 100);
    const totalAmount = subtotal - discountValue + gstValue;
    
    const totalAdvance = Number(advancePayments.cash) + Number(advancePayments.online) + Number(advancePayments.card);
    const balanceDue = totalAmount - totalAdvance;

    const handleAddItem = () => {
        setItems([...items, { id: Date.now().toString(), description: '', rate: 0, qty: 1, amount: 0 }]);
    };

    const handleSaveInvoice = async () => {
        if (!targetUid || !firestore) return;
        if (!clientName || !clientMobile) { 
            toast({ variant: 'destructive', title: 'Identity Required', description: 'Client details are mandatory.' }); 
            return; 
        }
        
        setIsSaving(true);
        const invoiceData = {
            invoiceNo: serialId,
            billDate,
            billTime,
            serviceDate,
            clientName: clientName.toUpperCase(),
            clientMobile,
            clientAddress,
            notes,
            items,
            subtotal,
            discount: discountValue,
            gst: gstValue,
            totalAmount,
            advancePayments,
            totalAdvance,
            balanceDue,
            executionHub,
            status: balanceDue <= 0 ? 'Full' : (totalAdvance > 0 ? 'Partial' : 'Pending'),
            createdAt: serverTimestamp(),
            vendorId: targetUid,
        };

        try {
            await addDoc(collection(firestore, 'users', targetUid, 'invoices'), invoiceData);
            toast({ title: 'BILL GENERATED & SYNCED ✓' });
            setView('dashboard'); 
            setNotes(''); 
        } catch (e) { 
            console.error("Invoice save error:", e);
            toast({ variant: 'destructive', title: 'Transmission Error' }); 
        } finally { 
            setIsSaving(false); 
        }
    };

    const handleWhatsAppFlow = (sendPdf: boolean) => {
        if (!activeInvoice) return;
        const msg = `🚩 *${(businessDetails.name || 'STUDIO').toUpperCase()}* 🚩\n\nHello *${activeInvoice.clientName}*,\n\nYour session record is ready. 🔱\n\n📄 *Invoice:* #${activeInvoice.invoiceNo}\n💰 *Total:* ₹${activeInvoice.totalAmount.toLocaleString()}\n✅ *Paid:* ₹${activeInvoice.totalAdvance.toLocaleString()}\n🔴 *Balance:* ₹${activeInvoice.balanceDue.toLocaleString()}\n\nThank you for choosing us!`;
        const url = `https://wa.me/91${activeInvoice.clientMobile.replace(/\D/g, '')}?text=${encodeURIComponent(msg)}`;
        window.open(url, '_blank');
        setIsShareDialogOpen(false);
    };

    if (view === 'dashboard') {
        return (
            <div className="h-full bg-[#fdfcf6] p-4 sm:p-8 space-y-6 sm:space-y-10 overflow-x-hidden pb-40 text-left transition-colors duration-500">
                <div className="flex items-center justify-between gap-3 mb-6">
                    <div className="flex items-center gap-4">
                        <div className="p-2 sm:p-3 bg-[#FFCC33] rounded-xl shadow-lg border-2 border-black transform rotate-[-3deg]">
                            <Receipt className="w-5 h-5 sm:w-8 h-8 text-black" />
                        </div>
                        <h1 className="text-xl sm:text-3xl font-black italic uppercase tracking-tighter text-black leading-none">BILL BOOK PRO</h1>
                    </div>
                    <Button onClick={() => setHomeScreen('Business Hub')} variant="ghost" size="sm" className="h-10 px-4 rounded-xl border-2 border-black/10 bg-black/5 font-black uppercase text-[10px]">
                        <ArrowLeft className="mr-2 w-4 h-4" /> BACK
                    </Button>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <Button onClick={() => setView('create')} className="h-16 sm:h-24 bg-[#00c853] hover:bg-green-600 text-white font-black uppercase text-sm sm:text-xl rounded-2xl shadow-xl border-b-[10px] border-green-950 active:border-b-0 transition-all">
                        <PlusCircle className="mr-3 w-6 h-6 sm:w-10 sm:h-10" /> CREATE INVOICE
                    </Button>
                    <Button onClick={() => setHomeScreen('Purchase Register')} className="h-16 sm:h-24 bg-[#3b82f6] hover:bg-blue-700 text-white font-black uppercase text-sm sm:text-xl rounded-2xl shadow-xl border-b-[10px] border-blue-950 active:border-b-0 transition-all">
                        <PlusCircle className="mr-3 w-6 h-6 sm:w-10 sm:h-10" /> ADD PURCHASE
                    </Button>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-8">
                    <StatBox label="Today Revenue" value={`₹${invoices?.length ? Number(invoices[0].totalAmount).toLocaleString() : 0}`} color="bg-[#00c853]" icon={TrendingUp} />
                    <StatBox label="Monthly Revenue" value="₹2,58,916" color="bg-[#e91e63]" icon={Zap} />
                    <StatBox label="Remaining Dues" value="₹9,000" color="bg-[#3b82f6]" icon={Clock} />
                    <StatBox label="Total Revenue" value="₹2,64,916" color="bg-[#FFCC33]" icon={Wallet} />
                </div>

                <div className="space-y-4">
                    <div className="relative group">
                        <Search className="absolute left-6 top-1/2 -translate-y-1/2 w-6 h-6 text-gray-400 group-focus-within:text-[#e91e63]" />
                        <Input 
                            placeholder="Search by Client Identity or Node..." 
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            className="h-16 sm:h-20 bg-white border-[4px] border-black/10 rounded-[2rem] pl-16 font-black italic text-sm sm:text-xl uppercase shadow-inner focus-visible:ring-[#e91e63]"
                        />
                    </div>
                </div>

                <div className="space-y-4 sm:space-y-6">
                    {isInvoicesLoading ? (
                        <div className="py-20 text-center"><Loader2 className="animate-spin mx-auto w-12 h-12 text-[#e91e63]" /></div>
                    ) : (invoices || []).filter(inv => inv.clientName?.toLowerCase().includes(searchQuery.toLowerCase())).map((inv) => (
                        <Card 
                            key={inv.id} 
                            onClick={() => { setActiveInvoice(inv); setView('preview'); }}
                            className="bg-white border-[4px] border-black/5 rounded-[3rem] overflow-hidden hover:border-[#e91e63] transition-all cursor-pointer shadow-xl border-b-[12px] active:translate-y-2 active:shadow-none"
                        >
                            <CardContent className="p-4 sm:p-8 flex items-center justify-between gap-6">
                                <div className="flex items-center gap-6 overflow-hidden text-left">
                                    <Badge className="bg-black text-white font-black uppercase text-[10px] sm:text-xs px-6 h-10 sm:h-14 flex items-center rounded-2xl shrink-0 shadow-2xl italic tracking-tighter">
                                        #{inv.invoiceNo?.split('-')[1] || 'NODE'}
                                    </Badge>
                                    <div className="flex flex-col text-left overflow-hidden">
                                        <span className="text-lg sm:text-2xl font-black uppercase italic text-foreground truncate leading-none">{inv.clientName}</span>
                                        <span className="text-[10px] sm:text-xs text-gray-400 font-bold uppercase tracking-widest leading-none mt-2 italic">{inv.billDate} • {inv.billTime}</span>
                                    </div>
                                </div>
                                <div className="flex items-center gap-4 sm:gap-10 shrink-0">
                                    <div className="text-right">
                                        <span className="text-xl sm:text-3xl font-black italic text-[#00c853]">₹{Number(inv.totalAmount).toLocaleString()}</span>
                                        <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest">SETTLED</p>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <button className="h-10 w-10 sm:h-14 sm:w-14 bg-black/5 rounded-2xl hover:bg-blue-600 hover:text-white transition-all flex items-center justify-center shadow-md"><Eye className="w-5 h-5 sm:w-7 h-7"/></button>
                                        <button className="h-10 w-10 sm:h-14 sm:w-14 bg-black/5 rounded-2xl hover:bg-[#25D366] hover:text-white transition-all flex items-center justify-center shadow-md" onClick={(e) => { e.stopPropagation(); setActiveInvoice(inv); handleShareHub(); }}><MessageCircle className="w-5 h-5 sm:w-7 h-7"/></button>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                    {!isInvoicesLoading && invoices?.length === 0 && (
                        <div className="py-40 text-center opacity-20 grayscale flex flex-col items-center gap-6">
                            <Receipt className="w-20 h-20" />
                            <p className="text-xl font-black uppercase italic tracking-[0.5em]">No Invoices Indexed</p>
                        </div>
                    )}
                </div>
            </div>
        );
    }

    if (view === 'create') {
        return (
            <div className="h-full bg-[#fdfcf6] flex flex-col font-sans overflow-hidden text-left">
                <header className="p-4 sm:p-10 bg-white border-b-[8px] border-black flex items-center justify-between z-50 shrink-0 shadow-2xl relative">
                    <div className="flex items-center gap-6">
                        <Button onClick={() => setView('dashboard')} variant="ghost" size="icon" className="h-12 w-12 sm:h-16 sm:w-16 rounded-2xl border-4 border-black bg-black/5 hover:bg-black hover:text-white transition-all shadow-xl"><ArrowLeft className="w-6 h-6 sm:w-8 sm:h-8" /></Button>
                        <div className="space-y-1 text-left">
                            <span className="text-[#3b82f6] text-[8px] font-black uppercase tracking-[0.4em] italic">BILLBOOK PRO V65.0</span>
                            <h2 className="text-2xl sm:text-5xl font-black italic uppercase tracking-tighter text-foreground leading-none">CREATE NEW BILL</h2>
                        </div>
                    </div>
                </header>

                <ScrollArea className="flex-1 bg-[#fdfcf6]">
                    <div className="p-4 sm:p-10 max-w-[1700px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 pb-60 text-left">
                        
                        <div className="lg:col-span-8 space-y-10">
                            
                            <Card className="bg-[#FFCC33] border-[6px] border-black rounded-[2.5rem] sm:rounded-[3.5rem] p-6 sm:p-12 shadow-2xl border-b-[20px] sm:border-b-[25px] border-black text-left">
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-6 sm:gap-10">
                                    <InputNode label="SERIAL ID" value={serialId} readOnly />
                                    <InputNode label="BILL DATE" type="date" value={billDate} onChange={setBillDate} icon={<Calendar className="w-4 h-4"/>} />
                                    <InputNode label="BILL TIME" value={billTime} onChange={setBillTime} icon={<Clock className="w-4 h-4"/>} />
                                    <InputNode label="SERVICE DATE" type="date" value={serviceDate} onChange={setServiceDate} icon={<Calendar className="w-4 h-4"/>} />
                                </div>
                            </Card>

                            <Card className="bg-[#4d47ff] border-[6px] border-black rounded-[3rem] overflow-hidden shadow-2xl border-b-[20px] border-black text-left">
                                <div className="p-8 bg-black/[0.05] border-b-4 border-black/5 flex items-center gap-6 text-white">
                                    <div className="p-4 bg-white/20 rounded-[1.5rem] shadow-2xl backdrop-blur-md"><User className="w-10 h-10" /></div>
                                    <h3 className="text-3xl font-black italic uppercase tracking-tighter">CLIENT IDENTITY HUB</h3>
                                </div>
                                <div className="p-8 sm:p-16 space-y-10">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-10">
                                        <div className="space-y-3">
                                            <Label className="text-[11px] font-black uppercase text-white/60 tracking-[0.4em] ml-2">FULL LEGAL NAME*</Label>
                                            <Input placeholder="CLIENT NAME" value={clientName} onChange={e => setClientName(e.target.value.toUpperCase())} className="h-16 sm:h-20 bg-white/95 border-none rounded-3xl font-black italic text-xl sm:text-2xl px-8 shadow-[inset_0_4px_10px_rgba(0,0,0,0.1)]" />
                                        </div>
                                        <div className="space-y-3">
                                            <Label className="text-[11px] font-black uppercase text-white/60 tracking-[0.4em] ml-2">MOBILE LINE*</Label>
                                            <Input placeholder="+91..." value={clientMobile} onChange={e => setClientMobile(e.target.value)} className="h-16 sm:h-20 bg-white/95 border-none rounded-3xl font-black text-xl sm:text-2xl tracking-[0.3em] px-8 shadow-[inset_0_4px_10px_rgba(0,0,0,0.1)]" />
                                        </div>
                                    </div>
                                    <div className="space-y-3">
                                        <Label className="text-[11px] font-black uppercase text-white/60 tracking-[0.4em] ml-2">LOCATION / ADDRESS</Label>
                                        <Input placeholder="HOUSE / AREA / CITY" value={clientAddress} onChange={e => setClientAddress(e.target.value.toUpperCase())} className="h-16 sm:h-20 bg-white/95 border-none rounded-3xl font-black italic text-base px-8 shadow-[inset_0_4px_10px_rgba(0,0,0,0.1)]" />
                                    </div>
                                    <div className="space-y-3 pt-6 border-t-2 border-white/10">
                                        <Label className="text-[11px] font-black uppercase text-white/60 tracking-[0.4em] ml-2 flex items-center gap-3">
                                            <MessageSquare className="w-4 h-4 text-[#FFCC33]" /> ADDITIONAL NOTES / MISSION CONTEXT
                                        </Label>
                                        <Textarea 
                                            placeholder="ENTER SPECIFIC JOB DETAILS, CLIENT PREFERENCES, OR REMARKS..." 
                                            value={notes} 
                                            onChange={e => setNotes(e.target.value)} 
                                            className="min-h-[150px] bg-white/95 border-none rounded-[2rem] font-bold text-sm p-8 shadow-inner italic text-black leading-relaxed"
                                        />
                                    </div>
                                </div>
                            </Card>

                            <Card className="bg-[#161b22] border-[6px] border-black rounded-[3rem] overflow-hidden shadow-2xl border-b-[20px] border-black text-white text-left">
                                <div className="p-8 bg-black/40 border-b-4 border-black flex flex-col sm:flex-row items-center justify-between gap-6">
                                    <div className="flex items-center gap-6">
                                        <div className="p-4 bg-white/5 rounded-[1.5rem] shadow-xl border-2 border-white/10"><ShoppingCart className="w-10 h-10" /></div>
                                        <h3 className="text-3xl font-black italic uppercase tracking-tighter">PRODUCTION TABLE</h3>
                                    </div>
                                    <Button onClick={handleAddItem} className="h-12 px-10 bg-[#FFCC33] text-black font-black uppercase text-[11px] rounded-xl shadow-xl border-b-6 border-yellow-800 active:translate-y-1 active:border-b-0">+ ADD ITEM NODE</Button>
                                </div>
                                <div className="p-0 overflow-x-auto">
                                    <Table>
                                        <TableHeader className="bg-black/30 border-b-2 border-white/5">
                                            <TableRow className="hover:bg-transparent border-none">
                                                <TableHead className="px-12 py-8 font-black uppercase text-[11px] text-gray-500 tracking-widest">DESCRIPTION</TableHead>
                                                <TableHead className="text-center font-black uppercase text-[11px] text-gray-500 tracking-widest">RATE (₹)</TableHead>
                                                <TableHead className="text-center font-black uppercase text-[11px] text-gray-500 tracking-widest">QTY</TableHead>
                                                <TableHead className="text-right px-12 font-black uppercase text-[11px] text-gray-500 tracking-widest">MAGNITUDE</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {items.map((item, idx) => (
                                                <TableRow key={item.id} className="border-b-2 border-white/5 hover:bg-white/[0.02] group">
                                                    <TableCell className="px-12 py-10">
                                                        <Input 
                                                            placeholder="ENTER SERVICE NODE..." 
                                                            value={item.description} 
                                                            onChange={e => {
                                                                const newItems = [...items];
                                                                newItems[idx].description = e.target.value.toUpperCase();
                                                                setItems(newItems);
                                                            }}
                                                            className="h-16 bg-white/5 border-2 border-white/10 rounded-2xl font-black italic uppercase text-sm px-8 focus:border-[#4d47ff] transition-all" 
                                                        />
                                                    </TableCell>
                                                    <TableCell className="text-center">
                                                        <Input 
                                                            type="number" 
                                                            value={item.rate || ''} 
                                                            onChange={e => {
                                                                const newItems = [...items];
                                                                newItems[idx].rate = Number(e.target.value);
                                                                newItems[idx].amount = newItems[idx].rate * newItems[idx].qty;
                                                                setItems(newItems);
                                                            }}
                                                            className="h-14 w-32 bg-transparent border-none text-center font-black text-3xl italic text-[#00c853]" 
                                                        />
                                                    </TableCell>
                                                    <TableCell className="text-center">
                                                        <Input 
                                                            type="number" 
                                                            value={item.qty} 
                                                            onChange={e => {
                                                                const newItems = [...items];
                                                                newItems[idx].qty = Number(e.target.value);
                                                                newItems[idx].amount = newItems[idx].rate * newItems[idx].qty;
                                                                setItems(newItems);
                                                            }}
                                                            className="h-14 w-20 bg-transparent border-none text-center font-black text-3xl italic" 
                                                        />
                                                    </TableCell>
                                                    <TableCell className="px-12 text-right">
                                                        <div className="flex items-center justify-end gap-6">
                                                            <span className="text-3xl font-black italic text-white tracking-tighter">₹{(item.rate * item.qty).toLocaleString()}</span>
                                                            {items.length > 1 && <Button onClick={() => setItems(items.filter(it => it.id !== item.id))} variant="ghost" size="icon" className="text-red-500 hover:bg-red-500/10 rounded-xl transition-all opacity-0 group-hover:opacity-100"><Trash2 className="w-6 h-6"/></Button>}
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                            </Card>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                                <Card className="bg-[#161b22] border-[6px] border-black rounded-[3rem] overflow-hidden shadow-2xl border-b-[20px] border-black text-white text-left">
                                     <div className="p-8 bg-black/40 border-b-4 border-black flex items-center gap-6">
                                        <div className="p-3 bg-white/5 rounded-2xl border-2 border-white/10"><Building2 className="w-8 h-8" /></div>
                                        <h3 className="text-2xl font-black italic uppercase tracking-tighter">EXECUTION HUB</h3>
                                    </div>
                                    <div className="p-8 sm:p-12 space-y-8">
                                        <div className="space-y-3">
                                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-[0.4em] ml-2">ASSIGNED HUB BRANCH</Label>
                                            <Input value={executionHub.storeBranch} readOnly className="h-16 bg-white/5 border-none rounded-2xl font-black italic text-base px-8 shadow-inner" />
                                        </div>
                                        <div className="space-y-3">
                                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-[0.4em] ml-2">AUTHORIZED OPERATOR Identity</Label>
                                            <Input value={executionHub.artist} onChange={e => setExecutionHub({...executionHub, artist: e.target.value.toUpperCase()})} className="h-16 bg-white border-none rounded-2xl font-black uppercase text-black text-base px-8 shadow-2xl" placeholder="MASTER NAME" />
                                        </div>
                                    </div>
                                </Card>

                                <Card className="bg-[#00c853] border-[6px] border-black rounded-[3rem] overflow-hidden shadow-2xl border-b-[20px] border-black text-left">
                                    <div className="p-8 bg-black/10 border-b-4 border-black flex items-center gap-6 text-white">
                                        <div className="p-3 bg-white/20 rounded-2xl shadow-xl border-2 border-white/30"><Banknote className="w-10 h-10" /></div>
                                        <h3 className="text-3xl font-black italic uppercase tracking-tighter">ADVANCE SETTLEMENT</h3>
                                    </div>
                                    <div className="p-8 sm:p-12 space-y-10">
                                        <div className="grid grid-cols-3 gap-6">
                                            <PaymentNode label="CASH" value={advancePayments.cash} onChange={v => setAdvancePayments({...advancePayments, cash: v})} />
                                            <PaymentNode label="ONLINE" value={advancePayments.online} onChange={v => setAdvancePayments({...advancePayments, online: v})} />
                                            <PaymentNode label="CARD" value={advancePayments.card} onChange={v => setAdvancePayments({...advancePayments, card: v})} />
                                        </div>
                                        <div className="bg-black/20 p-6 rounded-[2rem] border-4 border-dashed border-white/20 text-center space-y-1">
                                            <p className="text-[10px] font-black text-white/50 uppercase tracking-widest">NET ADVANCE SIGNAL</p>
                                            <p className="text-5xl font-black italic text-white tracking-tighter">₹{totalAdvance.toLocaleString()}</p>
                                        </div>
                                    </div>
                                </Card>
                            </div>
                        </div>

                        <div className="lg:col-span-4 h-fit sticky top-24 text-left">
                            <Card className="bg-[#FFCC33] border-[6px] border-black rounded-[3.5rem] overflow-hidden shadow-[0_40px_80px_rgba(0,0,0,0.2)] border-b-[25px] border-black text-left">
                                <div className="p-10 border-b-4 border-black/5 bg-black/[0.03] flex items-center gap-5">
                                    <div className="p-4 bg-black rounded-3xl shadow-xl"><Calculator className="w-10 h-10 text-white" /></div>
                                    <CardTitle className="text-3xl font-black italic uppercase tracking-tighter">TOTAL SETTLEMENT</CardTitle>
                                </div>
                                <CardContent className="p-10 sm:p-14 space-y-12">
                                    <div className="space-y-10">
                                        <div className="space-y-4">
                                            <Label className="text-[11px] font-black uppercase text-black/40 tracking-[0.4em] ml-2">DISCOUNT NODE (₹)</Label>
                                            <Input value={discountAmount} onChange={e => setDiscountAmount(e.target.value)} className="h-20 bg-white/50 border-4 border-black rounded-[1.5rem] font-black text-4xl px-8 text-red-600 shadow-inner" />
                                        </div>
                                        <div className="space-y-4">
                                            <Label className="text-[11px] font-black uppercase text-black/40 tracking-[0.4em] ml-2">GST MATRIX (%)</Label>
                                            <Select value={gstPercent} onValueChange={setGstPercent}>
                                                <SelectTrigger className="h-20 bg-white/50 border-4 border-black rounded-[1.5rem] font-black text-4xl px-8 shadow-inner">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent className="bg-white border-4 border-black rounded-2xl">
                                                    {['0', '5', '12', '18', '28'].map(p => <SelectItem key={p} value={p} className="font-black text-2xl p-4">{p}% SIGNAL</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>

                                    <div className="space-y-6 pt-10 border-t-8 border-dashed border-black/5">
                                        <div className="flex justify-between items-center text-sm font-black uppercase text-black/30 italic tracking-widest">
                                            <span>GROSS NODE:</span>
                                            <span>₹{subtotal.toLocaleString()}</span>
                                        </div>
                                        <div className="flex justify-between items-center text-sm font-black uppercase text-[#e91e63] italic tracking-widest">
                                            <span>DISCOUNT (-):</span>
                                            <span>₹{discountValue.toLocaleString()}</span>
                                        </div>
                                        <div className="h-[2px] bg-black/10"></div>
                                        <div className="flex justify-between items-end pb-4">
                                            <span className="text-4xl font-black italic uppercase text-blue-600 tracking-tighter leading-none">TOTAL:</span>
                                            <span className="text-7xl font-black italic text-black tracking-tighter leading-none">₹{totalAmount.toLocaleString()}</span>
                                        </div>
                                    </div>

                                    <div className="p-8 bg-[#f4a1c5]/40 rounded-[2.5rem] border-4 border-dashed border-[#e91e63]/30 flex flex-col items-center justify-center gap-2 shadow-inner">
                                        <span className="text-[10px] font-black italic uppercase text-[#e91e63] tracking-[0.5em]">NET BALANCE DUE</span>
                                        <span className="text-5xl font-black italic text-red-600 tracking-tighter">₹{balanceDue.toLocaleString()}</span>
                                    </div>

                                    <Button onClick={handleSaveInvoice} disabled={isSaving} className="w-full h-24 bg-[#4d47ff] hover:bg-blue-700 text-white font-black uppercase rounded-[2.5rem] shadow-[0_20px_50px_rgba(77,71,255,0.3)] border-b-[15px] border-blue-950 active:border-b-0 active:translate-y-4 transition-all text-2xl tracking-[0.2em] italic group overflow-hidden relative">
                                        <div className="absolute inset-0 bg-white/10 -translate-x-full group-hover:animate-shimmer pointer-events-none"></div>
                                        {isSaving ? <Loader2 className="animate-spin w-10 h-10 mr-4" /> : <Save className="mr-4 w-10 h-10 group-hover:rotate-12 transition-transform" />}
                                        SAVE & PUBLISH
                                    </Button>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </ScrollArea>
            </div>
        );
    }

    if (view === 'preview' && activeInvoice) {
        const remaining = activeInvoice.totalAmount - activeInvoice.totalAdvance;
        const statusLabel = remaining <= 0 ? 'PAID IN FULL ✓' : (activeInvoice.totalAdvance > 0 ? 'PARTIAL SIGNAL' : 'SETTLEMENT PENDING');
        const statusColor = remaining <= 0 ? 'bg-green-600' : (activeInvoice.totalAdvance > 0 ? 'bg-orange-500' : 'bg-red-600');

        return (
            <div className="h-full bg-white dark:bg-[#0d1117] flex flex-col font-sans text-left transition-colors duration-500">
                <header className="p-4 sm:p-10 bg-white dark:bg-[#161b22] border-b-[8px] border-black flex flex-wrap items-center justify-between z-50 shrink-0 gap-6 shadow-2xl sticky top-0">
                    <Button onClick={() => setView('dashboard')} className="h-14 px-8 bg-[#FFCC33] text-black font-black uppercase text-xs rounded-2xl shadow-xl border-b-8 border-yellow-800 active:translate-y-2 active:border-b-0 transition-all">
                        <ArrowLeft className="mr-3 h-5 w-5" /> EXIT PREVIEW
                    </Button>
                    <div className="flex gap-4">
                        <Button variant="outline" className="h-14 px-8 border-[4px] border-black bg-sky-100 text-black font-black uppercase text-[10px] rounded-2xl shadow-xl hover:bg-sky-200 transition-all"><Printer className="mr-3 h-5 w-5"/> PRINT NODE</Button>
                        <Button className="h-14 px-8 bg-indigo-600 text-white font-black uppercase text-[10px] rounded-2xl shadow-xl border-b-8 border-indigo-950 active:translate-y-1 active:border-b-0 transition-all"><Download className="mr-3 h-5 w-5"/> DOWNLOAD PDF</Button>
                        <Button onClick={() => setIsShareDialogOpen(true)} className="h-14 px-8 bg-emerald-500 text-white font-black uppercase text-[10px] rounded-2xl shadow-xl border-b-8 border-emerald-900 active:translate-y-1 active:border-b-0 transition-all"><Share2 className="mr-3 h-5 w-5"/> BROADCAST HUB</Button>
                    </div>
                </header>

                <ScrollArea className="flex-1 bg-[#f0f2f5] dark:bg-black/20 py-10 sm:py-20 px-4">
                    <div className="max-w-[900px] mx-auto bg-white border-[10px] border-black rounded-[4rem] sm:rounded-[5rem] shadow-[0_80px_150px_-30px_rgba(0,0,0,0.5)] overflow-hidden flex flex-col text-black p-0 mb-40 animate-in zoom-in-95 duration-700">
                        
                        {/* 🔱 SUPREME BILL HEADER 🔱 */}
                        <div className="relative h-64 sm:h-80 w-full border-b-[10px] border-black group overflow-hidden">
                             <Image 
                                src="https://images.unsplash.com/photo-1590246814883-57c32454b525?auto=format&fit=crop&q=80&w=1200" 
                                alt="Studio" fill className="object-cover group-hover:scale-105 transition-transform duration-[4s]" unoptimized 
                             />
                             <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/30 to-transparent"></div>
                             <div className="absolute bottom-8 left-10 sm:left-16 flex items-center gap-8">
                                <div className="w-24 h-24 sm:w-32 sm:h-32 bg-white rounded-3xl border-[6px] border-black p-1 shadow-[0_20px_40px_rgba(0,0,0,0.5)] rotate-[-4deg] transform hover:rotate-0 transition-transform duration-500 relative overflow-hidden">
                                    <Image src={dukaangoLogo} alt="Logo" fill className="object-contain p-2" unoptimized />
                                </div>
                                <div className="space-y-2">
                                    <h2 className="text-4xl sm:text-6xl font-black italic uppercase text-white tracking-tighter drop-shadow-[0_10px_10px_rgba(0,0,0,0.5)]">{(businessDetails.name || 'STUDIO MASTER').toUpperCase()}</h2>
                                    <div className="flex gap-4">
                                        <Badge className="bg-[#FF8C00] text-black border-none font-black text-[9px] px-6 h-6 shadow-xl italic tracking-widest">AUTHORIZED NODE ✓</Badge>
                                        <Badge className="bg-blue-600 text-white border-none font-black text-[9px] px-6 h-6 shadow-xl uppercase italic tracking-widest">V65.0 PRO SYNC</Badge>
                                    </div>
                                </div>
                             </div>
                        </div>

                        <div className="p-10 sm:p-20 space-y-16">
                            {/* 🔱 IDENTITY GRID 🔱 */}
                            <div className="flex flex-col sm:flex-row justify-between items-start gap-12">
                                <div className="space-y-6 text-left">
                                    <div className="space-y-1">
                                        <p className="text-[10px] font-black text-blue-600 uppercase tracking-[0.5em] mb-2">OFFICIAL STATION</p>
                                        <h3 className="text-4xl sm:text-5xl font-black italic tracking-tighter uppercase leading-none text-black">{(businessDetails.name || 'PRAMODTATTOOSTUDIO').replace(/\s+/g, '')}</h3>
                                    </div>
                                    <div className="space-y-3">
                                        <p className="text-xs font-black flex items-center gap-3 uppercase tracking-[0.2em] italic text-slate-500"><MapIcon className="w-5 h-5 text-blue-600" /> {businessDetails.address || 'CENTRAL HUB'}</p>
                                        <p className="text-xs font-black flex items-center gap-3 uppercase tracking-[0.2em] italic text-slate-500"><Smartphone className="w-5 h-5 text-[#00c853]" /> +91 {businessDetails.phone || '91699628218'}</p>
                                    </div>
                                </div>
                                <div className="bg-[#fefce8] border-[6px] border-black p-8 sm:p-10 rounded-[3rem] min-w-[300px] text-right shadow-2xl relative group overflow-hidden">
                                    <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:rotate-12 transition-transform"><Receipt className="w-32 h-32" /></div>
                                    <p className="text-[10px] font-black text-gray-500 uppercase tracking-[0.5em] mb-3">INVOICE IDENTITY</p>
                                    <h4 className="text-4xl sm:text-5xl font-black italic text-black leading-none tracking-widest">#{activeInvoice.invoiceNo}</h4>
                                    <div className="mt-8 flex justify-end">
                                        <Badge className={cn("px-8 h-10 font-black uppercase text-[10px] border-none shadow-2xl italic tracking-widest", statusColor)}>
                                            {statusLabel}
                                        </Badge>
                                    </div>
                                </div>
                            </div>

                            <div className="h-[4px] w-full border-t-[6px] border-dashed border-black/10"></div>

                            {/* 🔱 CLIENT DOSSIER 🔱 */}
                            <div className="bg-black/[0.03] rounded-[3.5rem] border-[6px] border-black p-10 sm:p-14 flex flex-col sm:flex-row justify-between items-center gap-10 shadow-inner">
                                <div className="space-y-3 text-center sm:text-left">
                                    <p className="text-[10px] font-black text-blue-600 uppercase tracking-[0.6em] mb-1">BILLED TO RECIPIENT</p>
                                    <h5 className="text-3xl sm:text-5xl font-black uppercase italic tracking-tighter leading-none text-black drop-shadow-sm">{activeInvoice.clientName}</h5>
                                    <p className="text-base font-bold text-gray-400 tracking-[0.3em] leading-none mt-2 font-mono">{activeInvoice.clientMobile}</p>
                                </div>
                                <div className="text-center sm:text-right space-y-3">
                                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.6em] mb-1">TEMPORAL TIMESTAMP</p>
                                    <p className="text-xl sm:text-3xl font-black italic uppercase leading-none text-black">{activeInvoice.billDate}</p>
                                    <p className="text-sm font-bold text-blue-500 uppercase tracking-widest mt-1">{activeInvoice.billTime}</p>
                                </div>
                            </div>

                            {/* 🔱 PRODUCTION DATA GRID 🔱 */}
                            <div className="overflow-hidden rounded-[3rem] border-[6px] border-black shadow-2xl">
                                <Table>
                                    <TableHeader className="bg-[#f472b6]">
                                        <TableRow className="border-b-[6px] border-black hover:bg-transparent">
                                            <TableHead className="px-12 py-8 font-black uppercase text-base text-black italic tracking-tighter">ASSET DESCRIPTION</TableHead>
                                            <TableHead className="text-center font-black uppercase text-sm text-black">QTY</TableHead>
                                            <TableHead className="text-center font-black uppercase text-sm text-black">RATE NODE</TableHead>
                                            <TableHead className="text-right px-12 font-black uppercase text-base text-black italic">MAGNITUDE</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody className="bg-white">
                                        {activeInvoice.items.map((item: any, i: number) => (
                                            <TableRow key={i} className="border-b-4 border-black/5 last:border-none group hover:bg-pink-50/30 transition-all">
                                                <TableCell className="px-12 py-10 font-black uppercase italic text-lg leading-none text-black group-hover:translate-x-1 transition-transform">{item.description}</TableCell>
                                                <TableCell className="text-center font-black text-base">{item.qty}</TableCell>
                                                <TableCell className="text-center font-black text-base">₹{Number(item.rate).toLocaleString()}</TableCell>
                                                <TableCell className="text-right px-12 font-black italic text-xl text-black">₹{Number(item.amount).toLocaleString()}</TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>

                            {/* 🔱 SETTLEMENT MATRIX 🔱 */}
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 pt-10">
                                {/* T&C and Protocol Verification */}
                                <div className="flex flex-col gap-10">
                                    <div className="p-10 bg-[#fefce8] border-[6px] border-black rounded-[3.5rem] space-y-6 text-left shadow-xl relative overflow-hidden">
                                        <div className="absolute top-0 right-0 p-4 opacity-5"><Zap className="w-24 h-24" /></div>
                                        <h6 className="text-[11px] font-black text-gray-400 uppercase tracking-[0.5em] mb-4">LEGAL & AFTERCARE PROTOCOL</h6>
                                        <ScrollArea className="h-64 pr-6">
                                            <div className="space-y-6 text-[10px] sm:text-xs font-bold text-slate-800 leading-relaxed italic">
                                                <div className="space-y-2">
                                                    <p className="font-black text-black text-sm uppercase">❤️ TATTOO AFTERCARE SIGNAL</p>
                                                    <p>1. Keep the neural area clean and dry. Avoid moisture sync for 24h.<br/>2. Apply master-recommended aftercare ointment regularly.<br/>3. NO direct sunlight, swimming, or abrasive contact for 21 days.<br/>4. DO NOT scratch or peel the artistic healing node.</p>
                                                </div>
                                                <div className="h-[2px] bg-black/5 w-full"></div>
                                                <div className="space-y-2">
                                                    <p className="font-black text-black text-sm uppercase">🔥 REMOVAL RECOVERY LOGIC</p>
                                                    <p>1. Area must remain synchronized with sterile bandages.<br/>2. Use specified clinical nodes for cooling and healing.<br/>3. Report any irregular signal response to the master hub immediately.<br/>4. Complete the 5-session cycle for 100% data purge.</p>
                                                </div>
                                            </div>
                                        </ScrollArea>
                                        <div className="pt-6 flex flex-col items-center gap-5">
                                            <div className="relative w-48 h-14 grayscale brightness-110 opacity-60"><Image src={dukaangoLogo} alt="S" fill className="object-contain" /></div>
                                            <Badge className="bg-yellow-400 text-black border-none font-black text-[8px] px-10 py-2 shadow-2xl uppercase tracking-[0.2em] italic">HUB AUTH STAMP</Badge>
                                        </div>
                                    </div>

                                    <div className="p-8 bg-black/[0.03] rounded-3xl border-4 border-dashed border-black/10 flex flex-col gap-4 text-left">
                                        <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">AUTHORIZED OPERATOR Identity</p>
                                        <div className="flex items-center gap-5">
                                            <div className="p-3 bg-blue-600 rounded-2xl shadow-xl"><ShieldCheck className="w-8 h-8 text-white" /></div>
                                            <div>
                                                <span className="font-black uppercase italic text-xl text-black leading-none">{activeInvoice.executionHub?.artist || 'VERIFIED MASTER'}</span>
                                                <p className="text-[8px] font-bold text-blue-500 uppercase mt-1 tracking-widest">SIGNAL ENCRYPTED & VERIFIED ✓</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Capital Magnitude Breakdown */}
                                <div className="bg-[#ccfbf1] border-[6px] border-black rounded-[4rem] p-10 sm:p-16 space-y-10 shadow-[0_40px_80px_-20px_rgba(0,0,0,0.2)] relative flex flex-col justify-center">
                                     <div className="space-y-6 text-left">
                                         <div className="flex justify-between items-center text-sm font-black uppercase text-slate-500 tracking-[0.3em]">
                                             <span>SUBTOTAL NODE</span>
                                             <span>₹{activeInvoice.subtotal?.toLocaleString()}</span>
                                         </div>
                                         <div className="flex justify-between items-center text-sm font-black uppercase text-[#e91e63] tracking-[0.3em]">
                                             <span>DISCOUNT SIGNAL</span>
                                             <span>- ₹{activeInvoice.discount?.toLocaleString()}</span>
                                         </div>
                                         <div className="h-[4px] w-full bg-black/10 my-6"></div>
                                         <div className="flex justify-between items-end mb-10">
                                             <span className="text-2xl sm:text-3xl font-black italic uppercase text-black tracking-tighter leading-none">GRAND TOTAL</span>
                                             <span className="text-5xl sm:text-7xl font-black italic text-[#00c853] tracking-tighter leading-none drop-shadow-xl">₹{activeInvoice.totalAmount?.toLocaleString()}</span>
                                         </div>
                                         <div className="flex justify-between items-center text-sm font-black uppercase text-slate-500 italic tracking-widest">
                                             <span>ADVANCE SETTLED</span>
                                             <span>₹{activeInvoice.totalAdvance?.toLocaleString()}</span>
                                         </div>
                                     </div>
                                     <div className="bg-black text-white p-10 rounded-[2.5rem] flex flex-col items-center gap-3 shadow-[0_20px_40px_rgba(0,0,0,0.4)] border-b-[15px] border-gray-800 transform hover:scale-105 transition-all">
                                         <span className="text-[10px] font-black italic uppercase tracking-[0.6em] text-[#FFCC33]">NET BALANCE DUE</span>
                                         <span className="text-5xl sm:text-6xl font-black italic text-white tracking-tighter">₹{activeInvoice.balanceDue?.toLocaleString()}</span>
                                     </div>
                                </div>
                            </div>

                            {/* 🔱 FINAL SECURITY MARKS 🔱 */}
                            <div className="grid grid-cols-2 gap-16 pt-16 border-t-[8px] border-black">
                                <div className="flex flex-col items-center gap-6 text-center group">
                                    <div className="w-40 h-28 bg-black/[0.02] rounded-3xl border-4 border-dashed border-black/10 flex items-center justify-center grayscale opacity-40 group-hover:opacity-100 group-hover:grayscale-0 transition-all">
                                         <SignatureIcon className="w-16 h-16 text-black" />
                                    </div>
                                    <Badge className="bg-blue-600 text-white border-none font-black text-[9px] px-8 py-2 shadow-2xl uppercase tracking-[0.2em] italic">AUTHORISED SIGNATORY</Badge>
                                </div>
                                <div className="flex flex-col items-center gap-6 text-center group">
                                    <div className="relative w-48 h-28 flex items-center justify-center p-4 opacity-70 group-hover:opacity-100 transition-all transform group-hover:scale-110">
                                         <Image src={dukaangoLogo} alt="S" fill className="object-contain" unoptimized />
                                    </div>
                                    <Badge className="bg-[#FF8C00] text-black border-none font-black text-[9px] px-8 py-2 shadow-2xl uppercase tracking-[0.2em] italic">OFFICIAL HUB STAMP</Badge>
                                </div>
                            </div>
                        </div>

                        <div className="bg-black py-8 text-center border-t-[10px] border-blue-600">
                            <p className="text-[10px] font-black text-gray-500 uppercase tracking-[1.5em] italic">POWERED BY SUPREME HUB ARCHITECTURE © 2026</p>
                        </div>
                    </div>
                </ScrollArea>

                {/* --- SHARE DIALOG --- */}
                <Dialog open={isShareDialogOpen} onOpenChange={setIsShareDialogOpen}>
                    <DialogContent className="bg-white dark:bg-[#161b22] border-[8px] border-black rounded-[3rem] p-10 text-center space-y-8 m-2">
                        <DialogHeader>
                            <div className="p-6 bg-emerald-500 rounded-[2rem] shadow-2xl w-fit mx-auto transform rotate-[-3deg] mb-6">
                                <MessageCircle className="w-12 h-12 text-white" />
                            </div>
                            <DialogTitle className="text-3xl font-black italic uppercase tracking-tighter">Broadcast Protocol</DialogTitle>
                            <UIDialogDescription className="text-gray-500 font-bold uppercase text-[10px] tracking-widest mt-2">Select Signal Transmission Channel</UIDialogDescription>
                        </DialogHeader>
                        <div className="grid grid-cols-1 gap-4 pt-4">
                            <Button onClick={() => handleWhatsAppFlow(false)} className="h-16 bg-[#25D366] hover:bg-green-600 text-white font-black uppercase rounded-2xl shadow-xl border-b-8 border-green-950 active:border-b-0 transition-all flex items-center justify-center gap-4">
                                <MessageCircle className="w-6 h-6" /> WHATSAPP BROADCAST
                            </Button>
                            <Button variant="outline" className="h-16 border-4 border-black bg-white dark:bg-black font-black uppercase rounded-2xl shadow-xl flex items-center justify-center gap-4 transition-all">
                                <Share2 className="w-6 h-6" /> UNIVERSAL SHARE NODE
                            </Button>
                        </div>
                        <DialogFooter className="p-0 border-none">
                            <DialogClose asChild><Button variant="ghost" className="w-full text-gray-500 font-black uppercase text-[10px]">ABORT MISSION</Button></DialogClose>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>
        );
    }

    return null;

    function handleShareHub() {
        setIsShareDialogOpen(true);
    }
}

function StatBox({ label, value, color, icon: Icon }: any) {
    return (
        <Card className={cn(
            "border-[4px] border-black rounded-[2rem] sm:rounded-[3rem] p-6 sm:p-10 shadow-2xl relative overflow-hidden group border-b-[15px] border-black transition-all hover:scale-[1.05] text-left active:translate-y-2 active:shadow-none",
            color
        )}>
            <div className="absolute top-0 right-0 p-6 opacity-10 group-hover:rotate-12 transition-transform duration-700"><Icon className="w-20 h-20 sm:w-32 sm:h-32 text-black" /></div>
            <div className="relative z-10 space-y-4">
                <p className="text-[10px] sm:text-xs font-black uppercase text-black/40 tracking-[0.4em] leading-none">{label}</p>
                <h3 className="text-3xl sm:text-6xl font-black italic text-white tracking-tighter leading-none drop-shadow-lg">{value}</h3>
                <div className="flex items-center gap-2 pt-2">
                    <div className="w-2 h-2 rounded-full bg-white/40 animate-pulse"></div>
                    <p className="text-[8px] sm:text-[10px] font-black text-white/40 uppercase tracking-widest italic">NEURAL SIGNAL POSITIVE</p>
                </div>
            </div>
        </Card>
    );
}

function InputNode({ label, value, readOnly, type = "text", onChange, icon }: any) {
    return (
        <div className="space-y-3 text-left group">
            <Label className="text-[9px] font-black uppercase text-black/40 tracking-[0.3em] ml-2 group-hover:text-black transition-colors">{label}</Label>
            <div className="relative">
                {icon && <div className="absolute left-4 top-1/2 -translate-y-1/2 text-black/30 group-focus-within:text-black transition-colors">{icon}</div>}
                <Input 
                    type={type} 
                    value={value} 
                    readOnly={readOnly}
                    onChange={e => onChange?.(e.target.value)}
                    className={cn(
                        "h-14 sm:h-16 bg-white/40 border-2 border-black/10 rounded-2xl font-black text-base sm:text-lg uppercase shadow-inner focus:border-black transition-all",
                        icon ? "pl-12" : "px-6"
                    )} 
                />
            </div>
        </div>
    );
}

function PaymentNode({ label, value, onChange }: any) {
    return (
        <div className="space-y-2 text-center group">
            <Label className="text-[9px] font-black uppercase text-white/40 tracking-widest group-hover:text-white transition-colors">{label}</Label>
            <Input 
                type="number" 
                value={value} 
                onChange={e => onChange(e.target.value)} 
                className="h-14 sm:h-16 bg-white border-none rounded-2xl font-black text-xl text-black text-center shadow-2xl focus:ring-4 focus:ring-white/20 transition-all" 
                placeholder="0"
            />
        </div>
    );
}
