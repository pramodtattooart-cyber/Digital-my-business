
'use client';

import React, { useState, useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
    Store, 
    Receipt, 
    Users, 
    BookHeart, 
    FileText, 
    Landmark, 
    LayoutGrid, 
    Warehouse, 
    UserCog,
    Zap,
    MessageCircle,
    Share2,
    Calendar,
    BookOpen,
    ListTodo,
    Folder,
    AlarmClock,
    CloudSun,
    PenTool,
    Calculator,
    Watch,
    Archive,
    Ruler,
    Settings as SettingsIcon,
    IdCard,
    ScanText,
    Binary,
    BookImage,
    ShieldCheck,
    Cpu,
    Sparkles,
    Briefcase,
    Lock,
    ArrowLeft,
    BarChart3,
    Mic,
    X,
    Pin,
    PinOff,
    Star,
    TrendingUp,
    CheckCircle2,
    Activity,
    Smartphone,
    Globe,
    IndianRupee,
    History,
    Clapperboard,
    ShoppingBag
} from 'lucide-react';
import { useAppState } from '@/context/app-state-provider';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { useFirebase, useUser, useCollection, useMemoFirebase } from '@/firebase';
import { doc, setDoc, serverTimestamp, query, collection, limit } from 'firebase/firestore';
import Image from 'next/image';
import placeholderImages from '@/lib/placeholder-images.json';

const allAvailableTools = [
    { label: 'My Dukaan', icon: Store, color: 'bg-pink-50', textColor: 'text-pink-600', desc: 'Online Store' },
    { label: 'Bill Book', icon: Receipt, color: 'bg-blue-50', textColor: 'text-blue-600', desc: 'Invoices' },
    { label: 'Promotion Hub', icon: Clapperboard, color: 'bg-orange-50', textColor: 'text-orange-600', desc: 'Poster Ads' },
    { label: 'Appointments', icon: Calendar, color: 'bg-amber-50', textColor: 'text-amber-700', desc: 'Slots' },
    { label: 'Chat', icon: MessageCircle, color: 'bg-sky-50', textColor: 'text-sky-600', desc: 'Messenger' },
    { label: 'Consultation', icon: FileText, color: 'bg-blue-50', textColor: 'text-blue-600', desc: 'Agreements' },
    { label: 'Service Book', icon: BookHeart, color: 'bg-red-50', textColor: 'text-red-600', desc: 'Log Book' },
    { label: 'Multi Social Media Post', icon: Share2, color: 'bg-pink-50', textColor: 'text-pink-600', desc: 'Broadcast' },
    { label: 'My Vault', icon: Lock, color: 'bg-slate-50', textColor: 'text-slate-600', desc: 'Secure' },
    { label: 'Digital Album', icon: BookImage, color: 'bg-purple-50', textColor: 'text-purple-600', desc: 'Flip-Book' },
    { label: 'Catalog', icon: LayoutGrid, color: 'bg-yellow-50', textColor: 'text-yellow-700', desc: 'Assets' },
    { label: 'Stock Management', icon: Warehouse, color: 'bg-orange-50', textColor: 'text-orange-600', desc: 'Inventory' },
    { label: 'Staff Management', icon: UserCog, color: 'bg-purple-50', textColor: 'text-purple-600', desc: 'Team Hub' },
    { label: 'Daily Report', icon: FileText, color: 'bg-emerald-50', textColor: 'text-emerald-600', desc: 'Analytics' },
    { label: 'Finance', icon: Landmark, color: 'bg-sky-50', textColor: 'text-sky-600', desc: 'Ledger' },
    { label: 'Smart Business System', icon: Cpu, color: 'bg-indigo-50', textColor: 'text-indigo-600', desc: 'Neural Logic' },
    { label: 'Client Book', icon: Users, color: 'bg-rose-50', textColor: 'text-rose-600', desc: 'Contacts' },
    { label: 'AI Visual Counter', icon: Binary, color: 'bg-orange-50', textColor: 'text-orange-600', desc: 'Auto Count' },
    { label: 'AI Doc Scanner', icon: ScanText, color: 'bg-emerald-50', textColor: 'text-emerald-600', desc: 'Scan to PDF' },
    { label: 'Drawings', icon: PenTool, color: 'bg-indigo-50', textColor: 'text-indigo-600', desc: 'Canvas' },
    { label: 'Voice Memos', icon: Mic, color: 'bg-rose-50', textColor: 'text-rose-600', desc: 'Recorders' },
    { label: 'ID Card', icon: IdCard, color: 'bg-blue-50', textColor: 'text-blue-600', desc: 'Creator' },
    { label: 'Notes', icon: BookOpen, color: 'bg-yellow-50', textColor: 'text-yellow-700', desc: 'Journal' },
    { label: 'Tasks', icon: ListTodo, color: 'bg-blue-50', textColor: 'text-blue-600', desc: 'To-Do' },
    { label: 'Documents', icon: Folder, color: 'bg-cyan-50', textColor: 'text-cyan-600', desc: 'File Hub' },
    { label: 'Reminders', icon: AlarmClock, color: 'bg-pink-50', textColor: 'text-pink-600', desc: 'Alerts' },
    { label: 'Weather', icon: CloudSun, color: 'bg-sky-50', textColor: 'text-sky-600', desc: 'Live' },
    { label: 'Calculator', icon: Calculator, color: 'bg-violet-50', textColor: 'text-violet-600', desc: 'Calc' },
    { label: 'Watch', icon: Watch, color: 'bg-blue-50', textColor: 'text-blue-700', desc: 'Timers' },
    { label: 'Backup', icon: Archive, color: 'bg-indigo-50', textColor: 'text-indigo-600', desc: 'Restore' },
    { label: 'Measure', icon: Ruler, color: 'bg-teal-50', textColor: 'text-teal-600', desc: 'Size' },
];

