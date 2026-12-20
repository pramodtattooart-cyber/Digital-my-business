
'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { 
    CheckCircle2, 
    Copy, 
    Home, 
    Eye, 
    ChevronRight, 
    Clock, 
    ShieldCheck, 
    Zap, 
    User, 
    Smartphone, 
    Calendar, 
    Info, 
    ArrowRight,
    Loader2,
    PartyPopper,
    Share2,
    FileText
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useFirebase, useDoc, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

/**
 * 🔱 PAGE 10 — APPLICATION SUBMITTED SUCCESSFULLY
 * The final confirmation node in the Job Recruitment flow.
 */

function SuccessContent() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const { toast } = useToast();
    const { firestore, areServicesAvailable } = useFirebase();
    const appId = searchParams.get('appId');

    const [copied, setCopied] = useState(false);

    // --- DATA SYNC ---
    const appDocRef = useMemoFirebase(() => {
        if (!firestore || !appId || !areServicesAvailable) return null;
        return doc(firestore, 'job_applications', appId);
    }, [firestore, appId, areServicesAvailable]);

    const { data: application, isLoading } = useDoc(appDocRef);

    const handleCopyId = () => {
        if (!appId) return;
        navigator.clipboard.writeText(appId);
        setCopied(true);
        toast({ title: "Application ID Copied ✓" });
        setTimeout(() => setCopied(false), 2000);
    };

    if (isLoading) {
        return (
            <div className="h-screen w-full flex flex-col items-center justify-center bg-white gap-4">
                <Loader2 className="w-12 h-12 text-blue-600 animate-spin" />
                <p className="text-[10px] font-black uppercase tracking-[0.5em] text-blue-500 animate-pulse">Confirming Signal...</p>
            </div>
        );
    }

    // Fallback if no ID is found (e.g. direct access)
    if (!appId && !isLoading) {
        return (
            <div className="h-screen w-full flex flex-col items-center justify-center bg-white p-10 text-center space-y-6">
                <div className="p-8 bg-red-50 rounded-[2rem] border-4 border-dashed border-red-200">
                    <Zap className="w-16 h-16 text-red-500 opacity-30" />
                </div>
                <h2 className="text-2xl font-black italic uppercase text-slate-900">Signal Lost</h2>
                <p className="text-gray-500 font-bold uppercase text-[10px] tracking-widest max-w-xs">No active application identity detected in this session.</p>
                <Button onClick={() => router.push('/jobs')} className="bg-blue-600 text-white font-black uppercase rounded-xl h-14 px-10 border-b-8 border-blue-900 active:border-b-0">RESTART PROTOCOL</Button>
            </div>
        );
    }

    const submissionDate = application?.createdAt?.toDate ? 
        application.createdAt.toDate().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 
        new Date().toLocaleDateString();

    return (
        <div className="min-h-screen bg-white text-black font-sans selection:bg-blue-500 selection:text-white overflow-x-hidden">
            {/* 🔱 NEURAL GRADIENT BACKGROUND 🔱 */}
            <div className="fixed inset-0 z-0 pointer-events-none opacity-50">
                <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] bg-[#bae6fd] blur-[120px] rounded-full"></div>
                <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] bg-[#fbcfe8] blur-[120px] rounded-full"></div>
            </div>

            <ScrollArea className="h-screen w-full relative z-10">
                <div className="max-w-4xl mx-auto px-6 pt-16 pb-32 flex flex-col items-center text-center space-y-12">
                    
                    {/* 1. SUCCESS ANIMATION & MESSAGE */}
                    <div className="space-y-6 animate-in zoom-in duration-700">
                        <div className="relative inline-block">
                            <div className="absolute inset-0 bg-emerald-500 blur-3xl opacity-20 rounded-full animate-pulse"></div>
                            <div className="relative w-28 h-28 sm:w-36 sm:h-36 bg-white rounded-full border-[6px] sm:border-[10px] border-emerald-500 shadow-2xl flex items-center justify-center transform hover:scale-110 transition-transform cursor-pointer">
                                <CheckCircle2 className="w-16 h-16 sm:w-20 sm:h-20 text-emerald-500 animate-in fade-in slide-in-from-bottom-4 duration-1000" />
                            </div>
                        </div>
                        <div className="space-y-2">
                            <h1 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter text-slate-900 leading-none">Thank You for Applying!</h1>
                            <p className="text-gray-500 font-bold uppercase text-[10px] sm:text-sm tracking-widest mt-4 max-w-xl mx-auto leading-relaxed italic">
                                आपकी job application successfully submit हो गई है। हमारी recruitment team आपकी जानकारी की review करेगी।
                            </p>
                        </div>
                    </div>

                    {/* 2. APPLICATION ID CARD */}
                    <Card className="w-full bg-[#161b22] border-[4px] border-black rounded-[2.5rem] shadow-2xl border-b-[15px] border-black overflow-hidden relative group animate-in slide-in-from-bottom-8 duration-700">
                        <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:rotate-12 transition-transform duration-1000"><ShieldCheck className="w-32 h-32 text-blue-500" /></div>
                        <CardContent className="p-8 sm:p-12 space-y-8 relative z-10">
                            <div className="space-y-2">
                                <p className="text-[10px] font-black text-blue-500 uppercase tracking-[0.5em]">YOUR UNIQUE APPLICATION ID</p>
                                <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
                                    <h2 className="text-3xl sm:text-5xl font-black text-white italic tracking-widest bg-white/5 px-8 py-4 rounded-2xl border-2 border-dashed border-white/20 select-all shadow-inner">
                                        {appId?.toUpperCase() || 'APP-2026-X8923'}
                                    </h2>
                                    <Button onClick={handleCopyId} className="h-14 px-8 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase rounded-xl border-b-6 border-blue-900 active:border-b-0 transition-all flex items-center gap-3">
                                        {copied ? <CheckCircle2 className="w-5 h-5"/> : <Copy className="w-5 h-5" />}
                                        {copied ? 'COPIED ✓' : 'COPY ID'}
                                    </Button>
                                </div>
                                <p className="text-[9px] font-bold text-gray-500 uppercase tracking-widest mt-6 italic">कृपया अपना Application ID सुरक्षित रखें। भविष्य में इसकी आवश्यकता हो सकती है।</p>
                            </div>
                        </CardContent>
                    </Card>

                    {/* 3. APPLICATION SUMMARY & TIMELINE GRID */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 w-full text-left">
                        
                        {/* Summary Card */}
                        <Card className="bg-white border-[4px] border-black rounded-[2.5rem] p-8 shadow-xl border-b-[12px] border-black h-full animate-in slide-in-from-left duration-700">
                            <div className="flex items-center gap-4 mb-8 border-b-2 border-slate-50 pb-4">
                                <div className="p-2 bg-blue-100 rounded-xl"><FileText className="w-6 h-6 text-blue-600" /></div>
                                <h3 className="text-xl font-black italic uppercase text-slate-900 tracking-tight">Application Summary</h3>
                            </div>
                            <div className="space-y-6">
                                <DetailRow label="Applicant Name" value={application?.personal?.fullName || 'Candidate Node'} icon={User} />
                                <DetailRow label="Mobile Number" value={application?.personal?.mobile || '91XXXXXXXX'} icon={Smartphone} />
                                <DetailRow label="Submission Date" value={submissionDate} icon={Calendar} />
                                <DetailRow label="Protocol Status" value="SUBMITTED / UNDER REVIEW" icon={Zap} color="text-orange-500" />
                            </div>
                        </Card>

                        {/* Process Timeline Card */}
                        <Card className="bg-white border-[4px] border-black rounded-[2.5rem] p-8 shadow-xl border-b-[12px] border-black h-full animate-in slide-in-from-right duration-700">
                            <div className="flex items-center gap-4 mb-8 border-b-2 border-slate-50 pb-4">
                                <div className="p-2 bg-pink-100 rounded-xl"><History className="w-6 h-6 text-pink-600" /></div>
                                <h3 className="text-xl font-black italic uppercase text-slate-900 tracking-tight">Selection Protocol</h3>
                            </div>
                            <div className="space-y-5">
                                <TimelineStep step="01" label="Application Submitted" done />
                                <TimelineStep step="02" label="Application Review" active />
                                <TimelineStep step="03" label="Shortlisting Matrix" />
                                <TimelineStep step="04" label="Training / Interview" />
                                <TimelineStep step="05" label="Final Selection Node" />
                            </div>
                        </Card>
                    </div>

                    {/* 4. IMPORTANT INFO BOX */}
                    <div className="w-full p-8 bg-blue-50 border-[4px] border-black rounded-[2.5rem] shadow-xl text-left flex items-start gap-6 relative overflow-hidden animate-in fade-in duration-1000">
                        <div className="absolute top-0 right-0 p-4 opacity-5"><Info className="w-20 h-20 text-blue-600" /></div>
                        <div className="p-4 bg-blue-600 rounded-2xl shadow-lg shrink-0 transform rotate-[-3deg]"><ShieldCheck className="w-8 h-8 text-white" /></div>
                        <div className="space-y-2 relative z-10">
                            <h4 className="text-lg font-black uppercase italic text-blue-600">What happens next?</h4>
                            <p className="text-sm font-bold text-slate-600 leading-relaxed italic">
                                हमारी team आपके application details की समीक्षा करेगी। यदि आपका profile आगे के process के लिए suitable पाया जाता है, तो आपको registered mobile number या WhatsApp के माध्यम से आगे की जानकारी दी जा सकती है।
                            </p>
                        </div>
                    </div>

                    {/* 5. ACTION BUTTONS */}
                    <div className="flex flex-col sm:flex-row gap-6 w-full pt-8 animate-in slide-in-from-bottom-10 duration-700">
                        <Button 
                            variant="outline" 
                            onClick={() => router.push('/')}
                            className="flex-1 h-20 border-[4px] border-black rounded-3xl font-black uppercase italic tracking-widest text-xs sm:text-base bg-white hover:bg-slate-50 shadow-xl transition-all"
                        >
                            <Home className="mr-3 w-6 h-6" /> BACK TO HOME
                        </Button>
                        <Button 
                            onClick={() => toast({ title: "Signal Encrypted", description: "You are already logged in to this application node." })}
                            className="flex-[2] h-20 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase italic tracking-[0.1em] text-sm sm:text-xl rounded-3xl shadow-[0_20px_40px_rgba(37,99,235,0.3)] border-b-[10px] border-blue-950 active:border-b-0 active:translate-y-2 transition-all group"
                        >
                            <Eye className="mr-3 h-8 w-8 group-hover:scale-110 transition-transform" /> VIEW FULL SUBMISSION
                        </Button>
                    </div>

                    {/* Footer Protocol */}
                    <div className="pt-20 opacity-30 flex flex-col items-center gap-6 pb-20">
                         <div className="flex items-center gap-8">
                            <ShieldCheck className="w-6 h-6" />
                            <Lock className="w-6 h-6" />
                            <Share2 className="w-6 h-6" />
                         </div>
                         <p className="text-[10px] font-black uppercase tracking-[1em] italic text-gray-500">SUPREME RECRUITMENT • MISSION COMPLETE</p>
                    </div>

                </div>
            </ScrollArea>
        </div>
    );
}

