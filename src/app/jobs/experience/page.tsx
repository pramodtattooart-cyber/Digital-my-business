'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { 
    ChevronRight, 
    ArrowLeft, 
    Briefcase, 
    History, 
    TrendingUp, 
    Wallet, 
    ShieldCheck, 
    CheckCircle2, 
    Trash2, 
    Plus, 
    X,
    Loader2,
    MessageSquare,
    Rocket,
    Building2,
    HandHeart,
    Star,
    IndianRupee
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';

/**
 * 🔱 PAGE 5 — WORK EXPERIENCE & PROFESSIONAL BACKGROUND
 * Comprehensive professional profiling node.
 */

const respOptions = [
    "Customer Handling", "Direct Sales", "Field Marketing", "Lead Generation", "Telecalling", 
    "Product Promotion", "Digital Marketing", "Social Media Promotion", "Vendor/Business Visit", 
    "Customer Registration", "Payment Collection", "Team Handling", "Data Entry"
];

const leaveReasons = ["Career Growth", "Better Opportunity", "Salary", "Location", "Personal Reason", "Business Closed", "Contract Completed", "Other"];

export default function WorkExperiencePage() {
    const router = useRouter();
    const { toast } = useToast();

    const steps = [
        { id: '01', label: 'Personal' },
        { id: '02', label: 'Location' },
        { id: '03', label: 'Education' },
        { id: '04', label: 'Experience' },
        { id: '05', label: 'Resources' },
        { id: '06', label: 'Job' },
        { id: '07', label: 'Documents' },
    ];

    const [isSubmitting, setIsSubmitting] = useState(false);
    
    // Form States
    const [expStatus, setExpStatus] = useState<'Fresher' | 'Experienced'>('Fresher');
    
    const [currentJob, setCurrentJob] = useState({
        designation: '', company: '', location: '', joinDate: '', lastDate: '', totalExp: '', type: 'Full Time'
    });

    const [prevJobs, setPrevJobs] = useState<any[]>([]);
    const [hasOtherJobs, setHasOtherJobs] = useState<'Yes' | 'No'>('No');

    const [salesMarketing, setSalesMarketing] = useState({
        inSales: 'No', inMarketing: 'No', inField: 'No', handleCustomer: 'No', desc: ''
    });

    const [responsibilities, setResponsibilities] = useState<string[]>([]);
    const [otherResp, setOtherResp] = useState('');

    const [income, setIncome] = useState({ prev: '', current: '', expected: '' });
    const [leaveReason, setLeaveReason] = useState('');
    const [otherLeaveReason, setOtherLeaveReason] = useState('');

    const [profSummary, setProfSummary] = useState('');
    const charLimit = 500;

    // Load from LocalStorage
    useEffect(() => {
        const saved = localStorage.getItem('job_app_experience');
        if (saved) {
            try {
                const data = JSON.parse(saved);
                setExpStatus(data.expStatus || 'Fresher');
                setCurrentJob(data.currentJob || {});
                setPrevJobs(data.prevJobs || []);
                setHasOtherJobs(data.hasOtherJobs || 'No');
                setSalesMarketing(data.salesMarketing || {});
                setResponsibilities(data.responsibilities || []);
                setIncome(data.income || {});
                setLeaveReason(data.leaveReason || '');
                setProfSummary(data.profSummary || '');
            } catch (e) { console.error("Sync Error"); }
        }
    }, []);

    const toggleResp = (val: string) => {
        setResponsibilities(prev => prev.includes(val) ? prev.filter(x => x !== val) : [...prev, val]);
    };

    const handleAddPrevJob = () => {
        setPrevJobs([...prevJobs, { id: Date.now(), company: '', role: '', type: '', loc: '', duration: '', reason: '' }]);
    };

    const removePrevJob = (id: number) => {
        setPrevJobs(prevJobs.filter(j => j.id !== id));
    };

    const updatePrevJob = (id: number, field: string, val: string) => {
        setPrevJobs(prevJobs.map(j => j.id === id ? { ...j, [field]: val } : j));
    };

    const validate = () => {
        if (!expStatus) {
            toast({ variant: 'destructive', title: 'Status Required', description: 'Please select if you are a Fresher or Experienced.' });
            return false;
        }
        if (expStatus === 'Experienced') {
            if (!currentJob.designation || !currentJob.company) {
                toast({ variant: 'destructive', title: 'Details Needed', description: 'Please enter your current/recent job details.' });
                return false;
            }
        }
        return true;
    };

    const handleSaveAndContinue = () => {
        if (!validate()) return;
        setIsSubmitting(true);
        const masterData = { expStatus, currentJob, prevJobs, hasOtherJobs, salesMarketing, responsibilities, otherResp, income, leaveReason, otherLeaveReason, profSummary };
        
        setTimeout(() => {
            localStorage.setItem('job_app_experience', JSON.stringify(masterData));
            setIsSubmitting(false);
            toast({ title: 'Experience Logged ✓', description: 'Proceeding to Resources & Assets.' });
            router.push('/jobs/resources'); // 🔱 NAVIGATION TO PAGE 6 🔱
        }, 800);
    };

    return (
        <div className="min-h-screen bg-white text-black font-sans selection:bg-blue-500 selection:text-white overflow-x-hidden text-left">
            <div className="fixed inset-0 z-0 pointer-events-none opacity-40">
                <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] bg-[#bae6fd] blur-[120px] rounded-full"></div>
                <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] bg-[#fbcfe8] blur-[120px] rounded-full"></div>
            </div>

            <ScrollArea className="h-screen w-full relative z-10">
                <div className="max-w-5xl mx-auto px-6 pt-10 pb-32 space-y-12">
                    
                    {/* Progress Node */}
                    <div className="flex items-center justify-between overflow-x-auto no-scrollbar gap-4 pb-4 animate-in fade-in slide-in-from-top-4 duration-700">
                        {steps.map((step) => {
                            const stepId = parseInt(step.id);
                            const isActive = step.id === '04';
                            const isDone = stepId < 4;
                            return (
                                <div key={step.id} className="flex flex-col items-center min-w-[70px] gap-2">
                                    <div className={cn(
                                        "w-10 h-10 rounded-full flex items-center justify-center font-black text-xs border-[3px] transition-all",
                                        isActive ? "bg-blue-600 border-black text-white shadow-lg scale-110" : (isDone ? "bg-emerald-500 border-black text-white" : "bg-white border-gray-200 text-gray-400")
                                    )}>
                                        {isDone ? <CheckCircle2 className="w-5 h-5" /> : step.id}
                                    </div>
                                    <span className={cn("text-[8px] font-black uppercase tracking-widest", isActive ? "text-blue-600" : "text-gray-300")}>{step.label}</span>
                                </div>
                            );
                        })}
                    </div>

                    {/* Header */}
                    <div className="text-left space-y-2 px-2 animate-in fade-in slide-in-from-left duration-700">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-blue-600 rounded-2xl shadow-xl border-2 border-black rotate-[-3deg] text-white">
                                <Briefcase className="w-8 h-8" />
                            </div>
                            <div>
                                <h1 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter leading-none">Experience Hub</h1>
                                <p className="text-gray-500 font-bold uppercase text-[10px] sm:text-xs tracking-widest mt-2 italic">अपने पिछले काम और professional experience की सही जानकारी दें।</p>
                            </div>
                        </div>
                    </div>

                    {/* 🔱 SECTION 1: EXPERIENCE TOGGLE 🔱 */}
                    <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden animate-in zoom-in-95 duration-700">
                        <CardContent className="p-10 flex flex-col items-center gap-8">
                             <Label className="text-sm font-black uppercase text-gray-400 tracking-[0.4em]">CURRENT STATUS SIGNAL</Label>
                             <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 w-full max-w-2xl">
                                 <div 
                                    onClick={() => setExpStatus('Fresher')}
                                    className={cn(
                                        "p-10 rounded-[2rem] border-4 flex flex-col items-center justify-center gap-4 cursor-pointer transition-all active:scale-95 shadow-xl relative overflow-hidden group",
                                        expStatus === 'Fresher' ? "bg-blue-600 border-black text-white shadow-blue-500/20" : "bg-gray-50 border-black/5 text-gray-400"
                                    )}
                                 >
                                    {expStatus === 'Fresher' && <div className="absolute top-0 right-0 p-3 bg-white/20 rounded-bl-[1.5rem]"><CheckCircle2 className="w-6 h-6"/></div>}
                                    <div className={cn("p-4 rounded-2xl transition-all", expStatus === 'Fresher' ? "bg-white/20 rotate-[-4deg]" : "bg-black/5")}>
                                        <HandHeart className={cn("w-10 h-10", expStatus === 'Fresher' ? "text-white" : "text-gray-300")} />
                                    </div>
                                    <span className="text-2xl font-black uppercase italic tracking-tighter">Fresher</span>
                                 </div>

                                 <div 
                                    onClick={() => setExpStatus('Experienced')}
                                    className={cn(
                                        "p-10 rounded-[2rem] border-4 flex flex-col items-center justify-center gap-4 cursor-pointer transition-all active:scale-95 shadow-xl relative overflow-hidden group",
                                        expStatus === 'Experienced' ? "bg-emerald-600 border-black text-white shadow-emerald-500/20" : "bg-gray-50 border-black/5 text-gray-400"
                                    )}
                                 >
                                    {expStatus === 'Experienced' && <div className="absolute top-0 right-0 p-3 bg-white/20 rounded-bl-[1.5rem]"><CheckCircle2 className="w-6 h-6"/></div>}
                                    <div className={cn("p-4 rounded-2xl transition-all", expStatus === 'Experienced' ? "bg-white/20 rotate-[4deg]" : "bg-black/5")}>
                                        <ShieldCheck className={cn("w-10 h-10", expStatus === 'Experienced' ? "text-white" : "text-gray-300")} />
                                    </div>
                                    <span className="text-2xl font-black uppercase italic tracking-tighter">Experienced</span>
                                 </div>
                             </div>
                        </CardContent>
                    </Card>

                    {expStatus === 'Fresher' ? (
                        <div className="animate-in fade-in zoom-in-95 duration-500">
                            <Card className="bg-blue-50 border-4 border-dashed border-blue-200 rounded-[2.5rem] p-20 flex flex-col items-center justify-center text-center gap-6 opacity-60">
                                <Rocket className="w-20 h-20 text-blue-300 animate-bounce" />
                                <div className="space-y-2">
                                    <h3 className="text-2xl font-black italic uppercase text-blue-400">Fresh Start Node</h3>
                                    <p className="text-[10px] font-bold uppercase tracking-widest text-blue-300">Proceeding with Zero Previous Work Experience indexed.</p>
                                </div>
                            </Card>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 animate-in slide-in-from-bottom-8 duration-700">
                            
                            {/* 🔱 CURRENT / RECENT JOB 🔱 */}
                            <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col">
                                <CardHeader className="bg-black text-white p-6 border-b-[6px] border-emerald-600">
                                    <CardTitle className="text-xl font-black uppercase italic tracking-widest flex items-center gap-3"><History className="w-5 h-5 text-emerald-500" /> Active Pulse (Current Job)</CardTitle>
                                </CardHeader>
                                <CardContent className="p-8 space-y-6">
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-gray-500">Job / Designation*</Label>
                                        <Input value={currentJob.designation} onChange={e => setCurrentJob({...currentJob, designation: e.target.value.toUpperCase()})} className="h-12 bg-gray-50 border-2 border-black/5 rounded-xl font-bold uppercase text-xs" placeholder="e.g. SALES EXECUTIVE" />
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-gray-500">Company Name*</Label>
                                        <Input value={currentJob.company} onChange={e => setCurrentJob({...currentJob, company: e.target.value.toUpperCase()})} className="h-12 bg-gray-50 border-2 border-black/5 rounded-xl font-bold uppercase text-xs" placeholder="NAME OF BUSINESS" />
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-black uppercase text-gray-500">Join Date</Label>
                                            <Input type="date" value={currentJob.joinDate} onChange={e => setCurrentJob({...currentJob, joinDate: e.target.value})} className="h-12 bg-gray-50 border-2 border-black/5 rounded-xl text-xs" />
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-black uppercase text-gray-500">Type</Label>
                                            <Select value={currentJob.type} onValueChange={v => setCurrentJob({...currentJob, type: v})}>
                                                <SelectTrigger className="h-12 bg-gray-50 border-2 border-black/5 rounded-xl font-black uppercase text-[10px]"><SelectValue /></SelectTrigger>
                                                <SelectContent className="bg-white border-2 border-black">
                                                    {["Full Time", "Part Time", "Freelance", "Contract", "Self Employed"].map(t => <SelectItem key={t} value={t} className="font-black text-[10px] uppercase">{t}</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* 🔱 INCOME LOG 🔱 */}
                            <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col">
                                <CardHeader className="bg-black text-white p-6 border-b-[6px] border-blue-600">
                                    <CardTitle className="text-xl font-black uppercase italic tracking-widest flex items-center gap-3"><Wallet className="w-5 h-5 text-blue-500" /> Capital Magnitude (Income)</CardTitle>
                                </CardHeader>
                                <CardContent className="p-8 space-y-6">
                                    <div className="space-y-4">
                                        <div className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl border-2 border-black/5">
                                            <div className="space-y-0.5">
                                                <Label className="text-[9px] font-black text-gray-400 uppercase">Current / Last Salary</Label>
                                                <Input type="number" value={income.current} onChange={e => setIncome({...income, current: e.target.value})} className="h-10 bg-transparent border-none p-0 font-black text-2xl text-blue-600 focus-visible:ring-0 shadow-none" placeholder="0.00" />
                                            </div>
                                            <div className="p-3 bg-blue-500/10 rounded-xl"><IndianRupee className="w-6 h-6 text-blue-600" /></div>
                                        </div>
                                        <div className="flex items-center justify-between p-4 bg-emerald-50 rounded-2xl border-2 border-emerald-500/20">
                                            <div className="space-y-0.5">
                                                <Label className="text-[9px] font-black text-emerald-600 uppercase">Expected Salary Node</Label>
                                                <Input type="number" value={income.expected} onChange={e => setIncome({...income, expected: e.target.value})} className="h-10 bg-transparent border-none p-0 font-black text-2xl text-emerald-600 focus-visible:ring-0 shadow-none" placeholder="0.00" />
                                            </div>
                                            <div className="p-3 bg-emerald-500/10 rounded-xl"><TrendingUp className="w-6 h-6 text-emerald-600" /></div>
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-gray-500">Reason for Leaving</Label>
                                        <Select value={leaveReason} onValueChange={setLeaveReason}>
                                            <SelectTrigger className="h-14 bg-gray-50 border-2 border-black/5 rounded-xl font-black uppercase text-[10px] italic"><SelectValue placeholder="SELECT REASON" /></SelectTrigger>
                                            <SelectContent className="bg-white border-2 border-black">
                                                {leaveReasons.map(r => <SelectItem key={r} value={r} className="font-black text-[10px] uppercase">{r}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                        {leaveReason === 'Other' && <Input value={otherLeaveReason} onChange={e => setOtherLeaveReason(e.target.value)} className="mt-2 h-10 bg-gray-50 border-2 border-black/5 rounded-lg text-xs" placeholder="SPECIFY REASON" />}
                                    </div>
                                </CardContent>
                            </Card>

                            {/* 🔱 SALES & MARKETING MATRIX 🔱 */}
                            <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col lg:col-span-2">
                                <CardHeader className="bg-black text-white p-6 border-b-[6px] border-pink-600 flex flex-row items-center justify-between">
                                    <CardTitle className="text-xl font-black uppercase italic tracking-widest flex items-center gap-3"><Star className="w-5 h-5 text-pink-500" /> Sales & Marketing Matrix</CardTitle>
                                </CardHeader>
                                <CardContent className="p-8 sm:p-12 space-y-12 text-left">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                                        <div className="space-y-6">
                                            <h4 className="text-sm font-black italic uppercase flex items-center gap-3"><TrendingUp className="w-4 h-4 text-blue-500" /> Proficiency Signal</h4>
                                            <div className="space-y-4">
                                                {[
                                                    { id: 'inSales', label: 'Have you worked in Sales?' },
                                                    { id: 'inMarketing', label: 'Have you worked in Marketing?' },
                                                    { id: 'inField', label: 'Have you worked in Field Marketing?' },
                                                    { id: 'handleCustomer', label: 'Have you handled customers directly?' },
                                                ].map(q => (
                                                    <div key={q.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border-2 border-black/5">
                                                        <span className="text-[11px] font-black uppercase italic tracking-tight">{q.label}</span>
                                                        <RadioGroup value={(salesMarketing as any)[q.id]} onValueChange={v => setSalesMarketing({...salesMarketing, [q.id]: v})} className="flex gap-4">
                                                            <div className="flex items-center space-x-1"><RadioGroupItem value="Yes" id={`${q.id}-y`} className="w-4 h-4 border-black text-blue-600"/><Label htmlFor={`${q.id}-y`} className="text-[10px] font-black uppercase">YES</Label></div>
                                                            <div className="flex items-center space-x-1"><RadioGroupItem value="No" id={`${q.id}-n`} className="w-4 h-4 border-black text-red-600"/><Label htmlFor={`${q.id}-n`} className="text-[10px] font-black uppercase">NO</Label></div>
                                                        </RadioGroup>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="space-y-6">
                                            <h4 className="text-sm font-black italic uppercase flex items-center gap-3"><CheckCircle2 className="w-4 h-4 text-emerald-500" /> Previous Responsibilities</h4>
                                            <div className="grid grid-cols-2 gap-x-6 gap-y-4">
                                                {respOptions.map(opt => (
                                                    <div key={opt} className="flex items-center space-x-3">
                                                        <Checkbox id={opt} checked={responsibilities.includes(opt)} onCheckedChange={() => toggleResp(opt)} className="w-5 h-5 border-2 border-black rounded-lg data-[state=checked]:bg-emerald-600" />
                                                        <Label htmlFor={opt} className="text-[10px] font-bold uppercase tracking-tight text-gray-500 cursor-pointer">{opt}</Label>
                                                    </div>
                                                ))}
                                                <div className="col-span-2 space-y-2 mt-2">
                                                    <Label className="text-[9px] font-black uppercase text-gray-400">Other Responsibility</Label>
                                                    <Input value={otherResp} onChange={e => setOtherResp(e.target.value)} className="h-10 bg-gray-50 border-2 border-black/5 rounded-lg text-xs" />
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="space-y-4 border-t-2 border-dashed border-gray-100 pt-10 text-left">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1 flex items-center gap-3"><MessageSquare className="w-4 h-4 text-pink-500" /> Professional Summary (Achievements)</Label>
                                        <div className="relative">
                                            <Textarea 
                                                value={profSummary} 
                                                onChange={e => setProfSummary(e.target.value.slice(0, charLimit))} 
                                                className="min-h-[150px] bg-gray-50 border-4 border-black rounded-[2rem] p-8 font-medium text-sm italic focus-visible:ring-0 shadow-inner" 
                                                placeholder="अपने previous work, responsibilities, skills और achievements के बारे में संक्षेप में बताएं।"
                                            />
                                            <div className={cn("absolute bottom-6 right-8 text-[10px] font-black uppercase tracking-widest", profSummary.length >= charLimit ? "text-red-500" : "text-gray-400")}>
                                                {profSummary.length} / {charLimit} NODES
                                            </div>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* 🔱 PREVIOUS JOB HISTORY 🔱 */}
                            <Card className="bg-white dark:bg-[#161b22] border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col lg:col-span-2">
                                <CardHeader className="bg-black text-white p-6 border-b-[6px] border-blue-500 flex flex-row items-center justify-between">
                                    <div className="space-y-1 text-left">
                                        <CardTitle className="text-xl font-black uppercase italic tracking-widest flex items-center gap-3"><History className="w-5 h-5 text-blue-400" /> Historic Work Logs</CardTitle>
                                        <p className="text-[8px] font-bold text-gray-500 uppercase tracking-widest">Have you worked for any other company/business?</p>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <RadioGroup value={hasOtherJobs} onValueChange={v => setHasOtherJobs(v as any)} className="flex gap-4 mr-6">
                                            <div className="flex items-center space-x-1"><RadioGroupItem value="Yes" id="oj-y" className="border-white text-white"/><Label htmlFor="oj-y" className="text-[10px] font-black uppercase text-white">YES</Label></div>
                                            <div className="flex items-center space-x-1"><RadioGroupItem value="No" id="oj-n" className="border-white text-white"/><Label htmlFor="oj-n" className="text-[10px] font-black uppercase text-white">NO</Label></div>
                                        </RadioGroup>
                                        {hasOtherJobs === 'Yes' && <Button onClick={handleAddPrevJob} size="sm" className="bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-[8px] rounded-lg shadow-lg">ADD LOG</Button>}
                                    </div>
                                </CardHeader>
                                <CardContent className="p-8">
                                    {hasOtherJobs === 'Yes' && prevJobs.length > 0 ? (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-left">
                                            {prevJobs.map((job) => (
                                                <div key={job.id} className="p-6 bg-gray-50 rounded-[2rem] border-4 border-black/5 relative group animate-in slide-in-from-top-4">
                                                    <Button onClick={() => removePrevJob(job.id)} variant="ghost" size="icon" className="absolute top-4 right-4 h-8 w-8 text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 className="w-5 h-5"/></Button>
                                                    <div className="space-y-4">
                                                        <div className="flex items-center gap-4 mb-4">
                                                            <div className="p-3 bg-blue-600/10 rounded-xl"><Building2 className="w-5 h-5 text-blue-600" /></div>
                                                            <div className="space-y-0.5">
                                                                <h5 className="text-xs font-black uppercase italic truncate max-w-[150px]">{job.company || 'VEND_NODE'}</h5>
                                                                <p className="text-[8px] font-bold text-gray-400 uppercase tracking-widest">Historical Asset</p>
                                                            </div>
                                                        </div>
                                                        <div className="grid grid-cols-1 gap-4">
                                                            <div className="grid grid-cols-2 gap-4">
                                                                <div className="space-y-1">
                                                                    <Label className="text-[8px] font-black text-gray-400 uppercase">Designation</Label>
                                                                    <Input value={job.role} onChange={e => updatePrevJob(job.id, 'role', e.target.value.toUpperCase())} className="h-9 bg-white border-2 border-black/5 rounded-lg font-bold text-[10px]" />
                                                                </div>
                                                                <div className="space-y-1">
                                                                    <Label className="text-[8px] font-black text-gray-400 uppercase">Duration</Label>
                                                                    <Input value={job.duration} onChange={e => updatePrevJob(job.id, 'duration', e.target.value)} className="h-9 bg-white border-2 border-black/5 rounded-lg font-bold text-[10px]" placeholder="e.g. 2 YEARS" />
                                                                </div>
                                                            </div>
                                                            <div className="space-y-1">
                                                                <Label className="text-[8px] font-black text-gray-400 uppercase">Reason for leaving</Label>
                                                                <Input value={job.reason} onChange={e => updatePrevJob(job.id, 'reason', e.target.value)} className="h-9 bg-white border-2 border-black/5 rounded-lg font-bold text-[10px]" />
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="py-20 text-center opacity-20 grayscale flex flex-col items-center gap-6">
                                            <History className="w-16 h-16" />
                                            <p className="text-[10px] font-black uppercase tracking-[0.5em] italic">No Historic Archives Linked</p>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                        </div>
                    )}

                    {/* Bottom Action Bar */}
                    <div className="flex flex-col sm:flex-row gap-6 pt-10 animate-in fade-in slide-in-from-bottom-6 duration-1000">
                        <Button 
                            variant="outline" 
                            onClick={() => router.push('/jobs/education')}
                            className="w-full sm:w-auto h-16 sm:h-20 px-12 border-[4px] border-black rounded-3xl font-black uppercase italic tracking-widest text-xs hover:bg-white shadow-lg active:translate-y-1 transition-all"
                        >
                            <ArrowLeft className="mr-3 h-5 w-5" /> BACK
                        </Button>
                        
                        <Button 
                            onClick={handleSaveAndContinue}
                            disabled={isSubmitting}
                            className="flex-1 h-16 sm:h-20 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase italic tracking-[0.1em] text-sm sm:text-xl rounded-3xl shadow-[0_20px_40px_rgba(37,99,235,0.3)] border-b-[10px] border-blue-950 active:border-b-0 active:translate-y-2 transition-all group"
                        >
                            {isSubmitting ? <Loader2 className="animate-spin mr-3" /> : <ShieldCheck className="mr-3 h-6 w-6 sm:h-8 sm:w-8 group-hover:rotate-12 transition-transform" />}
                            SAVE & CONTINUE <ChevronRight className="ml-2 h-6 w-6" />
                        </Button>
                    </div>

                    <div className="text-center opacity-30 pt-10 pb-10">
                         <p className="text-[10px] font-black uppercase tracking-[1em] italic text-gray-500">SUPREME RECRUITMENT HUB • PROFESSIONAL ARCHIVE</p>
                    </div>
                </div>
            </ScrollArea>
        </div>
    );
}
