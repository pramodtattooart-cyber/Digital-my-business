'use client';
import { useState, useMemo, useRef, useEffect } from 'react';
import { Calendar } from '@/components/ui/calendar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { 
    Plus, 
    Calendar as CalendarIcon, 
    Clock, 
    User, 
    Smartphone, 
    MapPin, 
    Zap, 
    Upload, 
    Camera, 
    CheckCircle2, 
    X,
    ImageIcon,
    ArrowRight,
    Save,
    ChevronRight,
    ArrowLeft,
    Loader2
} from 'lucide-react';
import { format } from 'date-fns';
import { useAppState, type Appointment } from '@/context/app-state-provider';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import Image from 'next/image';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';

export default function CalendarPage() {
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());
  const { appointments, setAppointments, businessDetails } = useAppState();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingAppointment, setEditingAppointment] = useState<Appointment | null>(null);
  
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const dayAppointments = useMemo(() => {
    if (!selectedDate) return [];
    // 🔱 Safety guard against undefined filter 🔱
    return (appointments || []).filter(a => {
        const d = a.date instanceof Date ? a.date : new Date(a.date);
        return d.toDateString() === selectedDate.toDateString();
    });
  }, [selectedDate, appointments]);

  const openAddForm = () => {
    if (!selectedDate) return;
    setEditingAppointment({ 
        id: 0, 
        title: '', 
        date: selectedDate, 
        time: '', 
        notes: '', 
        mobile: '', 
        location: '', 
        photo: '',
        serviceType: 'Consultation',
        status: 'Pending'
    });
    setIsFormOpen(true);
  };

  const handleSave = () => {
    if (!editingAppointment || !editingAppointment.title) return;
    if (editingAppointment.id === 0) {
      setAppointments([...(appointments || []), { ...editingAppointment, id: Date.now() }]);
      toast({ title: "Appointment Indexed ✓" });
    } else {
      setAppointments((appointments || []).map(a => a.id === editingAppointment.id ? editingAppointment : a));
      toast({ title: "Signal Updated ✓" });
    }
    setIsFormOpen(false);
  };

  return (
    <div className="h-full bg-slate-50 dark:bg-[#0d1117] flex flex-col md:flex-row p-4 sm:p-8 gap-6 transition-all duration-500 overflow-hidden items-center md:items-start">
      <Card className="bg-card border-4 border-black rounded-[2rem] p-4 h-fit shadow-xl border-b-[10px] w-full max-w-sm">
        <Calendar mode="single" selected={selectedDate} onSelect={setSelectedDate} className="bg-transparent" />
      </Card>

      <div className="flex-1 w-full space-y-6">
        <div className="flex items-center justify-between border-b-4 border-black pb-4 text-left px-2">
            <div className="flex items-center gap-4">
                <div className="p-2.5 bg-blue-600 rounded-xl shadow-lg border-2 border-black"><CalendarIcon className="text-white w-6 h-6"/></div>
                <div>
                    <h2 className="text-xl sm:text-2xl font-black italic uppercase text-foreground leading-none">{selectedDate ? format(selectedDate, 'PPP') : 'Select Date'}</h2>
                    <p className="text-[8px] font-bold text-gray-500 uppercase tracking-widest mt-1">Daily Protocol Hub</p>
                </div>
            </div>
            <Button onClick={openAddForm} className="h-12 px-6 bg-black text-white font-black uppercase rounded-xl border-b-4 border-gray-700 active:border-b-0 text-[10px]">NEW SLOT</Button>
        </div>

        <ScrollArea className="h-[500px]">
            <div className="space-y-4 p-1">
                {dayAppointments.length > 0 ? dayAppointments.map(app => (
                    <Card key={app.id} className="bg-card border-[3px] border-black rounded-2xl p-4 flex items-center justify-between hover:border-blue-600 transition-all cursor-pointer border-b-[6px]" onClick={() => { setEditingAppointment(app); setIsFormOpen(true); }}>
                        <div className="flex items-center gap-4 overflow-hidden">
                            <Avatar className="h-12 w-12 rounded-xl border-2 border-black/10"><AvatarImage src={app.photo} className="object-cover" /><AvatarFallback className="bg-blue-600 text-white font-black">{app.title[0]}</AvatarFallback></Avatar>
                            <div className="overflow-hidden text-left">
                                <h4 className="font-black italic uppercase text-sm truncate">{app.title}</h4>
                                <div className="flex gap-2 mt-1">
                                    <Badge className="bg-blue-600 text-white border-none font-black text-[7px] px-2 h-4 uppercase">{app.time}</Badge>
                                    <span className="text-[8px] font-bold text-gray-400 uppercase tracking-widest italic">{app.serviceType}</span>
                                </div>
                            </div>
                        </div>
                        <Badge className={cn("px-3 py-1 font-black text-[8px] uppercase", app.status === 'Confirmed' ? 'bg-green-600' : 'bg-orange-500')}>{app.status}</Badge>
                    </Card>
                )) : (
                    <div className="py-20 text-center opacity-20 grayscale flex flex-col items-center gap-4">
                        <Clock className="w-12 h-12" />
                        <p className="text-xs font-black uppercase italic tracking-widest">Protocol Clear</p>
                    </div>
                )}
            </div>
        </ScrollArea>
      </div>

      {isFormOpen && editingAppointment && (
        <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
            <DialogContent className="max-w-md bg-white dark:bg-[#161b22] border-4 border-black rounded-[2.5rem] p-0 overflow-hidden shadow-2xl">
                <DialogHeader className="p-6 bg-[#0d1117] text-white border-b-6 border-blue-600 text-left flex flex-row items-center gap-4">
                    <div className="p-2 bg-blue-600 rounded-lg"><Zap className="w-6 h-6" /></div>
                    <DialogTitle className="text-xl font-black italic uppercase">Initialize Slot</DialogTitle>
                </DialogHeader>
                <div className="p-6 space-y-6 text-left">
                    <div className="space-y-2"><Label className="text-[10px] font-black uppercase text-gray-500 ml-1">Identity Name*</Label><Input value={editingAppointment.title} onChange={e => setEditingAppointment({...editingAppointment, title: e.target.value.toUpperCase()})} className="h-12 bg-black/5 dark:bg-black/40 border-2 border-black rounded-xl font-black italic" /></div>
                    <div className="grid grid-cols-2 gap-4">
                         <div className="space-y-2"><Label className="text-[10px] font-black uppercase text-gray-500 ml-1">Mobile Signal</Label><Input value={editingAppointment.mobile} onChange={e => setEditingAppointment({...editingAppointment, mobile: e.target.value})} className="h-12 bg-black/5 border-2 border-black rounded-xl font-black tracking-widest" /></div>
                         <div className="space-y-2"><Label className="text-[10px] font-black uppercase text-gray-500 ml-1">Temporal Time</Label><Input type="time" value={editingAppointment.time} onChange={e => setEditingAppointment({...editingAppointment, time: e.target.value})} className="h-12 bg-black/5 border-2 border-black rounded-xl font-black text-center" /></div>
                    </div>
                    <div className="space-y-2"><Label className="text-[10px] font-black uppercase text-gray-500 ml-1">Mission Narrative (Notes)</Label><Textarea value={editingAppointment.notes} onChange={e => setEditingAppointment({...editingAppointment, notes: e.target.value})} className="min-h-[80px] bg-black/5 border-2 border-black rounded-xl font-bold text-[10px] italic" /></div>
                </div>
                <DialogFooter className="p-6 bg-black/5 flex flex-row gap-2">
                    <DialogClose asChild><Button variant="ghost" className="flex-1 font-black text-[10px] uppercase">ABORT</Button></DialogClose>
                    <Button onClick={handleSave} className="flex-[2] h-12 bg-blue-600 text-white font-black uppercase text-[10px] rounded-xl border-b-4 border-blue-900">COMMIT HUB</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
      )}
    </div>
  );
}