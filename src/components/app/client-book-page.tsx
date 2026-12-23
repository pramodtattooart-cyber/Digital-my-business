
'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
    Plus, 
    Trash2, 
    Phone, 
    MessageSquare, 
    Search, 
    Users, 
    Zap, 
    Clock, 
    Smartphone, 
    ShieldCheck, 
    X,
    ArrowLeft,
    UserCircle2,
    Users2,
    Download,
    Filter,
    Calendar,
    ChevronRight,
    MoreVertical,
    CheckCircle2,
    TrendingUp,
    IndianRupee,
    MessageCircle,
    Copy,
    Send,
    Eye,
    Edit,
    Tag,
    Share2,
    AlertCircle,
    LayoutGrid,
    Check,
    Sparkles,
    Settings,
    AtSign,
    Heart,
    FileText,
    History,
    Activity,
    PlusCircle,
    UserPlus,
    Ban,
    Globe,
    BarChart3,
    Target,
    ListTodo,
    ChevronLeft,
    HandHeart,
    Rocket,
    Megaphone,
    Upload,
    Camera,
    Printer,
    FileJson,
    Save,
    Crown,
    ShieldAlert,
    Layers,
    FolderPlus,
    Loader2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { 
    Table, 
    TableBody, 
    TableCell, 
    TableHead, 
    TableHeader, 
    TableRow 
} from '@/components/ui/table';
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
    DialogClose,
} from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAppState } from '@/context/app-state-provider';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { useUser, useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import { doc, setDoc, deleteDoc, serverTimestamp, collection, query, orderBy, where, getDocs, limit, addDoc } from 'firebase/firestore';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Textarea } from '@/components/ui/textarea';
import Image from 'next/image';
import { FirestorePermissionError, type SecurityRuleContext } from '@/firebase/errors';
import { errorEmitter } from '@/firebase/error-emitter';
import {
    readLocalContacts,
    upsertLocalContact,
    buildClientContactId,
    type LocalClientContact,
} from '@/lib/client-wallet-sync';

// --- SUB-COMPONENTS ---
import ClientProfileView from './client-360-profile';
import CampaignHub from './campaign-hub';

const quickFilters = [
    { label: 'All Clients', id: 'all' },
    { label: 'Bill Book', id: 'bill_book' },
    { label: 'VIP Members', id: 'vip' },
    { label: 'Recent Visits', id: 'recent' },
    { label: 'At Risk', id: 'at_risk' },
    { label: 'Birthdays', id: 'birthday' },
    { label: 'Pending Payment', id: 'pending' },
    { label: 'WhatsApp Opt-in', id: 'wa_optin' },
];

