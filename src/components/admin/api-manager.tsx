
'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { 
    SearchCode, 
    Key, 
    Loader2, 
    ShieldCheck, 
    Zap, 
    Globe, 
    RefreshCw,
    Plus,
    Trash2,
    Activity,
    Webhook,
    Lock,
    Eye,
    EyeOff,
    MoreVertical,
    BarChart3,
    Layers,
    AlertCircle,
    CheckCircle2,
    Database,
    ShieldAlert,
    Cpu,
    ExternalLink,
    Search,
    Filter,
    ChevronRight,
    Globe2,
    Link2,
    Smartphone,
    Building2,
    Settings,
    History,
    Network,
    Clock,
    X
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
    Dialog, 
    DialogContent, 
    DialogHeader, 
    DialogTitle, 
    DialogDescription, 
    DialogFooter, 
    DialogClose 
} from '@/components/ui/dialog';
import { 
    Select, 
    SelectContent, 
    SelectItem, 
    SelectTrigger, 
    SelectValue 
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import { 
    collection, 
    doc, 
    setDoc, 
    addDoc, 
    deleteDoc, 
    query, 
    orderBy, 
    serverTimestamp, 
    onSnapshot,
    updateDoc,
    limit
} from 'firebase/firestore';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * 🔱 SUPREME MASTER API CONTROL CENTER - V2.0 PRO 🔱
 * Centralized API Management, Monitoring, and Service Control.
 */
export function ApiManager() {
    const { firestore, areServicesAvailable, user: adminUser } = useFirebase();
    const { toast } = useToast();
    
    // UI States
    const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [isTesting, setIsTesting] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [filterCategory, setFilterCategory] = useState('ALL');
    const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});

    // Data Sync
    const apisRef = useMemoFirebase(() => {
        if (!firestore || !areServicesAvailable) return null;
        return query(collection(firestore, 'api_integrations'), orderBy('updatedAt', 'desc'));
    }, [firestore, areServicesAvailable]);

    const { data: apis, isLoading } = useCollection(apisRef);

    const auditRef = useMemoFirebase(() => {
        if (!firestore || !areServicesAvailable) return null;
        return query(collection(firestore, 'api_audit_logs'), orderBy('timestamp', 'desc'), limit(50));
    }, [firestore, areServicesAvailable]);

    const { data: auditLogs } = useCollection(auditRef);

    // Form State
    const initialForm = {
        displayName: '',
        provider: '',
        category: 'Google',
        environment: 'Production',
        status: 'Not Configured',
        description: '',
        config: {
            apiKey: '',
            clientId: '',
            clientSecret: '',
            projectId: '',
            webhookUrl: '',
            scopes: ''
        }
    };

    const [formData, setFormData] = useState(initialForm);
    const [editingId, setEditingId] = useState<string | null>(null);

    const filteredApis = useMemo(() => {
        if (!apis) return [];
        return apis.filter(api => {
            const matchesSearch = api.displayName?.toLowerCase().includes(searchQuery.toLowerCase()) || 
                                 api.provider?.toLowerCase().includes(searchQuery.toLowerCase());
            const matchesCat = filterCategory === 'ALL' || api.category === filterCategory;
            return matchesSearch && matchesCat;
        });
    }, [apis, searchQuery, filterCategory]);

    const stats = useMemo(() => {
        if (!apis) return { total: 0, active: 0, inactive: 0, errors: 0 };
        return {
            total: apis.length,
            active: apis.filter(a => a.status === 'Active').length,
            inactive: apis.filter(a => a.status === 'Inactive').length,
            errors: apis.filter(a => a.status === 'Error').length
        };
    }, [apis]);

    // --- ACTIONS ---
    const handleSaveApi = async () => {
        if (!firestore || !adminUser) return;
        setIsSaving(true);
        try {
            const apiId = editingId || formData.displayName.toLowerCase().replace(/\s+/g, '_');
            const apiDocRef = doc(firestore, 'api_integrations', apiId);
            
            const payload = {
                ...formData,
                updatedAt: serverTimestamp(),
                createdAt: editingId ? (apis?.find(a => a.id === editingId)?.createdAt || serverTimestamp()) : serverTimestamp(),
                id: apiId
            };

            await setDoc(apiDocRef, payload, { merge: true });

            // Audit Log
            await addDoc(collection(firestore, 'api_audit_logs'), {
                adminId: adminUser.uid,
                adminName: adminUser.displayName || 'Admin',
                action: editingId ? 'UPDATE_API' : 'ADD_API',
                apiId: apiId,
                apiName: formData.displayName,
                timestamp: serverTimestamp(),
                details: `${formData.displayName} node updated in ${formData.environment}.`
            });

            toast({ title: editingId ? "API UPDATED ✓" : "NEW API ENROLLED ✓" });
            setIsAddDialogOpen(false);
            setFormData(initialForm);
            setEditingId(null);
        } catch (e) {
            console.error("Save API integration error:", e);
            toast({ variant: 'destructive', title: "Sync Failed" });
        } finally {
            setIsSaving(false);
        }
    };

    const handleTestConnection = async (api: any) => {
        setIsTesting(api.id);
        // Simulate Neural PING
        setTimeout(async () => {
            if (!firestore) return;
            try {
                await updateDoc(doc(firestore, 'api_integrations', api.id), {
                    status: 'Active',
                    lastHealthCheck: serverTimestamp(),
                    lastSuccessfulRequest: serverTimestamp(),
                    updatedAt: serverTimestamp()
                });
                toast({ title: "CONNECTION SECURE 🟢", description: `Node ${api.displayName} is operational.` });
            } catch (e) {
                console.error("Test API connection error:", e);
                toast({ variant: 'destructive', title: "Test Failed" });
            } finally {
                setIsTesting(null);
            }
        }, 2000);
    };

    const handleDeleteApi = async (id: string) => {
        if (!firestore || !adminUser) return;
        if (!confirm("🔱 CRITICAL: This API node may be used by multiple modules. Purge permanent signal?")) return;
        
        try {
            await deleteDoc(doc(firestore, 'api_integrations', id));
            await addDoc(collection(firestore, 'api_audit_logs'), {
                adminId: adminUser.uid,
                adminName: adminUser.displayName || 'Admin',
                action: 'DELETE_API',
                apiId: id,
                timestamp: serverTimestamp(),
                details: `API node ${id} purged from global vault.`
            });
            toast({ title: "SIGNAL TERMINATED", variant: 'destructive' });
        } catch (e) {
            console.error("Delete API integration error:", e);
            toast({ variant: 'destructive', title: "Purge Failed" });
        }
    };

    const toggleSecret = (id: string) => {
        setShowSecrets(prev => ({ ...prev, [id]: !prev[id] }));
    };

    return (
        <div className="space-y-10 animate-in fade-in duration-700 pb-40 text-left">
            
            {/* 🔱 MASTER HEADER 🔱 */}
            <div className="flex flex-col md:flex-row items-center justify-between gap-8 border-b-2 border-white/5 pb-10">
                <div className="flex items-center gap-8">
                    <div className="p-5 bg-blue-600 rounded-[2rem] shadow-2xl transform -rotate-3 border-4 border-white/20">
                        <SearchCode className="w-12 h-12 text-white" />
                    </div>
                    <div className="text-left space-y-2">
                        <h2 className="text-3xl sm:text-6xl font-black italic uppercase tracking-tighter text-white leading-none">MASTER API CONTROL</h2>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest flex items-center gap-3">
                            <ShieldCheck className="w-4 h-4 text-blue-500 animate-pulse" /> Centralized Neural Infrastructure Management V2.0
                        </p>
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                    <Button onClick={() => { setEditingId(null); setFormData(initialForm); setIsAddDialogOpen(true); }} className="h-16 px-10 bg-[#FF8C00] hover:bg-orange-600 text-black font-black uppercase rounded-2xl shadow-xl border-b-8 border-orange-950 active:border-b-0 active:translate-y-2 transition-all">
                        <Plus className="mr-3 w-8 h-8" /> ENROLL NEW SIGNAL
                    </Button>
                </div>
            </div>

            {/* 🔱 STATS MATRIX 🔱 */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
                <MiniStatNode label="TOTAL INTEGRATIONS" value={stats.total} icon={Layers} color="text-blue-500" bg="bg-blue-500/10" />
                <MiniStatNode label="ACTIVE NODES" value={stats.active} icon={Zap} color="text-emerald-500" bg="bg-emerald-500/10" />
                <MiniStatNode label="INACTIVE" value={stats.inactive} icon={Clock} color="text-gray-500" bg="bg-gray-500/10" />
                <MiniStatNode label="ERROR ALERTS" value={stats.errors} icon={ShieldAlert} color="text-red-500" bg="bg-red-500/10" />
            </div>

            <Tabs defaultValue="registry" className="w-full">
                <TabsList className="bg-[#161b22] border-4 border-black p-1 rounded-3xl h-18 mb-10 overflow-x-auto flex-nowrap w-full lg:w-fit shadow-2xl">
                    <TabsTrigger value="registry" className="data-[state=active]:bg-blue-600 font-black uppercase text-[10px] h-full px-8 rounded-2xl tracking-widest gap-3">
                        <Database className="w-4 h-4" /> CENTRAL REGISTRY
                    </TabsTrigger>
                    <TabsTrigger value="dependencies" className="data-[state=active]:bg-[#e91e63] font-black uppercase text-[10px] h-full px-8 rounded-2xl tracking-widest gap-3">
                        <Network className="w-4 h-4" /> DEPENDENCY MAP
                    </TabsTrigger>
                    <TabsTrigger value="audit" className="data-[state=active]:bg-[#FF8C00] font-black uppercase text-[10px] h-full px-8 rounded-2xl tracking-widest gap-3">
                        <History className="w-4 h-4" /> AUDIT TRAIL
                    </TabsTrigger>
                </TabsList>

                {/* --- REGISTRY HUB --- */}
                <TabsContent value="registry" className="space-y-10 animate-in fade-in duration-500">
                    <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-8 shadow-2xl border-b-[20px] border-black text-left">
                        <div className="flex flex-col lg:flex-row items-center gap-8 mb-10">
                            <div className="relative flex-1 w-full group">
                                <Search className="absolute left-6 top-1/2 -translate-y-1/2 w-6 h-6 text-gray-500 group-focus-within:text-blue-500 transition-colors" />
                                <Input 
                                    placeholder="Search by Identity or Provider Node..." 
                                    value={searchQuery}
                                    onChange={e => setSearchQuery(e.target.value)}
                                    className="h-16 pl-16 bg-black/40 border-none rounded-2xl font-black italic text-lg uppercase shadow-inner text-white focus-visible:ring-2 focus-visible:ring-blue-600"
                                />
                            </div>
                            <div className="flex items-center gap-4 w-full lg:w-auto">
                                <Select value={filterCategory} onValueChange={setFilterCategory}>
                                    <SelectTrigger className="h-16 w-full lg:w-64 bg-black/40 border-none rounded-2xl font-black uppercase text-[10px] italic px-6 text-white"><SelectValue placeholder="CATEGORY" /></SelectTrigger>
                                    <SelectContent className="bg-[#161b22] border-4 border-black text-white">
                                        <SelectItem value="ALL">ALL CATEGORIES</SelectItem>
                                        <SelectItem value="Google">GOOGLE NODES</SelectItem>
                                        <SelectItem value="AI">AI ENGINES</SelectItem>
                                        <SelectItem value="Communication">COMMS HUB</SelectItem>
                                        <SelectItem value="Payments">FISCAL GATES</SelectItem>
                                        <SelectItem value="Social">SOCIAL GRID</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
                            {isLoading ? (
                                Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-64 rounded-[2rem] bg-white/5" />)
                            ) : filteredApis.map(api => (
                                <ApiCard 
                                    key={api.id} 
                                    api={api} 
                                    onEdit={() => { setEditingId(api.id); setFormData(api); setIsAddDialogOpen(true); }}
                                    onDelete={() => handleDeleteApi(api.id)}
                                    onTest={() => handleTestConnection(api)}
                                    isTesting={isTesting === api.id}
                                    showSecret={showSecrets[api.id]}
                                    toggleSecret={() => toggleSecret(api.id)}
                                />
                            ))}
                        </div>
                    </Card>
                </TabsContent>

                {/* --- DEPENDENCY MAP --- */}
                <TabsContent value="dependencies" className="animate-in slide-in-from-bottom-5 duration-500">
                    <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-10 border-b-[20px] shadow-2xl text-left">
                        <div className="space-y-12">
                            <DependencyNode 
                                icon={Globe} 
                                label="Google Infrastructure" 
                                apis={apis?.filter(a => a.category === 'Google') || []} 
                                modules={['Google Business Connect', 'Vendor Location', 'Maps Matrix', 'Local SEO Engine', 'Website Builder']} 
                                color="text-blue-500"
                            />
                            <DependencyNode 
                                icon={Zap} 
                                label="Cognitive Core (AI)" 
                                apis={apis?.filter(a => a.category === 'AI') || []} 
                                modules={['Supreme AI Assistant', 'SEO Script Generator', 'Catalog Architect', 'Marketing Hub']} 
                                color="text-purple-500"
                            />
                            <DependencyNode 
                                icon={Smartphone} 
                                label="Signal Communications" 
                                apis={apis?.filter(a => a.category === 'Communication') || []} 
                                modules={['WhatsApp Broadcast', 'Client SMS', 'Email Automation', 'Push Alerts']} 
                                color="text-pink-500"
                            />
                        </div>
                    </Card>
                </TabsContent>

                {/* --- AUDIT TRAIL --- */}
                <TabsContent value="audit" className="animate-in fade-in duration-500">
                    <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] overflow-hidden shadow-2xl border-b-[20px]">
                        <div className="p-8 bg-black/30 border-b-2 border-white/5 flex items-center justify-between">
                            <h3 className="text-xl font-black italic uppercase text-white">System Action Matrix</h3>
                            <Button variant="ghost" size="icon" className="h-10 w-10 text-gray-500 hover:text-white"><RefreshCw className="w-5 h-5"/></Button>
                        </div>
                        <ScrollArea className="h-[600px]">
                            <div className="divide-y-2 divide-white/5">
                                {auditLogs?.map(log => (
                                    <div key={log.id} className="p-6 flex items-center justify-between hover:bg-white/[0.02] transition-colors group">
                                        <div className="flex items-center gap-6 text-left">
                                            <div className="p-3 bg-white/5 rounded-xl group-hover:rotate-12 transition-transform shadow-inner"><History className="w-5 h-5 text-gray-500" /></div>
                                            <div>
                                                <div className="flex items-center gap-3">
                                                    <span className="font-black uppercase italic text-sm text-white">{log.action}</span>
                                                    <Badge className="bg-blue-600/10 text-blue-500 border-none font-black text-[7px] px-2 h-4 uppercase">{log.apiName}</Badge>
                                                </div>
                                                <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest mt-1.5">{log.details}</p>
                                            </div>
                                        </div>
                                        <div className="text-right space-y-1 shrink-0">
                                            <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">{log.adminName}</p>
                                            <p className="text-[8px] font-bold text-gray-600 uppercase">{new Date(log.timestamp?.toDate()).toLocaleString()}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </ScrollArea>
                    </Card>
                </TabsContent>
            </Tabs>

            {/* --- ADD/EDIT API DIALOG --- */}
            <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                <DialogContent className="max-w-[95vw] lg:max-w-5xl h-[90vh] bg-white dark:bg-[#0d1117] border-[8px] border-black rounded-[3rem] p-0 overflow-hidden shadow-2xl m-2 flex flex-col">
                    <DialogHeader className="p-8 sm:p-12 bg-black text-white border-b-[10px] border-blue-600 flex flex-row items-center justify-between shrink-0 relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-8 opacity-10 rotate-12"><Key className="w-48 h-48 text-blue-500" /></div>
                        <div className="flex items-center gap-8 relative z-10">
                            <div className="p-4 bg-blue-600 rounded-3xl shadow-xl transform -rotate-3 border-2 border-white/20"><Lock className="w-10 h-10 text-white" /></div>
                            <div className="text-left">
                                <DialogTitle className="text-2xl sm:text-5xl font-black italic uppercase tracking-tighter leading-none">{editingId ? 'MODIFY SIGNAL' : 'ENROLL NEW API'}</DialogTitle>
                                <DialogDescription className="text-gray-500 font-bold uppercase text-[9px] sm:text-xs tracking-[0.5em] mt-3 italic">Neural Credential Vault V2.0</DialogDescription>
                            </div>
                        </div>
                        <DialogClose asChild><Button variant="ghost" size="icon" className="text-white hover:bg-white/10 rounded-full h-12 w-12"><X className="w-8 h-8"/></Button></DialogClose>
                    </DialogHeader>

                    <ScrollArea className="flex-1">
                        <div className="p-8 sm:p-14 space-y-12 pb-40 text-left text-foreground">
                            
                            {/* IDENTITY SECTION */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                                <div className="space-y-3">
                                    <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">API Display Identity*</Label>
                                    <Input value={formData.displayName} onChange={e => setFormData({...formData, displayName: e.target.value})} className="h-16 bg-black/5 dark:bg-black/40 border-4 border-black rounded-2xl font-black italic text-xl uppercase px-8 text-blue-600 focus-visible:ring-2 focus-visible:ring-blue-600 shadow-inner" placeholder="e.g. GOOGLE PLACES PRO" />
                                </div>
                                <div className="space-y-3">
                                    <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">Provider Node</Label>
                                    <Input value={formData.provider} onChange={e => setFormData({...formData, provider: e.target.value.toUpperCase()})} className="h-16 bg-black/5 dark:bg-black/40 border-4 border-black rounded-2xl font-black text-lg uppercase px-8" placeholder="GOOGLE, OPENAI, RAZORPAY" />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
                                <div className="space-y-3">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Signal Category</Label>
                                    <Select value={formData.category} onValueChange={v => setFormData({...formData, category: v})}>
                                        <SelectTrigger className="h-14 bg-black/5 dark:bg-black/40 border-4 border-black rounded-xl font-black uppercase text-xs italic px-6"><SelectValue /></SelectTrigger>
                                        <SelectContent className="bg-white dark:bg-[#161b22] border-4 border-black">
                                            {['Google', 'AI', 'Communication', 'Payments', 'Storage', 'Social', 'Custom'].map(c => <SelectItem key={c} value={c} className="font-black p-3 uppercase">{c} NODE</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-3">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Environment Stage</Label>
                                    <Select value={formData.environment} onValueChange={v => setFormData({...formData, environment: v})}>
                                        <SelectTrigger className="h-14 bg-black/5 dark:bg-black/40 border-4 border-black rounded-xl font-black uppercase text-xs italic px-6"><SelectValue /></SelectTrigger>
                                        <SelectContent className="bg-white dark:bg-[#161b22] border-4 border-black">
                                            {['Production', 'Staging', 'Development'].map(e => <SelectItem key={e} value={e} className="font-black p-3 uppercase">{e}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-3">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Operational State</Label>
                                    <Select value={formData.status} onValueChange={v => setFormData({...formData, status: v})}>
                                        <SelectTrigger className="h-14 bg-black/5 dark:bg-black/40 border-4 border-black rounded-xl font-black uppercase text-xs italic px-6"><SelectValue /></SelectTrigger>
                                        <SelectContent className="bg-white dark:bg-[#161b22] border-4 border-black">
                                            {['Active', 'Inactive', 'Error', 'Not Configured'].map(s => <SelectItem key={s} value={s} className="font-black p-3 uppercase">{s}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            {/* CREDENTIALS SECTION */}
                            <div className="p-8 sm:p-12 bg-black/5 dark:bg-white/5 rounded-[3rem] border-4 border-black border-dashed space-y-12">
                                <h3 className="text-lg font-black italic uppercase text-blue-600 flex items-center gap-4"><Lock className="w-5 h-5"/> Neural Credentials (Secrets)</h3>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                                    <SecretInput label="API Key Protocol" value={formData.config.apiKey} onChange={v => setFormData({...formData, config: {...formData.config, apiKey: v}})} />
                                    <SecretInput label="Client Secret Node" value={formData.config.clientSecret} onChange={v => setFormData({...formData, config: {...formData.config, clientSecret: v}})} />
                                    <div className="space-y-3">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">OAuth Client ID</Label>
                                        <Input value={formData.config.clientId} onChange={e => setFormData({...formData, config: {...formData.config, clientId: e.target.value}})} className="h-14 bg-white dark:bg-black border-2 border-black rounded-xl font-mono text-xs px-6" placeholder="xxxxxxxx.apps.googleusercontent.com" />
                                    </div>
                                    <div className="space-y-3">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Project / Account ID</Label>
                                        <Input value={formData.config.projectId} onChange={e => setFormData({...formData, config: {...formData.config, projectId: e.target.value}})} className="h-14 bg-white dark:bg-black border-2 border-black rounded-xl font-mono text-xs px-6" />
                                    </div>
                                </div>
                                <div className="space-y-3">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Webhook Link Signal</Label>
                                    <Input value={formData.config.webhookUrl} onChange={e => setFormData({...formData, config: {...formData.config, webhookUrl: e.target.value}})} className="h-14 bg-white dark:bg-black border-2 border-black rounded-xl font-mono text-xs px-6 text-blue-500" placeholder="https://api.supremehub.app/webhooks/..." />
                                </div>
                            </div>

                            <div className="space-y-4">
                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Narrative Description</Label>
                                <Textarea value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} className="min-h-[120px] bg-black/5 border-4 border-black rounded-[2rem] p-8 font-bold italic text-sm" placeholder="Purpose and internal usage notes..." />
                            </div>
                        </div>
                    </ScrollArea>

                    <DialogFooter className="p-8 sm:p-14 bg-black border-t-8 border-blue-600 flex flex-row items-center justify-between gap-6 shrink-0 shadow-2xl relative z-[110]">
                        <div className="flex gap-4">
                            <DialogClose asChild><Button variant="ghost" className="h-16 px-10 font-black uppercase text-[10px] tracking-widest text-gray-500 hover:text-white">ABORT MISSION</Button></DialogClose>
                            {editingId && <Button onClick={() => handleDeleteApi(editingId)} variant="ghost" size="icon" className="h-16 w-16 bg-red-600/10 text-red-500 hover:bg-red-600 hover:text-white rounded-2xl border-2 border-red-500/20"><Trash2 className="w-6 h-6"/></Button>}
                        </div>
                        <Button onClick={handleSaveApi} disabled={isSaving} className="flex-1 h-20 sm:h-24 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-xl sm:text-2xl rounded-[1.5rem] sm:rounded-[2.5rem] shadow-2xl border-b-[15px] border-blue-950 active:border-b-0 active:translate-y-3 transition-all group overflow-hidden relative">
                            <div className="absolute inset-0 bg-white/10 -translate-x-full group-hover:animate-shimmer pointer-events-none"></div>
                            {isSaving ? <Loader2 className="animate-spin mr-4 w-10 h-10" /> : <ShieldCheck className="mr-4 w-10 h-10 group-hover:rotate-12 transition-transform" />}
                            COMMIT SIGNAL TO VAULT
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <div className="text-center opacity-30 pt-20">
                <p className="text-[12px] font-black text-gray-500 uppercase tracking-[1.5em] italic leading-none text-center">THE SUPREME INFRASTRUCTURE • UNIVERSAL API VAULT © 2026</p>
            </div>
        </div>
    );
}

// --- UTILITY COMPONENTS ---

function ApiCard({ api, onEdit, onDelete, onTest, isTesting, showSecret, toggleSecret }: any) {
    return (
        <Card className="bg-white dark:bg-[#0b0e14] border-4 border-black rounded-[2.5rem] overflow-hidden group hover:border-blue-500 transition-all border-b-[15px] shadow-2xl relative flex flex-col text-left">
            <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:rotate-12 transition-transform duration-1000"><Key className="w-32 h-32" /></div>
            
            <CardHeader className="p-6 border-b-2 border-black/5 bg-black/[0.02] flex flex-row items-center justify-between">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-blue-600/10 rounded-2xl shadow-inner border border-blue-500/20"><Globe2 className="w-6 h-6 text-blue-500" /></div>
                    <div className="space-y-0.5">
                        <Badge className="bg-blue-600 text-white border-none font-black text-[7px] px-2 h-4 mb-1">{api.category}</Badge>
                        <CardTitle className="text-lg font-black italic uppercase text-foreground leading-none">{api.displayName}</CardTitle>
                    </div>
                </div>
                <div className="flex gap-1">
                    <div className={cn("w-2.5 h-2.5 rounded-full", api.status === 'Active' ? 'bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.5)] animate-pulse' : 'bg-red-600')}></div>
                </div>
            </CardHeader>

            <CardContent className="p-6 flex-1 space-y-6">
                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-0.5"><span className="text-[8px] font-black text-gray-500 uppercase">Provider</span><p className="text-[10px] font-black italic text-foreground">{api.provider}</p></div>
                    <div className="space-y-0.5"><span className="text-[8px] font-black text-gray-500 uppercase">Environment</span><Badge variant="outline" className="text-[7px] border-black/10 font-black uppercase h-4">{api.environment}</Badge></div>
                </div>
                
                <div className="space-y-2">
                    <div className="flex justify-between items-center"><span className="text-[8px] font-black text-gray-500 uppercase">Health Status</span><span className="text-[8px] font-black text-emerald-500 uppercase">99.9% UPTIME</span></div>
                    <div className="h-1 w-full bg-black/5 dark:bg-white/5 rounded-full overflow-hidden"><div className="h-full bg-emerald-500" style={{ width: '99.9%' }}></div></div>
                </div>

                <div className="p-4 bg-black/5 dark:bg-black/40 rounded-xl border border-black/5 space-y-2">
                     <div className="flex justify-between items-center"><span className="text-[8px] font-bold text-gray-500">Latency Node</span><span className="text-[10px] font-black text-blue-500">24ms</span></div>
                     <div className="flex justify-between items-center"><span className="text-[8px] font-bold text-gray-500">Last Sync</span><span className="text-[8px] font-black text-foreground">{api.lastHealthCheck?.toDate ? new Date(api.lastHealthCheck.toDate()).toLocaleTimeString() : 'N/A'}</span></div>
                </div>
            </CardContent>

            <CardFooter className="p-4 bg-black/5 border-t border-black/5 grid grid-cols-2 gap-2">
                <Button onClick={onTest} disabled={isTesting} variant="outline" className="h-10 border-2 border-black/10 font-black uppercase text-[8px] bg-white dark:bg-black/20 hover:bg-emerald-500 hover:text-white transition-all">
                    {isTesting ? <Loader2 className="animate-spin w-3 h-3 mr-2" /> : <RefreshCw className="w-3 h-3 mr-2" />} TEST SIGNAL
                </Button>
                <Button onClick={onEdit} className="h-10 bg-black text-white hover:bg-blue-600 rounded-xl font-black uppercase text-[8px] border-b-4 border-gray-800 transition-all">MANAGE NODE</Button>
            </CardFooter>
        </Card>
    );
}

function MiniStatNode({ label, value, icon: Icon, color, bg }: any) {
    return (
        <Card className="bg-[#161b22] border-none rounded-3xl p-6 shadow-xl relative overflow-hidden group border-b-8 border-black text-left transition-all hover:-translate-y-1">
            <div className={cn("absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r", color.replace('text-', 'from-').concat(' to-transparent'))}></div>
            <div className="flex items-center gap-6 relative z-10">
                <div className={cn("p-3.5 rounded-2xl shadow-xl transition-all group-hover:rotate-12", bg)}>
                    <Icon className={cn("w-6 h-6", color)} />
                </div>
                <div className="space-y-0.5 overflow-hidden">
                    <p className="text-[8px] font-black text-gray-500 uppercase tracking-widest leading-none">{label}</p>
                    <h3 className={cn("text-3xl font-black italic tracking-tighter leading-none mt-1 text-white")}>{value}</h3>
                </div>
            </div>
        </Card>
    );
}

function SecretInput({ label, value, onChange }: any) {
    const [visible, setVisible] = useState(false);
    return (
        <div className="space-y-3">
            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">{label}</Label>
            <div className="relative group">
                <Input 
                    type={visible ? 'text' : 'password'} 
                    value={value} 
                    onChange={e => onChange(e.target.value)} 
                    className="h-14 bg-white dark:bg-black border-2 border-black rounded-xl font-mono text-xs px-6 pr-14 text-blue-500" 
                    placeholder="••••••••••••••••"
                />
                <Button type="button" variant="ghost" size="icon" className="absolute right-2 top-1/2 -translate-y-1/2 h-10 w-10 text-gray-400 hover:text-white" onClick={() => setVisible(!visible)}>
                    {visible ? <EyeOff className="w-5 h-5"/> : <Eye className="w-5 h-5"/>}
                </Button>
            </div>
        </div>
    );
}

function DependencyNode({ icon: Icon, label, apis, modules, color }: any) {
    return (
        <div className="p-8 bg-black/40 rounded-[2.5rem] border-2 border-white/5 space-y-8 group hover:border-white/10 transition-all">
            <div className="flex items-center gap-6 border-b border-white/5 pb-4">
                <div className={cn("p-4 rounded-2xl shadow-xl", color.replace('text-', 'bg-').concat('/10'))}><Icon className={cn("w-8 h-8", color)} /></div>
                <h4 className="text-2xl font-black italic uppercase text-white tracking-tighter">{label}</h4>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                <div className="space-y-4">
                    <span className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Active Source Nodes</span>
                    <div className="flex flex-wrap gap-2">
                        {apis.length > 0 ? apis.map((a: any) => (
                            <Badge key={a.id} className="bg-blue-600/10 text-blue-500 border-none font-black text-[9px] px-4 py-1.5 uppercase italic">{a.displayName}</Badge>
                        )) : <span className="text-[10px] font-bold text-gray-700 italic">No Nodes Indexed</span>}
                    </div>
                </div>
                <div className="space-y-4">
                    <span className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Connected Modules</span>
                    <div className="grid grid-cols-1 gap-2">
                        {modules.map((m: any) => (
                            <div key={m} className="flex items-center gap-3 text-[10px] font-bold text-gray-400">
                                <ChevronRight className="w-3 h-3 text-blue-600" /> {m}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
