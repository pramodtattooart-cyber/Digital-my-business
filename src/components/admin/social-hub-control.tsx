'use client';

import React, { useState, useEffect } from 'react';
import { useFirebase } from '@/firebase';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { Share2, Instagram, Facebook, Youtube, MessageSquare, Twitter, Loader2, ShieldCheck, Globe, Link2, Zap } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

export function SocialHubControl() {
    const { firestore } = useFirebase();
    const { toast } = useToast();
    const [isSaving, setIsSaving] = useState(false);
    const [config, setConfig] = useState<any>({
        instagram: '',
        facebook: '',
        youtube: '',
        whatsapp: '',
        twitter: '',
        telegram: ''
    });

    useEffect(() => {
        if (!firestore) return;
        const unsub = onSnapshot(doc(firestore, 'system_config', 'social'), (snap) => {
            if (snap.exists()) setConfig(snap.data());
        }, (error) => {
            console.error("Social hub snapshot error:", error);
        });
        return () => unsub();
    }, [firestore]);

    const handleSave = async () => {
        if (!firestore) return;
        setIsSaving(true);
        try {
            await setDoc(doc(firestore, 'system_config', 'social'), {
                ...config,
                updatedAt: serverTimestamp()
            }, { merge: true });
            toast({ title: "SOCIAL HUB SYNCHRONIZED ✓" });
        } catch (e) {
            console.error("Save social hub config error:", e);
            toast({ variant: 'destructive', title: "Sync Failed" });
        } finally {
            setIsSaving(false);
        }
    };

    const SocialInput = ({ id, label, icon: Icon, color }: any) => (
        <div className="space-y-3 text-left">
            <Label className={cn("text-[10px] font-black uppercase tracking-widest ml-1", color)}>{label} Node</Label>
            <div className="relative group">
                <Icon className={cn("absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5", color)} />
                <Input 
                    value={config[id] || ''} 
                    onChange={e => setConfig({...config, [id]: e.target.value})}
                    className="h-14 bg-black/40 border-2 border-white/5 rounded-xl pl-12 font-mono text-xs text-white focus-visible:ring-1" 
                    placeholder={`https://${id}.com/...`}
                />
            </div>
        </div>
    );

    return (
        <div className="space-y-10 animate-in fade-in duration-500">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6 border-b-2 border-white/5 pb-8 text-left">
                <div className="flex items-center gap-6">
                    <div className="p-4 bg-blue-600 rounded-3xl shadow-xl transform rotate-3"><Share2 className="w-10 h-10 text-white" /></div>
                    <div>
                        <h2 className="text-3xl font-black italic uppercase tracking-tighter text-white">Social Hub Control</h2>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-2">Public Connection Matrix</p>
                    </div>
                </div>
                <Button onClick={handleSave} disabled={isSaving} className="h-16 px-10 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase rounded-2xl shadow-xl border-b-8 border-blue-950 active:border-b-0 transition-all">
                    {isSaving ? <Loader2 className="animate-spin mr-3" /> : <ShieldCheck className="mr-3 w-6 h-6" />} SYNC HUB
                </Button>
            </div>

            <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-10 border-b-[20px] shadow-2xl">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
                    <SocialInput id="instagram" label="Instagram" icon={Instagram} color="text-pink-500" />
                    <SocialInput id="facebook" label="Facebook" icon={Facebook} color="text-blue-600" />
                    <SocialInput id="youtube" label="YouTube" icon={Youtube} color="text-red-600" />
                    <SocialInput id="whatsapp" label="WhatsApp" icon={MessageSquare} color="text-emerald-500" />
                    <SocialInput id="twitter" label="X (Twitter)" icon={Twitter} color="text-white" />
                    <SocialInput id="telegram" label="Telegram" icon={Globe} color="text-sky-500" />
                </div>
            </Card>

            <div className="p-8 bg-black/40 rounded-[2rem] border-2 border-dashed border-blue-500/20 flex items-center justify-center gap-10 opacity-30 grayscale hover:opacity-100 hover:grayscale-0 transition-all cursor-not-allowed">
                <p className="text-[10px] font-black uppercase tracking-[0.5em] text-gray-500">API AUTOBOT SYNC: LOCKED</p>
                <div className="flex gap-4">
                    <Zap className="w-6 h-6 text-gray-700" />
                    <Link2 className="w-6 h-6 text-gray-700" />
                </div>
            </div>
        </div>
    );
}