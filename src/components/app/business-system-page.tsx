'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
    LayoutDashboard, 
    Database, 
    PlusCircle, 
    FileBarChart, 
    Settings, 
    Save, 
    Trash2, 
    Search, 
    ArrowRight, 
    CheckCircle2, 
    Clock, 
    Wallet, 
    Users, 
    TrendingUp,
    Filter,
    Calendar,
    ArrowUpRight,
    ArrowDownRight,
    Table as TableIcon,
    RefreshCw,
    ShieldCheck,
    Lock,
    LayoutGrid
} from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { 
    PieChart, 
    Pie, 
    Cell, 
    BarChart, 
    Bar, 
    XAxis, 
    YAxis, 
    CartesianGrid, 
    Tooltip, 
    ResponsiveContainer,
    AreaChart,
    Area
} from 'recharts';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

// --- TYPES ---
type BusinessEntry = {
    id: string;
    date: string;
    customerName: string;
    mobile: string;
    workType: string;
    amount: number;
    status: 'Pending' | 'Done';
};

const workTypes = ['Tattoo Design', 'Piercing', 'Consultation', 'Aftercare', 'Workshop', 'Product Sale'];

export default function BusinessSystemPage() {
    const { toast } = useToast();
    const [entries, setEntries] = useState<BusinessEntry[]>([]);
    const [activeTab, setActiveTab] = useState('dashboard');
    const [todayDisplay, setTodayDisplay] = useState('');

    useEffect(() => {
        setTodayDisplay(new Date().toLocaleDateString());
    }, []);
    
    // Form State
    const [formData, setFormData] = useState({
        customerName: '',
        mobile: '',
        workType: 'Tattoo Design',
        amount: '',
        status: 'Pending'
    });

    // Search & Filter State
    const [searchQuery, setSearchQuery] = useState('');
    const [filterStatus, setFilterStatus] = useState('ALL');

    // --- LOGIC ---
    const handleSaveEntry = () => {
        if (!formData.customerName || !formData.mobile || !formData.amount) {
            toast({ variant: 'destructive', title: 'Invalid Form', description: 'Please fill all fields.' });
            return;
        }

        const newEntry: BusinessEntry = {
            id: 'ENTRY-' + Math.floor(1000 + Math.random() * 9000),
            date: new Date().toISOString().split('T')[0],
            customerName: formData.customerName,
            mobile: formData.mobile,
            workType: formData.workType,
            amount: parseFloat(formData.amount),
            status: formData.status as 'Pending' | 'Done'
        };

        setEntries([newEntry, ...entries]);
        setFormData({ customerName: '', mobile: '', workType: 'Tattoo Design', amount: '', status: 'Pending' });
        toast({ title: 'Entry Saved to Database ✅', description: `Added for ${newEntry.customerName}` });
    };

    const handleClearForm = () => {
        setFormData({ customerName: '', mobile: '', workType: 'Tattoo Design', amount: '', status: 'Pending' });
    };

    const deleteEntry = (id: string) => {
        setEntries(entries.filter(e => e.id !== id));
        toast({ variant: 'destructive', title: 'Entry Removed' });
    };

    // --- CALCULATIONS ---
    const stats = useMemo(() => {
        const total = entries.reduce((acc, e) => acc + e.amount, 0);
        const done = entries.filter(e => e.status === 'Done').reduce((acc, e) => acc + e.amount, 0);
        const pending = entries.filter(e => e.status === 'Pending').reduce((acc, e) => acc + e.amount, 0);
        const count = entries.length;
        return { total, done, pending, count };
    }, [entries]);

    const chartData = useMemo(() => {
        return [
            { name: 'Completed', value: stats.done, color: '#10b981' },
            { name: 'Pending', value: stats.pending, color: '#ef4444' }
        ].filter(d => d.value > 0);
    }, [stats]);

    const workData = useMemo(() => {
        const counts: any = {};
        entries.forEach(e => {
            counts[e.workType] = (counts[e.workType] || 0) + e.amount;
        });
        return Object.entries(counts).map(([name, value]) => ({ name, value }));
    }, [entries]);

    const filteredEntries = useMemo(() => {
        return entries.filter(e => {
            const matchesSearch = e.customerName.toLowerCase().includes(searchQuery.toLowerCase()) || e.mobile.includes(searchQuery);
            const matchesFilter = filterStatus === 'ALL' || e.status === filterStatus;
            return matchesSearch && matchesFilter;
        });
    }, [entries, searchQuery, filterStatus]);

    return (
        <div className="h-full bg-[#0d1117] text-white selection:bg-blue-600">
            <ScrollArea className="h-full">
                <div className="p-4 sm:p-8 max-w-[1400px] mx-auto space-y-10 pb-32">
                    
                    {/* --- SYSTEM HEADER --- */}
                    <div className="flex flex-col lg:flex-row items-center justify-between gap-6 border-b border-[#30363d] pb-8">
                        <div className="flex items-center gap-5">
                            <div className="p-4 bg-blue-600 rounded-3xl shadow-xl shadow-blue-900/20 transform hover:rotate-6 transition-transform">
                                <TableIcon className="w-8 h-8 text-white" />
                            </div>
                            <div>
                                <h1 className="text-3xl sm:text-4xl font-black italic uppercase tracking-tighter text-white leading-none">Smart Business System</h1>
                                <p className="text-[9px] font-bold text-gray-500 uppercase tracking-[0.4em] mt-2">Supreme Excel-Logic Platform V3.0</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-4">
                            <Badge className="bg-green-600/10 text-green-500 border-green-500/20 py-2 px-6 font-black tracking-widest text-[10px]">NETWORK ACTIVE ✓</Badge>
                        </div>
                    </div>

                    <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                        <TabsList className="grid grid-cols-5 w-full bg-[#161b22] border border-[#30363d] h-16 p-1 rounded-2xl sm:rounded-[2rem] mb-10 shadow-2xl overflow-hidden">
                            <TabsTrigger value="dashboard" className="data-[state=active]:bg-blue-600 font-black uppercase text-[8px] sm:text-[10px] tracking-widest h-full rounded-xl sm:rounded-3xl transition-all">
                                <LayoutDashboard className="mr-2 h-4 w-4 hidden sm:block" /> Dashboard
                            </TabsTrigger>
                            <TabsTrigger value="entry" className="data-[state=active]:bg-blue-600 font-black uppercase text-[8px] sm:text-[10px] tracking-widest h-full rounded-xl sm:rounded-3xl transition-all">
                                <PlusCircle className="mr-2 h-4 w-4 hidden sm:block" /> Data Entry
                            </TabsTrigger>
                            <TabsTrigger value="database" className="data-[state=active]:bg-blue-600 font-black uppercase text-[8px] sm:text-[10px] tracking-widest h-full rounded-xl sm:rounded-3xl transition-all">
                                <Database className="mr-2 h-4 w-4 hidden sm:block" /> Database
                            </TabsTrigger>
                            <TabsTrigger value="reports" className="data-[state=active]:bg-blue-600 font-black uppercase text-[8px] sm:text-[10px] tracking-widest h-full rounded-xl sm:rounded-3xl transition-all">
                                <FileBarChart className="mr-2 h-4 w-4 hidden sm:block" /> Reports
                            </TabsTrigger>
                            <TabsTrigger value="settings" className="data-[state=active]:bg-blue-600 font-black uppercase text-[8px] sm:text-[10px] tracking-widest h-full rounded-xl sm:rounded-3xl transition-all">
                                <Settings className="mr-2 h-4 w-4 hidden sm:block" /> Settings
                            </TabsTrigger>
                        </TabsList>

                        {/* --- DASHBOARD SHEET --- */}
                        <TabsContent value="dashboard" className="space-y-10 animate-in fade-in duration-500">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                                {[
                                    { label: "Total Revenue", value: `₹${stats.total}`, icon: Wallet, color: "text-blue-500", bg: "bg-blue-500/10" },
                                    { label: "Amount Done", value: `₹${stats.done}`, icon: CheckCircle2, color: "text-green-500", bg: "bg-green-500/10" },
                                    { label: "Amount Pending", value: `₹${stats.pending}`, icon: Clock, color: "text-red-500", bg: "bg-red-500/10" },
                                    { label: "Total Clients", value: stats.count, icon: Users, color: "text-purple-500", bg: "bg-purple-500/10" },
                                ].map((stat, i) => (
                                    <Card key={i} className="bg-[#161b22] border-[#30363d] rounded-[2rem] border-b-8 border-black group hover:-translate-y-1 transition-all">
                                        <CardContent className="p-6 text-center space-y-3">
                                            <div className={cn("mx-auto p-4 rounded-2xl w-fit", stat.bg)}>
                                                <stat.icon className={cn("w-8 h-8", stat.color)} />
                                            </div>
                                            <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">{stat.label}</p>
                                            <h3 className="text-3xl font-black italic">{stat.value}</h3>
                                        </CardContent>
                                    </Card>
                                ))}
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                <Card className="bg-[#161b22] border-[#30363d] rounded-[2.5rem] border-b-8 border-black p-8">
                                    <CardHeader className="p-0 mb-8"><CardTitle className="text-xl font-black uppercase italic text-blue-500 flex items-center gap-3"><TrendingUp className="w-6 h-6"/> Payment Matrix</CardTitle></CardHeader>
                                    <div className="h-[350px] w-full">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <PieChart>
                                                <Pie
                                                    data={chartData}
                                                    cx="50%"
                                                    cy="50%"
                                                    innerRadius={80}
                                                    outerRadius={120}
                                                    paddingAngle={10}
                                                    dataKey="value"
                                                >
                                                    {chartData.map((entry, index) => (
                                                        <Cell key={`cell-${index}`} fill={entry.color} stroke="none" />
                                                    ))}
                                                </Pie>
                                                <Tooltip contentStyle={{ backgroundColor: '#161b22', border: 'none', borderRadius: '15px' }} />
                                            </PieChart>
                                        </ResponsiveContainer>
                                        <div className="flex justify-center gap-10 mt-4">
                                            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-green-500"></div><span className="text-[10px] font-black uppercase tracking-widest">DONE</span></div>
                                            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-red-500"></div><span className="text-[10px] font-black uppercase tracking-widest">PENDING</span></div>
                                        </div>
                                    </div>
                                </Card>

                                <Card className="bg-[#161b22] border-[#30363d] rounded-[2.5rem] border-b-8 border-black p-8">
                                    <CardHeader className="p-0 mb-8"><CardTitle className="text-xl font-black uppercase italic text-blue-500 flex items-center gap-3"><FileBarChart className="w-6 h-6"/> Revenue by Work</CardTitle></CardHeader>
                                    <div className="h-[350px] w-full">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <BarChart data={workData}>
                                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#30363d" />
                                                <XAxis dataKey="name" stroke="#4b5563" fontSize={10} axisLine={false} tickLine={false} />
                                                <YAxis stroke="#4b5563" fontSize={10} axisLine={false} tickLine={false} />
                                                <Tooltip cursor={{ fill: 'transparent' }} contentStyle={{ backgroundColor: '#161b22', border: 'none', borderRadius: '15px' }} />
                                                <Bar dataKey="value" fill="#3b82f6" radius={[10, 10, 0, 0]} />
                                            </BarChart>
                                        </ResponsiveContainer>
                                    </div>
                                </Card>
                            </div>
                        </TabsContent>

                        {/* --- DATA ENTRY SHEET --- */}
                        <TabsContent value="entry" className="animate-in slide-in-from-bottom-5 duration-500">
                            <Card className="max-w-2xl mx-auto bg-[#161b22] border-[#30363d] rounded-[3rem] border-b-[15px] border-black shadow-[0_40px_100px_rgba(0,0,0,0.7)] overflow-hidden">
                                <CardHeader className="bg-black/30 p-10 text-center border-b border-white/5">
                                    <div className="mx-auto w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center mb-4 shadow-2xl"><PlusCircle className="w-8 h-8 text-white"/></div>
                                    <CardTitle className="text-3xl font-black italic uppercase tracking-tighter text-white">Smart Input Form</CardTitle>
                                    <CardDescription className="text-[10px] font-bold uppercase tracking-[0.4em] text-gray-500 mt-2">New Transaction Indexing Engine</CardDescription>
                                </CardHeader>
                                <CardContent className="p-10 space-y-8">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest">Entry Date</Label>
                                            <Input readOnly value={todayDisplay} className="bg-black/40 border-[#30363d] h-14 font-black italic text-blue-500" />
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest">Work Type</Label>
                                            <Select value={formData.workType} onValueChange={(v) => setFormData({...formData, workType: v})}>
                                                <SelectTrigger className="h-14 bg-black/40 border-[#30363d] rounded-xl text-xs font-bold">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent className="bg-[#161b22] border-[#30363d] text-white">
                                                    {workTypes.map(w => <SelectItem key={w} value={w} className="text-xs uppercase font-black">{w}</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest">Customer Full Name</Label>
                                        <Input placeholder="Enter Client Name..." value={formData.customerName} onChange={e => setFormData({...formData, customerName: e.target.value})} className="bg-black/40 border-[#30363d] h-14 font-bold text-lg" />
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest">Mobile Number</Label>
                                            <Input placeholder="91XXXXXXXX" value={formData.mobile} onChange={e => setFormData({...formData, mobile: e.target.value})} className="bg-black/40 border-[#30363d] h-14 font-bold tracking-widest" />
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest">Amount (₹)</Label>
                                            <Input type="number" placeholder="₹00.00" value={formData.amount} onChange={e => setFormData({...formData, amount: e.target.value})} className="bg-black/40 border-blue-500/30 h-14 font-black text-xl text-blue-500" />
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest">Initial Payment Status</Label>
                                        <div className="grid grid-cols-2 gap-4">
                                            <Button 
                                                variant={formData.status === 'Pending' ? 'default' : 'outline'} 
                                                onClick={() => setFormData({...formData, status: 'Pending'})}
                                                className={cn("h-14 rounded-xl font-black uppercase text-[10px] transition-all", formData.status === 'Pending' && "bg-red-600 border-none shadow-xl")}
                                            >
                                                PENDING
                                            </Button>
                                            <Button 
                                                variant={formData.status === 'Done' ? 'default' : 'outline'} 
                                                onClick={() => setFormData({...formData, status: 'Done'})}
                                                className={cn("h-14 rounded-xl font-black uppercase text-[10px] transition-all", formData.status === 'Done' && "bg-green-600 border-none shadow-xl")}
                                            >
                                                DONE
                                            </Button>
                                        </div>
                                    </div>
                                </CardContent>
                                <CardFooter className="p-10 bg-black/40 flex gap-4">
                                    <Button variant="ghost" onClick={handleClearForm} className="flex-1 h-16 rounded-2xl font-black uppercase tracking-widest text-[10px]">CLEAR FORM</Button>
                                    <Button onClick={handleSaveEntry} className="flex-[2] h-16 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase tracking-widest rounded-2xl shadow-2xl border-b-4 border-blue-900 active:border-b-0 active:translate-y-1">
                                        <Save className="mr-3 w-6 h-6" /> SAVE TO DATABASE
                                    </Button>
                                </CardFooter>
                            </Card>
                        </TabsContent>

                        {/* --- DATABASE SHEET --- */}
                        <TabsContent value="database" className="space-y-8 animate-in zoom-in-95 duration-500">
                            <Card className="bg-[#161b22] border-[#30363d] rounded-[2.5rem] border-b-8 border-black overflow-hidden shadow-2xl">
                                <CardHeader className="p-8 border-b border-[#30363d] flex flex-col md:flex-row items-center justify-between gap-6 bg-black/20">
                                    <div className="flex items-center gap-4">
                                        <div className="p-3 bg-blue-600/20 rounded-xl"><Database className="w-6 h-6 text-blue-500" /></div>
                                        <div>
                                            <CardTitle className="text-xl font-black italic uppercase tracking-tighter">Master Database Ledger</CardTitle>
                                            <CardDescription className="text-[10px] font-bold uppercase text-gray-600 tracking-widest">Active Data Lake Synchronizer</CardDescription>
                                        </div>
                                    </div>
                                    <div className="flex gap-4 w-full md:w-auto">
                                        <div className="relative flex-1 md:w-64">
                                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-600" />
                                            <Input 
                                                placeholder="Search entries..." 
                                                value={searchQuery}
                                                onChange={e => setSearchQuery(e.target.value)}
                                                className="pl-10 bg-[#0d1117] border-[#30363d] h-11 text-xs rounded-xl"
                                            />
                                        </div>
                                        <Select value={filterStatus} onValueChange={setFilterStatus}>
                                            <SelectTrigger className="w-32 bg-[#0d1117] border-[#30363d] h-11 text-[10px] font-black uppercase rounded-xl">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent className="bg-[#161b22] border-[#30363d] text-white">
                                                <SelectItem value="ALL" className="text-[10px] font-black uppercase">ALL DATA</SelectItem>
                                                <SelectItem value="Done" className="text-[10px] font-black uppercase">DONE</SelectItem>
                                                <SelectItem value="Pending" className="text-[10px] font-black uppercase">PENDING</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </CardHeader>
                                <CardContent className="p-0">
                                    <div className="overflow-x-auto">
                                        <Table>
                                            <TableHeader className="bg-black/40 border-b border-[#30363d]">
                                                <TableRow className="hover:bg-transparent border-none">
                                                    <TableHead className="w-32 font-black uppercase text-[10px] tracking-widest text-gray-500">ENTRY ID</TableHead>
                                                    <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">DATE</TableHead>
                                                    <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">CLIENT IDENTITY</TableHead>
                                                    <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">WORK CLASS</TableHead>
                                                    <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">AMOUNT</TableHead>
                                                    <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">STATUS</TableHead>
                                                    <TableHead className="text-right font-black uppercase text-[10px] tracking-widest text-gray-500">ACTION</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {filteredEntries.length > 0 ? (
                                                    filteredEntries.map((entry) => (
                                                        <TableRow key={entry.id} className="border-b border-[#30363d] hover:bg-white/[0.02] transition-colors">
                                                            <TableCell className="font-mono text-xs text-blue-500 font-bold">{entry.id}</TableCell>
                                                            <TableCell className="text-xs font-bold text-gray-400">{entry.date}</TableCell>
                                                            <TableCell>
                                                                <div className="flex flex-col">
                                                                    <span className="font-black uppercase italic text-xs">{entry.customerName}</span>
                                                                    <span className="text-[10px] text-gray-600 font-mono tracking-tighter">{entry.mobile}</span>
                                                                </div>
                                                            </TableCell>
                                                            <TableCell><Badge className="bg-gray-800 text-gray-400 border-none text-[8px] font-black uppercase">{entry.workType}</Badge></TableCell>
                                                            <TableCell className="font-black text-white italic">₹{entry.amount}</TableCell>
                                                            <TableCell>
                                                                <Badge className={cn(
                                                                    "border-none text-[8px] font-black uppercase px-3 h-5 flex items-center w-fit",
                                                                    entry.status === 'Done' ? "bg-green-600 text-white" : "bg-red-600 text-white"
                                                                )}>
                                                                    {entry.status}
                                                                </Badge>
                                                            </TableCell>
                                                            <TableCell className="text-right">
                                                                <Button size="icon" variant="ghost" className="text-red-500 hover:bg-red-500/10" onClick={() => deleteEntry(entry.id)}>
                                                                    <Trash2 className="w-4 h-4" />
                                                                </Button>
                                                            </TableCell>
                                                        </TableRow>
                                                    ))
                                                ) : (
                                                    <TableRow>
                                                        <TableCell colSpan={7} className="h-40 text-center opacity-30 grayscale">
                                                            <div className="space-y-4">
                                                                <Database className="w-12 h-12 mx-auto" />
                                                                <p className="text-[10px] font-black uppercase tracking-[0.4em] italic">No active nodes in ledger</p>
                                                            </div>
                                                        </TableCell>
                                                    </TableRow>
                                                )}
                                            </TableBody>
                                        </Table>
                                    </div>
                                </CardContent>
                            </Card>
                        </TabsContent>

                        {/* --- REPORTS SHEET --- */}
                        <TabsContent value="reports" className="space-y-10 animate-in fade-in duration-700">
                             <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <Card className="bg-[#161b22] border-[#30363d] rounded-2xl border-b-4 border-black p-6">
                                    <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Avg Transaction</p>
                                    <h3 className="text-2xl font-black italic text-blue-500 mt-1">₹{entries.length > 0 ? (stats.total / entries.length).toFixed(0) : '0'}</h3>
                                </Card>
                                <Card className="bg-[#161b22] border-[#30363d] rounded-2xl border-b-4 border-black p-6">
                                    <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Conversion Rate</p>
                                    <h3 className="text-2xl font-black italic text-green-500 mt-1">{entries.length > 0 ? ((entries.filter(e => e.status === 'Done').length / entries.length) * 100).toFixed(0) : '0'}%</h3>
                                </Card>
                                <Card className="bg-[#161b22] border-[#30363d] rounded-2xl border-b-4 border-black p-6">
                                    <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Outstanding Debt</p>
                                    <h3 className="text-2xl font-black italic text-red-500 mt-1">₹{stats.pending}</h3>
                                </Card>
                            </div>

                            <Card className="bg-[#161b22] border-[#30363d] rounded-[2.5rem] border-b-[15px] border-black p-10 overflow-hidden shadow-2xl relative">
                                <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-blue-600 blur-[150px] opacity-5 -mr-40 -mt-40"></div>
                                <div className="relative z-10 space-y-10">
                                    <div className="flex items-center justify-between">
                                        <div className="space-y-1">
                                            <h3 className="text-2xl font-black italic uppercase tracking-tighter text-white">Universal Revenue Stream</h3>
                                            <p className="text-[10px] font-bold text-gray-600 uppercase tracking-[0.3em]">Historical Node Synchronization</p>
                                        </div>
                                        <Button variant="outline" className="border-[#30363d] text-gray-400 font-black text-[10px] h-10 px-6 rounded-xl uppercase">EXPORT PDF REPORT</Button>
                                    </div>

                                    <div className="h-[400px] w-full">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <AreaChart data={entries.map(e => ({ name: e.date, value: e.amount }))}>
                                                <defs>
                                                    <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/><stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/></linearGradient>
                                                </defs>
                                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#30363d" />
                                                <XAxis dataKey="name" stroke="#4b5563" fontSize={10} axisLine={false} tickLine={false} />
                                                <YAxis stroke="#4b5563" fontSize={10} axisLine={false} tickLine={false} />
                                                <Tooltip contentStyle={{ backgroundColor: '#161b22', border: 'none', borderRadius: '15px' }} />
                                                <Area type="monotone" dataKey="value" stroke="#3b82f6" fillOpacity={1} fill="url(#colorValue)" strokeWidth={4} />
                                            </AreaChart>
                                        </ResponsiveContainer>
                                    </div>
                                </div>
                            </Card>
                        </TabsContent>

                        {/* --- SETTINGS SHEET --- */}
                        <TabsContent value="settings" className="animate-in slide-in-from-right-5 duration-500">
                             <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-4xl mx-auto">
                                <Card className="bg-[#161b22] border-[#30363d] rounded-[2rem] border-b-8 border-black p-8 space-y-6">
                                    <div className="flex items-center gap-3"><ShieldCheck className="w-6 h-6 text-blue-500" /><h4 className="font-black italic uppercase text-lg">System Security</h4></div>
                                    <p className="text-xs text-gray-500 leading-relaxed font-medium">Configure administrative permissions and encryption levels for the business database ledger.</p>
                                    <div className="space-y-4">
                                         <div className="flex items-center justify-between p-4 bg-black/20 rounded-xl border border-white/5">
                                            <div className="flex items-center gap-3"><Lock className="w-4 h-4 text-gray-600"/><span className="text-[10px] font-black uppercase tracking-widest">Admin Protection</span></div>
                                            <Badge className="bg-blue-600 text-white border-none font-black text-[8px]">ACTIVE</Badge>
                                        </div>
                                        <div className="flex items-center justify-between p-4 bg-black/20 rounded-xl border border-white/5 opacity-50">
                                            <div className="flex items-center gap-3"><RefreshCw className="w-4 h-4 text-gray-600"/><span className="text-[10px] font-black uppercase tracking-widest">Auto Backup</span></div>
                                            <Badge className="bg-gray-800 text-gray-600 border-none font-black text-[8px]">LOCKED</Badge>
                                        </div>
                                    </div>
                                </Card>

                                <Card className="bg-[#161b22] border-[#30363d] rounded-[2rem] border-b-8 border-black p-8 space-y-6">
                                    <div className="flex items-center gap-3"><LayoutGrid className="w-6 h-6 text-blue-500" /><h4 className="font-black italic uppercase text-lg">Work Catalog</h4></div>
                                    <p className="text-xs text-gray-500 leading-relaxed font-medium">Manage the classification nodes for various services offered in the smart system.</p>
                                    <div className="flex flex-wrap gap-2">
                                        {workTypes.map(w => <Badge key={w} className="bg-black/40 text-blue-500 border border-blue-500/20 px-4 py-2 font-black text-[8px] tracking-widest uppercase">{w}</Badge>)}
                                        <Button variant="ghost" className="h-8 px-3 rounded-full text-gray-600 hover:text-white border-2 border-dashed border-[#30363d]"><PlusCircle className="w-4 h-4 mr-2"/> ADD CLASS</Button>
                                    </div>
                                </Card>
                             </div>
                        </TabsContent>
                    </Tabs>

                    <div className="text-center opacity-30 pt-10 border-t border-[#30363d]">
                        <p className="text-[8px] font-bold text-gray-700 uppercase tracking-[0.6em]">Powered by Digital My Business</p>
                    </div>

                </div>
            </ScrollArea>
        </div>
    );
}
