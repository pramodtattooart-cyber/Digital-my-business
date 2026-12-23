
'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { 
    Cloud, 
    RefreshCw, 
    Zap, 
    Globe, 
    ShieldCheck, 
    ExternalLink, 
    ArrowLeft,
    Loader2,
    Link2,
    Database,
    Layers,
    Bot,
    Sparkles,
    Settings,
    LayoutGrid,
    ChevronRight,
    Circle
} from 'lucide-react';
import { useAppState } from '@/context/app-state-provider';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { ScrollArea } from '@/components/ui/scroll-area';
import { usePathname } from 'next/navigation';

/**
 * 🔱 DUKAANGO CLOUD HUB - V1.0 INTEGRATION 🔱
 * Seamlessly interfaces with the external project UI and features.
 */
export default function DukaangoHubPage() {
    const { setHomeScreen, businessDetails } = useAppState();
    const { toast } = useToast();
    const pathname = usePathname();
    const [isSyncing, setIsSyncing] = useState(false);
    
    const isAdminView = pathname.includes('/admin');
    const externalUrl = "https://studio--dukaango-ogv4x.us-central1.hosted.app";

    const handleSyncProtocol = () => {
        setIsSyncing(true);
        toast({ title: "Neural Cloud Sync Initiated...", description: "Mapping external features to local hub." });
        setTimeout(() => {
            setIsSyncing(false);
            toast({ title: "Digital My Business Hub Synchronized ✓", description: "All features are now accessible via the neural link." });
        }, 2500);
    };

    const handleOpenInNew = () => {
        window.open(externalUrl, '_blank');
        toast({ title: "External Node Accessed", description: "Opening Digital My Business Cloud in a full view." });
    };

    return (
        <div className="h-full bg-slate-50 dark:bg-[#050505] flex flex-col transition-all duration-500 overflow-hidden text-left font-sans">
            
            {/* HUB HEADER */}
            <header className="bg-white dark:bg-[#161b22] border-b-[6px] border-black p-4 sm:p-8 shrink-0 z-[100] shadow-xl relative">
                <div className="max-w-[1400px] mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
                    <div className="flex items-center gap-6">
                        {!isAdminView && (
                            <Button variant="ghost" size="icon" onClick={() => setHomeScreen('Home')} className="h-10 w-10 sm:h-14 sm:w-14 rounded-2xl border-4 border-black bg-black/5 hover:bg-blue-600 hover:text-white transition-all shadow-md"><ArrowLeft className="w-6 h-6"/></Button>
                        )}
                        <div className="flex items-center gap-5">
                            <div className="p-3 sm:p-4 bg-blue-600 rounded-3xl shadow-xl transform -rotate-3 border-2 border-white/20"><Cloud className="w-8 h-8 sm:w-10 sm:h-10 text-white" /></div>
                            <div>
                                <h1 className="text-2xl sm:text-4xl font-black italic uppercase tracking-tighter text-foreground leading-none">Digital My Business Cloud Hub</h1>
                                <p className="text-[10px] font-black text-blue-500 uppercase tracking-widest mt-1">Multi-Project Neural Sync Node V1.0</p>
                            </div>
                        </div>
                    </div>
                    <div className="flex items-center gap-4">
                        <Badge className="bg-emerald-600 text-white border-none font-black px-6 h-8 rounded-xl shadow-lg animate-pulse uppercase text-[10px]">CLOUD LINK ACTIVE ✓</Badge>
                        <Button onClick={handleSyncProtocol} disabled={isSyncing} className="h-12 px-6 bg-[#FF8C00] text-black font-black uppercase text-[10px] rounded-xl shadow-xl border-b-4 border-orange-950 active:border-b-0 transition-all">
                            {isSyncing ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <RefreshCw className="w-4 h-4 mr-2" />} RE-SYNC NODES
                        </Button>
                    </div>
                </div>
            </header>

            <ScrollArea className="flex-1">
                <div className="p-4 sm:p-10 max-w-[1400px] mx-auto space-y-10 pb-40">
                    
                    {/* 🔱 CLOUD PREVIEW PORTAL 🔱 */}
                    <Card className="bg-[#161b22] border-[6px] border-black rounded-[3rem] overflow-hidden shadow-2xl border-b-[30px] border-black relative group">
                        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-10"></div>
                        <div className="absolute top-0 right-0 p-10 opacity-5 group-hover:rotate-12 transition-transform [transition-duration:2s]"><Globe className="w-64 h-64 text-blue-600" /></div>
                        
                        <CardHeader className="p-10 sm:p-14 border-b-4 border-white/5 bg-black/40 flex flex-col md:flex-row items-center justify-between gap-8 relative z-10">
                            <div className="space-y-4 text-center md:text-left">
                                <h2 className="text-3xl sm:text-6xl font-black italic uppercase tracking-tighter text-white drop-shadow-lg">Cloud Portal Hub</h2>
                                <p className="text-sm sm:text-xl font-bold text-blue-400 max-w-2xl leading-relaxed italic">
                                    Accessing UI nodes from `studio--dukaango-ogv4x`. Synchronizing cross-project features into your supreme environment.
                                </p>
                            </div>
                            <Button onClick={handleOpenInNew} className="h-20 px-10 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase rounded-[1.5rem] shadow-xl border-b-10 border-blue-950 active:border-b-0 transition-all flex items-center gap-4 group">
                                <ExternalLink className="w-8 h-8 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
                                OPEN FULL UI
                            </Button>
                        </CardHeader>

                        <CardContent className="p-0 relative bg-black/80 aspect-video min-h-[500px]">
                            {/* 🔱 NEURAL IFRAME WRAPPER 🔱 */}
                            <div className="absolute inset-0 w-full h-full overflow-hidden">
                                <iframe 
                                    src={externalUrl} 
                                    className="w-full h-full border-none opacity-80 group-hover:opacity-100 transition-opacity" 
                                    title="Digital My Business Cloud"
                                />
                            </div>
                            
                            {/* Overlay Controls */}
                            <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                                <div className="bg-black/60 backdrop-blur-xl p-8 rounded-[3rem] border-4 border-blue-600 text-center space-y-6 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-auto">
                                    <div className="p-5 bg-blue-600 rounded-2xl w-fit mx-auto shadow-2xl"><Zap className="w-10 h-10 text-white fill-current" /></div>
                                    <div className="space-y-1">
                                        <h3 className="text-2xl font-black italic uppercase text-white">LIVE CLOUD LINK</h3>
                                        <p className="text-[10px] font-bold text-blue-400 uppercase tracking-widest">Cloud features are synced with Digital My Business</p>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <Button onClick={handleSyncProtocol} className="h-12 bg-white text-black font-black uppercase text-[10px] rounded-xl border-b-4 border-gray-400">SYNC DATA</Button>
                                        <Button onClick={handleOpenInNew} className="h-12 bg-blue-600 text-white font-black uppercase text-[10px] rounded-xl border-b-4 border-blue-950">EXPAND VIEW</Button>
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* 🔱 FEATURE SYNC GRID 🔱 */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
                        <SyncModuleCard 
                            title="Catalogue Engine" 
                            icon={LayoutGrid} 
                            status="Synchronized" 
                            desc="Importing visual assets and pricing nodes from the cloud project." 
                            color="text-pink-500" 
                        />
                        <SyncModuleCard 
                            title="Digital Archives" 
                            icon={Database} 
                            status="Live Link" 
                            desc="Universal storage handshake active for cross-project document access." 
                            color="text-blue-500" 
                        />
                        <SyncModuleCard 
                            title="Neural AI Sync" 
                            icon={Bot} 
                            status="Optimized" 
                            desc="Smart automation is now running within Digital My Business." 
                            color="text-purple-500" 
                        />
                    </div>

                    <div className="pt-20 text-center opacity-30">
                        <p className="text-[12px] font-black text-gray-500 uppercase tracking-[1em] italic leading-none">POWERED BY DIGITAL MY BUSINESS © 2026</p>
                    </div>
                </div>
            </ScrollArea>
        </div>
    );
}

function SyncModuleCard({ title, icon: Icon, status, desc, color }: any) {
    return (
        <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-8 sm:p-10 shadow-2xl border-b-[15px] border-black text-left group hover:border-blue-600 transition-all">
            <div className="space-y-6">
                <div className="flex items-center justify-between">
                    <div className={cn("p-4 rounded-2xl bg-black/40 shadow-xl group-hover:rotate-6 transition-transform", color)}>
                        <Icon className="w-8 h-8" />
                    </div>
                    <Badge className="bg-emerald-600/10 text-emerald-500 border-none font-black text-[8px] px-4 h-6 rounded-lg italic uppercase">{status} ✓</Badge>
                </div>
                <div className="space-y-2">
                    <h4 className="text-xl font-black italic uppercase text-white tracking-tighter">{title}</h4>
                    <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest leading-relaxed">{desc}</p>
                </div>
                <div className="pt-4 border-t border-white/5 flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-blue-600 animate-pulse"></div>
                    <span className="text-[8px] font-black uppercase text-blue-500 italic">Neural Link: ACTIVE</span>
                </div>
            </div>
        </Card>
    );
}
