
'use client';

import React, { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { 
    Package, 
    TrendingUp, 
    ArrowUpRight, 
    ArrowDownRight, 
    History, 
    Warehouse, 
    ShieldCheck, 
    Zap, 
    AlertCircle, 
    Search,
    Filter,
    FileText,
    Settings2,
    RefreshCcw,
    Download,
    BarChart3,
    Clock,
    Plus,
    Tag,
    Loader2,
    Database,
    Trash2
} from 'lucide-react';
import { useAppState, type Product, type Expense } from '@/context/app-state-provider';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useUser, useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy, doc, updateDoc, serverTimestamp, addDoc } from 'firebase/firestore';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export default function StockManagementPage() {
    const { toast } = useToast();
    const { firestore, areServicesAvailable } = useFirebase();
    const { user } = useUser();
    
    const [searchQuery, setSearchQuery] = useState('');
    const [activeView, setActiveTab] = useState('inventory');
    
    // --- REALTIME FIRESTORE DATA ---
    const productsRef = useMemoFirebase(() => {
        if (!firestore || !user || !areServicesAvailable) return null;
        try {
            return query(collection(firestore, 'users', user.uid, 'items'), orderBy('updatedAt', 'desc'));
        } catch (e) { console.error("Stock products query error:", e); return null; }
    }, [firestore, user, areServicesAvailable]);

    const expensesRef = useMemoFirebase(() => {
        if (!firestore || !user || !areServicesAvailable) return null;
        try {
            return query(collection(firestore, 'users', user.uid, 'expenses'), orderBy('date', 'desc'));
        } catch (e) { console.error("Stock expenses query error:", e); return null; }
    }, [firestore, user, areServicesAvailable]);

    const { data: products, isLoading: isProductsLoading } = useCollection<Product>(productsRef);
    const { data: expenses, isLoading: isExpensesLoading } = useCollection<Expense>(expensesRef);

    // --- COMPUTED FINANCIALS ---
    const stats = useMemo(() => {
        if (!products) return { totalValue: 0, revenue: 0, lowStockCount: 0, outOfStock: 0, netProfit: 0, expenseSum: 0 };
        
        let val = 0;
        let rev = 0;
        let low = 0;
        let out = 0;
        let totalPurchase = 0;

        products.forEach(p => {
            if (p.type === 'Product') {
                val += (p.qty || 0) * (p.purchasePrice || 0);
                rev += (p.sale || 0);
                totalPurchase += (p.sold || 0) * (p.purchasePrice || 0);
                if (p.qty === 0) out++;
                else if (p.qty <= (p.minStockLevel || 5)) low++;
            }
        });

        const expenseSum = expenses?.reduce((acc, e) => acc + Number(e.amount), 0) || 0;
        const netProfit = rev - totalPurchase - expenseSum;

        return { totalValue: val, revenue: rev, lowStockCount: low, outOfStock: out, netProfit, expenseSum };
    }, [products, expenses]);

    const filteredProducts = useMemo(() => {
        if (!products) return [];
        return products.filter(p => 
            p.name?.toLowerCase().includes(searchQuery.toLowerCase()) || 
            p.sku?.toLowerCase().includes(searchQuery.toLowerCase())
        );
    }, [products, searchQuery]);

    const handleQuickStockUpdate = async (productId: number, newQty: number) => {
        if (!firestore || !user) return;
        const docRef = doc(firestore, 'users', user.uid, 'items', productId.toString());
        try {
            await updateDoc(docRef, { qty: newQty, updatedAt: serverTimestamp() });
            toast({ title: "Inventory Level Synchronized ✓" });
        } catch (e) {
            console.error("Quick stock update error:", e);
            toast({ variant: 'destructive', title: "Sync Failed" });
        }
    };

    if (!areServicesAvailable) return <div className="h-full flex items-center justify-center"><Loader2 className="animate-spin" /></div>;

    return (
        <div className="h-full bg-[#f8f9fa] dark:bg-[#0d1117] transition-colors duration-500 overflow-hidden flex flex-col">
            
            {/* Header Control Strip */}
            <div className="bg-white dark:bg-[#161b22] border-b-4 border-black p-6 sm:p-10 shadow-xl relative z-20">
                <div className="max-w-[1600px] mx-auto flex flex-col lg:flex-row items-center justify-between gap-8">
                    <div className="flex items-center gap-6">
                        <div className="p-4 bg-[#3b82f6] rounded-3xl shadow-xl shadow-blue-900/20 rotate-[-2deg]"><Warehouse className="w-10 h-10 text-white" /></div>
                        <div>
                            <h1 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter text-foreground leading-none">Inventory Matrix</h1>
                            <p className="text-[10px] font-black text-blue-500 uppercase tracking-[0.5em] mt-3">Enterprise Logistics Suite V4.2</p>
                        </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 w-full lg:w-auto">
                        <StatNode label="Stock Value" value={`₹${stats.totalValue.toLocaleString()}`} color="text-foreground" icon={Database} />
                        <StatNode label="Revenue Hub" value={`₹${stats.revenue.toLocaleString()}`} color="text-green-600" icon={TrendingUp} />
                        <StatNode label="Net Profit" value={`₹${stats.netProfit.toLocaleString()}`} color="text-blue-500" icon={Zap} />
                        <StatNode label="Low Signal" value={stats.lowStockCount} color="text-orange-500" icon={AlertCircle} />
                    </div>
                </div>
            </div>

            <ScrollArea className="flex-1">
                <div className="p-4 sm:p-10 max-w-[1600px] mx-auto space-y-10 pb-32">
                    
                    <Tabs value={activeView} onValueChange={setActiveTab} className="w-full">
                        <TabsList className="bg-white dark:bg-[#161b22] border-2 border-black/5 p-1 rounded-2xl h-16 shadow-lg mb-10 w-full lg:w-fit">
                            <TabsTrigger value="inventory" className="data-[state=active]:bg-[#3b82f6] data-[state=active]:text-white font-black uppercase text-[10px] h-full px-10 rounded-xl tracking-widest">Inventory Index</TabsTrigger>
                            <TabsTrigger value="expenses" className="data-[state=active]:bg-[#e91e63] data-[state=active]:text-white font-black uppercase text-[10px] h-full px-10 rounded-xl tracking-widest">Expense Ledger</TabsTrigger>
                            <TabsTrigger value="logs" className="data-[state=active]:bg-black data-[state=active]:text-white font-black uppercase text-[10px] h-full px-10 rounded-xl tracking-widest">Movement Logs</TabsTrigger>
                        </TabsList>

                        <TabsContent value="inventory" className="animate-in fade-in duration-500 space-y-8">
                            <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
                                <div className="relative flex-1 w-full sm:w-96 group">
                                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400 group-focus-within:text-blue-500 transition-colors" />
                                    <Input 
                                        placeholder="Search by Product Identity or SKU Node..." 
                                        value={searchQuery}
                                        onChange={e => setSearchQuery(e.target.value)}
                                        className="h-16 pl-14 bg-white dark:bg-[#161b22] border-4 border-black/5 rounded-[2rem] font-black italic text-sm shadow-inner"
                                    />
                                </div>
                                <div className="flex gap-4">
                                    <Button variant="outline" className="h-16 px-8 border-4 border-black/10 dark:border-white/5 rounded-2xl font-black uppercase text-[10px] tracking-widest bg-white dark:bg-[#161b22]"><Download className="w-5 h-5 mr-2 text-blue-500" /> EXPORT CSV</Button>
                                    <Button className="h-16 px-8 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-[10px] rounded-2xl shadow-xl border-b-8 border-blue-950 active:border-b-0"><RefreshCcw className="w-5 h-5 mr-2" /> FORCE SYNC</Button>
                                </div>
                            </div>

                            <Card className="bg-white dark:bg-[#161b22] border-4 border-black rounded-[3rem] overflow-hidden shadow-2xl">
                                <ScrollArea orientation="horizontal" className="w-full">
                                    <Table className="min-w-[1200px]">
                                        <TableHeader className="bg-black/5 dark:bg-black/20">
                                            <TableRow className="border-b-2 border-black/5 hover:bg-transparent">
                                                <TableHead className="px-10 py-6 font-black uppercase text-[10px] tracking-widest text-gray-500">Asset Identity</TableHead>
                                                <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">SKU / SKU NODE</TableHead>
                                                <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500 text-center">Current Quantity</TableHead>
                                                <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500 text-center">Alert Level</TableHead>
                                                <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">Node Status</TableHead>
                                                <TableHead className="text-right font-black uppercase text-[10px] tracking-widest px-10 text-gray-500">Quick Adjust</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {isProductsLoading ? (
                                                <TableRow><TableCell colSpan={6} className="h-40 text-center"><Loader2 className="animate-spin mx-auto w-10 h-10 text-blue-500"/></TableCell></TableRow>
                                            ) : filteredProducts.length > 0 ? (
                                                filteredProducts.map((p) => {
                                                    const isLow = (p.qty || 0) <= (p.minStockLevel || 5);
                                                    return (
                                                        <TableRow key={p.id} className="border-b-2 border-black/5 hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors">
                                                            <TableCell className="px-10 py-8 font-black uppercase italic text-sm">{p.name}</TableCell>
                                                            <TableCell className="font-mono text-xs font-bold text-gray-500">{p.sku || 'NONE'}</TableCell>
                                                            <TableCell className="text-center">
                                                                <Badge className={cn("font-black text-xl italic px-4 py-1.5 rounded-xl border-none shadow-lg", isLow ? "bg-red-600 text-white animate-pulse" : "bg-blue-600/10 text-blue-500")}>
                                                                    {p.qty || 0}
                                                                </Badge>
                                                            </TableCell>
                                                            <TableCell className="text-center">
                                                                <span className="text-xs font-black text-orange-500">≤ {p.minStockLevel || 5}</span>
                                                            </TableCell>
                                                            <TableCell>
                                                                <Badge variant="outline" className={cn("text-[8px] font-black border-2", p.status === 'Active' ? 'border-green-600/30 text-green-600' : 'border-red-600/30 text-red-600')}>
                                                                    {p.status?.toUpperCase()}
                                                                </Badge>
                                                            </TableCell>
                                                            <TableCell className="text-right px-10">
                                                                <div className="flex justify-end gap-2">
                                                                    <Button size="icon" onClick={() => handleQuickStockUpdate(p.id, (p.qty || 0) + 1)} className="h-10 w-10 bg-green-600 hover:bg-green-700 text-white rounded-xl shadow-md"><Plus className="w-4 h-4"/></Button>
                                                                    <Button size="icon" onClick={() => handleQuickStockUpdate(p.id, Math.max(0, (p.qty || 0) - 1))} className="h-10 w-10 bg-red-600 hover:bg-red-700 text-white rounded-xl shadow-md"><Trash2 className="w-4 h-4"/></Button>
                                                                </div>
                                                            </TableCell>
                                                        </TableRow>
                                                    );
                                                })
                                            ) : (
                                                <TableRow><TableCell colSpan={6} className="h-40 text-center opacity-30 italic font-black uppercase text-sm">Inventory Matrix Clear • Awaiting Signal</TableCell></TableRow>
                                            )}
                                        </TableBody>
                                    </Table>
                                </ScrollArea>
                            </Card>
                        </TabsContent>

                        <TabsContent value="expenses" className="animate-in fade-in duration-500 space-y-10">
                             <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
                                 <Card className="lg:col-span-1 bg-white dark:bg-[#161b22] border-4 border-black rounded-[3rem] p-8 space-y-6 shadow-2xl border-t-[15px] border-t-[#e91e63]">
                                     <h3 className="text-xl font-black italic uppercase text-[#e91e63]">Register Outflow</h3>
                                     <div className="space-y-4">
                                         <div className="space-y-2">
                                             <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Expense Node Identity</Label>
                                             <Input placeholder="e.g. Electricity Bill, Marketing" className="h-14 bg-black/5 dark:bg-black/40 border-none rounded-xl font-bold italic" />
                                         </div>
                                         <div className="space-y-2">
                                             <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Capital Magnitude (INR)</Label>
                                             <Input type="number" placeholder="₹0.00" className="h-14 bg-black/5 dark:bg-black/40 border-none rounded-xl font-black text-xl text-[#e91e63]" />
                                         </div>
                                         <div className="space-y-2">
                                             <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Module Classification</Label>
                                             <Select>
                                                 <SelectTrigger className="h-14 bg-black/5 dark:bg-black/40 border-none rounded-xl font-black text-xs uppercase">
                                                     <SelectValue placeholder="CHOOSE CATEGORY" />
                                                 </SelectTrigger>
                                                 <SelectContent className="bg-white dark:bg-[#161b22] border-2 border-black">
                                                     {['Rent', 'Salary', 'Marketing', 'Inventory', 'Utilities', 'Taxes'].map(cat => <SelectItem key={cat} value={cat} className="font-black text-[10px] uppercase">{cat}</SelectItem>)}
                                                 </SelectContent>
                                             </Select>
                                         </div>
                                         <Button className="w-full h-16 bg-[#e91e63] hover:bg-pink-600 text-white font-black uppercase tracking-widest rounded-2xl shadow-xl mt-4">ARCHIVE EXPENSE NODE</Button>
                                     </div>
                                 </Card>

                                 <Card className="lg:col-span-2 bg-white dark:bg-[#161b22] border-4 border-black rounded-[3rem] overflow-hidden shadow-2xl flex flex-col">
                                     <div className="p-8 border-b border-black/5 flex justify-between items-center bg-black/5 dark:bg-black/20">
                                         <div className="space-y-1">
                                             <h3 className="text-xl font-black italic uppercase text-foreground">Recent Outflow Logs</h3>
                                             <p className="text-[9px] font-bold text-gray-500 uppercase tracking-widest">Active Ledger Tracking</p>
                                         </div>
                                         <Badge className="bg-[#e91e63] text-white font-black h-8 px-6 uppercase text-[10px]">TOTAL: ₹{stats.expenseSum.toLocaleString()}</Badge>
                                     </div>
                                     <ScrollArea className="flex-1 max-h-[500px]">
                                         <div className="p-8 grid gap-4">
                                            {expenses && expenses.length > 0 ? expenses.map((exp) => (
                                                <div key={exp.id} className="flex items-center justify-between p-6 bg-black/5 dark:bg-black/40 rounded-2xl border-2 border-transparent hover:border-[#e91e63] transition-all">
                                                    <div className="flex items-center gap-5">
                                                        <div className="p-4 bg-[#e91e63]/10 rounded-2xl"><Tag className="w-6 h-6 text-[#e91e63]" /></div>
                                                        <div>
                                                            <h4 className="font-black italic uppercase text-sm">{exp.description}</h4>
                                                            <p className="text-[9px] text-gray-500 font-bold uppercase tracking-widest">{(exp as any).category || 'GENERAL'} NODE</p>
                                                        </div>
                                                    </div>
                                                    <div className="text-right">
                                                        <p className="text-lg font-black italic text-red-500">- ₹{exp.amount.toLocaleString()}</p>
                                                        <p className="text-[9px] text-gray-500 font-bold uppercase">{new Date(exp.date).toLocaleDateString()}</p>
                                                    </div>
                                                </div>
                                            )) : (
                                                <div className="py-20 text-center opacity-30 font-black uppercase text-xs">No capital outflows indexed.</div>
                                            )}
                                         </div>
                                     </ScrollArea>
                                 </Card>
                             </div>
                        </TabsContent>
                    </Tabs>

                    <div className="text-center opacity-30 pt-10 border-t-2 border-black/5">
                        <p className="text-[10px] font-black text-gray-700 dark:text-blue-600 uppercase tracking-[1em] italic">The Supreme Infrastructure • Universal Protocol</p>
                    </div>
                </div>
            </ScrollArea>
        </div>
    );
}

function StatNode({ label, value, color, icon: Icon }: any) {
    return (
        <Card className="bg-white dark:bg-[#161b22] border-4 border-black rounded-3xl p-5 shadow-xl group hover:border-[#e91e63] transition-all">
            <div className="flex justify-between items-start">
                <div className="space-y-1 overflow-hidden">
                    <p className="text-[8px] font-black text-gray-500 uppercase tracking-widest">{label}</p>
                    <h4 className={cn("text-lg sm:text-2xl font-black italic tracking-tighter truncate leading-none", color)}>{value}</h4>
                </div>
                <div className="p-2 bg-black/5 dark:bg-black/20 rounded-xl flex-shrink-0"><Icon className={cn("w-5 h-5", color)} /></div>
            </div>
        </Card>
    );
}
