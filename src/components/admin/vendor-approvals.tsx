'use client';

import React, { useState, useMemo } from 'react';
import { 
    UserCheck, 
    Zap, 
    Gem, 
    Building2, 
    Clock, 
    CheckCircle2, 
    XCircle, 
    Search, 
    Download, 
    Eye, 
    ArrowUpRight, 
    ArrowDownRight,
    ShieldCheck, 
    FileText, 
    Smartphone, 
    Mail, 
    MapPin, 
    Calendar, 
    ChevronRight, 
    X, 
    AlertCircle, 
    Fingerprint, 
    CreditCard,
    Layers,
    Store,
    UserPlus,
    Loader2,
    Trash2
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { 
    Select, 
    SelectContent, 
    SelectItem, 
    SelectTrigger, 
    SelectValue 
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy, limit, doc, updateDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { syncVendorProfileClient } from '@/lib/referral-client';

/**
 * 🔱 VENDOR APPROVALS HUB - V16.3 LIVE 🔱
 * Synchronized with Firestore for Real-Time Request Management.
 */
export function VendorApprovals() {
    const { firestore, auth, areServicesAvailable } = useFirebase();
    const { toast } = useToast();
    const [selectedRequest, setSelectedRequest] = useState<any>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [isActionLoading, setIsActionLoading] = useState(false);

    // --- 🔱 LIVE DATA NODES 🔱 ---
    const requestsRef = useMemoFirebase(() => {
        if (!firestore || !areServicesAvailable) return null;
        // Fetching from 'users' where status might be 'pending' or a dedicated 'vendor_requests' collection
        // For this architecture, we'll use 'vendor_requests' as the primary intake node
        return query(collection(firestore, 'vendor_requests'), orderBy('createdAt', 'desc'), limit(100));
    }, [firestore, areServicesAvailable]);

    const { data: requests, isLoading } = useCollection(requestsRef);

    // --- 🔱 FILTER LOGIC 🔱 ---
    const filteredRequests = useMemo(() => {
        if (!requests) return [];
        return requests.filter(r => 
            (r.businessName?.toLowerCase() || '').includes(searchQuery.toLowerCase()) ||
            (r.email?.toLowerCase() || '').includes(searchQuery.toLowerCase())
        );
    }, [requests, searchQuery]);

    const stats = useMemo(() => {
        if (!requests) return { total: 0, new: 0, upgrades: 0, pending: 0, approved: 0 };
        return {
            total: requests.length,
            new: requests.filter(r => r.type === 'New Vendor').length,
            upgrades: requests.filter(r => r.type === 'Plan Upgrade').length,
            pending: requests.filter(r => r.status === 'Pending').length,
            approved: requests.filter(r => r.status === 'Approved').length,
        };
    }, [requests]);

    // --- 🔱 MASTER ACTIONS 🔱 ---
    const handleDecision = async (id: string, decision: 'Approved' | 'Rejected') => {
        if (!firestore) return;
        setIsActionLoading(true);
        try {
            const requestRef = doc(firestore, 'vendor_requests', id);
            await updateDoc(requestRef, {
                status: decision,
                processedAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            });

            // Auto-sync vendor verification status to Agent Website if referral ID exists
            const reqRecord = requests?.find((r: any) => r.id === id) || selectedRequest;
            let referralId = reqRecord?.agentReferralId || reqRecord?.referralId || '';
            const linkedVendorUid = reqRecord?.userId || reqRecord?.vendorId || id;
            let linkedUserData: any = null;

            if (linkedVendorUid) {
                try {
                    const userSnap = await getDoc(doc(firestore, 'users', linkedVendorUid));
                    if (userSnap.exists()) {
                        linkedUserData = userSnap.data();
                        if (!referralId) {
                            referralId = linkedUserData?.agentReferralId || linkedUserData?.referralId || '';
                        }
                    }
                } catch (lookupErr) {
                    console.error('Linked vendor lookup skipped:', lookupErr);
                }
            }

            if (referralId && auth?.currentUser) {
                const isVerified = decision === 'Approved';
                await syncVendorProfileClient(auth.currentUser, {
                    externalVendorId: linkedVendorUid,
                    referralId,
                    eventType: isVerified ? 'vendor_verified' : 'vendor_status_changed',
                    vendorName: linkedUserData?.businessDetails?.ownerName || linkedUserData?.displayName || reqRecord?.ownerName || reqRecord?.businessName || '',
                    shopName: linkedUserData?.businessDetails?.name || reqRecord?.businessName || '',
                    mobile: linkedUserData?.businessDetails?.phone || linkedUserData?.phoneNumber || reqRecord?.phone || '',
                    email: linkedUserData?.email || reqRecord?.email || '',
                    category: linkedUserData?.businessDetails?.businessType || reqRecord?.category || '',
                    address: linkedUserData?.businessDetails?.address || reqRecord?.location || '',
                    city: linkedUserData?.businessDetails?.city || '',
                    state: linkedUserData?.businessDetails?.state || '',
                    pincode: linkedUserData?.businessDetails?.pincode || '',
                    verificationStatus: isVerified ? 'Verified' : 'Rejected',
                    status: isVerified ? 'Verified' : 'Rejected',
                });
            }
            
            toast({ 
                title: `PROTOCOL ${decision.toUpperCase()} ✓`, 
                description: `Vendor request ${id} has been ${decision.toLowerCase()}.` 
            });
            
            if (selectedRequest?.id === id) {
                setSelectedRequest(null);
            }
        } catch (e) {
            console.error("Vendor approval decision error:", e);
            toast({ variant: 'destructive', title: "Action Failed", description: "Signal sync interrupted." });
        } finally {
            setIsActionLoading(false);
        }
    };

    return (
        <div className="h-full bg-slate-50 dark:bg-[#050505] text-foreground flex flex-col overflow-hidden animate-in fade-in duration-700 text-left transition-colors duration-500">
            <header className="p-6 sm:p-10 bg-white dark:bg-[#0d1117] border-b-[6px] border-black flex flex-col md:flex-row items-center justify-between gap-6 shrink-0 relative overflow-hidden shadow-xl">
                <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none"><UserCheck className="w-48 h-48 text-blue-500" /></div>
                <div className="flex items-center gap-6 relative z-10">
                    <div className="p-4 bg-blue-600 rounded-[1.5rem] shadow-2xl transform rotate-[-3deg] border-2 border-white/20">
                        <UserCheck className="w-10 h-10 text-white" />
                    </div>
                    <div className="text-left">
                        <h1 className="text-2xl sm:text-5xl font-black italic uppercase tracking-tighter text-foreground leading-none">Vendor Approvals</h1>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-2">Neural Intake Control • Real-Time Matrix</p>
                    </div>
                </div>
                <div className="flex items-center gap-4 relative z-10">
                    <Badge className="bg-emerald-600 text-white border-none font-black text-[9px] px-6 h-8 rounded-xl shadow-lg animate-pulse uppercase tracking-widest">Neural Sync Active ✓</Badge>
                </div>
            </header>

            <ScrollArea className="flex-1 bg-[#f0f2f5] dark:bg-[#050505]">
                <div className="p-6 sm:p-10 space-y-10 pb-40 max-w-[1700px] mx-auto">
                    
                    {/* 🔱 STATS BAR 🔱 */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 sm:gap-6">
                        <MiniStatNode label="TOTAL REQUESTS" value={isLoading ? "..." : stats.total} icon={Layers} color="text-orange-500" bg="bg-orange-500/10" />
                        <MiniStatNode label="NEW VENDORS" value={isLoading ? "..." : stats.new} icon={UserPlus} color="text-blue-500" bg="bg-blue-500/10" />
                        <MiniStatNode label="PLAN UPGRADES" value={isLoading ? "..." : stats.upgrades} icon={Zap} color="text-purple-500" bg="bg-purple-500/10" />
                        <MiniStatNode label="PENDING NODES" value={isLoading ? "..." : stats.pending} icon={Clock} color="text-red-500" bg="bg-red-500/10" />
                        <MiniStatNode label="APPROVED SYNC" value={isLoading ? "..." : stats.approved} icon={CheckCircle2} color="text-emerald-500" bg="bg-emerald-500/10" />
                        <Card className="bg-white dark:bg-[#161b22] border-none rounded-2xl p-4 flex flex-col items-center justify-center text-center shadow-lg border-b-4 border-black">
                            <RefreshCw className={cn("w-6 h-6 text-blue-500 mb-2", isLoading && "animate-spin")} />
                            <span className="text-[7px] font-black uppercase text-gray-500">Auto Refresh On</span>
                        </Card>
                    </div>

                    <div className="grid grid-cols-1 xl:grid-cols-12 gap-10 items-start">
                        {/* 🔱 REQUEST LIST 🔱 */}
                        <div className="xl:col-span-8 space-y-8">
                            <Card className="bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[3rem] overflow-hidden border-b-[20px] shadow-2xl">
                                <div className="p-6 border-b-4 border-black/5 bg-black/[0.02] flex items-center justify-between">
                                    <div className="relative w-full max-w-md group">
                                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 group-focus-within:text-blue-600 transition-colors" />
                                        <Input 
                                            placeholder="Search by Business Name or Email..." 
                                            value={searchQuery}
                                            onChange={e => setSearchQuery(e.target.value)}
                                            className="h-12 pl-12 bg-black/5 dark:bg-black/40 border-none rounded-xl font-bold text-xs uppercase"
                                        />
                                    </div>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left">
                                        <thead className="bg-black text-white">
                                            <tr>
                                                <th className="px-8 py-6 font-black uppercase text-[10px] tracking-widest italic">VENDOR IDENTITY</th>
                                                <th className="px-8 py-6 font-black uppercase text-[10px] tracking-widest">REQUEST TYPE</th>
                                                <th className="px-8 py-6 font-black uppercase text-[10px] tracking-widest">TIER REQUEST</th>
                                                <th className="px-8 py-6 font-black uppercase text-[10px] tracking-widest">PROTOCOL STATUS</th>
                                                <th className="px-8 py-6 font-black uppercase text-[10px] tracking-widest text-right">MASTER VIEW</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y-2 divide-black/5">
                                            {isLoading ? (
                                                <tr><td colSpan={5} className="py-20 text-center"><Loader2 className="animate-spin mx-auto w-12 h-12 text-blue-600" /></td></tr>
                                            ) : filteredRequests.map((req) => (
                                                <tr key={req.id} onClick={() => setSelectedRequest(req)} className={cn("hover:bg-blue-50/50 dark:hover:bg-white/[0.02] cursor-pointer transition-all group", selectedRequest?.id === req.id && "bg-blue-50 dark:bg-blue-900/10")}>
                                                    <td className="px-8 py-8">
                                                        <div className="flex items-center gap-4">
                                                            <div className="w-14 h-14 rounded-2xl flex items-center justify-center shadow-xl border-2 border-black/10 bg-white overflow-hidden shrink-0">
                                                                {req.logoUrl ? <img src={req.logoUrl} className="object-contain p-2" /> : <Store className="w-6 h-6 text-slate-300" />}
                                                            </div>
                                                            <div className="flex flex-col overflow-hidden">
                                                                <span className="text-base font-black uppercase italic text-foreground leading-none truncate">{req.businessName || 'NEW_NODE'}</span>
                                                                <span className="text-[9px] text-gray-500 font-bold uppercase mt-1.5 truncate">{req.email}</span>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-8 py-8">
                                                        <Badge className={cn("px-4 h-6 font-black text-[8px] uppercase border-none shadow-md", req.type === 'Plan Upgrade' ? 'bg-purple-600 text-white' : 'bg-blue-600 text-white')}>
                                                            {req.type || 'NEW VENDOR'}
                                                        </Badge>
                                                    </td>
                                                    <td className="px-8 py-8">
                                                        <div className="flex items-center gap-2">
                                                            <Gem className="w-3.5 h-3.5 text-yellow-500" />
                                                            <span className="text-xs font-black italic uppercase text-foreground">{req.requestedPlan || 'BASIC'}</span>
                                                        </div>
                                                    </td>
                                                    <td className="px-8 py-8">
                                                        <Badge className={cn(
                                                            "px-4 h-6 font-black text-[8px] uppercase border-none shadow-md",
                                                            req.status === 'Pending' ? 'bg-orange-500 text-white animate-pulse' : 
                                                            req.status === 'Approved' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'
                                                        )}>{req.status}</Badge>
                                                    </td>
                                                    <td className="px-8 py-8 text-right">
                                                        <Button size="icon" variant="ghost" className="h-10 w-10 bg-black/5 dark:bg-white/5 rounded-xl hover:bg-blue-600 hover:text-white transition-all"><ChevronRight className="w-5 h-5"/></Button>
                                                    </td>
                                                </tr>
                                            ))}
                                            {!isLoading && filteredRequests.length === 0 && (
                                                <tr><td colSpan={5} className="py-40 text-center opacity-30 italic font-black uppercase text-xl">Registry Node Clear</td></tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </Card>
                        </div>

                        {/* 🔱 DOSSIER DETAIL PANEL 🔱 */}
                        <div className="xl:col-span-4 h-fit sticky top-10">
                            <Card className="bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[3rem] overflow-hidden shadow-2xl border-b-[30px] border-black text-left flex flex-col transition-all duration-500">
                                <CardHeader className="bg-black text-white p-8 border-b-[8px] border-blue-600 flex flex-row items-center justify-between">
                                    <div className="space-y-1">
                                        <CardTitle className="text-2xl font-black italic uppercase tracking-tighter">Decision Hub</CardTitle>
                                        <p className="text-[9px] font-bold text-gray-500 uppercase tracking-widest">Identity Audit V12.0</p>
                                    </div>
                                    {selectedRequest && <X className="w-6 h-6 text-gray-500 cursor-pointer hover:text-white transition-colors" onClick={() => setSelectedRequest(null)} />}
                                </CardHeader>
                                
                                {selectedRequest ? (
                                    <>
                                        <div className="p-8 sm:p-10 space-y-10">
                                            <div className="flex items-center gap-6 pb-8 border-b-2 border-black/5">
                                                <div className="w-20 h-20 rounded-[1.5rem] bg-blue-600 flex items-center justify-center shadow-2xl border-4 border-white shrink-0 group overflow-hidden">
                                                    {selectedRequest.logoUrl ? <img src={selectedRequest.logoUrl} className="object-contain p-2" /> : <Store className="w-10 h-10 text-white" />}
                                                </div>
                                                <div className="space-y-2 flex-1 overflow-hidden">
                                                    <h3 className="text-2xl font-black italic uppercase text-foreground leading-none truncate">{selectedRequest.businessName}</h3>
                                                    <div className="flex flex-col gap-1">
                                                        <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2"><Mail className="w-3 h-3 text-blue-500"/> {selectedRequest.email}</span>
                                                        <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2"><Smartphone className="w-3 h-3 text-emerald-500"/> {selectedRequest.phone || '91XXXXXXXX'}</span>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="space-y-6">
                                                <DossierRow label="Protocol ID" value={selectedRequest.id.toUpperCase()} icon={Fingerprint} />
                                                <DossierRow label="Ingested On" value={selectedRequest.createdAt?.toDate ? new Date(selectedRequest.createdAt.toDate()).toLocaleDateString() : 'REALTIME'} icon={Calendar} />
                                                <DossierRow label="Requested Tier" value={selectedRequest.requestedPlan} icon={Gem} color="text-yellow-600" />
                                                <DossierRow label="Location Hub" value={selectedRequest.location || 'GLOBAL'} icon={MapPin} color="text-red-500" />
                                                
                                                <div className="space-y-3 pt-6 border-t-2 border-black/5">
                                                    <Label className="text-[10px] font-black uppercase text-gray-400 tracking-widest ml-1 flex items-center gap-2"><FileText className="w-3 h-3"/> MISSION CONTEXT</Label>
                                                    <p className="text-[11px] font-medium italic text-slate-600 dark:text-gray-400 leading-relaxed bg-black/5 dark:bg-black/40 p-6 rounded-2xl border-2 border-black/5 shadow-inner">
                                                        "{selectedRequest.notes || 'Requesting authorized entry to the Supreme Hub ecosystem for business synchronization and neural asset management.'}"
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        <CardFooter className="p-8 pt-0 flex flex-col sm:flex-row gap-4">
                                            <Button 
                                                disabled={isActionLoading || selectedRequest.status === 'Approved'}
                                                onClick={() => handleDecision(selectedRequest.id, 'Approved')}
                                                className="flex-1 h-16 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase tracking-widest text-xs rounded-2xl shadow-xl border-b-8 border-green-950 active:border-b-0 active:translate-y-1 transition-all"
                                            >
                                                {isActionLoading ? <Loader2 className="animate-spin w-5 h-5" /> : <ShieldCheck className="w-5 h-5 mr-2" />} APPROVE
                                            </Button>
                                            <Button 
                                                disabled={isActionLoading || selectedRequest.status === 'Rejected'}
                                                onClick={() => handleDecision(selectedRequest.id, 'Rejected')}
                                                className="flex-1 h-16 bg-red-600 hover:bg-red-700 text-white font-black uppercase tracking-widest text-xs rounded-2xl shadow-xl border-b-8 border-red-950 active:border-b-0 active:translate-y-1 transition-all"
                                            >
                                                {isActionLoading ? <Loader2 className="animate-spin w-5 h-5" /> : <XCircle className="w-5 h-5 mr-2" />} REJECT
                                            </Button>
                                        </CardFooter>
                                    </>
                                ) : (
                                    <div className="p-20 text-center flex flex-col items-center justify-center gap-6 opacity-20 grayscale">
                                        <div className="p-10 border-4 border-dashed border-black rounded-[3rem]"><Eye className="w-20 h-20" /></div>
                                        <p className="text-sm font-black uppercase italic tracking-widest">Select a signal to inspect dossier</p>
                                    </div>
                                )}
                            </Card>
                        </div>
                    </div>
                </div>
            </ScrollArea>

            <footer className="h-14 bg-white dark:bg-[#0d1117] border-t-[4px] border-black flex items-center justify-between px-10 text-[9px] font-black text-gray-500 uppercase tracking-widest shrink-0">
                <span className="italic">SUPREME RECRUITMENT HUB <span className="text-blue-600 ml-2">V16.3 MASTER</span></span>
                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2"><div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_10px_rgba(16,185,129,0.5)]"></div><span className="text-emerald-500">Live Intake Node</span></div>
                    <span className="text-gray-300">|</span>
                    <span>© 2026 SUPREME INFRASTRUCTURE</span>
                </div>
            </footer>
        </div>
    );
}

function MiniStatNode({ label, value, trend, icon: Icon, color, bg }: any) {
    return (
        <Card className="bg-white dark:bg-[#161b22] border-none rounded-2xl p-5 shadow-xl relative overflow-hidden group border-b-4 border-black text-left transition-all hover:-translate-y-1">
            <div className={cn("absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r", color.replace('text-', 'from-').concat(' to-transparent'))}></div>
            <div className="flex flex-col gap-4 relative z-10">
                <div className="flex justify-between items-start">
                    <div className={cn("p-2 rounded-xl transition-all group-hover:rotate-12", bg)}>
                        <Icon className={cn("w-5 h-5", color)} />
                    </div>
                    <span className={cn("text-[8px] font-black uppercase flex items-center gap-1", trend?.startsWith('+') ? "text-emerald-500" : "text-red-500")}>
                        <ArrowUpRight className="w-2.5 h-2.5" /> {trend}
                    </span>
                </div>
                <div className="space-y-0.5 overflow-hidden">
                    <p className="text-[7px] font-black text-gray-500 uppercase tracking-widest leading-none">{label}</p>
                    <h3 className={cn("text-2xl font-black italic tracking-tighter leading-none mt-1", color)}>{value}</h3>
                </div>
            </div>
        </Card>
    );
}

function DossierRow({ label, value, icon: Icon, color = "text-gray-500" }: any) {
    return (
        <div className="flex items-center justify-between group py-2 border-b border-black/5 last:border-none">
            <div className="flex items-center gap-3">
                <div className="p-1.5 bg-black/5 dark:bg-white/5 rounded-lg group-hover:scale-110 transition-transform"><Icon className={cn("w-4 h-4", color)} /></div>
                <span className="text-[10px] font-black uppercase text-gray-500 group-hover:text-blue-500 transition-colors tracking-widest">{label}</span>
            </div>
            <span className="text-xs font-black italic uppercase text-foreground truncate max-w-[150px]">{value || '--'}</span>
        </div>
    );
}

function RefreshCw({ className, ...props }: any) {
    return (
        <svg
            {...props}
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className}
        >
            <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
            <path d="M21 3v5h-5" />
            <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
            <path d="M3 21v-5h5" />
        </svg>
    )
}
