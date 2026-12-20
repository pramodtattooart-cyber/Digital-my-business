
'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Plus, Bell, Clock, Calendar as CalendarIcon, Trash2, MapPin, Briefcase } from 'lucide-react';
import { useAppState, type Reminder } from '@/context/app-state-provider';

export default function RemindersPage() {
  const { reminders, setReminders } = useAppState();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [newRem, setNewRem] = useState<Partial<Reminder>>({ 
    reminder_title: '', 
    event_date: '', 
    event_time: '', 
    location: '', 
    purpose: '',
    priority: 'normal' 
  });

  const handleSave = () => {
    if (!newRem.reminder_title) return;
    setReminders([{ ...newRem, id: Date.now() } as Reminder, ...reminders]);
    setNewRem({ reminder_title: '', event_date: '', event_time: '', location: '', purpose: '', priority: 'normal' });
    setIsFormOpen(false);
  };

  return (
    <div className="h-full bg-[#0d1117] text-white p-4">
      <div className="max-w-4xl mx-auto space-y-4">
        <div className="flex justify-between items-center mb-6">
            <h1 className="text-2xl font-black italic uppercase text-pink-500">Alert Center</h1>
            <Button onClick={() => setIsFormOpen(true)} className="bg-pink-600 text-white font-black uppercase shadow-[0_0_15px_rgba(236,72,153,0.4)]">
                <Plus className="mr-2"/> NEW ALERT
            </Button>
        </div>

        <div className="space-y-4">
            {reminders.length > 0 ? (
                reminders.map(rem => (
                    <Card key={rem.id} className="bg-[#161b22] border-[#30363d] border-b-4 border-black p-4 flex items-center justify-between group hover:border-pink-500 transition-all">
                        <div className="flex items-center gap-4 flex-1">
                            <div className="p-3 bg-pink-500/10 rounded-xl group-hover:scale-110 transition-transform"><Bell className="text-pink-500 w-5 h-5"/></div>
                            <div className="space-y-1 flex-1">
                                <h3 className="font-black italic uppercase text-sm text-white">{rem.reminder_title}</h3>
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                                    <span className="text-[10px] text-gray-500 font-bold uppercase flex items-center gap-1"><CalendarIcon className="w-3 h-3 text-pink-500"/> {rem.event_date}</span>
                                    <span className="text-[10px] text-gray-500 font-bold uppercase flex items-center gap-1"><Clock className="w-3 h-3 text-pink-500"/> {rem.event_time}</span>
                                    {rem.location && <span className="text-[10px] text-blue-400 font-bold uppercase flex items-center gap-1"><MapPin className="w-3 h-3"/> {rem.location}</span>}
                                </div>
                                {rem.purpose && (
                                    <div className="mt-1 flex items-center gap-2">
                                        <div className="p-1 bg-white/5 rounded-md"><Briefcase className="w-3 h-3 text-[#FF8C00]"/></div>
                                        <p className="text-[9px] font-black text-gray-400 uppercase italic tracking-tighter leading-tight">{rem.purpose}</p>
                                    </div>
                                )}
                            </div>
                        </div>
                        <Button variant="ghost" size="icon" className="text-red-500 hover:bg-red-500/10" onClick={() => setReminders(reminders.filter(r => r.id !== rem.id))}>
                            <Trash2 className="w-4 h-4"/>
                        </Button>
                    </Card>
                ))
            ) : (
                <div className="text-center py-20 text-gray-600 font-black uppercase italic border-2 border-dashed border-[#30363d] rounded-3xl">
                    No active alerts in neural hub
                </div>
            )}
        </div>
      </div>

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
          <DialogContent className="bg-[#161b22] border-[#30363d] text-white rounded-3xl">
              <DialogHeader>
                  <DialogTitle className="font-black italic uppercase text-pink-500">Configure Supreme Alert</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest">Alert Label</Label>
                    <Input placeholder="e.g. Meeting with Client" value={newRem.reminder_title} onChange={(e) => setNewRem({...newRem, reminder_title: e.target.value})} className="bg-[#0d1117] border-[#30363d] h-12 focus:border-pink-500" />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest">Date</Label>
                        <Input type="date" value={newRem.event_date} onChange={(e) => setNewRem({...newRem, event_date: e.target.value})} className="bg-[#0d1117] border-[#30363d] h-11" />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest">Time</Label>
                        <Input type="time" value={newRem.event_time} onChange={(e) => setNewRem({...newRem, event_time: e.target.value})} className="bg-[#0d1117] border-[#30363d] h-11" />
                      </div>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest">Meeting Location (कहाँ जाना है?)</Label>
                    <div className="relative">
                        <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-pink-500 opacity-50" />
                        <Input placeholder="Enter location or address..." value={newRem.location} onChange={(e) => setNewRem({...newRem, location: e.target.value})} className="bg-[#0d1117] border-[#30363d] h-12 pl-10 focus:border-pink-500" />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest">Purpose / Work (किस काम से?)</Label>
                    <div className="relative">
                        <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#FF8C00] opacity-50" />
                        <Input placeholder="Work details or meeting reason..." value={newRem.purpose} onChange={(e) => setNewRem({...newRem, purpose: e.target.value})} className="bg-[#0d1117] border-[#30363d] h-12 pl-10 focus:border-pink-500" />
                    </div>
                  </div>
              </div>
              <DialogFooter>
                <Button onClick={handleSave} className="w-full bg-pink-600 hover:bg-pink-700 text-white font-black uppercase h-14 rounded-xl shadow-xl active:scale-95 transition-all">
                    SET SUPREME ALERT
                </Button>
              </DialogFooter>
          </DialogContent>
      </Dialog>
    </div>
  );
}
