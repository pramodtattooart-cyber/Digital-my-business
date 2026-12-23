'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { 
    Layout, 
    Save, 
    Monitor,
    Zap,
    ShieldCheck,
    Loader2,
    Globe,
    ImageIcon,
    Upload,
    Camera,
    Plus,
    X,
    Palette,
    Smartphone
} from 'lucide-react';
import { useFirebase } from '@/firebase';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Switch } from '@/components/ui/switch';
import Image from 'next/image';

/**
 * 🔱 WEBSITE MASTER CONTROL - V15.0
 * Live management of the public interface.
 */
export function WebsiteControl() {
    const { firestore } = useFirebase();
    const { toast } = useToast();
    const [isSaving, setIsSaving] = useState(false);
    const [config, setConfig] = useState<any>({
        siteName: 'DIGITAL MY BUSINESS',
        tagline: 'The Ultimate Business Suite',
        heroTitle: 'EMPOWER YOUR BUSINESS',
        heroDesc: 'Manage billing, digital albums, and AI assets in one neural hub.',
        ctaText: 'START MISSION',
        ctaLink: '/join',
        primaryColor: '#e91e63',
        secondaryColor: '#3b82f6',
        showAnnouncement: true,
        announcementText: '🔥 SUPREME V15.0 PRO UPDATE IS NOW LIVE!',
        logoUrl: '',
        bannerUrl: ''
    });

    useEffect(() => {
        if (!firestore) return;
        const configRef = doc(firestore, 'system_config', 'website');
        const unsub = onSnapshot(configRef, (snap) => {
            if (snap.exists()) setConfig(prev => ({ ...prev, ...snap.data() }));
        }, (error) => {
            console.error("Website config snapshot error:", error);
        });
        return () => unsub();
    }, [firestore]);

    const handleSave = async () => {
        if (!firestore) return;
        setIsSaving(true);
        try {
            await setDoc(doc(firestore, 'system_config', 'website'), {
                ...config,
                updatedAt: serverTimestamp()
            }, { merge: true });
            toast({ title: "WEBSITE PROTOCOL UPDATED ✓" });
        } catch (e) {
            console.error("Save website config error:", e);
            toast({ variant: 'destructive', title: "Sync Failed" });
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="space-y-10 animate-in fade-in duration-700 pb-40">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6 border-b-2 border-white/5 pb-10 text-left">
                <div className="flex items-center gap-6">
                    <div className="p-5 bg-[#e91e63] rounded-3xl shadow-xl transform rotate-3 border-2 border-black/10"><Layout className="w-12 h-12 text-white" /></div>
                    <div className="text-left">
                        <h2 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter text-white leading-none">Website Master Control</h2>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-3">Public UI Configuration & Real-Time Sync</p>
                    </div>
                </div>
                <Button onClick={handleSave} disabled={isSaving} className="h-16 px-10 bg-[#00c853] hover:bg-green-600 text-white font-black uppercase rounded-2xl shadow-xl border-b-8 border-green-950 active:border-b-0 transition-all">
                    {isSaving ? <Loader2 className="animate-spin mr-3 w-6 h-6" /> : <ShieldCheck className="mr-3 w-6 h-6" />} PUBLISH CHANGES
                </Button>
            </div>

            <Tabs defaultValue="home" className="w-full">
                <TabsList className="grid grid-cols-4 w-full lg:w-fit bg-[#161b22] border-4 border-black p-1 rounded-2xl h-14 mb-10">
                    <TabsTrigger value="home" className="font-black uppercase text-[10px] tracking-widest px-8 rounded-xl h-full data-[state=active]:bg-white data-[state=active]:text-black">HOME PAGE</TabsTrigger>
                    <TabsTrigger value="branding" className="font-black uppercase text-[10px] tracking-widest px-8 rounded-xl h-full data-[state=active]:bg-white data-[state=active]:text-black">BRANDING</TabsTrigger>
                    <TabsTrigger value="sections" className="font-black uppercase text-[10px] tracking-widest px-8 rounded-xl h-full data-[state=active]:bg-white data-[state=active]:text-black">SECTIONS</TabsTrigger>
                    <TabsTrigger value="seo" className="font-black uppercase text-[10px] tracking-widest px-8 rounded-xl h-full data-[state=active]:bg-white data-[state=active]:text-black">SEO HUB</TabsTrigger>
                </TabsList>

                <TabsContent value="home" className="space-y-10 animate-in slide-in-from-bottom-4">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                        <div className="lg:col-span-8 space-y-10">
                            <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-8 sm:p-12 border-b-[15px] text-left">
                                <CardHeader className="p-0 mb-10 flex flex-row items-center justify-between border-b border-white/5 pb-6">
                                    <div className="space-y-1 text-left">
                                        <CardTitle className="text-2xl font-black italic uppercase text-white">Hero Section Hub</CardTitle>
                                        <CardDescription className="text-[10px] font-bold uppercase text-gray-500 tracking-widest">Master Headline & Visual Node</CardDescription>
                                    </div>
                                    <div className="p-3 bg-blue-500/10 rounded-2xl"><Monitor className="w-6 h-6 text-blue-500" /></div>
                                </CardHeader>
                                <CardContent className="p-0 space-y-10">
                                    <div className="space-y-4">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Hero Title Identity*</Label>
                                        <Input 
                                            value={config.heroTitle} 
                                            onChange={e => setConfig({...config, heroTitle: e.target.value.toUpperCase()})}
                                            className="h-16 bg-black/40 border-none rounded-2xl font-black italic uppercase text-2xl px-8 focus-visible:ring-2 focus-visible:ring-blue-500 shadow-inner text-white" 
                                        />
                                    </div>
                                    <div className="space-y-4">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Narrative Description</Label>
                                        <Textarea 
                                            value={config.heroDesc} 
                                            onChange={e => setConfig({...config, heroDesc: e.target.value})}
                                            className="min-h-[120px] bg-black/40 border-none rounded-3xl p-8 font-bold text-sm text-gray-400 focus-visible:ring-2 focus-visible:ring-blue-500 shadow-inner" 
                                        />
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                                        <div className="space-y-4">
                                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Button Call-to-Action</Label>
                                            <Input value={config.ctaText} onChange={e => setConfig({...config, ctaText: e.target.value.toUpperCase()})} className="h-14 bg-black/40 border-none rounded-xl font-black uppercase px-6 text-white" />
                                        </div>
                                        <div className="space-y-4">
                                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Action Link (URL)</Label>
                                            <Input value={config.ctaLink} onChange={e => setConfig({...config, ctaLink: e.target.value})} className="h-14 bg-black/40 border-none rounded-xl font-mono text-xs px-6 text-white" />
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-8 sm:p-12 border-b-[15px] text-left">
                                <div className="flex items-center justify-between mb-10 border-b border-white/5 pb-6">
                                    <div className="space-y-1 text-left">
                                        <h3 className="text-2xl font-black italic uppercase text-white">Announcement Signal</h3>
                                        <p className="text-[10px] font-bold uppercase text-gray-500 tracking-widest">Global Top Banner Broadcast</p>
                                    </div>
                                    <Switch checked={config.showAnnouncement} onCheckedChange={v => setConfig({...config, showAnnouncement: v})} className="data-[state=checked]:bg-emerald-500" />
                                </div>
                                <div className="space-y-4">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1 text-left block">Signal Text</Label>
                                    <Input 
                                        value={config.announcementText} 
                                        onChange={e => setConfig({...config, announcementText: e.target.value.toUpperCase()})}
                                        className="h-16 bg-black/40 border-none rounded-2xl font-black italic uppercase text-sm px-8 text-emerald-400 shadow-inner" 
                                    />
                                </div>
                            </Card>
                        </div>

                        <div className="lg:col-span-4 space-y-10 text-left">
                            <Card className="bg-[#0b0e14] border-4 border-black rounded-[2.5rem] p-10 text-white relative overflow-hidden group border-b-[15px] border-slate-800">
                                <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:rotate-12 transition-transform [transition-duration:2s]"><Zap className="w-48 h-48 text-white" /></div>
                                <div className="relative z-10 space-y-10 text-center">
                                    <div className="p-6 bg-blue-600 rounded-[2rem] w-fit mx-auto shadow-2xl border-4 border-white/20"><Monitor className="w-10 h-10 text-white" /></div>
                                    <div className="space-y-3">
                                        <h4 className="text-3xl font-black italic uppercase tracking-tighter leading-none">Live Simulation</h4>
                                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.4em] leading-relaxed text-center">Neural preview of the public interface.</p>
                                    </div>
                                    <div className="bg-white/5 p-6 rounded-[2rem] border-2 border-white/10 space-y-4 text-left">
                                        <h5 className="text-base font-black italic uppercase leading-tight truncate">{config.heroTitle}</h5>
                                        <p className="text-[8px] font-medium text-gray-500 line-clamp-2">{config.heroDesc}</p>
                                        <div className="h-10 bg-blue-600 rounded-xl flex items-center justify-center font-black uppercase text-[8px] tracking-widest">{config.ctaText}</div>
                                    </div>
                                </div>
                            </Card>
                        </div>
                    </div>
                </TabsContent>

                <TabsContent value="branding" className="animate-in fade-in zoom-in-95 duration-500 space-y-10">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                        <ImageConfigCard label="Official Hub Logo" value={config.logoUrl} onChange={(v: string) => setConfig({...config, logoUrl: v})} />
                        <ImageConfigCard label="Master Hero Banner" value={config.bannerUrl} onChange={(v: string) => setConfig({...config, bannerUrl: v})} />
                    </div>
                </TabsContent>
            </Tabs>
        </div>
    );
}

function ImageConfigCard({ label, value, onChange }: any) {
    return (
        <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-8 sm:p-10 shadow-xl border-b-[15px] relative overflow-hidden group">
            <h4 className="text-sm font-black uppercase text-gray-500 tracking-widest mb-6 text-center">{label}</h4>
            <div className="relative aspect-video rounded-[2rem] border-4 border-dashed border-white/5 bg-black/40 flex items-center justify-center overflow-hidden cursor-pointer hover:border-blue-500 transition-all">
                {value ? <Image src={value} alt="P" fill className="object-contain p-6" unoptimized /> : <Camera className="w-12 h-12 text-gray-700" />}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all"><Upload className="text-white w-8 h-8" /></div>
            </div>
            <div className="mt-6 flex gap-3 text-left">
                <div className="flex-1 space-y-1">
                    <Label className="text-[8px] font-black uppercase text-gray-600 ml-2">DATA URI / URL NODE</Label>
                    <Input placeholder="Enter image signal source..." value={value} onChange={e => onChange(e.target.value)} className="h-12 bg-black/60 border-none rounded-xl font-mono text-[10px] px-6 shadow-inner text-blue-400" />
                </div>
            </div>
        </Card>
    );
}
