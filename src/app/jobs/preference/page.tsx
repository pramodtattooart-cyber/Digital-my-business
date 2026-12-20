'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { 
    ChevronRight, 
    ArrowLeft, 
    Briefcase, 
    MapPin, 
    Clock, 
    Calendar, 
    Zap, 
    ShieldCheck, 
    CheckCircle2, 
    Target, 
    MousePointer2, 
    Smartphone, 
    Users, 
    TrendingUp, 
    MessageSquare,
    Loader2,
    Check,
    X,
    LayoutGrid,
    Search,
    ListTodo,
    IndianRupee,
    Info
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

/**
 * 🔱 PAGE 7 — JOB PREFERENCE & AVAILABILITY
 * Detailed candidate work interest node.
 */

const jobTypes = [
    { id: 'marketing', label: 'Field Marketing', icon: TrendingUp },
    { id: 'sales', label: 'Sales', icon: Briefcase },
    { id: 'bd', label: 'Business Development', icon: Zap },
    { id: 'vendor', label: 'Vendor Registration', icon: LayoutGrid },
    { id: 'acquisition', label: 'Customer Acquisition', icon: Users },
    { id: 'digital', label: 'Digital Promotion', icon: Smartphone },
];

const workModes = [
    { id: 'Full Time', label: 'Full Time', desc: 'Complete dedication node' },
    { id: 'Part Time', label: 'Part Time', desc: 'Specific shift sync' },
    { id: 'Flexible', label: 'Flexible', desc: 'Hybrid temporal flow' },
];

