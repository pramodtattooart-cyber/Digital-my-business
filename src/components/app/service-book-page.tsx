
'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
    Plus, 
    Trash2, 
    Calendar, 
    Clock, 
    User, 
    Smartphone, 
    MapPin, 
    Zap, 
    Image as ImageIcon, 
    Upload, 
    CheckCircle2, 
    History, 
    Search, 
    ShieldCheck, 
    FileText, 
    ArrowLeft,
    ChevronRight,
    RefreshCw,
    Share2,
    Eye,
    Save,
    Signature as SignatureIcon,
    Cpu,
    Camera,
    Info,
    Fingerprint,
    X,
    Edit,
    Building2,
    Mail,
    BadgeCheck,
    IndianRupee,
    Eraser,
    Signature,
    MessageCircle,
    MessageSquare,
    FileDown,
    Award,
    CreditCard,
    Banknote,
    QrCode,
    AlertCircle,
    Loader2
} from 'lucide-react';
import { useAppState } from '@/context/app-state-provider';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import Image from 'next/image';
import placeholderImages from '@/lib/placeholder-images.json';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

type Path = {
  points: { x: number; y: number }[];
  color: string;
  lineWidth: number;
};

type SessionLog = {
    id: string;
    sessionNo: number;
    date: string;
    time: string;
    serviceType: string;
    beforePhoto: string | null;
    afterPhoto: string | null;
    amount: string;
    paidAmount: string;
    paymentMode: string;
    techSpecs: string;
    observations: string;
    artistName: string;
};

