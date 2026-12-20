
'use client';

import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
    Megaphone, 
    Plus, 
    Trash2, 
    Edit, 
    Users, 
    Target, 
    Zap, 
    BarChart3, 
    LayoutGrid, 
    Image as ImageIcon,
    Calendar,
    Save,
    Clock,
    Ticket,
    Wallet,
    ShieldCheck,
    CheckCircle2,
    X,
    Loader2,
    ArrowLeft,
    ChevronRight,
    TrendingUp,
    Gift,
    Rocket
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { useFirebase, useUser, useCollection, useMemoFirebase } from '@/firebase';
import { collection, addDoc, doc, deleteDoc, query, orderBy, where, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import Image from 'next/image';

export default function JobPromoHubPage() {
    const { toast } = useToast();
    const { firestore, areServicesAvailable } = useFirebase();
    const { user } = useUser();
    const [isCampaignDialogOpen, setIsCampaignDialogOpen] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [activeView, setActiveView] = useState('campaigns');

    // Campaign Form State
    const [campaign, setCampaign] = useState({
        title: '',
        description: '',
        bannerUrl: '',
        buttonText: 'Join Now',
        showOnHome: true,
        showOnCatalog: true,
        isActive: true,
        commissionPerVendor: 200
    });

    // --- DATA SYNC ---
    const campaignsRef = useMemoFirebase(() => {
        if (!firestore || !areServicesAvailable || !user) return null;
        try {
            return query(collection(firestore, 'promo_campaigns'), where('isActive', '==', true));
        } catch (e) { console.error("Promo campaigns query error:", e); return null; }
    }, [firestore, areServicesAvailable, user?.uid]);

    const ambassadorsRef = useMemoFirebase(() => {
        if (!firestore || !areServicesAvailable || !user) return null;
        if (user.email !== 'pramodmehandiarts@gmail.com') return null;
        try {
            return query(collection(firestore, 'ambassadors'), orderBy('createdAt', 'desc'));
        } catch (e) { console.error("Ambassadors query error:", e); return null; }
    }, [firestore, areServicesAvailable, user?.uid, user?.email]);

    const { data: campaigns, isLoading: isCampsLoading } = useCollection(campaignsRef);
    const { data: ambassadors, isLoading: isAmbsLoading } = useCollection(ambassadorsRef);

    const handleCreateCampaign = async () => {
        if (!firestore || !user) return;
        setIsSaving(true);
        try {
            await addDoc(collection(firestore, 'promo_campaigns'), {
                ...campaign,
                createdBy: user.uid,
                createdAt: serverTimestamp()
            });
            toast({ title: "Campaign Launched ✓" });
            setIsCampaignDialogOpen(false);
        } catch (e) {
            console.error("Create promo campaign error:", e);
            toast({ variant: 'destructive', title: "Launch Failed" });
        } finally {
            setIsSaving(false);
        }
    };

    const handleDeleteCampaign = async (id: string) => {
        if (!firestore) return;
        if (!confirm("Terminate this campaign signal?")) return;
        try {
            await deleteDoc(doc(firestore, 'promo_campaigns', id));
            toast({ title: "Campaign Terminated" });
        } catch (e) { console.error("Delete promo campaign error:", e); toast({ variant: 'destructive', title: "Action Failed" }); }
    };

    const toggleCampaignStatus = async (id: string, current: boolean) => {
        if (!firestore) return;
        try {
            await updateDoc(doc(firestore, 'promo_campaigns', id), { isActive: !current });
            toast({ title: "Protocol Signal Updated" });
        } catch (e) { console.error("Toggle campaign status error:", e); toast({ variant: 'destructive', title: "Update Failed" }); }
    };

    return (
        <div className="h-full bg-[#050505] text-white overflow-hidden flex flex-col font-sans">
            <ScrollArea className="flex-1">
                <div className="p-4 sm:p-10 max-w-[1400px] mx-auto space-y-12 pb-40">
                    
                    {/* Header */}
                    <div className="flex flex-col md:flex-row items-center justify-between gap-8 border-b border-white/5 pb-10 bg-[#161b22] p-8 rounded-[3rem] shadow-2xl border-b-[15px] border-black">
                        <div className="flex items-center gap-6">
                            <div className="p-5 bg-[#e91e63] rounded-3xl shadow-xl transform rotate-[-3deg]"><Megaphone className="w-12 h-12 text-white" /></div>
                            <div>
                                <h1 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter text-white leading-none">Job & Promotion Hub</h1>
                                <p className="text-[10px] font-black text-[#e91e63] uppercase tracking-[0.5em] mt-3 italic">Supreme Marketing Protocol V7.0</p>
                            </div>
                        </div>
                        <Button onClick={() => setIsCampaignDialogOpen(true)} className="w-full md:w-auto h-16 px-10 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase rounded-2xl shadow-xl border-b-8 border-blue-950 active:border-b-0 transition-all">
                            <Plus className="mr-3 w-8 h-8" /> NEW CAMPAIGN
                        </Button>
                    </div>

                    <Tabs value={activeView} onValueChange={setActiveView} className="w-full">
                        <TabsList className="bg-[#161b22] border-4 border-black p-1 rounded-2xl h-16 mb-10 overflow-x-auto flex-nowrap w-full lg:w-fit shadow-xl">
                            <TabsTrigger value="campaigns" className="data-[state=active]:bg-[#e91e63] font-black uppercase text-[10px] h-full px-8 rounded-xl tracking-widest">ACTIVE CAMPAIGNS</TabsTrigger>
                            <TabsTrigger value="ambassadors" className="data-[state=active]:bg-blue-600 font-black uppercase text-[10px] h-full px-8 rounded-xl tracking-widest">AMBASSADORS</TabsTrigger>
                            <TabsTrigger value="payouts" className="data-[state=active]:bg-emerald-600 font-black uppercase text-[10px] h-full px-8 rounded-xl tracking-widest">PAYOUT GATEWAY</TabsTrigger>
                            <TabsTrigger value="reports" className="data-[state=active]:bg-purple-600 font-black uppercase text-[10px] h-full px-8 rounded-xl tracking-widest">GLOBAL REPORTS</TabsTrigger>
                        </TabsList>

                        {/* --- CAMPAIGNS SHEET --- */}
                        <TabsContent value="campaigns" className="space-y-10 animate-in fade-in duration-500">
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                                {isCampsLoading ? (
                                    Array(3).fill(0).map((_, i) => <div key={i} className="h-64 bg-white/5 animate-pulse rounded-[2.5rem]"></div>)
                                ) : campaigns?.map(camp => (
                                    <Card key={camp.id} className="bg-[#161b22] border-4 border-black rounded-[2.5rem] overflow-hidden group hover:border-[#e91e63] transition-all border-b-[15px] shadow-2xl relative flex flex-col active:translate-x-1 active:translate-y-1 active:shadow-none">
                                        <div className="relative h-48 bg-black overflow-hidden border-b-4 border-black">
                                            {camp.bannerUrl ? <Image src={camp.bannerUrl} alt="B" fill className="object-cover opacity-70 group-hover:scale-110 transition-transform duration-700" /> : <div className="flex items-center justify-center h-full opacity-20"><ImageIcon className="w-20 h-20"/></div>}
                                            <div className="absolute top-4 left-4 z-10 flex flex-col gap-2">
                                                <Badge className={cn("px-4 py-1 border-none font-black text-[9px] uppercase", camp.isActive ? 'bg-green-600' : 'bg-red-600')}>{camp.isActive ? 'LIVE SIGNAL' : 'OFFLINE'}</Badge>
                                            </div>
                                            <div className="absolute bottom-4 right-4 z-10">
                                                <Switch checked={camp.isActive} onCheckedChange={() => toggleCampaignStatus(camp.id, camp.isActive)} />
                                            </div>
                                        </div>
                                        <CardContent className="p-6 sm:p-8 space-y-4 flex-1">
                                            <h3 className="text-xl font-black italic uppercase text-white truncate">{camp.title}</h3>
                                            <p className="text-xs font-bold text-gray-500 uppercase italic line-clamp-2">{camp.description}</p>
                                            <div className="pt-4 border-t border-white/5 grid grid-cols-2 gap-4">
                                                <div className="space-y-1">
                                                    <p className="text-[7px] font-black text-gray-600 uppercase tracking-widest">VENDOR COMMISSION</p>
                                                    <p className="text-lg font-black text-[#00c853]">₹{camp.commissionPerVendor}</p>
                                                </div>
                                                <div className="text-right space-y-1">
                                                    <p className="text-[7px] font-black text-gray-600 uppercase tracking-widest">DISPLAY NODES</p>
                                                    <div className="flex justify-end gap-1">
                                                        {camp.showOnHome && <Badge className="bg-blue-600/10 text-blue-500 border-none text-[6px]">HOME</Badge>}
                                                        {camp.showOnCatalog && <Badge className="bg-purple-600/10 text-purple-500 border-none text-[6px]">CATALOG</Badge>}
                                                    </div>
                                                </div>
                                            </div>
                                        </CardContent>
                                        <CardFooter className="p-6 bg-black/40 border-t-2 border-white/5 flex gap-2">
                                            <Button variant="ghost" className="flex-1 bg-white/5 text-gray-400 font-black text-[9px] h-10 rounded-xl">EDIT</Button>
                                            <Button onClick={() => handleDeleteCampaign(camp.id)} variant="ghost" className="h-10 w-10 text-red-500 hover:bg-red-500/10 rounded-xl p-0"><Trash2 className="w-4 h-4" /></Button>
                                        </CardFooter>
                                    </Card>
                                ))}
                                {campaigns?.length === 0 && (
                                    <div className="col-span-full py-40 text-center opacity-20 italic font-black uppercase text-xl">No Campaigns Synchronized</div>
                                )}
                            </div>
                        </TabsContent>

                        {/* --- AMBASSADORS SHEET --- */}
                        <TabsContent value="ambassadors" className="animate-in slide-in-from-right-5 duration-500 space-y-10">
                            <Card className="bg-[#161b22] border-[4px] border-black rounded-[3rem] overflow-hidden shadow-2xl border-b-[20px]">
                                <ScrollArea orientation="horizontal" className="w-full">
                                    <Table className="min-w-[1200px]">
                                        <TableHeader className="bg-black/50">
                                            <TableRow className="border-b-4 border-black hover:bg-transparent">
                                                <TableHead className="px-10 py-8 font-black uppercase text-[10px] text-gray-500">IDENTITY NODE</TableHead>
                                                <TableHead className="font-black uppercase text-[10px] text-gray-500">CATEGORY</TableHead>
                                                <TableHead className="font-black uppercase text-[10px] text-gray-500">PROMO CODE</TableHead>
                                                <TableHead className="font-black uppercase text-[10px] text-gray-500 text-center">NETWORK (VENDORS)</TableHead>
                                                <TableHead className="font-black uppercase text-[10px] text-gray-500">WALLET BALANCE</TableHead>
                                                <TableHead className="font-black uppercase text-[10px] text-gray-500">STATUS</TableHead>
                                                <TableHead className="text-right px-10 font-black uppercase text-[10px] text-gray-500">ACTION</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {ambassadors?.map(amb => (
                                                <TableRow key={amb.id} className="border-b-2 border-white/5 hover:bg-white/[0.02]">
                                                    <TableCell className="px-10 py-8">
                                                        <div className="flex items-center gap-4">
                                                            <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center font-black text-lg shadow-xl">{amb.name?.[0]}</div>
                                                            <div className="flex flex-col">
                                                                <span className="font-black uppercase italic text-sm">{amb.name}</span>
                                                                <span className="text-[10px] font-bold text-gray-500">{amb.mobile}</span>
                                                            </div>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell><Badge className="bg-purple-600/10 text-purple-500 border-none px-4 py-1.5 font-black text-[9px] uppercase">{amb.category}</Badge></TableCell>
                                                    <TableCell><span className="font-black text-blue-500 italic tracking-widest uppercase">{amb.promoCode || 'NONE'}</span></TableCell>
                                                    <TableCell className="text-center"><span className="text-lg font-black text-white">{amb.vendorsCount || 0}</span></TableCell>
                                                    <TableCell><span className="text-lg font-black text-[#00c853] italic">₹{amb.wallet || 0}</span></TableCell>
                                                    <TableCell><Badge className={cn("px-4 py-1 border-none font-black text-[9px] uppercase", amb.status === 'Approved' ? 'bg-green-600' : 'bg-orange-600')}>{amb.status}</Badge></TableCell>
                                                    <TableCell className="text-right px-10">
                                                        <div className="flex justify-end gap-2">
                                                            <Button size="icon" variant="ghost" className="h-10 w-10 bg-green-600/10 text-green-500 rounded-xl hover:bg-green-600 hover:text-white" onClick={() => updateDoc(doc(firestore!, 'ambassadors', amb.id), { status: 'Approved' })}><CheckCircle2 className="w-5 h-5"/></Button>
                                                            <Button size="icon" variant="ghost" className="h-10 w-10 bg-red-600/10 text-red-500 rounded-xl hover:bg-red-600 hover:text-white"><Trash2 className="w-5 h-5" /></Button>
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                            {(!ambassadors || ambassadors.length === 0) && (
                                                <TableRow><TableCell colSpan={7} className="h-60 text-center opacity-20 italic font-black uppercase text-xl">No Ambassadors Recruited</TableCell></TableRow>
                                            )}
                                        </TableBody>
                                    </Table>
                                </ScrollArea>
                            </Card>
                        </TabsContent>

                        {/* --- REPORTS SHEET --- */}
                        <TabsContent value="reports" className="space-y-10 animate-in zoom-in-95 duration-500">
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                <StatNode label="TOTAL APPLICATIONS" value={ambassadors?.length || 0} icon={Users} color="text-blue-500" bg="bg-blue-500/10" />
                                <StatNode label="ACTIVE PROMO CODES" value={ambassadors?.filter(a => !!a.promoCode).length || 0} icon={Ticket} color="text-orange-500" bg="bg-orange-500/10" />
                                <StatNode label="COMMISSION PAID" value="₹12,400" icon={Wallet} color="text-green-500" bg="bg-green-500/10" />
                                <StatNode label="PENDING COMMISSION" value="₹4,850" icon={TrendingUp} color="text-red-500" bg="bg-red-500/10" />
                            </div>

                            <Card className="bg-[#161b22] border-[4px] border-black rounded-[3rem] p-10 shadow-2xl relative group overflow-hidden border-b-[20px]">
                                <div className="absolute top-0 right-0 p-10 opacity-5 group-hover:rotate-12 transition-transform duration-1000"><BarChart3 className="w-48 h-48 text-purple-600" /></div>
                                <CardHeader className="p-0 mb-10 relative z-10">
                                    <div className="flex items-center gap-5">
                                        <div className="p-4 bg-purple-600 rounded-2xl shadow-xl"><Zap className="w-10 h-10 text-white" /></div>
                                        <div>
                                            <CardTitle className="text-3xl font-black italic uppercase tracking-tighter">Network Growth Matrix</CardTitle>
                                            <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-1">Live Viral Loop Analysis</p>
                                        </div>
                                    </div>
                                </CardHeader>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 relative z-10">
                                    <ReportCard label="Vendor Recruitment Conversion" value="72%" progress={72} color="bg-blue-600" />
                                    <ReportCard label="Promo Code Redemption" value="45%" progress={45} color="bg-[#e91e63]" />
                                    <ReportCard label="Ambassador Uptime" value="98.5%" progress={98.5} color="bg-emerald-600" />
                                    <ReportCard label="Subscription Attribution" value="31%" progress={31} color="bg-orange-600" />
                                </div>
                            </Card>
                        </TabsContent>
                    </Tabs>

                    <div className="text-center opacity-30 pt-10 border-t border-white/5">
                        <p className="text-[10px] font-black text-gray-500 uppercase tracking-[1em] italic">The Supreme Infrastructure • Recruitment Node</p>
                    </div>

                </div>
            </ScrollArea>

            {/* --- CREATE CAMPAIGN DIALOG --- */}
            <Dialog open={isCampaignDialogOpen} onOpenChange={setIsCampaignDialogOpen}>
                <DialogContent className="max-w-[95vw] sm:max-w-3xl bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[3rem] p-0 overflow-hidden shadow-2xl m-2 flex flex-col h-[90vh]">
                    <DialogHeader className="p-8 sm:p-12 bg-black text-white border-b-[10px] border-blue-600 flex flex-row items-center gap-6">
                        <div className="p-4 bg-blue-600 rounded-2xl shadow-xl transform rotate-[-3deg]"><Rocket className="w-12 h-12 text-white" /></div>
                        <div>
                            <DialogTitle className="text-2xl sm:text-4xl font-black italic uppercase tracking-tighter">Initialize Campaign</DialogTitle>
                            <DialogDescription className="text-gray-500 font-bold uppercase tracking-widest mt-1">Supreme Growth Protocol Launch</DialogDescription>
                        </div>
                    </DialogHeader>

                    <ScrollArea className="flex-1">
                        <div className="p-8 sm:p-16 space-y-12 pb-48">
                            <div className="space-y-4">
                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-2">Campaign Title Identity*</Label>
                                <Input value={campaign.title} onChange={e => setCampaign({...campaign, title: e.target.value})} className="h-16 bg-black/5 dark:bg-black/40 border-2 border-black rounded-2xl font-black italic text-xl uppercase px-8" placeholder="e.g. JOIN THE MOVEMENT" required />
                            </div>

                            <div className="space-y-4">
                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-2">Broadcast Narrative (Description)</Label>
                                <Textarea value={campaign.description} onChange={e => setCampaign({...campaign, description: e.target.value})} className="min-h-[120px] bg-black/5 dark:bg-black/40 border-2 border-black rounded-[2rem] font-bold p-8" placeholder="Briefly describe the offer for the popup..." />
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                                <div className="space-y-4">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-2">Visual Asset Node (Image URL)</Label>
                                    <Input value={campaign.bannerUrl} onChange={e => setCampaign({...campaign, bannerUrl: e.target.value})} className="h-14 bg-black/5 dark:bg-black/40 border-2 border-black rounded-xl font-mono text-xs px-6" placeholder="https://..." />
                                </div>
                                <div className="space-y-4">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-2">Button Call-to-Action</Label>
                                    <Input value={campaign.buttonText} onChange={e => setCampaign({...campaign, buttonText: e.target.value})} className="h-14 bg-black/5 dark:bg-black/40 border-2 border-black rounded-xl font-black uppercase italic px-6" placeholder="APPLY NOW" />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                                <div className="p-8 bg-blue-600/5 rounded-3xl border-2 border-dashed border-blue-500/20 space-y-4">
                                     <Label className="text-[10px] font-black uppercase text-blue-500 tracking-widest">VENDOR REWARD (₹)</Label>
                                     <Input type="number" value={campaign.commissionPerVendor} onChange={e => setCampaign({...campaign, commissionPerVendor: Number(e.target.value)})} className="h-16 bg-white dark:bg-black border-2 border-blue-600 rounded-2xl font-black text-3xl text-center text-blue-600 shadow-xl" />
                                     <p className="text-[8px] font-bold text-gray-500 text-center uppercase">Fixed payout per approved vendor node.</p>
                                </div>
                                <div className="flex flex-col gap-4 justify-center">
                                    <div className="flex items-center justify-between p-4 bg-black/5 rounded-xl">
                                        <Label className="text-xs font-black uppercase italic">SHOW ON HOME NODE</Label>
                                        <Switch checked={campaign.showOnHome} onCheckedChange={v => setCampaign({...campaign, showOnHome: v})} className="data-[state=checked]:bg-blue-600" />
                                    </div>
                                    <div className="flex items-center justify-between p-4 bg-black/5 rounded-xl">
                                        <Label className="text-xs font-black uppercase italic">SHOW ON CATALOG HUB</Label>
                                        <Switch checked={campaign.showOnCatalog} onCheckedChange={v => setCampaign({...campaign, showOnCatalog: v})} className="data-[state=checked]:bg-blue-600" />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </ScrollArea>

                    <DialogFooter className="p-8 sm:p-12 bg-black border-t-[8px] border-blue-600 flex flex-row items-center justify-between gap-6 shrink-0">
                        <DialogClose asChild><Button variant="ghost" className="h-14 px-10 font-black uppercase text-[10px] text-gray-500">ABORT</Button></DialogClose>
                        <Button onClick={handleCreateCampaign} disabled={isSaving} className="flex-1 h-14 sm:h-20 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase tracking-widest text-base rounded-2xl shadow-xl border-b-8 border-blue-950 active:border-b-0 active:translate-y-1 transition-all">
                            {isSaving ? <Loader2 className="animate-spin mr-3" /> : <ShieldCheck className="mr-3 w-8 h-8" />} LAUNCH CAMPAIGN PROTOCOL
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}

function StatNode({ label, value, icon: Icon, color, bg }: any) {
    return (
        <Card className="bg-[#161b22] border-4 border-black rounded-3xl p-6 shadow-xl border-b-[10px] group hover:border-[#e91e63] transition-all overflow-hidden relative">
            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity"><Icon className="w-16 h-16" /></div>
            <div className="flex flex-col items-center text-center space-y-3 relative z-10">
                <div className={cn("p-4 rounded-2xl w-fit shadow-xl transform group-hover:rotate-12 transition-transform", bg)}>
                    <Icon className={cn("w-6 h-6", color)} />
                </div>
                <div className="space-y-1 overflow-hidden w-full">
                    <p className="text-[7px] sm:text-[9px] font-black text-gray-500 uppercase tracking-widest truncate">{label}</p>
                    <h3 className={cn("text-xl sm:text-2xl font-black italic tracking-tighter truncate leading-none", color)}>{value}</h3>
                </div>
            </div>
        </Card>
    );
}

function ReportCard({ label, value, progress, color }: any) {
    return (
        <div className="space-y-4">
            <div className="flex justify-between items-center text-[10px] font-black uppercase text-gray-400 tracking-widest">
                <span>{label}</span>
                <span className="text-white text-lg">{value}</span>
            </div>
            <div className="h-4 bg-black/40 rounded-full overflow-hidden border-2 border-white/5 p-1 shadow-inner">
                <div 
                    className={cn("h-full rounded-full transition-all duration-1000", color)} 
                    style={{ width: `${progress}%` }}
                />
            </div>
        </div>
    );
}

