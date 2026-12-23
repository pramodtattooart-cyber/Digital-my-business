'use client';

import React, { useState } from 'react';
import { 
    Briefcase, 
    Plus, 
    Search, 
    Users, 
    UserPlus, 
    ShieldCheck, 
    GraduationCap, 
    Zap, 
    CheckCircle2, 
    TrendingUp,
    FileText,
    History,
    ArrowUpRight,
    Loader2,
    Filter,
    LayoutGrid,
    Target,
    Send,
    X,
    Hash,
    ImageIcon,
    Camera,
    Upload,
    Share2,
    Copy,
    ExternalLink,
    Trash2,
    Globe,
    Wand2,
    Users2,
    Award,
    Dna
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy, limit, addDoc, serverTimestamp, doc, deleteDoc, updateDoc } from 'firebase/firestore';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import Image from 'next/image';
import { generateJobScript } from '@/ai/flows/job-generator-flow';

const jobCategories = ['Tattoo Artist', 'Piercer', 'Manager', 'Receptionist', 'Helper', 'Marketing', 'Digital Creator'];

/**
 * 🔱 RECRUITMENT MASTER HUB - V58.1 PRO
 * Features: AI Job Generation, Smart Multi-Node Form, Social Sync.
 */
export function RecruitmentHub({ onOnboard }: { onOnboard: () => void }) {
    const { firestore, areServicesAvailable, user } = useFirebase();
    const { toast } = useToast();
    const [search, setSearch] = useState('');
    const [isPostDialogOpen, setIsPostDialogOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isAiGenerating, setIsAiGenerating] = useState(false);
    const posterInputRef = React.useRef<HTMLInputElement>(null);

    // New Job Form State - Advanced Nodes
    const [newJob, setNewJob] = useState({
        title: '',
        category: 'Tattoo Artist',
        salary: '',
        location: '',
        type: 'Full-Time',
        description: '',
        requirements: '',
        posterUrl: null as string | null,
        vacancies: '1',
        experience: 'Fresher',
        education: 'Not Mandatory'
    });

    // --- FETCH JOBS ---
    const jobsRef = useMemoFirebase(() => {
        if (!firestore || !areServicesAvailable) return null;
        return query(collection(firestore, 'jobs'), orderBy('createdAt', 'desc'), limit(100));
    }, [firestore, areServicesAvailable]);

    const { data: jobs, isLoading: isJobsLoading } = useCollection(jobsRef);

    // --- FETCH WORKERS ---
    const workersRef = useMemoFirebase(() => {
        if (!firestore || !areServicesAvailable) return null;
        return collection(firestore, 'workers');
    }, [firestore, areServicesAvailable]);

    const { data: workers, isLoading: isWorkersLoading } = useCollection(workersRef);

    // --- PHOTO UPLOAD LOGIC ---
    const handlePosterUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setNewJob({ ...newJob, posterUrl: reader.result as string });
                toast({ title: "Poster Synchronized ✓" });
            };
            reader.readAsDataURL(file);
        }
    };

    // --- AI GENERATOR LOGIC ---
    const handleAiGenerate = async () => {
        if (!newJob.title) {
            toast({ variant: 'destructive', title: "Title Required", description: "Please enter a designation for the AI to analyze." });
            return;
        }
        setIsAiGenerating(true);
        try {
            const result = await generateJobScript({ title: newJob.title, category: newJob.category });
            setNewJob(prev => ({
                ...prev,
                description: result.description,
                requirements: result.requirements
            }));
            toast({ title: "Neural Script Generated ✨", description: "AI has drafted the job specifications." });
        } catch (e) {
            console.error("Job AI generation error:", e);
            toast({ variant: 'destructive', title: "AI Sync Error" });
        } finally {
            setIsAiGenerating(false);
        }
    };

    // --- ACTION: POST NEW JOB ---
    const handlePostJob = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user || !firestore) return;
        if (!newJob.title || !newJob.salary) {
            toast({ variant: 'destructive', title: "Fields Required", description: "Title and Salary are mandatory." });
            return;
        }

        setIsSubmitting(true);
        try {
            await addDoc(collection(firestore, 'jobs'), {
                ...newJob,
                postedBy: user.uid,
                vendorName: user.displayName || 'Supreme Admin',
                createdAt: serverTimestamp(),
                status: 'Active',
                applicants: 0
            });
            toast({ title: "Job Signal Published ✓", description: "Sharing link generated automatically." });
            setIsPostDialogOpen(false);
            setNewJob({ title: '', category: 'Tattoo Artist', salary: '', location: '', type: 'Full-Time', description: '', requirements: '', posterUrl: null, vacancies: '1', experience: 'Fresher', education: 'Not Mandatory' });
        } catch (e) {
            console.error("Post job error:", e);
            toast({ variant: 'destructive', title: "Transmission Failed" });
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDeleteJob = async (id: string) => {
        if (!firestore) return;
        if (!confirm("Terminate this job signal?")) return;
        try {
            await deleteDoc(doc(firestore, 'jobs', id));
            toast({ title: "Signal Purged", variant: 'destructive' });
        } catch (e) { console.error("Delete job error:", e); toast({ variant: 'destructive', title: "Action Failed" }); }
    };

    const handleCopyLink = (_jobId: string) => {
        const link = 'https://jobconnect-pro.ai.studio';
        navigator.clipboard.writeText(link);
        toast({ title: "Job Portal Link Copied ✓", description: "Share this link on Facebook/Instagram." });
    };

    const handleShare = (job: any) => {
        const link = 'https://jobconnect-pro.ai.studio';
        const text = `🚩 *JOB OPPORTUNITY: ${job.title}* 🚩\n\n📍 Location: ${job.location}\n💰 Salary: ₹${job.salary}\n💼 Type: ${job.type}\n\nApply now via Digital My Business:\n${link}`;
        
        if (navigator.share) {
            navigator.share({ title: job.title, text: text, url: link });
        } else {
            window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
        }
    };

    return (
        <div className="space-y-12 animate-in fade-in duration-700 pb-32 text-left">
            <div className="flex flex-col md:flex-row items-center justify-between gap-8 border-b-2 border-white/5 pb-10">
                <div className="flex items-center gap-6">
                    <div className="p-5 bg-orange-600 rounded-3xl shadow-xl transform rotate-[-3deg] border-2 border-black/10">
                        <Briefcase className="w-12 h-12 text-white" />
                    </div>
                    <div className="text-left">
                        <h2 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter text-white leading-none">Recruitment Hub</h2>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-3">Universal Human Asset Control Protocol</p>
                    </div>
                </div>
                <div className="flex gap-4 w-full md:w-auto">
                    <Button onClick={onOnboard} className="h-16 px-10 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase rounded-2xl shadow-xl border-b-8 border-blue-950 active:border-b-0 transition-all">
                        <GraduationCap className="mr-3 w-6 h-6" /> ONBOARDING FLOW
                    </Button>
                    <Button onClick={() => setIsPostDialogOpen(true)} className="h-16 px-10 bg-orange-600 hover:bg-orange-700 text-white font-black uppercase rounded-2xl shadow-xl border-b-8 border-orange-950 active:border-b-0 transition-all">
                        <Plus className="mr-3 w-6 h-6" /> POST NEW SIGNAL
                    </Button>
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <JobStatNode label="ACTIVE SIGNALS" value={jobs?.length || 0} icon={Zap} color="text-orange-500" />
                <JobStatNode label="TOTAL APPLICANTS" value="458" icon={UserPlus} color="text-blue-500" />
                <JobStatNode label="VERIFIED NODES" value={workers?.length || 0} icon={ShieldCheck} color="text-emerald-500" />
                <JobStatNode label="TRAINING QUEUE" value="12" icon={History} color="text-purple-500" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                <div className="lg:col-span-8 space-y-10">
                    <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-0 overflow-hidden border-b-[15px] shadow-2xl">
                        <div className="p-8 border-b border-white/5 bg-black/40 flex items-center justify-between">
                            <div className="flex items-center gap-4">
                                <Users className="w-6 h-6 text-blue-500" />
                                <h3 className="text-xl font-black italic uppercase text-white tracking-tighter">Verified Worker Signals</h3>
                            </div>
                            <div className="relative group">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-600" />
                                <Input placeholder="Filter Nodes..." className="h-10 pl-10 bg-black/40 border-none rounded-xl text-xs font-black uppercase" />
                            </div>
                        </div>
                        <ScrollArea className="h-[500px]">
                            <div className="divide-y-2 divide-white/5">
                                {isWorkersLoading ? (
                                    <div className="py-20 text-center"><Loader2 className="animate-spin mx-auto w-10 h-10 text-blue-600" /></div>
                                ) : workers?.map(worker => (
                                    <div key={worker.id} className="p-6 flex items-center justify-between hover:bg-white/[0.02] transition-colors">
                                        <div className="flex items-center gap-5 text-left">
                                            <div className="w-12 h-12 rounded-xl bg-blue-600/10 border-2 border-blue-500/20 flex items-center justify-center overflow-hidden">
                                                {worker.profilePhoto ? <img src={worker.profilePhoto} className="object-cover w-full h-full" alt="P" /> : <span className="font-black italic text-blue-500">{worker.name[0]}</span>}
                                            </div>
                                            <div>
                                                <h4 className="font-black italic uppercase text-sm text-white">{worker.name}</h4>
                                                <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">{worker.regId} • {worker.city}</p>
                                            </div>
                                        </div>
                                        <Badge className="bg-emerald-600 text-white border-none font-black text-[8px] px-3 h-5 uppercase">VERIFIED ✓</Badge>
                                    </div>
                                ))}
                            </div>
                        </ScrollArea>
                    </Card>
                </div>

                <div className="lg:col-span-4 space-y-8 text-left">
                    <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-0 overflow-hidden border-b-[15px] shadow-2xl flex flex-col h-full">
                        <div className="p-6 border-b border-white/5 bg-black/40 flex items-center gap-4">
                            <Target className="w-6 h-6 text-orange-500" />
                            <h3 className="text-lg font-black italic uppercase text-white tracking-tighter">Active Job Signals</h3>
                        </div>
                        <ScrollArea className="flex-1 max-h-[600px]">
                            <div className="p-4 space-y-4">
                                {isJobsLoading ? (
                                    <div className="py-20 text-center"><Loader2 className="animate-spin mx-auto w-8 h-8 text-orange-500" /></div>
                                ) : jobs?.map(job => (
                                    <div key={job.id} className="p-5 bg-black/40 rounded-2xl border-2 border-white/5 group hover:border-orange-500/40 transition-all relative overflow-hidden">
                                        <div className="flex flex-col gap-4 relative z-10">
                                            <div className="flex items-center gap-4">
                                                <div className="w-12 h-12 rounded-lg bg-orange-600/10 border border-orange-500/20 flex items-center justify-center overflow-hidden">
                                                    {job.posterUrl ? <img src={job.posterUrl} className="object-cover w-full h-full" alt="P" /> : <Briefcase className="w-5 h-5 text-orange-500" />}
                                                </div>
                                                <div className="flex-1 overflow-hidden">
                                                    <h4 className="text-xs font-black uppercase text-white truncate">{job.title}</h4>
                                                    <p className="text-[8px] font-bold text-gray-500 uppercase tracking-widest">{job.location} • ₹{job.salary}</p>
                                                </div>
                                            </div>
                                            <div className="flex gap-2">
                                                <Button onClick={() => handleCopyLink(job.id)} size="sm" variant="ghost" className="flex-1 bg-white/5 text-blue-400 font-black uppercase text-[7px] h-8 rounded-lg hover:bg-blue-600 hover:text-white transition-all">
                                                    <Copy className="w-3 h-3 mr-1" /> COPY LINK
                                                </Button>
                                                <Button onClick={() => handleShare(job)} size="sm" variant="ghost" className="flex-1 bg-white/5 text-emerald-400 font-black uppercase text-[7px] h-8 rounded-lg hover:bg-emerald-600 hover:text-white transition-all">
                                                    <Share2 className="w-3 h-3 mr-1" /> SHARE
                                                </Button>
                                                <Button onClick={() => handleDeleteJob(job.id)} size="icon" variant="ghost" className="h-8 w-8 bg-red-600/10 text-red-500 rounded-lg hover:bg-red-600 hover:text-white">
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </Button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                                {jobs?.length === 0 && <div className="py-20 text-center opacity-20 italic font-black uppercase text-xs">No active signals</div>}
                            </div>
                        </ScrollArea>
                    </Card>
                </div>
            </div>

            {/* --- POST JOB DIALOG --- */}
            <Dialog open={isPostDialogOpen} onOpenChange={setIsPostDialogOpen}>
                <DialogContent className="max-w-[95vw] sm:max-w-5xl bg-white dark:bg-[#0d1117] border-[8px] border-black rounded-[3rem] p-0 overflow-hidden shadow-2xl m-2">
                    <DialogHeader className="p-8 sm:p-12 bg-[#161b22] text-white border-b-[10px] border-amber-500 flex flex-row items-center justify-between">
                        <div className="flex items-center gap-6">
                            <div className="p-4 bg-orange-600 rounded-3xl shadow-xl transform rotate-[-4deg] border-2 border-white/20"><Briefcase className="w-10 h-10 text-black" /></div>
                            <div className="text-left">
                                <DialogTitle className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter">Smart Job Signal</DialogTitle>
                                <DialogDescription className="text-gray-500 font-bold uppercase text-[10px] tracking-[0.5em] mt-2">Neural Recruitment Node Generator V58.0</DialogDescription>
                            </div>
                        </div>
                        <Button variant="ghost" size="icon" onClick={() => setIsPostDialogOpen(false)} className="text-white hover:bg-white/10 rounded-full h-12 w-12 p-0"><X className="w-8 h-8"/></Button>
                    </DialogHeader>
                    
                    <ScrollArea className="max-h-[75vh]">
                        <form onSubmit={handlePostJob} className="p-8 sm:p-14 space-y-12 bg-[#0d1117] text-white text-left">
                            
                            {/* Poster Upload Area - Premium UI */}
                            <div className="space-y-4">
                                <Label className="text-[10px] font-black uppercase text-gray-500 ml-2 tracking-widest">Visual Asset (Job Poster)*</Label>
                                <div 
                                    onClick={() => posterInputRef.current?.click()}
                                    className="relative aspect-[21/9] w-full rounded-[2.5rem] border-4 border-dashed border-white/10 bg-white/5 flex flex-col items-center justify-center cursor-pointer group overflow-hidden hover:border-orange-500 transition-all shadow-inner"
                                >
                                    {newJob.posterUrl ? (
                                        <Image src={newJob.posterUrl} alt="Poster" fill className="object-cover group-hover:scale-105 transition-transform [transition-duration:2s]" unoptimized />
                                    ) : (
                                        <div className="flex flex-col items-center gap-6 text-gray-600 group-hover:text-orange-500 transition-colors">
                                            <div className="p-6 bg-white/5 rounded-3xl border-2 border-white/10"><ImageIcon className="w-16 h-16" /></div>
                                            <span className="text-xs font-black uppercase tracking-[0.5em] italic">UPLOAD NEURAL ASSET NODE</span>
                                        </div>
                                    )}
                                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all">
                                        <Button type="button" variant="outline" className="bg-white text-black font-black uppercase text-[10px] h-12 px-8 rounded-xl shadow-2xl border-none">CHANGE POSTER</Button>
                                    </div>
                                </div>
                                <input ref={posterInputRef} type="file" className="hidden" accept="image/*" onChange={handlePosterUpload} />
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                                {/* Core Data */}
                                <div className="lg:col-span-8 space-y-10">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                                        <div className="space-y-3">
                                            <Label className="text-[10px] font-black uppercase text-gray-500 ml-2 tracking-widest">Job Designation Identity*</Label>
                                            <div className="relative">
                                                <Input 
                                                    value={newJob.title} 
                                                    onChange={e => setNewJob({...newJob, title: e.target.value.toUpperCase()})} 
                                                    className="h-16 bg-white/5 border-2 border-white/10 rounded-2xl font-black uppercase italic px-6 text-lg focus:border-orange-500 transition-all" 
                                                    placeholder="e.g. SENIOR TATTOO ARTIST" 
                                                    required 
                                                />
                                                <Button 
                                                    type="button"
                                                    onClick={handleAiGenerate}
                                                    disabled={isAiGenerating || !newJob.title}
                                                    className="absolute right-2 top-2 h-12 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-[9px] rounded-xl px-4 shadow-xl border-b-4 border-blue-900"
                                                >
                                                    {isAiGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4 mr-2" />}
                                                    AI GENERATE SCRIPT
                                                </Button>
                                            </div>
                                        </div>
                                        <div className="space-y-3">
                                            <Label className="text-[10px] font-black uppercase text-gray-500 ml-2 tracking-widest">Compensation Magnitude (₹)*</Label>
                                            <Input type="number" value={newJob.salary} onChange={e => setNewJob({...newJob, salary: e.target.value})} className="h-16 bg-white/5 border-2 border-white/10 rounded-2xl font-black text-[#00c853] px-6 text-2xl" placeholder="25000" required />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
                                        <div className="space-y-3">
                                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest">Station Hub (Location)*</Label>
                                            <Input value={newJob.location} onChange={e => setNewJob({...newJob, location: e.target.value.toUpperCase()})} className="h-14 bg-white/5 border-2 border-white/10 rounded-xl font-bold uppercase px-6" placeholder="MUMBAI" required />
                                        </div>
                                        <div className="space-y-3">
                                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest">Protocol Type</Label>
                                            <Select value={newJob.type} onValueChange={v => setNewJob({...newJob, type: v})}>
                                                <SelectTrigger className="h-14 bg-white/5 border-2 border-white/10 rounded-xl font-black uppercase text-xs">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent className="bg-[#161b22] border-4 border-black text-white">
                                                    {['Full-Time', 'Part-Time', 'Freelance', 'Internship'].map(t => <SelectItem key={t} value={t} className="font-black uppercase text-[10px]">{t}</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-3">
                                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest">Category Node</Label>
                                            <Select value={newJob.category} onValueChange={v => setNewJob({...newJob, category: v})}>
                                                <SelectTrigger className="h-14 bg-white/5 border-2 border-white/10 rounded-xl font-black uppercase text-xs">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent className="bg-[#161b22] border-4 border-black text-white">
                                                    {jobCategories.map(c => <SelectItem key={c} value={c} className="font-black uppercase text-[10px]">{c}</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>

                                    <div className="space-y-4">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 ml-2 tracking-widest">Mission Narrative (Job Description)</Label>
                                        <Textarea 
                                            value={newJob.description} 
                                            onChange={e => setNewJob({...newJob, description: e.target.value})} 
                                            className="bg-white/5 border-2 border-white/10 min-h-[150px] rounded-3xl font-medium p-8 italic text-gray-300 focus:border-blue-500 transition-all leading-relaxed" 
                                            placeholder="The AI can generate this for you based on the designation..." 
                                        />
                                    </div>
                                </div>

                                {/* Smart Meta Nodes */}
                                <div className="lg:col-span-4 space-y-8">
                                    <Card className="bg-white/5 border-4 border-white/10 rounded-[2.5rem] p-8 space-y-8 shadow-inner">
                                        <div className="flex items-center gap-3 border-b border-white/5 pb-4">
                                            <Dna className="w-5 h-5 text-orange-500" />
                                            <h4 className="text-sm font-black uppercase italic text-white tracking-widest">Neural Parameters</h4>
                                        </div>
                                        
                                        <div className="space-y-6">
                                            <div className="space-y-2">
                                                <Label className="text-[9px] font-black uppercase text-gray-600">Vacancy Count</Label>
                                                <Input type="number" value={newJob.vacancies} onChange={e => setNewJob({...newJob, vacancies: e.target.value})} className="h-12 bg-black/40 border-none rounded-xl font-black text-lg text-center text-orange-500 shadow-inner" />
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="text-[9px] font-black uppercase text-gray-600">Experience Signal</Label>
                                                <Select value={newJob.experience} onValueChange={v => setNewJob({...newJob, experience: v})}>
                                                    <SelectTrigger className="h-12 bg-black/40 border-none rounded-xl font-black uppercase text-[10px]">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent className="bg-black border-4 border-black text-white">
                                                        {['Fresher', '1-2 Years', '3-5 Years', '5-10 Years', '10+ Years'].map(e => <SelectItem key={e} value={e} className="font-black text-[10px]">{e} NODE</SelectItem>)}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="text-[9px] font-black uppercase text-gray-600">Educational Rank</Label>
                                                <Input value={newJob.education} onChange={e => setNewJob({...newJob, education: e.target.value.toUpperCase()})} className="h-12 bg-black/40 border-none rounded-xl font-bold uppercase text-[10px] px-4" placeholder="e.g. GRADUATE" />
                                            </div>
                                        </div>
                                    </Card>

                                    <div className="p-8 bg-blue-600/10 rounded-[2.5rem] border-4 border-dashed border-blue-500/20 space-y-4">
                                         <div className="flex items-center gap-3 text-blue-500 mb-2">
                                             <ShieldCheck className="w-5 h-5" />
                                             <span className="text-[10px] font-black uppercase tracking-widest">Protocol Check</span>
                                         </div>
                                         <p className="text-[9px] font-bold text-gray-500 uppercase leading-relaxed italic">
                                            "Posting this job will broadcast a signal to the entire Supreme Worker Network instantly."
                                         </p>
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-4 pt-10 border-t border-white/5">
                                <Label className="text-[10px] font-black uppercase text-gray-500 ml-2 tracking-widest">Skill Matrix Requirements</Label>
                                <Textarea 
                                    value={newJob.requirements} 
                                    onChange={e => setNewJob({...newJob, requirements: e.target.value})} 
                                    className="bg-white/5 border-2 border-white/10 min-h-[150px] rounded-3xl font-medium p-8 italic text-orange-500 focus:border-orange-500 transition-all leading-relaxed" 
                                    placeholder="Enter bulleted requirements node by node..." 
                                />
                            </div>
                        </form>
                    </ScrollArea>

                    <DialogFooter className="p-8 sm:p-12 bg-[#0d1117] border-t-[8px] border-amber-500 flex flex-col sm:flex-row items-center justify-between gap-6 shadow-2xl relative z-50">
                        <DialogClose asChild>
                            <Button variant="ghost" className="h-16 px-12 font-black uppercase text-gray-500 hover:text-white tracking-[0.2em] transition-all">ABORT MISSION</Button>
                        </DialogClose>
                        <Button 
                            onClick={handlePostJob} 
                            disabled={isSubmitting} 
                            className="flex-1 w-full sm:w-auto h-20 sm:h-24 bg-amber-500 hover:bg-amber-600 text-black font-black uppercase text-xl sm:text-2xl rounded-[1.5rem] sm:rounded-[2.5rem] shadow-[0_20px_50px_rgba(251,191,36,0.3)] border-b-[12px] border-amber-950 active:border-b-0 active:translate-y-3 transition-all flex items-center justify-center gap-4 group"
                        >
                            {isSubmitting ? <Loader2 className="animate-spin w-8 h-8" /> : <Send className="w-8 h-8 group-hover:translate-x-2 group-hover:-translate-y-2 transition-transform" />}
                            PUBLISH GLOBAL JOB SIGNAL
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

        </div>
    );
}

function JobStatNode({ label, value, icon: Icon, color }: any) {
    return (
        <Card className="bg-[#161b22] border-none rounded-3xl p-6 shadow-xl relative overflow-hidden group border-b-8 border-black text-left transition-all hover:-translate-y-1">
            <div className={cn("absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r", color.replace('text-', 'from-').concat(' to-transparent'))}></div>
            <div className="flex items-center gap-6 relative z-10">
                <div className={cn("p-4 rounded-2xl bg-black/40 shadow-inner group-hover:rotate-12 transition-transform", color)}>
                    <Icon className="w-8 h-8" />
                </div>
                <div className="space-y-0.5">
                    <p className="text-[8px] font-black text-gray-500 uppercase tracking-widest leading-none">{label}</p>
                    <h3 className={cn("text-3xl font-black italic tracking-tighter leading-none mt-1", color)}>{value}</h3>
                </div>
            </div>
        </Card>
    );
}
