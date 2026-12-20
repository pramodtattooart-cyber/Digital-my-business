
'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { 
    Save, 
    User, 
    Edit, 
    Upload, 
    X, 
    Trash2, 
    Eraser, 
    Plus, 
    Calendar, 
    Clock, 
    IndianRupee, 
    ImageIcon, 
    Zap, 
    History,
    CheckCircle2,
    ShieldCheck,
    Share2,
    Signature as SignatureIcon,
    Camera,
    Layers,
    Cpu,
    Target,
    Settings,
    ChevronRight,
    ArrowLeft
} from 'lucide-react';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type Path = {
  points: { x: number; y: number }[];
  color: string;
  lineWidth: number;
};

type SessionEntry = {
    id: string;
    sessionNo: number;
    date: string;
    time: string;
    amount: string;
    serviceType: string;
    beforePhoto: string | null;
    afterPhoto: string | null;
    techSpecs: string;
    notes: string;
};

const serviceSectors = [
    { id: 'tattoo', label: 'Tattoo & Art', color: 'bg-orange-500' },
    { id: 'laser', label: 'Laser & Removal', color: 'bg-red-500' },
    { id: 'medical', label: 'Medical / Clinic', color: 'bg-blue-600' },
    { id: 'salon', label: 'Beauty & Salon', color: 'bg-pink-600' },
];

