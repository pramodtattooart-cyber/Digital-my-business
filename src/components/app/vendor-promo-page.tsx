
'use client';

import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { 
    Upload, 
    Plus, 
    Trash2, 
    ImageIcon, 
    Zap, 
    ArrowLeft, 
    Save, 
    Loader2, 
    Clapperboard, 
    ExternalLink,
    ShieldCheck,
    X,
    Megaphone,
    Video,
    Layout,
    ArrowUp,
    ArrowDown,
    Layers,
    Type,
    Link2,
    Play
} from 'lucide-react';
import { useFirebase, useUser, useCollection, useMemoFirebase, deleteDocumentNonBlocking } from '@/firebase';
import { collection, addDoc, doc, serverTimestamp, query, orderBy, updateDoc } from 'firebase/firestore';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { useAppState } from '@/context/app-state-provider';

const placements = [
    { id: 'TOP', label: 'Top Pos', icon: ArrowUp, desc: 'Header' },
    { id: 'MIDDLE', label: 'Mid Pos', icon: Layers, desc: 'Grid' },
    { id: 'BOTTOM', label: 'End Pos', icon: ArrowDown, desc: 'Footer' },
];

export default function VendorPromoPage() {
    const { toast } = useToast();
    const { firestore } = useFirebase();
    const { user } = useUser();
    const { setHomeScreen, activeOperator, currentUser } = useAppState();

    const targetUid = user ? (activeOperator?.userId || (currentUser && !currentUser.isGuest ? currentUser.uid : user.uid)) : null;
    
    const [isSaving, setIsSaving] = useState(false);
    const [promoTitle, setPromoTitle] = useState('');
    const [promoUrl, setPromoUrl] = useState('');
    const [videoUrl, setVideoUrl] = useState('');
    const [targetLink, setTargetLink] = useState('');
    const [placement, setPlacement] = useState('TOP');
    const [contentType, setContentType] = useState<'IMAGE' | 'VIDEO'>('IMAGE');
    const [isFormVisible, setIsFormVisible] = useState(false);

    const promosQuery = useMemoFirebase(() => {
        if (!firestore || !targetUid) return null;
        return query(
            collection(firestore, 'users', targetUid, 'promotions'),
            orderBy('createdAt', 'desc')
        );
    }, [firestore, targetUid]);

    const { data: promotions, isLoading } = useCollection(promosQuery);

    const compressImage = (base64Str: string): Promise<string> => {
        return new Promise((resolve) => {
            const img = new window.Image();
            img.src = base64Str;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;
                const MAX_SIZE = 800; 
                if (width > height) { if (width > MAX_SIZE) { height *= MAX_SIZE / width; width = MAX_SIZE; } }
                else { if (height > MAX_SIZE) { width *= MAX_SIZE / height; height = MAX_SIZE; } }
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx?.drawImage(img, 0, 0, width, height);
                resolve(canvas.toDataURL('image/jpeg', 0.6)); 
            };
        });
    };

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            toast({ title: "Neural Processing..." });
            const reader = new FileReader();
            reader.onloadend = async () => {
                const compressed = await compressImage(reader.result as string);
                setPromoUrl(compressed);
                toast({ title: "Poster Optimized ✓" });
            };
            reader.readAsDataURL(file);
        }
    };

    const handleSavePromo = () => {
        if (!targetUid || !firestore) return;
        if (contentType === 'IMAGE' && !promoUrl) {
            toast({ variant: 'destructive', title: "Signal Incomplete" });
            return;
        }
        setIsSaving(true);
        const colRef = collection(firestore, 'users', targetUid, 'promotions');
        const promoData = {
            title: promoTitle || 'New Promo',
            imageUrl: contentType === 'IMAGE' ? promoUrl : null,
            videoUrl: contentType === 'VIDEO' ? videoUrl : null,
            targetUrl: targetLink || '',
            placement: placement,
            type: contentType,
            isActive: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
        };

        addDoc(colRef, promoData)
            .then(() => {
                toast({ title: "Promotion Live ✓" });
                setPromoTitle(''); setPromoUrl(''); setVideoUrl(''); setTargetLink('');
                setIsFormVisible(false);
            })
            .finally(() => setIsSaving(false));
    };

    const handleDelete = (id: string) => {
        if (!firestore || !targetUid) return;
        if (!confirm("Purge signal?")) return;
        const docRef = doc(firestore, 'users', targetUid, 'promotions', id);
        deleteDocumentNonBlocking(docRef);
        toast({ title: "Terminated", variant: 'destructive' });
    };

    const toggleStatus = (id: string, current: boolean) => {
        if (!firestore || !targetUid) return;
        const docRef = doc(firestore, 'users', targetUid, 'promotions', id);
        updateDoc(docRef, { isActive: !current, updatedAt: serverTimestamp() });
    };

    return (
        <div className="h-full bg-white dark:bg-[#0d1117] transition-all duration-500 overflow-hidden flex flex-col font-sans">
            <header className="bg-white dark:bg-[#161b22] border-b-[4px] border-black p-3 sm:p-8 z-40 shadow-xl shrink-0">
                <div className="max-w-[1400px] mx-auto flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2 sm:gap-6">
                        <Button variant="ghost" size="icon" onClick={() => setHomeScreen('Home')} className="h-8 w-8 sm:h-16 sm:w-16 rounded-lg bg-white dark:bg-black/20 border-2 border-black shrink-0"><ArrowLeft className="w-4 h-4 sm:w-8 sm:h-8" /></Button>
                        <div className="p-1.5 sm:p-4 bg-orange-600 rounded-lg sm:rounded-2xl shadow-lg"><Clapperboard className="w-4 h-4 sm:w-10 sm:h-10 text-white" /></div>
                        <div className="text-left">
                            <h1 className="text-xs sm:text-5xl font-black italic uppercase text-foreground leading-none">Promo Hub</h1>
                        </div>
                    </div>
                    <Button onClick={() => setIsFormVisible(!isFormVisible)} className="h-9 sm:h-16 px-3 sm:px-10 bg-orange-600 text-white font-black uppercase text-[8px] sm:text-lg rounded-lg sm:rounded-2xl border-b-4 border-orange-950 shadow-xl">
                        {isFormVisible ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                    </Button>
                </div>
            </header>

            <ScrollArea className="flex-1 bg-gray-100 dark:bg-[#050505]">
                <div className="p-2 sm:p-10 max-w-[1200px] mx-auto space-y-6 sm:space-y-12 pb-60">
                    
                    {isFormVisible && (
                        <Card className="bg-white dark:bg-[#161b22] border-[4px] border-black rounded-[1.5rem] sm:rounded-[3rem] shadow-2xl overflow-hidden border-b-[12px] border-black animate-in slide-in-from-top-4 duration-500 text-left">
                            <CardHeader className="bg-black text-white p-4 sm:p-8 border-b-[6px] border-orange-600 flex flex-row items-center gap-3">
                                <div className="p-2 bg-orange-600 rounded-lg"><Zap className="w-5 h-5" /></div>
                                <div>
                                    <CardTitle className="text-sm sm:text-2xl font-black italic uppercase">Initialize Ad</CardTitle>
                                    <CardDescription className="text-gray-500 font-bold uppercase text-[7px] sm:text-[9px]">Configure content node</CardDescription>
                                </div>
                            </CardHeader>
                            <CardContent className="p-4 sm:p-12 space-y-6 sm:space-y-10">
                                <div className="grid grid-cols-1 gap-6">
                                    <div className="space-y-4">
                                        <div className="space-y-1">
                                            <Label className="text-[7px] sm:text-[10px] font-black uppercase text-gray-400">Promo Title*</Label>
                                            <Input value={promoTitle} onChange={e => setPromoTitle(e.target.value)} className="h-10 sm:h-14 bg-black/5 border-2 border-black rounded-lg font-black text-xs sm:text-lg px-4" />
                                        </div>
                                        <div className="grid grid-cols-2 gap-2">
                                            {placements.map(p => (
                                                <div key={p.id} onClick={() => setPlacement(p.id)} className={cn("p-2 rounded-lg border-2 border-black flex items-center gap-2 cursor-pointer transition-all", placement === p.id ? "bg-orange-500 text-white" : "bg-black/5 text-gray-500")}>
                                                    <p.icon className="w-3 h-3" /><span className="text-[6px] sm:text-[8px] font-black uppercase">{p.label}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="space-y-4">
                                        <div className="flex items-center justify-between">
                                            <Label className="text-[7px] sm:text-[10px] font-black uppercase text-gray-400">Content Type</Label>
                                            <div className="flex gap-1 bg-black/5 p-1 rounded-lg">
                                                <Button size="sm" variant={contentType === 'IMAGE' ? 'default' : 'ghost'} onClick={() => setContentType('IMAGE')} className={cn("h-6 px-3 text-[7px] font-black", contentType === 'IMAGE' && "bg-orange-600 text-white")}>IMG</Button>
                                                <Button size="sm" variant={contentType === 'VIDEO' ? 'default' : 'ghost'} onClick={() => setContentType('VIDEO')} className={cn("h-6 px-3 text-[7px] font-black", contentType === 'VIDEO' && "bg-blue-600 text-white")}>VID</Button>
                                            </div>
                                        </div>
                                        {contentType === 'IMAGE' ? (
                                            <div onClick={() => document.getElementById('promo-up')?.click()} className="relative aspect-video rounded-xl border-2 border-dashed border-black/10 bg-black/5 flex items-center justify-center cursor-pointer overflow-hidden group">
                                                {promoUrl ? <Image src={promoUrl} alt="P" fill className="object-cover" unoptimized /> : <ImageIcon className="w-8 h-8 text-gray-300" />}
                                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all"><Upload className="text-white w-6 h-6" /></div>
                                                <input id="promo-up" type="file" className="hidden" accept="image/*" onChange={handleFileUpload} />
                                            </div>
                                        ) : (
                                            <Input placeholder="YouTube URL..." value={videoUrl} onChange={e => setVideoUrl(e.target.value)} className="h-10 bg-black/5 border-2 border-black rounded-lg text-[8px]" />
                                        )}
                                    </div>
                                </div>
                                <Button onClick={handleSavePromo} disabled={isSaving} className="w-full h-14 sm:h-20 bg-[#00c853] text-white font-black uppercase text-xs sm:text-xl rounded-xl sm:rounded-[1.5rem] border-b-6 border-green-950 active:translate-y-1 active:border-b-0">
                                    {isSaving ? <Loader2 className="animate-spin mr-2" /> : <ShieldCheck className="mr-2 w-6 h-6" />} SYNCHRONIZE SIGNAL
                                </Button>
                            </CardContent>
                        </Card>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-8 w-full">
                        {isLoading ? (
                            <div className="col-span-full py-20 text-center"><Loader2 className="animate-spin mx-auto text-orange-600 w-10 h-10"/></div>
                        ) : promotions?.map(promo => (
                            <Card key={promo.id} className="bg-white dark:bg-[#161b22] border-[3px] border-black rounded-[1.2rem] sm:rounded-[2.5rem] overflow-hidden group shadow-lg border-b-[8px] sm:border-b-[15px] relative w-full text-left">
                                <div className="relative aspect-video bg-black overflow-hidden border-b-2 border-black">
                                    {promo.type === 'IMAGE' ? <Image src={promo.imageUrl} alt="P" fill className="object-cover" unoptimized /> : <div className="h-full w-full flex items-center justify-center"><Play className="w-10 h-10 text-white opacity-40" /></div>}
                                    <div className="absolute top-2 left-2 flex gap-1">
                                        <Badge className="bg-black text-white border-none font-black text-[6px] h-4 uppercase">{promo.placement}</Badge>
                                    </div>
                                    <Button size="icon" variant="destructive" onClick={() => handleDelete(promo.id)} className="absolute top-2 right-2 h-8 w-8 rounded-lg shadow-xl opacity-0 group-hover:opacity-100 transition-all"><Trash2 className="w-4 h-4" /></Button>
                                </div>
                                <CardContent className="p-3 sm:p-6 flex items-center justify-between gap-2">
                                    <h3 className="text-[10px] sm:text-lg font-black italic uppercase truncate flex-1">{promo.title}</h3>
                                    <Switch checked={promo.isActive} onCheckedChange={() => toggleStatus(promo.id, promo.isActive)} className="h-4 w-7 sm:h-6 sm:w-11" />
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </div>
            </ScrollArea>
        </div>
    );
}

