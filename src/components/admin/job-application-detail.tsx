'use client';

import React, { useState, useMemo } from 'react';
import { 
    ArrowLeft, 
    User, 
    Smartphone, 
    Mail, 
    MapPin, 
    GraduationCap, 
    Briefcase, 
    Zap, 
    ShieldCheck, 
    Clock, 
    CheckCircle2, 
    XCircle, 
    Loader2, 
    FileText, 
    Calendar, 
    Building2, 
    IndianRupee, 
    SmartphoneIcon, 
    Globe, 
    Laptop, 
    Truck, 
    History,
    MessageSquare,
    Save,
    Trash2,
    Eye,
    ChevronRight,
    ExternalLink,
    AlertCircle,
    Download,
    Webhook,
    Rocket,
    Cpu,
    Target
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
    Select, 
    SelectContent, 
    SelectItem, 
    SelectTrigger, 
    SelectValue 
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useFirebase, useDoc, useMemoFirebase, useCollection } from '@/firebase';
import { doc, updateDoc, serverTimestamp, collection, addDoc, query, orderBy, getDoc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import Image from 'next/image';

const statusConfig: any = {
    'New': { label: 'NEW', color: 'bg-blue-600', icon: Zap },
    'Under Review': { label: 'UNDER REVIEW', color: 'bg-orange-500', icon: Clock },
    'Shortlisted': { label: 'SHORTLISTED', color: 'bg-green-600', icon: CheckCircle2 },
    'Rejected': { label: 'REJECTED', color: 'bg-red-600', icon: XCircle },
};

interface JobApplicationDetailProps {
    applicationId: string;
    onBack: () => void;
}

export function JobApplicationDetail({ applicationId, onBack }: JobApplicationDetailProps) {
    const { firestore, areServicesAvailable, user: adminUser } = useFirebase();
    const { toast } = useToast();
    
    const [isUpdating, setIsUpdating] = useState(false);
    const [isActivating, setIsActivating] = useState(false);
    const [internalNote, setInternalNote] = useState('');
    const [isSavingNote, setIsSavingNote] = useState(false);

    // --- DATA FETCHING ---
    const appDocRef = useMemoFirebase(() => {
        if (!firestore || !applicationId || !areServicesAvailable) return null;
        return doc(firestore, 'job_applications', applicationId);
    }, [firestore, applicationId, areServicesAvailable]);

    const { data: app, isLoading, error } = useDoc(appDocRef);

    // Fetch Admin Notes
    const notesRef = useMemoFirebase(() => {
        if (!firestore || !applicationId || !areServicesAvailable) return null;
        return query(collection(firestore, 'job_applications', applicationId, 'admin_notes'), orderBy('createdAt', 'desc'));
    }, [firestore, applicationId, areServicesAvailable]);

    const { data: notes } = useCollection(notesRef);

    // --- ACTIONS ---
    const handleUpdateStatus = async (newStatus: string) => {
        if (!firestore || !applicationId) return;
        setIsUpdating(true);
        try {
            await updateDoc(doc(firestore, 'job_applications', applicationId), {
                status: newStatus,
                updatedAt: serverTimestamp()
            });
            toast({ title: "Status Synchronized ✓", description: `Application node moved to ${newStatus.toUpperCase()}.` });
        } catch (e) {
            console.error("Update application status error:", e);
            toast({ variant: 'destructive', title: "Update Failed" });
        } finally {
            setIsUpdating(false);
        }
    };

    /**
     * 🔱 NEURAL ACTIVATION PROTOCOL 🔱
     * Triggers external webhook to activate job features for the candidate.
     */
    const handleActivateNode = async () => {
        if (!firestore || !applicationId || !app) return;
        setIsActivating(true);
        try {
            // 1. Get Secret from API Vault
            const apiSnap = await getDoc(doc(firestore, 'system_config', 'apis'));
            const apiSecret = apiSnap.exists() ? apiSnap.data().activationSecret : '';
            
            if (!apiSecret) {
                toast({ variant: 'destructive', title: "Config Missing", description: "Please set 'Activation Hub Secret' in API Vault." });
                setIsActivating(false);
                return;
            }

            // 2. Call External Activation Webhook
            const response = await fetch('https://6000-firebase-studio-1749142806523.cluster-w5vd22whf5gmav2vgkomwtc4go.cloudworkstations.dev/api/activations/webhook', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    campaignId: app.jobId || 'GENERAL_CAMPAIGN',
                    candidateId: applicationId,
                    secret: apiSecret
                })
            });

            if (response.ok) {
                toast({ title: "ACTIVATION SIGNAL SENT ✓", description: "External processor acknowledged the request." });
                await updateDoc(doc(firestore, 'job_applications', applicationId), {
                    isActivated: true,
                    activatedAt: serverTimestamp()
                });
            } else {
                throw new Error("Handshake Failed");
            }
        } catch (e) {
            console.error("Activate application node error:", e);
            toast({ variant: 'destructive', title: "Activation Error", description: "Neural link with external API failed." });
        } finally {
            setIsActivating(false);
        }
    };

    const handleSaveNote = async () => {
        if (!internalNote.trim() || !firestore || !applicationId || !adminUser) return;
        setIsSavingNote(true);
        try {
            await addDoc(collection(firestore, 'job_applications', applicationId, 'admin_notes'), {
                note: internalNote,
                adminName: adminUser.displayName || 'Admin Node',
                adminId: adminUser.uid,
                createdAt: serverTimestamp()
            });
            setInternalNote('');
            toast({ title: "Note Archived ✓" });
        } catch (e) {
            console.error("Save admin note error:", e);
            toast({ variant: 'destructive', title: "Archive Failed" });
        } finally {
            setIsSavingNote(false);
        }
    };

    if (isLoading) {
        return (
            <div className="h-full flex flex-col items-center justify-center py-40 gap-6">
                <Loader2 className="w-16 h-16 text-blue-600 animate-spin" />
                <p className="text-slate-400 font-black uppercase tracking-[0.4em] text-xs">Synchronizing Identity Node...</p>
            </div>
        );
    }

    if (!app) {
        return (
            <div className="py-20 text-center space-y-6 opacity-30 grayscale flex flex-col items-center">
                <div className="p-10 border-4 border-dashed border-black rounded-full"><AlertCircle className="w-20 h-20" /></div>
                <h2 className="text-2xl font-black italic uppercase">Signal Lost</h2>
                <Button onClick={onBack} variant="outline" className="border-black border-2 font-black uppercase rounded-xl">BACK TO REGISTRY</Button>
            </div>
        );
    }

    const currentStatus = statusConfig[app.status] || statusConfig['New'];

    return (
        <div className="space-y-10 animate-in fade-in duration-700 pb-40 text-left">
            
            {/* 🔱 PAGE HEADER 🔱 */}
            <div className="flex flex-col md:flex-row items-center justify-between gap-6 border-b-2 border-black/5 pb-8">
                <div className="flex items-center gap-6">
                    <Button variant="ghost" size="icon" onClick={onBack} className="h-12 w-12 rounded-xl bg-black/5 hover:bg-black hover:text-white border-2 border-black/5 transition-all">
                        <ArrowLeft className="w-6 h-6" />
                    </Button>
                    <div className="text-left">
                        <h2 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter text-slate-900 dark:text-white leading-none">Candidate Profile</h2>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-2">Neural Identity Audit V12.0</p>
                    </div>
                </div>
                <div className="flex items-center gap-4">
                    <Button 
                        onClick={handleActivateNode} 
                        disabled={isActivating || app.isActivated}
                        className={cn(
                            "h-14 px-8 font-black uppercase text-[10px] tracking-widest rounded-2xl shadow-xl transition-all border-b-6",
                            app.isActivated ? "bg-emerald-600 border-emerald-900 opacity-70" : "bg-purple-600 hover:bg-purple-700 border-purple-950 active:border-b-0 animate-pulse"
                        )}
                    >
                        {isActivating ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : (app.isActivated ? <ShieldCheck className="w-4 h-4 mr-2" /> : <Rocket className="w-4 h-4 mr-2" />)}
                        {app.isActivated ? 'NODE ACTIVATED ✓' : 'ACTIVATE NEURAL NODE'}
                    </Button>
                    <Badge className={cn("px-6 py-2 border-none font-black text-[10px] uppercase shadow-xl rounded-full", currentStatus.color)}>
                        <currentStatus.icon className="w-4 h-4 mr-2 fill-current" /> {currentStatus.label}
                    </Badge>
                </div>
            </div>

            {/* 🔱 PROFILE HEADER CARD 🔱 */}
            <Card className="bg-white dark:bg-[#161b22] border-4 border-black rounded-[3rem] overflow-hidden shadow-2xl border-b-[20px] border-black relative group">
                <div className="absolute top-0 right-0 p-10 opacity-5 group-hover:rotate-12 transition-transform [transition-duration:2s]"><Zap className="w-64 h-64 text-blue-600" /></div>
                <CardContent className="p-8 sm:p-14 flex flex-col lg:flex-row items-center justify-between gap-10 relative z-10">
                    <div className="flex flex-col sm:flex-row items-center gap-8 text-center sm:text-left">
                        <div className="relative shrink-0">
                            <div className="absolute -inset-2 bg-blue-500 blur-xl opacity-20 group-hover:opacity-40 rounded-3xl transition-opacity animate-pulse"></div>
                            <Avatar className="w-28 h-28 sm:w-36 sm:h-36 rounded-[2rem] border-4 border-black bg-white shadow-2xl relative z-10">
                                <AvatarImage src={app.documents?.profilePhoto} className="object-cover" />
                                <AvatarFallback className="bg-blue-600 text-white font-black text-4xl uppercase italic">{app.personal?.fullName?.[0]}</AvatarFallback>
                            </Avatar>
                        </div>
                        <div className="space-y-3 overflow-hidden">
                            <h3 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter text-foreground leading-none truncate max-w-lg">{app.personal?.fullName}</h3>
                            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4">
                                <div className="flex items-center gap-2"><Smartphone className="w-4 h-4 text-emerald-500" /><span className="text-xs font-black tracking-widest">{app.personal?.mobile}</span></div>
                                <div className="flex items-center gap-2"><Mail className="w-4 h-4 text-[#e91e63]" /><span className="text-xs font-bold text-gray-500 truncate max-w-[200px]">{app.personal?.email || 'NO EMAIL SIGNAL'}</span></div>
                            </div>
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">SUBMITTED ON: {app.createdAt?.toDate ? new Date(app.createdAt.toDate()).toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' }) : 'N/A'}</p>
                        </div>
                    </div>

                    <div className="flex flex-col gap-4 w-full lg:w-72 bg-black/5 dark:bg-black/40 p-6 rounded-[2rem] border-2 border-black/5 shadow-inner">
                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest text-center">Operational Status Update</Label>
                        <Select value={app.status} onValueChange={handleUpdateStatus} disabled={isUpdating}>
                            <SelectTrigger className="h-14 bg-white dark:bg-black border-2 border-black rounded-xl font-black uppercase text-xs shadow-xl">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="bg-white dark:bg-[#161b22] border-4 border-black text-foreground">
                                {Object.keys(statusConfig).map(st => (
                                    <SelectItem key={st} value={st} className="font-black uppercase text-[10px] italic p-3">{st}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        {isUpdating && <div className="flex items-center justify-center gap-2 text-[9px] font-black text-blue-500 animate-pulse"><Loader2 className="w-3 h-3 animate-spin" /> SYNCING...</div>}
                    </div>
                </CardContent>
            </Card>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                
                {/* 🔱 LEFT COLUMN: DETAILED INFO 🔱 */}
                <div className="lg:col-span-8 space-y-10">
                    
                    {/* PERSONAL & LOCATION */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                        <InfoCard title="Personal Information" icon={User} color="bg-blue-600">
                            <DataRow label="D.O.B" value={app.personal?.dob} />
                            <DataRow label="Age Node" value={app.personal?.age + ' YEARS'} />
                            <DataRow label="Gender Identity" value={app.personal?.gender} />
                            <DataRow label="WhatsApp Signal" value={app.personal?.whatsapp || 'N/A'} />
                        </InfoCard>

                        <InfoCard title="Location Coordinates" icon={MapPin} color="bg-red-500">
                            <DataRow label="City Hub" value={app.location?.currentCity} />
                            <DataRow label="State Node" value={app.location?.currentState} />
                            <DataRow label="PIN Code" value={app.location?.currentPincode} />
                            <DataRow label="Pref Location" value={app.location?.locationPreference} />
                            <DataRow label="Travel Cap" value={app.location?.workingRadius} />
                        </InfoCard>
                    </div>

                    {/* EDUCATION HUB */}
                    <Card className="bg-white dark:bg-[#161b22] border-4 border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden">
                        <CardHeader className="bg-black text-white p-6 border-b-6 border-blue-600 flex flex-row items-center gap-4">
                            <div className="p-2 bg-blue-600 rounded-lg"><GraduationCap className="w-6 h-6" /></div>
                            <CardTitle className="text-xl font-black italic uppercase">Education Hub</CardTitle>
                        </CardHeader>
                        <CardContent className="p-8 sm:p-12 space-y-10">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-10 pb-10 border-b-2 border-black/5">
                                <div className="space-y-4">
                                    <h4 className="text-sm font-black italic uppercase text-blue-500">Academic Peak</h4>
                                    <div className="p-6 bg-black/5 dark:bg-black/20 rounded-2xl border-2 border-transparent group hover:border-blue-500/20 transition-all">
                                        <p className="text-[10px] font-black text-gray-500 uppercase">Highest Level</p>
                                        <p className="text-xl font-black italic uppercase text-foreground">{app.education?.highestQual}</p>
                                    </div>
                                </div>
                                <div className="space-y-4">
                                    <h4 className="text-sm font-black italic uppercase text-emerald-500">Matrix Skills</h4>
                                    <div className="flex flex-wrap gap-2">
                                        {(app.education?.selectedSkills || []).map((s: string) => (
                                            <Badge key={s} className="bg-emerald-600/10 text-emerald-600 border-none font-black text-[9px] uppercase px-3 h-6">{s}</Badge>
                                        ))}
                                    </div>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-left">
                                <DataRow label="Course Name" value={app.education?.eduDetails?.course} />
                                <DataRow label="Institute Hub" value={app.education?.eduDetails?.institute} />
                                <DataRow label="Computer Mastery" value={app.education?.compKnowledge === 'Yes' ? 'OPERATIONAL ✓' : 'LOCKED'} color={app.education?.compKnowledge === 'Yes' ? 'text-green-500' : 'text-gray-400'} />
                                <DataRow label="Linguistic Sync" value={Object.entries(app.education?.languages || {}).map(([l, p]) => `${l}(${p})`).join(' • ')} />
                            </div>
                        </CardContent>
                    </Card>

                    {/* PROFESSIONAL EXPERIENCE */}
                    <Card className="bg-white dark:bg-[#161b22] border-4 border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden">
                        <CardHeader className="bg-black text-white p-6 border-b-6 border-purple-600 flex flex-row items-center gap-4">
                            <div className="p-2 bg-purple-600 rounded-lg"><Briefcase className="w-6 h-6" /></div>
                            <CardTitle className="text-xl font-black italic uppercase">Professional Archive</CardTitle>
                        </CardHeader>
                        <CardContent className="p-8 sm:p-12 space-y-10">
                            {app.experience?.expStatus === 'Fresher' ? (
                                <div className="py-20 text-center opacity-30 grayscale space-y-4">
                                    <Zap className="w-16 h-16 mx-auto text-blue-500 animate-pulse" />
                                    <p className="text-2xl font-black italic uppercase">Fresh Node Signal</p>
                                    <p className="text-[10px] font-bold uppercase tracking-widest">No Previous Commercial Activity Indexed</p>
                                </div>
                            ) : (
                                <>
                                    <div className="p-8 bg-black/5 dark:bg-black/20 rounded-[2.5rem] border-2 border-black/5 space-y-6">
                                        <div className="flex items-center gap-5">
                                            <div className="p-4 bg-purple-600/10 rounded-2xl"><Building2 className="w-10 h-10 text-purple-600" /></div>
                                            <div className="space-y-1">
                                                <h4 className="text-2xl font-black italic uppercase leading-none">{app.experience?.currentJob?.company}</h4>
                                                <p className="text-sm font-black text-blue-500 uppercase italic tracking-tighter">{app.experience?.currentJob?.designation}</p>
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pt-6 border-t border-black/5">
                                            <Metric label="INCOME MAG" value={'₹' + app.experience?.income?.current} />
                                            <Metric label="EXP NODES" value={app.experience?.currentJob?.totalExp || 'SYNCING...'} />
                                            <Metric label="TYPE" value={app.experience?.currentJob?.type} />
                                            <Metric label="LEAVE SIGNAL" value={app.experience?.leaveReason} />
                                        </div>
                                    </div>
                                    <div className="space-y-4">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Professional Narrative</Label>
                                        <p className="p-8 bg-gray-50 dark:bg-black/40 rounded-3xl text-sm font-medium italic leading-relaxed text-slate-600 border border-black/5">"{app.experience?.profSummary}"</p>
                                    </div>
                                </>
                            )}
                        </CardContent>
                    </Card>

                    {/* RESOURCE INVENTORY */}
                    <Card className="bg-white dark:bg-[#161b22] border-4 border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden">
                        <CardHeader className="bg-black text-white p-6 border-b-6 border-emerald-600 flex flex-row items-center gap-4">
                            <div className="p-2 bg-emerald-600 rounded-lg"><Cpu className="w-6 h-6" /></div>
                            <CardTitle className="text-xl font-black italic uppercase">Resource Inventory</CardTitle>
                        </CardHeader>
                        <CardContent className="p-8 sm:p-12 grid grid-cols-1 sm:grid-cols-2 gap-10">
                            <ResourceNode icon={SmartphoneIcon} label="Smartphone Node" value={app.resources?.smartphone?.has === 'Yes' ? `${app.resources?.smartphone?.brand} (${app.resources?.smartphone?.os})` : 'NONE'} available={app.resources?.smartphone?.has === 'Yes'} />
                            <ResourceNode icon={Globe} label="Internet Pulse" value={app.resources?.internet?.has === 'Yes' ? app.resources?.internet?.type : 'OFFLINE'} available={app.resources?.internet?.has === 'Yes'} />
                            <ResourceNode icon={Laptop} label="Computer Node" value={app.resources?.computer?.type !== 'None' ? app.resources?.computer?.brand : 'NONE'} available={app.resources?.computer?.type !== 'None'} />
                            <ResourceNode icon={Truck} label="Logistics (Vehicle)" value={app.resources?.vehicle?.type !== 'No Vehicle' ? `${app.resources?.vehicle?.type} (${app.resources?.vehicle?.ownership})` : 'WALKING NODE'} available={app.resources?.vehicle?.type !== 'No Vehicle'} />
                        </CardContent>
                    </Card>

                </div>

                {/* 🔱 RIGHT COLUMN: ADMIN TOOLS & DOCUMENTS 🔱 */}
                <div className="lg:col-span-4 space-y-10">
                    
                    {/* SUBMITTED DOCUMENTS */}
                    <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-8 shadow-xl border-b-[15px] border-black text-left text-white">
                        <h4 className="text-xl font-black uppercase italic tracking-widest flex items-center gap-4 mb-8 text-blue-500 border-b border-white/5 pb-4">
                            <History className="w-6 h-6" /> Digital Archives
                        </h4>
                        <div className="space-y-4">
                            <DocEntry label="Profile Photo" url={app.documents?.profilePhoto} />
                            <DocEntry label="Identity Document" url={app.documents?.idDoc} type={app.documents?.idType} />
                            <DocEntry label="Education Certificate" url={app.education?.certificate} />
                            <DocEntry label="Resume / CV" url={app.documents?.resumeDoc} filename={app.documents?.resumeFileName} />
                            {app.experience?.expStatus !== 'Fresher' && <DocEntry label="Experience Proof" url={app.documents?.expDoc} />}
                            {app.resources?.vehicle?.hasLicense === 'Yes' && <DocEntry label="Driving Licence" url={app.documents?.licenceDoc} no={app.documents?.licenceNo} />}
                        </div>
                    </Card>

                    {/* RECRUITMENT NOTES */}
                    <Card className="bg-white dark:bg-[#161b22] border-4 border-black rounded-[3rem] p-8 shadow-xl border-b-[15px] border-black text-left">
                         <h4 className="text-lg font-black uppercase italic tracking-widest flex items-center gap-4 mb-6 text-pink-500">
                            <MessageSquare className="w-5 h-5" /> Intelligence Log
                        </h4>
                        <div className="space-y-6">
                            <div className="space-y-2">
                                <Textarea 
                                    placeholder="Add internal recruitment note..." 
                                    value={internalNote}
                                    onChange={e => setInternalNote(e.target.value)}
                                    className="min-h-[100px] bg-black/5 dark:bg-black/40 border-2 border-black/5 rounded-2xl p-4 font-bold text-xs italic"
                                />
                                <Button onClick={handleSaveNote} disabled={isSavingNote || !internalNote.trim()} className="w-full bg-black text-white dark:bg-white dark:text-black font-black uppercase text-[10px] h-11 rounded-xl shadow-lg active:scale-95 transition-all">
                                    {isSavingNote ? <Loader2 className="animate-spin w-4 h-4" /> : <Save className="w-4 h-4 mr-2" />} ARCHIVE NOTE
                                </Button>
                            </div>

                            <ScrollArea className="h-64 pr-4">
                                <div className="space-y-4">
                                    {notes?.map((n: any) => (
                                        <div key={n.id} className="p-4 bg-black/5 dark:bg-white/5 rounded-2xl border-l-4 border-pink-500 space-y-2">
                                            <p className="text-xs font-bold italic leading-relaxed">"{n.note}"</p>
                                            <div className="flex justify-between items-center text-[7px] font-black uppercase tracking-widest text-gray-500">
                                                <span>{n.adminName}</span>
                                                <span>{n.createdAt?.toDate().toLocaleString()}</span>
                                            </div>
                                        </div>
                                    ))}
                                    {(!notes || notes.length === 0) && <p className="py-10 text-center text-[9px] font-black uppercase text-gray-400 opacity-30 italic">LOG CLEAR • AWAITING SIGNALS</p>}
                                </div>
                            </ScrollArea>
                        </div>
                    </Card>

                    {/* APPLICATION TIMELINE */}
                    <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-8 shadow-xl border-b-[15px] border-black text-left text-white">
                        <h4 className="text-xl font-black uppercase italic tracking-widest flex items-center gap-4 mb-8 text-[#FF8C00]">
                            <Target className="w-6 h-6" /> Selection Protocol
                        </h4>
                        <div className="space-y-6">
                            <TimelineNode step="01" label="Application Submitted" done />
                            <TimelineNode step="02" label="Advisory Review" active={app.status === 'Under Review'} done={['Under Review', 'Shortlisted', 'Rejected'].includes(app.status)} />
                            <TimelineNode step="03" label="Shortlisting Matrix" active={app.status === 'Shortlisted'} done={app.status === 'Shortlisted'} />
                            <TimelineNode step="04" label="Neural Training" disabled />
                            <TimelineNode step="05" label="Official Appointment" disabled />
                        </div>
                    </Card>

                    <Button onClick={onBack} variant="outline" className="w-full h-20 border-[4px] border-black rounded-[2rem] bg-white dark:bg-[#161b22] font-black uppercase italic tracking-widest text-xs shadow-xl active:translate-y-1 transition-all">
                        <ArrowLeft className="mr-3 w-6 h-6" /> BACK TO REGISTRY
                    </Button>

                </div>
            </div>

            <div className="text-center opacity-30 pt-20">
                <p className="text-[12px] font-black text-gray-500 uppercase tracking-[1.2em] italic">SUPREME RECRUITMENT • ARCHIVE SYNC V12.0</p>
            </div>
        </div>
    );
}

function InfoCard({ title, icon: Icon, color, children }: any) {
    return (
        <Card className="bg-white dark:bg-[#161b22] border-4 border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col text-left">
            <CardHeader className={cn("p-6 border-b-6 border-black flex flex-row items-center gap-4", color)}>
                <div className="p-2 bg-white/20 rounded-lg text-white"><Icon className="w-6 h-6" /></div>
                <CardTitle className="text-lg font-black italic uppercase text-white leading-none">{title}</CardTitle>
            </CardHeader>
            <CardContent className="p-8 space-y-4">{children}</CardContent>
        </Card>
    );
}

function DataRow({ label, value, color = "text-foreground" }: any) {
    return (
        <div className="flex justify-between items-center group py-1 border-b border-black/5 last:border-none">
            <span className="text-[10px] font-black uppercase text-gray-500 tracking-widest group-hover:text-blue-500 transition-colors">{label}</span>
            <span className={cn("text-xs font-black uppercase italic truncate max-w-[180px]", color)}>{value || 'NULL_SIGNAL'}</span>
        </div>
    );
}

function Metric({ label, value }: any) {
    return (
        <div className="text-center space-y-1">
            <p className="text-[7px] font-black text-gray-500 uppercase tracking-widest">{label}</p>
            <p className="text-sm font-black italic uppercase truncate">{value || 'N/A'}</p>
        </div>
    );
}

function ResourceNode({ icon: Icon, label, value, available }: any) {
    return (
        <div className={cn(
            "p-6 rounded-3xl border-4 flex flex-col items-center justify-center gap-3 transition-all",
            available ? "bg-emerald-500/5 border-emerald-500/30 text-emerald-600" : "bg-black/5 border-black/10 text-gray-400 opacity-50"
        )}>
            <Icon className="w-10 h-10" />
            <div className="text-center">
                <p className="text-[8px] font-black uppercase tracking-widest opacity-60 leading-none">{label}</p>
                <p className="text-xs font-black italic uppercase mt-1 leading-none truncate max-w-[150px]">{value}</p>
            </div>
            {available && <Badge className="bg-emerald-600 text-white border-none text-[6px] h-4 px-2 uppercase font-black">ACTIVE</Badge>}
        </div>
    );
}

function DocEntry({ label, url, type, filename, no }: any) {
    return (
        <div className={cn(
            "p-4 rounded-2xl border-2 transition-all flex items-center justify-between group",
            url ? "bg-white/10 border-blue-500/30" : "bg-black/20 border-white/5 opacity-50"
        )}>
            <div className="flex items-center gap-4 overflow-hidden">
                <div className={cn("p-2 rounded-xl", url ? "bg-blue-600/20 text-blue-500" : "bg-gray-800 text-gray-600")}>
                    {url ? <CheckCircle2 className="w-4 h-4"/> : <AlertCircle className="w-4 h-4"/>}
                </div>
                <div className="overflow-hidden">
                    <p className="text-[10px] font-black uppercase italic text-white truncate">{label}</p>
                    {type && <p className="text-[6px] font-bold text-gray-500 uppercase mt-0.5">{type}</p>}
                    {filename && <p className="text-[6px] font-bold text-blue-400 uppercase truncate mt-0.5">{filename}</p>}
                    {no && <p className="text-[6px] font-bold text-emerald-500 uppercase mt-0.5">{no}</p>}
                </div>
            </div>
            {url && (
                <div className="flex gap-2">
                    <Button size="icon" variant="ghost" className="h-8 w-8 bg-blue-600/10 text-blue-500 hover:bg-blue-600 hover:text-white rounded-lg" onClick={() => window.open(url, '_blank')}><Eye className="w-4 h-4"/></Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8 bg-green-600/10 text-green-500 hover:bg-green-600 hover:text-white rounded-lg"><Download className="w-4 h-4"/></Button>
                </div>
            )}
        </div>
    );
}

function TimelineNode({ step, label, done, active, disabled }: any) {
    return (
        <div className={cn(
            "flex items-center gap-4 p-4 rounded-2xl border-2 transition-all",
            done ? "bg-emerald-500/10 border-emerald-500/30" : (active ? "bg-blue-500/10 border-blue-500 shadow-lg scale-105" : "bg-black/10 border-white/5 opacity-40")
        )}>
            <div className={cn(
                "w-8 h-8 rounded-lg flex items-center justify-center font-black text-xs border-2 shadow-xl shrink-0",
                done ? "bg-emerald-600 border-black text-white" : (active ? "bg-blue-600 border-black text-white animate-pulse" : "bg-gray-800 border-gray-700 text-gray-500")
            )}>
                {done ? <CheckCircle2 className="w-4 h-4" /> : step}
            </div>
            <div className="overflow-hidden">
                <p className="text-[10px] font-black uppercase italic leading-none">{label}</p>
                {active && <p className="text-[6px] font-bold text-blue-400 uppercase tracking-widest mt-1">CURRENT NODE</p>}
                {disabled && <p className="text-[6px] font-bold text-gray-600 uppercase tracking-widest mt-1">LOCKED</p>}
            </div>
        </div>
    );
}
