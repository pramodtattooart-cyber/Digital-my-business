
'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { 
    Send, 
    Plus, 
    MessageSquare, 
    Trash2, 
    User, 
    Bot, 
    Loader2, 
    Paperclip, 
    X, 
    Image as ImageIcon,
    ChevronLeft,
    History,
    Zap,
    Download,
    Search,
    MoreVertical,
    Sparkles,
    Copy,
    Wand2,
    Scissors,
    Eraser,
    Maximize2,
    Share2,
    ShieldCheck
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useUser, useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import { 
    collection, 
    addDoc, 
    query, 
    orderBy, 
    serverTimestamp, 
    doc, 
    deleteDoc, 
    setDoc,
    limit
} from 'firebase/firestore';
import { generateChatResponse } from '@/ai/flows/chat-flow';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import Image from 'next/image';

export default function AiChatPage() {
    const { user } = useUser();
    const { firestore, areServicesAvailable } = useFirebase();
    const { toast } = useToast();

    const [activeChatId, setActiveChatId] = useState<string | null>(null);
    const [input, setInput] = useState('');
    const [isGenerating, setIsGenerating] = useState(false);
    const [attachedImage, setAttachedImage] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // --- FETCH CHAT SESSIONS ---
    const chatsQuery = useMemoFirebase(() => {
        if (!firestore || !user || !areServicesAvailable) return null;
        try {
            return query(collection(firestore, 'users', user.uid, 'chats'), orderBy('updatedAt', 'desc'));
        } catch (e) { console.error("Chats query error:", e); return null; }
    }, [firestore, user?.uid, areServicesAvailable]);

    const { data: chatSessions, isLoading: isChatsLoading } = useCollection(chatsQuery);

    // --- FETCH MESSAGES FOR ACTIVE CHAT ---
    const messagesQuery = useMemoFirebase(() => {
        if (!firestore || !user || !activeChatId || !areServicesAvailable) return null;
        try {
            return query(collection(firestore, 'users', user.uid, 'chats', activeChatId, 'messages'), orderBy('createdAt', 'asc'), limit(100));
        } catch (e) { console.error("Messages query error:", e); return null; }
    }, [firestore, user?.uid, activeChatId, areServicesAvailable]);

    const { data: messages, isLoading: isMessagesLoading } = useCollection(messagesQuery);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const handleCreateChat = async () => {
        if (!user || !firestore) return;
        const newChatRef = collection(firestore, 'users', user.uid, 'chats');
        const docRef = await addDoc(newChatRef, { title: 'New Mission Node', createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
        setActiveChatId(docRef.id);
    };

    const handleSendMessage = async (e?: React.FormEvent, overridePrompt?: string) => {
        e?.preventDefault();
        const promptText = overridePrompt || input;
        if (!promptText.trim() && !attachedImage) return;
        if (!user || !firestore || isGenerating) return;

        let currentChatId = activeChatId;
        if (!currentChatId) {
            const newChatRef = collection(firestore, 'users', user.uid, 'chats');
            const docRef = await addDoc(newChatRef, { title: promptText.slice(0, 30) + '...', createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
            currentChatId = docRef.id;
            setActiveChatId(currentChatId);
        }

        const messagesRef = collection(firestore, 'users', user.uid, 'chats', currentChatId, 'messages');
        const imageToUpload = attachedImage;
        setInput(''); setAttachedImage(null); setIsGenerating(true);

        try {
            await addDoc(messagesRef, { role: 'user', text: promptText, image: imageToUpload, createdAt: serverTimestamp() });
            const history = (messages || []).map(m => ({ role: m.role as 'user' | 'model', text: m.text, image: m.image }));
            const result = await generateChatResponse({ history, prompt: promptText, imageUri: imageToUpload || undefined });
            await addDoc(messagesRef, { role: 'model', text: result.text, image: result.generatedImage, actionPerformed: result.actionPerformed, createdAt: serverTimestamp() });
            await setDoc(doc(firestore, 'users', user.uid, 'chats', currentChatId), { updatedAt: serverTimestamp() }, { merge: true });
        } catch (error) {
            console.error("AI chat response error:", error);
            toast({ variant: 'destructive', title: "Signal lost with AI core." });
        } finally { setIsGenerating(false); }
    };

    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => setAttachedImage(reader.result as string);
            reader.readAsDataURL(file);
        }
    };

    const deleteChat = async (e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        if (!user || !firestore) return;
        await deleteDoc(doc(firestore, 'users', user.uid, 'chats', id));
        if (activeChatId === id) setActiveChatId(null);
    };

    const QuickTool = ({ icon: Icon, label, onClick, color = "bg-blue-600" }: any) => (
        <Button variant="outline" onClick={onClick} className="flex-1 flex flex-col items-center justify-center gap-2 h-16 sm:h-20 bg-card border-[2px] sm:border-[3px] border-black rounded-xl sm:rounded-2xl shadow-md sm:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:translate-x-[2px] hover:translate-y-[2px] transition-all">
            <div className={cn("p-1.5 sm:p-2 rounded-lg", color.replace('bg-', 'bg-').concat('/20'))}><Icon className={cn("w-4 h-4 sm:w-5 h-5", color.replace('bg-', 'text-'))} /></div>
            <span className="text-[7px] sm:text-[8px] font-black uppercase tracking-widest">{label}</span>
        </Button>
    );

    return (
        <div className="flex h-full bg-background text-foreground overflow-hidden transition-all duration-500 font-sans">
            <aside className={cn("w-full md:w-64 bg-card border-r-[4px] border-black flex flex-col z-30 transition-all", activeChatId ? "hidden md:flex" : "flex")}>
                <header className="p-4 border-b-[4px] border-black bg-black/5 flex flex-col gap-4">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-[#FF8C00] rounded-xl shadow-lg rotate-[-3deg] border-2 border-black text-black"><Wand2 className="w-6 h-6" /></div>
                        <h2 className="text-xl font-black italic uppercase tracking-tighter">Neural Hub</h2>
                    </div>
                    <Button onClick={handleCreateChat} className="w-full h-12 bg-white text-black hover:bg-gray-100 font-black uppercase rounded-lg shadow-[4px_4px_0px_0px_rgba(255,140,0,1)] border-2 border-black active:shadow-none active:translate-y-0.5 transition-all text-[10px]">
                        <Plus className="mr-2 w-5 h-5" /> NEW MISSION
                    </Button>
                </header>
                <ScrollArea className="flex-1">
                    <div className="p-2 space-y-2 pb-20">
                        {isChatsLoading ? Array(5).fill(0).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-xl" />) : chatSessions?.map(chat => (
                            <div key={chat.id} onClick={() => setActiveChatId(chat.id)} className={cn("group flex items-center justify-between p-3 rounded-xl cursor-pointer transition-all border-2 border-black", activeChatId === chat.id ? "bg-[#FF8C00] text-black shadow-lg" : "bg-black/5 hover:bg-black/10")}>
                                <div className="flex items-center gap-3 overflow-hidden">
                                    <History className="w-4 h-4 shrink-0" />
                                    <span className="text-[10px] font-black uppercase italic truncate w-32">{chat.title}</span>
                                </div>
                                <Button variant="ghost" size="icon" className="opacity-0 group-hover:opacity-100 hover:bg-black/10 rounded-lg h-7 w-7 text-red-500" onClick={(e) => deleteChat(e, chat.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
                            </div>
                        ))}
                    </div>
                </ScrollArea>
            </aside>

            <main className="flex-1 flex flex-col relative bg-background h-full">
                <header className="h-14 sm:h-16 border-b-[4px] border-black bg-card flex items-center justify-between px-4 sm:px-6 z-40 shadow-xl">
                    <div className="flex items-center gap-3">
                        <Button variant="ghost" size="icon" onClick={() => setActiveChatId(null)} className="md:hidden rounded-lg bg-black/5 h-8 w-8"><ChevronLeft className="w-5 h-5"/></Button>
                        <div className="p-2 bg-blue-600 rounded-xl shadow-lg transform rotate-[-2deg] border-2 border-black text-white"><Sparkles className="w-5 h-5" /></div>
                        <div><h2 className="text-sm sm:text-base font-black italic uppercase tracking-tighter leading-none">Supreme AI Assistant</h2><p className="text-[7px] font-black text-green-500 uppercase tracking-widest mt-1.5 animate-pulse">COGNITIVE CORE ACTIVE</p></div>
                    </div>
                </header>

                <ScrollArea className="flex-1 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] bg-repeat opacity-95">
                    <div className="max-w-4xl mx-auto p-4 sm:p-8 space-y-10 pb-40">
                        {!activeChatId ? (
                            <div className="h-full flex flex-col items-center justify-center pt-16 sm:pt-24 space-y-10 text-center animate-in fade-in zoom-in-95">
                                <div className="relative p-10 sm:p-14 bg-card border-4 border-[#FF8C00] rounded-[3rem] shadow-2xl rotate-[-4deg] group hover:rotate-0 transition-transform"><Wand2 className="w-24 h-24 sm:w-32 sm:h-32 text-[#FF8C00]" /></div>
                                <div className="space-y-3">
                                    <h1 className="text-3xl sm:text-6xl font-black italic uppercase tracking-tighter drop-shadow-2xl leading-none text-foreground">SUPREME INTELLIGENCE</h1>
                                    <p className="text-[8px] sm:text-[10px] font-bold text-gray-500 uppercase tracking-[0.6em] max-w-sm mx-auto leading-relaxed">COMMAND YOUR DIGITAL EMPIRE WITH NEURAL LOGIC</p>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6 w-full max-w-2xl px-4">
                                    <QuickTool icon={ImageIcon} label="Create Design" onClick={() => setInput("Generate a professional poster for my studio")} color="bg-pink-600" />
                                    <QuickTool icon={Eraser} label="Clear BG" onClick={() => toast({title: "Upload image first"})} color="bg-blue-600" />
                                    <QuickTool icon={Scissors} label="Tattoo Stencil" onClick={() => toast({title: "Upload image first"})} color="bg-emerald-600" />
                                    <QuickTool icon={Sparkles} label="Logo Builder" onClick={() => setInput("Design a supreme modern logo")} color="bg-orange-600" />
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-10">
                                {messages?.map((msg) => (
                                    <div key={msg.id} className={cn("flex w-full group animate-in slide-in-from-bottom-2", msg.role === 'user' ? "justify-end" : "justify-start")}>
                                        <div className={cn("flex flex-col gap-2 max-w-[90%] sm:max-w-[75%]", msg.role === 'user' ? "items-end" : "items-start")}>
                                            <Card className={cn("rounded-[1.5rem] border-b-[8px] border-black shadow-xl relative overflow-hidden transition-all", msg.role === 'user' ? "bg-[#FF8C00] text-black border-orange-950 rounded-tr-none" : "bg-card text-foreground border-black rounded-tl-none border-2 sm:border-4")}>
                                                <CardContent className="p-5 sm:p-8 space-y-4">
                                                    {(msg.image || msg.generatedImage) && <div className="relative aspect-video w-full rounded-xl overflow-hidden border-2 border-black bg-black"><Image src={msg.image || msg.generatedImage} alt="Media" fill className="object-contain" unoptimized /></div>}
                                                    <p className="text-sm sm:text-base font-bold leading-relaxed whitespace-pre-wrap italic">{msg.text}</p>
                                                </CardContent>
                                            </Card>
                                        </div>
                                    </div>
                                ))}
                                {isGenerating && <div className="flex justify-start animate-pulse"><div className="bg-card p-5 rounded-[1.5rem] rounded-tl-none border-[3px] border-black flex items-center gap-4 shadow-xl"><Loader2 className="w-6 h-6 text-blue-500 animate-spin" /><span className="text-[10px] font-black uppercase italic text-blue-400">Synthesizing Neural Logic...</span></div></div>}
                                <div ref={messagesEndRef} />
                            </div>
                        )}
                    </div>
                </ScrollArea>

                <footer className="p-3 sm:p-6 bg-card border-t-[4px] border-black relative z-40 shadow-2xl">
                    <div className="max-w-4xl mx-auto space-y-4">
                        {attachedImage && <div className="flex gap-4 p-4 bg-black/5 dark:bg-black/60 rounded-2xl border-2 border-dashed border-[#FF8C00]/30 animate-in slide-in-from-bottom-5"><div className="relative w-20 h-20 rounded-xl overflow-hidden border-2 border-black shadow-xl shrink-0"><Image src={attachedImage} alt="P" fill className="object-cover" unoptimized /><Button variant="destructive" size="icon" className="absolute top-1 right-1 h-6 w-6 rounded-lg" onClick={() => setAttachedImage(null)}><X className="w-3 h-3"/></Button></div></div>}
                        <form onSubmit={(e) => handleSendMessage(e)} className="relative group">
                            <div className="flex items-center gap-3 sm:gap-4 bg-black/5 dark:bg-black/40 border-[4px] border-black rounded-[2rem] p-2.5 sm:p-4 focus-within:border-[#FF8C00] transition-all shadow-xl">
                                <Button type="button" variant="ghost" size="icon" onClick={() => fileInputRef.current?.click()} className="h-10 w-10 sm:h-12 sm:w-12 rounded-xl bg-white/5 hover:bg-white/10 text-gray-400"><Paperclip className="w-5 h-5 sm:w-6 h-6" /></Button>
                                <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                                <Input placeholder="Execute Command..." value={input} onChange={e => setInput(e.target.value)} className="flex-1 bg-transparent border-none text-xs sm:text-lg font-black italic uppercase tracking-tighter focus-visible:ring-0 uppercase tracking-tighter" />
                                <Button disabled={(!input.trim() && !attachedImage) || isGenerating} className={cn("h-10 w-10 sm:h-14 sm:w-14 rounded-xl shadow-lg transition-all", (input.trim() || attachedImage) ? "bg-[#FF8C00] text-black border-orange-950" : "bg-white/5 text-gray-700 border-black")}>{isGenerating ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5 sm:w-6 h-6" />}</Button>
                            </div>
                        </form>
                    </div>
                </footer>
            </main>
        </div>
    );
}
