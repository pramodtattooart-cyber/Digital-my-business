'use client';

import React, { useState, useRef, useMemo, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { 
    Share2, 
    Zap, 
    Sparkles, 
    Send, 
    Calendar, 
    CheckCircle2, 
    Instagram, 
    Facebook, 
    Youtube, 
    MessageSquare, 
    Twitter, 
    Linkedin,
    Loader2,
    AtSign,
    PlayCircle,
    Video as VideoIcon,
    Bird,
    Hash,
    Plus,
    Link as LinkIcon,
    Globe,
    Smartphone,
    ImageIcon,
    Film,
    Users2,
    Play,
    Monitor,
    Eye,
    UploadCloud,
    X,
    MapPin,
    Target,
    Heart,
    Clock,
    ChevronDown,
    Link2,
    ShieldCheck,
    AlertCircle,
    Ghost,
    Pin,
    LayoutGrid,
    Tag,
    MoreVertical,
    RefreshCw,
    Layout,
    Trash2,
    Check,
    Scissors,
    Music2,
    MessageCircle,
    Search,
    ListTodo,
    ChevronRight,
    PlaySquare
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { generateSocialStrategy } from '@/ai/flows/social-post-ai-flow';
import { useFirebase, useUser, useDoc, useMemoFirebase, useCollection } from '@/firebase';
import { collection, addDoc, serverTimestamp, doc, setDoc, updateDoc, query, orderBy, deleteDoc } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import Image from 'next/image';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError, type SecurityRuleContext } from '@/firebase/errors';
import { useAppState } from '@/context/app-state-provider';

const platformCategories = [
    {
        id: 'global',
        label: 'Global Giants',
        items: [
            { id: 'instagram', icon: Instagram, label: 'Instagram', color: 'bg-pink-600', ratio: 'aspect-[9/16]', dim: '1080x1920 (Reel)' },
            { id: 'facebook', icon: Facebook, label: 'Facebook', color: 'bg-blue-600', ratio: 'aspect-[4/5]', dim: '1080x1350' },
            { id: 'whatsapp', icon: MessageSquare, label: 'WhatsApp', color: 'bg-green-600', ratio: 'aspect-[9/16]', dim: '1080x1920 (Status)' },
            { id: 'youtube', icon: Youtube, label: 'YouTube', color: 'bg-red-600', ratio: 'aspect-video', dim: '1920x1080' },
            { id: 'x', icon: Twitter, label: 'X (Twitter)', color: 'bg-black', ratio: 'aspect-video', dim: '1200x675' },
            { id: 'linkedin', icon: Linkedin, label: 'LinkedIn', color: 'bg-blue-700', ratio: 'aspect-[4/5]', dim: '1200x1500' },
            { id: 'telegram', icon: Send, label: 'Telegram', color: 'bg-sky-500', ratio: 'aspect-square', dim: '1000x1000' },
            { id: 'pinterest', icon: Pin, label: 'Pinterest', color: 'bg-red-700', ratio: 'aspect-[2/3]', dim: '1000x1500' },
            { id: 'snapchat', icon: Ghost, label: 'Snapchat', color: 'bg-yellow-400', ratio: 'aspect-[9/16]', dim: '1080x1920' },
            { id: 'threads', icon: AtSign, label: 'Threads', color: 'bg-zinc-800', ratio: 'aspect-square', dim: '1080x1080' },
        ]
    },
    {
        id: 'indian',
        label: 'Indian Originals',
        items: [
            { id: 'sharechat', icon: Share2, label: 'ShareChat', color: 'bg-orange-600', ratio: 'aspect-[4/5]', dim: '1080x1350' },
            { id: 'josh', icon: PlayCircle, label: 'Josh', color: 'bg-blue-500', ratio: 'aspect-[9/16]', dim: '1080x1920' },
            { id: 'moj', icon: Film, label: 'Moj', color: 'bg-yellow-500', ratio: 'aspect-[9/16]', dim: '1080x1920' },
            { id: 'koo', icon: Bird, label: 'Koo', color: 'bg-yellow-600', ratio: 'aspect-square', dim: '1080x1080' },
        ]
    }
];

const postCategories = [
    "Business", 
    "Offer / Sale", 
    "New Launch",
    "Appointment", 
    "Tattoo Design", 
    "Mehandi Design", 
    "Studio Ad", 
    "Reel / Short",
    "Customer Review",
    "Spiritual / Dharma"
];

export default function AutoPostPage() {
    const { toast } = useToast();
    const { user } = useUser();
    const { firestore } = useFirebase();
    const { businessDetails } = useAppState();
    const router = useRouter();

    // Fetch Connected Accounts from Firestore
    const userDocRef = useMemoFirebase(() => {
        if (!firestore || !user) return null;
        return doc(firestore, 'users', user.uid);
    }, [firestore, user]);

    const { data: userData } = useDoc(userDocRef);
    const connectedAccounts = userData?.connectedSocialAccounts || {};

    // Fetch Posts History (for schedule list)
    const postsQuery = useMemoFirebase(() => {
        if (!firestore || !user) return null;
        return query(
            collection(firestore, 'users', user.uid, 'socialPosts'),
            orderBy('createdAt', 'desc')
        );
    }, [firestore, user]);

    const { data: postsHistory, isLoading: isPostsLoading } = useCollection(postsQuery);
    
    const scheduledPosts = useMemo(() => {
        return postsHistory?.filter(p => p.status === 'Scheduled') || [];
    }, [postsHistory]);

    // Form State
    const [topic, setTopic] = useState('');
    const [title, setTitle] = useState('');
    const [caption, setCaption] = useState('');
    const [tags, setTags] = useState('');
    const [category, setCategory] = useState('Business');
    const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>(['instagram', 'facebook', 'youtube', 'whatsapp']);
    
    // Media State
    const [mediaType, setMediaType] = useState<'photo' | 'video'>('photo');
    const [mediaPreview, setMediaPreview] = useState<string | null>(null);
    const [thumbnailPreview, setThumbnailPreview] = useState<string | null>(null);

    // Reels Specific State
    const [reelsPreview, setReelsPreview] = useState<string | null>(null);
    const [reelsThumbPreview, setReelsThumbPreview] = useState<string | null>(null);
    
    // Targeting State
    const [ageFrom, setAgeFrom] = useState('18');
    const [ageTo, setAgeTo] = useState('65+');
    const [location, setLocation] = useState('India (Global)');

    // Scheduling State
    const [scheduledDate, setScheduledDate] = useState('');
    const [scheduledTime, setScheduledTime] = useState('');

    // UI State
    const [isAiGenerating, setIsAiGenerating] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [previewPlatform, setPreviewPlatform] = useState('instagram');
    const [previewMode, setPreviewMode] = useState<'single' | 'grid'>('grid');
    const [connectingId, setConnectingId] = useState<string | null>(null);
    const [handleInputs, setHandleInputs] = useState<Record<string, string>>({});

    const mediaInputRef = useRef<HTMLInputElement>(null);
    const thumbInputRef = useRef<HTMLInputElement>(null);
    const reelsInputRef = useRef<HTMLInputElement>(null);
    const reelsThumbRef = useRef<HTMLInputElement>(null);

    const handleAiMagic = async () => {
        if (!topic.trim()) {
            toast({ variant: 'destructive', title: 'Input Needed', description: 'Enter a topic for the AI to work with.' });
            return;
        }
        setIsAiGenerating(true);
        try {
            const strategy = await generateSocialStrategy({ topic });
            setTitle(strategy.title);
            setCaption(strategy.caption);
            setTags(strategy.tags);
            if (postCategories.includes(strategy.category)) {
                setCategory(strategy.category);
            }
            toast({ title: 'AI Strategy Generated ✨' });
        } catch (err) {
            console.error("AI strategy generation error:", err);
            toast({ variant: 'destructive', title: 'AI Generation Failed' });
        } finally {
            setIsAiGenerating(false);
        }
    };

    const handleMediaUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (file.size > 5 * 1024 * 1024) {
                toast({ variant: 'destructive', title: 'File Too Large', description: 'Maximum file size is 5MB.' });
                return;
            }
            const reader = new FileReader();
            reader.onloadend = () => {
                setMediaPreview(reader.result as string);
                setMediaType(file.type.startsWith('video') ? 'video' : 'photo');
            };
            reader.readAsDataURL(file);
        }
    };

    const handleThumbUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => setThumbnailPreview(reader.result as string);
            reader.readAsDataURL(file);
        }
    };

    const handleReelsUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => setReelsPreview(reader.result as string);
            reader.readAsDataURL(file);
        }
    };

    const handleReelsThumbUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => setReelsThumbPreview(reader.result as string);
            reader.readAsDataURL(file);
        }
    };

    const togglePlatform = (id: string) => {
        setSelectedPlatforms(prev => 
            prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]
        );
        if (!selectedPlatforms.includes(id)) setPreviewPlatform(id);
    };

    const toggleAllPlatforms = () => {
        const all = platformCategories.flatMap(c => c.items).map(i => i.id);
        if (selectedPlatforms.length === all.length) {
            setSelectedPlatforms([]);
        } else {
            setSelectedPlatforms(all);
        }
    };

    const handleConnectAccount = (platformId: string) => {
        if (!user || !userDocRef) {
            toast({ variant: 'destructive', title: 'Login Required', description: 'Please register to connect accounts.' });
            return;
        }

        const handle = handleInputs[platformId];
        if (!handle) {
            toast({ variant: 'destructive', title: 'Handle Needed', description: 'Enter your profile username or URL.' });
            return;
        }

        setConnectingId(platformId);
        
        const updateData = {
            connectedSocialAccounts: {
                ...connectedAccounts,
                [platformId]: {
                    handle,
                    connectedAt: new Date().toISOString(),
                    status: 'Connected'
                }
            },
            updatedAt: serverTimestamp()
        };

        // Mutation call - not using await
        setDoc(userDocRef, updateData, { merge: true })
            .then(() => {
                toast({ title: `${platformId.toUpperCase()} Connected ✓`, description: `Authorized as @${handle}` });
            })
            .catch(async (serverError) => {
                console.error("Connect social account error:", serverError);
                const permissionError = new FirestorePermissionError({
                    path: userDocRef.path,
                    operation: 'update',
                    requestResourceData: updateData,
                } satisfies SecurityRuleContext);
                errorEmitter.emit('permission-error', permissionError);
            })
            .finally(() => {
                setConnectingId(null);
            });
    };

    const handleDisconnectAccount = (platformId: string) => {
        if (!user || !userDocRef) return;

        setConnectingId(platformId);
        
        const updateData = {
            [`connectedSocialAccounts.${platformId}`]: null,
            updatedAt: serverTimestamp()
        };

        updateDoc(userDocRef, updateData)
            .then(() => {
                toast({ title: `${platformId.toUpperCase()} Disconnected`, description: `Connection removed.` });
                setHandleInputs(prev => {
                    const next = { ...prev };
                    delete next[platformId];
                    return next;
                });
            })
            .catch(async (error) => {
                console.error("Disconnect social account error:", error);
                const permissionError = new FirestorePermissionError({
                    path: userDocRef.path,
                    operation: 'update',
                    requestResourceData: updateData,
                } satisfies SecurityRuleContext);
                errorEmitter.emit('permission-error', permissionError);
            })
            .finally(() => {
                setConnectingId(null);
            });
    };

    const handlePublish = (status: 'Draft' | 'Scheduled' | 'Posted') => {
        if (!user || !firestore) {
            toast({ variant: 'destructive', title: 'Registration Required', description: 'Please register your business account.' });
            router.push('/login');
            return;
        }

        if (!title || selectedPlatforms.length === 0) {
            toast({ variant: 'destructive', title: 'Details Missing', description: 'Add a title and select at least one platform.' });
            return;
        }

        const targetPlatforms = selectedPlatforms.filter(p => connectedAccounts[p]?.status === 'Connected');

        if (status !== 'Draft' && targetPlatforms.length === 0) {
            toast({ 
                variant: 'destructive', 
                title: 'Broadcast Error', 
                description: 'None of your selected platforms are connected. Link accounts first.' 
            });
            return;
        }

        if (status === 'Scheduled' && (!scheduledDate || !scheduledTime)) {
            toast({ variant: 'destructive', title: 'Scheduling Error', description: 'Please select both date and time.' });
            return;
        }

        setIsSaving(true);
        const postData = {
            title,
            caption,
            tags,
            category,
            platforms: selectedPlatforms,
            broadcastedTo: targetPlatforms,
            mediaUrl: mediaPreview,
            thumbnailUrl: thumbnailPreview,
            reelsUrl: reelsPreview,
            reelsThumbUrl: reelsThumbPreview,
            status,
            mediaType,
            targeting: { ageFrom, ageTo, location },
            scheduling: status === 'Scheduled' ? { date: scheduledDate, time: scheduledTime } : null,
            vendorId: user.uid,
            createdAt: serverTimestamp()
        };

        const colRef = collection(firestore, 'users', user.uid, 'socialPosts');
        // Mutation call - not using await
        addDoc(colRef, postData)
            .then(() => {
                toast({ 
                    title: `Post ${status} Successfully ✓`, 
                    description: status === 'Posted' 
                        ? 'Directly published to active nodes.' 
                        : (status === 'Scheduled' ? `Post set for ${scheduledDate} at ${scheduledTime}` : 'Draft saved.') 
                });
                
                if (status === 'Posted' || status === 'Scheduled') {
                    setTopic(''); setTitle(''); setCaption(''); setTags(''); setMediaPreview(null); setThumbnailPreview(null);
                    setReelsPreview(null); setReelsThumbPreview(null);
                    setScheduledDate(''); setScheduledTime('');
                }
            })
            .catch(async (error: any) => {
                console.error("Publish social post error:", error);
                 const permissionError = new FirestorePermissionError({
                    path: colRef.path,
                    operation: 'create',
                    requestResourceData: postData,
                } satisfies SecurityRuleContext);
                errorEmitter.emit('permission-error', permissionError);
            })
            .finally(() => {
                setIsSaving(false);
            });
    };

    const handleDeletePost = async (id: string) => {
        if (!user || !firestore) return;
        try {
            await deleteDoc(doc(firestore, 'users', user.uid, 'socialPosts', id));
            toast({ title: 'Schedule Cancelled', variant: 'destructive' });
        } catch (e) {
            console.error("Delete social post error:", e);
            toast({ variant: 'destructive', title: 'Action Failed' });
        }
    };

    const allPlatforms = platformCategories.flatMap(c => c.items);

    return (
        <div className="h-full bg-[#0d1117] text-white overflow-hidden selection:bg-blue-600">
            <ScrollArea className="h-full">
                <div className="p-4 sm:p-10 max-w-[1600px] mx-auto space-y-12 pb-32">
                    
                    {/* Header */}
                    <div className="flex flex-col md:flex-row items-center justify-between gap-6 border-b border-[#30363d] pb-10">
                        <div className="flex items-center gap-5">
                            <div className="p-5 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-[2rem] shadow-[0_20px_50px_rgba(37,99,235,0.3)] transform hover:rotate-6 transition-transform">
                                <Share2 className="w-10 h-10 text-white" />
                            </div>
                            <div>
                                <h1 className="text-4xl sm:text-6xl font-black italic uppercase tracking-tighter text-white leading-none">Universal Broadcast</h1>
                                <p className="text-[11px] font-black text-gray-500 uppercase tracking-[0.5em] mt-3">Neural Social Multimedia Suite V4.8 PRO</p>
                            </div>
                        </div>
                        <Badge className="bg-blue-600/10 text-blue-500 border-2 border-blue-500/20 px-8 py-3 rounded-2xl font-black tracking-widest text-xs animate-pulse">AUTH-SYNC ACTIVE ✓</Badge>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                        
                        {/* LEFT: CONTENT & CHANNELS */}
                        <div className="lg:col-span-7 space-y-12">
                            
                            {/* CHANNEL CONNECTION HUB */}
                            <Card className="bg-[#161b22] border-[#30363d] rounded-[3rem] border-b-[12px] border-black p-8 sm:p-12 space-y-10 overflow-hidden group hover:border-blue-600/40 transition-all">
                                <div className="space-y-3 relative z-10">
                                    <div className="flex items-center gap-5">
                                        <div className="p-4 bg-blue-600/20 rounded-3xl"><Link2 className="w-8 h-8 text-blue-500" /></div>
                                        <CardTitle className="text-2xl font-black italic uppercase text-white tracking-[0.2em]">Channel Connection Hub</CardTitle>
                                    </div>
                                    <p className="text-[10px] font-black text-[#FF8C00] uppercase tracking-widest ml-20">Authorize Profiles for Direct Publishing</p>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 relative z-10">
                                    {allPlatforms.map(p => {
                                        const isLinked = connectedAccounts[p.id]?.status === 'Connected';
                                        return (
                                            <div key={p.id} className={cn(
                                                "p-6 rounded-[2rem] border-4 transition-all group/item relative",
                                                isLinked ? "bg-blue-600/5 border-blue-600/30" : "bg-black/20 border-[#30363d] hover:border-blue-600/50"
                                            )}>
                                                {isLinked && <Badge className="absolute -top-4 -right-3 bg-blue-600 text-white border-none font-black text-[9px] px-4 py-1.5 shadow-xl animate-pulse">CONNECTED ✓</Badge>}
                                                <div className="flex items-center gap-4 mb-5">
                                                    <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center shadow-xl", p.color)}>
                                                        <p.icon className="w-6 h-6 text-white" />
                                                    </div>
                                                    <span className="text-[10px] font-black uppercase italic tracking-widest text-[#FF8C00]">{p.label} Node</span>
                                                </div>
                                                <div className="flex gap-3">
                                                    <div className="relative flex-1">
                                                        <AtSign className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-600" />
                                                        <Input 
                                                            placeholder="Username" 
                                                            value={handleInputs[p.id] || connectedAccounts[p.id]?.handle || ''}
                                                            onChange={e => setHandleInputs({...handleInputs, [p.id]: e.target.value})}
                                                            className="h-12 bg-black/60 border-none pl-12 text-sm font-black italic rounded-xl text-white" 
                                                            disabled={isLinked && !connectingId}
                                                        />
                                                    </div>
                                                    {isLinked ? (
                                                        <Button size="icon" variant="destructive" className="h-12 w-12 rounded-xl" onClick={() => handleDisconnectAccount(p.id)} disabled={connectingId === p.id}>
                                                            <Trash2 className="w-5 h-5" />
                                                        </Button>
                                                    ) : (
                                                        <Button size="sm" onClick={() => handleConnectAccount(p.id)} disabled={connectingId === p.id} className="h-12 px-6 rounded-xl font-black uppercase text-[10px] bg-blue-600 hover:bg-blue-700 text-white shadow-xl">
                                                            {connectingId === p.id ? <Loader2 className="w-4 h-4 animate-spin" /> : 'LINK NODE'}
                                                        </Button>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </Card>

                            {/* AI ENGINE & TEXT */}
                            <Card className="bg-[#161b22] border-[#30363d] rounded-[3rem] border-b-12 border-black p-8 sm:p-12 space-y-10 hover:border-cyan-500/40 transition-all">
                                <div className="space-y-6">
                                    <Label className="text-[10px] font-black uppercase text-[#FF8C00] tracking-widest flex items-center gap-3"><Sparkles className="w-5 h-5 text-cyan-500"/> AI Neural Prompt Engine</Label>
                                    <Textarea 
                                        placeholder="Type your viral idea... e.g. New tattoo design alert" 
                                        value={topic}
                                        onChange={e => setTopic(e.target.value)}
                                        className="bg-[#0d1117] min-h-[120px] p-6 text-lg font-black italic border-2 border-[#30363d] rounded-[1.5rem] text-white focus:border-cyan-500"
                                    />
                                    <Button onClick={handleAiMagic} disabled={isAiGenerating} className="w-full h-20 bg-cyan-600 hover:bg-cyan-700 text-white font-black uppercase tracking-[0.2em] rounded-2xl shadow-2xl border-b-8 border-cyan-950 active:border-b-0 active:translate-y-2 transition-all">
                                        {isAiGenerating ? <Loader2 className="w-8 h-8 animate-spin mr-3" /> : <Zap className="w-8 h-8 mr-3" />}
                                        {isAiGenerating ? 'ANALYZING...' : 'GENERATE AI MASTER SCRIPT'}
                                    </Button>
                                </div>

                                <div className="pt-10 border-t-2 border-[#30363d] space-y-8">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                                        <div className="space-y-3">
                                            <Label className="text-[10px] font-black uppercase text-[#FF8C00] tracking-widest">Master Headline</Label>
                                            <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="TITLE" className="h-16 bg-[#0d1117] border-2 border-[#30363d] rounded-2xl font-black italic text-cyan-500 px-6 text-lg" />
                                        </div>
                                        <div className="space-y-3">
                                            <Label className="text-[10px] font-black uppercase text-[#FF8C00] tracking-widest">Category</Label>
                                            <Select value={category} onValueChange={setCategory}>
                                                <SelectTrigger className="h-16 bg-[#0d1117] border-2 border-[#30363d] rounded-2xl font-black uppercase text-xs text-[#FF8C00] px-6">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent className="bg-[#161b22] border-[#30363d] text-white">
                                                    {postCategories.map(cat => (
                                                        <SelectItem key={cat} value={cat} className="text-[10px] font-black uppercase italic p-3">{cat}</SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>
                                    <div className="space-y-3">
                                        <Label className="text-[10px] font-black uppercase text-[#FF8C00] tracking-widest">Neural Tags</Label>
                                        <Input value={tags} onChange={e => setTags(e.target.value)} placeholder="#art #viral" className="h-16 bg-[#0d1117] border-2 border-[#30363d] rounded-2xl font-mono text-xs text-green-500 px-6" />
                                    </div>
                                    <div className="space-y-3">
                                        <Label className="text-[10px] font-black uppercase text-[#FF8C00] tracking-widest">Narrative (Caption)</Label>
                                        <Textarea value={caption} onChange={e => setCaption(e.target.value)} placeholder="ENTER CAPTION..." className="min-h-[200px] bg-[#0d1117] border-2 border-[#30363d] rounded-2xl text-base font-medium p-6" />
                                    </div>
                                </div>
                            </Card>

                            {/* MEDIA HUB */}
                            <Card className="bg-[#161b22] border-[#30363d] rounded-[3rem] border-b-12 border-black p-8 sm:p-12 space-y-10 hover:border-purple-600/40 transition-all">
                                <div className="flex items-center justify-between">
                                    <CardTitle className="text-2xl font-black italic uppercase text-white tracking-[0.2em] flex items-center gap-4">
                                        <Film className="w-8 h-8 text-purple-500" /> Multi-Media Hub
                                    </CardTitle>
                                    <div className="flex gap-2 bg-black/60 p-2 rounded-2xl border border-white/5">
                                        <Button variant={mediaType === 'photo' ? 'default' : 'ghost'} size="sm" onClick={() => setMediaType('photo')} className={cn("h-12 px-6 text-[10px] font-black uppercase rounded-xl", mediaType === 'photo' && "bg-purple-600 text-white shadow-xl")}>PHOTO</Button>
                                        <Button variant={mediaType === 'video' ? 'default' : 'ghost'} size="sm" onClick={() => setMediaType('video')} className={cn("h-12 px-6 text-[10px] font-black uppercase rounded-xl", mediaType === 'video' && "bg-indigo-600 text-white shadow-xl")}>VIDEO</Button>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                                    <div className="space-y-5">
                                        <div className="flex justify-between items-center"><Label className="text-[10px] font-black uppercase text-[#FF8C00] tracking-widest">Visual Asset</Label><Badge className="bg-red-600/20 text-red-500 border-none font-black text-[9px]">MAX 5MB</Badge></div>
                                        <div onClick={() => mediaInputRef.current?.click()} className="relative aspect-video rounded-[2.5rem] border-4 border-dashed border-[#30363d] bg-[#0d1117] flex flex-col items-center justify-center cursor-pointer group overflow-hidden hover:border-purple-500/50 transition-all">
                                            {mediaPreview ? (
                                                mediaType === 'photo' ? <Image src={mediaPreview} alt="P" fill className="object-cover" unoptimized /> : <video src={mediaPreview} className="w-full h-full object-cover" autoPlay muted loop />
                                            ) : (
                                                <div className="flex flex-col items-center gap-5 text-gray-600 group-hover:text-purple-500 transition-colors"><UploadCloud className="w-16 h-16" /><span className="text-[10px] font-black uppercase tracking-widest">DROP OR CLICK</span></div>
                                            )}
                                        </div>
                                        <input ref={mediaInputRef} type="file" className="hidden" accept={mediaType === 'photo' ? 'image/*' : 'video/*'} onChange={handleMediaUpload} />
                                    </div>

                                    <div className={cn("space-y-5", mediaType === 'photo' && "opacity-30 pointer-events-none")}>
                                        <Label className="text-[10px] font-black uppercase text-[#FF8C00] tracking-widest">Video Cover Page*</Label>
                                        <div onClick={() => thumbInputRef.current?.click()} className="relative aspect-video rounded-[2.5rem] border-4 border-dashed border-[#FF8C00]/30 bg-[#0d1117] flex flex-col items-center justify-center cursor-pointer overflow-hidden hover:border-[#FF8C00]/60 transition-all">
                                            {thumbnailPreview ? <Image src={thumbnailPreview} alt="T" fill className="object-cover" unoptimized /> : <Tag className="w-12 h-12 text-gray-600" />}
                                        </div>
                                        <input ref={thumbInputRef} type="file" className="hidden" accept="image/*" onChange={handleThumbUpload} />
                                    </div>
                                </div>
                            </Card>

                            {/* REELS HUB */}
                            <Card className="bg-[#161b22] border-[#30363d] rounded-[3.5rem] border-b-15 border-black p-8 sm:p-12 space-y-10 hover:border-pink-600/40 transition-all">
                                <div className="space-y-3">
                                    <div className="flex items-center gap-5">
                                        <div className="p-4 bg-pink-600/20 rounded-[1.5rem]"><Scissors className="w-8 h-8 text-pink-500" /></div>
                                        <CardTitle className="text-3xl font-black italic uppercase text-white tracking-[0.1em]">Neural Reels Hub</CardTitle>
                                    </div>
                                    <p className="text-[10px] font-black text-[#FF8C00] uppercase tracking-widest ml-20">Dedicated Vertical Short Module</p>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-10 pt-6">
                                    <div className="space-y-5">
                                        <Label className="text-[10px] font-black uppercase text-[#FF8C00] tracking-widest">Vertical Video (9:16)</Label>
                                        <div onClick={() => reelsInputRef.current?.click()} className="relative aspect-[9/16] max-h-[500px] w-full rounded-[2.5rem] border-4 border-dashed border-pink-500/20 bg-black/60 flex flex-col items-center justify-center cursor-pointer group overflow-hidden hover:border-pink-500/50 transition-all">
                                            {reelsPreview ? <video src={reelsPreview} className="w-full h-full object-cover" autoPlay muted loop /> : <VideoIcon className="w-16 h-16 text-gray-700" />}
                                        </div>
                                        <input ref={reelsInputRef} type="file" className="hidden" accept="video/*" onChange={handleReelsUpload} />
                                    </div>

                                    <div className="space-y-5">
                                        <Label className="text-[10px] font-black uppercase text-[#FF8C00] tracking-widest">Reel Cover Thumbnail</Label>
                                        <div onClick={() => reelsThumbRef.current?.click()} className="relative aspect-[9/16] max-h-[500px] w-full rounded-[2.5rem] border-4 border-dashed border-pink-500/10 bg-black/60 flex flex-col items-center justify-center cursor-pointer overflow-hidden hover:border-pink-400/40 transition-all">
                                            {reelsThumbPreview ? <Image src={reelsThumbPreview} alt="RT" fill className="object-cover" unoptimized /> : <ImageIcon className="w-14 h-14 text-gray-800" />}
                                        </div>
                                        <input ref={reelsThumbRef} type="file" className="hidden" accept="image/*" onChange={handleReelsThumbUpload} />
                                    </div>
                                </div>
                            </Card>
                        </div>

                        {/* RIGHT: PREVIEW & TARGETING */}
                        <div className="lg:col-span-5 space-y-12">
                            
                            {/* TARGETS GRID */}
                            <Card className="bg-[#161b22] border-[#30363d] rounded-[3.5rem] border-b-15 border-black p-8 sm:p-12 space-y-10 hover:border-green-600/40 transition-all shadow-2xl">
                                <div className="space-y-3 relative z-10">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-5">
                                            <div className="p-4 bg-green-600/20 rounded-[1.5rem]"><Globe className="w-8 h-8 text-green-500" /></div>
                                            <CardTitle className="text-2xl font-black italic uppercase text-white tracking-[0.2em]">Active Channels</CardTitle>
                                        </div>
                                        <Button variant="ghost" size="sm" onClick={toggleAllPlatforms} className="h-10 px-6 rounded-xl text-[10px] font-black uppercase text-blue-500 border-2 border-dashed border-blue-500/20">Select All</Button>
                                    </div>
                                    <p className="text-[10px] font-black text-[#FF8C00] uppercase tracking-widest ml-20">Select Broadcasting Nodes</p>
                                </div>

                                <div className="grid grid-cols-4 gap-4 relative z-10">
                                    {allPlatforms.map(p => {
                                        const isSelected = selectedPlatforms.includes(p.id);
                                        const isLinked = connectedAccounts[p.id]?.status === 'Connected';
                                        return (
                                            <div key={p.id} onClick={() => togglePlatform(p.id)} className={cn("p-4 rounded-2xl flex flex-col items-center justify-center gap-3 cursor-pointer transition-all border-4 relative", isSelected ? "bg-green-600/10 border-green-600 shadow-xl" : "bg-black/40 border-transparent opacity-40 grayscale hover:opacity-100 hover:grayscale-0")}>
                                                {isLinked && <div className="absolute top-2 right-2 w-3 h-3 rounded-full bg-green-500 animate-pulse shadow-[0_0_15px_rgba(34,197,94,1)]"></div>}
                                                <p.icon className={cn("w-8 h-8 transition-transform", isSelected ? "text-green-500" : "text-gray-600")} />
                                                <span className="text-[8px] font-black uppercase tracking-widest text-center truncate italic">{p.label}</span>
                                            </div>
                                        );
                                    })}
                                </div>

                                <div className="pt-10 border-t-2 border-white/5 space-y-8 relative z-10">
                                    <h3 className="text-[10px] font-black uppercase text-[#FF8C00] tracking-widest flex items-center gap-4"><Target className="w-5 h-5 text-red-500"/> Global Targeting Protocol</h3>
                                    <div className="grid grid-cols-2 gap-8">
                                        <div className="space-y-3">
                                            <Label className="text-[10px] font-black uppercase text-[#FF8C00] tracking-widest">Age Range</Label>
                                            <div className="flex gap-3 items-center">
                                                <Input value={ageFrom} onChange={e => setAgeFrom(e.target.value)} className="bg-black/60 border-none h-12 text-center font-black text-green-500 rounded-xl" />
                                                <span className="font-black text-gray-800">-</span>
                                                <Input value={ageTo} onChange={e => setAgeTo(e.target.value)} className="bg-black/60 border-none h-12 text-center font-black text-green-500 rounded-xl" />
                                            </div>
                                        </div>
                                        <div className="space-y-3">
                                            <Label className="text-[10px] font-black uppercase text-[#FF8C00] tracking-widest">Location Hub</Label>
                                            <div className="relative">
                                                <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-red-500" />
                                                <Input value={location} onChange={e => setLocation(e.target.value)} className="bg-black/60 border-none h-12 pl-12 font-black text-[12px] uppercase text-blue-400 rounded-xl" />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </Card>

                            {/* PREVIEW SIMULATOR */}
                            <Card className="bg-black border-[#30363d] border-b-20 border-black rounded-[4rem] overflow-hidden shadow-[0_60px_120px_-30px_rgba(0,0,0,1)] relative h-fit sticky top-24 hover:border-blue-600/30 transition-all">
                                <CardHeader className="bg-[#161b22] p-8 border-b border-white/5 space-y-6">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-4">
                                            <div className="p-3 bg-blue-600/20 rounded-2xl animate-pulse"><Eye className="w-6 h-6 text-blue-500" /></div>
                                            <CardTitle className="text-xl font-black italic uppercase text-white tracking-[0.3em]">Neural Ads Preview</CardTitle>
                                        </div>
                                        <div className="flex gap-2 bg-black/60 p-2 rounded-2xl border border-white/10 shadow-inner">
                                            <Button variant={previewMode === 'single' ? 'default' : 'ghost'} size="sm" onClick={() => setPreviewMode('single')} className={cn("h-10 px-5 text-[10px] font-black uppercase rounded-xl", previewMode === 'single' && "bg-blue-600 text-white shadow-xl")}>FOCUS</Button>
                                            <Button variant={previewMode === 'grid' ? 'default' : 'ghost'} size="sm" onClick={() => setPreviewMode('grid')} className={cn("h-10 px-5 text-[10px] font-black uppercase rounded-xl", previewMode === 'grid' && "bg-indigo-600 text-white shadow-xl")}><Layout className="w-4 h-4 mr-2" /> MATRIX</Button>
                                        </div>
                                    </div>
                                </CardHeader>
                                
                                <CardContent className="p-6 sm:p-12 bg-[#0d1117] min-h-[600px]">
                                    {previewMode === 'single' ? (
                                        <div className={cn("transition-all duration-700 w-full max-w-[400px] mx-auto", allPlatforms.find(p => p.id === previewPlatform)?.ratio || "aspect-square")}>
                                            <MockPostLayout 
                                                platformId={previewPlatform} 
                                                mediaUrl={(previewPlatform === 'whatsapp' || previewPlatform === 'snapchat' || previewPlatform === 'josh' || previewPlatform === 'moj' || previewPlatform === 'instagram') ? (reelsPreview || mediaPreview) : (mediaPreview || reelsPreview)} 
                                                mediaType={mediaType} 
                                                thumbnailUrl={(previewPlatform === 'whatsapp' || previewPlatform === 'snapchat' || previewPlatform === 'josh' || previewPlatform === 'moj' || previewPlatform === 'instagram') ? (reelsThumbPreview || thumbnailPreview) : (thumbnailPreview || reelsThumbPreview)}
                                                title={title} caption={caption} tags={tags} category={category} location={location} 
                                                handle={connectedAccounts[previewPlatform]?.handle} profileUrl={businessDetails.logo}
                                            />
                                        </div>
                                    ) : (
                                        <div className="flex flex-col gap-16 overflow-y-auto max-h-[850px] p-4 custom-scrollbar">
                                            {selectedPlatforms.map(pId => {
                                                const plat = allPlatforms.find(p => p.id === pId);
                                                if (!plat) return null;
                                                const isVerticalPlat = pId === 'whatsapp' || pId === 'snapchat' || pId === 'josh' || pId === 'moj' || pId === 'instagram' || pId === 'youtube';
                                                const effectiveMedia = isVerticalPlat ? (reelsPreview || mediaPreview) : (mediaPreview || reelsPreview);
                                                const effectiveThumb = isVerticalPlat ? (reelsThumbPreview || thumbnailPreview) : (thumbnailPreview || reelsThumbPreview);
                                                return (
                                                    <div key={pId} className="space-y-6">
                                                        <div className="flex items-center justify-between px-4"><span className="text-sm font-black uppercase text-blue-400 flex items-center gap-3 italic"><plat.icon className="w-5 h-5" /> {plat.label} Preview</span><Badge className="bg-gray-800 text-[10px] font-mono border-none px-4 py-1.5 text-gray-400">{plat.dim}</Badge></div>
                                                        <div className={cn("w-full transition-all max-w-[450px] mx-auto", plat.ratio)}>
                                                            <MockPostLayout 
                                                                platformId={pId} mediaUrl={effectiveMedia} mediaType={mediaType} thumbnailUrl={effectiveThumb} title={title} caption={caption} tags={tags} category={category} location={location} 
                                                                handle={connectedAccounts[pId]?.handle} profileUrl={businessDetails.logo}
                                                            />
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </CardContent>
                                
                                <CardFooter className="bg-[#161b22] p-8 border-t border-white/5 space-y-8 flex flex-col">
                                    <div className="grid grid-cols-2 gap-6 bg-black/60 p-6 rounded-[2rem] border-2 border-white/5 w-full shadow-inner">
                                        <div className="space-y-3">
                                            <Label className="text-[10px] font-black uppercase text-[#FF8C00] tracking-widest flex items-center gap-3"><Calendar className="w-4 h-4 text-blue-500"/> Temporal Date</Label>
                                            <Input type="date" value={scheduledDate} onChange={e => setScheduledDate(e.target.value)} className="bg-transparent border-2 border-[#30363d] h-12 text-[12px] font-black text-orange-500 rounded-xl px-4" />
                                        </div>
                                        <div className="space-y-3">
                                            <Label className="text-[10px] font-black uppercase text-[#FF8C00] tracking-widest flex items-center gap-3"><Clock className="w-4 h-4 text-blue-500"/> Neural Time</Label>
                                            <Input type="time" value={scheduledTime} onChange={e => setScheduledTime(e.target.value)} className="bg-transparent border-2 border-[#30363d] h-12 text-[12px] font-black text-orange-500 rounded-xl px-4" />
                                        </div>
                                    </div>
                                    <div className="space-y-5 w-full">
                                        <Button onClick={() => handlePublish('Posted')} disabled={isSaving} className="w-full h-24 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase tracking-[0.4em] text-xl rounded-[1.5rem] shadow-2xl border-b-[10px] border-blue-950 active:border-b-0 active:translate-y-3 transition-all group overflow-hidden relative">
                                            {isSaving ? <Loader2 className="w-8 h-8 animate-spin" /> : <Send className="mr-4 w-8 h-8 group-hover:-rotate-12 transition-transform" />} BROADCAST NOW
                                        </Button>
                                        <div className="grid grid-cols-2 gap-6">
                                            <Button onClick={() => handlePublish('Draft')} variant="outline" className="h-16 border-2 border-[#30363d] bg-white/5 text-gray-400 font-black uppercase text-[11px] tracking-[0.3em] rounded-2xl transition-all active:translate-y-1">SAVE DRAFT</Button>
                                            <Button onClick={() => handlePublish('Scheduled')} variant="outline" className="h-16 border-2 border-orange-500/30 bg-orange-500/5 text-orange-500 font-black uppercase text-[11px] tracking-[0.3em] rounded-2xl transition-all active:translate-y-1">SCHEDULE SYNC</Button>
                                        </div>
                                    </div>
                                </CardFooter>
                            </Card>
                        </div>
                    </div>

                    {/* --- NEURAL SCHEDULING QUEUE LIST --- */}
                    <div className="space-y-8 pt-12 border-t border-[#30363d]">
                        <div className="flex items-center gap-5">
                            <div className="p-4 bg-orange-600/20 rounded-3xl"><ListTodo className="w-8 h-8 text-orange-500" /></div>
                            <div>
                                <h2 className="text-3xl font-black italic uppercase tracking-tighter text-white">Neural Scheduling Queue</h2>
                                <p className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.5em]">Live Temporal Sync Logs</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                            {isPostsLoading ? (
                                <div className="col-span-full py-20 text-center"><Loader2 className="w-12 h-12 animate-spin mx-auto text-orange-500" /></div>
                            ) : scheduledPosts.length > 0 ? (
                                scheduledPosts.map((post) => (
                                    <Card key={post.id} className="bg-[#161b22] border-[#30363d] rounded-[2.5rem] border-b-8 border-black p-6 hover:border-orange-500 transition-all group overflow-hidden relative">
                                        <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-20 transition-opacity"><Clock className="w-20 h-20" /></div>
                                        <div className="space-y-6 relative z-10">
                                            <div className="flex justify-between items-start">
                                                <Badge className="bg-orange-600/20 text-orange-500 border-none font-black text-[9px] px-3 py-1">SCHEDULED SYNC ✓</Badge>
                                                <Button size="icon" variant="ghost" onClick={() => handleDeletePost(post.id)} className="h-9 w-9 text-red-500 hover:bg-red-500/10 rounded-full"><Trash2 className="w-4 h-4" /></Button>
                                            </div>
                                            <div className="space-y-2">
                                                <h4 className="text-lg font-black uppercase italic text-white truncate">{post.title}</h4>
                                                <div className="flex items-center gap-3 text-blue-500">
                                                    <Calendar className="w-4 h-4" />
                                                    <span className="text-[10px] font-black tracking-widest">{post.scheduling?.date}</span>
                                                    <Clock className="w-4 h-4 ml-2" />
                                                    <span className="text-[10px] font-black tracking-widest">{post.scheduling?.time}</span>
                                                </div>
                                            </div>
                                            <div className="pt-4 border-t border-white/5 flex items-center justify-between">
                                                <div className="flex -space-x-2">
                                                    {post.platforms.map((p: string) => {
                                                        const plat = allPlatforms.find(ap => ap.id === p);
                                                        return plat ? <div key={p} className={cn("w-8 h-8 rounded-full border-2 border-[#161b22] flex items-center justify-center shadow-lg", plat.color)}><plat.icon className="w-4 h-4 text-white" /></div> : null;
                                                    })}
                                                </div>
                                                <Badge className="bg-gray-800 text-gray-500 border-none text-[8px] font-black uppercase italic">{post.category}</Badge>
                                            </div>
                                        </div>
                                    </Card>
                                ))
                            ) : (
                                <div className="col-span-full py-24 text-center opacity-30 grayscale border-2 border-dashed border-[#30363d] rounded-[3rem]">
                                    <div className="p-8 bg-white/5 rounded-full w-fit mx-auto mb-6"><PlaySquare className="w-16 h-16 text-gray-600" /></div>
                                    <p className="text-sm font-black uppercase tracking-[0.5em] italic">Queue Empty • Awaiting Temporal Commands</p>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="text-center opacity-40 pt-20 pb-10 border-t border-[#30363d]">
                        <p className="text-[10px] font-black text-gray-700 uppercase tracking-[0.8em] italic">Supreme Business Suite • Neural Sync V4.8 PRO</p>
                    </div>
                </div>
            </ScrollArea>
        </div>
    );
}

function MockPostLayout({ platformId, mediaUrl, mediaType, thumbnailUrl, title, caption, tags, category, location, handle, profileUrl }: any) {
    const isYoutube = platformId === 'youtube';
    const isShortsCompatible = platformId === 'instagram' || platformId === 'whatsapp' || platformId === 'snapchat' || platformId === 'josh' || platformId === 'moj' || platformId === 'youtube';
    
    const hasMedia = !!mediaUrl;
    const hasThumb = !!thumbnailUrl;
    const showInteractiveOverlay = hasMedia || hasThumb;
    const displayHandle = handle ? `@${handle}` : 'Supreme_Business';

    return (
        <div className="bg-[#161b22] rounded-[2.5rem] border-[10px] border-black shadow-2xl overflow-hidden flex flex-col h-full group/card relative transition-all hover:scale-[1.02]">
            {!isShortsCompatible && (
                <div className="p-5 flex items-center justify-between border-b-2 border-white/5 bg-black/20">
                    <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full bg-gray-800 border-2 border-white/20 shadow-xl overflow-hidden flex items-center justify-center">
                            {profileUrl ? <Image src={profileUrl} alt="P" width={40} height={40} className="object-cover" unoptimized /> : <AtSign className="w-5 h-5 text-gray-600" />}
                        </div>
                        <div>
                            <p className="text-[12px] font-black uppercase tracking-widest text-white italic truncate max-w-[150px]">{displayHandle}</p>
                            <p className="text-[8px] text-gray-500 font-bold uppercase flex items-center gap-2"><Globe className="w-2.5 h-2.5 text-blue-500"/> {location}</p>
                        </div>
                    </div>
                    <div className="p-2 hover:bg-white/5 rounded-full cursor-pointer transition-colors"><MoreVertical className="w-5 h-5 text-gray-600" /></div>
                </div>
            )}

            <div className="flex-1 bg-black relative flex items-center justify-center overflow-hidden min-h-[350px]">
                {hasMedia ? (
                    mediaType === 'photo' ? (
                        <div className="relative w-full h-full"><Image src={mediaUrl} alt="P" fill className="object-cover" unoptimized /></div>
                    ) : (
                        <div className="relative w-full h-full"><video src={mediaUrl} poster={thumbnailUrl || undefined} className="w-full h-full object-cover" autoPlay muted loop /></div>
                    )
                ) : hasThumb ? (
                    <div className="relative w-full h-full"><Image src={thumbnailUrl} alt="C" fill className="object-cover" unoptimized /></div>
                ) : (
                    <div className="flex flex-col items-center gap-6 opacity-10 animate-pulse transition-all">
                        <div className="p-8 border-4 border-dashed border-white/20 rounded-full"><ImageIcon className="w-24 h-24" /></div>
                        <span className="text-11px font-black uppercase tracking-[0.4em] italic text-white">Awaiting Input Signal</span>
                    </div>
                )}

                {isShortsCompatible && showInteractiveOverlay && (
                    <>
                        <div className="absolute right-4 bottom-24 flex flex-col items-center gap-8 z-10">
                            <div className="flex flex-col items-center gap-2 cursor-pointer group/icon">
                                <div className="p-3 bg-black/40 backdrop-blur-xl rounded-full border-2 border-white/10 shadow-2xl transition-all group-hover/icon:bg-pink-600"><Heart className="w-7 h-7 text-white" /></div>
                                <span className="text-[11px] font-black text-white shadow-sm">9.8K</span>
                            </div>
                            <div className="flex flex-col items-center gap-2 cursor-pointer group/icon">
                                <div className="p-3 bg-black/40 backdrop-blur-xl rounded-full border-2 border-white/10 shadow-2xl transition-all group-hover/icon:bg-blue-600"><MessageCircle className="w-7 h-7 text-white" /></div>
                                <span className="text-[11px] font-black text-white shadow-sm">450</span>
                            </div>
                            <div className="flex flex-col items-center gap-2 cursor-pointer group/icon">
                                <div className="p-3 bg-black/40 backdrop-blur-xl rounded-full border-2 border-white/10 shadow-2xl transition-all group-hover/icon:bg-indigo-600"><Send className="w-7 h-7 text-white" /></div>
                                <span className="text-[11px] font-black text-white italic">Share</span>
                            </div>
                            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-gray-800 to-black border-2 border-white/20 p-1.5 flex items-center justify-center shadow-2xl"><Music2 className="w-6 h-6 text-white" /></div>
                        </div>

                        <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black via-black/40 to-transparent z-10 space-y-4">
                            <div className="flex items-center gap-4">
                                <div className="w-10 h-10 rounded-full bg-gray-800 border-2 border-white shadow-2xl overflow-hidden flex items-center justify-center">
                                    {profileUrl ? <Image src={profileUrl} alt="A" width={40} height={40} className="object-cover" unoptimized /> : <AtSign className="w-4 h-4 text-gray-500" />}
                                </div>
                                <span className="text-sm font-black uppercase tracking-widest text-white italic shadow-lg truncate max-w-[150px]">{displayHandle}</span>
                                <Badge className="bg-white/20 text-white border-none font-black text-[9px] px-4 h-6 rounded-lg backdrop-blur-md">SUBSCRIBE</Badge>
                            </div>
                            <div className="space-y-2">
                                <p className="text-sm font-bold text-white line-clamp-2 italic">{caption || 'Neural narrative will populate here...'}</p>
                                <p className="text-[11px] font-black text-blue-400 italic tracking-wider">{tags}</p>
                            </div>
                            <div className="flex items-center gap-3 py-2 px-5 bg-black/40 backdrop-blur-md rounded-full border-2 border-white/5 w-fit">
                                <Music2 className="w-4 h-4 text-white animate-pulse" />
                                <div className="overflow-hidden w-40"><p className="text-[10px] font-black text-white uppercase tracking-[0.2em] whitespace-nowrap animate-marquee italic">Original Audio • Supreme Business Hub •</p></div>
                            </div>
                        </div>

                        <div className="absolute top-0 left-0 right-0 p-6 flex items-center justify-between z-10">
                            <X className="w-7 h-7 text-white/60 cursor-pointer" />
                            <div className="flex gap-6">
                                <span className="text-[11px] font-black uppercase text-white/40 cursor-pointer">Following</span>
                                <span className="text-[11px] font-black uppercase text-white border-b-4 border-blue-500 pb-1 cursor-pointer">For You</span>
                            </div>
                            <Search className="w-7 h-7 text-white/60 cursor-pointer" />
                        </div>
                    </>
                )}
            </div>

            {!isShortsCompatible && (
                <div className={cn("p-6 space-y-5 bg-black/30 backdrop-blur-xl transition-all duration-700", showInteractiveOverlay ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4 pointer-events-none")}>
                    <div className="flex justify-between items-center">
                        <div className="flex gap-6">
                            <div className="cursor-pointer hover:text-red-500 transition-colors"><Heart className="w-6 h-6 text-gray-500" /></div>
                            <div className="cursor-pointer hover:text-blue-500 transition-colors"><MessageSquare className="w-6 h-6 text-gray-500" /></div>
                            <div className="cursor-pointer hover:text-green-500 transition-colors"><Send className="w-6 h-6 text-gray-500" /></div>
                        </div>
                        <Badge className={cn("h-7 px-5 font-black text-[9px] uppercase tracking-widest shadow-xl rounded-full", isYoutube ? "bg-red-600" : "bg-blue-600")}>
                            {isYoutube ? 'Subscribe' : 'Learn More'}
                        </Badge>
                    </div>
                    <div className="space-y-3 pt-2 border-t border-white/5">
                        <div className="flex items-center gap-3"><Tag className="w-4 h-4 text-[#FF8C00]" /><span className="text-[10px] font-black text-[#FF8C00] uppercase tracking-[0.3em]">{category}</span></div>
                        <p className="text-[13px] font-black text-blue-500 uppercase italic tracking-tighter truncate drop-shadow-sm">{title || 'BROADCAST HEADLINE'}</p>
                        <p className="text-[10px] leading-relaxed text-gray-400 line-clamp-2 italic">{caption || 'Narrative will populate here...'}</p>
                        <p className="text-[9px] text-green-500 font-mono tracking-tighter truncate bg-green-500/5 px-2 py-1 rounded-lg border border-green-500/10">{tags}</p>
                    </div>
                </div>
            )}
        </div>
    );
}