export default function BusinessAdminPage() {
    const { setHomeScreen, businessDetails, pinnedTools, setPinnedTools, appointments, contacts, softwareLocks } = useAppState();
    const { firestore } = useFirebase();
    const { user } = useUser();
    const [isSpecialHubOpen, setIsSpecialHubOpen] = useState(false);
    
    // Universal Dukaango Logo
    const dukaangoLogo = placeholderImages.logos[0].src;

    // --- FETCH RECENT SALES FOR PULSE ---
    const invoicesQuery = useMemoFirebase(() => {
        if (!firestore || !user) return null;
        return query(collection(firestore, 'users', user.uid, 'invoices'), limit(100));
    }, [firestore, user?.uid]);

    const { data: invoices } = useCollection(invoicesQuery);

    const metrics = useMemo(() => {
        const totalSales = invoices?.reduce((acc, inv) => acc + (Number(inv.grandTotal) || 0), 0) || 0;
        return {
            revenue: totalSales.toLocaleString(),
            bookings: appointments?.length || 0,
            network: contacts?.length || 0,
            systemHealth: "99.9%"
        };
    }, [invoices, appointments, contacts]);

    // FILTER TOOLS BASED ON SUPREME ADMIN LOCKS
    const visibleTools = useMemo(() => {
        return allAvailableTools.filter(t => softwareLocks[t.label] !== false);
    }, [softwareLocks]);

    const pinnedList = useMemo(() => {
        const pins = pinnedTools || [];
        return visibleTools.filter(t => pins.includes(t.label));
    }, [visibleTools, pinnedTools]);

    const otherTools = useMemo(() => {
        const pins = pinnedTools || [];
        return visibleTools.filter(t => !pins.includes(t.label));
    }, [visibleTools, pinnedTools]);

    const togglePin = async (e: React.MouseEvent, label: string) => {
        e.stopPropagation();
        const pins = pinnedTools || [];
        const isPinned = pins.includes(label);
        const newPins = isPinned 
            ? pins.filter(p => p !== label)
            : [...pins, label];
        
        setPinnedTools(newPins);
        
        if (firestore && user) {
            try {
                await setDoc(doc(firestore, 'users', user.uid), {
                    pinnedTools: newPins,
                    updatedAt: serverTimestamp()
                }, { merge: true });
            } catch (err) {
                console.error("Update pinned tools error:", err);
            }
        }
    };

    return (
        <div className="h-full bg-white dark:bg-[#0a0a0b] flex flex-col transition-colors duration-500 overflow-hidden">
            <ScrollArea className="flex-1 w-full">
                <div className="p-2 sm:p-5 max-w-[1700px] mx-auto space-y-4 sm:space-y-8 pb-32 w-full">
                    
                    {/* Header Banner - Standard Dukaango Logo */}
                    <div className="relative overflow-hidden rounded-xl sm:rounded-[2.5rem] bg-gradient-to-r from-blue-100 to-pink-100 border-[3px] border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex items-center min-h-[80px] sm:min-h-[120px] w-full">
                        <div className="relative z-10 w-full p-3 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                            <div className="flex items-center gap-3 sm:gap-6">
                                <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    onClick={() => setHomeScreen('Home')}
                                    className="h-9 w-9 sm:h-12 sm:w-12 rounded-xl border-[2px] border-black shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] bg-white dark:bg-black/40 transition-all shrink-0"
                                >
                                    <ArrowLeft className="h-4 w-4 sm:h-6 sm:w-6" />
                                </Button>
                                <div className="w-14 h-14 sm:w-20 sm:h-20 bg-white rounded-xl shadow-lg transform rotate-[-4deg] border-[3px] border-black shrink-0 relative overflow-hidden flex items-center justify-center p-1">
                                    <Image src={dukaangoLogo} alt="Dukaango" fill className="object-contain p-1" unoptimized />
                                </div>
                                <div className="space-y-0.5 text-center sm:text-left overflow-hidden">
                                    <Badge className="bg-[#00c853] text-black font-black uppercase text-[6px] sm:text-[8px] tracking-widest px-2 sm:px-3 border-2 border-black">COMMAND HUB ACTIVE</Badge>
                                    <h1 className="text-lg sm:text-3xl lg:text-4xl font-black italic uppercase tracking-tighter text-black truncate leading-tight">{businessDetails.name || 'BUSINESS HUB'}</h1>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Operational Pulse */}
                    <div className="space-y-4 w-full">
                        <div className="flex items-center gap-2 border-b-[3px] border-black pb-2 px-1">
                            <div className="p-1.5 bg-[#e91e63] rounded-lg border-[2px] border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                                <Activity className="w-3.5 h-3.5 text-white" />
                            </div>
                            <h2 className="text-sm sm:text-xl font-black italic uppercase tracking-tighter text-black dark:text-white">Operational Pulse</h2>
                        </div>
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
                            <PulseCard label="Total Revenue" value={`₹${metrics.revenue}`} icon={TrendingUp} color="text-green-500" bg="bg-green-500/10" />
                            <PulseCard label="Bookings indexed" value={metrics.bookings} icon={Calendar} color="text-[#FF8C00]" bg="bg-orange-500/10" />
                            <PulseCard label="Network Nodes" value={metrics.network} icon={Users} color="text-blue-500" bg="bg-blue-500/10" />
                            <PulseCard label="System Sync" value={metrics.systemHealth} icon={Globe} color="text-purple-500" bg="bg-purple-500/10" />
                        </div>
                    </div>

                    {/* Priority Suite */}
                    {pinnedList.length > 0 && (
                        <div className="space-y-4 w-full pt-4">
                            <div className="flex items-center gap-2 border-b-[3px] border-black pb-2 px-1">
                                <div className="p-1.5 bg-[#FF8C00] rounded-lg border-[2px] border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                                    <Star className="w-3.5 h-3.5 text-black" />
                                </div>
                                <h2 className="text-sm sm:text-xl font-black italic uppercase tracking-tighter text-black dark:text-white">Priority Suite</h2>
                            </div>

                            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 gap-2 sm:gap-4">
                                {pinnedList.map((tool) => (
                                    <ToolCard key={tool.label} tool={tool} isPinned={true} onPin={togglePin} onOpen={() => setHomeScreen(tool.label)} />
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Universal Grid */}
                    {otherTools.length > 0 && (
                        <div className="space-y-4 w-full pt-4">
                            <div className="flex items-center gap-2 border-b-[3px] border-black pb-2 px-1">
                                <div className="p-1.5 bg-black rounded-lg border-[2px] border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                                    <Briefcase className="w-3.5 h-3.5 text-[#FFCC33]" />
                                </div>
                                <h2 className="text-sm sm:text-xl font-black italic uppercase tracking-tighter text-black dark:text-white">Universal Grid</h2>
                            </div>

                            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 gap-2 sm:gap-4">
                                {otherTools.slice(0, 16).map((tool) => (
                                    <ToolCard key={tool.label} tool={tool} isPinned={false} onPin={togglePin} onOpen={() => setHomeScreen(tool.label)} />
                                ))}
                            </div>

                            {otherTools.length > 16 && (
                                <div className="pt-4 px-1 space-y-6 w-full">
                                    <Button 
                                        onClick={() => setIsSpecialHubOpen(!isSpecialHubOpen)}
                                        className={cn(
                                            "w-full h-14 sm:h-20 bg-gradient-to-r from-[#FF8C00] via-[#FFCC33] to-[#FF8C00] transition-all rounded-xl sm:rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] border-[3px] border-black text-black font-black uppercase italic text-xs sm:text-xl relative overflow-hidden group border-b-[8px] active:translate-y-1 active:shadow-none",
                                            isSpecialHubOpen && "bg-black text-white from-black via-gray-900 to-black"
                                        )}
                                    >
                                        <div className="absolute inset-0 bg-white/20 -translate-x-full group-hover:animate-[shimmer_3s_infinite] pointer-events-none"></div>
                                        {isSpecialHubOpen ? <X className="mr-2 w-5 h-5" /> : <Zap className="mr-2 w-5 h-5 animate-pulse" />}
                                        {isSpecialHubOpen ? "CLOSE SUPREME ARCHIVES" : "🔱 OPEN SUPREME MODULES 🔱"}
                                    </Button>

                                    {isSpecialHubOpen && (
                                        <div className="animate-in slide-in-from-top-4 duration-500">
                                            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 gap-2 sm:gap-4 pb-20">
                                                {otherTools.slice(16).map((tool) => (
                                                    <ToolCard key={tool.label} tool={tool} isPinned={false} onPin={togglePin} onOpen={() => setHomeScreen(tool.label)} />
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </ScrollArea>
        </div>
    );
}

function PulseCard({ label, value, icon: Icon, color, bg }: any) {
    return (
        <Card className="bg-white dark:bg-[#161b22] border-[3px] border-black rounded-2xl p-4 sm:p-6 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] border-b-[8px] group hover:border-[#e91e63] transition-all relative overflow-hidden active:translate-x-0.5 active:translate-y-0.5 active:shadow-none">
            <div className="absolute top-0 right-0 p-3 opacity-5 group-hover:opacity-10 transition-opacity"><Icon className="w-16 h-16" /></div>
            <div className="flex flex-col items-center text-center space-y-3 relative z-10">
                <div className={cn("p-3 rounded-xl shadow-lg transform group-hover:rotate-12 transition-transform", bg)}>
                    <Icon className={cn("w-5 h-5 sm:w-6 sm:h-6", color)} />
                </div>
                <div className="space-y-0.5 w-full overflow-hidden">
                    <p className="text-[7px] sm:text-[9px] font-black text-gray-500 uppercase tracking-widest truncate">{label}</p>
                    <h3 className={cn("text-xs sm:text-2xl font-black italic tracking-tighter truncate leading-none", color)}>{value}</h3>
                </div>
            </div>
        </Card>
    );
}

function ToolCard({ tool, isPinned, onPin, onOpen }: any) {
    return (
        <Card 
            className={cn(
                "border-[3px] border-black rounded-xl sm:rounded-2xl shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] group transition-all duration-300 cursor-pointer overflow-hidden relative border-b-[6px] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none",
                tool.color
            )}
            onClick={onOpen}
        >
            <button 
                onClick={(e) => onPin(e, tool.label)}
                className="absolute top-1 right-1 z-20 p-1 bg-white/40 dark:bg-black/40 rounded-lg hover:bg-[#FF8C00] hover:text-black transition-all opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
            >
                {isPinned ? <PinOff className="w-2.5 h-2.5" /> : <Pin className="w-2.5 h-2.5" />}
            </button>
            <CardContent className="p-2 sm:p-4 flex flex-col items-center text-center space-y-2 relative z-10">
                <div className={cn("w-10 h-10 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl flex items-center justify-center shadow-sm group-hover:rotate-6 transition-all bg-white border-2 border-black/5")}>
                    <tool.icon className={cn("w-5 h-5", tool.textColor)} />
                </div>
                <div className="space-y-0.5 w-full overflow-hidden">
                    <h3 className={cn("text-[7px] sm:text-[10px] font-black italic uppercase tracking-tighter leading-none truncate", tool.textColor)}>{tool.label}</h3>
                </div>
            </CardContent>
        </Card>
    );
}
