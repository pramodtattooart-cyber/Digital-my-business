'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { 
    ChevronRight, 
    ArrowLeft, 
    GraduationCap, 
    BookOpen, 
    Award, 
    Plus, 
    X, 
    CheckCircle2, 
    ShieldCheck, 
    Loader2,
    Monitor,
    Languages,
    FileUp,
    ImageIcon,
    Trash2,
    Calendar,
    FileText,
    School,
    Zap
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
import Image from 'next/image';

/**
 * 🔱 PAGE 4 — EDUCATION & QUALIFICATION
 * Detailed candidate educational node.
 */

const eduLevels = ["Below 10th", "10th Pass", "12th Pass", "ITI", "Diploma", "Graduate", "Post Graduate", "Professional Qualification", "Other"];
const skillOptions = ["Sales", "Marketing", "Digital Marketing", "Customer Handling", "Communication", "Computer Knowledge", "Social Media", "Field Sales", "Telecalling", "Data Entry", "Business Development"];
const computerSkillsList = ["MS Word", "Excel", "Internet", "Email", "Online Forms", "Basic Computer Operation", "Social Media"];

export default function EducationInfoPage() {
    const router = useRouter();
    const { toast } = useToast();
    const certInputRef = useRef<HTMLInputElement>(null);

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
    const [highestQual, setHighestQual] = useState('');
    const [eduDetails, setEduDetails] = useState({
        course: '', specialization: '', institute: '', board: '', passingYear: '', grade: ''
    });

    const [additionalQuals, setAdditionalQuals] = useState<any[]>([]);
    const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
    const [languages, setLanguages] = useState<any>({
        Hindi: 'Fluent', English: 'Basic', Marathi: 'None'
    });
    
    const [compKnowledge, setCompKnowledge] = useState<'Yes' | 'No'>('No');
    const [selectedCompSkills, setSelectedCompSkills] = useState<string[]>([]);
    const [certificate, setCertificate] = useState<string | null>(null);
    const [certName, setCertName] = useState('');

    // Load from LocalStorage
    useEffect(() => {
        const saved = localStorage.getItem('job_app_education');
        if (saved) {
            try {
                const data = JSON.parse(saved);
                setHighestQual(data.highestQual || '');
                setEduDetails(data.eduDetails || {});
                setAdditionalQuals(data.additionalQuals || []);
                setSelectedSkills(data.selectedSkills || []);
                setLanguages(data.languages || { Hindi: 'Fluent', English: 'Basic', Marathi: 'None' });
                setCompKnowledge(data.compKnowledge || 'No');
                setSelectedCompSkills(data.selectedCompSkills || []);
                setCertificate(data.certificate || null);
            } catch (e) { console.error("Sync Error"); }
        }
    }, []);

    const handleAddQual = () => {
        setAdditionalQuals([...additionalQuals, { id: Date.now(), title: '', course: '', institute: '', year: '', grade: '' }]);
    };

    const handleRemoveQual = (id: number) => {
        setAdditionalQuals(additionalQuals.filter(q => q.id !== id));
    };

    const updateQual = (id: number, field: string, val: string) => {
        setAdditionalQuals(additionalQuals.map(q => q.id === id ? { ...q, [field]: val } : q));
    };

    const toggleSkill = (skill: string) => {
        setSelectedSkills(prev => prev.includes(skill) ? prev.filter(s => s !== skill) : [...prev, skill]);
    };

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setCertName(file.name);
            const reader = new FileReader();
            reader.onloadend = () => setCertificate(reader.result as string);
            reader.readAsDataURL(file);
        }
    };

    const validate = () => {
        if (!highestQual) {
            toast({ variant: 'destructive', title: 'Level Required', description: 'Please select your highest qualification level.' });
            return false;
        }
        return true;
    };

    const handleSaveAndContinue = () => {
        if (!validate()) return;
        setIsSubmitting(true);
        const masterData = { highestQual, eduDetails, additionalQuals, selectedSkills, languages, compKnowledge, selectedCompSkills, certificate };
        
        setTimeout(() => {
            localStorage.setItem('job_app_education', JSON.stringify(masterData));
            setIsSubmitting(false);
            toast({ title: 'Education Synced ✓', description: 'Proceeding to Professional Experience.' });
            router.push('/jobs/experience'); 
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
                            const isActive = step.id === '03';
                            const isDone = stepId < 3;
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

                    {/* Page Header */}
                    <div className="text-left space-y-2 px-2 animate-in fade-in slide-in-from-left duration-700">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-blue-600 rounded-2xl shadow-xl border-2 border-black rotate-[-3deg] text-white">
                                <GraduationCap className="w-8 h-8" />
                            </div>
                            <div>
                                <h1 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter leading-none">Education Hub</h1>
                                <p className="text-gray-500 font-bold uppercase text-[10px] sm:text-xs tracking-widest mt-2 italic">अपनी शैक्षणिक योग्यता और qualification की जानकारी भरें।</p>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 animate-in slide-in-from-bottom-8 duration-1000">
                        
                        {/* 🔱 SECTION 1: HIGHEST QUALIFICATION 🔱 */}
                        <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col">
                            <CardHeader className="bg-black text-white p-6 border-b-[6px] border-blue-600">
                                <CardTitle className="text-xl font-black uppercase italic tracking-widest flex items-center gap-3"><Award className="w-5 h-5 text-blue-500" /> Academic Record</CardTitle>
                            </CardHeader>
                            <CardContent className="p-8 space-y-8">
                                <div className="space-y-4">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Highest Education Level*</Label>
                                    <Select value={highestQual} onValueChange={setHighestQual}>
                                        <SelectTrigger className="h-16 bg-gray-50 border-2 border-black/5 rounded-xl font-black uppercase text-xs italic"><SelectValue placeholder="CHOOSE LEVEL" /></SelectTrigger>
                                        <SelectContent className="bg-white border-2 border-black">
                                            {eduLevels.map(l => <SelectItem key={l} value={l} className="font-black text-[10px] uppercase">{l}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>

                                {highestQual && highestQual !== 'Below 10th' && (
                                    <div className="space-y-6 pt-6 border-t-2 border-dashed border-gray-100 animate-in fade-in duration-500">
                                        <div className="grid grid-cols-1 gap-6">
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black text-gray-500 uppercase">Course / Degree Name</Label>
                                                <Input value={eduDetails.course} onChange={e => setEduDetails({...eduDetails, course: e.target.value})} className="h-12 bg-gray-50 border-2 border-black/5 rounded-xl font-bold uppercase text-[11px]" placeholder="e.g. B.COM, B.TECH" />
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black text-gray-500 uppercase">Specialization / Stream</Label>
                                                <Input value={eduDetails.specialization} onChange={e => setEduDetails({...eduDetails, specialization: e.target.value})} className="h-12 bg-gray-50 border-2 border-black/5 rounded-xl font-bold uppercase text-[11px]" placeholder="e.g. COMPUTER SCIENCE" />
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black text-gray-500 uppercase">School / College Name</Label>
                                                <Input value={eduDetails.institute} onChange={e => setEduDetails({...eduDetails, institute: e.target.value})} className="h-12 bg-gray-50 border-2 border-black/5 rounded-xl font-bold uppercase text-[11px]" placeholder="NAME OF INSTITUTE" />
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-2 gap-6">
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black text-gray-500 uppercase">Passing Year</Label>
                                                <Input value={eduDetails.passingYear} onChange={e => setEduDetails({...eduDetails, passingYear: e.target.value})} className="h-12 bg-gray-50 border-2 border-black/5 rounded-xl font-black text-center" placeholder="YYYY" />
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black text-gray-500 uppercase">Percentage / Grade</Label>
                                                <Input value={eduDetails.grade} onChange={e => setEduDetails({...eduDetails, grade: e.target.value})} className="h-12 bg-gray-50 border-2 border-black/5 rounded-xl font-black text-center" placeholder="00.00%" />
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* 🔱 SECTION 2: ADDITIONAL QUALIFICATION 🔱 */}
                        <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col">
                            <CardHeader className="bg-black text-white p-6 border-b-[6px] border-pink-600 flex flex-row items-center justify-between">
                                <CardTitle className="text-xl font-black uppercase italic tracking-widest flex items-center gap-3"><Plus className="w-5 h-5 text-pink-500" /> Additional Credentials</CardTitle>
                                <Button onClick={handleAddQual} size="sm" className="bg-pink-600 hover:bg-pink-700 text-white font-black uppercase text-[8px] rounded-lg">ADD NODE</Button>
                            </CardHeader>
                            <CardContent className="p-8">
                                <div className="space-y-6">
                                    {additionalQuals.length > 0 ? additionalQuals.map((qual, i) => (
                                        <div key={qual.id} className="p-6 bg-gray-50 rounded-2xl border-2 border-black/5 relative group animate-in slide-in-from-top-2">
                                            <Button onClick={() => handleRemoveQual(qual.id)} variant="ghost" size="icon" className="absolute top-2 right-2 h-8 w-8 text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 className="w-4 h-4"/></Button>
                                            <div className="grid grid-cols-1 gap-4">
                                                <div className="space-y-1">
                                                    <Label className="text-[8px] font-black text-gray-400 uppercase">Qualification Title</Label>
                                                    <Input value={qual.title} onChange={e => updateQual(qual.id, 'title', e.target.value.toUpperCase())} className="h-10 bg-white border-2 border-black/5 rounded-lg font-black italic text-[10px] uppercase" />
                                                </div>
                                                <div className="grid grid-cols-2 gap-4">
                                                    <div className="space-y-1">
                                                        <Label className="text-[8px] font-black text-gray-400 uppercase">Passing Year</Label>
                                                        <Input value={qual.year} onChange={e => updateQual(qual.id, 'year', e.target.value)} className="h-10 bg-white border-2 border-black/5 rounded-lg font-black text-center text-xs" />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <Label className="text-[8px] font-black text-gray-400 uppercase">Grade</Label>
                                                        <Input value={qual.grade} onChange={e => updateQual(qual.id, 'grade', e.target.value)} className="h-10 bg-white border-2 border-black/5 rounded-lg font-black text-center text-xs" />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    )) : (
                                        <div className="py-20 text-center opacity-20 grayscale flex flex-col items-center gap-4">
                                            <School className="w-16 h-16" />
                                            <p className="text-[10px] font-black uppercase tracking-widest italic">No Additional Nodes Indexed</p>
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                        </Card>

                        {/* 🔱 SECTION 3: PROFESSIONAL SKILLS 🔱 */}
                        <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col lg:col-span-2">
                            <CardHeader className="bg-black text-white p-6 border-b-[6px] border-emerald-600">
                                <CardTitle className="text-xl font-black uppercase italic tracking-widest flex items-center gap-3"><Zap className="w-5 h-5 text-emerald-500" /> Skill Matrix</CardTitle>
                            </CardHeader>
                            <CardContent className="p-8 space-y-10">
                                <div className="space-y-6">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Select Professional Proficiencies*</Label>
                                    <div className="flex flex-wrap gap-3">
                                        {skillOptions.map(skill => (
                                            <Badge 
                                                key={skill} 
                                                onClick={() => toggleSkill(skill)}
                                                variant="outline" 
                                                className={cn(
                                                    "cursor-pointer px-5 py-2.5 rounded-xl font-black uppercase text-[9px] border-2 transition-all active:scale-95",
                                                    selectedSkills.includes(skill) ? "bg-emerald-600 text-white border-black shadow-lg" : "bg-gray-50 text-gray-400 border-black/5 hover:border-black"
                                                )}
                                            >
                                                {skill}
                                            </Badge>
                                        ))}
                                        <Badge variant="outline" className="px-5 py-2.5 rounded-xl font-black uppercase text-[9px] border-2 border-dashed border-black/20 text-gray-400 hover:text-black cursor-pointer">+ Add Other Skill</Badge>
                                    </div>
                                </div>

                                <div className="h-[2px] w-full bg-gray-50"></div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                                    <div className="space-y-6">
                                        <div className="flex items-center gap-3"><Languages className="w-5 h-5 text-pink-600" /><h4 className="text-sm font-black italic uppercase">Language Knowledge</h4></div>
                                        <div className="space-y-4">
                                            {["Hindi", "English", "Marathi"].map(lang => (
                                                <div key={lang} className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border-2 border-black/5">
                                                    <span className="text-[10px] font-black uppercase italic">{lang}</span>
                                                    <div className="flex gap-1">
                                                        {["Basic", "Inter", "Fluent"].map(prof => (
                                                            <div 
                                                                key={prof} 
                                                                onClick={() => setLanguages({...languages, [lang]: prof})}
                                                                className={cn(
                                                                    "px-2 py-1 rounded text-[7px] font-black uppercase cursor-pointer border transition-all",
                                                                    languages[lang] === prof ? "bg-blue-600 text-white border-black" : "bg-white text-gray-300 border-black/5"
                                                                )}
                                                            >
                                                                {prof}
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="space-y-6">
                                        <div className="flex items-center gap-3"><Monitor className="w-5 h-5 text-blue-600" /><h4 className="text-sm font-black italic uppercase">Computer Mastery</h4></div>
                                        <div className="space-y-4">
                                            <Label className="text-[9px] font-black uppercase text-gray-500">Do you have basic computer knowledge?</Label>
                                            <RadioGroup value={compKnowledge} onValueChange={(v) => setCompKnowledge(v as any)} className="flex gap-6">
                                                <div className="flex items-center space-x-2">
                                                    <RadioGroupItem value="Yes" id="cy" className="border-black text-blue-600" />
                                                    <Label htmlFor="cy" className="text-xs font-black uppercase italic">YES NODE</Label>
                                                </div>
                                                <div className="flex items-center space-x-2">
                                                    <RadioGroupItem value="No" id="cn" className="border-black text-red-600" />
                                                    <Label htmlFor="cn" className="text-xs font-black uppercase italic">NO NODE</Label>
                                                </div>
                                            </RadioGroup>

                                            {compKnowledge === 'Yes' && (
                                                <div className="flex flex-wrap gap-2 pt-2 animate-in fade-in zoom-in-95 duration-500">
                                                    {computerSkillsList.map(s => (
                                                        <div 
                                                            key={s} 
                                                            onClick={() => setSelectedCompSkills(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s])}
                                                            className={cn(
                                                                "px-3 py-1.5 rounded-lg text-[8px] font-black uppercase border-2 cursor-pointer transition-all",
                                                                selectedCompSkills.includes(s) ? "bg-blue-600 text-white border-black" : "bg-gray-50 text-gray-400 border-black/5"
                                                            )}
                                                        >
                                                            {s}
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* 🔱 SECTION 4: EDUCATION DOCUMENT 🔱 */}
                        <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col lg:col-span-2">
                            <CardHeader className="bg-black text-white p-6 border-b-[6px] border-orange-600">
                                <CardTitle className="text-xl font-black uppercase italic tracking-widest flex items-center gap-3"><FileUp className="w-5 h-5 text-orange-500" /> Certificate Archive</CardTitle>
                            </CardHeader>
                            <CardContent className="p-8 sm:p-12">
                                <div className="flex flex-col items-center text-center gap-6">
                                    <div 
                                        onClick={() => certInputRef.current?.click()}
                                        className="w-full max-w-xl aspect-video rounded-[2.5rem] border-4 border-dashed border-black/10 bg-gray-50 flex flex-col items-center justify-center cursor-pointer group hover:border-orange-500 transition-all relative overflow-hidden shadow-inner"
                                    >
                                        {certificate ? (
                                            <div className="relative w-full h-full">
                                                {certName.endsWith('.pdf') ? (
                                                    <div className="flex flex-col items-center justify-center h-full gap-4 text-orange-600">
                                                        <FileText className="w-16 h-16" />
                                                        <span className="font-black uppercase text-xs truncate max-w-xs">{certName}</span>
                                                    </div>
                                                ) : (
                                                    <Image src={certificate} alt="Certificate" fill className="object-contain p-4" unoptimized />
                                                )}
                                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all">
                                                    <Button variant="outline" className="bg-white text-black font-black uppercase text-[10px] h-10 px-6 rounded-xl border-none shadow-2xl">CHANGE FILE</Button>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="space-y-4 opacity-30 group-hover:opacity-100 transition-opacity">
                                                <div className="p-5 bg-orange-600/10 rounded-full w-fit mx-auto border-2 border-dashed border-orange-600/30">
                                                    <ImageIcon className="w-12 h-12 text-orange-500" />
                                                </div>
                                                <div className="space-y-1">
                                                    <p className="text-sm font-black uppercase italic tracking-tighter">UPLOAD EDUCATION CERTIFICATE</p>
                                                    <p className="text-[8px] font-bold uppercase tracking-widest">PDF, JPG, PNG Node (Max 5MB)</p>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                    <input ref={certInputRef} type="file" className="hidden" accept="image/*,.pdf" onChange={handleFileUpload} />
                                    
                                    {certificate && (
                                        <Button variant="ghost" onClick={() => setCertificate(null)} className="text-red-500 hover:bg-red-50 font-black uppercase text-[10px] tracking-widest">
                                            <Trash2 className="mr-2 h-4 w-4" /> REMOVE PERMANENTLY
                                        </Button>
                                    )}
                                </div>
                            </CardContent>
                        </Card>

                    </div>

                    {/* Bottom Action Bar */}
                    <div className="flex flex-col sm:flex-row gap-6 pt-10 animate-in fade-in slide-in-from-bottom-6 duration-1000">
                        <Button 
                            variant="outline" 
                            onClick={() => router.push('/jobs/location')}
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

                    <div className="text-center opacity-30 pt-10">
                         <p className="text-[10px] font-black uppercase tracking-[1em] italic text-gray-500">SUPREME RECRUITMENT HUB • ACADEMIC NODE</p>
                    </div>
                </div>
            </ScrollArea>
        </div>
    );
}
