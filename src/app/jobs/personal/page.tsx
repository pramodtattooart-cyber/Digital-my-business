'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { 
    ChevronRight, 
    ArrowLeft, 
    User, 
    Calendar as CalendarIcon, 
    Smartphone, 
    Mail, 
    Camera, 
    Upload, 
    X,
    CheckCircle2,
    ShieldCheck,
    Loader2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

/**
 * 🔱 PAGE 2 — CANDIDATE PERSONAL INFORMATION
 * Part of the Job Recruitment flow.
 */
export default function PersonalInfoPage() {
    const router = useRouter();
    const { toast } = useToast();
    const photoInputRef = useRef<HTMLInputElement>(null);

    // Form State
    const [formData, setFormData] = useState({
        fullName: '',
        dob: '',
        age: '',
        gender: 'Male',
        mobile: '',
        whatsapp: '',
        email: '',
        profilePhoto: null as string | null,
    });

    const [isSubmitting, setIsSubmitting] = useState(false);

    // Steps configuration
    const steps = [
        { id: '01', label: 'Personal' },
        { id: '02', label: 'Location' },
        { id: '03', label: 'Education' },
        { id: '04', label: 'Experience' },
        { id: '05', label: 'Resources' },
        { id: '06', label: 'Job' },
        { id: '07', label: 'Documents' },
    ];

    // Load existing data from localStorage
    useEffect(() => {
        const savedData = localStorage.getItem('job_app_personal');
        if (savedData) {
            try {
                setFormData(JSON.parse(savedData));
            } catch (e) {
                console.error("Failed to load personal data signal");
            }
        }
    }, []);

    // Age Calculation Logic
    useEffect(() => {
        if (formData.dob) {
            const birthDate = new Date(formData.dob);
            const today = new Date();
            let age = today.getFullYear() - birthDate.getFullYear();
            const m = today.getMonth() - birthDate.getMonth();
            if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
                age--;
            }
            setFormData(prev => ({ ...prev, age: age > 0 ? age.toString() : '' }));
        }
    }, [formData.dob]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSelectChange = (val: string) => {
        setFormData(prev => ({ ...prev, gender: val }));
    };

    const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setFormData(prev => ({ ...prev, profilePhoto: reader.result as string }));
            };
            reader.readAsDataURL(file);
        }
    };

    const removePhoto = () => {
        setFormData(prev => ({ ...prev, profilePhoto: null }));
        if (photoInputRef.current) photoInputRef.current.value = '';
    };

    const validateForm = () => {
        const { fullName, dob, age, gender, mobile } = formData;
        if (!fullName || !dob || !age || !gender || !mobile) {
            toast({ variant: 'destructive', title: 'Details Missing', description: 'Please fill all required fields.' });
            return false;
        }
        
        // Indian Mobile Validation
        const mobileRegex = /^[6-9]\d{9}$/;
        if (!mobileRegex.test(mobile)) {
            toast({ variant: 'destructive', title: 'Invalid Mobile', description: 'Please enter a valid 10-digit Indian mobile number.' });
            return false;
        }

        return true;
    };

    const handleSaveAndContinue = async () => {
        if (!validateForm()) return;

        setIsSubmitting(true);
        // Simulate safe operation
        setTimeout(() => {
            // Save to localStorage for persistence across pages
            localStorage.setItem('job_app_personal', JSON.stringify(formData));
            setIsSubmitting(false);
            toast({ title: 'Information Saved ✓', description: 'Proceeding to Location Information.' });
            router.push('/jobs/location'); // ENABLED: Destination for Page 3
        }, 800);
    };

    return (
        <div className="min-h-screen bg-white text-black font-sans selection:bg-blue-500 selection:text-white overflow-x-hidden">
            {/* 🔱 NEURAL GRADIENT BACKGROUND 🔱 */}
            <div className="fixed inset-0 z-0 pointer-events-none opacity-40">
                <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] bg-[#bae6fd] blur-[120px] rounded-full"></div>
                <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] bg-[#fbcfe8] blur-[120px] rounded-full"></div>
            </div>

            <ScrollArea className="h-screen w-full relative z-10">
                <div className="max-w-4xl mx-auto px-6 pt-10 pb-32 space-y-10">
                    
                    {/* Progress Indicator */}
                    <div className="flex items-center justify-between overflow-x-auto no-scrollbar gap-4 pb-4 animate-in fade-in slide-in-from-top-4 duration-700">
                        {steps.map((step, i) => (
                            <div key={step.id} className="flex flex-col items-center min-w-[70px] gap-2">
                                <div className={cn(
                                    "w-10 h-10 rounded-full flex items-center justify-center font-black text-xs border-[3px] transition-all",
                                    step.id === '01' 
                                        ? "bg-blue-600 border-black text-white shadow-lg scale-110" 
                                        : "bg-white border-gray-200 text-gray-400"
                                )}>
                                    {step.id}
                                </div>
                                <span className={cn(
                                    "text-[8px] font-black uppercase tracking-widest",
                                    step.id === '01' ? "text-blue-600" : "text-gray-300"
                                )}>
                                    {step.label}
                                </span>
                            </div>
                        ))}
                    </div>

                    {/* Form Hub */}
                    <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-[0_30px_60px_-15px_rgba(0,0,0,0.1)] border-b-[15px] border-black overflow-hidden animate-in slide-in-from-bottom-6 duration-1000">
                        <CardHeader className="bg-black text-white p-8 sm:p-12 border-b-[6px] border-blue-600">
                            <div className="flex items-center gap-5">
                                <div className="p-4 bg-blue-600 rounded-2xl shadow-xl transform rotate-[-4deg]">
                                    <User className="w-10 h-10 text-white" />
                                </div>
                                <div className="text-left">
                                    <CardTitle className="text-3xl sm:text-4xl font-black italic uppercase tracking-tighter">Personal Information</CardTitle>
                                    <CardDescription className="text-gray-400 font-bold uppercase text-[10px] tracking-[0.3em] mt-1">अपनी basic personal information भरें।</CardDescription>
                                </div>
                            </div>
                        </CardHeader>
                        
                        <CardContent className="p-8 sm:p-12 space-y-10">
                            {/* Profile Photo Section */}
                            <div className="flex flex-col items-center gap-6 text-center border-b-2 border-dashed border-gray-100 pb-10">
                                <div className="relative group">
                                    <div className="absolute -inset-1 bg-gradient-to-r from-blue-400 to-pink-400 rounded-[2.5rem] blur opacity-20 group-hover:opacity-40 transition-all"></div>
                                    <div 
                                        onClick={() => photoInputRef.current?.click()}
                                        className="relative w-32 h-32 sm:w-40 sm:h-40 rounded-[2.5rem] border-[4px] border-black bg-gray-50 flex flex-col items-center justify-center cursor-pointer overflow-hidden transition-all hover:scale-[1.02]"
                                    >
                                        {formData.profilePhoto ? (
                                            <Image src={formData.profilePhoto} alt="Preview" fill className="object-cover" unoptimized />
                                        ) : (
                                            <div className="flex flex-col items-center gap-3 opacity-30 group-hover:opacity-100 transition-opacity">
                                                <Camera className="w-12 h-12" />
                                                <span className="text-[9px] font-black uppercase tracking-widest">Upload Photo</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                                
                                <div className="space-y-3">
                                    <h4 className="text-sm font-black uppercase italic tracking-tight">Profile Photo</h4>
                                    <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">JPG / PNG Node (Max 2MB)</p>
                                    <div className="flex items-center gap-3 justify-center">
                                        <Button 
                                            variant="outline" 
                                            size="sm" 
                                            onClick={() => photoInputRef.current?.click()}
                                            className="h-9 border-2 border-black rounded-xl font-black uppercase text-[8px]"
                                        >
                                            <Upload className="mr-1.5 h-3.5 w-3.5" /> {formData.profilePhoto ? 'Change' : 'Upload'}
                                        </Button>
                                        {formData.profilePhoto && (
                                            <Button 
                                                variant="ghost" 
                                                size="sm" 
                                                onClick={removePhoto}
                                                className="h-9 text-red-500 hover:bg-red-50 font-black uppercase text-[8px]"
                                            >
                                                <X className="mr-1.5 h-3.5 w-3.5" /> Remove
                                            </Button>
                                        )}
                                    </div>
                                    <input ref={photoInputRef} type="file" className="hidden" accept="image/*" onChange={handlePhotoUpload} />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 text-left">
                                {/* Full Name */}
                                <div className="space-y-3">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Full Legal Name*</Label>
                                    <div className="relative group">
                                        <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 group-focus-within:text-blue-600 transition-colors" />
                                        <Input 
                                            name="fullName"
                                            value={formData.fullName}
                                            onChange={handleChange}
                                            placeholder="ENTER FULL NAME" 
                                            className="h-14 bg-gray-50 border-2 border-gray-100 rounded-2xl pl-12 font-black italic text-sm uppercase focus:border-blue-600 focus:bg-white transition-all shadow-inner" 
                                        />
                                    </div>
                                </div>

                                {/* Date of Birth */}
                                <div className="space-y-3">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Date of Birth*</Label>
                                    <div className="relative group">
                                        <CalendarIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 group-focus-within:text-blue-600 transition-colors" />
                                        <Input 
                                            name="dob"
                                            type="date"
                                            value={formData.dob}
                                            onChange={handleChange}
                                            className="h-14 bg-gray-50 border-2 border-gray-100 rounded-2xl pl-12 font-black text-sm uppercase focus:border-blue-600 focus:bg-white transition-all shadow-inner" 
                                        />
                                    </div>
                                </div>

                                {/* Age */}
                                <div className="space-y-3">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Age (Auto-Calculated)*</Label>
                                    <Input 
                                        name="age"
                                        value={formData.age}
                                        readOnly
                                        placeholder="00" 
                                        className="h-14 bg-gray-50/50 border-2 border-gray-100 rounded-2xl font-black text-xl text-center text-blue-600 shadow-inner" 
                                    />
                                </div>

                                {/* Gender */}
                                <div className="space-y-3">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Gender Identity*</Label>
                                    <Select value={formData.gender} onValueChange={handleSelectChange}>
                                        <SelectTrigger className="h-14 bg-gray-50 border-2 border-gray-100 rounded-2xl font-black uppercase text-xs shadow-inner">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent className="bg-white border-2 border-black rounded-xl">
                                            <SelectItem value="Male" className="font-black uppercase text-[10px]">MALE</SelectItem>
                                            <SelectItem value="Female" className="font-black uppercase text-[10px]">FEMALE</SelectItem>
                                            <SelectItem value="Other" className="font-black uppercase text-[10px]">OTHER</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                {/* Mobile Number */}
                                <div className="space-y-3">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Mobile Number (Primary)*</Label>
                                    <div className="relative group">
                                        <Smartphone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 group-focus-within:text-blue-600 transition-colors" />
                                        <Input 
                                            name="mobile"
                                            value={formData.mobile}
                                            onChange={handleChange}
                                            placeholder="91XXXXXXXX" 
                                            className="h-14 bg-gray-50 border-2 border-gray-100 rounded-2xl pl-12 font-black text-lg tracking-[0.2em] focus:border-blue-600 focus:bg-white transition-all shadow-inner" 
                                        />
                                    </div>
                                </div>

                                {/* WhatsApp Number */}
                                <div className="space-y-3">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">WhatsApp Number</Label>
                                    <div className="relative group">
                                        <div className="absolute left-4 top-1/2 -translate-y-1/2"><WhatsAppIcon className="w-5 h-5 text-gray-400" /></div>
                                        <Input 
                                            name="whatsapp"
                                            value={formData.whatsapp}
                                            onChange={handleChange}
                                            placeholder="91XXXXXXXX" 
                                            className="h-14 bg-gray-50 border-2 border-gray-100 rounded-2xl pl-12 font-black text-lg tracking-[0.2em] focus:border-blue-600 focus:bg-white transition-all shadow-inner" 
                                        />
                                    </div>
                                </div>

                                {/* Email Address */}
                                <div className="space-y-3 sm:col-span-2">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Email Address Hub</Label>
                                    <div className="relative group">
                                        <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 group-focus-within:text-blue-600 transition-colors" />
                                        <Input 
                                            name="email"
                                            type="email"
                                            value={formData.email}
                                            onChange={handleChange}
                                            placeholder="IDENTITY@DOMAIN.COM" 
                                            className="h-14 bg-gray-50 border-2 border-gray-100 rounded-2xl pl-12 font-bold text-sm uppercase focus:border-blue-600 focus:bg-white transition-all shadow-inner" 
                                        />
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                        
                        <CardFooter className="p-8 sm:p-12 bg-gray-50 border-t-2 border-black/5 flex flex-col sm:flex-row gap-6">
                            <Button 
                                variant="outline" 
                                onClick={() => router.push('/jobs')}
                                className="w-full sm:w-auto h-16 sm:h-20 px-10 border-[4px] border-black rounded-2xl font-black uppercase italic tracking-widest text-xs hover:bg-white transition-all"
                            >
                                <ArrowLeft className="mr-2 h-5 w-5" /> BACK
                            </Button>
                            
                            <Button 
                                onClick={handleSaveAndContinue}
                                disabled={isSubmitting}
                                className="flex-1 h-16 sm:h-20 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase italic tracking-[0.1em] text-sm sm:text-xl rounded-2xl shadow-xl border-b-[10px] border-blue-950 active:border-b-0 active:translate-y-2 transition-all group"
                            >
                                {isSubmitting ? <Loader2 className="animate-spin mr-3" /> : <ShieldCheck className="mr-3 h-6 w-6 sm:h-8 sm:w-8 group-hover:rotate-12 transition-transform" />}
                                SAVE & CONTINUE
                            </Button>
                        </CardFooter>
                    </Card>

                    <div className="text-center opacity-30 pt-10">
                         <p className="text-[10px] font-black uppercase tracking-[1em] italic text-gray-500">SUPREME RECRUITMENT HUB</p>
                    </div>
                </div>
            </ScrollArea>
        </div>
    );
}

function WhatsAppIcon({ className }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={className}>
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 1 1-7.6-10.6 8.38 8.38 0 0 1 3.8.9L22 4Z" />
        </svg>
    );
}
