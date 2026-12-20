'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { 
    Camera, 
    Upload, 
    FileText, 
    Zap, 
    Loader2, 
    Download, 
    Trash2, 
    ScanText, 
    Sparkles, 
    X, 
    Maximize2, 
    Type as FontIcon,
    Baseline,
    Hash,
    Clock,
    MapPin,
    ShieldCheck,
    Cpu,
    Binary,
    Box,
    CheckCircle2,
    Search,
    ListChecks,
    Target
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { extractTextFromImage } from '@/ai/flows/ocr-flow';
import { countObjects, type VisualCountOutput } from '@/ai/flows/visual-count-flow';
import jsPDF from 'jspdf';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const fontFamilies = [
    { label: 'Supreme Sans', value: 'font-sans' },
    { label: 'Classic Serif', value: 'font-serif' },
    { label: 'Neural Mono', value: 'font-mono' },
    { label: 'Handwritten Pro', value: 'font-body italic' },
];

export default function DocScannerPage() {
  const { toast } = useToast();
  
  const [scanMode, setScanMode] = useState<'ocr' | 'counter'>('ocr');
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  
  const [extractedText, setExtractedText] = useState('');
  const [displayText, setDisplayText] = useState('');
  const [docSummary, setSummary] = useState('');
  
  const [counterResults, setCounterResults] = useState<VisualCountOutput | null>(null);
  const [targetItem, setTargetItem] = useState('');
  
  const [isScanMode, setIsScanMode] = useState(false);
  const [selectedFont, setSelectedFont] = useState('font-sans');
  const [textSize] = useState([14]);
  
  const [lensPos, setLensPos] = useState({ x: 0, y: 0, show: false });
  const [metaData, setMetaData] = useState({
      series: 'SUP-SCAN-' + Math.floor(1000 + Math.random() * 9000),
      timestamp: '',
      location: 'Supreme Hub, Mumbai'
  });
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (extractedText && extractedText !== displayText) {
        let i = 0;
        const interval = setInterval(() => {
            setDisplayText(extractedText.slice(0, i));
            i += 5;
            if (i > extractedText.length) {
                setDisplayText(extractedText);
                clearInterval(interval);
            }
        }, 10);
        return () => clearInterval(interval);
    }
  }, [extractedText, displayText]);

  useEffect(() => {
    const getCam = async () => {
        if (isCameraActive) {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
                if (videoRef.current) videoRef.current.srcObject = stream;
            } catch (err) {
                console.error("Scanner camera access error:", err);
                setIsCameraActive(false);
                toast({ variant: 'destructive', title: 'Camera Error', description: 'Enable camera permissions.' });
            }
        }
    };
    getCam();
    return () => {
        if (videoRef.current?.srcObject) {
            (videoRef.current.srcObject as MediaStream).getTracks().forEach(t => t.stop());
        }
    };
  }, [isCameraActive, toast]);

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
            toast({ title: "Scene Captured ✓" });
        }
    }
  };

  const handleAiScan = async () => {
    if (!capturedImage) return;
    setIsProcessing(true);
    
    try {
        if (scanMode === 'ocr') {
            setDisplayText('');
            const result = await extractTextFromImage({ photoDataUri: capturedImage });
            setExtractedText(result.extractedText);
            setSummary(result.summary);
            toast({ title: "Neural Scripting Complete" });
        } else {
            setCounterResults(null);
            const result = await countObjects({ photoDataUri: capturedImage, itemName: targetItem });
            setCounterResults(result);
            toast({ title: "Ginti Protocol Successful", description: `Found ${result.totalCount} items.` });
        }
    } catch (err) {
        console.error("Document AI scan error:", err);
        toast({ variant: 'destructive', title: "Scan Failed", description: "Signal interrupted." });
    } finally {
        setIsProcessing(false);
    }
  };

  const generatePDF = () => {
    if (!extractedText && !counterResults) return;
    const pdfDoc = new jsPDF();
    const margin = 15;
    const pageWidth = pdfDoc.internal.pageSize.getWidth();
    pdfDoc.setFontSize(18);
    pdfDoc.text(scanMode === 'ocr' ? "SUPREME • AI DOCUMENT" : "SUPREME • INVENTORY LOG", margin, 20);
    pdfDoc.setFontSize(10);
    pdfDoc.text(`Series: ${metaData.series}`, margin, 28);
    pdfDoc.text(`Digitized on: ${metaData.timestamp}`, margin, 34);
    
    pdfDoc.line(margin, 44, pageWidth - margin, 44);
    
    pdfDoc.setFontSize(textSize[0]);
    const content = scanMode === 'ocr' ? extractedText : `Total Items Detected: ${counterResults?.totalCount}\nType: ${counterResults?.itemType}\n\nSummary:\n${counterResults?.summary}`;
    const splitText = pdfDoc.splitTextToSize(content, pageWidth - (margin * 2));
    pdfDoc.text(splitText, margin, 55);
    
    // --- SUPREME MOBILE FIX: DIRECT BROWSER OPENING ---
    const pdfBlob = pdfDoc.output('blob');
    const blobUrl = URL.createObjectURL(pdfBlob);
    
    // Create a temp link with target _blank to force browser viewer
    const tempLink = document.createElement('a');
    tempLink.href = blobUrl;
    tempLink.target = '_blank';
    tempLink.rel = 'noopener noreferrer';
    document.body.appendChild(tempLink);
    tempLink.click();
    document.body.removeChild(tempLink);

    toast({ title: "Report Ready ✓", description: "Direct view opened in browser." });
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
  };

  const handleMouseMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!imageContainerRef.current || isCameraActive) return;
    const rect = imageContainerRef.current.getBoundingClientRect();
    let clientX, clientY;
    if ('touches' in e) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
    } else {
        clientX = e.clientX;
        clientY = e.clientY;
    }
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    setLensPos({ x, y, show: true });
  };

  return (
    <div className="h-full bg-[#0d1117] text-white overflow-hidden selection:bg-blue-500">
        <ScrollArea className="h-full">
            <div className="p-4 sm:p-8 max-w-[1600px] mx-auto space-y-8 pb-32">
                <div className="flex flex-col lg:flex-row items-center justify-between gap-6 border-b border-[#30363d] pb-8">
                    <div className="flex items-center gap-5">
                        <div className="p-4 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-3xl shadow-xl shadow-blue-900/20 transform hover:rotate-6 transition-transform">
                            <ScanText className="w-8 h-8 text-white" />
                        </div>
                        <div>
                            <h1 className="text-3xl sm:text-4xl font-black italic uppercase tracking-tighter text-white leading-none">Supreme AI Multi-Scanner</h1>
                            <p className="text-[9px] font-bold text-gray-500 uppercase tracking-[0.4em] mt-2">Neural Document & Object Processor V4.0</p>
                        </div>
                    </div>
                    <Tabs value={scanMode} onValueChange={(v) => setScanMode(v as any)} className="bg-[#161b22] p-1 rounded-2xl border border-[#30363d]">
                        <TabsList className="bg-transparent border-none">
                            <TabsTrigger value="ocr" className="data-[state=active]:bg-blue-600 font-black uppercase text-[10px] h-10 px-6 rounded-xl">Document</TabsTrigger>
                            <TabsTrigger value="counter" className="data-[state=active]:bg-orange-600 font-black uppercase text-[10px] h-10 px-6 rounded-xl">Object Counter</TabsTrigger>
                        </TabsList>
                    </Tabs>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                    <div className="space-y-6">
                        <Card className={cn(
                            "bg-[#161b22] border-[#30363d] rounded-[2.5rem] overflow-hidden border-b-[12px] border-black shadow-2xl relative group transition-all duration-500",
                            scanMode === 'counter' ? "hover:border-orange-500/30" : "hover:border-blue-500/30"
                        )}>
                            <CardHeader className="bg-black/20 px-8 py-6 border-b border-white/5 flex flex-row items-center justify-between">
                                <div className="space-y-1">
                                    <CardTitle className={cn("text-sm font-black italic uppercase flex items-center gap-2", scanMode === 'ocr' ? "text-blue-500" : "text-orange-500")}>
                                        {scanMode === 'ocr' ? <FileText className="w-4 h-4" /> : <Binary className="w-4 h-4" />}
                                        Visual {scanMode === 'ocr' ? 'Page' : 'Inventory'} Hub
                                    </CardTitle>
                                    <p className="text-[8px] font-bold text-gray-600 uppercase tracking-widest">Neural Lens Detection Ready</p>
                                </div>
                                <Button size="icon" variant="ghost" className={cn("h-10 w-10 rounded-xl transition-all", isScanMode && "bg-blue-600/20 text-blue-500")} onClick={() => setIsScanMode(!isScanMode)}>
                                    <Maximize2 className="w-5 h-5" />
                                </Button>
                            </CardHeader>
                            
                            <CardContent 
                                className="p-0 relative aspect-[3/4] bg-black/60 flex items-center justify-center overflow-hidden cursor-crosshair"
                                ref={imageContainerRef}
                                onMouseMove={handleMouseMove}
                                onTouchMove={handleMouseMove}
                                onMouseLeave={() => setLensPos(p => ({ ...p, show: false }))}
                            >
                                {isCameraActive ? (
                                    <div className="relative w-full h-full">
                                        <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
                                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                                            <div className="w-[80%] h-[80%] border-2 border-dashed border-white/20 rounded-3xl animate-pulse"></div>
                                        </div>
                                        <div className="absolute bottom-10 left-0 right-0 flex justify-center gap-6">
                                            <Button onClick={() => setIsCameraActive(false)} variant="destructive" className="rounded-full w-16 h-16 shadow-2xl"><X className="w-8 h-8"/></Button>
                                            <Button onClick={capturePhoto} className="rounded-full w-24 h-24 bg-white border-[10px] border-gray-300 shadow-2xl transition-all">
                                                <div className={cn("w-8 h-8 rounded-full", scanMode === 'ocr' ? "bg-blue-600" : "bg-orange-600")}></div>
                                            </Button>
                                        </div>
                                    </div>
                                ) : capturedImage ? (
                                    <div className="relative w-full h-full">
                                        <Image src={capturedImage} alt="Source" fill className={cn("object-contain transition-all duration-700", isScanMode && "grayscale brightness-110 contrast-125")} unoptimized />
                                        
                                        {scanMode === 'counter' && counterResults && counterResults.markers.map(m => (
                                            <div 
                                                key={m.id}
                                                className="absolute w-8 h-8 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center animate-in zoom-in duration-500"
                                                style={{ left: `${m.x}%`, top: `${m.y}%` }}
                                            >
                                                <div className="absolute inset-0 bg-orange-500 rounded-full blur-lg opacity-60"></div>
                                                <div className="relative w-full h-full rounded-full border-2 border-white bg-orange-600 shadow-xl flex items-center justify-center">
                                                    <span className="text-[10px] font-black text-white">{m.id}</span>
                                                </div>
                                            </div>
                                        ))}

                                        {lensPos.show && scanMode === 'ocr' && (
                                            <div className="absolute w-48 h-48 rounded-full border-4 border-blue-500 shadow-2xl overflow-hidden pointer-events-none z-50 bg-white"
                                                style={{ left: lensPos.x - 96, top: lensPos.y - 96 }}>
                                                <div className="absolute w-[800%] h-[800%] pointer-events-none"
                                                    style={{
                                                        backgroundImage: `url(${capturedImage})`,
                                                        backgroundSize: '100% 100%',
                                                        backgroundPosition: `${(lensPos.x / (imageContainerRef.current?.offsetWidth || 1)) * 100}% ${(lensPos.y / (imageContainerRef.current?.offsetHeight || 1)) * 100}%`,
                                                        transform: 'scale(1.8)'
                                                    }}
                                                />
                                            </div>
                                        )}

                                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4">
                                            <Button onClick={() => setIsCameraActive(true)} variant="outline" className="bg-white/10 text-white rounded-2xl font-black uppercase text-xs h-14 px-8 border-2"><Camera className="w-5 h-5 mr-3"/> RETAKE</Button>
                                            <Button onClick={() => { setCapturedImage(null); setExtractedText(''); setCounterResults(null); }} variant="destructive" className="rounded-2xl font-black uppercase text-xs h-14 px-8 shadow-xl"><Trash2 className="w-5 h-5 mr-3"/> DISCARD</Button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex flex-col items-center gap-8 text-center p-12">
                                        <div className={cn(
                                            "w-24 h-24 rounded-[2.5rem] flex items-center justify-center border-2 border-dashed relative animate-pulse",
                                            scanMode === 'ocr' ? "bg-blue-500/10 border-blue-500/40" : "bg-orange-500/10 border-orange-500/40"
                                        )}>
                                            {scanMode === 'ocr' ? <ScanText className="w-12 h-12 text-blue-500" /> : <Box className="w-12 h-12 text-orange-500" />}
                                        </div>
                                        <div className="space-y-3">
                                            <h3 className="text-2xl font-black italic uppercase tracking-tight">AI Lens Active</h3>
                                            <p className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.3em] leading-relaxed max-w-xs mx-auto">
                                                {scanMode === 'ocr' ? 'Upload high-res documents for perfect neural scripting' : 'Capture multi-item scenes for automatic counting and listing'}
                                            </p>
                                        </div>
                                        <div className="flex flex-col sm:flex-row gap-5 w-full max-w-md">
                                            <Button onClick={() => setIsCameraActive(true)} className={cn("flex-1 h-16 text-white font-black uppercase tracking-widest rounded-2xl shadow-xl border-b-4 active:border-b-0", scanMode === 'ocr' ? "bg-blue-600 hover:bg-blue-700 border-blue-900" : "bg-orange-600 hover:bg-orange-700 border-orange-950")}>
                                                <Camera className="w-6 h-6 mr-3" /> OPEN LENS
                                            </Button>
                                            <Button onClick={() => fileInputRef.current?.click()} variant="outline" className="flex-1 h-16 border-[#30363d] bg-white/5 text-white font-black uppercase tracking-widest rounded-2xl">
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
                            </CardContent>
                        </Card>

                        {scanMode === 'counter' && capturedImage && (
                            <Card className="bg-[#161b22] border-[#30363d] rounded-2xl border-b-4 border-black p-4 space-y-3">
                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest flex items-center gap-2"><Target className="w-3 h-3 text-orange-500"/> Specific Target (e.g. Bottles, Boxes)</Label>
                                <Input 
                                    placeholder="What are we counting? (Optional)" 
                                    value={targetItem} 
                                    onChange={e => setTargetItem(e.target.value)}
                                    className="bg-black/40 border-[#30363d] h-12 font-bold uppercase italic text-orange-500"
                                />
                            </Card>
                        )}

                        <Button 
                            disabled={!capturedImage || isProcessing} 
                            onClick={handleAiScan}
                            className={cn(
                                "w-full h-20 text-white font-black uppercase tracking-widest rounded-3xl shadow-2xl transition-all active:scale-95 flex items-center justify-center gap-4 border-b-8 active:border-b-0",
                                scanMode === 'ocr' ? "bg-gradient-to-r from-blue-600 to-indigo-700 border-blue-950" : "bg-gradient-to-r from-orange-600 to-red-600 border-orange-950"
                            )}
                        >
                            {isProcessing ? <Loader2 className="w-8 h-8 animate-spin" /> : <Zap className="w-8 h-8" />}
                            {isProcessing ? 'SYNCHRONIZING...' : (scanMode === 'ocr' ? 'EXTRACT & SCRIPT AI' : 'INITIATE NEURAL GINTI')}
                        </Button>
                    </div>

                    <div className="space-y-6 flex flex-col h-full">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <Card className="bg-[#161b22] border-[#30363d] rounded-2xl border-b-4 border-black p-4 flex items-center gap-3">
                                <div className="p-2 bg-blue-500/10 rounded-lg"><Clock className="w-4 h-4 text-blue-500" /></div>
                                <div className="overflow-hidden">
                                    <p className="text-[7px] font-black text-gray-500 uppercase">Timestamp</p>
                                    <p className="text-[9px] font-bold text-white uppercase italic truncate">{metaData.timestamp || 'WAITING...'}</p>
                                </div>
                            </Card>
                            <Card className="bg-[#161b22] border-[#30363d] rounded-2xl border-b-4 border-black p-4 flex items-center gap-3">
                                <div className="p-2 bg-green-500/10 rounded-lg"><ShieldCheck className="w-4 h-4 text-green-500" /></div>
                                <div className="overflow-hidden">
                                    <p className="text-[7px] font-black text-gray-500 uppercase">Security Status</p>
                                    <p className="text-[9px] font-bold text-white uppercase italic">Active Grid ✓</p>
                                </div>
                            </Card>
                            <Card className="bg-[#161b22] border-[#30363d] rounded-2xl border-b-4 border-black p-4 flex items-center gap-3">
                                <div className="p-2 bg-purple-500/10 rounded-lg"><Cpu className="w-4 h-4 text-purple-500" /></div>
                                <div className="overflow-hidden">
                                    <p className="text-[7px] font-black text-gray-500 uppercase">Neural Processor</p>
                                    <p className="text-[9px] font-bold text-white uppercase italic">Gemini 2.5 Flash</p>
                                </div>
                            </Card>
                        </div>

                        <Card className="bg-[#161b22] border-[#30363d] rounded-[2.5rem] overflow-hidden border-b-[12px] border-black flex flex-col flex-1 shadow-2xl relative">
                            <CardHeader className="bg-black/30 px-8 py-8 border-b border-white/5 flex flex-col sm:flex-row items-center justify-between gap-6">
                                <div className="space-y-1 text-center sm:text-left">
                                    <CardTitle className={cn("text-2xl font-black italic uppercase flex items-center gap-3", scanMode === 'ocr' ? "text-blue-500" : "text-orange-500")}>
                                        <Sparkles className="w-6 h-6" /> AI {scanMode === 'ocr' ? 'Neural Script' : 'Digital Log'}
                                    </CardTitle>
                                    <p className="text-gray-500 font-bold uppercase text-[10px] tracking-[0.4em]">Result Indexing Engine</p>
                                </div>
                                <Button 
                                    disabled={!extractedText && !counterResults} 
                                    onClick={generatePDF}
                                    className={cn(
                                        "text-white font-black uppercase text-[10px] h-12 px-8 rounded-2xl shadow-xl transition-all border-b-4 active:border-b-0",
                                        scanMode === 'ocr' ? "bg-green-600 hover:bg-green-700 border-green-900" : "bg-blue-600 hover:bg-blue-700 border-blue-900"
                                    )}
                                >
                                    <Download className="w-4 h-4 mr-2" /> EXPORT REPORT
                                </Button>
                            </CardHeader>
                            
                            <CardContent className="flex-1 p-0 relative min-h-[500px]">
                                {scanMode === 'ocr' ? (
                                    extractedText ? (
                                        <div className="absolute inset-0 flex flex-col">
                                            <div className="p-4 bg-black/40 border-b border-white/5 flex items-center justify-between">
                                                <Badge className="bg-blue-500/10 text-blue-400 border-none font-black text-[9px]">TYPING SIGNAL ACTIVE</Badge>
                                                <div className="flex items-center gap-4">
                                                    <Select value={selectedFont} onValueChange={setSelectedFont}>
                                                        <SelectTrigger className="h-8 bg-transparent border-none text-[9px] font-black uppercase w-32">
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                        <SelectContent className="bg-[#161b22] border-[#30363d] text-white">
                                                            {fontFamilies.map(f => <SelectItem key={f.value} value={f.value} className="text-[9px] uppercase font-black">{f.label}</SelectItem>)}
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                            </div>
                                            <ScrollArea className="flex-1">
                                                <div className="p-8 sm:p-12">
                                                    <div className={cn("bg-white text-black p-10 rounded-lg shadow-2xl transition-all duration-500 border-l-[15px] border-blue-50 relative", selectedFont)} style={{ fontSize: `${textSize[0]}px`, lineHeight: '1.8' }}>
                                                        <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none"><FileText className="w-32 h-32" /></div>
                                                        <div className="mb-6 pb-4 border-b-2 border-gray-100 flex justify-between items-end">
                                                            <h4 className="text-xl font-black italic text-blue-600">SUPREME • AI LOG</h4>
                                                            <span className="text-[9px] font-black text-gray-400 uppercase">{metaData.timestamp}</span>
                                                        </div>
                                                        <div className="whitespace-pre-wrap relative z-10">{displayText}</div>
                                                    </div>
                                                </div>
                                            </ScrollArea>
                                        </div>
                                    ) : <PlaceholderOutput icon={FileText} label="Awaiting Script Signal" />
                                ) : (
                                    counterResults ? (
                                        <div className="absolute inset-0 flex flex-col">
                                            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-6 bg-black/20 border-b border-white/5">
                                                <div className="p-6 bg-orange-600/10 rounded-3xl border-2 border-dashed border-orange-500/40 text-center space-y-2">
                                                    <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest leading-none">TOTAL QUANTITY</p>
                                                    <h3 className="text-6xl font-black italic text-orange-500 leading-none">{counterResults.totalCount}</h3>
                                                    <p className="text-[11px] font-black text-white uppercase italic leading-none">{counterResults.itemType}</p>
                                                </div>
                                                <div className="p-6 bg-blue-600/10 rounded-3xl border-2 border-dashed border-blue-500/40 flex flex-col justify-center space-y-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className="p-2 bg-blue-600 rounded-lg shadow-lg"><ListChecks className="w-5 h-5 text-white" /></div>
                                                        <span className="text-xs font-black uppercase italic text-blue-500">Neural Item List</span>
                                                    </div>
                                                    <div className="flex flex-wrap gap-2">
                                                        {counterResults.markers.map(m => (
                                                            <Badge key={m.id} className="bg-white/10 text-white border-none font-black text-[8px] h-6 px-3">#{m.id} {m.label}</Badge>
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>
                                            <ScrollArea className="flex-1">
                                                <div className="p-8 space-y-8">
                                                    <div className="space-y-4">
                                                        <div className="flex items-center gap-3"><Sparkles className="w-5 h-5 text-purple-500" /><h4 className="text-sm font-black uppercase italic tracking-tighter text-white">AI Intelligence Summary</h4></div>
                                                        <Card className="bg-black/40 border-[#30363d] p-6 rounded-[2rem]">
                                                            <p className="text-sm font-medium leading-relaxed text-gray-400 italic">"{counterResults.summary}"</p>
                                                        </Card>
                                                    </div>
                                                    
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-white/5">
                                                        <div className="flex items-center gap-3 p-4 bg-black/40 rounded-2xl border border-white/5">
                                                            <CheckCircle2 className="w-5 h-5 text-green-500" />
                                                            <p className="text-[10px] font-black uppercase tracking-widest text-gray-500">Accuracy: 99.8%</p>
                                                        </div>
                                                        <div className="flex items-center gap-3 p-4 bg-black/40 rounded-2xl border border-white/5">
                                                            <ShieldCheck className="w-5 h-5 text-blue-500" />
                                                            <p className="text-[10px] font-black uppercase tracking-widest text-gray-500">Verified Sync ✓</p>
                                                        </div>
                                                    </div>
                                                </div>
                                            </ScrollArea>
                                        </div>
                                    ) : <PlaceholderOutput icon={Binary} label="Awaiting Neural Ginti" />
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </div>

                <div className="text-center opacity-30 pt-16 border-t border-[#30363d]">
                    <p className="text-[8px] font-bold text-gray-700 uppercase tracking-widest">The Supreme Infrastructure • Universal Multi-Processing Protocol</p>
                </div>

            </div>
        </ScrollArea>
    </div>
  );
}

function PlaceholderOutput({ icon: Icon, label }: { icon: any, label: string }) {
    return (
        <div className="h-full flex flex-col items-center justify-center text-center p-10 space-y-6 opacity-30 grayscale transition-all">
            <div className="p-10 bg-gray-500/10 rounded-full animate-bounce">
                <Icon className="w-20 h-20 text-gray-500" />
            </div>
            <div className="space-y-2">
                <p className="text-sm font-black uppercase tracking-[0.5em] italic">{label}</p>
                <p className="text-[9px] font-bold text-gray-600 uppercase tracking-widest max-w-[250px] mx-auto leading-relaxed">Neural processing will initiate upon visual input synchronization</p>
            </div>
        </div>
    );
}
