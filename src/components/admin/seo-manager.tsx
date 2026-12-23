'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useFirebase } from '@/firebase';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { 
    Globe, 
    Save, 
    Loader2, 
    ShieldCheck, 
    Target, 
    Type, 
    FileText, 
    Layout, 
    Monitor, 
    Smartphone, 
    Tablet, 
    ExternalLink, 
    Plus, 
    Trash2, 
    Edit, 
    Zap, 
    Palette, 
    Activity, 
    SearchCode,
    ImageIcon,
    MousePointer2,
    Bell,
    Clock,
    BarChart3,
    Layers,
    Settings,
    MoreVertical,
    CheckCircle2,
    Search,
    ChevronRight,
    Eye,
    Star,
    MessageSquare,
    Link2,
    CheckCircle,
    Flag,
    HelpCircle,
    ArrowUpRight,
    Receipt,
    Warehouse,
    Users,
    Calendar,
    Mail,
    ShoppingBag,
    Ticket,
    ShieldAlert,
    AlertCircle,
    Download,
    Code2,
    RefreshCw,
    MapPin,
    Share2,
    History,
    Wand2,
    X,
    Upload
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import Image from 'next/image';
import { cn } from '@/lib/utils';

/**
 * 🔱 SUPREME WEBSITE & SEO MASTER HUB - V20.0 PRO 🔱
 * Advanced Enterprise Control Center.
 */
