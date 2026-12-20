'use client';

import React, { useState, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
    MonitorPlay, 
    Building, 
    Users, 
    Calendar, 
    Clock, 
    Plus, 
    Video, 
    MapPin, 
    Play, 
    ChevronRight, 
    Star,
    Award,
    BookOpen,
    UserCheck,
    Zap,
    History,
    Settings,
    Upload,
    Save,
    X,
    Trash2,
    Eye,
    Monitor,
    Sparkles
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useAppState, type OnlineClass } from '@/context/app-state-provider';
import { useToast } from '@/hooks/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import Image from 'next/image';

type ClassType = 'online' | 'offline';

export default function ClassesPage({ defaultType = 'online' }: { defaultType?: ClassType }) {
    const { toast } = useToast();
    const { onlineClasses, setOnlineClasses } = useAppState();
    const [activeTab, setActiveTab] = useState<ClassType>(defaultType);
    const [isAddOpen, setIsAddOpen] = useState(false);
    
    // New Class Form State
    const [newClass, setNewClass] = useState<Partial<OnlineClass>>({
        title: '',
        instructor: '',
        thumbnail: '',
        videoUrl: '',
        isLive: false,
        duration: '1 Hr',
        featured: false
    });

    const handleAddClass = () => {
        if (!newClass.title || !newClass.videoUrl) {
            toast({ variant: 'destructive', title: 'Protocol Error', description: 'Enter Class Title and Neural Link (Video URL).' });
            return;
        }

        const id = Math.random().toString(36).substr(2, 9);
        const finalizedClass: OnlineClass = {
            id,
            title: newClass.title!,
            instructor: newClass.instructor || 'Supreme Master',
            thumbnail: newClass.thumbnail || 'https://images.unsplash.com/photo-1590246814883-57c32454b525?auto=format&fit=crop&q=80&w=800',
            videoUrl: newClass.videoUrl!,
            isLive: newClass.isLive || false,
            students: 0,
            duration: newClass.duration || '1 Hr',
            featured: newClass.featured || false
        };

        setOnlineClasses([finalizedClass, ...onlineClasses]);
        setIsAddOpen(false);
        setNewClass({ title: '', instructor: '', thumbnail: '', videoUrl: '', isLive: false, duration: '1 Hr', featured: false });
        toast({ title: "Class Synchronized ✓", description: "The content is now live in Academy logs." });
    };

    const handleDelete = (id: string) => {
        setOnlineClasses(onlineClasses.filter(c => c.id !== id));
        toast({ variant: 'destructive', title: 'Content Purged' });
    };

    const toggleFeatured = (id: string) => {
        setOnlineClasses(onlineClasses.map(c => 
            c.id === id ? { ...c, featured: !c.featured } : { ...c, featured: false } // Only one featured at a time
        ));
        toast({ title: 'Stream Featured Updated ✓' });
    };

    return (
        <div className="h-full bg-background text-foreground overflow-hidden">
            <ScrollArea className="h-full">
                <div className="p-4 sm:p-8 max-w-5xl mx-auto space-y-10 pb-32">
                    
                    {/* --- ACADEMY HEADER --- */}
                    <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-r from-[#7c3aed] to-[#3b82f6] p-1 shadow-2xl">
                        <div className="bg-card/90 backdrop-blur-xl rounded-[2.3rem] p-6 sm:p-12 flex flex-col md:flex-row items-center justify-between gap-8 relative overflow-hidden">
                            <div className="absolute top-0 right-0 w-64 h-64 bg-purple-500/10 blur-[80px] rounded-full"></div>
                            <div className="flex items-center gap-6 relative z-10">
                                <div className="p-6 bg-gradient-to-br from-purple-600 to-blue-600 rounded-[2rem] shadow-2xl transform hover:rotate-6 transition-transform">
                                    {activeTab === 'online' ? <MonitorPlay className="w-10 h-10 text-white" /> : <Building className="w-10 h-10 text-white" />}
                                </div>
                                <div className="text-center md:text-left">
                                    <h1 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter text-foreground leading-none">
                                        {activeTab === 'online' ? 'Supreme Academy' : 'Offline Training'}
                                    </h1>
                                    <p className="text-primary font-black uppercase tracking-[0.4em] text-[8px] sm:text-xs mt-3">Neural Educational Suite V3.0</p>
                                </div>
                            </div>
                            <Button onClick={() => setIsAddOpen(true)} className="bg-primary hover:bg-primary/90 text-white font-black rounded-2xl px-10 h-16 shadow-2xl border-b-8 border-black/20 active:border-b-0 text-lg relative z-10">
                                <Plus className="mr-2 w-6 h-6" /> ADD CONTENT
                            </Button>
                        </div>
                    </div>

                    {/* Stats Matrix */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                        {[
                            { label: 'Total Yuva', value: '1.2K', icon: Users, color: 'text-blue-500', bg: 'bg-blue-500/10' },
                            { label: 'Live Sequence', value: onlineClasses.filter(c => c.isLive).length, icon: Play, color: 'text-green-500', bg: 'bg-green-500/10' },
                            { label: 'Training Hrs', value: '450+', icon: Clock, color: 'text-purple-500', bg: 'bg-purple-500/10' },
                            { label: 'Featured Signal', value: onlineClasses.filter(c => c.featured).length, icon: Sparkles, color: 'text-yellow-500', bg: 'bg-yellow-500/10' },
                        ].map((stat, i) => (
                            <Card key={i} className="bg-card border-border border-b-4 border-black rounded-3xl group hover:-translate-y-1 transition-all">
                                <CardContent className="p-6 text-center space-y-3">
                                    <div className={cn("mx-auto p-3 rounded-xl w-fit", stat.bg)}>
                                        <stat.icon className={cn("w-6 h-6", stat.color)} />
                                    </div>
                                    <div>
                                        <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">{stat.label}</p>
                                        <p className="text-2xl font-black italic tracking-tighter mt-1">{stat.value}</p>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>

                    {/* Academy Management List */}
                    <div className="space-y-8">
                        <div className="flex items-center justify-between px-2">
                            <div className="flex items-center gap-4">
                                <div className="h-8 w-1.5 bg-primary rounded-full shadow-[0_0_20px_rgba(255,106,0,0.6)]"></div>
                                <h2 className="text-xl sm:text-2xl font-black italic uppercase tracking-tighter">Content Repository</h2>
                            </div>
                            <div className="flex gap-2 bg-muted p-1 rounded-xl">
                                <Button variant={activeTab === 'online' ? 'default' : 'ghost'} size="sm" onClick={() => setActiveTab('online')} className="h-8 text-[9px] font-black uppercase rounded-lg">ONLINE</Button>
                                <Button variant={activeTab === 'offline' ? 'default' : 'ghost'} size="sm" onClick={() => setActiveTab('offline')} className="h-8 text-[9px] font-black uppercase rounded-lg">OFFLINE</Button>
                            </div>
                        </div>

                        <div className="grid gap-6">
                            {activeTab === 'online' ? (
                                onlineClasses.length > 0 ? (
                                    onlineClasses.map((cls) => (
                                        <Card key={cls.id} className="bg-card border-border border-b-[10px] border-black rounded-[2.5rem] overflow-hidden group hover:border-primary transition-all duration-500">
                                            <CardContent className="p-6 sm:p-10 flex flex-col md:flex-row items-center gap-8">
                                                <div className="relative w-full md:w-64 aspect-video rounded-3xl overflow-hidden shadow-2xl border-4 border-black flex-shrink-0 group-hover:scale-[1.02] transition-transform duration-700">
                                                    <Image src={cls.thumbnail} alt={cls.title} fill className="object-cover opacity-80 group-hover:opacity-100" unoptimized />
                                                    <div className="absolute inset-0 bg-black/20 group-hover:bg-transparent transition-colors"></div>
                                                    <div className="absolute top-3 left-3">
                                                        {cls.isLive && <Badge className="bg-red-600 animate-pulse border-none font-black text-[8px] uppercase">LIVE STREAM</Badge>}
                                                    </div>
                                                </div>
                                                
                                                <div className="flex-1 space-y-4 overflow-hidden text-center md:text-left">
                                                    <div className="space-y-1">
                                                        <h4 className="font-black text-xl sm:text-2xl text-foreground uppercase italic tracking-tighter truncate">{cls.title}</h4>
                                                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center justify-center md:justify-start gap-2">
                                                            <UserCheck className="w-3 h-3 text-primary" /> INSTRUCTOR: {cls.instructor}
                                                        </p>
                                                    </div>
                                                    
                                                    <div className="flex flex-wrap items-center justify-center md:justify-start gap-4">
                                                        <Badge variant="outline" className="border-border text-muted-foreground font-black text-[9px] uppercase h-7 px-4 rounded-lg">
                                                            <Clock className="w-3 h-3 mr-2 text-blue-500" /> {cls.duration}
                                                        </Badge>
                                                        <Badge variant="outline" className="border-border text-muted-foreground font-black text-[9px] uppercase h-7 px-4 rounded-lg">
                                                            <Users className="w-3 h-3 mr-2 text-green-500" /> {cls.students.toLocaleString()} YUVAS
                                                        </Badge>
                                                    </div>

                                                    <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 pt-2">
                                                        <div className="flex items-center gap-3 bg-muted px-4 py-2 rounded-xl border border-border">
                                                            <span className="text-[9px] font-black uppercase text-muted-foreground">FEATURE ON DUKAAN</span>
                                                            <Switch checked={cls.featured} onCheckedChange={() => toggleFeatured(cls.id)} className="data-[state=checked]:bg-primary" />
                                                        </div>
                                                        <Button size="icon" variant="ghost" className="h-10 w-10 text-red-500 hover:bg-red-500/10 rounded-xl" onClick={() => handleDelete(cls.id)}>
                                                            <Trash2 className="w-5 h-5" />
                                                        </Button>
                                                    </div>
                                                </div>

                                                <Button className="w-full md:w-auto h-16 px-10 bg-[#FF8C00] text-black font-black uppercase text-sm rounded-2xl shadow-xl border-b-4 border-black active:border-b-0">
                                                    <Play className="w-6 h-6 mr-3 fill-current" /> PREVIEW LOG
                                                </Button>
                                            </CardContent>
                                        </Card>
                                    ))
                                ) : (
                                    <div className="py-32 text-center border-4 border-dashed border-border rounded-[3rem] opacity-20 grayscale flex flex-col items-center gap-6">
                                        <MonitorPlay className="w-20 h-20" />
                                        <p className="text-xl font-black uppercase italic tracking-[0.5em]">No Neural Sequences Indexed</p>
                                    </div>
                                )
                            ) : (
                                <div className="py-32 text-center border-4 border-dashed border-border rounded-[3rem] opacity-20 grayscale flex flex-col items-center gap-6">
                                    <Building className="w-20 h-20" />
                                    <p className="text-xl font-black uppercase italic tracking-[0.5em]">Physical Nodes Pending</p>
                                </div>
                            )}
                        </div>
                    </div>

                </div>
            </ScrollArea>

            {/* --- ADD CONTENT DIALOG --- */}
            <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
                <DialogContent className="bg-card border-border rounded-[2.5rem] p-0 overflow-hidden shadow-2xl sm:max-w-2xl">
                    <DialogHeader className="p-8 bg-primary/10 border-b border-border">
                        <div className="flex items-center gap-5">
                            <div className="p-4 bg-primary rounded-2xl shadow-xl"><Video className="w-8 h-8 text-white" /></div>
                            <div>
                                <DialogTitle className="text-2xl font-black italic uppercase tracking-tighter">Index New Lecture</DialogTitle>
                                <DialogDescription className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Synchronize Training Module to Hub</DialogDescription>
                            </div>
                        </div>
                    </DialogHeader>

                    <div className="p-8 space-y-8">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest ml-1">Lecture Title*</Label>
                                <Input 
                                    placeholder="e.g. Master Realism Part 1" 
                                    value={newClass.title}
                                    onChange={e => setNewClass({...newClass, title: e.target.value})}
                                    className="h-14 bg-muted/50 border-none rounded-xl font-bold uppercase italic" 
                                />
                            </div>
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest ml-1">Master Instructor</Label>
                                <Input 
                                    placeholder="Pramod Patil" 
                                    value={newClass.instructor}
                                    onChange={e => setNewClass({...newClass, instructor: e.target.value})}
                                    className="h-14 bg-muted/50 border-none rounded-xl font-bold uppercase" 
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest ml-1">Neural Stream Link (YouTube/Video URL)*</Label>
                            <div className="relative">
                                <Monitor className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-primary opacity-50" />
                                <Input 
                                    placeholder="https://youtube.com/embed/..." 
                                    value={newClass.videoUrl}
                                    onChange={e => setNewClass({...newClass, videoUrl: e.target.value})}
                                    className="h-14 bg-muted/50 border-none pl-12 rounded-xl font-mono text-xs text-primary" 
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest ml-1">Cover Thumbnail URL</Label>
                            <Input 
                                placeholder="Image URL (Unsplash or Pixels)" 
                                value={newClass.thumbnail}
                                onChange={e => setNewClass({...newClass, thumbnail: e.target.value})}
                                className="h-12 bg-muted/50 border-none rounded-xl font-medium text-xs" 
                            />
                        </div>

                        <div className="flex items-center justify-between p-6 bg-muted/50 rounded-2xl border border-border">
                            <div className="space-y-1">
                                <p className="text-xs font-black uppercase italic">Broadcast Signal (Live)</p>
                                <p className="text-[8px] font-bold text-muted-foreground uppercase tracking-widest">Mark as currently streaming live</p>
                            </div>
                            <Switch checked={newClass.isLive} onCheckedChange={(v) => setNewClass({...newClass, isLive: v})} className="data-[state=checked]:bg-primary" />
                        </div>
                    </div>

                    <DialogFooter className="p-8 bg-muted/30 border-t border-border flex flex-row items-center justify-between gap-6">
                        <DialogClose asChild><Button variant="ghost" className="h-14 px-8 font-black uppercase text-[10px] tracking-widest">ABORT</Button></DialogClose>
                        <Button onClick={handleAddClass} className="h-14 flex-1 bg-green-600 hover:bg-green-700 text-white font-black uppercase tracking-widest rounded-2xl shadow-xl border-b-4 border-green-950 active:border-b-0">
                            <Save className="mr-2 w-5 h-5" /> SYNCHRONIZE LECTURE
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