export default function ClientBookPage() {
    const { setHomeScreen, businessDetails, t } = useAppState();
    const { firestore, areServicesAvailable } = useFirebase();
    const { user } = useUser();
    const { toast } = useToast();

    // --- VIEW NAVIGATION ---
    const [activeView, setActiveView] = useState<'list' | 'profile' | 'campaign'>('list');
    const [selectedClientId, setSelectedClientId] = useState<string | null>(null);

    // --- UI STATES ---
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [selectedClients, setSelectedClients] = useState<string[]>([]);
    const [isAddFormOpen, setIsAddFormOpen] = useState(false);
    const [isExporting, setIsExporting] = useState(false);
    const [activeQuickFilter, setActiveQuickFilter] = useState('all');
    const [isGroupDialogOpen, setIsGroupDialogOpen] = useState(false);
    const [groupName, setGroupName] = useState('');

    // --- LOCAL AUTO-SAVED CLIENTS (BILL BOOK + GUEST MODE) ---
    const [localContacts, setLocalContacts] = useState<LocalClientContact[]>([]);

    useEffect(() => {
        const refreshLocal = () => setLocalContacts(readLocalContacts());
        refreshLocal();
        window.addEventListener('storage', refreshLocal);
        window.addEventListener('dmb:contacts-updated', refreshLocal);
        return () => {
            window.removeEventListener('storage', refreshLocal);
            window.removeEventListener('dmb:contacts-updated', refreshLocal);
        };
    }, []);

    // --- FETCH DATA NODES ---
    const contactsQuery = useMemoFirebase(() => {
        if (!firestore || !user || !areServicesAvailable) return null;
        return query(collection(firestore, 'users', user.uid, 'contacts'), orderBy('updatedAt', 'desc'));
    }, [firestore, user, areServicesAvailable]);

    const { data: cloudContacts, isLoading: isContactsLoading } = useCollection(contactsQuery);

    const contacts = useMemo(() => {
        const mergedMap = new Map<string, any>();
        if (Array.isArray(cloudContacts)) {
            cloudContacts.forEach((c: any) => {
                if (c?.id) mergedMap.set(c.id, c);
            });
        }
        localContacts.forEach((lc) => {
            if (!lc?.id) return;
            if (!mergedMap.has(lc.id)) {
                mergedMap.set(lc.id, lc);
            }
        });
        return Array.from(mergedMap.values());
    }, [cloudContacts, localContacts]);

    const groupsQuery = useMemoFirebase(() => {
        if (!firestore || !user || !areServicesAvailable) return null;
        return query(collection(firestore, 'users', user.uid, 'groups'), orderBy('createdAt', 'desc'));
    }, [firestore, user, areServicesAvailable]);

    const { data: groups, isLoading: isGroupsLoading } = useCollection(groupsQuery);

    // --- CRM LOGIC ---
    const filteredClients = useMemo(() => {
        if (!contacts) return [];
        return contacts.filter(c => {
            const matchesSearch = 
                (c.name?.toLowerCase() || '').includes(searchQuery.toLowerCase()) || 
                (c.phone1?.includes(searchQuery)) ||
                (c.email?.toLowerCase().includes(searchQuery.toLowerCase()));
            
            const matchesStatus = statusFilter === 'ALL' || c.status === statusFilter;
            
            let matchesQuickFilter = true;
            if (activeQuickFilter === 'bill_book') matchesQuickFilter = (c.tags || []).includes('Bill Book') || c.source === 'bill_book';
            else if (activeQuickFilter === 'vip') matchesQuickFilter = (c.tags || []).includes('VIP');
            else if (activeQuickFilter === 'at_risk') matchesQuickFilter = (c.healthScore || 100) < 40;
            else if (activeQuickFilter === 'wa_optin') matchesQuickFilter = c.whatsappStatus === 'Opted In';
            
            return matchesSearch && matchesStatus && matchesQuickFilter;
        });
    }, [contacts, searchQuery, statusFilter, activeQuickFilter]);

    const stats = useMemo(() => {
        if (!contacts) return { total: 0, vip: 0, risk: 0, value: 0, new: 0 };
        return {
            total: contacts.length,
            vip: contacts.filter(c => (c.tags || []).includes('VIP')).length,
            risk: contacts.filter(c => (c.healthScore || 100) < 40).length,
            value: contacts.reduce((acc, c) => acc + (Number(c.lifetimeValue) || 0), 0),
            new: contacts.filter(c => {
                const created = c.createdAt?.toDate ? c.createdAt.toDate() : (c.createdAt ? new Date(c.createdAt) : new Date());
                return (Date.now() - created.getTime()) < 86400000 * 30; // 30 days
            }).length
        };
    }, [contacts]);

    const toggleSelectClient = (id: string) => {
        setSelectedClients(prev => 
            prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
        );
    };

    const handleSelectAll = () => {
        if (selectedClients.length === filteredClients.length) setSelectedClients([]);
        else setSelectedClients(filteredClients.map(c => c.id));
    };

    const handleCreateGroup = async () => {
        if (!groupName || selectedClients.length === 0 || !user || !firestore) return;

        try {
            const groupRef = collection(firestore, 'users', user.uid, 'groups');
            await addDoc(groupRef, {
                name: groupName.toUpperCase(),
                memberIds: selectedClients,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            });
            toast({ title: "Smart Group Created ✓", description: `${selectedClients.length} members indexed.` });
            setIsGroupDialogOpen(false);
            setGroupName('');
            setSelectedClients([]);
        } catch (e) {
            console.error("Create client group error:", e);
            toast({ variant: 'destructive', title: "Sync Failed" });
        }
    };

    const handleSelectGroupMembers = (memberIds: string[]) => {
        setSelectedClients(memberIds);
        toast({ title: `${memberIds.length} Members Selected ✓` });
    };

    const handleViewProfile = (id: string) => {
        setSelectedClientId(id);
        setActiveView('profile');
    };

    if (activeView === 'profile' && selectedClientId) {
        return <ClientProfileView clientId={selectedClientId} onBack={() => { setSelectedClientId(null); setActiveView('list'); }} />;
    }

    if (activeView === 'campaign') {
        return <CampaignHub selectedClients={selectedClients} onBack={() => setActiveView('list')} />;
    }

    return (
        <div className="h-full bg-[#f8f9fa] dark:bg-[#050505] flex flex-col overflow-hidden font-sans transition-all duration-500 text-left">
            
            <div className="bg-white dark:bg-[#161b22] border-b-[4px] border-black p-3 flex items-center justify-between px-6 shrink-0 z-[100] shadow-sm">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="icon" onClick={() => setHomeScreen('Home')} className="h-9 w-9 rounded-xl bg-black/5"><ChevronLeft className="w-5 h-5"/></Button>
                    <div className="p-2 bg-blue-600 rounded-xl shadow-lg border-2 border-black"><ShieldCheck className="w-5 h-5 text-white" /></div>
                    <span className="text-[10px] font-black uppercase text-gray-500 tracking-widest italic">Central CRM Synchronization Active</span>
                </div>
                <div className="flex items-center gap-3">
                    <Badge className="bg-green-600/10 text-green-500 border-none font-black text-[8px] px-3 animate-pulse">AUTO SYNC: LIVE</Badge>
                </div>
            </div>

            <ScrollArea className="flex-1">
                <div className="p-4 sm:p-10 max-w-[1700px] mx-auto space-y-10 pb-40">
                    
                    <div className="flex flex-col lg:flex-row items-center justify-between gap-8 mb-4">
                        <div className="flex items-center gap-6">
                            <div className="p-5 bg-[#e91e63] rounded-[2.5rem] shadow-2xl border-4 border-black rotate-[-3deg] text-white">
                                <Users2 className="w-12 h-12" />
                            </div>
                            <div className="text-left">
                                <h1 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter text-foreground leading-none">Client Book Pro</h1>
                                <p className="text-[10px] sm:text-xs font-bold text-gray-500 uppercase tracking-widest mt-2">Neural Hub V15.0 • Intelligent Customer 360 System</p>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-4 w-full lg:w-auto">
                            <Button onClick={() => setIsAddFormOpen(true)} className="flex-1 lg:flex-none h-16 px-10 bg-[#FF8C00] hover:bg-orange-600 text-black font-black uppercase text-xs rounded-2xl shadow-xl border-b-[10px] border-orange-950 active:border-b-0 active:translate-y-2 transition-all">
                                <PlusCircle className="mr-3 w-6 h-6" /> ENROLL NEW CLIENT
                            </Button>
                            <Button onClick={() => setActiveView('campaign')} className="flex-1 lg:flex-none h-16 px-10 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-xs rounded-2xl shadow-xl border-b-[10px] border-blue-950 active:border-b-0 active:translate-y-2 transition-all">
                                <Megaphone className="mr-3 w-6 h-6" /> CAMPAIGN HUB
                            </Button>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-5 gap-6">
                        <KPICard label="Total Clients" value={stats.total} icon={Users} color="text-blue-500" bg="bg-blue-50" />
                        <KPICard label="Active (30D)" value={stats.new} icon={Zap} color="text-emerald-500" bg="bg-emerald-50" />
                        <KPICard label="VIP Nodes" value={stats.vip} icon={Crown} color="text-purple-600" bg="bg-purple-50" />
                        <KPICard label="At Risk" value={stats.risk} icon={ShieldAlert} color="text-red-500" bg="bg-red-50" />
                        <KPICard label="LTV Magnitude" value={`₹${stats.value.toLocaleString()}`} icon={IndianRupee} color="text-orange-600" bg="bg-orange-50" />
                    </div>

                    <Tabs defaultValue="list" className="w-full">
                        <TabsList className="bg-white dark:bg-[#161b22] border-[4px] border-black p-1 rounded-2xl h-16 mb-10 w-full lg:w-fit shadow-2xl">
                            <TabsTrigger value="list" className="data-[state=active]:bg-blue-600 font-black uppercase text-[10px] h-full px-10 rounded-xl tracking-widest transition-all">CLIENT MASTER</TabsTrigger>
                            <TabsTrigger value="groups" className="data-[state=active]:bg-[#e91e63] font-black uppercase text-[10px] h-full px-10 rounded-xl tracking-widest transition-all">SMART GROUPS</TabsTrigger>
                        </TabsList>

                        <TabsContent value="list" className="space-y-10 animate-in fade-in duration-500">
                            <Card className="bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[3rem] p-6 sm:p-10 shadow-2xl space-y-10">
                                <div className="flex flex-col lg:flex-row items-center gap-8">
                                    <div className="relative flex-1 w-full group">
                                        <Search className="absolute left-6 top-1/2 -translate-y-1/2 w-6 h-6 text-gray-400 group-focus-within:text-[#e91e63] transition-colors" />
                                        <Input 
                                            placeholder="Search by Identity, Signal, or Node ID..." 
                                            value={searchQuery}
                                            onChange={e => setSearchQuery(e.target.value)}
                                            className="h-16 pl-16 bg-black/5 dark:bg-black/40 border-none rounded-3xl font-black italic text-sm sm:text-lg uppercase shadow-inner focus-visible:ring-2 focus-visible:ring-[#e91e63]"
                                        />
                                    </div>
                                    <div className="flex items-center gap-4 w-full lg:w-auto">
                                        <Select value={statusFilter} onValueChange={setStatusFilter}>
                                            <SelectTrigger className="h-16 w-full lg:w-56 bg-black/5 border-none rounded-2xl font-black uppercase text-[10px] italic"><SelectValue placeholder="STATUS PROTOCOL" /></SelectTrigger>
                                            <SelectContent className="bg-white dark:bg-[#161b22] border-4 border-black">
                                                <SelectItem value="ALL" className="font-black text-[10px]">ALL SIGNALS</SelectItem>
                                                <SelectItem value="Active" className="font-black text-[10px]">ACTIVE NODES</SelectItem>
                                                <SelectItem value="Inactive" className="font-black text-[10px]">INACTIVE NODES</SelectItem>
                                                <SelectItem value="VIP" className="font-black text-[10px]">VIP ENTITIES</SelectItem>
                                            </SelectContent>
                                        </Select>
                                        <Button variant="outline" className="h-16 w-16 rounded-2xl border-4 border-black bg-white dark:bg-black/40 shadow-xl"><Filter className="w-6 h-6"/></Button>
                                        <Button variant="outline" className="h-16 px-8 rounded-2xl border-4 border-black bg-white dark:bg-black/40 font-black uppercase text-[10px] shadow-xl" onClick={() => setIsExporting(true)}>
                                            <Download className="mr-2 w-5 h-5"/> EXPORT
                                        </Button>
                                    </div>
                                </div>

                                <ScrollArea className="w-full">
                                    <div className="flex gap-4 pb-4">
                                        {quickFilters.map(f => (
                                            <Badge 
                                                key={f.id} 
                                                className={cn(
                                                    "cursor-pointer px-8 py-3 rounded-2xl font-black uppercase text-[10px] border-4 transition-all active:scale-95",
                                                    activeQuickFilter === f.id ? "bg-[#e91e63] text-white border-black shadow-xl scale-105" : "bg-black/5 border-black/5 text-gray-500 hover:border-black"
                                                )}
                                                onClick={() => setActiveQuickFilter(f.id)}
                                            >
                                                {f.label}
                                            </Badge>
                                        ))}
                                    </div>
                                    <ScrollBar orientation="horizontal" className="hidden" />
                                </ScrollArea>
                            </Card>

                            <Card className="bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[3rem] overflow-hidden shadow-2xl border-b-[30px] border-black">
                                <div className="p-6 bg-black text-white flex items-center justify-between">
                                    <div className="flex items-center gap-6">
                                        <Checkbox checked={selectedClients.length === filteredClients.length && filteredClients.length > 0} onCheckedChange={handleSelectAll} className="border-white data-[state=checked]:bg-[#FF8C00]" />
                                        <h3 className="text-xl font-black italic uppercase tracking-widest">{selectedClients.length > 0 ? `${selectedClients.length} NODES SELECTED` : 'MASTER REGISTRY'}</h3>
                                    </div>
                                    {selectedClients.length > 0 && (
                                        <div className="flex gap-3">
                                            <Button size="sm" onClick={() => setIsGroupDialogOpen(true)} className="bg-emerald-600 font-black uppercase text-[8px] h-10 px-6 rounded-xl shadow-xl border-b-4 border-green-950 active:border-b-0"><FolderPlus className="w-4 h-4 mr-2"/> SAVE AS GROUP</Button>
                                            <Button size="sm" onClick={() => setActiveView('campaign')} className="bg-blue-600 font-black uppercase text-[8px] h-10 px-6 rounded-xl shadow-xl border-b-4 border-blue-950 active:border-b-0"><Send className="w-4 h-4 mr-2"/> SEND OFFERS</Button>
                                        </div>
                                    )}
                                </div>
                                <ScrollArea orientation="horizontal" className="w-full">
                                    <Table className="min-w-[1200px]">
                                        <TableHeader className="bg-black/[0.02]">
                                            <TableRow className="hover:bg-transparent border-b-4 border-black/5">
                                                <TableHead className="w-12"></TableHead>
                                                <TableHead className="px-8 py-6 font-black uppercase text-[10px] tracking-[0.2em] text-gray-400">IDENTITY NODE</TableHead>
                                                <TableHead className="font-black uppercase text-[10px] tracking-[0.2em] text-gray-400">SIGNALS</TableHead>
                                                <TableHead className="font-black uppercase text-[10px] tracking-[0.2em] text-gray-400">HUB ORIGIN</TableHead>
                                                <TableHead className="font-black uppercase text-[10px] tracking-[0.2em] text-gray-400">LAST SYNC</TableHead>
                                                <TableHead className="font-black uppercase text-[10px] tracking-[0.2em] text-gray-400">MAGNITUDE (LTV)</TableHead>
                                                <TableHead className="font-black uppercase text-[10px] tracking-[0.2em] text-gray-400">HEALTH</TableHead>
                                                <TableHead className="text-right px-10 font-black uppercase text-[10px] tracking-[0.2em] text-gray-400">ACTIONS</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {isContactsLoading ? (
                                                <TableRow><TableCell colSpan={8} className="py-20 text-center"><Loader2 className="animate-spin mx-auto w-12 h-12 text-[#e91e63]"/></TableCell></TableRow>
                                            ) : filteredClients.map((client) => (
                                                <TableRow key={client.id} className="group border-b-2 border-black/5 hover:bg-blue-50/20 dark:hover:bg-white/[0.02] transition-colors">
                                                    <TableCell className="px-6">
                                                        <Checkbox checked={selectedClients.includes(client.id)} onCheckedChange={() => toggleSelectClient(client.id)} className="border-black/20 data-[state=checked]:bg-[#e91e63]" />
                                                    </TableCell>
                                                    <TableCell className="px-8 py-8">
                                                        <div className="flex items-center gap-5">
                                                            <div className="relative shrink-0">
                                                                <Avatar className="w-14 h-14 rounded-2xl border-2 border-black shadow-xl group-hover:rotate-3 transition-transform">
                                                                    <AvatarImage src={client.photo} />
                                                                    <AvatarFallback className="bg-blue-600 text-white font-black text-xl italic">{client.name?.[0]}</AvatarFallback>
                                                                </Avatar>
                                                                {(client.tags || []).includes('VIP') && <Crown className="absolute -top-2 -right-2 w-6 h-6 text-yellow-500 drop-shadow-md" />}
                                                            </div>
                                                            <div className="flex flex-col text-left overflow-hidden">
                                                                <span className="text-base sm:text-lg font-black uppercase italic text-foreground leading-none truncate max-w-[200px]">{client.name}</span>
                                                                <span className="text-[9px] font-bold text-gray-500 uppercase tracking-widest mt-2">ID: {client.id.toUpperCase()}</span>
                                                            </div>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="flex flex-col gap-2 text-left">
                                                            <div className="flex items-center gap-3 text-[10px] font-black text-foreground tracking-widest"><Smartphone className="w-3.5 h-3.5 text-blue-500" /> {client.phone1}</div>
                                                            {client.whatsappStatus === 'Opted In' ? (
                                                                <div className="flex items-center gap-3 text-[10px] font-black text-green-500 italic"><MessageCircle className="w-3.5 h-3.5" /> WHATSAPP ACTIVE</div>
                                                            ) : (
                                                                <div className="flex items-center gap-3 text-[10px] font-bold text-gray-400 uppercase tracking-tighter">WHATSAPP N/A</div>
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="flex flex-col gap-1 items-start">
                                                            <Badge className="border-black/5 bg-black/5 text-gray-500 font-black text-[8px] px-3 uppercase tracking-tighter shadow-sm">
                                                                {client.source === 'bill_book' ? 'BILL BOOK AUTO' : (client.store || 'MAIN HUB')}
                                                            </Badge>
                                                            {client.lastBillNo && (
                                                                <span className="text-[9px] font-black text-blue-600 uppercase tracking-wider">#{client.lastBillNo}</span>
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="font-bold text-xs italic text-gray-500">{client.lastVisit || 'NEVER'}</TableCell>
                                                    <TableCell className="font-black text-xl italic text-emerald-600">₹{(Number(client.lifetimeValue) || 0).toLocaleString()}</TableCell>
                                                    <TableCell>
                                                        <div className="flex flex-col gap-1.5">
                                                            <div className="flex justify-between text-[8px] font-black uppercase">
                                                                <span>{client.healthScore || 100}%</span>
                                                            </div>
                                                            <div className="h-1.5 w-24 bg-black/5 rounded-full overflow-hidden border border-black/5">
                                                                <div className={cn("h-full rounded-full transition-all", (client.healthScore || 100) > 70 ? 'bg-green-500' : 'bg-red-500')} style={{ width: `${client.healthScore || 100}%` }} />
                                                            </div>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="px-10 text-right">
                                                        <div className="flex justify-end gap-2">
                                                            <Button onClick={() => handleViewProfile(client.id)} size="icon" variant="ghost" className="h-12 w-12 bg-black/5 rounded-2xl hover:bg-[#e91e63] hover:text-white transition-all shadow-md group-hover:scale-110"><Eye className="w-6 h-6"/></Button>
                                                            <Button size="icon" variant="ghost" className="h-12 w-12 bg-black/5 rounded-2xl hover:bg-blue-600 hover:text-white transition-all shadow-md group-hover:scale-110"><MessageSquare className="w-6 h-6"/></Button>
                                                            <Button size="icon" variant="ghost" className="h-12 w-12 bg-black/5 rounded-2xl hover:bg-black hover:text-white transition-all shadow-md"><MoreVertical className="w-6 h-6"/></Button>
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </ScrollArea>
                            </Card>
                        </TabsContent>

                        <TabsContent value="groups" className="space-y-10 animate-in slide-in-from-right-10 duration-500">
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                                {isGroupsLoading ? (
                                    <div className="col-span-full text-center"><Loader2 className="animate-spin mx-auto w-10 h-10 text-[#e91e63]"/></div>
                                ) : groups?.map(group => (
                                    <Card key={group.id} className="bg-white dark:bg-[#161b22] border-[4px] border-black rounded-[2.5rem] shadow-2xl border-b-[15px] border-black overflow-hidden group hover:border-[#e91e63] transition-all cursor-pointer" onClick={() => handleSelectGroupMembers(group.memberIds)}>
                                        <CardHeader className="bg-black/40 p-8 border-b-2 border-black/5 flex flex-row items-center justify-between">
                                            <div className="flex items-center gap-4">
                                                <div className="p-3 bg-pink-600/10 rounded-2xl"><Layers className="w-6 h-6 text-pink-600" /></div>
                                                <CardTitle className="text-xl font-black italic uppercase text-foreground">{group.name}</CardTitle>
                                            </div>
                                            <Badge className="bg-blue-600 text-white border-none font-black text-[9px] h-6 px-4">{group.memberIds?.length || 0} NODES</Badge>
                                        </CardHeader>
                                        <CardContent className="p-8 space-y-6">
                                            <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest italic">Dynamic Smart Group • Updated {group.updatedAt?.toDate?.().toLocaleDateString()}</p>
                                            <div className="flex justify-between items-center">
                                                <Button size="sm" onClick={(e) => { e.stopPropagation(); setSelectedClients(group.memberIds); setActiveView('campaign'); }} className="bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-[8px] h-10 px-6 rounded-xl border-b-4 border-blue-950 active:border-b-0">
                                                    WHATSAPP OFFERS <ChevronRight className="ml-2 w-3 h-3" />
                                                </Button>
                                                <Button size="icon" variant="ghost" className="text-red-500 hover:bg-red-500/10 h-10 w-10 rounded-xl" onClick={(e) => { e.stopPropagation(); deleteDoc(doc(firestore!, 'users', user!.uid, 'groups', group.id)); toast({title: "Group Purged", variant: "destructive"}); }}><Trash2 className="w-5 h-5"/></Button>
                                            </div>
                                        </CardContent>
                                    </Card>
                                ))}
                                {groups?.length === 0 && (
                                    <div className="col-span-full py-40 text-center opacity-20 grayscale flex flex-col items-center gap-6">
                                        <div className="p-10 border-4 border-dashed border-black rounded-full"><FolderPlus className="w-20 h-20" /></div>
                                        <p className="text-xl font-black uppercase italic tracking-[0.5em]">No Groups Created Yet</p>
                                    </div>
                                )}
                            </div>
                        </TabsContent>
                    </Tabs>

                    <div className="text-center opacity-30 pt-20">
                        <p className="text-[12px] font-black text-gray-500 uppercase tracking-[1em] italic leading-none">SUPREME CRM INFRASTRUCTURE • UNIVERSAL HUB V15.0</p>
                    </div>
                </div>
            </ScrollArea>

            <Dialog open={isGroupDialogOpen} onOpenChange={isGroupDialogOpen}>
                <DialogContent className="bg-white dark:bg-[#161b22] border-[8px] border-black rounded-[3rem] p-10 text-center space-y-10 m-2">
                    <div className="p-6 bg-emerald-600 rounded-[2rem] w-fit mx-auto shadow-2xl"><FolderPlus className="w-12 h-12 text-white" /></div>
                    <div className="space-y-2">
                        <h3 className="text-3xl font-black italic uppercase tracking-tighter">Create Smart Group</h3>
                        <p className="text-gray-500 font-bold uppercase text-[10px] tracking-widest italic">Indexing {selectedClients.length} nodes into a new logical group</p>
                    </div>
                    <div className="space-y-4">
                        <Label className="text-[10px] font-black uppercase text-gray-400 tracking-widest block text-left ml-2">Group Identifier Name*</Label>
                        <Input 
                            placeholder="e.g. VIP TATTOO CLIENTS" 
                            value={groupName}
                            onChange={e => setGroupName(e.target.value)}
                            className="h-16 bg-black/5 dark:bg-black/40 border-none rounded-2xl font-black italic text-xl uppercase px-8 shadow-inner"
                        />
                    </div>
                    <div className="flex gap-4">
                        <DialogClose asChild><Button variant="ghost" className="flex-1 h-16 font-black uppercase text-[10px]">CANCEL</Button></DialogClose>
                        <Button onClick={handleCreateGroup} disabled={!groupName} className="flex-[2] h-16 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase rounded-2xl shadow-xl border-b-8 border-green-950">ESTABLISH GROUP</Button>
                    </div>
                </DialogContent>
            </Dialog>

            <AddClientForm isOpen={isAddFormOpen} onOpenChange={setIsAddFormOpen} onSave={() => {}} />

            <ExportDialog isOpen={isExporting} onOpenChange={setIsExporting} data={filteredClients} />

        </div>
    );
}

function KPICard({ label, value, icon: Icon, color, bg }: any) {
    return (
        <Card className="bg-white dark:bg-[#161b22] border-[4px] border-black rounded-[2.5rem] p-8 shadow-xl border-b-[15px] border-black relative overflow-hidden group hover:scale-[1.03] transition-all cursor-default">
            <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-10 transition-opacity"><Icon className="w-24 h-24 text-black" /></div>
            <div className="space-y-4 relative z-10 text-left">
                <div className={cn("p-4 rounded-2xl w-fit shadow-xl transform group-hover:rotate-12 transition-transform", bg)}>
                    <Icon className={cn("w-8 h-8", color)} />
                </div>
                <div className="space-y-1">
                    <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest leading-none">{label}</p>
                    <h3 className="text-4xl font-black italic tracking-tighter text-foreground leading-none mt-2">{value}</h3>
                </div>
            </div>
        </Card>
    );
}

function AddClientForm({ isOpen, onOpenChange }: any) {
    const { firestore } = useFirebase();
    const { user } = useUser();
    const { toast } = useToast();
    const [isSaving, setIsSaving] = useState(false);
    const [photo, setPhoto] = useState<string | null>(null);

    const [form, setForm] = useState({
        name: '', phone1: '', email: '', dob: '', city: '', address: '', whatsappStatus: 'Opted In', tags: ['New Client']
    });

    const handleSave = () => {
        const trimmedName = form.name.trim();
        const trimmedPhone = form.phone1.trim();

        if (!trimmedName || !trimmedPhone) {
            toast({ variant: 'destructive', title: 'Data Incomplete', description: 'Name and Mobile Line are mandatory.' });
            return;
        }

        setIsSaving(true);
        const contactId = buildClientContactId(trimmedPhone, trimmedName);
        const nowIso = new Date().toISOString();

        // Always sync local cache (supports Guest Mode too)
        upsertLocalContact({
            ...form,
            id: contactId,
            name: trimmedName.toUpperCase(),
            phone1: trimmedPhone,
            photo,
            status: 'Active',
            lifetimeValue: 0,
            healthScore: 100,
            createdAt: nowIso,
            updatedAt: nowIso,
        });

        if (!user || !firestore) {
            toast({ title: 'Identity Indexed ✓', description: `${trimmedName} saved to Client Book.` });
            onOpenChange(false);
            setForm({ name: '', phone1: '', email: '', dob: '', city: '', address: '', whatsappStatus: 'Opted In', tags: ['New Client'] });
            setPhoto(null);
            setIsSaving(false);
            return;
        }

        const contactRef = doc(firestore, 'users', user.uid, 'contacts', contactId);
        
        const payload = {
            ...form,
            id: contactId,
            name: trimmedName.toUpperCase(),
            phone1: trimmedPhone,
            photo,
            status: 'Active',
            lifetimeValue: 0,
            healthScore: 100,
            updatedAt: serverTimestamp(),
            createdAt: serverTimestamp()
        };

        // NO await here. Chain the .catch() block.
        setDoc(contactRef, payload, { merge: true })
            .then(() => {
                toast({ title: 'Identity Indexed ✓', description: `${trimmedName} added to CRM archives.` });
                onOpenChange(false);
                setForm({ name: '', phone1: '', email: '', dob: '', city: '', address: '', whatsappStatus: 'Opted In', tags: ['New Client'] });
                setPhoto(null);
            })
            .catch(async (serverError) => {
                console.error("Save client contact error:", serverError);
                const permissionError = new FirestorePermissionError({
                    path: contactRef.path,
                    operation: 'write',
                    requestResourceData: payload,
                } satisfies SecurityRuleContext);
                errorEmitter.emit('permission-error', permissionError);
            })
            .finally(() => {
                setIsSaving(false);
            });
    };

    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-2xl bg-white dark:bg-[#161b22] border-[8px] border-black rounded-[4rem] p-0 overflow-hidden shadow-2xl m-2">
                <DialogHeader className="p-10 bg-black text-white border-b-[10px] border-[#e91e63] flex flex-row items-center gap-6">
                    <div className="p-4 bg-[#e91e63] rounded-3xl shadow-xl transform -rotate-3"><UserPlus className="w-10 h-10 text-white" /></div>
                    <div className="text-left">
                        <DialogTitle className="text-3xl font-black italic uppercase tracking-tighter">ENROLL CLIENT</DialogTitle>
                        <UIDialogDescription className="text-gray-400 font-bold uppercase tracking-[0.4em] mt-1">Universal Identity Induction</UIDialogDescription>
                    </div>
                </DialogHeader>
                
                <ScrollArea className="max-h-[70vh]">
                    <div className="p-10 space-y-12 text-left">
                        <div className="flex flex-col items-center gap-6 border-b-4 border-dashed border-black/5 pb-10">
                            <div onClick={() => document.getElementById('c-photo')?.click()} className="relative w-32 h-32 rounded-[2.5rem] border-4 border-dashed border-black/20 bg-black/5 flex items-center justify-center cursor-pointer group overflow-hidden">
                                {photo ? <Image src={photo} alt="P" fill className="object-cover" unoptimized /> : <Camera className="w-10 h-10 text-gray-300" />}
                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all"><Upload className="text-white w-6 h-6" /></div>
                            </div>
                            <input id="c-photo" type="file" className="hidden" accept="image/*" onChange={e => {
                                const f = e.target.files?.[0];
                                if (f) {
                                    const r = new FileReader();
                                    r.onload = ev => setPhoto(ev.target?.result as string);
                                    r.readAsDataURL(f);
                                }
                            }} />
                            <Badge className="bg-black/5 text-gray-400 border-none font-black text-[8px] uppercase px-4 h-6">IDENTIFICATION PHOTO SIGNAL</Badge>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                            <div className="space-y-3">
                                <Label className="text-[10px] font-black uppercase text-gray-400 tracking-widest ml-1">Full Legal Name*</Label>
                                <Input value={form.name} onChange={e => setForm({...form, name: e.target.value})} className="h-14 bg-black/5 dark:bg-black/40 border-none rounded-xl font-black italic text-lg uppercase px-6 text-foreground" />
                            </div>
                            <div className="space-y-3">
                                <Label className="text-[10px] font-black uppercase text-gray-400 tracking-widest ml-1">Signal Line (Mobile)*</Label>
                                <Input value={form.phone1} onChange={e => setForm({...form, phone1: e.target.value})} className="h-14 bg-black/5 dark:bg-black/40 border-none rounded-xl font-black text-lg tracking-[0.2em] px-6 text-foreground" placeholder="91XXXXXXXX" />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                            <div className="space-y-3">
                                <Label className="text-[10px] font-black uppercase text-gray-400 tracking-widest ml-1">Email Identity</Label>
                                <Input value={form.email} onChange={e => setForm({...form, email: e.target.value})} className="h-14 bg-black/5 dark:bg-black/40 border-none rounded-xl font-bold text-xs px-6 text-foreground" />
                            </div>
                            <div className="space-y-3">
                                <Label className="text-[10px] font-black uppercase text-gray-400 tracking-widest ml-1">Date of Birth Node</Label>
                                <Input type="date" value={form.dob} onChange={e => setForm({...form, dob: e.target.value})} className="h-14 bg-black/5 dark:bg-black/40 border-none rounded-xl font-black italic text-xs px-6 text-foreground" />
                            </div>
                        </div>

                        <div className="space-y-3">
                            <Label className="text-[10px] font-black uppercase text-gray-400 tracking-widest ml-1">Full Coordinates (Address)</Label>
                            <Textarea value={form.address} onChange={e => setForm({...form, address: e.target.value})} className="min-h-[100px] bg-black/5 dark:bg-black/40 border-none rounded-2xl p-6 font-bold text-xs italic text-foreground" />
                        </div>
                    </div>
                </ScrollArea>

                <DialogFooter className="p-10 bg-black border-t-8 border-[#00c853] flex flex-row items-center justify-between gap-6">
                    <DialogClose asChild><Button variant="ghost" className="flex-1 h-16 font-black uppercase text-[10px] text-gray-500 hover:text-white">ABORT</Button></DialogClose>
                    <Button onClick={handleSave} disabled={isSaving} className="flex-[2] h-16 bg-[#00c853] hover:bg-green-600 text-white font-black uppercase tracking-widest rounded-2xl shadow-xl border-b-8 border-green-950 active:translate-y-1 active:border-b-0 transition-all">
                        {isSaving ? <Loader2 className="animate-spin mr-3" /> : <ShieldCheck className="mr-3 w-6 h-6" />} INDUCT TO CRM
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

function ExportDialog({ isOpen, onOpenChange, data }: any) {
    const handleExport = () => {
        const headers = ["NAME", "MOBILE", "EMAIL", "LIFETIME VALUE", "LAST VISIT"];
        const rows = data.map((c: any) => [c.name, c.phone1, c.email || 'N/A', c.lifetimeValue || 0, c.lastVisit || 'N/A']);
        const csvContent = [headers, ...rows].map(e => e.join(",")).join("\n");
        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `SUPREME_CLIENTS_${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        onOpenChange(false);
    };

    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent className="bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[3rem] p-10 text-center space-y-10 m-2">
                <div className="p-6 bg-blue-600 rounded-[2rem] w-fit mx-auto shadow-2xl"><FileJson className="w-12 h-12 text-white" /></div>
                <div className="space-y-2">
                    <h3 className="text-3xl font-black italic uppercase tracking-tighter">Export Protocol</h3>
                    <p className="text-gray-500 font-bold uppercase text-[10px] tracking-widest italic">Synchronizing filtered data node to CSV/Excel</p>
                </div>
                <div className="p-8 bg-black/5 dark:bg-black/40 rounded-3xl border-2 border-dashed border-black/10 space-y-3">
                    <p className="text-[10px] font-black uppercase italic">Ready to export {data.length} client signatures.</p>
                </div>
                <div className="flex gap-4">
                    <DialogClose asChild><Button variant="ghost" className="flex-1 font-black uppercase text-[10px]">CANCEL</Button></DialogClose>
                    <Button onClick={handleExport} className="flex-[2] h-16 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase rounded-2xl shadow-xl border-b-8 border-blue-900">START EXPORT</Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
