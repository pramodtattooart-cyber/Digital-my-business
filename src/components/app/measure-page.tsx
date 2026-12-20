
'use client';

import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
    Ruler, 
    Save, 
    History, 
    User, 
    ArrowRight, 
    Plus, 
    Trash2, 
    Edit, 
    LayoutGrid, 
    Layers,
    PenTool,
    Target,
    Zap,
    Download
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';

export default function MeasurePage() {
    const { toast } = useToast();
    const [measurements, setMeasurements] = useState([
        { id: 1, label: 'Full Arm', value: '18 inch', date: '2025-01-20' },
        { id: 2, label: 'Upper Back', value: '24x16 inch', date: '2025-01-18' },
    ]);

    const [newMeasure, setNewMeasure] = useState({ label: '', value: '' });

    const handleSave = () => {
        if (!newMeasure.label || !newMeasure.value) return;
        setMeasurements([{ id: Date.now(), ...newMeasure, date: new Date().toISOString().split('T')[0] }, ...measurements]);
        setNewMeasure({ label: '', value: '' });
        toast({ title: "Measurement Indexed ✅", description: "Saved to client record." });
    };

    return (
        <div className="h-full bg-[#0d1117] text-white">
            <ScrollArea className="h-full">
                <div className="p-4 sm:p-8 max-w-4xl mx-auto space-y-10 pb-20">
                    
                    {/* --- MEASURE HEADER --- */}
                    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-lime-600 to-green-600 p-1 shadow-2xl">
                        <div className="bg-[#161b22] rounded-[22px] p-6 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-8">
                            <div className="flex items-center gap-6">
                                <div className="p-5 bg-lime-500 rounded-2xl shadow-xl">
                                    <Ruler className="w-10 h-10 text-white" />
                                </div>
                                <div>
                                    <h1 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter text-white">Body Measure</h1>
                                    <p className="text-gray-500 font-bold uppercase tracking-[0.3em] text-[8px] sm:text-xs mt-1">Precision Dimension Logic</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        {/* New Entry */}
                        <Card className="bg-[#161b22] border-[#30363d] rounded-3xl p-6 sm:p-8 border-b-8 border-black">
                            <h3 className="text-xl font-black italic uppercase text-white tracking-tight mb-6 flex items-center gap-3">
                                <PenTool className="text-lime-500 w-5 h-5" /> New Indexing
                            </h3>
                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <Label className="text-gray-400 font-bold uppercase text-[9px] tracking-widest">Part / Label</Label>
                                    <Input 
                                        placeholder="e.g. Chest, Forearm, Neck" 
                                        className="bg-[#0d1117] border-[#30363d] h-12 text-white"
                                        value={newMeasure.label}
                                        onChange={(e) => setNewMeasure({ ...newMeasure, label: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-gray-400 font-bold uppercase text-[9px] tracking-widest">Dimension (Value)</Label>
                                    <Input 
                                        placeholder="e.g. 20 inch, 45 cm" 
                                        className="bg-[#0d1117] border-[#30363d] h-12 text-white"
                                        value={newMeasure.value}
                                        onChange={(e) => setNewMeasure({ ...newMeasure, value: e.target.value })}
                                    />
                                </div>
                                <Button onClick={handleSave} className="w-full h-14 bg-lime-600 hover:bg-lime-700 text-white font-black uppercase text-xs rounded-xl shadow-xl mt-4">
                                    <Plus className="mr-2 w-5 h-5" /> INDEX MEASURE
                                </Button>
                            </div>
                        </Card>

                        {/* Recent History */}
                        <Card className="bg-[#161b22] border-[#30363d] rounded-3xl overflow-hidden border-b-8 border-black">
                             <div className="p-6 sm:p-8 border-b border-[#30363d] flex items-center justify-between">
                                <h3 className="text-xl font-black italic uppercase text-white tracking-tight">Saved Dimensions</h3>
                                <History className="w-5 h-5 text-gray-700" />
                            </div>
                            <div className="divide-y divide-[#30363d]">
                                {measurements.map((m) => (
                                    <div key={m.id} className="p-5 flex items-center justify-between hover:bg-white/[0.02] transition-colors">
                                        <div>
                                            <p className="font-black text-xs sm:text-sm text-white uppercase italic tracking-tight">{m.label}</p>
                                            <p className="text-[9px] text-gray-500 font-bold uppercase">{m.date}</p>
                                        </div>
                                        <div className="text-right">
                                            <p className="font-black text-sm sm:text-lg text-lime-500">{m.value}</p>
                                            <Button variant="ghost" size="icon" className="h-6 w-6 text-red-500" onClick={() => setMeasurements(measurements.filter(x => x.id !== m.id))}>
                                                <Trash2 className="w-3 h-3" />
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </Card>
                    </div>

                </div>
            </ScrollArea>
        </div>
    );
}
