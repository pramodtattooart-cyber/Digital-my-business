'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { 
    ChevronRight, 
    ArrowLeft, 
    Smartphone, 
    Laptop, 
    Bike, 
    Wifi, 
    ShieldCheck, 
    CheckCircle2, 
    Loader2,
    Zap,
    Cpu,
    Smartphone as PhoneIcon,
    Globe,
    Car,
    IdCard,
    Headphones,
    BatteryCharging,
    Printer,
    Scan,
    Signal,
    MoreHorizontal,
    Monitor,
    MousePointer2,
    Plus,
    X,
    MapPin
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

/**
 * 🔱 PAGE 6 — DEVICE, INTERNET & VEHICLE INFORMATION
 * Detailed resource inventory for job candidates.
 */

const travelDistances = ["5 KM", "10 KM", "20 KM", "30 KM+", "Flexible"];
const additionalEquipments = [
    { id: 'powerbank', label: 'Power Bank', icon: BatteryCharging },
    { id: 'headset', label: 'Earphones / Headset', icon: Headphones },
    { id: 'printer', label: 'Printer', icon: Printer },
    { id: 'scanner', label: 'Scanner', icon: Scan },
    { id: 'network', label: 'Reliable Mobile Network', icon: Signal },
];

export default function ResourcesInfoPage() {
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
    const [smartphone, setSmartphone] = useState({
        has: 'Yes' as 'Yes' | 'No',
        brand: '',
        model: '',
        os: 'Android',
        version: '',
        isShared: 'Personal' as 'Personal' | 'Shared'
    });

    const [internet, setInternet] = useState({
        has: 'Yes' as 'Yes' | 'No',
        type: 'Mobile Data' as 'Mobile Data' | 'Wi-Fi' | 'Both',
        availability: ''
    });

    const [computer, setComputer] = useState({
        type: 'None' as 'Laptop' | 'Desktop' | 'Both' | 'None',
        brand: '',
        model: '',
        os: 'Windows',
        ram: '8GB',
        storage: '256GB',
        isShared: 'Personal' as 'Personal' | 'Shared'
    });

    const [vehicle, setVehicle] = useState({
        type: 'No Vehicle' as 'Bike' | 'Scooter' | 'Car' | 'No Vehicle' | 'Other',
        brand: '',
        model: '',
        ownership: 'Own',
        hasLicense: 'Yes' as 'Yes' | 'No'
    });

    const [travel, setTravel] = useState({
        isComfortable: 'Yes' as 'Yes' | 'No' | 'Depending on Location',
        distance: '10 KM'
    });

    const [equipment, setEquipment] = useState<string[]>([]);
    const [otherEquipment, setOtherEquipment] = useState('');

    // Load from LocalStorage
    useEffect(() => {
        const saved = localStorage.getItem('job_app_resources_v2');
        if (saved) {
            try {
                const data = JSON.parse(saved);
                if (data.smartphone) setSmartphone(data.smartphone);
                if (data.internet) setInternet(data.internet);
                if (data.computer) setComputer(data.computer);
                if (data.vehicle) setVehicle(data.vehicle);
                if (data.travel) setTravel(data.travel);
                if (data.equipment) setEquipment(data.equipment);
                if (data.otherEquipment) setOtherEquipment(data.otherEquipment);
            } catch (e) { console.error("Sync Error in Resources Node"); }
        }
    }, []);

    const toggleEquipment = (id: string) => {
        setEquipment(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
    };

    const validate = () => {
        if (smartphone.has === 'Yes' && (!smartphone.brand || !smartphone.model)) {
            toast({ variant: 'destructive', title: 'Smartphone Details', description: 'Please enter your smartphone brand and model.' });
            return false;
        }
        return true;
    };

    const handleSaveAndContinue = () => {
        if (!validate()) return;
        setIsSubmitting(true);
        
        const masterData = { smartphone, internet, computer, vehicle, travel, equipment, otherEquipment };
        
        setTimeout(() => {
            localStorage.setItem('job_app_resources_v2', JSON.stringify(masterData));
            setIsSubmitting(false);
            toast({ title: 'Resources Logged ✓', description: 'Proceeding to Job Preference.' });
            router.push('/jobs/preference'); 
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
                            const isActive = step.id === '05';
                            const isDone = stepId < 5;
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
                                <Zap className="w-8 h-8" />
                            </div>
                            <div>
                                <h1 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter leading-none">Device & Resources</h1>
                                <p className="text-gray-500 font-bold uppercase text-[10px] sm:text-xs tracking-widest mt-2 italic">काम के लिए आपके पास उपलब्ध smartphone, laptop, internet और vehicle की जानकारी दें।</p>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 animate-in slide-in-from-bottom-8 duration-700">
                        
                        {/* 🔱 1. SMARTPHONE INFORMATION 🔱 */}
                        <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col">
                            <CardHeader className="bg-black text-white p-6 border-b-[6px] border-pink-600">
                                <CardTitle className="text-xl font-black uppercase italic tracking-widest flex items-center gap-3"><Smartphone className="w-5 h-5 text-pink-500" /> Smartphone Node</CardTitle>
                            </CardHeader>
                            <CardContent className="p-8 space-y-8">
                                <div className="space-y-4">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Do you have a smartphone?*</Label>
                                    <RadioGroup value={smartphone.has} onValueChange={(v) => setSmartphone({...smartphone, has: v as any})} className="flex gap-6">
                                        <div className="flex items-center space-x-2">
                                            <RadioGroupItem value="Yes" id="s1" className="border-black text-blue-600" />
                                            <Label htmlFor="s1" className="text-xs font-black uppercase italic">YES</Label>
                                        </div>
                                        <div className="flex items-center space-x-2">
                                            <RadioGroupItem value="No" id="s2" className="border-black text-red-600" />
                                            <Label htmlFor="s2" className="text-xs font-black uppercase italic">NO</Label>
                                        </div>
                                    </RadioGroup>
                                </div>

                                {smartphone.has === 'Yes' && (
                                    <div className="space-y-6 pt-6 border-t-2 border-dashed border-gray-100 animate-in fade-in duration-500">
                                        <div className="grid grid-cols-2 gap-6">
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black uppercase text-gray-500">Brand*</Label>
                                                <Input value={smartphone.brand} onChange={e => setSmartphone({...smartphone, brand: e.target.value.toUpperCase()})} className="h-12 bg-gray-50 border-2 border-black/5 rounded-xl font-bold text-xs" placeholder="e.g. SAMSUNG" />
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black uppercase text-gray-500">Model*</Label>
                                                <Input value={smartphone.model} onChange={e => setSmartphone({...smartphone, model: e.target.value.toUpperCase()})} className="h-12 bg-gray-50 border-2 border-black/5 rounded-xl font-bold text-xs" placeholder="e.g. GALAXY S23" />
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-2 gap-6">
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black uppercase text-gray-500">OS Node</Label>
                                                <Select value={smartphone.os} onValueChange={v => setSmartphone({...smartphone, os: v})}>
                                                    <SelectTrigger className="h-12 bg-gray-50 border-2 border-black/5 rounded-xl font-black uppercase text-[10px]"><SelectValue /></SelectTrigger>
                                                    <SelectContent className="bg-white border-2 border-black">
                                                        <SelectItem value="Android" className="font-black text-[10px]">ANDROID</SelectItem>
                                                        <SelectItem value="iOS" className="font-black text-[10px]">IOS (IPHONE)</SelectItem>
                                                        <SelectItem value="Other" className="font-black text-[10px]">OTHER</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black uppercase text-gray-500">Device Ownership</Label>
                                                <Select value={smartphone.isShared} onValueChange={v => setSmartphone({...smartphone, isShared: v as any})}>
                                                    <SelectTrigger className="h-12 bg-gray-50 border-2 border-black/5 rounded-xl font-black uppercase text-[10px]"><SelectValue /></SelectTrigger>
                                                    <SelectContent className="bg-white border-2 border-black">
                                                        <SelectItem value="Personal" className="font-black text-[10px]">PERSONAL</SelectItem>
                                                        <SelectItem value="Shared" className="font-black text-[10px]">SHARED DEVICE</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* 🔱 2. INTERNET CONNECTIVITY 🔱 */}
                        <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col">
                            <CardHeader className="bg-black text-white p-6 border-b-[6px] border-blue-600">
                                <CardTitle className="text-xl font-black uppercase italic tracking-widest flex items-center gap-3"><Globe className="w-5 h-5 text-blue-500" /> Internet Pulse</CardTitle>
                            </CardHeader>
                            <CardContent className="p-8 space-y-8">
                                <div className="space-y-4">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Do you have regular internet access?*</Label>
                                    <RadioGroup value={internet.has} onValueChange={(v) => setInternet({...internet, has: v as any})} className="flex gap-6">
                                        <div className="flex items-center space-x-2">
                                            <RadioGroupItem value="Yes" id="i1" className="border-black text-blue-600" />
                                            <Label htmlFor="i1" className="text-xs font-black uppercase italic">YES</Label>
                                        </div>
                                        <div className="flex items-center space-x-2">
                                            <RadioGroupItem value="No" id="i2" className="border-black text-red-600" />
                                            <Label htmlFor="i2" className="text-xs font-black uppercase italic">NO</Label>
                                        </div>
                                    </RadioGroup>
                                </div>

                                {internet.has === 'Yes' && (
                                    <div className="space-y-6 pt-6 border-t-2 border-dashed border-gray-100 animate-in fade-in duration-500">
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-black uppercase text-gray-500">Internet Connection Type</Label>
                                            <div className="grid grid-cols-3 gap-2">
                                                {['Mobile Data', 'Wi-Fi', 'Both'].map(type => (
                                                    <Button 
                                                        key={type}
                                                        variant={internet.type === type ? 'default' : 'outline'}
                                                        onClick={() => setInternet({...internet, type: type as any})}
                                                        className={cn("h-10 text-[9px] font-black uppercase rounded-lg border-2", internet.type === type ? "bg-blue-600 text-white border-black" : "border-black/5")}
                                                    >
                                                        {type}
                                                    </Button>
                                                ))}
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-black uppercase text-gray-500">Daily Availability (Approx Hours)</Label>
                                            <Input value={internet.availability} onChange={e => setInternet({...internet, availability: e.target.value})} className="h-12 bg-gray-50 border-2 border-black/5 rounded-xl font-black text-center" placeholder="e.g. 24 HOURS" />
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* 🔱 3. LAPTOP / COMPUTER 🔱 */}
                        <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col lg:col-span-2">
                            <CardHeader className="bg-black text-white p-6 border-b-[6px] border-purple-600">
                                <CardTitle className="text-xl font-black uppercase italic tracking-widest flex items-center gap-3"><Monitor className="w-5 h-5 text-purple-500" /> Laptop / Desktop Node</CardTitle>
                            </CardHeader>
                            <CardContent className="p-8 space-y-8">
                                <div className="space-y-4">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Do you have a laptop or computer?*</Label>
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                                        {['Laptop', 'Desktop', 'Both', 'None'].map(opt => (
                                            <div 
                                                key={opt}
                                                onClick={() => setComputer({...computer, type: opt as any})}
                                                className={cn(
                                                    "p-6 rounded-2xl border-4 flex flex-col items-center justify-center gap-2 cursor-pointer transition-all active:scale-95",
                                                    computer.type === opt ? "bg-purple-600 border-black text-white shadow-lg" : "bg-gray-50 border-black/5 text-gray-400"
                                                )}
                                            >
                                                {opt === 'None' ? <X className="w-6 h-6" /> : <Laptop className="w-6 h-6" />}
                                                <span className="text-[10px] font-black uppercase italic">{opt}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {computer.type !== 'None' && (
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-8 border-t-2 border-dashed border-gray-100 animate-in slide-in-from-bottom-2">
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-black text-gray-500 uppercase">Brand & Model</Label>
                                            <Input value={computer.brand} onChange={e => setComputer({...computer, brand: e.target.value.toUpperCase()})} className="h-12 bg-gray-50 border-2 border-black/5 rounded-xl font-bold text-xs" placeholder="e.g. DELL XPS" />
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-black text-gray-500 uppercase">RAM Capacity</Label>
                                            <Select value={computer.ram} onValueChange={v => setComputer({...computer, ram: v})}>
                                                <SelectTrigger className="h-12 bg-gray-50 border-2 border-black/5 rounded-xl font-black uppercase text-[10px]"><SelectValue /></SelectTrigger>
                                                <SelectContent className="bg-white border-2 border-black">
                                                    {['4GB', '8GB', '16GB', '32GB+'].map(r => <SelectItem key={r} value={r} className="font-black text-[10px]">{r} NODE</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-black text-gray-500 uppercase">Storage Hub</Label>
                                            <Input value={computer.storage} onChange={e => setComputer({...computer, storage: e.target.value.toUpperCase()})} className="h-12 bg-gray-50 border-2 border-black/5 rounded-xl font-black text-center" placeholder="e.g. 512GB SSD" />
                                        </div>
                                    </div>
                                )}
                                <div className="p-4 bg-purple-50 rounded-xl border-2 border-purple-100 flex items-center gap-3 text-left">
                                    <div className="p-2 bg-purple-600 rounded-lg shrink-0"><Monitor className="w-4 h-4 text-white" /></div>
                                    <p className="text-[9px] font-bold text-purple-600 uppercase tracking-widest leading-relaxed">System Note: Laptop/Computer details केवल work suitability समझने के लिए collect की जा रही हैं।</p>
                                </div>
                            </CardContent>
                        </Card>

                        {/* 🔱 4. VEHICLE INFORMATION 🔱 */}
                        <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col">
                            <CardHeader className="bg-black text-white p-6 border-b-[6px] border-emerald-600">
                                <CardTitle className="text-xl font-black uppercase italic tracking-widest flex items-center gap-3"><Bike className="w-5 h-5 text-emerald-500" /> Logistic Node (Vehicle)</CardTitle>
                            </CardHeader>
                            <CardContent className="p-8 space-y-8 text-left">
                                <div className="space-y-4">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Do you have a vehicle for field work?*</Label>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                        {['Bike', 'Scooter', 'Car', 'No Vehicle'].map(opt => (
                                            <Button 
                                                key={opt}
                                                variant={vehicle.type === opt ? 'default' : 'outline'}
                                                onClick={() => setVehicle({...vehicle, type: opt as any})}
                                                className={cn("h-12 text-[9px] font-black uppercase rounded-xl border-2", vehicle.type === opt ? "bg-emerald-600 text-white border-black" : "border-black/5")}
                                            >
                                                {opt}
                                            </Button>
                                        ))}
                                    </div>
                                </div>

                                {vehicle.type !== 'No Vehicle' && (
                                    <div className="space-y-6 pt-6 border-t-2 border-dashed border-gray-100 animate-in fade-in duration-500">
                                        <div className="grid grid-cols-2 gap-6">
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black text-gray-500 uppercase">Brand / Model</Label>
                                                <Input value={vehicle.model} onChange={e => setVehicle({...vehicle, model: e.target.value.toUpperCase()})} className="h-12 bg-gray-50 border-2 border-black/5 rounded-xl font-bold text-xs" placeholder="e.g. HONDA ACTIVA" />
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black text-gray-500 uppercase">Driving Licence?*</Label>
                                                <RadioGroup value={vehicle.hasLicense} onValueChange={(v) => setVehicle({...vehicle, hasLicense: v as any})} className="flex gap-4 mt-2">
                                                    <div className="flex items-center space-x-1"><RadioGroupItem value="Yes" id="l1" className="w-4 h-4 border-black text-emerald-600" /><Label htmlFor="l1" className="text-[10px] font-black uppercase">YES</Label></div>
                                                    <div className="flex items-center space-x-1"><RadioGroupItem value="No" id="l2" className="w-4 h-4 border-black text-red-600" /><Label htmlFor="l2" className="text-[10px] font-black uppercase">NO</Label></div>
                                                </RadioGroup>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* 🔱 5. FIELD TRAVEL 🔱 */}
                        <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col">
                            <CardHeader className="bg-black text-white p-6 border-b-[6px] border-orange-600">
                                <CardTitle className="text-xl font-black uppercase italic tracking-widest flex items-center gap-3"><MapPin className="w-5 h-5 text-orange-500" /> Operational Movement</CardTitle>
                            </CardHeader>
                            <CardContent className="p-8 space-y-8 text-left">
                                <div className="space-y-4">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Are you comfortable travelling for field work?*</Label>
                                    <RadioGroup value={travel.isComfortable} onValueChange={(v) => setTravel({...travel, isComfortable: v as any})} className="flex flex-col gap-4">
                                        <div className="flex items-center space-x-3 p-4 bg-gray-50 rounded-xl border-2 border-black/5 cursor-pointer">
                                            <RadioGroupItem value="Yes" id="t1" className="border-black text-blue-600" />
                                            <Label htmlFor="t1" className="text-xs font-black uppercase italic cursor-pointer">YES, ABSOLUTELY</Label>
                                        </div>
                                        <div className="flex items-center space-x-3 p-4 bg-gray-50 rounded-xl border-2 border-black/5 cursor-pointer">
                                            <RadioGroupItem value="Depending on Location" id="t2" className="border-black text-orange-600" />
                                            <Label htmlFor="t2" className="text-xs font-black uppercase italic cursor-pointer">DEPENDING ON LOCATION</Label>
                                        </div>
                                        <div className="flex items-center space-x-3 p-4 bg-gray-50 rounded-xl border-2 border-black/5 cursor-pointer">
                                            <RadioGroupItem value="No" id="t3" className="border-black text-red-600" />
                                            <Label htmlFor="t3" className="text-xs font-black uppercase italic cursor-pointer">NO NODE</Label>
                                        </div>
                                    </RadioGroup>
                                </div>

                                {travel.isComfortable !== 'No' && (
                                    <div className="space-y-2 pt-4 border-t-2 border-dashed border-gray-100">
                                        <Label className="text-[10px] font-black uppercase text-gray-500">Maximum comfortable travel distance</Label>
                                        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                                            {travelDistances.map(dist => (
                                                <Button 
                                                    key={dist}
                                                    variant={travel.distance === dist ? 'default' : 'outline'}
                                                    onClick={() => setTravel({...travel, distance: dist})}
                                                    className={cn("h-10 text-[8px] font-black uppercase rounded-lg border-2", travel.distance === dist ? "bg-orange-600 text-white border-black" : "border-black/5")}
                                                >
                                                    {dist}
                                                </Button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* 🔱 6. ADDITIONAL WORK RESOURCES 🔱 */}
                        <Card className="bg-white border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col lg:col-span-2">
                            <CardHeader className="bg-black text-white p-6 border-b-[6px] border-cyan-600">
                                <CardTitle className="text-xl font-black uppercase italic tracking-widest flex items-center gap-3"><Zap className="w-5 h-5 text-cyan-500" /> Work Gear Matrix</CardTitle>
                            </CardHeader>
                            <CardContent className="p-8 space-y-10">
                                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                                    {additionalEquipments.map(item => (
                                        <div 
                                            key={item.id}
                                            onClick={() => toggleEquipment(item.id)}
                                            className={cn(
                                                "p-6 rounded-[2rem] border-4 flex flex-col items-center justify-center gap-3 cursor-pointer transition-all active:scale-95",
                                                equipment.includes(item.id) ? "bg-cyan-600 border-black text-white shadow-lg" : "bg-gray-50 border-black/5 text-gray-400"
                                            )}
                                        >
                                            <item.icon className="w-8 h-8" />
                                            <span className="text-[8px] font-black uppercase text-center leading-tight">{item.label}</span>
                                        </div>
                                    ))}
                                    <div 
                                        className={cn(
                                            "p-6 rounded-[2rem] border-4 flex flex-col items-center justify-center gap-3 cursor-pointer transition-all active:scale-95",
                                            otherEquipment ? "bg-cyan-600 border-black text-white shadow-lg" : "bg-gray-50 border-black/5 text-gray-400"
                                        )}
                                    >
                                        <Plus className="w-8 h-8" />
                                        <Input 
                                            value={otherEquipment} 
                                            onChange={e => setOtherEquipment(e.target.value.toUpperCase())}
                                            placeholder="OTHER..." 
                                            className="h-8 bg-transparent border-none text-center font-black uppercase text-[8px] placeholder:text-gray-400 focus-visible:ring-0" 
                                        />
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* 🔱 7. RESOURCE SUMMARY 🔱 */}
                        <Card className="bg-blue-600 border-[4px] border-black rounded-[2.5rem] shadow-xl border-b-[15px] border-black overflow-hidden flex flex-col lg:col-span-2 animate-in fade-in duration-700">
                             <CardContent className="p-10 flex flex-col md:flex-row items-center justify-between gap-10 text-left">
                                <div className="space-y-2 text-center md:text-left">
                                    <h3 className="text-3xl font-black italic uppercase tracking-tighter text-white leading-none">Your Work Resources</h3>
                                    <p className="text-blue-200 font-bold uppercase text-[10px] tracking-widest">Active Asset Inventory Summary</p>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4 w-full md:w-auto">
                                    <SummaryNode icon="📱" label="Smartphone" status={smartphone.has === 'Yes' ? 'Available' : 'None'} />
                                    <SummaryNode icon="🌐" label="Internet" status={internet.has === 'Yes' ? 'Available' : 'None'} />
                                    <SummaryNode icon="💻" label="Laptop" status={computer.type !== 'None' ? 'Available' : 'None'} />
                                    <SummaryNode icon="🏍️" label="Vehicle" status={vehicle.type !== 'No Vehicle' ? 'Available' : 'None'} />
                                    <SummaryNode icon="🪪" label="Licence" status={vehicle.hasLicense === 'Yes' ? 'Available' : 'None'} />
                                </div>
                             </CardContent>
                        </Card>

                    </div>

                    {/* Bottom Action Bar */}
                    <div className="flex flex-col sm:flex-row gap-6 pt-10 animate-in fade-in slide-in-from-bottom-6 duration-1000">
                        <Button 
                            variant="outline" 
                            onClick={() => router.push('/jobs/experience')}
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
                         <p className="text-[10px] font-black uppercase tracking-[1em] italic text-gray-500">SUPREME RECRUITMENT HUB • RESOURCE LOGISTICS</p>
                    </div>
                </div>
            </ScrollArea>
        </div>
    );
}

function SummaryNode({ icon, label, status }: { icon: string, label: string, status: string }) {
    const isAvail = status === 'Available';
    return (
        <div className={cn(
            "p-5 rounded-2xl border-4 flex flex-col items-center justify-center gap-1.5 shadow-xl transition-all",
            isAvail ? "bg-white border-black text-black" : "bg-black/20 border-white/5 text-white/40"
        )}>
            <span className="text-xl">{icon}</span>
            <span className="text-[7px] font-black uppercase tracking-tight opacity-60 leading-none">{label}</span>
            <span className={cn("text-[9px] font-black uppercase italic", isAvail ? "text-blue-600" : "text-white/20")}>{status}</span>
        </div>
    );
}
