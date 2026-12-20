'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { 
    ChevronRight, 
    ArrowLeft, 
    FileText, 
    Image as ImageIcon, 
    Upload, 
    X, 
    ShieldCheck, 
    CheckCircle2, 
    Loader2,
    Camera,
    FileUp,
    FileCheck,
    AlertCircle,
    User,
    GraduationCap,
    Briefcase,
    CreditCard,
    FileSearch,
    Lock,
    Trash2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import Image from 'next/image';

/**
 * 🔱 PAGE 8 — DOCUMENT UPLOAD & VERIFICATION
 * The final data collection node in the Job Recruitment flow.
 */

export default function DocumentVerificationPage() {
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
    const [consent, setConsent] = useState(false);
    
    // Previous Page Flags (Conditional Logic)
    const [isFresher, setIsFresher] = useState(false);
    const [hasLicence, setHasLicence] = useState(false);

    // Document States
    const [docs, setDocs] = useState<any>({
        profilePhoto: null,
        idType: 'Aadhaar Card',
        idDoc: null,
        idFileName: '',
        eduDoc: null,
        eduFileName: '',
        resumeDoc: null,
        resumeFileName: '',
        hasNoResume: false,
        expDoc: null,
        expFileName: '',
        licenceNo: '',
        licenceDoc: null,
        licenceFileName: ''
    });

    const fileRefs = {
        profile: useRef<HTMLInputElement>(null),
        id: useRef<HTMLInputElement>(null),
        edu: useRef<HTMLInputElement>(null),
        resume: useRef<HTMLInputElement>(null),
        exp: useRef<HTMLInputElement>(null),
        licence: useRef<HTMLInputElement>(null),
    };

    // Load Logic from Previous Steps
    useEffect(() => {
        const expData = localStorage.getItem('job_app_experience');
        if (expData) {
            try {
                const parsed = JSON.parse(expData);
                setIsFresher(parsed.expStatus === 'Fresher');
            } catch (e) {
                console.error("Failed to parse saved experience:", e);
            }
        }

        const resData = localStorage.getItem('job_app_resources_v2');
        if (resData) {
            try {
                const parsed = JSON.parse(resData);
                setHasLicence(parsed.vehicle?.hasLicense === 'Yes');
            } catch (e) {
                console.error("Failed to parse saved resources:", e);
            }
        }

        const savedDocs = localStorage.getItem('job_app_documents');
        if (savedDocs) {
            try { setDocs(JSON.parse(savedDocs)); } catch (e) { console.error("Failed to parse saved documents:", e); }
        }
    }, []);

    const handleFileUpload = (field: string, e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            // Validation: Max 5MB
            if (file.size > 5 * 1024 * 1024) {
                toast({ variant: 'destructive', title: 'File Too Large', description: 'Maximum file size is 5MB.' });
                return;
            }
            
            const reader = new FileReader();
            reader.onloadend = () => {
                setDocs((prev: any) => ({ 
                    ...prev, 
                    [field]: reader.result as string,
                    [`${field.replace('Doc', '')}FileName`]: file.name 
                }));
                toast({ title: "Document Synced ✓" });
            };
            reader.readAsDataURL(file);
        }
    };

    const removeDoc = (field: string) => {
        setDocs((prev: any) => ({ 
            ...prev, 
            [field]: null,
            [`${field.replace('Doc', '')}FileName`]: '' 
        }));
    };

    const validate = () => {
        if (!docs.profilePhoto) { toast({ variant: 'destructive', title: 'Profile Photo Required' }); return false; }
        if (!docs.idDoc) { toast({ variant: 'destructive', title: 'Identity Document Required' }); return false; }
        if (!consent) { toast({ variant: 'destructive', title: 'Consent Required', description: 'Please accept the declaration.' }); return false; }
        return true;
    };

    const handleSaveAndContinue = () => {
        if (!validate()) return;
        setIsSubmitting(true);
        setTimeout(() => {
            localStorage.setItem('job_app_documents', JSON.stringify(docs));
            setIsSubmitting(false);
            toast({ title: 'Application Ready 🔱', description: 'Proceeding to Final Review.' });
            router.push('/jobs/review'); 
        }, 1200);
    };

    return (
        <div className="min-h-screen bg-white text-black font-sans selection:bg-blue-500 selection:text-white overflow-x-hidden text-left">
            <div className="fixed inset-0 z-0 pointer-events-none opacity-40">
                <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] bg-[#bae6fd] blur-[120px] rounded-full"></div>
                <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] bg-[#fbcfe8] blur-[120px] rounded-full"></div>
            </div>

            <ScrollArea className="h-screen w-full relative z-10">
                <div className="max-w-6xl mx-auto px-6 pt-10 pb-32 space-y-12">
                    
                    {/* Progress Indicator */}
                    <div className="flex items-center justify-between overflow-x-auto no-scrollbar gap-4 pb-4 animate-in fade-in slide-in-from-top-4 duration-700">
                        {steps.map((step) => {
                            const stepId = parseInt(step.id);
                            const isActive = step.id === '07';
                            const isDone = stepId < 7;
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
                                <FileSearch className="w-8 h-8" />
                            </div>
                            <div>
                                <h1 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter leading-none">Document Verification</h1>
                                <p className="text-gray-500 font-bold uppercase text-[10px] sm:text-xs tracking-widest mt-2 italic">अपने जरूरी documents upload करें ताकि आपकी application verification के लिए तैयार हो सके।</p>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                        
                        {/* LEFT COLUMN: UPLOAD CARDS */}
                        <div className="lg:col-span-8 space-y-10">
                            
                            {/* 1. PROFILE PHOTO */}
                            <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col animate-in slide-in-from-bottom-4 duration-500">
                                <CardHeader className="bg-black text-white p-6 border-b-[6px] border-blue-600">
                                    <CardTitle className="text-xl font-black uppercase italic tracking-widest flex items-center gap-3"><Camera className="w-5 h-5 text-blue-500" /> Profile Photo</CardTitle>
                                </CardHeader>
                                <CardContent className="p-8 flex flex-col sm:flex-row items-center gap-10">
                                    <div 
                                        onClick={() => fileRefs.profile.current?.click()}
                                        className="relative w-40 h-40 sm:w-48 sm:h-48 rounded-[2.5rem] border-4 border-dashed border-black/10 bg-gray-50 flex items-center justify-center cursor-pointer overflow-hidden group hover:border-blue-600 transition-all shadow-inner"
                                    >
                                        {docs.profilePhoto ? (
                                            <Image src={docs.profilePhoto} alt="Profile" fill className="object-cover" unoptimized />
                                        ) : (
                                            <div className="text-center opacity-30 group-hover:opacity-100"><Camera className="w-12 h-12 mx-auto mb-2"/><span className="text-[8px] font-black uppercase">Capture Photo</span></div>
                                        )}
                                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all">
                                            <Upload className="text-white w-8 h-8" />
                                        </div>
                                    </div>
                                    <div className="flex-1 space-y-4 text-center sm:text-left">
                                        <h4 className="text-lg font-black uppercase italic tracking-tighter">Upload Your Recent Photo</h4>
                                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest leading-relaxed">Ensure your face is clearly visible. JPG or PNG Node (Max 2MB).</p>
                                        <div className="flex flex-wrap justify-center sm:justify-start gap-2">
                                            <Button size="sm" variant="outline" onClick={() => fileRefs.profile.current?.click()} className="border-2 border-black rounded-xl font-black uppercase text-[8px] h-9">CHANGE PHOTO</Button>
                                            {docs.profilePhoto && <Button size="sm" variant="ghost" onClick={() => removeDoc('profilePhoto')} className="text-red-500 font-black uppercase text-[8px] h-9">REMOVE</Button>}
                                        </div>
                                    </div>
                                    <input ref={fileRefs.profile} type="file" className="hidden" accept="image/*" onChange={(e) => handleFileUpload('profilePhoto', e)} />
                                </CardContent>
                            </Card>

                            {/* 2. IDENTITY DOCUMENT */}
                            <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col animate-in slide-in-from-bottom-4 duration-700">
                                <CardHeader className="bg-black text-white p-6 border-b-[6px] border-emerald-600">
                                    <CardTitle className="text-xl font-black uppercase italic tracking-widest flex items-center gap-3"><ShieldCheck className="w-5 h-5 text-emerald-500" /> Identity Verification</CardTitle>
                                </CardHeader>
                                <CardContent className="p-8 sm:p-12 space-y-10">
                                    <div className="space-y-3">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Select ID Type*</Label>
                                        <Select value={docs.idType} onValueChange={v => setDocs({...docs, idType: v})}>
                                            <SelectTrigger className="h-16 bg-gray-50 border-2 border-black/5 rounded-2xl font-black uppercase text-xs italic"><SelectValue /></SelectTrigger>
                                            <SelectContent className="bg-white border-2 border-black">
                                                {['Aadhaar Card', 'PAN Card', 'Driving Licence', 'Voter ID', 'Passport', 'Other'].map(t => <SelectItem key={t} value={t} className="font-black text-[10px] uppercase">{t}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    
                                    <div className="flex flex-col items-center gap-6">
                                        <div 
                                            onClick={() => fileRefs.id.current?.click()}
                                            className="w-full aspect-video rounded-[2.5rem] border-4 border-dashed border-black/10 bg-gray-50 flex flex-col items-center justify-center cursor-pointer overflow-hidden group hover:border-emerald-600 transition-all shadow-inner relative"
                                        >
                                            {docs.idDoc ? (
                                                <div className="relative w-full h-full">
                                                    {docs.idFileName?.toLowerCase().endsWith('.pdf') ? (
                                                        <div className="flex flex-col items-center justify-center h-full text-emerald-600"><FileText className="w-16 h-16"/><span className="mt-2 font-black text-[10px] uppercase truncate px-10">{docs.idFileName}</span></div>
                                                    ) : (
                                                        <Image src={docs.idDoc} alt="ID" fill className="object-contain p-6" unoptimized />
                                                    )}
                                                </div>
                                            ) : (
                                                <div className="text-center opacity-30 group-hover:opacity-100 flex flex-col items-center gap-4">
                                                    <div className="p-5 bg-emerald-600/10 rounded-full border-2 border-dashed border-emerald-500/30"><Upload className="w-10 h-10 text-emerald-500" /></div>
                                                    <span className="text-[11px] font-black uppercase italic tracking-tighter">UPLOAD {docs.idType.toUpperCase()}</span>
                                                </div>
                                            )}
                                            <input ref={fileRefs.id} type="file" className="hidden" accept="image/*,.pdf" onChange={(e) => handleFileUpload('idDoc', e)} />
                                        </div>
                                        {docs.idDoc && <Button variant="ghost" onClick={() => removeDoc('idDoc')} className="text-red-500 font-black uppercase text-[10px] tracking-widest"><Trash2 className="w-4 h-4 mr-2"/> REMOVE DOCUMENT</Button>}
                                    </div>
                                </CardContent>
                            </Card>

                            {/* 3 & 4. EDUCATION & RESUME (2 COL GRID) */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                                {/* Education */}
                                <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col">
                                    <CardHeader className="bg-black text-white p-5 border-b-[4px] border-blue-400">
                                        <CardTitle className="text-lg font-black uppercase italic flex items-center gap-2"><GraduationCap className="w-4 h-4 text-blue-400" /> Education Cert</CardTitle>
                                    </CardHeader>
                                    <CardContent className="p-6 space-y-6">
                                        <div onClick={() => fileRefs.edu.current?.click()} className="aspect-video rounded-2xl border-4 border-dashed border-black/5 bg-gray-50 flex flex-col items-center justify-center cursor-pointer overflow-hidden group hover:border-blue-400 transition-all shadow-inner relative">
                                            {docs.eduDoc ? (
                                                <div className="flex flex-col items-center justify-center text-blue-600 p-4"><FileText className="w-10 h-10"/><span className="text-[8px] font-black uppercase truncate mt-2">{docs.eduFileName}</span></div>
                                            ) : (
                                                <div className="text-center opacity-30 flex flex-col items-center gap-2"><Upload className="w-6 h-6"/><span className="text-[8px] font-black uppercase">Upload (Optional)</span></div>
                                            )}
                                            <input ref={fileRefs.edu} type="file" className="hidden" accept="image/*,.pdf" onChange={e => handleFileUpload('eduDoc', e)} />
                                        </div>
                                    </CardContent>
                                </Card>

                                {/* Resume */}
                                <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col">
                                    <CardHeader className="bg-black text-white p-5 border-b-[4px] border-pink-400">
                                        <CardTitle className="text-lg font-black uppercase italic flex items-center gap-2"><FileUp className="w-4 h-4 text-pink-400" /> Resume / CV</CardTitle>
                                    </CardHeader>
                                    <CardContent className="p-6 space-y-6">
                                        <div onClick={() => !docs.hasNoResume && fileRefs.resume.current?.click()} className={cn(
                                            "aspect-video rounded-2xl border-4 border-dashed border-black/5 bg-gray-50 flex flex-col items-center justify-center cursor-pointer overflow-hidden group hover:border-pink-400 transition-all shadow-inner relative",
                                            docs.hasNoResume && "opacity-20 grayscale pointer-events-none"
                                        )}>
                                            {docs.resumeDoc ? (
                                                <div className="flex flex-col items-center justify-center text-pink-600 p-4"><FileSearch className="w-10 h-10"/><span className="text-[8px] font-black uppercase truncate mt-2">{docs.resumeFileName}</span></div>
                                            ) : (
                                                <div className="text-center opacity-30 flex flex-col items-center gap-2"><Upload className="w-6 h-6"/><span className="text-[8px] font-black uppercase">Upload Resume</span></div>
                                            )}
                                            <input ref={fileRefs.resume} type="file" className="hidden" accept=".pdf,.doc,.docx" onChange={e => handleFileUpload('resumeDoc', e)} />
                                        </div>
                                        <div className="flex items-center space-x-2 px-2">
                                            <Checkbox id="noRes" checked={docs.hasNoResume} onCheckedChange={v => setDocs({...docs, hasNoResume: v as boolean, resumeDoc: v ? null : docs.resumeDoc})} className="w-4 h-4 border-2 border-black" />
                                            <Label htmlFor="noRes" className="text-[9px] font-black uppercase text-gray-500 cursor-pointer">I don't have a resume</Label>
                                        </div>
                                    </CardContent>
                                </Card>
                            </div>

                            {/* 5. EXPERIENCE PROOF */}
                            <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col">
                                <CardHeader className="bg-black text-white p-6 border-b-[6px] border-purple-600">
                                    <CardTitle className="text-xl font-black uppercase italic tracking-widest flex items-center gap-3"><Briefcase className="w-5 h-5 text-purple-500" /> Work Experience Proof</CardTitle>
                                </CardHeader>
                                <CardContent className="p-8">
                                    {isFresher ? (
                                        <div className="py-12 bg-gray-50 rounded-2xl border-2 border-dashed border-black/5 flex flex-col items-center justify-center gap-4 opacity-50 grayscale">
                                            <X className="w-12 h-12 text-gray-300" />
                                            <span className="text-sm font-black uppercase italic tracking-widest text-gray-400">NOT APPLICABLE (FRESHER NODE)</span>
                                        </div>
                                    ) : (
                                        <div className="flex flex-col sm:flex-row items-center gap-8">
                                            <div onClick={() => fileRefs.exp.current?.click()} className="w-full sm:w-72 aspect-video rounded-2xl border-4 border-dashed border-black/10 bg-gray-50 flex flex-col items-center justify-center cursor-pointer group hover:border-purple-600 transition-all overflow-hidden relative">
                                                {docs.expDoc ? (
                                                    <div className="flex flex-col items-center justify-center text-purple-600"><FileCheck className="w-10 h-10"/><span className="text-[8px] font-black uppercase truncate p-2">{docs.expFileName}</span></div>
                                                ) : (
                                                    <div className="text-center opacity-30 flex flex-col items-center gap-2"><Upload className="w-8 h-8"/><span className="text-[9px] font-black uppercase">Experience Certificate</span></div>
                                                )}
                                                <input ref={fileRefs.exp} type="file" className="hidden" accept="image/*,.pdf" onChange={e => handleFileUpload('expDoc', e)} />
                                            </div>
                                            <p className="flex-1 text-[10px] font-bold text-gray-400 uppercase leading-relaxed text-center sm:text-left italic">
                                                Previous employment proof like Experience Letter or Pay Slips. (Optional)
                                            </p>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            {/* 6. DRIVING LICENCE (CONDITIONAL) */}
                            {hasLicence && (
                                <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col animate-in zoom-in-95 duration-500">
                                    <CardHeader className="bg-black text-white p-6 border-b-[6px] border-blue-500">
                                        <CardTitle className="text-xl font-black uppercase italic tracking-widest flex items-center gap-3"><CreditCard className="w-5 h-5 text-blue-500" /> Driving Licence Node</CardTitle>
                                    </CardHeader>
                                    <CardContent className="p-8 sm:p-12 space-y-10 text-left">
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-black uppercase text-gray-500 ml-1">Licence Number*</Label>
                                            <Input value={docs.licenceNo} onChange={e => setDocs({...docs, licenceNo: e.target.value.toUpperCase()})} className="h-14 bg-black/5 border-2 border-black rounded-xl font-black tracking-widest text-lg px-6 text-blue-600" placeholder="DL-XXXXXXXXXXXX" />
                                        </div>
                                        <div 
                                            onClick={() => fileRefs.licence.current?.click()}
                                            className="w-full aspect-video rounded-3xl border-4 border-dashed border-blue-500/20 bg-gray-50 flex flex-col items-center justify-center cursor-pointer overflow-hidden group hover:border-blue-600 transition-all shadow-inner relative"
                                        >
                                            {docs.licenceDoc ? (
                                                <Image src={docs.licenceDoc} alt="DL" fill className="object-contain p-6" unoptimized />
                                            ) : (
                                                <div className="text-center opacity-30 flex flex-col items-center gap-4">
                                                    <div className="p-5 bg-blue-500/10 rounded-full"><ImageIcon className="w-10 h-10 text-blue-500" /></div>
                                                    <span className="text-[11px] font-black uppercase italic">UPLOAD LICENCE IMAGE</span>
                                                </div>
                                            )}
                                            <input ref={fileRefs.licence} type="file" className="hidden" accept="image/*" onChange={e => handleFileUpload('licenceDoc', e)} />
                                        </div>
                                    </CardContent>
                                </Card>
                            )}

                        </div>

                        {/* RIGHT COLUMN: STATUS & CHECKLIST */}
                        <div className="lg:col-span-4 space-y-8 h-fit sticky top-10">
                            
                            {/* DOCUMENT CHECKLIST */}
                            <Card className="bg-[#161b22] border-[4px] border-black rounded-[2.5rem] p-8 shadow-xl border-b-[15px] border-black text-left text-white">
                                <CardHeader className="p-0 border-b border-white/5 pb-4 mb-6">
                                    <CardTitle className="text-xl font-black uppercase italic tracking-widest flex items-center gap-3"><FileSearch className="w-6 h-6 text-blue-500" /> Verify Checklist</CardTitle>
                                </CardHeader>
                                <div className="space-y-4">
                                    <CheckNode label="Profile Photo" done={!!docs.profilePhoto} />
                                    <CheckNode label="Identity Document" done={!!docs.idDoc} />
                                    <CheckNode label="Education Cert" done={!!docs.eduDoc} optional />
                                    <CheckNode label="Resume / CV" done={!!docs.resumeDoc || docs.hasNoResume} optional />
                                    {!isFresher && <CheckNode label="Experience Proof" done={!!docs.expDoc} optional />}
                                    {hasLicence && <CheckNode label="Driving Licence" done={!!docs.licenceDoc && !!docs.licenceNo} />}
                                </div>
                            </Card>

                            {/* SECURITY NOTICE */}
                            <Card className="bg-blue-600 border-[4px] border-black rounded-[2.5rem] p-8 shadow-xl border-b-[15px] border-blue-950 text-white relative overflow-hidden group">
                                <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:rotate-12 transition-transform duration-700"><Lock className="w-32 h-32" /></div>
                                <div className="relative z-10 space-y-4 text-left">
                                    <div className="flex items-center gap-3"><ShieldCheck className="w-6 h-6" /><h4 className="font-black uppercase italic">Your documents are secure</h4></div>
                                    <p className="text-[10px] font-bold text-blue-100 uppercase tracking-widest leading-relaxed">आपके द्वारा upload किए गए documents केवल application verification और recruitment process के लिए उपयोग किए जाएंगे।</p>
                                </div>
                            </Card>

                            {/* CONSENT BOX */}
                            <div className="p-8 bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl flex items-start gap-4 text-left group hover:border-[#e91e63] transition-all">
                                <Checkbox id="finalConsent" checked={consent} onCheckedChange={v => setConsent(v as boolean)} className="w-6 h-6 mt-1 border-2 border-black data-[state=checked]:bg-[#e91e63]" />
                                <Label htmlFor="finalConsent" className="text-[10px] font-bold uppercase italic leading-relaxed text-gray-500 cursor-pointer group-hover:text-black">
                                    I confirm that the information and documents provided by me are true and belong to me.
                                </Label>
                            </div>

                        </div>
                    </div>

                    {/* Bottom Action Bar */}
                    <div className="flex flex-col sm:flex-row gap-6 pt-10 animate-in fade-in slide-in-from-bottom-6 duration-1000">
                        <Button 
                            variant="outline" 
                            onClick={() => router.push('/jobs/preference')}
                            className="w-full sm:w-auto h-16 sm:h-20 px-12 border-[4px] border-black rounded-3xl font-black uppercase italic tracking-widest text-xs hover:bg-white shadow-lg active:translate-y-1 transition-all"
                        >
                            <ArrowLeft className="mr-3 h-5 w-5" /> BACK
                        </Button>
                        
                        <Button 
                            onClick={handleSaveAndContinue}
                            disabled={isSubmitting}
                            className="flex-1 h-16 sm:h-20 bg-[#e91e63] hover:bg-pink-600 text-white font-black uppercase italic tracking-[0.1em] text-sm sm:text-xl rounded-3xl shadow-[0_20px_40px_rgba(233,30,99,0.3)] border-b-[10px] border-pink-950 active:border-b-0 active:translate-y-2 transition-all group"
                        >
                            {isSubmitting ? <Loader2 className="animate-spin mr-3" /> : <CheckCircle2 className="mr-3 h-6 w-6 sm:h-8 sm:w-8 group-hover:rotate-12 transition-transform" />}
                            REVIEW APPLICATION <ChevronRight className="ml-2 h-6 w-6" />
                        </Button>
                    </div>

                    <div className="text-center opacity-30 pt-10 pb-10">
                         <p className="text-[10px] font-black uppercase tracking-[1em] italic text-gray-500">SUPREME RECRUITMENT HUB • ARCHIVE NODE</p>
                    </div>
                </div>
            </ScrollArea>
        </div>
    );
}

function CheckNode({ label, done, optional }: { label: string, done: boolean, optional?: boolean }) {
    return (
        <div className={cn(
            "flex items-center justify-between p-4 rounded-xl border-2 transition-all",
            done ? "bg-emerald-500/10 border-emerald-500/30" : "bg-black/20 border-white/5 opacity-50"
        )}>
            <div className="flex items-center gap-3">
                <div className={cn("p-1.5 rounded-lg", done ? "bg-emerald-500 text-black" : "bg-gray-800 text-gray-600")}>
                    {done ? <CheckCircle2 className="w-3 h-3"/> : <AlertCircle className="w-3 h-3"/>}
                </div>
                <div className="flex flex-col">
                    <span className={cn("text-[9px] font-black uppercase italic", done ? "text-white" : "text-gray-500")}>{label}</span>
                    {optional && <span className="text-[6px] font-bold text-gray-600 uppercase">Optional</span>}
                </div>
            </div>
            <span className={cn("text-[7px] font-black uppercase tracking-tighter", done ? "text-emerald-500" : "text-gray-600")}>
                {done ? 'UPLOADED ✓' : 'PENDING'}
            </span>
        </div>
    );
}
