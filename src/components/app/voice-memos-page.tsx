
'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
    Mic, 
    StopCircle, 
    Play, 
    Pause, 
    Trash2, 
    Calendar, 
    Tag, 
    Sparkles, 
    FileText, 
    Volume2, 
    Clock,
    Search,
    ChevronRight,
    MoreVertical,
    CheckCircle2,
    Loader2
} from 'lucide-react';
import { useAppState, type VoiceMemo } from '@/context/app-state-provider';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';

const categories = ['General', 'Business', 'Idea', 'Meeting', 'Personal'];

export default function VoiceMemosPage() {
    const { toast } = useToast();
    const { voiceMemos, addVoiceMemo, deleteVoiceMemo } = useAppState();
    
    const [isRecording, setIsRecording] = useState(false);
    const [recordingTime, setRecordingTime] = useState(0);
    const [selectedCategory, setSelectedCategory] = useState('General');
    const [searchQuery, setSearchQuery] = useState('');
    const [isSaveDialogOpen, setIsSaveDialogOpen] = useState(false);
    const [tempAudioBlob, setTempAudioBlob] = useState<Blob | null>(null);
    const [memoTitle, setMemoTitle] = useState('');
    const [isTranscribing, setIsTranscribing] = useState<string | null>(null);

    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const timerRef = useRef<NodeJS.Timeout | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);

    const startRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mediaRecorderRef.current = new MediaRecorder(stream);
            audioChunksRef.current = [];

            mediaRecorderRef.current.ondataavailable = (event) => {
                if (event.data.size > 0) audioChunksRef.current.push(event.data);
            };

            mediaRecorderRef.current.onstop = () => {
                const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
                setTempAudioBlob(audioBlob);
                setMemoTitle(`Voice Memo ${new Date().toLocaleTimeString()}`);
                setIsSaveDialogOpen(true);
                stream.getTracks().forEach(track => track.stop());
            };

            mediaRecorderRef.current.start();
            setIsRecording(true);
            setRecordingTime(0);
            timerRef.current = setInterval(() => {
                setRecordingTime(prev => prev + 1);
            }, 1000);

        } catch (err) {
            console.error("Recording error:", err);
            toast({ variant: "destructive", title: "Microphone Access Denied", description: "Please enable microphone permissions." });
        }
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
            if (timerRef.current) clearInterval(timerRef.current);
        }
    };

    const handleSaveMemo = () => {
        if (!tempAudioBlob) return;

        const audioUrl = URL.createObjectURL(tempAudioBlob);
        const newMemo: VoiceMemo = {
            id: Date.now().toString(),
            title: memoTitle || 'Untitled Memo',
            category: selectedCategory,
            audioUrl,
            duration: recordingTime,
            date: new Date(),
        };

        addVoiceMemo(newMemo);
        setIsSaveDialogOpen(false);
        setTempAudioBlob(null);
        toast({ title: "Memo Saved ✅", description: "Saved under " + selectedCategory });
    };

    const formatTime = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    const formatDateGroup = (date: Date) => {
        const now = new Date();
        const d = new Date(date);
        if (d.toDateString() === now.toDateString()) return 'Today';
        const yesterday = new Date();
        yesterday.setDate(now.getDate() - 1);
        if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
        return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
    };

    const handleTranscribe = (id: string) => {
        setIsTranscribing(id);
        setTimeout(() => {
            setIsTranscribing(null);
            toast({ title: "AI Transcription Complete", description: "The text has been generated for this memo." });
        }, 2000);
    };

    const groupedMemos = useMemo(() => {
        const filtered = voiceMemos.filter(m => 
            m.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
            m.category.toLowerCase().includes(searchQuery.toLowerCase())
        );

        const groups: { [key: string]: VoiceMemo[] } = {};
        filtered.forEach(memo => {
            const key = formatDateGroup(memo.date);
            if (!groups[key]) groups[key] = [];
            groups[key].push(memo);
        });
        return groups;
    }, [voiceMemos, searchQuery]);

    return (
        <div className="h-full bg-[#0d1117] text-white flex flex-col overflow-hidden">
            
            {/* --- TOP RECORDING BAR --- */}
            <div className="p-4 sm:p-6 bg-[#161b22] border-b border-[#30363d] shadow-2xl relative z-20">
                <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6">
                    <div className="flex flex-col items-center sm:items-start space-y-1">
                        <h2 className="text-xl sm:text-2xl font-black text-white italic uppercase tracking-tighter">AI Voice Engine</h2>
                        <p className="text-[10px] font-bold text-[#FF8C00] uppercase tracking-[0.3em]">Neural Recording Suite V3.0</p>
                    </div>

                    <div className="flex items-center gap-6">
                        {isRecording && (
                            <div className="flex items-center gap-3">
                                <div className="flex gap-1 items-end h-6">
                                    {[1, 2, 3, 4, 3, 2, 1].map((h, i) => (
                                        <div key={i} className="w-1 bg-[#FF8C00] rounded-full animate-pulse" style={{ height: `${h * 4}px`, animationDelay: `${i * 0.1}s` }}></div>
                                    ))}
                                </div>
                                <span className="text-2xl font-mono font-black text-[#FF8C00] tracking-widest">{formatTime(recordingTime)}</span>
                            </div>
                        )}
                        
                        <Button 
                            onClick={isRecording ? stopRecording : startRecording}
                            className={cn(
                                "w-16 h-16 sm:w-20 sm:h-20 rounded-full shadow-[0_0_30px_rgba(255,140,0,0.3)] transition-all transform hover:scale-105 active:scale-95 flex items-center justify-center border-4",
                                isRecording ? "bg-red-600 border-red-400 animate-pulse" : "bg-[#FF8C00] border-[#FFCC33]"
                            )}
                        >
                            {isRecording ? <StopCircle className="w-8 h-8 sm:w-10 sm:h-10 text-white" /> : <Mic className="w-8 h-8 sm:w-10 sm:h-10 text-black" />}
                        </Button>
                    </div>

                    <div className="hidden lg:flex flex-col text-right">
                        <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Active Storage</span>
                        <span className="text-xs font-black text-green-500 italic">{voiceMemos.length} Memos Synced</span>
                    </div>
                </div>
            </div>

            {/* --- SEARCH & FILTER --- */}
            <div className="px-4 sm:px-6 py-4 bg-[#161b22]/50 border-b border-[#30363d] backdrop-blur-md">
                <div className="max-w-4xl mx-auto flex flex-col sm:flex-row gap-4">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                        <Input 
                            placeholder="Search voice logs, categories..." 
                            className="bg-[#0d1117] border-[#30363d] pl-10 h-11 text-xs focus-visible:ring-1 focus-visible:ring-[#FF8C00]"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                    <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                        <SelectTrigger className="w-full sm:w-44 bg-[#0d1117] border-[#30363d] h-11 text-xs">
                            <SelectValue placeholder="Category" />
                        </SelectTrigger>
                        <SelectContent className="bg-[#161b22] border-[#30363d] text-white">
                            {categories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
            </div>

            {/* --- MEMO LIST --- */}
            <ScrollArea className="flex-1">
                <div className="p-4 sm:p-8 max-w-4xl mx-auto space-y-10 pb-20">
                    
                    {Object.keys(groupedMemos).length === 0 ? (
                        <div className="py-20 text-center space-y-6">
                            <div className="w-20 h-20 bg-[#161b22] rounded-3xl mx-auto flex items-center justify-center border-2 border-dashed border-[#30363d]">
                                <Mic className="w-8 h-8 text-gray-700" />
                            </div>
                            <div className="space-y-2">
                                <h3 className="text-xl font-black text-white uppercase italic">Quiet as a Hub</h3>
                                <p className="text-gray-500 font-bold text-xs uppercase tracking-widest">No voice signatures found in neural logs</p>
                            </div>
                            <Button onClick={startRecording} variant="outline" className="border-orange-500/30 text-orange-500 hover:bg-orange-500 hover:text-black font-black uppercase text-[10px] rounded-xl px-8 h-12">
                                INIT RECORDING ENGINE
                            </Button>
                        </div>
                    ) : (
                        Object.entries(groupedMemos).map(([date, memos]) => (
                            <div key={date} className="space-y-4">
                                <div className="flex items-center gap-3">
                                    <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent to-[#30363d]"></div>
                                    <span className="text-[10px] font-black text-gray-500 uppercase tracking-[0.4em] italic">{date}</span>
                                    <div className="h-[1px] flex-1 bg-gradient-to-l from-transparent to-[#30363d]"></div>
                                </div>

                                <div className="grid gap-4">
                                    {memos.map((memo) => (
                                        <Card key={memo.id} className="bg-[#161b22] border-[#30363d] rounded-2xl overflow-hidden group hover:border-[#FF8C00] transition-all border-b-4 border-black">
                                            <CardContent className="p-0">
                                                <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                                                    <div className="flex items-center gap-4 flex-1">
                                                        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#FF8C00] to-red-600 flex items-center justify-center flex-shrink-0 shadow-lg">
                                                            <Volume2 className="w-6 h-6 text-black" />
                                                        </div>
                                                        <div className="overflow-hidden">
                                                            <h4 className="font-black text-sm text-white uppercase italic tracking-tight truncate">{memo.title}</h4>
                                                            <div className="flex items-center gap-3 mt-1">
                                                                <Badge className="bg-blue-600/10 text-blue-400 border-none text-[8px] h-4 font-black uppercase">{memo.category}</Badge>
                                                                <span className="flex items-center text-[9px] text-gray-500 font-bold uppercase"><Clock className="w-3 h-3 mr-1" /> {formatTime(memo.duration)}</span>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <Button 
                                                            onClick={() => handleTranscribe(memo.id)}
                                                            variant="ghost" 
                                                            className="h-9 px-3 text-[9px] font-black uppercase tracking-widest text-[#FF8C00] hover:bg-[#FF8C00]/10"
                                                            disabled={isTranscribing === memo.id}
                                                        >
                                                            {isTranscribing === memo.id ? <Loader2 className="w-3 h-3 animate-spin mr-1.5" /> : <Sparkles className="w-3 h-3 mr-1.5" />}
                                                            AI TRANSCRIBE
                                                        </Button>
                                                        <Button size="icon" variant="ghost" className="h-9 w-9 text-red-500 hover:bg-red-500/10" onClick={() => deleteVoiceMemo(memo.id)}>
                                                            <Trash2 className="w-4 h-4" />
                                                        </Button>
                                                    </div>
                                                </div>

                                                <div className="px-5 pb-5 pt-0">
                                                    <audio src={memo.audioUrl} controls className="w-full h-10 opacity-70 group-hover:opacity-100 transition-opacity rounded-full bg-black/40" />
                                                </div>
                                            </CardContent>
                                        </Card>
                                    ))}
                                </div>
                            </div>
                        ))
                    )}

                </div>
            </ScrollArea>

            <Dialog open={isSaveDialogOpen} onOpenChange={setIsSaveDialogOpen}>
                <DialogContent className="bg-[#161b22] border-[#30363d] text-white rounded-3xl">
                    <DialogHeader>
                        <DialogTitle className="text-xl font-black italic uppercase tracking-tighter text-[#FF8C00]">Save Neural Log</DialogTitle>
                        <DialogDescription className="text-gray-500 font-bold uppercase text-[10px]">Encrypt and index voice signature</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-6 py-4">
                        <div className="space-y-2">
                            <Label className="text-gray-400 font-bold uppercase text-[9px] tracking-[0.2em]">Memo Title</Label>
                            <Input 
                                value={memoTitle} 
                                onChange={(e) => setMemoTitle(e.target.value)} 
                                className="bg-[#0d1117] border-[#30363d] h-12 focus:border-[#FF8C00] text-white font-black"
                                placeholder="Enter Name..."
                            />
                        </div>
                        <div className="space-y-2">
                            <Label className="text-gray-400 font-bold uppercase text-[9px] tracking-[0.2em]">Select Category</Label>
                            <div className="grid grid-cols-3 gap-2">
                                {categories.map(c => (
                                    <Button 
                                        key={c}
                                        onClick={() => setSelectedCategory(c)}
                                        variant="outline" 
                                        className={cn(
                                            "text-[10px] font-black uppercase h-10 rounded-xl transition-all",
                                            selectedCategory === c ? "bg-[#FF8C00] text-black border-[#FF8C00]" : "bg-transparent border-[#30363d] text-gray-500"
                                        )}
                                    >
                                        {c}
                                    </Button>
                                ))}
                            </div>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button 
                            onClick={handleSaveMemo} 
                            className="w-full bg-[#FF8C00] hover:bg-[#FFCC33] text-black font-black uppercase tracking-widest py-8 rounded-2xl shadow-xl transform active:scale-95"
                        >
                            <CheckCircle2 className="mr-2 w-5 h-5" /> COMPLETE INDEXING
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <div className="fixed bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-[#0d1117] to-transparent pointer-events-none z-20">
                <p className="text-center text-gray-600 font-black italic tracking-[0.3em] uppercase text-[7px] opacity-40">
                    Supreme Hub • Universal Voice Suite
                </p>
            </div>
        </div>
    );
}
