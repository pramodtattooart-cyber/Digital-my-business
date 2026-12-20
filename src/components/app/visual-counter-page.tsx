
'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { 
    Camera, 
    Upload, 
    Binary, 
    Zap, 
    Loader2, 
    X, 
    CheckCircle2, 
    Trash2, 
    Target,
    Shapes,
    ScanSearch,
    RefreshCw,
    Hash,
    Clock,
    MapPin,
    Layers,
    ShieldCheck
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { countObjects, type VisualCountOutput } from '@/ai/flows/visual-count-flow';
import { ScrollArea } from '../ui/scroll-area';
import { Badge } from '../ui/badge';

export default function VisualCounterPage() {
    const { toast } = useToast();
    
    const [capturedImage, setCapturedImage] = useState<string | null>(null);
    const [isCameraActive, setIsCameraActive] = useState(false);
    const [isCounting, setIsCounting] = useState(false);
    const [results, setResults] = useState<VisualCountOutput | null>(null);
    const [targetItem, setTargetItem] = useState('');
    const [metaData, setMetaData] = useState({
        series: 'SUP-CNT-' + Math.floor(1000 + Math.random() * 9000),
        timestamp: '',
        location: 'Supreme Hub, Mumbai'
    });
    
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const imageRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const getCam = async () => {
            if (isCameraActive) {
                try {
                    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
                    if (videoRef.current) videoRef.current.srcObject = stream;
                } catch (err) {
                    console.error("Visual counter camera error:", err);
                    setIsCameraActive(false);
                    toast({ variant: 'destructive', title: 'Camera Access Denied' });
                }
            }
        };
        getCam();
        return () => {
            if (videoRef.current?.srcObject) {
                (videoRef.current.srcObject as MediaStream).getTracks().forEach(t => t.stop());
            }
        };
    }, [isCameraActive]);

    const capturePhoto = () => {
        if (videoRef.current && canvasRef.current) {
            const canvas = canvasRef.current;
            const video = videoRef.current;
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext('2d');
            if (ctx) {
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                setCapturedImage(canvas.toDataURL('image/jpeg'));
                setIsCameraActive(false);
                setMetaData(p => ({ ...p, timestamp: new Date().toLocaleString() }));
                toast({ title: "Object Scene Captured ✓" });
            }
        }
    };

    const handleAiCount = async () => {
        if (!capturedImage) return;
        setIsCounting(true);
        setResults(null);
        try {
            const output = await countObjects({ 
                photoDataUri: capturedImage, 
                itemName: targetItem 
            });
            setResults(output);
            toast({ title: "Neural Ginti Complete!", description: `Found ${output.totalCount} ${output.itemType}` });
        } catch (err) {
            console.error("Visual counter AI counting error:", err);
            toast({ variant: 'destructive', title: "Counting Failed" });
        } finally {
            setIsCounting(false);
        }
    };

    return (
        <div className="h-full bg-[#0d1117] text-white overflow-hidden selection:bg-orange-500 selection:text-black">
            <ScrollArea className="h-full">
                <div className="p-4 sm:p-8 max-w-[1500px] mx-auto space-y-10 pb-32">
                    
                    <div className="flex flex-col lg:flex-row items-center justify-between gap-6 border-b border-[#30363d] pb-8">
                        <div className="flex items-center gap-5">
                            <div className="p-4 bg-orange-600 rounded-3xl shadow-xl shadow-orange-900/20 transform hover:rotate-6 transition-transform">
                                <Binary className="w-8 h-8 text-white" />
                            </div>
                            <div>
                                <h1 className="text-3xl sm:text-4xl font-black italic uppercase tracking-tighter text-white leading-none">AI Visual Counter</h1>
                                <p className="text-[9px] font-bold text-gray-500 uppercase tracking-[0.4em] mt-2">Automatic Neural Quantity Indexer V3.0</p>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-4">
                            <div className="flex items-center gap-2 px-6 h-12 bg-[#161b22] border border-[#30363d] rounded-2xl shadow-xl">
                                <Hash className="w-4 h-4 text-orange-500" />
                                <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">SERIES: {metaData.series}</span>
                            </div>
                            <Badge className="bg-orange-600/10 text-orange-500 border-orange-500/20 py-2 px-6 font-black tracking-widest text-[10px]">SCENE SCANNER ACTIVE</Badge>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                        <div className="lg:col-span-2 space-y-6">
                            
                            {/* Meta Metrics Bar */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                <Card className="bg-[#161b22] border-[#30363d] rounded-2xl border-b-4 border-black p-4 flex items-center gap-4">
                                    <div className="p-3 bg-orange-500/10 rounded-xl"><Clock className="w-5 h-5 text-orange-500" /></div>
                                    <div>
                                        <p className="text-[8px] font-black text-gray-500 uppercase tracking-widest">Entry Date/Time</p>
                                        <p className="text-[10px] font-bold text-white uppercase italic">{metaData.timestamp || 'SYNCING...'}</p>
                                    </div>
                                </Card>
                                <Card className="bg-[#161b22] border-[#30363d] rounded-2xl border-b-4 border-black p-4 flex items-center gap-4">
                                    <div className="p-3 bg-blue-500/10 rounded-xl"><MapPin className="w-5 h-5 text-blue-500" /></div>
                                    <div>
                                        <p className="text-[8px] font-black text-gray-500 uppercase tracking-widest">Sync Coordinates</p>
                                        <p className="text-[10px] font-bold text-white uppercase italic">{metaData.location}</p>
                                    </div>
                                </Card>
                                <Card className="bg-[#161b22] border-[#30363d] rounded-2xl border-b-4 border-black p-4 flex items-center gap-4">
                                    <div className="p-3 bg-green-500/10 rounded-xl"><ShieldCheck className="w-5 h-5 text-green-500" /></div>
                                    <div>
                                        <p className="text-[8px] font-black text-gray-500 uppercase tracking-widest">Security Lock</p>
                                        <p className="text-[10px] font-bold text-white uppercase italic">Active ✓</p>
                                    </div>
                                </Card>
                            </div>

                            <Card className="bg-[#161b22] border-[#30363d] rounded-[2.5rem] overflow-hidden border-b-8 border-black shadow-[0_40px_80px_-20px_rgba(0,0,0,0.6)] relative">
                                <div 
                                    ref={imageRef}
                                    className="relative aspect-video sm:aspect-square bg-black flex items-center justify-center overflow-hidden"
                                >
                                    {isCameraActive ? (
                                        <div className="relative w-full h-full">
                                            <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
                                            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                                                <div className="w-[80%] h-[80%] border-2 border-dashed border-orange-500/40 rounded-3xl animate-pulse"></div>
                                            </div>
                                            <div className="absolute bottom-10 left-0 right-0 flex justify-center gap-6">
                                                <Button onClick={() => setIsCameraActive(false)} variant="destructive" className="rounded-full w-16 h-16 shadow-2xl"><X className="w-8 h-8"/></Button>
                                                <Button onClick={capturePhoto} className="rounded-full w-24 h-24 bg-white border-[10px] border-gray-300 shadow-2xl transition-all">
                                                    <div className="w-8 h-8 bg-orange-600 rounded-full"></div>
                                                </Button>
                                            </div>
                                        </div>
                                    ) : capturedImage ? (
                                        <div className="relative w-full h-full">
                                            <Image src={capturedImage} alt="Scene" fill className="object-contain" />
                                            
                                            {results && results.markers.map((marker) => (
                                                <div 
                                                    key={marker.id}
                                                    className="absolute w-10 h-10 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center animate-in zoom-in duration-500"
                                                    style={{ left: `${marker.x}%`, top: `${marker.y}%` }}
                                                >
                                                    <div className="absolute inset-0 bg-orange-500 rounded-full blur-xl opacity-60 animate-pulse"></div>
                                                    <div className="relative w-full h-full rounded-full border-4 border-white bg-orange-600 shadow-[0_10px_30px_rgba(234,88,12,0.6)] flex items-center justify-center">
                                                        <span className="text-[12px] font-black text-white">{marker.id}</span>
                                                    </div>
                                                </div>
                                            ))}

                                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4">
                                                <Button onClick={() => setIsCameraActive(true)} variant="outline" className="bg-white/10 text-white rounded-2xl font-black h-14 px-8 border-2"><Camera className="w-5 h-5 mr-3"/> RETAKE SCENE</Button>
                                                <Button onClick={() => { setCapturedImage(null); setResults(null); }} variant="destructive" className="rounded-2xl font-black h-14 px-8 shadow-xl"><Trash2 className="w-5 h-5 mr-3"/> DISCARD</Button>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="flex flex-col items-center gap-8 text-center p-12">
                                            <div className="w-24 h-24 bg-orange-500/10 rounded-[2.5rem] flex items-center justify-center border-2 border-dashed border-orange-500/40 relative">
                                                <ScanSearch className="w-12 h-12 text-orange-500 opacity-60" />
                                                <div className="absolute inset-0 bg-orange-500/5 animate-ping rounded-[2.5rem]"></div>
                                            </div>
                                            <div className="space-y-2">
                                                <h3 className="text-2xl font-black italic uppercase tracking-tight">Lens Ready for Counting</h3>
                                                <p className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.3em] max-w-xs mx-auto">Upload a scene for automatic 3D neural indexing</p>
                                            </div>
                                            <div className="flex flex-col sm:flex-row gap-5 w-full max-w-md">
                                                <Button onClick={() => setIsCameraActive(true)} className="flex-1 h-16 bg-orange-600 hover:bg-orange-700 text-white font-black uppercase rounded-2xl shadow-xl border-b-4 border-orange-900 active:border-b-0">
                                                    <Camera className="w-6 h-6 mr-3" /> OPEN CAMERA
                                                </Button>
                                                <Button onClick={() => fileInputRef.current?.click()} variant="outline" className="flex-1 h-16 border-[#30363d] bg-white/5 hover:bg-white/10 text-white font-black uppercase tracking-widest rounded-2xl">
                                                    <Upload className="w-6 h-6 mr-3" /> GALLERY
                                                </Button>
                                                <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => {
                                                    const f = e.target.files?.[0];
                                                    if (f) {
                                                        const r = new FileReader();
                                                        r.onload = (ev) => setCapturedImage(ev.target?.result as string);
                                                        r.readAsDataURL(f);
                                                    }
                                                }} />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </Card>

                            <Button 
                                disabled={!capturedImage || isCounting} 
                                onClick={handleAiCount}
                                className="w-full h-20 bg-gradient-to-r from-orange-600 via-red-600 to-orange-600 hover:scale-[1.02] text-white font-black uppercase rounded-3xl shadow-[0_20px_50px_rgba(234,88,12,0.4)] transition-all active:scale-95 flex items-center justify-center gap-4 group overflow-hidden border-b-8 border-orange-950 active:border-b-0"
                            >
                                {isCounting ? (
                                    <>
                                        <Loader2 className="w-8 h-8 animate-spin" />
                                        SYNCHRONIZING NEURAL GRID...
                                    </>
                                ) : (
                                    <>
                                        <Zap className="w-8 h-8 group-hover:animate-bounce" />
                                        AUTO-COUNT ITEMS WITH SUPREME AI
                                    </>
                                )}
                            </Button>
                        </div>

                        <div className="space-y-6">
                            <Card className="bg-[#161b22] border-[#30363d] rounded-[2rem] border-b-8 border-black p-8 space-y-8 shadow-[0_30px_60px_-12px_rgba(0,0,0,0.5)]">
                                <div className="space-y-4">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest flex items-center gap-2"><Target className="w-3 h-3 text-orange-500"/> Specific Item (Optional)</Label>
                                    <input 
                                        placeholder="e.g. Steel pipes, Footballs..." 
                                        value={targetItem}
                                        onChange={(e) => setTargetItem(e.target.value)}
                                        className="w-full bg-[#0d1117] border-[#30363d] h-14 font-bold text-orange-500 text-lg rounded-xl focus:ring-orange-500/20 px-4"
                                    />
                                </div>

                                <div className="p-6 bg-black/40 rounded-2xl border border-white/5 space-y-6">
                                    <div className="flex justify-between items-end">
                                        <div className="space-y-1">
                                            <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Total Quantity</p>
                                            <h4 className="text-5xl font-black italic text-orange-500">{results?.totalCount || '00'}</h4>
                                        </div>
                                        {results && <Badge className="bg-green-600 text-white font-black py-1 px-3">VERIFIED ✓</Badge>}
                                    </div>
                                    
                                    <div className="pt-4 border-t border-white/5">
                                        <p className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-3">Item Classification</p>
                                        <div className="flex items-center gap-3">
                                            <div className="p-3 bg-orange-600/10 rounded-xl"><Shapes className="w-5 h-5 text-orange-600" /></div>
                                            <p className="text-sm font-black uppercase italic text-white tracking-tighter">{results?.itemType || 'No detection'}</p>
                                        </div>
                                    </div>
                                </div>

                                {results && (
                                    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-700">
                                        <div className="flex items-center gap-2 text-blue-500"><CheckCircle2 className="w-4 h-4"/><span className="text-[10px] font-black uppercase tracking-widest">Neural Summary</span></div>
                                        <p className="text-xs font-medium leading-relaxed text-gray-400 italic">"{results.summary}"</p>
                                    </div>
                                )}
                            </Card>
                        </div>
                    </div>

                    <div className="text-center opacity-30 pt-10 border-t border-[#30363d]">
                        <p className="text-[8px] font-bold text-gray-700 uppercase tracking-[0.6em]">Powered by Supreme Hub • V3.0 PRO</p>
                    </div>

                </div>
            </ScrollArea>

            <canvas ref={canvasRef} className="hidden" />
        </div>
    );
}

function ToolIcon({ icon: Icon, active, onClick, label, color = "text-gray-500" }: { icon: any, active: boolean, onClick: () => void, label: string, color?: string }) {
    return (
        <div className="group relative">
            <Button 
                variant="ghost" 
                size="icon" 
                onClick={onClick}
                className={cn(
                    "w-12 h-12 rounded-2xl transition-all duration-300 transform active:scale-90 shadow-lg",
                    active ? "bg-[#FF8C00] text-black shadow-[#FF8C00]/20 scale-110" : cn("hover:bg-gray-800", color, "hover:text-white")
                )}
            >
                <Icon className={cn("w-6 h-6", active ? "text-black" : "")} />
            </Button>
            <div className="absolute left-full ml-4 px-3 py-1.5 bg-[#FF8C00] text-black text-[9px] font-black uppercase tracking-widest rounded-lg opacity-0 group-hover:opacity-100 transition-all pointer-events-none z-50 whitespace-nowrap shadow-2xl translate-x-2 group-hover:translate-x-0">
                {label}
            </div>
        </div>
    );
}