const daysList = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export default function JobPreferencePage() {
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
    const [selectedJobTypes, setSelectedJobTypes] = useState<string[]>([]);
    const [workType, setWorkType] = useState('Full Time');
    const [workArea, setWorkArea] = useState('Current City');
    const [travelDist, setTravelDist] = useState('10 KM');
    const [selectedDays, setSelectedDays] = useState<string[]>(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]);
    const [workHours, setWorkHours] = useState('Full Day');
    const [joinTime, setJoinTime] = useState('Immediately');
    const [expectedIncome, setExpectedIncome] = useState('');
    const [jobInterest, setJobInterest] = useState('');
    
    const [preferences, setPreferences] = useState({
        fieldVisit: 'Yes',
        meetOwners: 'Yes',
        explainApp: 'Yes',
        useApp: 'Yes'
    });

    const charLimit = 300;

    // Load from LocalStorage
    useEffect(() => {
        const saved = localStorage.getItem('job_app_preference');
        if (saved) {
            try {
                const data = JSON.parse(saved);
                if (data.selectedJobTypes) setSelectedJobTypes(data.selectedJobTypes);
                if (data.workType) setWorkType(data.workType);
                if (data.workArea) setWorkArea(data.workArea);
                if (data.selectedDays) setSelectedDays(data.selectedDays);
                if (data.workHours) setWorkHours(data.workHours);
                if (data.joinTime) setJoinTime(data.joinTime);
                if (data.expectedIncome) setExpectedIncome(data.expectedIncome);
                if (data.jobInterest) setJobInterest(data.jobInterest);
                if (data.preferences) setPreferences(data.preferences);
            } catch (e) { console.error("Sync Error in Preference Node"); }
        }
    }, []);

    const toggleJobType = (id: string) => {
        setSelectedJobTypes(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
    };

    const toggleDay = (day: string) => {
        setSelectedDays(prev => prev.includes(day) ? prev.filter(x => x !== day) : [...prev, day]);
    };

    const selectAllDays = () => setSelectedDays(daysList);

    const validate = () => {
        if (selectedJobTypes.length === 0) {
            toast({ variant: 'destructive', title: 'Job Type Needed', description: 'Select at least one job type signal.' });
            return false;
        }
        if (!selectedDays.length) {
            toast({ variant: 'destructive', title: 'Availability Needed', description: 'Select your working days.' });
            return false;
        }
        return true;
    };

    const handleSaveAndContinue = () => {
        if (!validate()) return;
        setIsSubmitting(true);
        
        const masterData = { selectedJobTypes, workType, workArea, travelDist, selectedDays, workHours, joinTime, expectedIncome, jobInterest, preferences };
        
        setTimeout(() => {
            localStorage.setItem('job_app_preference', JSON.stringify(masterData));
            setIsSubmitting(false);
            toast({ title: 'Preferences Synced ✓', description: 'Proceeding to Document Verification.' });
            router.push('/jobs/documents'); 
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
                    
                    {/* Progress Indicator Node */}
                    <div className="flex items-center justify-between overflow-x-auto no-scrollbar gap-4 pb-4 animate-in fade-in slide-in-from-top-4 duration-700">
                        {steps.map((step) => {
                            const stepId = parseInt(step.id);
                            const isActive = step.id === '06';
                            const isDone = stepId < 6;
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
                                <Target className="w-8 h-8" />
                            </div>
                            <div>
                                <h1 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter leading-none">Job Preference</h1>
                                <p className="text-gray-500 font-bold uppercase text-[10px] sm:text-xs tracking-widest mt-2 italic">अपनी पसंदीदा job, working location और availability की जानकारी दें।</p>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 animate-in slide-in-from-bottom-8 duration-700">
                        
                        {/* 1. PREFERRED JOB TYPE */}
                        <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col lg:col-span-2">
                            <CardHeader className="bg-black text-white p-6 border-b-[6px] border-blue-600">
                                <CardTitle className="text-xl font-black uppercase italic tracking-widest flex items-center gap-3"><Zap className="w-5 h-5 text-blue-500" /> Job Matrix Selection</CardTitle>
                            </CardHeader>
                            <CardContent className="p-8 space-y-8">
                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">आप किस प्रकार का काम करना चाहते हैं?* (Select Multi)</Label>
                                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                                    {jobTypes.map(job => (
                                        <div 
                                            key={job.id}
                                            onClick={() => toggleJobType(job.id)}
                                            className={cn(
                                                "p-6 rounded-[1.5rem] border-4 flex flex-col items-center justify-center gap-3 cursor-pointer transition-all active:scale-95 shadow-lg relative overflow-hidden group",
                                                selectedJobTypes.includes(job.id) ? "bg-blue-600 border-black text-white shadow-blue-500/20" : "bg-gray-50 border-black/5 text-gray-400"
                                            )}
                                        >
                                            {selectedJobTypes.includes(job.id) && <CheckCircle2 className="absolute top-2 right-2 w-4 h-4 text-white animate-in zoom-in" />}
                                            <job.icon className={cn("w-8 h-8 transition-transform group-hover:scale-110", selectedJobTypes.includes(job.id) ? "text-white" : "text-gray-300")} />
                                            <span className="text-[8px] font-black uppercase text-center leading-tight tracking-tighter">{job.label}</span>
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>

                        {/* 2. WORKING TYPE */}
                        <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col text-left">
                            <CardHeader className="bg-black text-white p-6 border-b-[6px] border-pink-600">
                                <CardTitle className="text-xl font-black uppercase italic tracking-widest flex items-center gap-3"><Clock className="w-5 h-5 text-pink-500" /> Working Protocol</CardTitle>
                            </CardHeader>
                            <CardContent className="p-8 space-y-6">
                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest">आप किस प्रकार काम करना चाहते हैं?*</Label>
                                <div className="space-y-4">
                                    {workModes.map(mode => (
                                        <div 
                                            key={mode.id}
                                            onClick={() => setWorkType(mode.id)}
                                            className={cn(
                                                "p-4 rounded-2xl border-4 flex items-center justify-between cursor-pointer transition-all group",
                                                workType === mode.id ? "bg-pink-600 border-black text-white" : "bg-gray-50 border-black/5"
                                            )}
                                        >
                                            <div className="space-y-0.5">
                                                <h4 className="font-black uppercase italic text-xs tracking-tighter">{mode.label}</h4>
                                                <p className={cn("text-[8px] font-bold uppercase", workType === mode.id ? "text-white/60" : "text-gray-400")}>{mode.desc}</p>
                                            </div>
                                            <div className={cn("w-6 h-6 rounded-full border-4 flex items-center justify-center", workType === mode.id ? "border-white bg-white" : "border-black/5 bg-transparent")}>
                                                {workType === mode.id && <Check className="w-4 h-4 text-pink-600" />}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>

                        {/* 3. WORKING LOCATION */}
                        <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col text-left">
                            <CardHeader className="bg-black text-white p-6 border-b-[6px] border-emerald-600">
                                <CardTitle className="text-xl font-black uppercase italic tracking-widest flex items-center gap-3"><MapPin className="w-5 h-5 text-emerald-500" /> Geographical Node</CardTitle>
                            </CardHeader>
                            <CardContent className="p-8 space-y-6">
                                <div className="space-y-4">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest">आप कहाँ काम करना पसंद करेंगे?*</Label>
                                    <Select value={workArea} onValueChange={setWorkArea}>
                                        <SelectTrigger className="h-14 bg-gray-50 border-2 border-black/5 rounded-xl font-black uppercase text-xs italic"><SelectValue /></SelectTrigger>
                                        <SelectContent className="bg-white border-2 border-black">
                                            {["Current City", "Nearby Areas", "Multiple Locations", "Anywhere in Assigned Area"].map(opt => <SelectItem key={opt} value={opt} className="font-black text-[10px] uppercase">{opt}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>

                                {workArea === 'Nearby Areas' && (
                                    <div className="space-y-4 pt-4 border-t-2 border-dashed border-gray-100 animate-in fade-in duration-500">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest">Preferred Travel Distance</Label>
                                        <div className="grid grid-cols-3 gap-2">
                                            {["5 KM", "10 KM", "20 KM", "30 KM+", "Flexible"].map(dist => (
                                                <Button 
                                                    key={dist}
                                                    variant={travelDist === dist ? 'default' : 'outline'}
                                                    onClick={() => setTravelDist(dist)}
                                                    className={cn("h-10 text-[9px] font-black uppercase rounded-lg border-2", travelDist === dist ? "bg-emerald-600 text-white border-black" : "border-black/5")}
                                                >
                                                    {dist}
                                                </Button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* 4. AVAILABILITY HUB */}
                        <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col lg:col-span-2 text-left">
                            <CardHeader className="bg-black text-white p-6 border-b-[6px] border-purple-600 flex flex-row items-center justify-between">
                                <CardTitle className="text-xl font-black uppercase italic tracking-widest flex items-center gap-3"><Calendar className="w-5 h-5 text-purple-500" /> Availability Matrix</CardTitle>
                                <Button size="sm" onClick={selectAllDays} className="bg-purple-600 hover:bg-purple-700 text-white font-black uppercase text-[8px] rounded-lg">SELECT ALL DAYS</Button>
                            </CardHeader>
                            <CardContent className="p-8 sm:p-12 space-y-12">
                                <div className="space-y-6">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest">आप किन दिनों में काम कर सकते हैं?* (Multi-Select)</Label>
                                    <div className="flex flex-wrap gap-3">
                                        {daysList.map(day => (
                                            <Badge 
                                                key={day}
                                                onClick={() => toggleDay(day)}
                                                className={cn(
                                                    "cursor-pointer px-6 py-2.5 rounded-xl font-black uppercase text-[9px] border-2 transition-all active:scale-95",
                                                    selectedDays.includes(day) ? "bg-purple-600 text-white border-black shadow-lg" : "bg-gray-50 text-gray-400 border-black/5 hover:border-black"
                                                )}
                                            >
                                                {day}
                                            </Badge>
                                        ))}
                                    </div>
                                </div>

                                <div className="h-[2px] w-full bg-gray-50"></div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                                    <div className="space-y-6">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest">आप किस समय काम कर सकते हैं?*</Label>
                                        <div className="grid grid-cols-2 gap-3">
                                            {["Morning", "Afternoon", "Evening", "Full Day", "Flexible"].map(h => (
                                                <Button 
                                                    key={h}
                                                    variant={workHours === h ? 'default' : 'outline'}
                                                    onClick={() => setWorkHours(h)}
                                                    className={cn("h-12 text-[10px] font-black uppercase rounded-xl border-2", workHours === h ? "bg-blue-600 text-white border-black" : "border-black/5")}
                                                >
                                                    {h}
                                                </Button>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="space-y-6">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest">आप कब से काम शुरू कर सकते हैं?*</Label>
                                        <Select value={joinTime} onValueChange={setJoinTime}>
                                            <SelectTrigger className="h-14 bg-gray-50 border-2 border-black/5 rounded-xl font-black uppercase text-xs italic"><SelectValue /></SelectTrigger>
                                            <SelectContent className="bg-white border-2 border-black">
                                                {["Immediately", "Within 7 Days", "Within 15 Days", "Within 30 Days", "Other Date"].map(opt => <SelectItem key={opt} value={opt} className="font-black text-[10px] uppercase">{opt}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* 5. WORK PREFERENCES */}
                        <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col text-left">
                            <CardHeader className="bg-black text-white p-6 border-b-[6px] border-blue-500">
                                <CardTitle className="text-xl font-black uppercase italic tracking-widest flex items-center gap-3"><ShieldCheck className="w-5 h-5 text-blue-500" /> Work Preferences</CardTitle>
                            </CardHeader>
                            <CardContent className="p-8 space-y-6">
                                {[
                                    { id: 'fieldVisit', label: 'Are you comfortable with field visits?' },
                                    { id: 'meetOwners', label: 'Are you comfortable meeting business owners?' },
                                    { id: 'explainApp', label: 'Are you comfortable explaining BillBook Pro?' },
                                    { id: 'useApp', label: 'Are you comfortable using mobile applications?' },
                                ].map(q => (
                                    <div key={q.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border-2 border-black/5">
                                        <span className="text-[11px] font-black uppercase italic tracking-tight leading-tight max-w-[200px]">{q.label}</span>
                                        <RadioGroup value={(preferences as any)[q.id]} onValueChange={v => setPreferences({...preferences, [q.id]: v})} className="flex gap-4">
                                            <div className="flex items-center space-x-1"><RadioGroupItem value="Yes" id={`${q.id}-y`} className="w-4 h-4 border-black text-blue-600"/><Label htmlFor={`${q.id}-y`} className="text-[10px] font-black uppercase">YES</Label></div>
                                            <div className="flex items-center space-x-1"><RadioGroupItem value="No" id={`${q.id}-n`} className="w-4 h-4 border-black text-red-600"/><Label htmlFor={`${q.id}-n`} className="text-[10px] font-black uppercase">NO</Label></div>
                                        </RadioGroup>
                                    </div>
                                ))}
                            </CardContent>
                        </Card>

                        {/* 6. EXPECTED EARNINGS */}
                        <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col text-left">
                            <CardHeader className="bg-black text-white p-6 border-b-[6px] border-[#FF8C00]">
                                <CardTitle className="text-xl font-black uppercase italic tracking-widest flex items-center gap-3"><IndianRupee className="w-5 h-5 text-[#FF8C00]" /> Capital Expectations</CardTitle>
                            </CardHeader>
                            <CardContent className="p-8 space-y-8">
                                <div className="space-y-4">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Expected Monthly Income Node (₹)</Label>
                                    <div className="relative">
                                        <IndianRupee className="absolute left-4 top-1/2 -translate-y-1/2 w-6 h-6 text-emerald-600" />
                                        <Input 
                                            type="number" 
                                            value={expectedIncome} 
                                            onChange={e => setExpectedIncome(e.target.value)}
                                            className="h-16 bg-[#00c853]/5 border-2 border-emerald-500/20 rounded-2xl font-black text-3xl text-center text-[#00c853] shadow-inner" 
                                            placeholder="25,000" 
                                        />
                                    </div>
                                    <div className="p-4 bg-orange-50 rounded-xl border border-orange-100 flex items-start gap-3">
                                        <Info className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
                                        <p className="text-[8px] font-bold text-orange-600 uppercase tracking-widest leading-relaxed">Actual earnings applicable job terms, performance और approved commission structure पर निर्भर करेंगी।</p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* 7. JOB INTEREST */}
                        <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col lg:col-span-2 text-left">
                            <CardHeader className="bg-black text-white p-6 border-b-[6px] border-pink-600">
                                <CardTitle className="text-xl font-black uppercase italic tracking-widest flex items-center gap-3"><MessageSquare className="w-5 h-5 text-pink-500" /> Motivation Script</CardTitle>
                            </CardHeader>
                            <CardContent className="p-8 sm:p-12 space-y-6">
                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Why are you interested in this opportunity?</Label>
                                <div className="relative">
                                    <Textarea 
                                        value={jobInterest} 
                                        onChange={e => setJobInterest(e.target.value.slice(0, charLimit))}
                                        className="min-h-[150px] bg-gray-50 border-4 border-black rounded-[2rem] p-8 font-medium text-sm italic focus-visible:ring-0 shadow-inner" 
                                        placeholder="अपने interest और इस job को चुनने का कारण संक्षेप में बताएं।"
                                    />
                                    <div className={cn("absolute bottom-6 right-8 text-[10px] font-black uppercase tracking-widest", jobInterest.length >= charLimit ? "text-red-500" : "text-gray-400")}>
                                        {jobInterest.length} / {charLimit} NODES
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* 8. PREFERENCE SUMMARY */}
                        <Card className="bg-blue-600 border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col lg:col-span-2 animate-in fade-in duration-700">
                             <CardContent className="p-10 flex flex-col md:flex-row items-center justify-between gap-10 text-left">
                                <div className="space-y-2 text-center md:text-left">
                                    <h3 className="text-3xl font-black italic uppercase tracking-tighter text-white leading-none">Your Job Preference</h3>
                                    <p className="text-blue-200 font-bold uppercase text-[10px] tracking-widest">Active Application Configuration Summary</p>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 w-full md:w-auto">
                                    <SummaryNode icon="💼" label="Job Type" value={selectedJobTypes.length > 0 ? `${selectedJobTypes.length} Selected` : 'None'} />
                                    <SummaryNode icon="⚡" label="Work Mode" value={workType} />
                                    <SummaryNode icon="📍" label="Area Node" value={workArea} />
                                    <SummaryNode icon="📅" label="Availability" value={selectedDays.length >= 7 ? 'Full Week' : `${selectedDays.length} Days`} />
                                    <SummaryNode icon="🚀" label="Joining Signal" value={joinTime} />
                                </div>
                             </CardContent>
                        </Card>

                    </div>

                    {/* Bottom Action Bar */}
                    <div className="flex flex-col sm:flex-row gap-6 pt-10 animate-in fade-in slide-in-from-bottom-6 duration-1000">
                        <Button 
                            variant="outline" 
                            onClick={() => router.push('/jobs/resources')}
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
                         <p className="text-[10px] font-black uppercase tracking-[1em] italic text-gray-500">SUPREME RECRUITMENT HUB • JOB CONFIGURATION</p>
                    </div>
                </div>
            </ScrollArea>
        </div>
    );
}

function SummaryNode({ icon, label, value }: { icon: string, label: string, value: string }) {
    return (
        <div className="p-5 rounded-2xl border-4 border-black bg-white text-black flex flex-col items-center justify-center gap-1.5 shadow-xl transition-all">
            <span className="text-xl">{icon}</span>
            <span className="text-[7px] font-black uppercase tracking-tight opacity-60 leading-none">{label}</span>
            <span className="text-[9px] font-black uppercase italic text-blue-600 truncate max-w-full">{value}</span>
        </div>
    );
}
