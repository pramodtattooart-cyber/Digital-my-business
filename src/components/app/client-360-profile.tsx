
'use client';

import React, { useState, useMemo } from 'react';
import { 
    ArrowLeft, 
    Smartphone, 
    Mail, 
    MapPin, 
    Calendar, 
    Zap, 
    TrendingUp, 
    History, 
    FileText, 
    ShieldCheck, 
    Clock, 
    MessageSquare, 
    CreditCard, 
    CheckCircle2, 
    Star, 
    User, 
    Share2, 
    Heart, 
    Tag, 
    Loader2, 
    Trash2, 
    Edit, 
    Search,
    ShoppingBag,
    Users,
    Activity,
    SmartphoneIcon,
    AlertCircle,
    ArrowUpRight,
    IndianRupee,
    Bot,
    Plus,
    X,
    Send,
    MessageCircle,
    ShieldAlert,
    Target,
    Save,
    AtSign
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useFirebase, useUser, useDoc, useMemoFirebase, useCollection } from '@/firebase';
import { doc, collection, query, orderBy, limit, serverTimestamp, addDoc, updateDoc } from 'firebase/firestore';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { Progress } from '../ui/progress';

interface ClientProfileViewProps {
    clientId: string;
    onBack: () => void;
}

export default function ClientProfileView({ clientId, onBack }: ClientProfileViewProps) {
    const { firestore, areServicesAvailable } = useFirebase();
    const { user } = useUser();
    const { toast } = useToast();
    const [noteInput, setNoteInput] = useState('');
    const [isSavingNote, setIsSavingNote] = useState(false);

    // --- DATA SYNC ---
    const clientRef = useMemoFirebase(() => {
        if (!firestore || !user || !clientId || !areServicesAvailable) return null;
        return doc(firestore, 'users', user.uid, 'contacts', clientId);
    }, [firestore, user, clientId, areServicesAvailable]);

    const { data: client, isLoading } = useDoc(clientRef);

    // Timeline Query
    const timelineRef = useMemoFirebase(() => {
        if (!firestore || !user || !clientId) return null;
        return query(collection(firestore, 'users', user.uid, 'contacts', clientId, 'timeline'), orderBy('createdAt', 'desc'), limit(50));
    }, [firestore, user, clientId]);

    const { data: timeline } = useCollection(timelineRef);

    // Notes Query
    const notesRef = useMemoFirebase(() => {
        if (!firestore || !user || !clientId) return null;
        return query(collection(firestore, 'users', user.uid, 'contacts', clientId, 'notes'), orderBy('createdAt', 'desc'));
    }, [firestore, user, clientId]);

    const { data: notes } = useCollection(notesRef);

    const handleAddNote = async () => {
        if (!noteInput.trim() || !firestore || !user || !clientId) return;
        setIsSavingNote(true);
        try {
            await addDoc(collection(firestore, 'users', user.uid, 'contacts', clientId, 'notes'), {
                text: noteInput,
                createdAt: serverTimestamp(),
                staffName: user.displayName || 'Master Node'
            });
            setNoteInput('');
            toast({ title: "Intelligence Archived ✓" });
        } catch (e) {
            console.error("Add client note error:", e);
            toast({ variant: 'destructive', title: "Archive Failed" });
        } finally {
            setIsSavingNote(false);
        }
    };

    if (isLoading) {
        return (
            <div className="h-full flex flex-col items-center justify-center py-40 gap-6 bg-[#050505]">
                <Loader2 className="w-16 h-16 text-[#e91e63] animate-spin" />
                <p className="text-[#e91e63] font-black uppercase tracking-[0.5em] text-xs animate-pulse">Synchronizing Neural Profile...</p>
            </div>
        );
    }

    if (!client) {
        return (
            <div className="h-full flex flex-col items-center justify-center p-10 text-center space-y-6">
                <AlertCircle className="w-20 h-20 text-red-500 opacity-40" />
                <h2 className="text-2xl font-black italic uppercase">Client Node Not Found</h2>
                <Button onClick={onBack} variant="outline" className="border-4 border-black rounded-2xl">RETURN TO HUB</Button>
            </div>
        );
    }

    const healthStatus = (client.healthScore || 100) > 80 ? 'Healthy' : (client.healthScore || 100) > 40 ? 'Fair' : 'At Risk';

    return (
        <div className="h-full bg-[#f8f9fa] dark:bg-[#050505] flex flex-col overflow-hidden animate-in fade-in duration-700 text-left transition-all">
            
            <header className="bg-white dark:bg-[#161b22] border-b-[6px] border-black p-4 sm:p-8 shrink-0 z-[100] shadow-xl relative">
                <div className="max-w-[1700px] mx-auto flex items-center justify-between gap-6">
                    <div className="flex items-center gap-6">
                        <Button onClick={onBack} variant="ghost" size="icon" className="h-10 w-10 sm:h-14 sm:w-14 rounded-2xl border-4 border-black bg-black/5 hover:bg-[#e91e63] hover:text-white transition-all"><ArrowLeft className="w-6 h-6"/></Button>
                        <div className="flex items-center gap-5 overflow-hidden">
                            <div className="relative shrink-0">
                                <div className="absolute -inset-1 bg-blue-500 blur-xl opacity-20 rounded-full animate-pulse"></div>
                                <Avatar className="w-12 h-12 sm:w-16 sm:h-16 border-4 border-black rounded-2xl relative z-10 shadow-2xl">
                                    <AvatarImage src={client.photo} className="object-cover" />
                                    <AvatarFallback className="bg-blue-600 text-white font-black text-2xl italic">{client.name?.[0]}</AvatarFallback>
                                </Avatar>
                            </div>
                            <div className="overflow-hidden">
                                <h1 className="text-xl sm:text-4xl font-black italic uppercase tracking-tighter truncate leading-none text-foreground">{client.name}</h1>
                                <div className="flex items-center gap-3 mt-1.5 overflow-hidden">
                                    <Badge className="bg-black text-white border-none font-black text-[7px] sm:text-[9px] px-3 h-5 uppercase tracking-widest shrink-0">{client.id}</Badge>
                                    <span className="text-[8px] sm:text-[10px] font-bold text-gray-400 uppercase tracking-widest italic truncate">NODE ORIGIN: {client.source || 'GLOBAL'}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="flex gap-3">
                         <Button variant="outline" className="hidden sm:flex h-12 px-6 border-4 border-black rounded-xl font-black uppercase text-[10px] tracking-widest shadow-xl"><Edit className="w-4 h-4 mr-2"/> MODIFY IDENTITY</Button>
                         <Button className="h-12 sm:h-16 px-6 sm:px-10 bg-[#e91e63] hover:bg-pink-700 text-white font-black uppercase text-[10px] sm:text-sm rounded-2xl shadow-xl border-b-8 border-pink-950 active:border-b-0 active:translate-y-1 transition-all">NEW TRANSACTION</Button>
                    </div>
                </div>
            </header>

            <ScrollArea className="flex-1 bg-[#f0f2f5] dark:bg-[#0d1117] transition-all">
                <div className="p-4 sm:p-10 max-w-[1700px] mx-auto space-y-10 pb-40">
                    
                    {/* 🔱 SUMMARY MATRIX 🔱 */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                        
                        {/* PROFILE CARD */}
                        <div className="lg:col-span-4 space-y-8">
                            <Card className="bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[3rem] shadow-2xl border-b-[20px] overflow-hidden relative group">
                                <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:rotate-12 transition-transform [transition-duration:2s]"><Zap className="w-40 h-40 text-[#FF8C00]" /></div>
                                <CardContent className="p-8 sm:p-12 space-y-10 relative z-10">
                                    <div className="space-y-8 text-left">
                                        <ProfileNode icon={Smartphone} label="SIGNAL LINE" value={client.phone1} color="text-blue-500" subValue="Primary Mobile Node" />
                                        <ProfileNode icon={MessageCircle} label="WHATSAPP PROTOCOL" value={client.whatsappStatus || 'N/A'} color="text-green-500" subValue="Broadcast Opted-in" />
                                        <ProfileNode icon={Mail} label="EMAIL IDENTITY" value={client.email || 'NO_SIGNAL'} color="text-[#e91e63]" subValue="Marketing Archive" />
                                        <ProfileNode icon={MapPin} label="LOCATION COORDINATES" value={client.city || 'GLOBAL NODE'} color="text-red-500" subValue={client.address || 'Direct Hub Access'} />
                                    </div>
                                    
                                    <div className="pt-8 border-t-4 border-black/5 space-y-6">
                                        <div className="flex flex-wrap gap-2 justify-center sm:justify-start">
                                            {(client.tags || []).map((tag: string) => (
                                                <Badge key={tag} className="bg-black dark:bg-white dark:text-black text-white font-black text-[9px] uppercase tracking-widest px-4 h-7 rounded-xl border-none shadow-lg transform hover:scale-105 transition-all">{tag}</Badge>
                                            ))}
                                            <Badge variant="outline" className="border-4 border-dashed border-black/10 text-gray-400 font-black text-[9px] h-7 px-4 rounded-xl cursor-pointer">+ ADD TAG</Badge>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card className="bg-black text-white border-4 border-black rounded-[3rem] p-10 shadow-2xl border-b-[20px] border-blue-900 relative overflow-hidden group">
                                <div className="absolute -top-4 -right-4 opacity-10 group-hover:rotate-12 transition-transform duration-1000"><Star className="w-32 h-32" /></div>
                                <div className="space-y-8 relative z-10">
                                    <div className="flex justify-between items-center">
                                        <h3 className="text-xl font-black italic uppercase tracking-widest leading-none">Intelligence Score</h3>
                                        <Badge className="bg-blue-600 text-white border-none font-black text-[10px] px-4 h-7 shadow-lg">{healthStatus}</Badge>
                                    </div>
                                    <div className="flex items-center gap-8">
                                        <div className="relative w-24 h-24 sm:w-32 sm:h-32 flex items-center justify-center shrink-0">
                                            <svg className="w-full h-full transform -rotate-90">
                                                <circle cx="50%" cy="50%" r="45%" className="stroke-white/5 fill-none" strokeWidth="12" />
                                                <circle cx="50%" cy="50%" r="45%" className="stroke-blue-600 fill-none transition-all [transition-duration:2s]" strokeWidth="12" strokeLinecap="round" strokeDasharray="283" strokeDashoffset={283 - (283 * (client.healthScore || 100)) / 100} />
                                            </svg>
                                            <span className="absolute text-3xl sm:text-4xl font-black italic">{client.healthScore || 100}%</span>
                                        </div>
                                        <div className="space-y-4">
                                            <p className="text-[9px] font-bold text-gray-500 uppercase tracking-widest leading-relaxed">Neural Health calculated based on recency, magnitude and visit frequency nodes.</p>
                                            <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div><span className="text-[8px] font-black uppercase text-green-500">POSITIVE SIGNAL</span></div>
                                        </div>
                                    </div>
                                </div>
                            </Card>
                        </div>

                        {/* ANALYTICS & TABS */}
                        <div className="lg:col-span-8 space-y-8">
                            
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
                                <MetricCard label="TOTAL VISITS" value={client.totalVisits || 1} icon={Clock} color="text-blue-500" />
                                <MetricCard label="LIFETIME VALUE" value={`₹${(client.lifetimeValue || 0).toLocaleString()}`} icon={IndianRupee} color="text-emerald-500" />
                                <MetricCard label="PENDING DUES" value={`₹${(client.pendingAmount || 0).toLocaleString()}`} icon={ShieldAlert} color="text-red-500" />
                                <MetricCard label="LOYALTY POINTS" value={client.loyaltyPoints || 0} icon={Star} color="text-[#FF8C00]" />
                            </div>

                            <Card className="bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[3rem] overflow-hidden shadow-2xl border-b-[20px] flex-1 flex flex-col">
                                <Tabs defaultValue="overview" className="flex-1 flex flex-col">
                                    <TabsList className="bg-black/5 border-b-4 border-black/5 p-4 sm:p-6 h-auto flex flex-wrap justify-start gap-4">
                                        {['Overview', 'Timeline', 'Bookings', 'Billing', 'Notes', 'Follow-up'].map(tab => (
                                            <TabsTrigger key={tab} value={tab.toLowerCase()} className="data-[state=active]:bg-black data-[state=active]:text-white font-black uppercase text-[10px] h-10 px-8 rounded-xl tracking-widest transition-all">
                                                {tab}
                                            </TabsTrigger>
                                        ))}
                                    </TabsList>

                                    <div className="flex-1 overflow-hidden p-6 sm:p-12">
                                        <TabsContent value="overview" className="m-0 space-y-12 animate-in fade-in duration-500">
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                                                <div className="space-y-6">
                                                    <h3 className="text-xl font-black italic uppercase text-foreground flex items-center gap-4"><Target className="w-6 h-6 text-blue-500" /> Operational Insights</h3>
                                                    <div className="space-y-4">
                                                        <InsightRow label="Favorite Service" value={client.favoriteService || 'NEURAL_DESIGN'} />
                                                        <InsightRow label="Preferred Master" value={client.favoriteStaff || 'PRAMOD PATIL'} />
                                                        <InsightRow label="Visit Frequency" value="High Pulse (Every 15 Days)" />
                                                        <InsightRow label="Last Transaction" value={`₹${(client.lastPaid || 0).toLocaleString()}`} />
                                                    </div>
                                                </div>
                                                <div className="space-y-6">
                                                    <h3 className="text-xl font-black italic uppercase text-foreground flex items-center gap-4"><History className="w-6 h-6 text-[#e91e63]" /> Historic Milestones</h3>
                                                    <div className="space-y-4">
                                                        <InsightRow label="First Induction" value={client.createdAt?.toDate ? new Date(client.createdAt.toDate()).toLocaleDateString() : 'N/A'} />
                                                        <InsightRow label="Last Node Access" value={client.lastVisit || 'N/A'} />
                                                        <InsightRow label="Referral Signal" value={client.referralCount || '0'} />
                                                        <InsightRow label="Total Settlement" value={`₹${(client.lifetimeValue || 0).toLocaleString()}`} />
                                                    </div>
                                                </div>
                                            </div>
                                            
                                            <div className="pt-8 border-t-4 border-black/5">
                                                <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
                                                    <div className="space-y-1">
                                                        <h4 className="text-xl font-black italic uppercase">Supreme Loyalty Node</h4>
                                                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Active Reward Points Logic</p>
                                                    </div>
                                                    <div className="flex items-center gap-6 bg-black/5 dark:bg-black/40 p-5 rounded-2xl border-2 border-black/5 shadow-inner">
                                                        <Star className="w-10 h-10 text-[#FF8C00] fill-current" />
                                                        <div>
                                                            <p className="text-4xl font-black italic text-foreground leading-none">{client.loyaltyPoints || 0}</p>
                                                            <p className="text-[8px] font-black text-blue-500 uppercase tracking-[0.4em] mt-1">AVAILABLE POINTS</p>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </TabsContent>

                                        <TabsContent value="timeline" className="m-0 space-y-8 animate-in slide-in-from-bottom-5 duration-500">
                                            {timeline && timeline.length > 0 ? (
                                                <div className="space-y-8 relative">
                                                    <div className="absolute left-6 top-0 bottom-0 w-1 bg-black/5 dark:bg-white/5 rounded-full"></div>
                                                    {timeline.map((event, idx) => (
                                                        <div key={event.id} className="relative pl-16 group">
                                                            <div className="absolute left-[20px] top-0 w-3 h-3 rounded-full bg-blue-600 border-4 border-white dark:border-[#161b22] shadow-xl group-hover:scale-150 transition-all z-10"></div>
                                                            <div className="bg-black/5 dark:bg-black/20 p-5 rounded-2xl border-2 border-transparent group-hover:border-blue-500/20 transition-all flex items-center justify-between gap-6">
                                                                <div className="space-y-1 overflow-hidden">
                                                                    <p className="text-[10px] font-black uppercase text-blue-500 tracking-widest">{event.type || 'PROTOCOL_EVENT'}</p>
                                                                    <h4 className="text-sm font-black italic uppercase text-foreground leading-tight truncate">{event.description}</h4>
                                                                    <div className="flex items-center gap-3 text-[9px] font-bold text-gray-500 uppercase italic">
                                                                        <Clock className="w-3 h-3"/> {new Date(event.createdAt?.toDate?.() || Date.now()).toLocaleTimeString()}
                                                                        <User className="w-3 h-3 ml-2"/> {event.staffName || 'System'}
                                                                    </div>
                                                                </div>
                                                                {event.amount && <span className="text-lg font-black italic text-emerald-600">₹{event.amount}</span>}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            ) : (
                                                <div className="py-20 text-center opacity-20 grayscale flex flex-col items-center gap-6">
                                                    <History className="w-16 h-16" />
                                                    <p className="text-xl font-black uppercase italic tracking-[0.4em]">Historical Log Clear</p>
                                                </div>
                                            )}
                                        </TabsContent>

                                        <TabsContent value="notes" className="m-0 space-y-10 animate-in slide-in-from-right-5 duration-500">
                                            <div className="space-y-4">
                                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-2">Broadcast Intelligence Note</Label>
                                                <div className="relative">
                                                    <Textarea 
                                                        placeholder="Enter specific client insights, preferences or mandatory instructions..." 
                                                        value={noteInput}
                                                        onChange={e => setNoteInput(e.target.value)}
                                                        className="min-h-[120px] bg-black/5 dark:bg-black/40 border-4 border-black rounded-[1.5rem] p-8 font-medium text-sm italic text-foreground focus-visible:ring-2 focus-visible:ring-blue-600 shadow-inner"
                                                    />
                                                    <Button disabled={isSavingNote || !noteInput.trim()} onClick={handleAddNote} className="absolute bottom-4 right-4 bg-blue-600 text-white font-black uppercase text-[10px] h-11 px-8 rounded-xl shadow-xl active:scale-95 transition-all">
                                                        {isSavingNote ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4 mr-2" />} ARCHIVE NOTE
                                                    </Button>
                                                </div>
                                            </div>

                                            <div className="grid gap-6">
                                                {notes?.map((n: any) => (
                                                    <div key={n.id} className="p-6 bg-white dark:bg-black/40 rounded-2xl border-2 border-black/5 shadow-md flex items-start justify-between group hover:border-[#e91e63]/20 transition-all">
                                                        <div className="space-y-3">
                                                            <p className="text-sm font-medium italic text-slate-600 dark:text-gray-300">"{n.text}"</p>
                                                            <div className="flex items-center gap-3 text-[9px] font-black uppercase text-gray-400">
                                                                <AtSign className="w-3 h-3 text-[#e91e63]"/> {n.staffName}
                                                                <Clock className="w-3 h-3 ml-2"/> {new Date(n.createdAt?.toDate?.() || Date.now()).toLocaleDateString()}
                                                            </div>
                                                        </div>
                                                        <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 className="w-4 h-4"/></Button>
                                                    </div>
                                                ))}
                                            </div>
                                        </TabsContent>
                                    </div>
                                </Tabs>
                            </Card>
                        </div>
                    </div>
                </div>
            </ScrollArea>
        </div>
    );
}

function ProfileNode({ icon: Icon, label, value, color, subValue }: any) {
    return (
        <div className="flex items-start gap-5 group">
            <div className={cn("p-3 rounded-2xl bg-black/5 dark:bg-white/5 border-2 border-transparent group-hover:border-black/10 transition-all shadow-inner shrink-0", color.replace('text-', 'bg-').concat('/10'))}>
                <Icon className={cn("w-5 h-5", color)} />
            </div>
            <div className="overflow-hidden">
                <p className="text-[10px] font-black uppercase text-gray-500 tracking-widest leading-none mb-1">{label}</p>
                <h4 className="text-base sm:text-lg font-black italic uppercase text-foreground leading-tight truncate">{value || 'NULL_SIGNAL'}</h4>
                <p className="text-[8px] font-bold text-gray-400 uppercase tracking-widest mt-1 truncate">{subValue}</p>
            </div>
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

function MetricCard({ label, value, icon: Icon, color }: any) {
    return (
        <Card className="bg-white dark:bg-[#161b22] border-4 border-black rounded-3xl p-6 shadow-xl group hover:border-[#e91e63] transition-all relative overflow-hidden border-b-8">
            <div className="absolute top-0 right-0 p-3 opacity-5 group-hover:opacity-10 transition-opacity"><Icon className="w-12 h-12" /></div>
            <div className="flex flex-col items-center text-center space-y-2 relative z-10">
                <Icon className={cn("w-6 h-6", color)} />
                <p className="text-[8px] font-black text-gray-500 uppercase tracking-widest">{label}</p>
                <h3 className="text-xl font-black italic text-foreground tracking-tighter">{value}</h3>
            </div>
        </Card>
    );
}

function InsightRow({ label, value }: any) {
    return (
        <div className="flex justify-between items-center group py-2 border-b border-black/5 dark:border-white/5 last:border-none">
            <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest group-hover:text-blue-500 transition-colors">{label}</span>
            <span className="text-xs font-black italic uppercase text-foreground">{value}</span>
        </div>
    );
}
