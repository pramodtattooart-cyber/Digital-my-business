'use client';

import React, { useState, useEffect } from 'react';
import { useAdminAccess, useFirebase } from '@/firebase';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { 
    SearchCode, 
    Key, 
    Loader2, 
    ShieldCheck, 
    Zap, 
    Globe, 
    MessageSquare, 
    RefreshCw,
    Facebook,
    Instagram,
    Youtube,
    Wand2,
    MessageSquareText,
    Plus,
    Trash2,
    Globe2,
    Link2,
    Activity,
    Webhook
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';

/**
 * 🔱 SUPREME API CONTROL HUB - V2.5 PRO 🔱
 * Universal Neural Connection Management with Activation Webhook support.
 */
export function ApiControl() {
    const { firestore, user, isUserLoading } = useFirebase();
    const { canReadAdminFirestore } = useAdminAccess();
    const { toast } = useToast();
    const [isSaving, setIsSaving] = useState(false);
    
    const [apis, setApis] = useState<any>({
        facebookKey: '',
        instagramKey: '',
        googleGeminiKey: '',
        chatGptKey: '',
        youtubeKey: '',
        firebaseApiKey: '',
        googleMapsKey: '',
        activationSecret: '', // Added for Job Activations
        customApis: [] 
    });

    const [newCustomLabel, setNewCustomLabel] = useState('');
    const [newCustomKey, setNewCustomKey] = useState('');

    useEffect(() => {
        if (!firestore || isUserLoading || !user || !canReadAdminFirestore) return;
        let active = true;
        const unsub = onSnapshot(doc(firestore, 'system_config', 'apis'), (snap) => {
            if (!active) return;
            if (snap.exists()) {
                const data = snap.data();
                setApis((prev: any) => ({
                    ...prev,
                    ...data,
                    customApis: data.customApis || []
                }));
            }
        }, (error) => {
            if (!active || error?.code === 'permission-denied') return;
            console.warn("API config listener warning:", error?.code || error?.message);
        });
        return () => {
            active = false;
            try {
                unsub();
            } catch {
                // Ignore teardown errors
            }
        };
    }, [firestore, isUserLoading, user?.uid, canReadAdminFirestore]);

    const handleSave = async () => {
        if (!firestore || !canReadAdminFirestore) return;
        setIsSaving(true);
        try {
            await setDoc(doc(firestore, 'system_config', 'apis'), {
                ...apis,
                updatedAt: serverTimestamp()
            }, { merge: true });
            toast({ title: "API VAULT SYNCHRONIZED ✓" });
        } catch (e) {
            console.error("API vault save error:", e);
            toast({ variant: 'destructive', title: "Sync Failed" });
        } finally {
            setIsSaving(false);
        }
    };

    const addCustomApi = () => {
        if (!newCustomLabel.trim() || !newCustomKey.trim()) {
            toast({ variant: 'destructive', title: "Data Missing", description: "Label and Key are required." });
            return;
        }
        setApis({
            ...apis,
            customApis: [...apis.customApis, { label: newCustomLabel.toUpperCase(), key: newCustomKey }]
        });
        setNewCustomLabel('');
        setNewCustomKey('');
        toast({ title: "Custom Node Added ✓" });
    };

    const removeCustomApi = (index: number) => {
        const newList = [...apis.customApis];
        newList.splice(index, 1);
        setApis({ ...apis, customApis: newList });
        toast({ title: "Node Removed", variant: 'destructive' });
    };

    const ApiRow = ({ id, label, icon: Icon, color, placeholder = "ENTER SECRET KEY NODE" }: any) => (
        <div className="p-6 bg-black/40 rounded-[2.5rem] border-2 border-white/5 flex flex-col sm:flex-row items-center gap-6 group hover:border-blue-500/30 transition-all shadow-xl">
            <div className={cn("p-4 rounded-2xl shadow-xl transition-all", color.replace('text-', 'bg-').concat('/10'))}>
                <Icon className={cn("w-6 h-6", color)} />
            </div>
            <div className="flex-1 w-full space-y-2">
                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">{label} Identity</Label>
                <Input 
                    type="password"
                    value={apis[id] || ''} 
                    onChange={e => setApis({...apis, [id]: e.target.value})}
                    className="h-12 bg-black/60 border-none rounded-xl font-mono text-xs text-blue-400 focus-visible:ring-1 focus-visible:ring-blue-500 shadow-inner" 
                    placeholder={placeholder}
                />
            </div>
            <Badge className={cn("border-none font-black text-[8px] h-6 px-4 uppercase", apis[id] ? "bg-emerald-600 text-white" : "bg-gray-800 text-gray-500 shadow-md")}>
                {apis[id] ? 'LINKED ✓' : 'EMPTY'}
            </Badge>
        </div>
    );

    return (
        <div className="space-y-10 animate-in fade-in duration-700 pb-40 text-left">
            
            {/* HUB HEADER */}
            <div className="flex flex-col md:flex-row items-center justify-between gap-6 border-b-2 border-white/5 pb-8">
                <div className="flex items-center gap-6">
                    <div className="p-4 bg-purple-600 rounded-3xl shadow-xl transform -rotate-3 border-2 border-white/10"><SearchCode className="w-10 h-10 text-white" /></div>
                    <div>
                        <h2 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter text-white leading-none">API Integration Vault</h2>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-2 italic">Neural Connection Management V2.5</p>
                    </div>
                </div>
                <div className="flex gap-4 w-full md:w-auto">
                    <Button variant="ghost" className="h-16 px-8 border-2 border-white/5 text-gray-500 font-black uppercase text-[10px] rounded-2xl hover:text-white transition-all bg-white/5"><RefreshCw className="w-4 h-4 mr-2"/> TEST LINKS</Button>
                    <Button onClick={handleSave} disabled={isSaving} className="h-16 px-10 bg-purple-600 hover:bg-purple-700 text-white font-black uppercase rounded-2xl shadow-xl border-b-8 border-purple-950 active:border-b-0 transition-all">
                        {isSaving ? <Loader2 className="animate-spin mr-3" /> : <Key className="mr-3 w-6 h-6" />} SYNC VAULT
                    </Button>
                </div>
            </div>

            <ScrollArea className="h-full">
                <div className="space-y-12">
                    
                    {/* CORE API NODES */}
                    <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-8 sm:p-12 border-b-[20px] shadow-2xl">
                        <h3 className="text-sm font-black uppercase text-purple-500 italic tracking-widest mb-10 flex items-center gap-3 border-b border-white/5 pb-4">
                            <Zap className="w-5 h-5 animate-pulse" /> CORE NEURAL NODES
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            <ApiRow id="facebookKey" label="Facebook Graph" icon={Facebook} color="text-blue-600" />
                            <ApiRow id="instagramKey" label="Instagram Basic" icon={Instagram} color="text-pink-500" />
                            <ApiRow id="youtubeKey" label="YouTube Data" icon={Youtube} color="text-red-600" />
                            <ApiRow id="googleGeminiKey" label="Google Gemini AI" icon={Wand2} color="text-orange-500" />
                            <ApiRow id="chatGptKey" label="ChatGPT OpenAI" icon={MessageSquareText} color="text-emerald-500" />
                            <ApiRow id="firebaseApiKey" label="Firebase Platform" icon={Zap} color="text-yellow-500" />
                            <ApiRow id="googleMapsKey" label="Google Maps Matrix" icon={Globe} color="text-blue-400" />
                            <ApiRow id="activationSecret" label="Activation Hub Secret" icon={Webhook} color="text-red-500" placeholder="API_SECRET_FOR_JOBS" />
                        </div>
                    </Card>

                    {/* CUSTOM API NODES */}
                    <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-8 sm:p-12 border-b-[20px] shadow-2xl relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-10 opacity-5 pointer-events-none"><Link2 className="w-64 h-64 text-blue-500" /></div>
                        
                        <div className="flex flex-col sm:flex-row items-center justify-between gap-6 mb-10 border-b border-white/5 pb-6 relative z-10">
                            <div className="space-y-1">
                                <h3 className="text-xl font-black italic uppercase text-blue-500">Custom External Nodes</h3>
                                <p className="text-[9px] font-bold text-gray-500 uppercase tracking-widest">Connect Other Web Services & APIs</p>
                            </div>
                            <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto items-end">
                                <div className="space-y-1.5 w-full sm:w-48">
                                    <Label className="text-[8px] font-black uppercase text-gray-400 ml-1">Node Label</Label>
                                    <Input value={newCustomLabel} onChange={e => setNewCustomLabel(e.target.value.toUpperCase())} placeholder="e.g. STRIPE" className="h-10 bg-black/40 border-none rounded-lg text-[10px] font-black italic text-white" />
                                </div>
                                <div className="space-y-1.5 w-full sm:w-64">
                                    <Label className="text-[8px] font-black uppercase text-gray-400 ml-1">Secret Key Node</Label>
                                    <Input value={newCustomKey} onChange={e => setNewCustomKey(e.target.value)} placeholder="sk_live_..." className="h-10 bg-black/40 border-none rounded-lg text-[10px] font-mono text-blue-400" />
                                </div>
                                <Button onClick={addCustomApi} className="h-10 px-6 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-[9px] rounded-lg shadow-xl border-b-4 border-blue-900 active:border-b-0 active:translate-y-0.5">
                                    <Plus className="w-3.5 h-3.5 mr-1.5" /> ADD NODE
                                </Button>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative z-10">
                            {apis.customApis.map((api: any, idx: number) => (
                                <div key={idx} className="p-6 bg-black/40 rounded-[2rem] border-2 border-transparent hover:border-blue-500/20 transition-all flex items-center justify-between group shadow-xl">
                                    <div className="flex items-center gap-5">
                                        <div className="p-3 bg-white/5 rounded-2xl group-hover:rotate-12 transition-transform shadow-inner border border-white/5"><Globe2 className="w-5 h-5 text-blue-400" /></div>
                                        <div className="flex flex-col text-left">
                                            <span className="text-[11px] font-black uppercase italic text-white leading-none">{api.label}</span>
                                            <span className="text-[8px] font-bold text-gray-600 uppercase mt-1.5 tracking-widest flex items-center gap-2"><Activity className="w-3 h-3 text-green-500"/> Status: Active Hub</span>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <code className="text-[10px] font-mono text-gray-700 tracking-tighter">••••••••••••••••</code>
                                        <Button variant="ghost" size="icon" onClick={() => removeCustomApi(idx)} className="h-9 w-9 text-red-500 hover:bg-red-500/10 rounded-xl transition-all">
                                            <Trash2 className="w-4 h-4" />
                                        </Button>
                                    </div>
                                </div>
                            ))}
                            {apis.customApis.length === 0 && (
                                <div className="col-span-full py-20 text-center opacity-10 grayscale flex flex-col items-center gap-6">
                                    <div className="p-8 border-4 border-dashed border-white rounded-full"><Link2 className="w-16 h-16" /></div>
                                    <p className="text-[12px] font-black uppercase tracking-[0.5em] italic">No Custom External Nodes Linked</p>
                                </div>
                            )}
                        </div>
                    </Card>
                </div>
            </ScrollArea>

            <div className="text-center opacity-30 pt-10">
                <p className="text-[8px] font-black uppercase tracking-[1em] italic text-gray-500">SUPREME UNIVERSAL API VAULT v2.5 • 256-BIT ENCRYPTED</p>
            </div>
        </div>
    );
}
