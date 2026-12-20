'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { 
    ChevronRight, 
    ArrowLeft, 
    MapPin, 
    Home, 
    Globe, 
    Target, 
    CheckCircle2, 
    ShieldCheck, 
    Loader2,
    Navigation,
    Locate
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

/**
 * 🔱 PAGE 3 — LOCATION & ADDRESS INFORMATION
 * Candidate current and preferred work location node.
 */

// Basic State/City Data Node
const states = ["Maharashtra", "Delhi", "Karnataka", "Gujarat", "Uttar Pradesh", "Tamil Nadu", "Rajasthan", "Madhya Pradesh"];
const cities: Record<string, string[]> = {
    "Maharashtra": ["Mumbai", "Pune", "Nagpur", "Thane", "Nashik", "Aurangabad", "Solapur"],
    "Delhi": ["New Delhi", "North Delhi", "South Delhi", "West Delhi"],
    "Karnataka": ["Bangalore", "Mysore", "Hubli", "Dharwad", "Mangalore"],
    "Gujarat": ["Ahmedabad", "Surat", "Vadodara", "Rajkot", "Bhavnagar"],
    "Uttar Pradesh": ["Lucknow", "Kanpur", "Noida", "Ghaziabad", "Agra"],
    "Rajasthan": ["Jaipur", "Jodhpur", "Udaipur", "Kota", "Ajmer"]
};