export default function ConsultationPage() {
  const { toast } = useToast();
  
  // Master Category State
  const [sector, setSector] = useState('tattoo');

  // Client Identity
  const [clientData, setClientData] = useState({
    name: '',
    mobile: '',
    address: '',
    medicalHistory: '',
    practitioner: '',
    agreement: 'I, the undersigned, acknowledge that I have voluntarily requested the service from the master node. I confirm that all details provided are true and correct. I accept responsibility for any and all aftercare protocols.',
  });

  // Sessions History - Advanced Flow
  const [sessions, setSessions] = useState<SessionEntry[]>([
    {
        id: '1',
        sessionNo: 1,
        date: new Date().toISOString().split('T')[0],
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        amount: '',
        serviceType: 'Initial Consultation',
        beforePhoto: null,
        afterPhoto: null,
        techSpecs: '',
        notes: ''
    }
  ]);

  const clientSignatureCanvasRef = useRef<HTMLCanvasElement>(null);
  const practitionerSignatureCanvasRef = useRef<HTMLCanvasElement>(null);

  const [isClientDrawing, setIsClientDrawing] = useState(false);
  const [clientSignaturePaths, setClientSignaturePaths] = useState<Path[]>([]);
  const [isPractitionerDrawing, setIsPractitionerDrawing] = useState(false);
  const [practitionerSignaturePaths, setPractitionerSignaturePaths] = useState<Path[]>([]);

  // --- SESSION LOGIC ---
  const addSession = () => {
    const nextNo = sessions.length + 1;
    const newSession: SessionEntry = {
        id: Math.random().toString(36).substr(2, 9),
        sessionNo: nextNo,
        date: new Date().toISOString().split('T')[0],
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        amount: '',
        serviceType: sector === 'laser' ? 'Laser Session' : sector === 'medical' ? 'Check-up' : 'Service Session',
        beforePhoto: null,
        afterPhoto: null,
        techSpecs: '',
        notes: ''
    };
    setSessions([...sessions, newSession]);
    toast({ title: `Session ${nextNo} Protocol Initialized ✓` });
  };

  const updateSession = (id: string, field: keyof SessionEntry, value: any) => {
    setSessions(prev => prev.map(s => s.id === id ? { ...s, [field]: value } : s));
  };

  const handleSessionPhoto = (sessionId: string, type: 'before' | 'after', e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
          const reader = new FileReader();
          reader.onloadend = () => {
              updateSession(sessionId, type === 'before' ? 'beforePhoto' : 'afterPhoto', reader.result as string);
          };
          reader.readAsDataURL(file);
      }
  };

  // --- SIGNATURE LOGIC ---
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

  useEffect(() => { setupCanvas(clientSignatureCanvasRef, clientSignaturePaths); }, [clientSignaturePaths]);
  useEffect(() => { setupCanvas(practitionerSignatureCanvasRef, practitionerSignaturePaths); }, [practitionerSignaturePaths]);
  
  const startDrawing = (event: any, pad: 'client' | 'practitioner') => {
    const canvasRef = pad === 'client' ? clientSignatureCanvasRef : practitionerSignatureCanvasRef;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const pos = event.touches ? event.touches[0] : event;
    const x = pos.clientX - rect.left;
    const y = pos.clientY - rect.top;
    const newPath: Path = { points: [{ x, y }], color: '#000000', lineWidth: 3 };
    if (pad === 'client') { setIsClientDrawing(true); setClientSignaturePaths(prev => [...prev, newPath]); }
    else { setIsPractitionerDrawing(true); setPractitionerSignaturePaths(prev => [...prev, newPath]); }
  };

  const draw = (event: any, pad: 'client' | 'practitioner') => {
    const isDrawing = pad === 'client' ? isClientDrawing : isPractitionerDrawing;
    if (!isDrawing) return;
    const canvasRef = pad === 'client' ? clientSignatureCanvasRef : practitionerSignatureCanvasRef;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const pos = event.touches ? event.touches[0] : event;
    const x = pos.clientX - rect.left;
    const y = pos.clientY - rect.top;
    const setPaths = pad === 'client' ? setClientSignaturePaths : setPractitionerSignaturePaths;
    setPaths(prev => {
        const newPaths = [...prev];
        newPaths[newPaths.length - 1].points.push({ x, y });
        return newPaths;
    });
  };

  const stopDrawing = (pad: 'client' | 'practitioner') => {
    if (pad === 'client') setIsClientDrawing(false);
    else setIsPractitionerDrawing(false);
  };

  const handleSave = () => {
    if (!clientData.name || !clientData.mobile) {
        toast({ variant: 'destructive', title: 'Identity Required', description: 'Enter client name and mobile signal.' });
        return;
    }
    toast({ title: 'Full Consultation Ledger Archived ✅' });
    console.log({ 
        sector,
        clientData, 
        sessions, 
        clientSign: clientSignatureCanvasRef.current?.toDataURL(), 
        masterSign: practitionerSignatureCanvasRef.current?.toDataURL() 
    });
  };

  return (
    <div className="h-full bg-slate-50 dark:bg-[#0d1117] transition-all duration-500 overflow-hidden flex flex-col font-sans">
      <ScrollArea className="flex-1">
        <div className="p-4 sm:p-10 max-w-5xl mx-auto space-y-10 pb-40">
          
          {/* --- TOP HUB HEADER --- */}
          <div className="relative overflow-hidden rounded-[3rem] bg-gradient-to-r from-blue-600 to-indigo-700 p-1 shadow-2xl">
            <div className="bg-white dark:bg-[#161b22] rounded-[2.8rem] p-6 sm:p-10 flex flex-col lg:flex-row items-center justify-between gap-8 relative overflow-hidden">
                <div className="absolute top-0 right-0 p-8 opacity-5"><Zap className="w-48 h-48 text-blue-500" /></div>
                <div className="flex items-center gap-6 relative z-10">
                    <div className="p-5 bg-blue-600 rounded-[2rem] shadow-xl transform rotate-[-3deg]"><Cpu className="w-12 h-12 text-white" /></div>
                    <div className="text-center lg:text-left">
                        <h1 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter text-foreground leading-none">Consultation Hub</h1>
                        <p className="text-blue-500 font-bold uppercase tracking-[0.3em] text-[8px] sm:text-xs mt-2 italic">Supreme Service Management V20.0</p>
                    </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-4 relative z-10 w-full lg:w-auto">
                    <Select value={sector} onValueChange={setSector}>
                        <SelectTrigger className="h-14 sm:w-64 bg-black/5 dark:bg-white/5 border-2 border-black rounded-2xl font-black uppercase text-xs">
                            <SelectValue placeholder="CHOOSE SECTOR" />
                        </SelectTrigger>
                        <SelectContent className="bg-white dark:bg-[#161b22] border-4 border-black">
                            {serviceSectors.map(s => (
                                <SelectItem key={s.id} value={s.id} className="font-black uppercase text-[10px]">{s.label}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <Button onClick={handleSave} className="h-14 px-8 bg-black text-white hover:bg-gray-900 font-black uppercase rounded-2xl shadow-xl border-b-8 border-gray-700 active:border-b-0 transition-all">
                        <Save className="mr-2 w-5 h-5" /> ARCHIVE ALL
                    </Button>
                </div>
            </div>
          </div>

          {/* --- SECTION 1: CLIENT IDENTITY --- */}
          <Card className="bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[2.5rem] shadow-2xl overflow-hidden border-t-blue-500 border-b-[15px]">
            <CardHeader className="p-8 border-b-4 border-black/5 bg-black/[0.02] flex flex-row items-center gap-5">
                <div className="p-3 bg-blue-100 dark:bg-blue-900/30 rounded-xl"><User className="w-8 h-8 text-blue-600" /></div>
                <div>
                    <CardTitle className="text-2xl font-black italic uppercase tracking-tighter">Client Identity Hub</CardTitle>
                    <CardDescription className="text-[9px] font-bold text-gray-500 uppercase tracking-widest">Master Record Indexing</CardDescription>
                </div>
            </CardHeader>
            <CardContent className="p-8 sm:p-12 space-y-10">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-2">
                  <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Full Legal Name*</Label>
                  <Input value={clientData.name} onChange={e => setClientData({...clientData, name: e.target.value.toUpperCase()})} className="h-14 bg-black/5 border-none rounded-xl font-black italic text-lg uppercase px-6" placeholder="NAME" />
                </div>
                <div className="space-y-2">
                  <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Signal Line (Mobile)*</Label>
                  <Input value={clientData.mobile} onChange={e => setClientData({...clientData, mobile: e.target.value})} className="h-14 bg-black/5 border-none rounded-xl font-black text-lg tracking-[0.2em] px-6" placeholder="91XXXXXXXX" />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Background / Medical History</Label>
                <Textarea value={clientData.medicalHistory} onChange={e => setClientData({...clientData, medicalHistory: e.target.value})} className="min-h-[80px] bg-black/5 border-none rounded-2xl p-6 font-bold text-xs leading-relaxed italic" placeholder="Enter any specific historical nodes or conditions..." />
              </div>
            </CardContent>
          </Card>

          {/* --- SECTION 2: ADVANCED SESSION HUB --- */}
          <div className="space-y-8 pt-6">
              <div className="flex items-center justify-between px-2">
                  <div className="flex items-center gap-5">
                      <div className="p-4 bg-emerald-500 rounded-2xl shadow-xl"><History className="w-10 h-10 text-white" /></div>
                      <div>
                        <h2 className="text-2xl sm:text-4xl font-black italic uppercase tracking-tighter leading-none">Service Flow Matrix</h2>
                        <p className="text-[9px] font-bold text-gray-500 uppercase tracking-widest mt-2">Sequential Session Database</p>
                      </div>
                  </div>
                  <Button onClick={addSession} className="bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase rounded-2xl h-16 px-10 shadow-xl border-b-8 border-emerald-950 active:border-b-0 transition-all transform hover:scale-105">
                      <Plus className="mr-3 w-6 h-6" /> ADD NEXT SESSION
                  </Button>
              </div>

              {sessions.map((session, idx) => (
                  <Card key={session.id} className="bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[2.8rem] shadow-2xl overflow-hidden animate-in slide-in-from-bottom-5 duration-500 border-b-[20px] relative group">
                      <div className="absolute top-8 left-8 w-16 h-16 bg-black text-white rounded-[1.5rem] flex items-center justify-center font-black text-3xl italic border-4 border-emerald-500 shadow-2xl z-10 transform rotate-[-4deg] group-hover:rotate-0 transition-transform">{session.sessionNo}</div>
                      
                      <div className="p-8 sm:p-14 space-y-12">
                          <div className="flex justify-between items-center border-b-4 border-black/5 pb-4 ml-24">
                              <div className="space-y-1">
                                <h3 className="text-xl font-black italic uppercase text-emerald-600 leading-none">Session Entry Protocol</h3>
                                <p className="text-[8px] font-bold text-gray-400 uppercase tracking-widest">ID: {session.id}</p>
                              </div>
                              {idx > 0 && <Button variant="ghost" size="icon" className="text-red-500 hover:bg-red-500/10 rounded-xl" onClick={() => setSessions(sessions.filter(s => s.id !== session.id))}><Trash2 className="w-6 h-6"/></Button>}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                              <div className="space-y-2">
                                  <Label className="text-[9px] font-black uppercase text-gray-500 tracking-widest ml-1">Temporal Date</Label>
                                  <div className="relative">
                                    <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-blue-500" />
                                    <Input type="date" value={session.date} onChange={e => updateSession(session.id, 'date', e.target.value)} className="h-14 bg-black/5 border-none rounded-xl pl-12 font-black text-xs uppercase" />
                                  </div>
                              </div>
                              <div className="space-y-2">
                                  <Label className="text-[9px] font-black uppercase text-gray-500 tracking-widest ml-1">Neural Time</Label>
                                  <div className="relative">
                                    <Clock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-blue-500" />
                                    <Input value={session.time} onChange={e => updateSession(session.id, 'time', e.target.value)} className="h-14 bg-black/5 border-none rounded-xl pl-12 font-black text-xs uppercase" />
                                  </div>
                              </div>
                              <div className="col-span-1 sm:col-span-2 space-y-2">
                                  <Label className="text-[9px] font-black uppercase text-emerald-600 tracking-widest ml-1">Session Magnitude (₹ Price)*</Label>
                                  <div className="relative">
                                    <IndianRupee className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-emerald-600" />
                                    <Input type="number" value={session.amount} onChange={e => updateSession(session.id, 'amount', e.target.value)} className="h-14 bg-emerald-500/5 border-2 border-emerald-500/20 rounded-xl font-black text-2xl text-[#00c853] text-center shadow-inner" placeholder="0.00" />
                                  </div>
                              </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-10">
                              <div className="space-y-4">
                                  <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest block text-center">Baseline Visual (Before)</Label>
                                  <div className="relative aspect-video rounded-[2rem] border-4 border-dashed border-black/10 bg-black/5 flex flex-col items-center justify-center overflow-hidden group cursor-pointer hover:border-blue-500 transition-all shadow-inner">
                                      {session.beforePhoto ? (
                                          <Image src={session.beforePhoto} alt="Before" fill className="object-cover" unoptimized />
                                      ) : (
                                          <div className="flex flex-col items-center gap-4 text-gray-400 group-hover:text-blue-500 transition-colors">
                                            <Camera className="w-16 h-16" />
                                            <span className="text-[10px] font-black uppercase tracking-widest italic">CAPTURE INITIAL SIGNAL</span>
                                          </div>
                                      )}
                                      <input type="file" className="absolute inset-0 opacity-0 cursor-pointer" accept="image/*" onChange={e => handleSessionPhoto(session.id, 'before', e)} />
                                  </div>
                              </div>
                              <div className="space-y-4">
                                  <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest block text-center">Result Visual (After)</Label>
                                  <div className="relative aspect-video rounded-[2rem] border-4 border-dashed border-black/10 bg-black/5 flex flex-col items-center justify-center overflow-hidden group cursor-pointer hover:border-emerald-500 transition-all shadow-inner">
                                      {session.afterPhoto ? (
                                          <Image src={session.afterPhoto} alt="After" fill className="object-cover" unoptimized />
                                      ) : (
                                          <div className="flex flex-col items-center gap-4 text-gray-400 group-hover:text-emerald-500 transition-colors">
                                            <ImageIcon className="w-16 h-16" />
                                            <span className="text-[10px] font-black uppercase tracking-widest italic">CAPTURE RESULT SIGNAL</span>
                                          </div>
                                      )}
                                      <input type="file" className="absolute inset-0 opacity-0 cursor-pointer" accept="image/*" onChange={e => handleSessionPhoto(session.id, 'after', e)} />
                                  </div>
                              </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                             <div className="space-y-2">
                                <Label className="text-[9px] font-black uppercase text-purple-500 tracking-widest ml-1">Technical Spec Matrix (Machine / Settings)</Label>
                                <div className="relative">
                                    <Settings className="absolute left-4 top-4 w-4 h-4 text-purple-500" />
                                    <Textarea value={session.techSpecs} onChange={e => updateSession(session.id, 'techSpecs', e.target.value)} className="min-h-[100px] bg-purple-500/5 border-none rounded-2xl pl-12 p-6 font-bold text-xs uppercase" placeholder="Enter needle nodes, ink brands, or machine power..." />
                                </div>
                             </div>
                             <div className="space-y-2">
                                <Label className="text-[9px] font-black uppercase text-gray-500 tracking-widest ml-1">Session Narrative (Notes)</Label>
                                <div className="relative">
                                    <Edit className="absolute left-4 top-4 w-4 h-4 text-gray-400" />
                                    <Textarea value={session.notes} onChange={e => updateSession(session.id, 'notes', e.target.value)} className="min-h-[100px] bg-black/5 border-none rounded-2xl pl-12 p-6 font-bold text-xs italic" placeholder="Enter progress updates, client feedback, or healing details..." />
                                </div>
                             </div>
                          </div>
                      </div>
                  </Card>
              ))}
          </div>

          {/* --- SECTION 3: CONSENT & MARKS --- */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
              <Card className="bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[2.5rem] p-8 sm:p-12 space-y-8 shadow-2xl border-t-pink-500 relative">
                  <div className="absolute top-0 right-0 p-4 opacity-5"><SignatureIcon className="w-32 h-32 text-pink-500" /></div>
                  <div className="flex justify-between items-center relative z-10">
                    <h4 className="text-xl font-black italic uppercase flex items-center gap-4"><SignatureIcon className="text-pink-500 w-8 h-8" /> Client Mark</h4>
                    <Button variant="ghost" size="icon" className="rounded-full bg-black/5 h-10 w-10 hover:bg-red-500 hover:text-white" onClick={() => setClientSignaturePaths([])}><Eraser className="w-5 h-5"/></Button>
                  </div>
                  <canvas
                    ref={clientSignatureCanvasRef}
                    className="w-full h-56 bg-gray-50 rounded-[2rem] border-4 border-black/5 cursor-crosshair touch-none shadow-inner relative z-10"
                    onMouseDown={(e) => startDrawing(e, 'client')}
                    onMouseMove={(e) => draw(e, 'client')}
                    onMouseUp={() => stopDrawing('client')}
                    onMouseLeave={() => stopDrawing('client')}
                    onTouchStart={(e) => startDrawing(e, 'client')}
                    onTouchMove={(e) => draw(e, 'client')}
                    onTouchEnd={() => stopDrawing('client')}
                  />
                  <p className="text-[10px] font-black text-gray-400 uppercase text-center tracking-widest italic px-10 relative z-10">Authorized Client Identity Acknowledgment</p>
              </Card>

              <Card className="bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[2.5rem] p-8 sm:p-12 space-y-8 shadow-2xl border-t-emerald-500 relative">
                  <div className="absolute top-0 right-0 p-4 opacity-5"><ShieldCheck className="w-32 h-32 text-emerald-500" /></div>
                  <div className="flex justify-between items-center relative z-10">
                    <h4 className="text-xl font-black italic uppercase flex items-center gap-4"><ShieldCheck className="text-emerald-500 w-8 h-8" /> Master Seal</h4>
                    <Button variant="ghost" size="icon" className="rounded-full bg-black/5 h-10 w-10 hover:bg-red-500 hover:text-white" onClick={() => setPractitionerSignaturePaths([])}><Eraser className="w-5 h-5"/></Button>
                  </div>
                  <canvas
                    ref={practitionerSignatureCanvasRef}
                    className="w-full h-56 bg-gray-50 rounded-[2rem] border-4 border-black/5 cursor-crosshair touch-none shadow-inner relative z-10"
                    onMouseDown={(e) => startDrawing(e, 'master')}
                    onMouseMove={(e) => draw(e, 'master')}
                    onMouseUp={() => stopDrawing('master')}
                    onMouseLeave={() => stopDrawing('master')}
                    onTouchStart={(e) => startDrawing(e, 'master')}
                    onTouchMove={(e) => draw(e, 'master')}
                    onTouchEnd={() => stopDrawing('master')}
                  />
                   <div className="space-y-2 relative z-10">
                      <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest text-center block">Master Practitioner Identity</Label>
                      <Input name="practitioner" value={clientData.practitioner} onChange={e => setClientData({...clientData, practitioner: e.target.value.toUpperCase()})} className="h-12 bg-black/5 border-none rounded-xl font-black uppercase text-center text-blue-600 text-lg shadow-inner" placeholder="NAME" />
                  </div>
              </Card>
          </div>

          {/* --- FINAL ACTION BAR --- */}
          <div className="pt-10 flex flex-col sm:flex-row gap-6">
             <Button onClick={handleSave} className="flex-1 h-24 bg-[#00c853] hover:bg-green-600 text-white font-black uppercase text-xl sm:text-3xl rounded-[2.5rem] shadow-2xl border-b-[15px] border-green-950 active:translate-y-2 active:border-b-0 transition-all group overflow-hidden relative">
                <div className="absolute inset-0 bg-white/10 -translate-x-full group-hover:animate-[shimmer_3s_infinite] pointer-events-none"></div>
                <CheckCircle2 className="mr-4 w-10 h-10" /> ARCHIVE FULL DATA
             </Button>
             <Button variant="outline" className="h-24 px-12 border-4 border-black bg-white dark:bg-black rounded-[2.5rem] font-black uppercase text-lg italic shadow-xl flex flex-col justify-center gap-1 group transition-all hover:bg-black hover:text-white">
                <Share2 className="w-8 h-8 group-hover:scale-110 transition-transform" />
                <span className="text-[10px]">SYNC HUB</span>
             </Button>
          </div>

          <div className="text-center opacity-30 pt-16 border-t-4 border-black/5">
              <p className="text-[14px] font-black text-gray-700 dark:text-gray-400 uppercase tracking-[1em] italic">The Supreme Infrastructure • Universal Protocol</p>
          </div>

        </div>
      </ScrollArea>
    </div>
  );
}
