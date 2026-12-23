'use client';

import React, { useState, useRef, useMemo } from 'react';
import { 
    ArrowLeft, 
    Send, 
    MessageCircle, 
    Smartphone, 
    X, 
    Loader2, 
    Plus, 
    Trash2, 
    CheckCircle2, 
    History, 
    Sparkles, 
    Paperclip, 
    ImageIcon, 
    Video, 
    Zap, 
    Target, 
    Users, 
    BarChart3, 
    AlertCircle,
    Copy,
    Share2,
    Calendar,
    Clock,
    Play,
    Pause,
    Square,
    FileText,
    RefreshCw,
    ShieldCheck,
    Check
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import Image from 'next/image';
import { 
    Select, 
    SelectContent, 
    SelectItem, 
    SelectTrigger, 
    SelectValue 
} from '@/components/ui/select';

interface CampaignHubProps {
    selectedClients: string[];
    onBack: () => void;
}

export default function CampaignHub({ selectedClients, onBack }: CampaignHubProps) {
    const { toast } = useToast();
    const [step, setStep] = useState<1 | 2 | 3>(1);
    const [campaignName, setCampaignName] = useState('');
    const [message, setMessage] = useState('');
    const [attachedMedia, setAttachedMedia] = useState<{url: string, type: 'image' | 'video'} | null>(null);
    const [sendingDelay, setSendingDelay] = useState('10');
    
    // Progress States
    const [isSending, setIsSending] = useState(false);
    const [isPaused, setIsPaused] = useState(false);
    const [progress, setProgress] = useState(0);
    const [sentCount, setSentCount] = useState(0);
    const [failedCount, setFailedCount] = useState(0);

    const mediaInputRef = useRef<HTMLInputElement>(null);

    const handleMediaUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setAttachedMedia({
                    url: reader.result as string,
                    type: file.type.startsWith('video') ? 'video' : 'image'
                });
            };
            reader.readAsDataURL(file);
        }
    };

    const handleStartCampaign = () => {
        if (!campaignName || !message) {
            toast({ variant: 'destructive', title: 'Data Missing', description: 'Enter campaign name and message script.' });
            return;
        }
        setStep(3);
        setIsSending(true);
        // --- NEURAL SENDING SIMULATION ---
        let current = 0;
        const total = selectedClients.length;
        const interval = setInterval(() => {
            if (isPaused) return;
            current++;
            setSentCount(current);
            setProgress((current / total) * 100);
            if (current >= total) {
                clearInterval(interval);
                setIsSending(false);
                toast({ title: "Campaign Completed ✓" });
            }
        }, parseInt(sendingDelay) * 100); // Fast simulation for UX
    };

    return (
        <div className="h-full bg-slate-50 dark:bg-[#050505] flex flex-col overflow-hidden animate-in slide-in-from-right duration-700 text-left">
            
            <header className="bg-white dark:bg-[#161b22] border-b-[6px] border-black p-4 sm:p-8 shrink-0 z-[100] shadow-xl relative">
                <div className="max-w-[1400px] mx-auto flex items-center justify-between">
                    <div className="flex items-center gap-6">
                        <Button variant="ghost" size="icon" onClick={onBack} className="h-10 w-10 sm:h-14 sm:w-14 rounded-2xl border-4 border-black bg-black/5 hover:bg-[#e91e63] hover:text-white transition-all shadow-md"><ArrowLeft className="w-6 h-6"/></Button>
                        <div className="flex items-center gap-5">
                            <div className="p-3 sm:p-4 bg-blue-600 rounded-3xl shadow-xl transform rotate-3"><Send className="w-8 h-8 sm:w-10 sm:h-10 text-white" /></div>
                            <div>
                                <h1 className="text-2xl sm:text-4xl font-black italic uppercase tracking-tighter text-foreground">Campaign Center</h1>
                                <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-1">Multi-Channel Broadcasting Hub</p>
                            </div>
                        </div>
                    </div>
                    {step < 3 && <Badge className="bg-[#e91e63] text-white border-none font-black px-6 h-8 rounded-xl shadow-lg animate-pulse uppercase text-[10px]">{selectedClients.length} TARGETS INDEXED</Badge>}
                </div>
            </header>

            <ScrollArea className="flex-1">
                <div className="p-4 sm:p-10 max-w-[1200px] mx-auto space-y-12 pb-40">
                    
                    {step < 3 ? (
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                            
                            {/* --- COMPOSER --- */}
                            <div className="lg:col-span-8 space-y-10">
                                <Card className="bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[3rem] shadow-2xl overflow-hidden border-b-[20px] border-black">
                                    <div className="p-8 border-b-4 border-black/5 flex items-center gap-4 bg-black/[0.02]">
                                        <Sparkles className="w-6 h-6 text-blue-600" />
                                        <h3 className="text-xl font-black italic uppercase">Neural Message Composer</h3>
                                    </div>
                                    <CardContent className="p-8 sm:p-12 space-y-10">
                                        <div className="space-y-4">
                                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-2">Campaign Identity Name*</Label>
                                            <Input 
                                                placeholder="e.g. FESTIVAL OFFER 2026" 
                                                value={campaignName}
                                                onChange={e => setCampaignName(e.target.value.toUpperCase())}
                                                className="h-16 bg-black/5 dark:bg-black/40 border-none rounded-2xl font-black italic text-lg uppercase px-8 shadow-inner"
                                            />
                                        </div>

                                        <div className="space-y-4">
                                            <div className="flex justify-between items-center">
                                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-2">Broadcast Narrative*</Label>
                                                <div className="flex gap-2">
                                                    {['{name}', '{date}', '{store}'].map(tag => (
                                                        <Badge key={tag} onClick={() => setMessage(prev => prev + tag)} className="cursor-pointer bg-blue-600/10 text-blue-600 border-none text-[8px] px-2 h-5 font-black hover:bg-blue-600 hover:text-white transition-all">{tag}</Badge>
                                                    ))}
                                                </div>
                                            </div>
                                            <Textarea 
                                                placeholder="Type your viral mission script here..." 
                                                value={message}
                                                onChange={e => setMessage(e.target.value)}
                                                className="min-h-[250px] bg-black/5 dark:bg-black/40 border-none rounded-[2rem] p-8 text-lg font-medium italic leading-relaxed shadow-inner"
                                            />
                                        </div>

                                        <div className="space-y-6">
                                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-2">Attached Multimedia Asset</Label>
                                            <div onClick={() => mediaInputRef.current?.click()} className="relative aspect-video rounded-[2rem] border-4 border-dashed border-black/10 bg-black/5 flex flex-col items-center justify-center cursor-pointer overflow-hidden group hover:border-[#e91e63] transition-all shadow-inner">
                                                {attachedMedia ? (
                                                    attachedMedia.type === 'image' ? <Image src={attachedMedia.url} alt="M" fill className="object-cover" unoptimized /> : <video src={attachedMedia.url} className="w-full h-full object-cover" />
                                                ) : (
                                                    <div className="flex flex-col items-center gap-4 opacity-30 group-hover:opacity-100 transition-opacity">
                                                        <ImageIcon className="w-16 h-16" />
                                                        <span className="text-[10px] font-black uppercase tracking-widest">UPLOAD IMAGE OR VIDEO NODE</span>
                                                    </div>
                                                )}
                                                <input ref={mediaInputRef} type="file" className="hidden" accept="image/*,video/*" onChange={handleMediaUpload} />
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            </div>

                            {/* --- CONFIG SIDEBAR --- */}
                            <div className="lg:col-span-4 space-y-8">
                                <Card className="bg-black text-white border-4 border-black rounded-[2.5rem] p-8 sm:p-10 shadow-2xl border-b-[15px] border-blue-900 relative overflow-hidden group">
                                    <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:rotate-12 transition-transform duration-1000"><Target className="w-32 h-32" /></div>
                                    <div className="space-y-8 relative z-10">
                                        <div className="space-y-2">
                                            <p className="text-[10px] font-black text-blue-400 uppercase tracking-[0.4em]">Broadcast Scope</p>
                                            <h3 className="text-4xl font-black italic tracking-tighter leading-none">{selectedClients.length}</h3>
                                            <p className="text-[8px] font-bold text-gray-500 uppercase tracking-widest">RECIPIENTS INDEXED</p>
                                        </div>
                                        <div className="space-y-6 pt-6 border-t border-white/10">
                                            <div className="space-y-3">
                                                <Label className="text-[9px] font-black uppercase text-gray-400 ml-1">Channel Selection</Label>
                                                <div className="grid grid-cols-2 gap-3">
                                                    <Badge className="bg-green-600 text-white font-black h-10 px-4 flex items-center justify-center gap-2 rounded-xl border-none shadow-lg"><MessageCircle className="w-4 h-4"/> WHATSAPP</Badge>
                                                    <Badge className="bg-blue-600 text-white font-black h-10 px-4 flex items-center justify-center gap-2 rounded-xl border-none opacity-40 shadow-lg cursor-not-allowed"><Smartphone className="w-4 h-4"/> SMS</Badge>
                                                </div>
                                            </div>
                                            <div className="space-y-3">
                                                <Label className="text-[9px] font-black uppercase text-gray-400 ml-1">Temporal Delay (Seconds)</Label>
                                                <Select value={sendingDelay} onValueChange={setSendingDelay}>
                                                    <SelectTrigger className="h-12 bg-white/5 border-2 border-white/10 rounded-xl font-black uppercase text-[10px] text-white"><SelectValue /></SelectTrigger>
                                                    <SelectContent className="bg-black border-4 border-white/10 text-white">
                                                        <SelectItem value="10" className="font-black text-[10px]">10 SECONDS NODE</SelectItem>
                                                        <SelectItem value="20" className="font-black text-[10px]">20 SECONDS NODE</SelectItem>
                                                        <SelectItem value="30" className="font-black text-[10px]">30 SECONDS NODE</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        </div>
                                    </div>
                                </Card>

                                <Card className="bg-[#161b22] border-4 border-black rounded-[2.5rem] p-8 shadow-2xl border-b-[15px]">
                                    <div className="space-y-6">
                                        <div className="flex items-center gap-4"><ShieldCheck className="w-6 h-6 text-[#00c853]"/><h4 className="text-sm font-black italic uppercase">Safety Protocols</h4></div>
                                        <div className="space-y-4">
                                            <ProtocolCheck label="Opt-in Verification" done />
                                            <ProtocolCheck label="Anti-Spam Sync" done />
                                            <ProtocolCheck label="Personalization Active" done />
                                        </div>
                                    </div>
                                </Card>

                                <Button onClick={handleStartCampaign} className="w-full h-24 bg-[#00c853] hover:bg-green-600 text-white font-black uppercase text-xl rounded-[2rem] shadow-[0_20px_50px_rgba(0,200,83,0.3)] border-b-[12px] border-green-950 active:border-b-0 active:translate-y-3 transition-all group overflow-hidden relative">
                                    <div className="absolute inset-0 bg-white/10 -translate-x-full group-hover:animate-[shimmer_3s_infinite] pointer-events-none"></div>
                                    <Zap className="mr-3 w-8 h-8 group-hover:animate-bounce" /> LAUNCH CAMPAIGN
                                </Button>
                            </div>
                        </div>
                    ) : (
                        /* --- LIVE PROGRESS VIEW --- */
                        <Card className="bg-[#161b22] border-4 border-black rounded-[4rem] p-10 sm:p-20 shadow-[0_60px_120px_-20px_rgba(0,0,0,0.8)] border-b-[40px] border-black text-center space-y-16 animate-in zoom-in-95 duration-1000 relative overflow-hidden">
                             <div className="absolute top-0 right-0 p-10 opacity-5 group-hover:rotate-12 transition-transform [transition-duration:4s]"><RefreshCw className="w-96 h-96 animate-spin-slow" /></div>
                             
                             <div className="space-y-4 relative z-10">
                                 <Badge className="bg-blue-600 text-white border-none px-8 py-2 rounded-full font-black uppercase tracking-[0.4em] text-[10px] animate-pulse">TRANSMISSION SIGNAL ACTIVE</Badge>
                                 <h2 className="text-4xl sm:text-7xl font-black italic uppercase tracking-tighter">{campaignName}</h2>
                                 <p className="text-[10px] sm:text-sm font-black text-gray-500 uppercase tracking-[0.6em] italic">Broadcasting Signal Matrix across {selectedClients.length} Nodes</p>
                             </div>

                             <div className="space-y-10 relative z-10 max-w-2xl mx-auto">
                                 <div className="flex justify-between items-end mb-4">
                                     <div className="text-left space-y-1">
                                         <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Global Progress</p>
                                         <p className="text-5xl font-black italic text-blue-500 leading-none">{Math.round(progress)}%</p>
                                     </div>
                                     <div className="text-right">
                                         <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Transmission Log</p>
                                         <p className="text-3xl font-black text-white italic">{sentCount} / {selectedClients.length}</p>
                                     </div>
                                 </div>
                                 <div className="h-8 bg-black/40 border-4 border-black rounded-[2rem] overflow-hidden p-1.5 shadow-inner">
                                     <div className="h-full bg-gradient-to-r from-blue-600 to-indigo-600 rounded-full transition-all duration-1000 relative group overflow-hidden" style={{ width: `${progress}%` }}>
                                         <div className="absolute inset-0 bg-white/20 animate-shimmer"></div>
                                     </div>
                                 </div>

                                 <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
                                     <StatusNode label="DELIVERED" count={sentCount} color="text-green-500" icon={CheckCircle2} />
                                     <StatusNode label="QUEUED" count={selectedClients.length - sentCount - failedCount} color="text-yellow-500" icon={Clock} />
                                     <StatusNode label="FAILED" count={failedCount} color="text-red-500" icon={AlertCircle} />
                                 </div>
                             </div>

                             <div className="flex flex-col sm:flex-row justify-center gap-6 relative z-10 pt-10">
                                 <Button onClick={() => setIsPaused(!isPaused)} className={cn("h-20 px-12 rounded-[2rem] font-black uppercase text-xl shadow-xl border-b-[10px] transition-all", isPaused ? "bg-green-600 hover:bg-green-700 border-green-950" : "bg-yellow-500 hover:bg-yellow-600 border-yellow-950")}>
                                     {isPaused ? <Play className="mr-3 w-8 h-8 fill-current" /> : <Pause className="mr-3 w-8 h-8 fill-current" />}
                                     {isPaused ? 'RESUME SIGNAL' : 'PAUSE BROADCAST'}
                                 </Button>
                                 <Button onClick={onBack} variant="outline" className="h-20 px-12 border-4 border-black bg-white dark:bg-black font-black uppercase text-xl rounded-[2rem] shadow-xl hover:bg-red-500 hover:text-white transition-all active:translate-y-2">
                                     <Square className="mr-3 w-8 h-8 fill-current" /> ABORT MISSION
                                 </Button>
                             </div>
                        </Card>
                    )}
                </div>
            </ScrollArea>
        </div>
    );
}

function ProtocolCheck({ label, done }: any) {
    return (
        <div className="flex items-center gap-3">
            <div className={cn("p-1 rounded-full", done ? 'bg-green-600 text-black' : 'bg-gray-800 text-gray-500')}>
                <Check className="w-3 h-3" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">{label}</span>
        </div>
    );
}

function StatusNode({ label, count, color, icon: Icon }: any) {
    return (
        <div className="space-y-2 p-6 bg-black/20 rounded-[2rem] border-2 border-white/5">
            <div className={cn("p-3 rounded-xl w-fit mx-auto", color.replace('text-', 'bg-').concat('/10'))}>
                <Icon className={cn("w-6 h-6", color)} />
            </div>
            <p className="text-[9px] font-black text-gray-500 uppercase tracking-widest">{label}</p>
            <h4 className={cn("text-3xl font-black italic", color)}>{count}</h4>
        </div>
    );
}
