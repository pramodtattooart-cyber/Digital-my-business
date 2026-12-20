
'use client';

import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
    Briefcase, 
    Plus, 
    Search, 
    Users, 
    MapPin, 
    IndianRupee, 
    Clock, 
    CheckCircle2, 
    X, 
    ChevronRight, 
    Filter,
    Send,
    Loader2,
    Zap,
    Building2,
    ShieldCheck,
    UserPlus,
    Target,
    FileText,
    Star,
    ArrowUpRight,
    GraduationCap,
    History,
    Megaphone,
    ImageIcon
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useUser, useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import { collection, addDoc, serverTimestamp, query, orderBy, where, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import WorkerOnboardingPage from './worker-onboarding-page';

const jobCategories = ['Tattoo Artist', 'Piercer', 'Manager', 'Receptionist', 'Helper', 'Marketing', 'Digital Creator'];

export default function JobHousePage() {
    const { toast } = useToast();
    const { firestore, areServicesAvailable } = useFirebase();
    const { user } = useUser();
    
    const [isPostDialogOpen, setIsPostDialogOpen] = useState(false);
    const [isApplyDialogOpen, setIsApplyDialogOpen] = useState(false);
    const [selectedJob, setSelectedJob] = useState<any>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isOnboarding, setIsOnboarding] = useState(false);
    
    const [newJob, setNewJob] = useState({
        title: '',
        category: 'Tattoo Artist',
        salary: '',
        location: '',
        type: 'Full-Time',
        description: '',
        requirements: ''
    });

    // --- DATA SYNC ---
    const jobsRef = useMemoFirebase(() => {
        if (!firestore || !areServicesAvailable || !user) return null;
        try {
            return query(collection(firestore, 'jobs'), where('status', 'in', ['Active', 'active', 'open', 'Open']));
        } catch (e) {
            console.error("Jobs Sync Guard Active:", e);
            return null;
        }
    }, [firestore, areServicesAvailable, user?.uid]);

    const { data: jobs, isLoading } = useCollection(jobsRef);

    const filteredJobs = useMemo(() => {
        if (!jobs) return [];
        return jobs.filter(j => 
            j.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
            j.category.toLowerCase().includes(searchQuery.toLowerCase())
        );
    }, [jobs, searchQuery]);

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
                ownerId: user.uid,
                vendorName: user.displayName || 'Supreme Studio',
                createdAt: serverTimestamp(),
                status: 'Active',
                applicants: 0
            });
            toast({ title: "Job Signal Published ✓" });
            setIsPostDialogOpen(false);
            setNewJob({ title: '', category: 'Tattoo Artist', salary: '', location: '', type: 'Full-Time', description: '', requirements: '' });
        } catch (e) {
            console.error("Post job error:", e);
            toast({ variant: 'destructive', title: "Sync Failed" });
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleApplyTrigger = (job: any) => {
        if (!user) {
            toast({ variant: 'destructive', title: "Auth Required", description: "Please register/login to begin onboarding." });
            return;
        }
        setSelectedJob(job);
        setIsOnboarding(true);
    };

    if (isOnboarding && selectedJob) {
        return <WorkerOnboardingPage jobId={selectedJob.id} jobData={selectedJob} />;
    }

    return (
        <div className="h-full bg-white dark:bg-[#0d1117] flex flex-col transition-all duration-500 overflow-hidden font-sans">
            
            <div className="p-4 sm:p-10 max-w-[1600px] mx-auto w-full space-y-8 shrink-0">
                <div className="flex flex-col md:flex-row items-center justify-between gap-6 border-b-[6px] border-black bg-white dark:bg-[#161b22] p-8 rounded-[3rem] shadow-2xl">
                    <div className="flex items-center gap-6">
                        <div className="p-4 bg-amber-500 rounded-3xl shadow-xl transform rotate-[-3deg] border-2 border-black"><Briefcase className="w-12 h-12 text-black" /></div>
                        <div>
                            <h1 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter leading-none text-foreground">Job House</h1>
                            <p className="text-[10px] font-black text-amber-600 uppercase tracking-[0.5em] mt-3 italic">SUPREME RECRUITMENT NETWORK</p>
                        </div>
                    </div>
                    <Button 
                        onClick={() => setIsPostDialogOpen(true)}
                        className="w-full md:w-auto h-16 px-10 bg-black text-white dark:bg-white dark:text-black font-black uppercase text-base rounded-2xl shadow-xl border-b-8 border-gray-600 active:border-b-0 transition-all"
                    >
                        <Plus className="mr-3 w-8 h-8" /> POST JOB SIGNAL
                    </Button>
                </div>

                <div className="relative group max-w-2xl mx-auto">
                    <Search className="absolute left-6 top-1/2 -translate-y-1/2 w-6 h-6 text-gray-400 group-focus-within:text-amber-500 transition-colors" />
                    <Input 
                        placeholder="Search for Positions, Skills, or Locations..." 
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        className="h-16 pl-16 bg-[#f1f3f5] dark:bg-black/40 border-[4px] border-black rounded-3xl font-black italic text-lg shadow-inner focus:ring-0 uppercase tracking-tighter"
                    />
                </div>
            </div>

            <ScrollArea className="flex-1">
                <div className="p-4 sm:p-10 max-w-[1600px] mx-auto space-y-12 pb-40">
                    {isLoading ? (
                        <div className="py-40 text-center"><Loader2 className="animate-spin mx-auto w-16 h-16 text-amber-500" /></div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8 sm:gap-10">
                            {filteredJobs.map((job) => (
                                <Card key={job.id} className="bg-white dark:bg-[#161b22] border-[4px] border-black rounded-[2.5rem] overflow-hidden group hover:border-amber-500 transition-all border-b-[15px] shadow-2xl relative flex flex-col active:translate-x-1 active:translate-y-1 active:shadow-none">
                                    <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-10 transition-opacity"><Briefcase className="w-24 h-24" /></div>
                                    <CardContent className="p-8 sm:p-10 space-y-6 flex-1">
                                        <div className="flex justify-between items-start">
                                            <Badge className="bg-amber-100 text-amber-700 border-none font-black text-[9px] px-3 h-6 uppercase">{job.type}</Badge>
                                            <Badge className="bg-black text-white border-none font-black text-[9px] h-6 px-3 uppercase italic">NEW SIGNAL</Badge>
                                        </div>
                                        <div className="space-y-1">
                                            <h3 className="text-xl sm:text-2xl font-black italic uppercase tracking-tighter text-foreground line-clamp-1">{job.title}</h3>
                                            <div className="flex items-center gap-2 text-gray-500">
                                                <Building2 className="w-3.5 h-3.5" />
                                                <span className="text-[10px] font-bold uppercase tracking-widest">{job.vendorName}</span>
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-2 gap-4 pt-4 border-t-2 border-black/5">
                                            <div className="space-y-1">
                                                <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest leading-none">PROPOSED SALARY</p>
                                                <p className="text-lg font-black text-[#00c853] italic">₹{job.salary}</p>
                                            </div>
                                            <div className="space-y-1">
                                                <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest leading-none">LOCATION NODE</p>
                                                <p className="text-sm font-black text-foreground uppercase italic truncate">{job.location || 'GLOBAL'}</p>
                                            </div>
                                        </div>
                                    </CardContent>
                                    <CardFooter className="p-6 bg-black/5 dark:bg-black/20 border-t-2 border-black/5 flex justify-between items-center gap-4">
                                        <Button onClick={() => handleApplyTrigger(job)} className="w-full h-12 bg-amber-500 hover:bg-amber-600 text-black font-black uppercase text-[10px] rounded-xl shadow-xl border-b-4 border-amber-950 active:border-b-0 transition-all">
                                            APPLY TO MISSION <Send className="ml-2 w-4 h-4" />
                                        </Button>
                                    </CardFooter>
                                </Card>
                            ))}
                        </div>
                    )}
                </div>
            </ScrollArea>

            {/* --- POST JOB DIALOG --- */}
            <Dialog open={isPostDialogOpen} onOpenChange={setIsPostDialogOpen}>
                <DialogContent className="max-w-[95vw] sm:max-w-3xl bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[3rem] p-0 overflow-hidden shadow-2xl m-2">
                    <DialogHeader className="p-8 bg-black text-white border-b-[8px] border-amber-500">
                        <DialogTitle className="text-2xl font-black italic uppercase tracking-tighter">Broadcast Job Signal</DialogTitle>
                        <DialogDescription className="text-gray-500 font-bold uppercase text-[9px] tracking-widest mt-1">Universal Recruitment Form</DialogDescription>
                    </DialogHeader>
                    <ScrollArea className="max-h-[70vh]">
                        <form onSubmit={handlePostJob} className="p-8 sm:p-10 space-y-8 bg-black/5 dark:bg-black/20">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 ml-1">Job Designation*</Label>
                                    <Input value={newJob.title} onChange={e => setNewJob({...newJob, title: e.target.value})} className="h-14 bg-white dark:bg-black border-2 border-black rounded-xl font-black uppercase italic px-6" placeholder="e.g. MASTER ARTIST" required />
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 ml-1">Proposed Salary*</Label>
                                    <Input value={newJob.salary} onChange={e => setNewJob({...newJob, salary: e.target.value})} className="h-14 bg-white dark:bg-black border-2 border-black rounded-xl font-black text-green-600 px-6" placeholder="e.g. 20000" required />
                                </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 ml-1">Work Location*</Label>
                                    <Input value={newJob.location} onChange={e => setNewJob({...newJob, location: e.target.value})} className="h-14 bg-white dark:bg-black border-2 border-black rounded-xl font-bold uppercase px-6" placeholder="CITY NAME" required />
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 ml-1">Employment Type</Label>
                                    <Select value={newJob.type} onValueChange={v => setNewJob({...newJob, type: v})}>
                                        <SelectTrigger className="h-14 bg-white dark:bg-black border-2 border-black rounded-xl font-black uppercase text-xs">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent className="bg-[#161b22] border-4 border-black text-white">
                                            {['Full-Time', 'Part-Time', 'Freelance', 'Internship'].map(t => <SelectItem key={t} value={t} className="font-black uppercase text-[10px]">{t}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-gray-500 ml-1">Skill Requirements</Label>
                                <Textarea value={newJob.requirements} onChange={e => setNewJob({...newJob, requirements: e.target.value})} className="bg-white dark:bg-black border-2 border-black min-h-[100px] rounded-xl font-medium p-6" placeholder="Describe mandatory skill nodes..." />
                            </div>
                        </form>
                    </ScrollArea>
                    <DialogFooter className="p-8 bg-black">
                        <Button onClick={handlePostJob} disabled={isSubmitting} className="w-full h-16 bg-amber-500 hover:bg-amber-600 text-black font-black uppercase rounded-2xl border-b-8 border-amber-950 active:border-b-0 transition-all">
                            {isSubmitting ? <Loader2 className="animate-spin mr-3" /> : <Send className="mr-3 w-6 h-6" />} PUBLISH JOB SIGNAL
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

        </div>
    );
}