export default function LocationInfoPage() {
    const router = useRouter();
    const { toast } = useToast();

    // Steps Configuration
    const steps = [
        { id: '01', label: 'Personal' },
        { id: '02', label: 'Location' },
        { id: '03', label: 'Education' },
        { id: '04', label: 'Experience' },
        { id: '05', label: 'Resources' },
        { id: '06', label: 'Job' },
        { id: '07', label: 'Documents' },
    ];

    // Form States
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [sameAsCurrent, setSameAsCurrent] = useState(false);

    const [locationData, setLocationData] = useState({
        // Current Location
        currentState: 'Maharashtra',
        currentCity: '',
        currentDistrict: '',
        currentArea: '',
        currentPincode: '',
        currentAddress: '',

        // Permanent Address
        permanentState: '',
        permanentCity: '',
        permanentDistrict: '',
        permanentArea: '',
        permanentPincode: '',
        permanentAddress: '',

        // Preferred Work Location
        preferredState: 'Maharashtra',
        preferredCity: '',
        preferredArea: '',
        workingRadius: 'Within 10 KM',
        locationPreference: 'Local Area'
    });

    // Handle "Same Address" Logic
    useEffect(() => {
        if (sameAsCurrent) {
            setLocationData(prev => ({
                ...prev,
                permanentState: prev.currentState,
                permanentCity: prev.currentCity,
                permanentDistrict: prev.currentDistrict,
                permanentArea: prev.currentArea,
                permanentPincode: prev.currentPincode,
                permanentAddress: prev.currentAddress
            }));
        }
    }, [sameAsCurrent, locationData.currentState, locationData.currentCity, locationData.currentDistrict, locationData.currentArea, locationData.currentPincode, locationData.currentAddress]);

    // Load from LocalStorage
    useEffect(() => {
        const saved = localStorage.getItem('job_app_location');
        if (saved) {
            try {
                setLocationData(JSON.parse(saved));
            } catch (e) {
                console.error("Failed to parse location node");
            }
        }
    }, []);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setLocationData(prev => ({ ...prev, [name]: value }));
    };

    const handleSelectChange = (name: string, val: string) => {
        setLocationData(prev => ({ ...prev, [name]: val }));
    };

    const validate = () => {
        const { currentState, currentCity, currentArea, currentPincode, currentAddress, preferredState, preferredCity } = locationData;
        if (!currentState || !currentCity || !currentArea || !currentPincode || !currentAddress || !preferredState || !preferredCity) {
            toast({ variant: 'destructive', title: 'Data Missing', description: 'Please fill all mandatory (*) fields.' });
            return false;
        }
        if (currentPincode.length !== 6) {
            toast({ variant: 'destructive', title: 'Invalid PIN', description: 'Enter a valid 6-digit Indian PIN Code.' });
            return false;
        }
        return true;
    };

    const handleSaveAndContinue = () => {
        if (!validate()) return;
        setIsSubmitting(true);
        setTimeout(() => {
            localStorage.setItem('job_app_location', JSON.stringify(locationData));
            setIsSubmitting(false);
            toast({ title: 'Location Logged ✓', description: 'Proceeding to Education section.' });
            router.push('/jobs/education'); // 🔱 NAVIGATION TO PAGE 4 🔱
        }, 800);
    };

    return (
        <div className="min-h-screen bg-white text-black font-sans selection:bg-blue-500 selection:text-white overflow-x-hidden">
            {/* 🔱 NEURAL GRADIENT HUB 🔱 */}
            <div className="fixed inset-0 z-0 pointer-events-none opacity-40">
                <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] bg-[#bae6fd] blur-[120px] rounded-full"></div>
                <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] bg-[#fbcfe8] blur-[120px] rounded-full"></div>
            </div>

            <ScrollArea className="h-screen w-full relative z-10">
                <div className="max-w-5xl mx-auto px-6 pt-10 pb-32 space-y-12">
                    
                    {/* Progress Indicator Node */}
                    <div className="flex items-center justify-between overflow-x-auto no-scrollbar gap-4 pb-4 animate-in fade-in slide-in-from-top-4 duration-700">
                        {steps.map((step) => (
                            <div key={step.id} className="flex flex-col items-center min-w-[70px] gap-2">
                                <div className={cn(
                                    "w-10 h-10 rounded-full flex items-center justify-center font-black text-xs border-[3px] transition-all",
                                    step.id === '02' 
                                        ? "bg-blue-600 border-black text-white shadow-lg scale-110" 
                                        : (parseInt(step.id) < 2 ? "bg-emerald-500 border-black text-white" : "bg-white border-gray-200 text-gray-400")
                                )}>
                                    {parseInt(step.id) < 2 ? <CheckCircle2 className="w-5 h-5" /> : step.id}
                                </div>
                                <span className={cn(
                                    "text-[8px] font-black uppercase tracking-widest",
                                    step.id === '02' ? "text-blue-600" : "text-gray-300"
                                )}>
                                    {step.label}
                                </span>
                            </div>
                        ))}
                    </div>

                    {/* Page Header */}
                    <div className="text-left space-y-2 px-2 animate-in fade-in slide-in-from-left duration-700">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-blue-600 rounded-2xl shadow-xl border-2 border-black rotate-[-3deg]">
                                <MapPin className="w-8 h-8 text-white" />
                            </div>
                            <div>
                                <h1 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter leading-none">Location & Address</h1>
                                <p className="text-gray-500 font-bold uppercase text-[10px] sm:text-xs tracking-widest mt-2 italic">अपनी वर्तमान लोकेशन और काम करने की पसंदीदा जगह की जानकारी भरें।</p>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 animate-in slide-in-from-bottom-8 duration-1000">
                        
                        {/* 🔱 SECTION 1: CURRENT LOCATION 🔱 */}
                        <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col text-left">
                            <CardHeader className="bg-black text-white p-6 border-b-[6px] border-blue-600">
                                <CardTitle className="text-xl font-black uppercase italic tracking-widest flex items-center gap-3"><Locate className="w-5 h-5 text-blue-500" /> Current Location</CardTitle>
                            </CardHeader>
                            <CardContent className="p-8 space-y-6">
                                <div className="grid grid-cols-2 gap-6">
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">State*</Label>
                                        <Select value={locationData.currentState} onValueChange={(v) => handleSelectChange('currentState', v)}>
                                            <SelectTrigger className="h-14 bg-gray-50 border-2 border-black/5 rounded-xl font-black uppercase text-[10px]"><SelectValue /></SelectTrigger>
                                            <SelectContent className="bg-white border-2 border-black rounded-xl">
                                                {states.map(s => <SelectItem key={s} value={s} className="font-bold text-[10px]">{s}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">City*</Label>
                                        <Select value={locationData.currentCity} onValueChange={(v) => handleSelectChange('currentCity', v)}>
                                            <SelectTrigger className="h-14 bg-gray-50 border-2 border-black/5 rounded-xl font-black uppercase text-[10px]"><SelectValue placeholder="Select City" /></SelectTrigger>
                                            <SelectContent className="bg-white border-2 border-black rounded-xl">
                                                {(cities[locationData.currentState] || []).map(c => <SelectItem key={c} value={c} className="font-bold text-[10px]">{c}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-6">
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Area / Locality*</Label>
                                        <Input name="currentArea" value={locationData.currentArea} onChange={handleChange} className="h-14 bg-gray-50 border-2 border-black/5 rounded-xl font-black italic text-xs uppercase" placeholder="NAME OF AREA" />
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">PIN Code*</Label>
                                        <Input name="currentPincode" value={locationData.currentPincode} onChange={handleChange} className="h-14 bg-gray-50 border-2 border-black/5 rounded-xl font-black text-lg tracking-[0.2em]" placeholder="000000" maxLength={6} />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Current Full Address*</Label>
                                    <Input name="currentAddress" value={locationData.currentAddress} onChange={handleChange} className="h-14 bg-gray-50 border-2 border-black/5 rounded-xl font-bold text-xs uppercase" placeholder="ENTER FULL ADDRESS" />
                                </div>
                            </CardContent>
                        </Card>

                        {/* 🔱 SECTION 2: PERMANENT ADDRESS 🔱 */}
                        <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col text-left">
                            <CardHeader className="bg-black text-white p-6 border-b-[6px] border-pink-600 flex flex-row items-center justify-between">
                                <CardTitle className="text-xl font-black uppercase italic tracking-widest flex items-center gap-3"><Home className="w-5 h-5 text-pink-500" /> Permanent Address</CardTitle>
                                <div className="flex items-center space-x-2">
                                    <Checkbox id="sameAs" checked={sameAsCurrent} onCheckedChange={(v) => setSameAsCurrent(v as boolean)} className="border-white/50 data-[state=checked]:bg-pink-600" />
                                    <Label htmlFor="sameAs" className="text-[7px] font-black uppercase text-white/70 cursor-pointer">Same as current</Label>
                                </div>
                            </CardHeader>
                            <CardContent className="p-8 space-y-6">
                                <div className={cn("space-y-6 transition-all", sameAsCurrent && "opacity-40 pointer-events-none")}>
                                    <div className="grid grid-cols-2 gap-6">
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">State</Label>
                                            <Select value={locationData.permanentState} onValueChange={(v) => handleSelectChange('permanentState', v)}>
                                                <SelectTrigger className="h-14 bg-gray-50 border-2 border-black/5 rounded-xl font-black uppercase text-[10px]"><SelectValue placeholder="Select" /></SelectTrigger>
                                                <SelectContent className="bg-white border-2 border-black">
                                                    {states.map(s => <SelectItem key={s} value={s} className="font-bold text-[10px]">{s}</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">City</Label>
                                            <Select value={locationData.permanentCity} onValueChange={(v) => handleSelectChange('permanentCity', v)}>
                                                <SelectTrigger className="h-14 bg-gray-50 border-2 border-black/5 rounded-xl font-black uppercase text-[10px]"><SelectValue placeholder="Select" /></SelectTrigger>
                                                <SelectContent className="bg-white border-2 border-black">
                                                    {(cities[locationData.permanentState] || []).map(c => <SelectItem key={c} value={c} className="font-bold text-[10px]">{c}</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-6">
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Area / Locality</Label>
                                            <Input name="permanentArea" value={locationData.permanentArea} onChange={handleChange} className="h-14 bg-gray-50 border-2 border-black/5 rounded-xl font-black italic text-xs uppercase" placeholder="NAME OF AREA" />
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">PIN Code</Label>
                                            <Input name="permanentPincode" value={locationData.permanentPincode} onChange={handleChange} className="h-14 bg-gray-50 border-2 border-black/5 rounded-xl font-black text-lg tracking-[0.2em]" placeholder="000000" maxLength={6} />
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Full Address</Label>
                                        <Input name="permanentAddress" value={locationData.permanentAddress} onChange={handleChange} className="h-14 bg-gray-50 border-2 border-black/5 rounded-xl font-bold text-xs uppercase" placeholder="ENTER FULL ADDRESS" />
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* 🔱 SECTION 3: PREFERRED WORK LOCATION 🔱 */}
                        <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col text-left">
                            <CardHeader className="bg-black text-white p-6 border-b-[6px] border-emerald-600">
                                <CardTitle className="text-xl font-black uppercase italic tracking-widest flex items-center gap-3"><Globe className="w-5 h-5 text-emerald-500" /> Preferred Work Hub</CardTitle>
                            </CardHeader>
                            <CardContent className="p-8 space-y-6">
                                <div className="grid grid-cols-2 gap-6">
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Preferred State*</Label>
                                        <Select value={locationData.preferredState} onValueChange={(v) => handleSelectChange('preferredState', v)}>
                                            <SelectTrigger className="h-14 bg-gray-50 border-2 border-black/5 rounded-xl font-black uppercase text-[10px]"><SelectValue /></SelectTrigger>
                                            <SelectContent className="bg-white border-2 border-black">
                                                {states.map(s => <SelectItem key={s} value={s} className="font-bold text-[10px]">{s}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Preferred City*</Label>
                                        <Select value={locationData.preferredCity} onValueChange={(v) => handleSelectChange('preferredCity', v)}>
                                            <SelectTrigger className="h-14 bg-gray-50 border-2 border-black/5 rounded-xl font-black uppercase text-[10px]"><SelectValue placeholder="Select City" /></SelectTrigger>
                                            <SelectContent className="bg-white border-2 border-black">
                                                {(cities[locationData.preferredState] || []).map(c => <SelectItem key={c} value={c} className="font-bold text-[10px]">{c}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Preferred Area / Locality</Label>
                                    <Input name="preferredArea" value={locationData.preferredArea} onChange={handleChange} className="h-14 bg-gray-50 border-2 border-black/5 rounded-xl font-black italic text-xs uppercase" placeholder="SPECIFIC ZONE" />
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Working Radius Capability</Label>
                                    <Select value={locationData.workingRadius} onValueChange={(v) => handleSelectChange('workingRadius', v)}>
                                        <SelectTrigger className="h-14 bg-gray-50 border-2 border-black/5 rounded-xl font-black uppercase text-[10px]"><SelectValue /></SelectTrigger>
                                        <SelectContent className="bg-white border-2 border-black">
                                            {["Within 5 KM", "Within 10 KM", "Within 20 KM", "Anywhere in City", "Willing to Travel"].map(r => <SelectItem key={r} value={r} className="font-bold text-[10px] uppercase">{r}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </CardContent>
                        </Card>

                        {/* 🔱 SECTION 4: LOCATION PREFERENCE 🔱 */}
                        <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col text-left">
                            <CardHeader className="bg-black text-white p-6 border-b-[6px] border-orange-600">
                                <CardTitle className="text-xl font-black uppercase italic tracking-widest flex items-center gap-3"><Target className="w-5 h-5 text-orange-500" /> Operational Preference</CardTitle>
                            </CardHeader>
                            <CardContent className="p-8 space-y-6">
                                <div className="space-y-4">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-[0.2em] leading-relaxed">आप किस प्रकार के क्षेत्र में काम करना पसंद करेंगे?*</Label>
                                    <Select value={locationData.locationPreference} onValueChange={(v) => handleSelectChange('locationPreference', v)}>
                                        <SelectTrigger className="h-16 bg-gray-50 border-2 border-black/5 rounded-[1.5rem] font-black uppercase text-xs italic">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent className="bg-white border-2 border-black">
                                            {["Local Area", "City Area", "Nearby Areas", "Multiple Locations", "Anywhere Assigned"].map(opt => <SelectItem key={opt} value={opt} className="font-black text-[10px] uppercase italic">{opt}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="p-6 bg-blue-50 rounded-2xl border-2 border-blue-100 flex items-center gap-4">
                                    <div className="p-2 bg-blue-600 rounded-lg"><Navigation className="w-5 h-5 text-white" /></div>
                                    <p className="text-[9px] font-bold text-blue-600 uppercase tracking-widest leading-relaxed">System Note: Your location data helps in optimal route mapping and node assignment.</p>
                                </div>
                            </CardContent>
                        </Card>

                    </div>

                    {/* Bottom Action Bar */}
                    <div className="flex flex-col sm:flex-row gap-6 pt-10 animate-in fade-in slide-in-from-bottom-6 duration-1000">
                        <Button 
                            variant="outline" 
                            onClick={() => router.push('/jobs/personal')}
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
                         <p className="text-[10px] font-black uppercase tracking-[1em] italic text-gray-500">SUPREME RECRUITMENT HUB • LOCATION NODE</p>
                    </div>
                </div>
            </ScrollArea>
        </div>
    );
}