export default function ServiceBookPage() {
    const { businessDetails, setHomeScreen } = useAppState();
    const { toast } = useToast();
    
    // Universal Dukaango Logo
    const dukaangoLogo = placeholderImages.logos[0].src;
    
    // UI States
    const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
    const [isShareDialogOpen, setIsShareDialogOpen] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    // Identity State
    const [clientIdentity, setClientIdentity] = useState({
        id: `SUP-CL-${Math.floor(1000 + Math.random() * 9000)}`,
        mobile: '',
        name: '',
        age: '',
        gender: 'OTHER',
        address: ''
    });

    // Sessions State
    const [sessions, setSessions] = useState<SessionLog[]>([
        { 
            id: `SES-${Math.floor(100000 + Math.random() * 900000)}`, 
            sessionNo: 1, 
            date: new Date().toISOString().split('T')[0], 
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), 
            serviceType: 'TATTOO REMOVAL', 
            beforePhoto: null, 
            afterPhoto: null, 
            amount: '0', 
            paidAmount: '0',
            paymentMode: 'CASH',
            techSpecs: '', 
            observations: '',
            artistName: ''
        }
    ]);

    // Financial Totals
    const financialSummary = useMemo(() => {
        const total = sessions.reduce((acc, s) => acc + (Number(s.amount) || 0), 0);
        const paid = sessions.reduce((acc, s) => acc + (Number(s.paidAmount) || 0), 0);
        return { total, paid, remaining: total - paid };
    }, [sessions]);

    // Signatures State
    const [clientSignPaths, setClientSignPaths] = useState<Path[]>([]);
    const [masterSignPaths, setMasterSignPaths] = useState<Path[]>([]);
    const [isClientDrawing, setIsClientDrawing] = useState(false);
    const [isMasterDrawing, setIsMasterDrawing] = useState(false);

    const clientCanvasRef = useRef<HTMLCanvasElement>(null);
    const masterCanvasRef = useRef<HTMLCanvasElement>(null);

    // --- SIGNATURE DRAWING LOGIC ---
    const redrawCanvas = (canvasRef: React.RefObject<HTMLCanvasElement>, pathsToDraw: Path[]) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const context = canvas.getContext('2d');
        if (!context) return;
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        pathsToDraw.forEach(path => {
            context.beginPath();
            context.strokeStyle = path.color;
            context.lineWidth = path.lineWidth;
            context.lineCap = 'round';
            context.lineJoin = 'round';
            if (path.points.length > 1) {
                context.moveTo(path.points[0].x, path.points[0].y);
                for (let i = 1; i < path.points.length; i++) {
                    context.lineTo(path.points[i].x, path.points[i].y);
                }
            }
            context.stroke();
        });
    };

    const setupCanvas = (canvasRef: React.RefObject<HTMLCanvasElement>, paths: Path[]) => {
        const canvas = canvasRef.current;
        if (canvas) {
            canvas.width = canvas.offsetWidth;
            canvas.height = canvas.offsetHeight;
            redrawCanvas(canvasRef, paths);
        }
    };

    useEffect(() => { setupCanvas(clientCanvasRef, clientSignPaths); }, [clientSignPaths]);
    useEffect(() => { setupCanvas(masterCanvasRef, masterSignPaths); }, [masterSignPaths]);

    const startDrawing = (event: any, pad: 'client' | 'master') => {
        const canvasRef = pad === 'client' ? clientCanvasRef : masterCanvasRef;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const pos = event.touches ? event.touches[0] : event;
        const x = (pos.clientX - rect.left) * (canvas.width / rect.width);
        const y = (pos.clientY - rect.top) * (canvas.height / rect.height);
        const newPath: Path = { points: [{ x, y }], color: '#000000', lineWidth: 3 };
        if (pad === 'client') { setIsClientDrawing(true); setClientSignPaths(prev => [...prev, newPath]); }
        else { setIsMasterDrawing(true); setMasterSignPaths(prev => [...prev, newPath]); }
    };

    const draw = (event: any, pad: 'client' | 'master') => {
        const isDrawing = pad === 'client' ? isClientDrawing : isMasterDrawing;
        if (!isDrawing) return;
        const canvasRef = pad === 'client' ? clientCanvasRef : masterCanvasRef;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const pos = event.touches ? event.touches[0] : event;
        const x = (pos.clientX - rect.left) * (canvas.width / rect.width);
        const y = (pos.clientY - rect.top) * (canvas.height / rect.height);
        const setPaths = pad === 'client' ? setClientSignPaths : setMasterSignPaths;
        setPaths(prev => {
            const newPaths = [...prev];
            newPaths[newPaths.length - 1].points.push({ x, y });
            return newPaths;
        });
    };

    const stopDrawing = (pad: 'client' | 'master') => {
        if (pad === 'client') setIsClientDrawing(false);
        else setIsMasterDrawing(false);
    };

    // --- PHOTO UPLOAD PROTOCOL ---
    const handlePhotoUpload = (sessionId: number, type: 'before' | 'after', e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setSessions(prev => prev.map(s => s.sessionNo === sessionId ? { ...s, [type === 'before' ? 'beforePhoto' : 'afterPhoto']: reader.result as string } : s));
            };
            reader.readAsDataURL(file);
        }
    };

    const updateSession = (id: string, field: keyof SessionLog, value: any) => {
        setSessions(prev => prev.map(s => s.id === id ? { ...s, [field]: value } : s));
    };

    // --- PDF GENERATION ENGINE ---
    const generateProfessionalPDF = async () => {
        if (!clientIdentity.name) {
            toast({ variant: 'destructive', title: "Identity Missing", description: "Please enter Client Name before generating PDF." });
            return;
        }

        setIsGeneratingPdf(true);
        try {
            const doc = new jsPDF();
            const pageWidth = doc.internal.pageSize.getWidth();
            const margin = 20;

            // 1. Header Protocol
            doc.setFillColor(22, 27, 34);
            doc.rect(0, 0, pageWidth, 50, 'F');
            
            // Business Logo
            if (businessDetails.logo) {
                try {
                    doc.addImage(businessDetails.logo, 'JPEG', margin, 10, 30, 30);
                } catch (e) { console.error("Service book PDF logo error:", e); }
            }

            doc.setTextColor(255, 255, 255);
            doc.setFontSize(22);
            doc.setFont('helvetica', 'bold');
            doc.text("SUPREME HUB", pageWidth - margin, 20, { align: 'right' });
            
            doc.setFontSize(14);
            doc.text(businessDetails.name || "OFFICIAL STUDIO", pageWidth - margin, 30, { align: 'right' });
            
            doc.setFontSize(8);
            doc.setTextColor(150, 150, 150);
            doc.text("AUTHORIZED MASTER NODE ✓", pageWidth - margin, 38, { align: 'right' });
            doc.text(`Generated: ${new Date().toLocaleString()}`, pageWidth - margin, 44, { align: 'right' });

            // 2. Customer Identity Section
            doc.setTextColor(0, 0, 0);
            doc.setFontSize(14);
            doc.text("CUSTOMER IDENTITY", margin, 65);
            doc.setDrawColor(233, 30, 99); // Pink Accent
            doc.setLineWidth(1);
            doc.line(margin, 68, margin + 50, 68);

            const identityData = [
                ["ID", clientIdentity.id, "MOBILE", `+91 ${clientIdentity.mobile}`],
                ["NAME", clientIdentity.name, "AGE / GEN", `${clientIdentity.age || 'N/A'} / ${clientIdentity.gender}`],
                ["LOCATION", clientIdentity.address || 'Direct Hub', "", ""]
            ];

            autoTable(doc, {
                startY: 75,
                body: identityData,
                theme: 'plain',
                styles: { fontSize: 10, cellPadding: 2, font: 'helvetica' },
                columnStyles: {
                    0: { fontStyle: 'bold', textColor: [100, 100, 100], width: 40 },
                    2: { fontStyle: 'bold', textColor: [100, 100, 100], width: 40 },
                }
            });

            // 3. Session Matrix Table
            doc.setFontSize(14);
            doc.text("SESSION MATRIX", margin, (doc as any).lastAutoTable.finalY + 20);
            doc.line(margin, (doc as any).lastAutoTable.finalY + 23, margin + 45, (doc as any).lastAutoTable.finalY + 23);

            const tableRows = sessions.map(s => [
                s.sessionNo,
                s.date,
                s.serviceType,
                `INR ${Number(s.amount).toLocaleString()}`,
                `INR ${Number(s.paidAmount).toLocaleString()}`,
                s.paymentMode
            ]);

            autoTable(doc, {
                startY: (doc as any).lastAutoTable.finalY + 30,
                head: [['#', 'DATE', 'SERVICE NODE', 'TOTAL', 'PAID', 'MODE']],
                body: tableRows,
                headStyles: { fillColor: [22, 27, 34], textColor: [255, 255, 255], fontStyle: 'bold' },
                alternateRowStyles: { fillColor: [245, 245, 245] },
                styles: { fontSize: 9 }
            });

            // 4. Financial Summary
            const finalY = (doc as any).lastAutoTable.finalY + 10;
            doc.setFillColor(240, 240, 240);
            doc.rect(pageWidth - 80, finalY, 65, 30, 'F');
            doc.setFontSize(9);
            doc.setTextColor(100, 100, 100);
            doc.text(`Subtotal:`, pageWidth - 75, finalY + 10);
            doc.text(`Net Paid:`, pageWidth - 75, finalY + 18);
            doc.setTextColor(233, 30, 99);
            doc.setFont('helvetica', 'bold');
            doc.text(`INR ${financialSummary.total.toLocaleString()}`, pageWidth - 20, finalY + 10, { align: 'right' });
            doc.text(`INR ${financialSummary.paid.toLocaleString()}`, pageWidth - 20, finalY + 18, { align: 'right' });
            
            doc.setTextColor(0, 0, 0);
            doc.setFontSize(12);
            doc.text(`BALANCE DUE: INR ${financialSummary.remaining.toLocaleString()}`, pageWidth - 20, finalY + 26, { align: 'right' });

            // 5. Visual Record
            doc.addPage();
            doc.setFontSize(14);
            doc.text("VISUAL AUDIT LOG", margin, 20);
            doc.line(margin, 23, margin + 50, 23);

            let visualY = 35;
            for (const session of sessions) {
                if (session.beforePhoto || session.afterPhoto) {
                    doc.setFontSize(10);
                    doc.text(`Session 0${session.sessionNo} Visual Nodes:`, margin, visualY);
                    
                    if (session.beforePhoto) {
                        try {
                            doc.addImage(session.beforePhoto, 'JPEG', margin, visualY + 5, 80, 60);
                            doc.text("BEFORE SIGNAL", margin, visualY + 70);
                        } catch (e) { console.error("Service book PDF beforePhoto error:", e); }
                    }
                    if (session.afterPhoto) {
                        try {
                            doc.addImage(session.afterPhoto, 'JPEG', margin + 90, visualY + 5, 80, 60);
                            doc.text("AFTER SIGNAL", margin + 90, visualY + 70);
                        } catch (e) { console.error("Service book PDF afterPhoto error:", e); }
                    }
                    visualY += 85;
                    if (visualY > 220) { doc.addPage(); visualY = 30; }
                }
            }

            // 6. Signatures
            const sigY = 240;
            doc.line(margin, sigY, margin + 60, sigY);
            doc.line(pageWidth - margin - 60, sigY, pageWidth - margin, sigY);
            doc.setFontSize(8);
            doc.text("CLIENT MARK", margin + 30, sigY + 5, { align: 'center' });
            doc.text("MASTER SEAL", pageWidth - margin - 30, sigY + 5, { align: 'center' });

            if (clientCanvasRef.current) {
                try {
                    const clientSig = clientCanvasRef.current.toDataURL('image/png');
                    doc.addImage(clientSig, 'PNG', margin + 5, sigY - 40, 50, 35);
                } catch (e) { console.error("Service book PDF clientSig error:", e); }
            }
            if (masterCanvasRef.current) {
                try {
                    const masterSig = masterCanvasRef.current.toDataURL('image/png');
                    doc.addImage(masterSig, 'PNG', pageWidth - margin - 55, sigY - 40, 50, 35);
                } catch (e) { console.error("Service book PDF masterSig error:", e); }
            }

            // Footer
            doc.setTextColor(150, 150, 150);
            doc.text("The Supreme Infrastructure • Universal Protocol", pageWidth / 2, 285, { align: 'center' });
            doc.text(`Doc ID: ${clientIdentity.id}-${Date.now()}`, margin, 285);

            const pdfBlob = doc.output('blob');
            const url = URL.createObjectURL(pdfBlob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `SUPREME_LOG_${clientIdentity.name.replace(/\s+/g, '_')}.pdf`;
            link.click();

            toast({ title: "PDF Generated Successfully ✓", description: "Dossier saved to local node." });
        } catch (err) {
            console.error("Service book PDF generation error:", err);
            toast({ variant: 'destructive', title: "PDF Engine Failed", description: "Signal interrupted during rendering." });
        } finally {
            setIsGeneratingPdf(false);
        }
    };

    // --- WHATSAPP FLOW ENGINE ---
    const handleWhatsAppFlow = (sendPdf: boolean = false) => {
        if (!clientIdentity.mobile || clientIdentity.mobile.length < 10) {
            toast({ variant: 'destructive', title: "Signal Lost", description: "WhatsApp number required for transmission." });
            return;
        }

        if (sendPdf) {
            generateProfessionalPDF();
            toast({ title: "PDF Ready", description: "Please attach the downloaded PDF in WhatsApp." });
        }

        const cleanMobile = clientIdentity.mobile.replace(/\D/g, '');
        const whatsappNumber = cleanMobile.startsWith('91') ? cleanMobile : `91${cleanMobile}`;
        
        const message = `🚩 *${(businessDetails.name || 'SUPREME STUDIO').toUpperCase()}* 🚩\n\nHello *${clientIdentity.name}*,\n\nYour session record is ready. 🔱\n\n📄 *Service:* ${sessions[0].serviceType}\n💰 *Total:* ₹${financialSummary.total.toLocaleString()}\n✅ *Paid:* ₹${financialSummary.paid.toLocaleString()}\n🔴 *Remaining:* ₹${financialSummary.remaining.toLocaleString()}\n\n*View Full History:* ${window.location.origin}\n\nThank you for choosing us!`;
        
        window.open(`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`, '_blank');
        setIsShareDialogOpen(false);
    };

    return (
        <div className="h-full bg-slate-50 dark:bg-[#050505] transition-all duration-500 overflow-x-hidden flex flex-col font-sans relative">
            <ScrollArea className="flex-1">
                <div className="p-4 sm:p-10 max-w-5xl mx-auto space-y-12 pb-60">
                    
                    {/* Header Nav */}
                    <div className="flex items-center justify-between gap-3 animate-in fade-in slide-in-from-left duration-500">
                        <div className="flex items-center gap-4">
                            <Button variant="ghost" size="icon" onClick={() => setHomeScreen('Home')} className="h-10 w-10 sm:h-12 sm:w-12 rounded-2xl bg-white dark:bg-[#161b22] shadow-md border-[3px] border-black hover:bg-black hover:text-white transition-all">
                                <ArrowLeft className="w-5 h-5 sm:w-6 h-6" />
                            </Button>
                            <h1 className="text-xs sm:text-lg font-black italic uppercase tracking-tighter text-[#e91e63]">Digital Service History</h1>
                        </div>
                        <Badge className="bg-emerald-600/10 text-emerald-600 border-none font-black text-[8px] sm:text-xs px-4 h-6 rounded-lg animate-pulse uppercase">V15.0 SYNCED</Badge>
                    </div>

                    {/* 🔱 SUPREME STUDIO BANNER 🔱 */}
                    <Card className="bg-[#161b22] border-[6px] border-black rounded-[2.5rem] overflow-hidden shadow-[0_20px_60px_-10px_rgba(0,0,0,0.8)] relative group border-b-[20px] sm:border-b-[30px] border-black animate-in zoom-in-95 duration-700">
                        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-10"></div>
                        <div className="p-8 sm:p-14 flex flex-col md:flex-row items-center gap-8 relative z-10">
                            <div className="relative shrink-0">
                                <div className="absolute -inset-4 bg-blue-500 blur-2xl opacity-20 rounded-full animate-pulse"></div>
                                <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-[2rem] bg-gradient-to-br from-blue-600 to-indigo-600 p-1 flex items-center justify-center shadow-2xl border-[4px] border-white relative overflow-hidden group">
                                    <Image src={businessDetails.logo || dukaangoLogo} alt="Logo" fill className="object-contain p-2 group-hover:scale-110 transition-transform duration-700" unoptimized />
                                </div>
                            </div>
                            <div className="flex-1 text-center md:text-left space-y-4 overflow-hidden">
                                <div className="space-y-1">
                                    <div className="flex items-center justify-center md:justify-start gap-4">
                                        <h2 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter text-white drop-shadow-lg truncate">{businessDetails.name || 'SUPREME HUB'}</h2>
                                        <BadgeCheck className="w-6 h-6 sm:w-8 sm:h-8 text-blue-500 fill-current shadow-xl" />
                                    </div>
                                    <div className="flex flex-col sm:flex-row items-center justify-center md:justify-start gap-4 sm:gap-10 pt-2">
                                        <p className="text-[9px] sm:text-xs font-black text-[#FF8C00] uppercase tracking-[0.4em] flex items-center gap-2">
                                            <Smartphone className="w-4 h-4" /> {businessDetails.phone || '+91 91XXXXXXX'}
                                        </p>
                                        <p className="text-[9px] sm:text-xs font-bold text-gray-400 uppercase tracking-[0.2em] flex items-center gap-2 truncate max-w-[250px]">
                                            <MapPin className="w-4 h-4 text-blue-500" /> {businessDetails.city || 'GLOBAL HUB'}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex flex-wrap items-center justify-center md:justify-start gap-3">
                                    <Badge className="bg-white/10 text-gray-300 border-none font-black text-[8px] px-4 h-6 uppercase tracking-widest">{businessDetails.email || 'SYSTEM_NODE_01'}</Badge>
                                    <Badge className="bg-emerald-600/10 text-emerald-500 border-none font-black text-[8px] px-4 h-6 uppercase tracking-widest">AUTHORIZED MASTER ✓</Badge>
                                </div>
                            </div>
                        </div>
                    </Card>

                    {/* 🔱 1. IDENTITY HUB 🔱 */}
                    <Card className="bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[3rem] shadow-2xl overflow-hidden border-b-[20px] border-black animate-in slide-in-from-bottom-6 duration-700">
                        <CardHeader className="bg-[#e91e63] p-6 sm:p-8 text-white flex flex-row items-center gap-5 border-b-[6px] border-black relative overflow-hidden">
                            <div className="absolute top-0 right-0 p-10 opacity-10 rotate-12"><User className="w-32 h-32" /></div>
                            <div className="p-3 bg-white/20 rounded-2xl shadow-xl backdrop-blur-md border-2 border-white/30"><User className="w-8 h-8 sm:w-10 sm:h-10 text-white" /></div>
                            <CardTitle className="text-2xl sm:text-4xl font-black italic uppercase tracking-tighter text-white drop-shadow-md">1. IDENTITY HUB</CardTitle>
                        </CardHeader>
                        <CardContent className="p-8 sm:p-14 space-y-12 bg-white dark:bg-transparent text-left">
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-[0.4em] ml-2">SIGNAL HISTORY (MOBILE)*</Label>
                                    <Badge className="bg-black/5 text-gray-400 border-none font-black text-[8px]">ID: {clientIdentity.id}</Badge>
                                </div>
                                <div className="relative group">
                                    <Search className="absolute left-6 top-1/2 -translate-y-1/2 w-6 h-6 text-gray-400 group-focus-within:text-[#e91e63] transition-colors" />
                                    <Input 
                                        placeholder="91XXXXXXXX" 
                                        value={clientIdentity.mobile}
                                        onChange={e => setClientIdentity({...clientIdentity, mobile: e.target.value})}
                                        className="h-16 sm:h-20 bg-[#f8f9fa] dark:bg-black/40 border-4 border-black rounded-3xl font-black text-xl sm:text-3xl tracking-[0.3em] px-16 shadow-inner focus-visible:ring-[#e91e63]" 
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                                <div className="lg:col-span-6 space-y-3">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-[0.3em] ml-2">FULL LEGAL NAME*</Label>
                                    <Input 
                                        placeholder="CLIENT NAME" 
                                        value={clientIdentity.name}
                                        onChange={e => setClientIdentity({...clientIdentity, name: e.target.value.toUpperCase()})}
                                        className="h-14 bg-[#f8f9fa] dark:bg-black/20 border-4 border-black rounded-2xl font-black italic uppercase text-lg px-8 shadow-inner" 
                                    />
                                </div>
                                <div className="lg:col-span-3 space-y-3">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-[0.3em] ml-2">AGE</Label>
                                    <Input 
                                        placeholder="00" 
                                        value={clientIdentity.age}
                                        onChange={e => setClientIdentity({...clientIdentity, age: e.target.value})}
                                        className="h-14 bg-[#f8f9fa] dark:bg-black/20 border-4 border-black rounded-2xl font-black text-2xl text-center shadow-inner" 
                                    />
                                </div>
                                <div className="lg:col-span-3 space-y-3">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-[0.3em] ml-2">GENDER</Label>
                                    <Select value={clientIdentity.gender} onValueChange={v => setClientIdentity({...clientIdentity, gender: v})}>
                                        <SelectTrigger className="h-14 bg-[#f8f9fa] dark:bg-black/20 border-4 border-black rounded-2xl font-black uppercase text-xs italic shadow-inner">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent className="bg-white dark:bg-[#161b22] border-4 border-black">
                                            <SelectItem value="MALE" className="text-xs font-black">MALE</SelectItem>
                                            <SelectItem value="FEMALE" className="text-xs font-black">FEMALE</SelectItem>
                                            <SelectItem value="OTHER" className="text-xs font-black">OTHER</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            <div className="space-y-4">
                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-[0.4em] ml-2">LOCATION COORDINATES (ADDRESS)</Label>
                                <Input 
                                    placeholder="CITY / VILLAGE / AREA" 
                                    value={clientIdentity.address}
                                    onChange={e => setClientIdentity({...clientIdentity, address: e.target.value.toUpperCase()})}
                                    className="h-16 bg-[#f8f9fa] dark:bg-black/20 border-4 border-black rounded-[1.5rem] font-black italic text-sm uppercase px-8 shadow-inner" 
                                />
                            </div>
                        </CardContent>
                    </Card>

                    {/* 🔱 2. SESSION MATRIX HUB 🔱 */}
                    <div className="space-y-8 pt-6">
                        <div className="flex flex-col sm:flex-row items-center justify-between gap-6 px-2">
                            <div className="flex items-center gap-5">
                                <div className="p-4 bg-blue-600 rounded-2xl shadow-xl border-2 border-black transform rotate-[-3deg]"><Clock className="w-8 h-8 text-white" /></div>
                                <div>
                                    <h2 className="text-2xl sm:text-4xl font-black italic uppercase tracking-tighter leading-none text-foreground">2. Session Matrix</h2>
                                    <p className="text-[9px] font-bold text-gray-500 uppercase tracking-widest mt-2">Sequential Service Mapping</p>
                                </div>
                            </div>
                            <Button onClick={handleAddSession} className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white font-black uppercase h-16 px-10 rounded-2xl shadow-xl border-b-8 border-blue-900 active:border-b-0 transition-all">
                                <Plus className="mr-3 w-6 h-6" /> ADD NEXT SESSION
                            </Button>
                        </div>

                        {sessions.map((session, idx) => (
                            <Card key={session.id} className="bg-white dark:bg-[#161b22] border-[4px] border-black rounded-[3rem] overflow-hidden shadow-2xl border-b-[20px] relative group text-left">
                                <div className="absolute top-8 left-8 w-14 h-14 bg-black text-white rounded-2xl flex items-center justify-center font-black text-2xl italic border-4 border-blue-500 shadow-xl z-10 transform rotate-[-4deg] group-hover:rotate-0 transition-transform">{session.sessionNo}</div>
                                <div className="p-8 sm:p-14 space-y-12">
                                    <div className="flex justify-between items-center border-b-4 border-black/5 pb-4 ml-20">
                                        <h3 className="text-xl font-black italic uppercase text-blue-600 leading-none">Session Entry Protocol</h3>
                                        <div className="flex items-center gap-4">
                                            <Badge className="bg-black/10 text-gray-500 border-none font-black text-[9px] h-6 px-4 uppercase">ID: {session.id}</Badge>
                                            {idx > 0 && <Button variant="ghost" size="icon" className="text-red-500 hover:bg-red-500/10 rounded-xl" onClick={() => setSessions(sessions.filter(s => s.id !== session.id))}><Trash2 className="w-6 h-6"/></Button>}
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                                        <div className="space-y-2"><Label className="text-[10px] font-black uppercase">Date Node</Label><Input type="date" value={session.date} onChange={e => updateSession(session.id, 'date', e.target.value)} className="h-12 bg-black/5 border-2 border-black rounded-xl" /></div>
                                        <div className="space-y-2"><Label className="text-[10px] font-black uppercase">Neural Time</Label><Input value={session.time} onChange={e => updateSession(session.id, 'time', e.target.value)} className="h-12 bg-black/5 border-2 border-black rounded-xl" /></div>
                                        <div className="col-span-1 sm:col-span-2 space-y-2">
                                            <Label className="text-[10px] font-black uppercase text-blue-600">Service Identity (Edit Name)</Label>
                                            <Input value={session.serviceType} onChange={e => updateSession(session.id, 'serviceType', e.target.value.toUpperCase())} className="h-12 bg-blue-500/5 border-2 border-blue-500/20 rounded-xl font-black italic uppercase px-4 focus-visible:ring-2 focus-visible:ring-blue-500" />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 p-6 bg-black/5 rounded-3xl border-2 border-dashed border-black/10">
                                        <div className="space-y-3">
                                            <Label className="text-[10px] font-black uppercase text-emerald-600 tracking-widest ml-1">Total Magnitude (₹)*</Label>
                                            <div className="relative">
                                                <IndianRupee className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-emerald-600" />
                                                <Input type="number" value={session.amount} onChange={e => updateSession(session.id, 'amount', e.target.value)} className="h-14 bg-white dark:bg-black border-2 border-black rounded-xl font-black text-2xl text-emerald-600 text-center shadow-inner" placeholder="0" />
                                            </div>
                                        </div>
                                        <div className="space-y-3">
                                            <Label className="text-[10px] font-black uppercase text-blue-600 tracking-widest ml-1">Net Paid (₹)</Label>
                                            <div className="relative">
                                                <CheckCircle2 className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-blue-500" />
                                                <Input type="number" value={session.paidAmount} onChange={e => updateSession(session.id, 'paidAmount', e.target.value)} className="h-14 bg-white dark:bg-black border-2 border-black rounded-xl font-black text-2xl text-blue-600 text-center shadow-inner" placeholder="0" />
                                            </div>
                                        </div>
                                        <div className="space-y-3">
                                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Payment Mode</Label>
                                            <Select value={session.paymentMode} onValueChange={v => updateSession(session.id, 'paymentMode', v)}>
                                                <SelectTrigger className="h-14 bg-white dark:bg-black border-2 border-black rounded-xl font-black uppercase text-xs shadow-inner">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent className="bg-white dark:bg-[#161b22] border-4 border-black">
                                                    <SelectItem value="CASH" className="font-black text-[10px] uppercase">CASH NODE</SelectItem>
                                                    <SelectItem value="UPI" className="font-black text-[10px] uppercase">UPI SCAN</SelectItem>
                                                    <SelectItem value="CARD" className="font-black text-[10px] uppercase">CARD SWIPE</SelectItem>
                                                    <SelectItem value="ONLINE" className="font-black text-[10px] uppercase">ONLINE PAY</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                                        <div className="space-y-4">
                                            <Label className="text-[10px] font-black uppercase tracking-widest text-center block">Visual (Before)</Label>
                                            <div className="relative aspect-video rounded-[2.5rem] border-4 border-dashed border-black/10 bg-black/5 flex flex-col items-center justify-center cursor-pointer overflow-hidden group/img hover:border-blue-500 transition-all shadow-inner">
                                                {session.beforePhoto ? <Image src={session.beforePhoto} alt="B" fill className="object-cover" unoptimized /> : <Camera className="w-12 h-12 text-gray-300" />}
                                                <input type="file" className="absolute inset-0 opacity-0 cursor-pointer" accept="image/*" onChange={e => handlePhotoUpload(session.sessionNo, 'before', e)} />
                                            </div>
                                        </div>
                                        <div className="space-y-4">
                                            <Label className="text-[10px] font-black uppercase tracking-widest text-center block">Result Visual (After)</Label>
                                            <div className="relative aspect-video rounded-[2.5rem] border-4 border-dashed border-black/10 bg-black/5 flex flex-col items-center justify-center cursor-pointer overflow-hidden group/img hover:border-emerald-500 transition-all shadow-inner">
                                                {session.afterPhoto ? <Image src={session.afterPhoto} alt="A" fill className="object-cover" unoptimized /> : <ImageIcon className="w-12 h-12 text-gray-300" />}
                                                <input type="file" className="absolute inset-0 opacity-0 cursor-pointer" accept="image/*" onChange={e => handlePhotoUpload(session.sessionNo, 'after', e)} />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                        <div className="space-y-2">
                                            <Label className="text-[9px] font-black uppercase text-gray-500 ml-1">Technical Spec Matrix</Label>
                                            <Textarea value={session.techSpecs} onChange={e => updateSession(session.id, 'techSpecs', e.target.value)} className="h-28 bg-black/5 border-2 border-black rounded-xl font-bold text-xs uppercase" placeholder="ENTER NEEDLE, INK, OR MACHINE NODE..." />
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-[9px] font-black uppercase text-gray-500 ml-1">Session Narrative (Notes)</Label>
                                            <Textarea value={session.observations} onChange={e => updateSession(session.id, 'observations', e.target.value)} className="h-28 bg-black/5 border-2 border-black rounded-xl font-bold text-xs italic" placeholder="ENTER PROGRESS UPDATES..." />
                                        </div>
                                    </div>
                                </div>
                            </Card>
                        ))}
                    </div>

                    {/* Section 3: Final Marks */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                        <Card className="bg-white dark:bg-[#161b22] border-[4px] border-black rounded-[3rem] p-10 border-b-[15px] border-t-[8px] border-t-pink-600 shadow-2xl relative">
                            <div className="absolute top-0 right-0 p-6 opacity-5"><SignatureIcon className="w-24 h-24 text-pink-600" /></div>
                            <div className="flex justify-between items-center mb-8 relative z-10">
                                <h4 className="text-xl font-black italic uppercase text-foreground">Client Mark</h4>
                                <Button variant="ghost" size="icon" className="h-10 w-10 bg-black/5 rounded-xl hover:bg-red-500 hover:text-white" onClick={() => setClientSignPaths([])}><Eraser className="w-5 h-5"/></Button>
                            </div>
                            <canvas 
                                ref={clientCanvasRef}
                                onMouseDown={(e) => startDrawing(e, 'client')}
                                onMouseMove={(e) => draw(e, 'client')}
                                onMouseUp={() => stopDrawing('client')}
                                onMouseLeave={() => stopDrawing('client')}
                                onTouchStart={(e) => startDrawing(e, 'client')}
                                onTouchMove={(e) => draw(e, 'client')}
                                onTouchEnd={() => stopDrawing('client')}
                                className="w-full h-56 bg-gray-50 dark:bg-black/20 rounded-[2rem] border-4 border-black/5 cursor-crosshair shadow-inner relative z-10" 
                            />
                        </Card>

                        <Card className="bg-white dark:bg-[#161b22] border-[4px] border-black rounded-[3rem] p-10 border-b-[15px] border-t-[8px] border-t-blue-600 shadow-2xl relative">
                            <div className="absolute top-0 right-0 p-6 opacity-5"><ShieldCheck className="w-24 h-24 text-blue-600" /></div>
                            <div className="flex justify-between items-center mb-8 relative z-10">
                                <h4 className="text-xl font-black italic uppercase text-foreground">Master Seal</h4>
                                <Button variant="ghost" size="icon" className="h-10 w-10 bg-black/5 rounded-xl hover:bg-red-500 hover:text-white" onClick={() => setMasterSignPaths([])}><Eraser className="w-5 h-5"/></Button>
                            </div>
                            <canvas 
                                ref={masterCanvasRef}
                                onMouseDown={(e) => startDrawing(e, 'master')}
                                onMouseMove={(e) => draw(e, 'master')}
                                onMouseUp={() => stopDrawing('master')}
                                onMouseLeave={() => stopDrawing('master')}
                                onTouchStart={(e) => startDrawing(e, 'master')}
                                onTouchMove={(e) => draw(e, 'master')}
                                onTouchEnd={() => stopDrawing('master')}
                                className="w-full h-56 bg-gray-50 dark:bg-black/20 rounded-[2rem] border-4 border-black/5 cursor-crosshair shadow-inner relative z-10" 
                            />
                        </Card>
                    </div>

                    <div className="text-center opacity-30 pt-16">
                        <p className="text-[12px] font-black uppercase tracking-[1em] italic text-gray-500">The Supreme Infrastructure • Universal Protocol</p>
                    </div>
                </div>
            </ScrollArea>

            {/* 🔱 NEURAL ACTION BAR 🔱 */}
            <div className="fixed bottom-0 left-0 right-0 z-[1000] p-4 sm:p-6 bg-white/80 dark:bg-black/80 backdrop-blur-xl border-t-[6px] border-black shadow-[0_-20px_50px_rgba(0,0,0,0.4)] animate-in slide-in-from-bottom duration-700">
                <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center gap-4 sm:gap-8">
                    <div className="flex-1 flex gap-4 w-full">
                        <Button 
                            onClick={() => setIsShareDialogOpen(true)}
                            className="flex-1 h-16 sm:h-20 bg-[#25D366] hover:bg-green-600 text-white font-black uppercase text-xs sm:text-base rounded-2xl shadow-xl border-b-[8px] border-green-950 active:border-b-0 active:translate-y-2 transition-all flex items-center justify-center gap-3 group"
                        >
                            <MessageCircle className="w-6 h-6 sm:w-8 sm:h-8 group-hover:scale-110 transition-transform" />
                            WHATSAPP SEND
                        </Button>
                        <Button 
                            onClick={generateProfessionalPDF}
                            disabled={isGeneratingPdf}
                            className="flex-1 h-16 sm:h-20 border-[4px] border-black bg-white dark:bg-[#161b22] text-foreground font-black uppercase text-xs sm:text-base rounded-2xl shadow-xl active:scale-95 transition-all flex items-center justify-center gap-3 border-b-[8px]"
                        >
                            {isGeneratingPdf ? <Loader2 className="animate-spin w-6 h-6" /> : <FileDown className="w-6 h-6 sm:w-8 sm:h-8" />}
                            SAVE PDF
                        </Button>
                    </div>
                    <Button 
                        onClick={() => { setIsSaving(true); setTimeout(() => { setIsSaving(false); toast({title: "Archives Updated ✓"}); }, 1500); }}
                        disabled={isSaving}
                        className="w-full sm:w-auto sm:px-16 h-16 sm:h-20 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-xs sm:text-base rounded-2xl shadow-xl border-b-[8px] border-blue-950 active:border-b-0 active:translate-y-2 transition-all flex items-center justify-center gap-3 group"
                    >
                        {isSaving ? <Loader2 className="animate-spin w-6 h-6" /> : <Save className="w-6 h-6 sm:w-8 sm:h-8 group-hover:rotate-12 transition-transform" />}
                        ARCHIVE MISSION
                    </Button>
                </div>
            </div>

            {/* WhatsApp Share Confirmation Dialog */}
            <Dialog open={isShareDialogOpen} onOpenChange={setIsShareDialogOpen}>
                <DialogContent className="bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[3rem] p-0 overflow-hidden shadow-2xl m-2">
                    <DialogHeader className="p-8 bg-[#25D366] text-white border-b-8 border-green-900">
                        <DialogTitle className="text-2xl font-black italic uppercase tracking-tighter">Broadcast Protocol</DialogTitle>
                        <DialogDescription className="text-green-100 font-bold uppercase text-[9px] tracking-widest mt-1">Reviewing Session Magnitude before Send</DialogDescription>
                    </DialogHeader>
                    <div className="p-8 sm:p-10 space-y-8">
                        <div className="p-6 bg-black/5 dark:bg-white/5 rounded-[2rem] border-2 border-black/10 space-y-4 text-left">
                            <div className="flex justify-between items-center"><span className="text-[10px] font-black text-gray-500 uppercase">Customer Node</span><span className="text-sm font-black italic">{clientIdentity.name || 'GUEST'}</span></div>
                            <div className="flex justify-between items-center"><span className="text-[10px] font-black text-gray-500 uppercase">Signal Mobile</span><span className="text-sm font-black italic">{clientIdentity.mobile || 'NO SIGNAL'}</span></div>
                            <div className="h-[2px] w-full bg-black/5"></div>
                            <div className="flex justify-between items-center"><span className="text-[10px] font-black text-gray-500 uppercase">Session Magnitude</span><span className="text-lg font-black text-blue-600 italic">₹{financialSummary.total.toLocaleString()}</span></div>
                            <div className="flex justify-between items-center"><span className="text-[10px] font-black text-emerald-600 uppercase">Net Paid</span><span className="text-lg font-black text-emerald-600 italic">₹{financialSummary.paid.toLocaleString()}</span></div>
                            <div className="flex justify-between items-center"><span className="text-[10px] font-black text-red-500 uppercase">Remaining Due</span><span className="text-xl font-black text-red-600 italic">₹{financialSummary.remaining.toLocaleString()}</span></div>
                        </div>

                        <div className="flex flex-col gap-4">
                            <Button onClick={() => handleWhatsAppFlow(false)} className="w-full h-16 bg-blue-600 text-white font-black uppercase text-[10px] rounded-xl shadow-xl border-b-6 border-blue-900 active:border-b-0 flex items-center justify-center">
                                <MessageSquare className="w-5 h-5 mr-3" /> SEND SESSION SUMMARY
                            </Button>
                            <Button onClick={() => handleWhatsAppFlow(true)} variant="outline" className="w-full h-16 border-4 border-black bg-white dark:bg-black font-black uppercase text-[10px] rounded-xl shadow-xl active:scale-95 transition-all flex items-center justify-center">
                                <FileText className="w-5 h-5 mr-3 text-red-500" /> SEND PDF DOCUMENT
                            </Button>
                        </div>
                    </div>
                    <DialogFooter className="p-6 bg-black">
                        <DialogClose asChild><Button variant="ghost" className="w-full text-gray-500 font-black uppercase text-[10px]">ABORT MISSION</Button></DialogClose>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

        </div>
    );

    function handleAddSession() {
        const nextNo = sessions.length + 1;
        const newSession: SessionLog = {
            id: `SES-${Math.floor(100000 + Math.random() * 900000)}`,
            sessionNo: nextNo,
            date: new Date().toISOString().split('T')[0],
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            serviceType: sessions[sessions.length - 1]?.serviceType || 'TATTOO REMOVAL',
            beforePhoto: null,
            afterPhoto: null,
            amount: '0',
            paidAmount: '0',
            paymentMode: 'CASH',
            techSpecs: '',
            observations: '',
            artistName: ''
        };
        setSessions([...sessions, newSession]);
        toast({ title: `Session ${nextNo} Protocol Initialized` });
    }
}