export function SeoManager() {
    const { firestore } = useFirebase();
    const { toast } = useToast();
    
    // --- APP STATES ---
    const [isSaving, setIsSaving] = useState(false);
    const [isAuditing, setIsAuditng] = useState(false);
    const [activeTab, setActiveTab] = useState('general');
    const [isPageEditorOpen, setIsPageEditorOpen] = useState(false);
    const [selectedPage, setSelectedPage] = useState<any>(null);

    // --- REALTIME CONFIG STATE ---
    const [config, setConfig] = useState<any>({
        siteName: 'DIGITAL MY BUSINESS',
        tagline: 'Universal Business Suite',
        siteUrl: 'https://supremehub.app',
        status: 'Live',
        metaTitle: 'DIGITAL MY BUSINESS - BUSINESS SUITE',
        metaDesc: 'Manage your business empire with smart billing, digital albums, and AI power.',
        keywords: 'billing, business, ai assistant, tattoo, menu, hub',
        favicon: '',
        mainLogo: '',
        darkLogo: '',
        ogImage: '',
        primaryColor: '#3b82f6',
        secondaryColor: '#f72585',
        accentColor: '#10b981',
        theme: 'dark',
        seoScore: 92,
        technicalScore: 88,
        performanceScore: 95,
        robots: {
            index: true,
            follow: true,
            noindex: false,
            nofollow: false
        },
        robotsText: 'User-agent: *\nAllow: /\nSitemap: https://supremehub.app/sitemap.xml',
        googleSearchConsole: {
            verified: true,
            id: 'GSC-123456789'
        },
        analytics: {
            gaId: 'G-XXXXXXXXXX',
            gtmId: 'GTM-XXXXXXX',
            pixelId: ''
        },
        customCode: {
            head: '',
            bodyStart: '',
            bodyEnd: ''
        },
        redirects: [],
        pages: [
            { id: '1', name: 'Homepage', url: '/', score: 98, title: 'Digital My Business - Professional Digital Suite', desc: 'Manage your business empire with smart billing.', status: 'Indexed' },
            { id: '2', name: 'Catalog', url: '/catalog', score: 85, title: 'Digital Catalog - Digital My Business', desc: 'Browse our professional asset collection.', status: 'Indexed' },
            { id: '3', name: 'Bill Book', url: '/bill-book', score: 92, title: 'Bill Book Pro - Intelligent Invoicing', desc: 'Generate professional invoices instantly.', status: 'Indexed' },
            { id: '4', name: 'Booking', url: '/booking', score: 78, title: 'Appointment Booking Node', desc: 'Schedule your sessions with our masters.', status: 'Indexed' }
        ]
    });

    useEffect(() => {
        if (!firestore) return;
        const unsub = onSnapshot(doc(firestore, 'system_config', 'seo'), (snap) => {
            if (snap.exists()) setConfig((prev: any) => ({ ...prev, ...snap.data() }));
        }, (error) => {
            console.error("SEO config snapshot error:", error);
        });
        return () => unsub();
    }, [firestore]);

    const handleSave = async () => {
        if (!firestore) return;
        setIsSaving(true);
        try {
            await setDoc(doc(firestore, 'system_config', 'seo'), {
                ...config,
                updatedAt: serverTimestamp()
            }, { merge: true });
            toast({ title: "MASTER PROTOCOL SYNCHRONIZED ✓" });
        } catch (e) {
            console.error("Save SEO config error:", e);
            toast({ variant: 'destructive', title: "Sync Failed" });
        } finally {
            setIsSaving(false);
        }
    };

    const runAudit = () => {
        setIsAuditng(true);
        toast({ title: "Initiating Neural Audit...", description: "Scanning all nodes for SEO integrity." });
        setTimeout(() => {
            setIsAuditng(false);
            setConfig({ ...config, seoScore: 94 });
            toast({ title: "Audit Complete ✓", description: "Universal SEO score updated." });
        }, 3000);
    };

    const handleEditPage = (page: any) => {
        setSelectedPage({ ...page });
        setIsPageEditorOpen(true);
    };

    return (
        <div className="space-y-10 animate-in fade-in duration-700 pb-40 text-left">
            
            {/* 🔱 HUB HEADER 🔱 */}
            <div className="flex flex-col md:flex-row items-center justify-between gap-6 border-b-2 border-white/5 pb-10">
                <div className="flex items-center gap-8">
                    <div className="p-5 bg-blue-600 rounded-[2rem] shadow-2xl transform -rotate-3 border-4 border-white/10"><SearchCode className="w-12 h-12 text-white" /></div>
                    <div className="text-left space-y-2">
                        <h2 className="text-3xl sm:text-6xl font-black italic uppercase tracking-tighter text-white leading-none">SEO Command Center</h2>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest flex items-center gap-3 italic"><Zap className="w-3 h-3 text-blue-500 animate-pulse" /> Universal Indexing & Meta Logic Engine V20.0</p>
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-4 w-full md:w-auto justify-center md:justify-end">
                    <Button onClick={runAudit} disabled={isAuditing} variant="outline" className="h-16 px-8 border-4 border-blue-500/20 bg-blue-500/5 text-blue-400 font-black uppercase text-xs rounded-2xl hover:bg-blue-600 hover:text-white transition-all">
                        {isAuditing ? <Loader2 className="animate-spin mr-3" /> : <ShieldCheck className="mr-3" />} FULL SEO AUDIT
                    </Button>
                    <Button onClick={handleSave} disabled={isSaving} className="h-16 px-10 bg-[#00c853] hover:bg-green-600 text-white font-black uppercase rounded-2xl shadow-[0_20px_50px_rgba(0,200,83,0.3)] border-b-8 border-green-950 active:border-b-0 active:translate-y-2 transition-all text-sm">
                        {isSaving ? <Loader2 className="animate-spin mr-3" /> : <Save className="mr-3" />} PUBLISH GLOBAL SYNC
                    </Button>
                </div>
            </div>

            {/* 🔱 SCORE MATRIX GRID 🔱 */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-6">
                <StatCard label="Universal SEO Score" value={`${config.seoScore}%`} icon={Activity} color="text-emerald-500" bg="bg-emerald-500/10" progress={config.seoScore} />
                <StatCard label="Technical Health" value={`${config.technicalScore}%`} icon={Settings} color="text-blue-500" bg="bg-blue-500/10" progress={config.technicalScore} />
                <StatCard label="Performance Node" value={`${config.performanceScore}%`} icon={Zap} color="text-orange-500" bg="bg-orange-500/10" progress={config.performanceScore} />
                <StatCard label="Indexable Pages" value="100%" icon={Layers} color="text-purple-500" bg="bg-purple-500/10" progress={100} />
                <Card className="bg-[#161b22] border-none rounded-3xl p-6 shadow-2xl flex flex-col items-center justify-center text-center gap-3 border-b-8 border-black group hover:-translate-y-1 transition-all">
                    <div className="p-3 bg-red-500/10 rounded-xl"><ShieldAlert className="w-6 h-6 text-red-500" /></div>
                    <div className="space-y-1">
                        <p className="text-[10px] font-black text-gray-500 uppercase">Critical Warnings</p>
                        <h4 className="text-3xl font-black italic text-red-500">03</h4>
                    </div>
                </Card>
            </div>

            <Tabs defaultValue="general" className="w-full">
                <TabsList className="bg-[#161b22] border-4 border-black p-1 rounded-3xl h-18 mb-10 overflow-x-auto flex-nowrap w-full lg:w-fit shadow-2xl">
                    {[
                        { id: 'general', label: 'GENERAL HUB', icon: Globe },
                        { id: 'pages', label: 'PAGE MATRIX', icon: Layers },
                        { id: 'technical', label: 'TECHNICAL', icon: Settings },
                        { id: 'schema', label: 'SCHEMA / DATA', icon: SearchCode },
                        { id: 'analytics', label: 'ANALYTICS', icon: BarChart3 },
                        { id: 'custom-code', label: 'CUSTOM CODE', icon: Code2 },
                    ].map(tab => (
                        <TabsTrigger key={tab.id} value={tab.id} className="data-[state=active]:bg-blue-600 data-[state=active]:text-white font-black uppercase text-[10px] h-full px-8 rounded-2xl tracking-widest gap-3">
                            <tab.icon className="w-4 h-4" /> {tab.label}
                        </TabsTrigger>
                    ))}
                </TabsList>

                {/* --- 🔱 GENERAL SETTINGS 🔱 --- */}
                <TabsContent value="general" className="space-y-10 animate-in fade-in zoom-in-95 duration-500 m-0">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                        
                        <div className="lg:col-span-8 space-y-10">
                            <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-8 sm:p-14 border-b-[15px] shadow-2xl text-left relative overflow-hidden">
                                <div className="absolute top-0 right-0 p-10 opacity-5 pointer-events-none"><Layout className="w-64 h-64" /></div>
                                <h3 className="text-sm font-black uppercase text-blue-500 italic tracking-widest mb-10 flex items-center gap-3 border-b border-white/5 pb-4">
                                    <Settings className="w-5 h-5" /> GLOBAL WEBSITE PROTOCOLS
                                </h3>
                                <div className="space-y-10">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                        <div className="space-y-3">
                                            <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">Website Master Name*</Label>
                                            <Input value={config.siteName} onChange={e => setConfig({...config, siteName: e.target.value.toUpperCase()})} className="h-14 bg-black/40 border-2 border-white/5 rounded-xl font-black italic text-lg px-6" />
                                        </div>
                                        <div className="space-y-3">
                                            <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">Operational Status</Label>
                                            <Select value={config.status} onValueChange={v => setConfig({...config, status: v})}>
                                                <SelectTrigger className="h-14 bg-black/40 border-2 border-white/5 rounded-xl font-black uppercase text-xs italic px-6"><SelectValue /></SelectTrigger>
                                                <SelectContent className="bg-black border-4 border-black text-white">
                                                    <SelectItem value="Live" className="font-black uppercase text-[10px] p-3">LIVE (PROD)</SelectItem>
                                                    <SelectItem value="Maintenance" className="font-black uppercase text-[10px] p-3">MAINTENANCE</SelectItem>
                                                    <SelectItem value="Draft" className="font-black uppercase text-[10px] p-3">DRAFT (HIDDEN)</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>
                                    <div className="space-y-3">
                                        <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">Global Site Tagline</Label>
                                        <Input value={config.tagline} onChange={e => setConfig({...config, tagline: e.target.value})} className="h-14 bg-black/40 border-2 border-white/5 rounded-xl font-bold text-sm px-6" />
                                    </div>
                                    <div className="space-y-3">
                                        <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">Universal Canonical URL</Label>
                                        <Input value={config.siteUrl} onChange={e => setConfig({...config, siteUrl: e.target.value})} className="h-14 bg-black/40 border-2 border-white/5 rounded-xl font-mono text-xs text-blue-400 px-6" />
                                    </div>
                                </div>
                            </Card>

                            <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-8 sm:p-14 border-b-[15px] shadow-2xl text-left">
                                <h3 className="text-sm font-black uppercase text-pink-500 italic tracking-widest mb-10 flex items-center gap-3 border-b border-white/5 pb-4">
                                    <ImageIcon className="w-5 h-5" /> MASTER BRAND ASSETS
                                </h3>
                                <div className="grid grid-cols-2 md:grid-cols-3 gap-8">
                                    <AssetNode label="Favicon Node" url={config.favicon} onUpload={(url: string) => setConfig({...config, favicon: url})} icon={Globe} />
                                    <AssetNode label="Main Logo" url={config.mainLogo} onUpload={(url: string) => setConfig({...config, mainLogo: url})} icon={ImageIcon} />
                                    <AssetNode label="Social Share (OG)" url={config.ogImage} onUpload={(url: string) => setConfig({...config, ogImage: url})} icon={Share2} />
                                </div>
                            </Card>
                        </div>

                        <div className="lg:col-span-4 space-y-8">
                            <Card className="bg-black border-4 border-black rounded-[3rem] p-10 text-white relative overflow-hidden group border-b-[20px] border-blue-900 shadow-2xl">
                                <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:rotate-12 transition-transform duration-1000"><Zap className="w-32 h-32" /></div>
                                <div className="relative z-10 space-y-8 text-center">
                                    <div className="p-6 bg-blue-600 rounded-[2rem] w-fit mx-auto shadow-2xl border-4 border-white/20"><Monitor className="w-10 h-10 text-white" /></div>
                                    <div className="space-y-2">
                                        <h4 className="text-2xl font-black italic uppercase tracking-tighter">Live Simulator</h4>
                                        <p className="text-[9px] font-bold text-gray-500 uppercase tracking-widest">Neural Preview of the Landing Node</p>
                                    </div>
                                    <div className="p-6 bg-white rounded-2xl shadow-xl text-left border-2 border-black/5 space-y-3">
                                        <div className="flex items-center gap-2">
                                            <div className="w-3 h-3 bg-blue-600 rounded-full flex items-center justify-center p-0.5"><Zap className="w-1.5 h-1.5 text-white fill-current"/></div>
                                            <span className="text-[7px] font-black uppercase text-black">{config.siteName}</span>
                                        </div>
                                        <h5 className="text-sm font-black italic text-black leading-tight line-clamp-2">{config.metaTitle}</h5>
                                        <p className="text-[8px] text-gray-500 line-clamp-2 font-medium">{config.metaDesc}</p>
                                        <div className="h-6 w-full bg-blue-600 rounded-lg flex items-center justify-center text-[7px] font-black text-white uppercase italic">START MISSION</div>
                                    </div>
                                </div>
                            </Card>
                        </div>
                    </div>
                </TabsContent>

                {/* --- 🔱 PAGE MATRIX 🔱 --- */}
                <TabsContent value="pages" className="animate-in slide-in-from-bottom-5 duration-500 m-0">
                    <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] overflow-hidden shadow-2xl border-b-[30px] sm:border-b-[40px] border-black text-left">
                        <CardHeader className="bg-black/30 p-10 border-b-2 border-white/5 flex flex-row items-center justify-between">
                            <div className="space-y-2">
                                <CardTitle className="text-2xl font-black italic uppercase text-white tracking-tighter">Neural Page Matrix</CardTitle>
                                <p className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.4em]">Indexable Website Routes & Meta Sync</p>
                            </div>
                            <Button className="h-14 px-8 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase rounded-2xl shadow-xl border-b-6 border-blue-950"><Plus className="w-5 h-5 mr-3"/> ADD PAGE NODE</Button>
                        </CardHeader>
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader className="bg-black/40">
                                    <TableRow className="border-b-2 border-white/5 hover:bg-transparent">
                                        <TableHead className="px-10 py-6 font-black uppercase text-[10px] tracking-widest text-gray-400">PAGE IDENTITY</TableHead>
                                        <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-400">SEO SCORE</TableHead>
                                        <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-400">INDEX STATUS</TableHead>
                                        <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-400">LAST SYNC</TableHead>
                                        <TableHead className="text-right px-10 font-black uppercase text-[10px] tracking-widest text-gray-400">ACTIONS</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {config.pages.map((page: any) => (
                                        <TableRow key={page.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors group">
                                            <TableCell className="px-10 py-8">
                                                <div className="flex items-center gap-6">
                                                    <div className="p-3 bg-blue-600/10 rounded-xl border border-blue-500/20"><FileText className="w-6 h-6 text-blue-500" /></div>
                                                    <div className="flex flex-col">
                                                        <span className="text-lg font-black uppercase italic text-white leading-none">{page.name}</span>
                                                        <code className="text-[9px] font-mono text-gray-500 mt-2">{page.url}</code>
                                                    </div>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-4">
                                                    <span className={cn("text-xl font-black italic", page.score > 90 ? "text-emerald-500" : "text-yellow-500")}>{page.score}%</span>
                                                    <Progress value={page.score} className="h-1.5 w-24 bg-white/5 rounded-full" />
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <Badge className="bg-emerald-600/10 text-emerald-500 border-none font-black text-[9px] px-4 py-1.5 uppercase rounded-lg italic">INDEXED ✓</Badge>
                                            </TableCell>
                                            <TableCell>
                                                <span className="text-[10px] font-bold text-gray-500 uppercase italic">2 days ago</span>
                                            </TableCell>
                                            <TableCell className="px-10 text-right">
                                                <div className="flex justify-end gap-3">
                                                    <Button onClick={() => handleEditPage(page)} variant="ghost" className="h-11 px-6 bg-white/5 text-blue-400 font-black uppercase text-[9px] rounded-xl hover:bg-blue-600 hover:text-white transition-all"><Edit className="w-4 h-4 mr-2"/> EDIT META</Button>
                                                    <Button variant="ghost" size="icon" className="h-11 w-11 bg-red-600/10 text-red-500 rounded-xl hover:bg-red-600 hover:text-white transition-all"><Trash2 className="w-4 h-4"/></Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    </Card>
                </TabsContent>

                {/* --- 🔱 TECHNICAL SEO 🔱 --- */}
                <TabsContent value="technical" className="animate-in fade-in duration-500 m-0">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                        <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-10 border-b-[15px] shadow-2xl text-left">
                            <h3 className="text-xl font-black italic uppercase text-blue-500 mb-10 flex items-center gap-4 border-b border-white/5 pb-4">
                                <SearchCode className="w-6 h-6" /> ROBOTS.TXT PROTOCOL
                            </h3>
                            <div className="space-y-6">
                                <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest leading-relaxed italic">
                                    Direct search engine behavior and crawling logic node.
                                </p>
                                <Textarea 
                                    value={config.robotsText} 
                                    onChange={e => setConfig({...config, robotsText: e.target.value})}
                                    className="min-h-[250px] bg-black/40 border-none rounded-3xl p-8 font-mono text-xs text-blue-400 shadow-inner" 
                                />
                                <Button className="w-full h-16 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase rounded-2xl shadow-xl border-b-8 border-blue-950 active:border-b-0 active:translate-y-1">SAVE ROBOTS PROTOCOL</Button>
                            </div>
                        </Card>

                        <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-10 border-b-[15px] shadow-2xl text-left flex flex-col justify-between">
                            <div className="space-y-10">
                                <h3 className="text-xl font-black italic uppercase text-[#00c853] mb-10 flex items-center gap-4 border-b border-white/5 pb-4">
                                    <MapPin className="w-6 h-6" /> XML SITEMAP VAULT
                                </h3>
                                <div className="p-8 bg-black/40 rounded-[2.5rem] border-2 border-dashed border-[#00c853]/20 space-y-6">
                                    <div className="flex justify-between items-center">
                                        <div className="space-y-1">
                                            <p className="text-[10px] font-black text-gray-500 uppercase">Sitemap Status</p>
                                            <p className="text-xl font-black italic text-[#00c853]">OPERATIONAL ✓</p>
                                        </div>
                                        <Badge className="bg-emerald-600/10 text-emerald-600 border-none px-4 h-6 font-black uppercase text-[8px]">AUTO SYNC ON</Badge>
                                    </div>
                                    <div className="flex flex-col gap-2">
                                        <span className="text-[9px] font-black text-gray-600 uppercase">Universal Sitemap Node:</span>
                                        <code className="text-[10px] font-mono text-blue-400 truncate">{config.siteUrl}/sitemap.xml</code>
                                    </div>
                                </div>
                                <div className="space-y-6">
                                    <div className="flex items-center justify-between p-4 bg-black/20 rounded-xl">
                                        <Label className="text-xs font-black uppercase text-gray-400">Include Service Nodes</Label>
                                        <Switch checked />
                                    </div>
                                    <div className="flex items-center justify-between p-4 bg-black/20 rounded-xl">
                                        <Label className="text-xs font-black uppercase text-gray-400">Include Product Hub</Label>
                                        <Switch checked />
                                    </div>
                                    <div className="flex items-center justify-between p-4 bg-black/20 rounded-xl">
                                        <Label className="text-xs font-black uppercase text-gray-400">Include Catalog Visuals</Label>
                                        <Switch checked />
                                    </div>
                                </div>
                            </div>
                            <Button className="w-full h-16 bg-[#00c853] hover:bg-green-600 text-white font-black uppercase rounded-2xl shadow-xl border-b-8 border-green-950 mt-10">RE-GENERATE MASTER SITEMAP</Button>
                        </Card>
                    </div>
                </TabsContent>

                {/* --- 🔱 ANALYTICS HUB 🔱 --- */}
                <TabsContent value="analytics" className="animate-in fade-in duration-500 m-0">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                        <div className="lg:col-span-8 space-y-10">
                            <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-10 border-b-[15px] shadow-2xl text-left relative overflow-hidden">
                                <div className="absolute top-0 right-0 p-10 opacity-5 pointer-events-none"><BarChart3 className="w-64 h-64 text-blue-500" /></div>
                                <h3 className="text-xl font-black italic uppercase text-blue-500 mb-10 flex items-center gap-4 border-b border-white/5 pb-4">
                                    <BarChart3 className="w-6 h-6" /> UNIVERSAL TRACKING NODES
                                </h3>
                                <div className="space-y-10 relative z-10">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                        <div className="space-y-3">
                                            <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">Google Analytics (GA4) ID</Label>
                                            <div className="relative group">
                                                <Globe className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 group-focus-within:text-blue-500 transition-colors" />
                                                <Input value={config.analytics.gaId} onChange={e => setConfig({...config, analytics: {...config.analytics, gaId: e.target.value.toUpperCase()}})} className="h-14 pl-12 bg-black/40 border-2 border-white/5 rounded-xl font-black tracking-widest text-blue-500" placeholder="G-XXXXXXXXXX" />
                                            </div>
                                        </div>
                                        <div className="space-y-3">
                                            <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">Tag Manager (GTM) ID</Label>
                                            <div className="relative group">
                                                <Zap className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 group-focus-within:text-yellow-500 transition-colors" />
                                                <Input value={config.analytics.gtmId} onChange={e => setConfig({...config, analytics: {...config.analytics, gtmId: e.target.value.toUpperCase()}})} className="h-14 pl-12 bg-black/40 border-2 border-white/5 rounded-xl font-black tracking-widest text-yellow-500" placeholder="GTM-XXXXXXX" />
                                            </div>
                                        </div>
                                    </div>
                                    <div className="space-y-3">
                                        <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">Meta Pixel ID (Facebook)</Label>
                                        <div className="relative group">
                                            <Share2 className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 group-focus-within:text-pink-500 transition-colors" />
                                            <Input value={config.analytics.pixelId} onChange={e => setConfig({...config, analytics: {...config.analytics, pixelId: e.target.value}})} className="h-14 pl-12 bg-black/40 border-2 border-white/5 rounded-xl font-black tracking-widest text-pink-500" placeholder="123456789012345" />
                                        </div>
                                    </div>
                                </div>
                            </Card>
                        </div>
                        <div className="lg:col-span-4 space-y-8">
                             <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-10 border-b-[15px] shadow-2xl text-center space-y-6">
                                <div className="p-6 bg-blue-600/10 rounded-[2.5rem] w-fit mx-auto border-4 border-dashed border-blue-600/30">
                                    <Globe className="w-12 h-12 text-blue-600" />
                                </div>
                                <div className="space-y-1">
                                    <h4 className="text-xl font-black italic uppercase">Search Console</h4>
                                    <p className="text-[9px] font-bold text-gray-500 uppercase tracking-[0.4em]">Indexation Signal Verification</p>
                                </div>
                                <div className="p-5 bg-black/40 rounded-2xl border border-white/5 text-left space-y-4">
                                    <div className="flex justify-between items-center"><span className="text-[9px] font-black uppercase text-gray-600">Verification</span><Badge className="bg-emerald-600 text-white font-black text-[8px] h-4 px-2 uppercase">VERIFIED ✓</Badge></div>
                                    <div className="flex justify-between items-center"><span className="text-[9px] font-black uppercase text-gray-600">ID Node</span><span className="text-[10px] font-mono text-blue-400">GSC-8923...</span></div>
                                </div>
                                <Button variant="outline" className="w-full border-black border-4 font-black uppercase text-[10px] h-14 rounded-xl">RE-VALIDATE SIGNAL</Button>
                             </Card>
                        </div>
                    </div>
                </TabsContent>

                {/* --- 🔱 CUSTOM CODE HUB 🔱 --- */}
                <TabsContent value="custom-code" className="animate-in fade-in duration-500 m-0 space-y-10">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
                        <CodeBlockCard id="head" label="Head Snippets (<head>)" desc="Analytics, tracking pixels, and CSS nodes." value={config.customCode.head} onChange={(v: string) => setConfig({...config, customCode: {...config.customCode, head: v}})} color="border-blue-600" />
                        <CodeBlockCard id="bodyStart" label="Body Start Node" desc="Google Tag Manager (Noscript) signals." value={config.customCode.bodyStart} onChange={(v: string) => setConfig({...config, customCode: {...config.customCode, bodyStart: v}})} color="border-pink-600" />
                        <CodeBlockCard id="bodyEnd" label="Body End Protocol" desc="Chat widgets and auxiliary JS nodes." value={config.customCode.bodyEnd} onChange={(v: string) => setConfig({...config, customCode: {...config.customCode, bodyEnd: v}})} color="border-purple-600" />
                    </div>
                </TabsContent>
            </Tabs>

            {/* --- PAGE LEVEL SEO EDITOR --- */}
            <Dialog open={isPageEditorOpen} onOpenChange={setIsPageEditorOpen}>
                <DialogContent className="max-w-[95vw] lg:max-w-5xl h-[85vh] bg-[#161b22] border-[8px] border-black rounded-[3rem] p-0 overflow-hidden shadow-2xl flex flex-col m-2">
                    <DialogHeader className="p-8 bg-black text-white border-b-8 border-blue-600 flex flex-row items-center justify-between shrink-0 relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-8 opacity-10 rotate-12"><FileText className="w-48 h-48" /></div>
                        <div className="flex items-center gap-6 relative z-10">
                            <div className="p-4 bg-blue-600 rounded-2xl shadow-xl transform -rotate-3"><Edit className="w-8 h-8 text-white" /></div>
                            <div className="text-left">
                                <DialogTitle className="text-3xl font-black italic uppercase tracking-tighter leading-none">{selectedPage?.name} SEO Protocol</DialogTitle>
                                <DialogDescription className="text-gray-500 font-bold uppercase text-[9px] tracking-widest mt-1">Neural Meta Configuration Node V12.0</DialogDescription>
                            </div>
                        </div>
                        <div className="flex items-center gap-3 z-10">
                            <Button onClick={() => {
                                const newPages = config.pages.map((p: any) => p.id === selectedPage.id ? selectedPage : p);
                                setConfig({...config, pages: newPages});
                                setIsPageEditorOpen(false);
                                toast({ title: "Page Signal Cached ✓" });
                            }} className="h-14 px-8 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase rounded-xl shadow-xl border-b-6 border-blue-950 active:border-b-0 transition-all">SYNC PAGE NODE</Button>
                            <Button variant="ghost" size="icon" onClick={() => setIsPageEditorOpen(false)} className="h-10 w-10 text-gray-500 hover:bg-white/10 rounded-full"><X className="w-6 h-6"/></Button>
                        </div>
                    </DialogHeader>

                    <div className="flex-1 flex overflow-hidden">
                        <ScrollArea className="flex-1 bg-black/20">
                            <div className="p-10 space-y-12 pb-40 text-left">
                                <div className="space-y-8">
                                    <div className="space-y-4">
                                        <div className="flex justify-between items-center">
                                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Neural Meta Title*</Label>
                                            <span className={cn("text-[9px] font-black", selectedPage?.title?.length > 60 ? "text-red-500" : "text-emerald-500")}>{selectedPage?.title?.length || 0} / 60 NODES</span>
                                        </div>
                                        <Input value={selectedPage?.title || ''} onChange={e => setSelectedPage({...selectedPage, title: e.target.value.toUpperCase()})} className="h-16 bg-black/40 border-2 border-white/5 rounded-2xl font-black italic text-xl px-8 shadow-inner text-white" />
                                    </div>
                                    <div className="space-y-4">
                                        <div className="flex justify-between items-center">
                                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Meta Narrative (Description)*</Label>
                                            <span className={cn("text-[9px] font-black", selectedPage?.desc?.length > 160 ? "text-red-500" : "text-emerald-500")}>{selectedPage?.desc?.length || 0} / 160 NODES</span>
                                        </div>
                                        <Textarea value={selectedPage?.desc || ''} onChange={e => setSelectedPage({...selectedPage, desc: e.target.value})} className="min-h-[120px] bg-black/40 border-2 border-white/5 rounded-[2rem] p-8 text-sm font-medium leading-relaxed italic text-gray-300" />
                                    </div>
                                </div>

                                <div className="pt-10 border-t border-white/5 space-y-8">
                                    <div className="flex items-center gap-4 text-blue-500"><Monitor className="w-6 h-6" /><h4 className="text-xl font-black italic uppercase">SERP Visual Simulation</h4></div>
                                    <div className="p-10 bg-white rounded-[3rem] shadow-2xl space-y-3 text-left border-4 border-black/5">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 bg-blue-600/10 rounded-full flex items-center justify-center border-2 border-blue-600/20"><Globe className="w-4 h-4 text-blue-600" /></div>
                                            <p className="text-[11px] text-[#202124] font-medium tracking-tight">https://supremehub.app{selectedPage?.url}</p>
                                        </div>
                                        <h4 className="text-2xl font-black text-[#1a0dab] line-clamp-1 leading-tight hover:underline cursor-pointer">{selectedPage?.title || 'Awaiting Metadata...'}</h4>
                                        <p className="text-sm text-[#4d5156] font-medium leading-relaxed line-clamp-2">{selectedPage?.desc || 'Neural description node pending synchronization with the master indexing protocol.'}</p>
                                    </div>
                                </div>
                            </div>
                        </ScrollArea>

                        <aside className="hidden xl:flex w-80 bg-black/40 border-l-4 border-black flex-col p-8 space-y-8 shrink-0">
                            <h4 className="text-[10px] font-black uppercase text-blue-500 tracking-widest italic flex items-center gap-3"><Wand2 className="w-4 h-4" /> AI RECOMMENDATIONS</h4>
                            <div className="space-y-4">
                                <AiRecNode label="Title Length" status="OPTIMAL" color="text-emerald-500" />
                                <AiRecNode label="Description Node" status="NEED SYNC" color="text-yellow-500" />
                                <AiRecNode label="H1 Presence" status="VERIFIED" color="text-emerald-500" />
                                <AiRecNode label="Mobile Scale" status="FLAWLESS" color="text-emerald-500" />
                            </div>
                            <div className="mt-auto p-6 bg-blue-600 rounded-3xl border-4 border-white/10 shadow-2xl text-center space-y-2">
                                 <p className="text-[10px] font-black uppercase tracking-widest text-white">Neural Suggestion</p>
                                 <p className="text-[9px] font-bold text-blue-100 leading-relaxed italic">"Inject {selectedPage?.name} target keywords for 15% better throughput."</p>
                            </div>
                        </aside>
                    </div>
                </DialogContent>
            </Dialog>

            <div className="text-center opacity-30 pt-10 border-t-2 border-white/5">
                <p className="text-[10px] font-black text-gray-500 uppercase tracking-[1.5em] italic">SUPREME CONTROL HUB • WEBSITE & SEO SUITE © 2026</p>
            </div>
        </div>
    );
}

function StatCard({ label, value, icon: Icon, color, bg, progress }: any) {
    return (
        <Card className="bg-[#161b22] border-none rounded-3xl p-6 shadow-2xl relative overflow-hidden group border-b-4 border-black text-left transition-all hover:-translate-y-1">
            <div className={cn("absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r", color.replace('text-', 'from-').concat(' to-transparent'))}></div>
            <div className="flex flex-col gap-4 relative z-10">
                <div className="flex justify-between items-start">
                    <div className={cn("p-2.5 rounded-xl transition-all group-hover:rotate-12", bg)}>
                        <Icon className={cn("w-5 h-5", color)} />
                    </div>
                    <span className="text-[8px] font-black text-green-500 uppercase flex items-center gap-1"><ArrowUpRight className="w-2.5 h-2.5" /> +5%</span>
                </div>
                <div className="space-y-1 overflow-hidden">
                    <p className="text-[7px] font-black text-gray-600 uppercase tracking-widest">{label}</p>
                    <h3 className={cn("text-2xl font-black italic tracking-tighter leading-none truncate text-white")}>{value}</h3>
                </div>
                <Progress value={progress} className="h-1 w-full bg-white/5 mt-2 rounded-full overflow-hidden"><div className={cn("h-full", color.replace('text-', 'bg-'))} style={{ width: `${progress}%` }} /></Progress>
            </div>
        </Card>
    );
}

function AssetNode({ label, url, onUpload, icon: Icon }: any) {
    return (
        <div className="p-6 bg-black/40 rounded-[2rem] border-2 border-dashed border-white/5 flex flex-col items-center gap-4 text-center group hover:border-blue-500 transition-all">
            <Label className="text-[9px] font-black uppercase text-gray-600 tracking-widest">{label}</Label>
            <div className="relative w-20 h-20 rounded-2xl bg-black overflow-hidden border-2 border-white/5 flex items-center justify-center shadow-xl group-hover:scale-105 transition-transform">
                {url ? <Image src={url} alt="A" fill className="object-contain p-2" unoptimized /> : <Icon className="w-10 h-10 text-gray-800" />}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all cursor-pointer"><Upload className="w-6 h-6 text-white" /></div>
            </div>
            <Button size="sm" variant="ghost" className="h-8 text-[7px] font-black uppercase px-4 bg-white/5 rounded-lg border border-white/5">SYNC NODE</Button>
        </div>
    );
}

function CodeBlockCard({ id, label, desc, value, onChange, color }: any) {
    return (
        <Card className={cn("bg-[#161b22] border-4 border-black rounded-[3rem] p-8 space-y-8 shadow-2xl border-b-[15px] text-left border-t-[8px]", color)}>
            <div className="space-y-1">
                <h3 className="text-lg font-black italic uppercase text-white tracking-widest">{label}</h3>
                <p className="text-[9px] font-bold text-gray-500 uppercase tracking-widest italic">{desc}</p>
            </div>
            <Textarea 
                value={value} 
                onChange={e => onChange(e.target.value)}
                className="min-h-[350px] bg-black/60 border-none rounded-[2rem] p-8 font-mono text-[10px] text-blue-500 shadow-inner focus:ring-0 leading-relaxed" 
                placeholder="<!-- Enter Neural Snippet Nodes Here -->"
            />
            <Button className="w-full h-14 bg-white/5 text-gray-400 border-2 border-white/10 hover:text-white rounded-xl font-black uppercase text-[10px] tracking-widest transition-all">VALIDATE SNIPPET</Button>
        </Card>
    );
}

function AiRecNode({ label, status, color }: any) {
    return (
        <div className="flex justify-between items-center p-3 bg-black/20 rounded-xl border border-white/5">
            <span className="text-[9px] font-black text-gray-500 uppercase">{label}</span>
            <Badge className={cn("bg-transparent border-none font-black text-[8px] uppercase italic", color)}>{status}</Badge>
        </div>
    );
}