function DetailRow({ label, value, icon: Icon, color = "text-slate-900" }: any) {
    return (
        <div className="flex items-center justify-between group">
            <div className="flex items-center gap-3">
                <Icon className="w-4 h-4 text-gray-400 group-hover:text-blue-500 transition-colors" />
                <span className="text-[10px] font-black uppercase text-gray-500 tracking-wider">{label}</span>
            </div>
            <span className={cn("text-xs font-black uppercase italic", color)}>{value}</span>
        </div>
    );
}

function TimelineStep({ step, label, done = false, active = false }: any) {
    return (
        <div className={cn(
            "flex items-center gap-4 p-4 rounded-2xl border-2 transition-all",
            done ? "bg-emerald-500/10 border-emerald-500/30" : (active ? "bg-blue-500/10 border-blue-500 shadow-lg scale-105" : "bg-black/5 border-transparent opacity-40")
        )}>
            <div className={cn(
                "w-8 h-8 rounded-lg flex items-center justify-center font-black text-xs border-2 shadow-md",
                done ? "bg-emerald-500 border-black text-white" : (active ? "bg-blue-600 border-black text-white" : "bg-gray-200 border-gray-300 text-gray-500")
            )}>
                {done ? <CheckCircle2 className="w-4 h-4" /> : step}
            </div>
            <div className="flex-1">
                <p className={cn("text-[10px] font-black uppercase italic", active || done ? "text-slate-900" : "text-gray-400")}>{label}</p>
                {active && <p className="text-[7px] font-bold text-blue-500 uppercase tracking-widest mt-0.5">CURRENT STAGE NODE</p>}
            </div>
            {done && <Badge className="bg-emerald-600 text-white text-[7px] border-none font-black h-4 px-2">SYNCED</Badge>}
        </div>
    );
}

export default function SuccessPage() {
    return (
        <Suspense fallback={<div className="h-screen w-full flex items-center justify-center bg-white"><Loader2 className="animate-spin text-blue-600" /></div>}>
            <SuccessContent />
        </Suspense>
    );
}
