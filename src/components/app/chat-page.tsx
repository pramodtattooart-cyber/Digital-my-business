
'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { 
    Search, 
    Send, 
    Paperclip, 
    MoreVertical, 
    X, 
    Loader2, 
    MessageSquare, 
    Phone, 
    ChevronLeft,
    Zap,
    History,
    AtSign,
    ChevronRight,
    Smartphone,
    Store,
    Clock,
    MapPin,
    Bot,
    Trash2,
    ShieldCheck,
    MessageCircle,
    Instagram,
    Facebook,
    Globe,
    Link2,
    Sparkles,
    Plus
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useAppState } from '@/context/app-state-provider';
import { useUser, useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import { 
    collection, 
    addDoc, 
    query, 
    orderBy, 
    serverTimestamp, 
    doc, 
    updateDoc, 
    where, 
    limit,
    setDoc,
    onSnapshot
} from 'firebase/firestore';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { 
    Dialog, 
    DialogContent, 
    DialogHeader, 
    DialogTitle, 
    DialogDescription as UIDialogDescription,
    DialogFooter,
    DialogClose 
} from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';

export default function ChatPage() {
    const { firestore, areServicesAvailable } = useFirebase();
    const { user } = useUser();
    const { toast } = useToast();
    const { setHomeScreen, contacts, businessDetails } = useAppState();

    const [selectedChat, setSelectedChat] = useState<any | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [messageInput, setMessageInput] = useState('');
    const [isNewChatDialogOpen, setIsNewChatDialogOpen] = useState(false);
    const [mounted, setMounted] = useState(false);
    
    // --- AUTOMATION STATES ---
    const [autoReplies, setAutoReplies] = useState<{keyword: string, reply: string}[]>([]);
    const [welcomeMessage, setWelcomeMessage] = useState('🚩 जय श्री राम! हमारे स्टुडियो में आपका स्वागत है। हम आपकी क्या सेवा कर सकते हैं?');
    const [isWelcomeActive, setIsWelcomeActive] = useState(true);

    const messagesEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        setMounted(true);
        if (user && firestore && areServicesAvailable) {
            const configDocRef = doc(firestore, 'users', user.uid, 'config', 'chat_automation');
            const unsub = onSnapshot(configDocRef, (snap) => {
                if (snap.exists()) {
                    const data = snap.data();
                    setAutoReplies(data.autoReplies || []);
                    setWelcomeMessage(data.welcomeMessage || '');
                    setIsWelcomeActive(data.isWelcomeActive ?? true);
                }
            }, (error) => {
                console.error("Chat automation config snapshot error:", error);
            });
            return () => unsub();
        }
    }, [user, firestore, areServicesAvailable]);

    const chatsQuery = useMemoFirebase(() => {
        if (!firestore || !user || !areServicesAvailable) return null;
        return query(
            collection(firestore, 'chats'),
            where('participants', 'array-contains', user.uid),
            orderBy('updatedAt', 'desc')
        );
    }, [firestore, user?.uid, areServicesAvailable]);

    const { data: rawChats, isLoading: isChatsLoading } = useCollection<any>(chatsQuery);

    const activeChats = useMemo(() => {
        if (!rawChats || !user || !mounted) return [];
        return rawChats.map(chat => {
            const participants = chat.participants || [];
            const otherId = participants.find((p: string) => p !== user.uid) || 'System';
            const contact = contacts?.find(c => c.id === otherId);

            return {
                ...chat,
                otherParticipant: {
                    id: otherId,
                    name: contact?.name || `Contact #${otherId.slice(-4).toUpperCase()}`,
                    avatar: contact?.photo || `https://api.dicebear.com/7.x/avataaars/svg?seed=${otherId}`
                }
            };
        });
    }, [rawChats, user, mounted, contacts]);

    const messagesQuery = useMemoFirebase(() => {
        if (!firestore || !selectedChat || !areServicesAvailable) return null;
        return query(
            collection(firestore, 'chats', selectedChat.id, 'messages'),
            orderBy('createdAt', 'asc'),
            limit(100)
        );
    }, [firestore, selectedChat?.id, areServicesAvailable]);

    const { data: dbMessages } = useCollection<any>(messagesQuery);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [dbMessages]);

    const handleSendMessage = async (e?: React.FormEvent) => {
        e?.preventDefault();
        const text = messageInput.trim();
        if (!text || !user || !selectedChat || !firestore) return;

        setMessageInput('');
        const chatRef = doc(firestore, 'chats', selectedChat.id);
        const messagesRef = collection(chatRef, 'messages');

        try {
            await addDoc(messagesRef, {
                senderId: user.uid,
                text,
                status: 'sent',
                createdAt: serverTimestamp()
            });

            await updateDoc(chatRef, {
                updatedAt: serverTimestamp(),
                lastMessage: { text, senderId: user.uid, timestamp: serverTimestamp() }
            });
        } catch (error) {
            console.error("Send chat message error:", error);
            toast({ variant: 'destructive', title: 'Failed to transmit signal.' });
        }
    };

    if (!mounted) return null;

    return (
        <div className="h-full bg-slate-50 dark:bg-[#050505] flex flex-col overflow-hidden font-sans transition-colors duration-500">
            
            <div className="bg-white dark:bg-[#161b22] border-b-[4px] border-black p-2 flex items-center justify-between px-6 shrink-0 z-50">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="icon" onClick={() => setHomeScreen('Home')} className="h-9 w-9 rounded-xl bg-black/5"><ChevronLeft className="w-5 h-5"/></Button>
                    <h2 className="text-xs sm:text-base font-black uppercase italic text-foreground tracking-tighter">Communication Hub</h2>
                </div>
                <Badge className="bg-green-600 text-white border-none font-black text-[8px] px-4 h-6 uppercase animate-pulse">Neural Sync Active ✓</Badge>
            </div>

            <div className="flex-1 flex overflow-hidden w-full relative">
                <aside className={cn(
                    "w-full md:w-[280px] lg:w-[350px] bg-white dark:bg-[#161b22] border-r-[4px] border-black flex flex-col z-30 transition-all",
                    selectedChat && "hidden md:flex"
                )}>
                    <div className="p-4 border-b-[4px] border-black space-y-3">
                        <div className="flex items-center justify-between">
                            <h2 className="text-lg font-black italic uppercase tracking-tighter">Inbox</h2>
                            <Button size="icon" onClick={() => setIsNewChatDialogOpen(true)} className="bg-[#e91e63] text-white rounded-xl h-9 w-9 shadow-lg border-b-4 border-pink-950 active:border-b-0"><Plus className="w-4 h-4"/></Button>
                        </div>
                        <div className="relative group">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
                            <Input placeholder="Search..." className="h-9 bg-black/5 border-none pl-10 rounded-xl text-[9px] font-bold uppercase" />
                        </div>
                    </div>
                    <ScrollArea className="flex-1">
                        <div className="p-2 space-y-1">
                            {activeChats.map(chat => (
                                <div 
                                    key={chat.id} 
                                    onClick={() => setSelectedChat(chat)}
                                    className={cn(
                                        "flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all border-b border-black/5",
                                        selectedChat?.id === chat.id ? "bg-blue-600/10 border-2 border-black shadow-lg" : "hover:bg-black/5"
                                    )}
                                >
                                    <Avatar className="h-10 w-10 border-2 border-black rounded-xl">
                                        <AvatarImage src={chat.otherParticipant?.avatar} />
                                        <AvatarFallback className="font-black">{chat.otherParticipant?.name?.[0]}</AvatarFallback>
                                    </Avatar>
                                    <div className="flex-1 overflow-hidden text-left">
                                        <div className="flex justify-between items-center mb-0.5">
                                            <span className="font-black text-[11px] uppercase italic truncate">{chat.otherParticipant?.name}</span>
                                        </div>
                                        <p className="text-[9px] text-gray-500 truncate italic font-medium">{chat.lastMessage?.text}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </ScrollArea>
                </aside>

                <main className={cn(
                    "flex-1 flex flex-col bg-[#e5ddd5] dark:bg-[#0b141a] relative h-full transition-all duration-500",
                    !selectedChat && "hidden md:flex items-center justify-center bg-[url('https://www.transparenttextures.com/patterns/cubes.png')]"
                )}>
                    {selectedChat ? (
                        <>
                            <header className="h-14 bg-white dark:bg-[#161b22] border-b-[4px] border-black flex items-center justify-between px-6 z-40 shadow-xl shrink-0">
                                <div className="flex items-center gap-3">
                                    <Button variant="ghost" size="icon" onClick={() => setSelectedChat(null)} className="md:hidden rounded-lg bg-black/5 h-8 w-8"><ChevronLeft className="w-5 h-5"/></Button>
                                    <Avatar className="h-9 w-9 border-2 border-black rounded-xl">
                                        <AvatarImage src={selectedChat.otherParticipant?.avatar} />
                                        <AvatarFallback className="font-black">{selectedChat.otherParticipant?.name?.[0]}</AvatarFallback>
                                    </Avatar>
                                    <div className="text-left">
                                        <h2 className="text-[11px] sm:text-sm font-black uppercase italic leading-none">{selectedChat.otherParticipant?.name}</h2>
                                        <p className="text-[7px] font-black text-green-500 uppercase tracking-widest mt-1">SIGNAL ACTIVE</p>
                                    </div>
                                </div>
                            </header>

                            <ScrollArea className="flex-1 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] bg-repeat opacity-95">
                                <div className="p-4 sm:p-8 space-y-6">
                                    {dbMessages?.map((msg: any) => {
                                        const isMe = msg.senderId === user?.uid;
                                        return (
                                            <div key={msg.id} className={cn("flex w-full group animate-in slide-in-from-bottom-2", isMe ? "justify-end" : "justify-start")}>
                                                <div className={cn(
                                                    "max-w-[85%] sm:max-w-[70%] p-3 rounded-2xl relative shadow-lg border-2 border-black border-b-4",
                                                    isMe ? "bg-blue-600 text-white rounded-tr-none border-blue-900" : "bg-white dark:bg-[#161b22] text-foreground rounded-tl-none border-black/10"
                                                )}>
                                                    <p className="text-xs font-bold italic">{msg.text}</p>
                                                    <div className="flex items-center justify-end gap-1 mt-1 opacity-50">
                                                        <span className="text-[7px] font-black uppercase">{new Date(msg.createdAt?.toDate?.() || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                    <div ref={messagesEndRef} />
                                </div>
                            </ScrollArea>

                            <footer className="p-3 bg-white dark:bg-[#161b22] border-t-[4px] border-black shrink-0 relative z-40 shadow-2xl">
                                <form onSubmit={handleSendMessage} className="max-w-4xl mx-auto flex items-center gap-3 bg-black/5 dark:bg-black/40 border-[3px] border-black rounded-2xl p-1.5 shadow-inner">
                                    <Button variant="ghost" type="button" size="icon" className="h-10 w-10 text-gray-400"><Paperclip className="w-5 h-5" /></Button>
                                    <Input 
                                        placeholder="Type a command..." 
                                        value={messageInput}
                                        onChange={e => setMessageInput(e.target.value)}
                                        className="border-none bg-transparent h-10 text-xs font-black italic uppercase tracking-tighter focus-visible:ring-0"
                                    />
                                    <Button disabled={!messageInput.trim()} type="submit" className="h-10 w-10 bg-[#e91e63] text-white rounded-xl shadow-lg active:scale-90"><Send className="w-5 h-5" /></Button>
                                </form>
                            </footer>
                        </>
                    ) : (
                        <div className="flex flex-col items-center justify-center p-10 text-center space-y-6 opacity-20 grayscale">
                             <div className="p-10 border-8 border-dashed border-black rounded-[4rem]"><MessageSquare className="w-24 h-24" /></div>
                             <h2 className="text-2xl font-black italic uppercase tracking-tighter">Select a Node</h2>
                        </div>
                    )}
                </main>
            </div>

            <Dialog open={isNewChatDialogOpen} onOpenChange={setIsNewChatDialogOpen}>
                <DialogContent className="max-w-md bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[2.5rem] p-0 overflow-hidden shadow-2xl m-2 text-left">
                    <DialogHeader className="p-6 bg-black text-white border-b-8 border-pink-600">
                        <DialogTitle className="text-xl font-black italic uppercase">Start Mission</DialogTitle>
                    </DialogHeader>
                    <ScrollArea className="max-h-[60vh] p-4">
                        {(contacts || []).map((contact: any) => (
                            <div 
                                key={contact.id} 
                                onClick={() => {
                                    // Start chat logic
                                    setIsNewChatDialogOpen(false);
                                    toast({ title: "Neural Link Established ✓" });
                                }}
                                className="flex items-center gap-4 p-4 hover:bg-black/5 rounded-2xl cursor-pointer transition-all border-2 border-transparent hover:border-black"
                            >
                                <Avatar className="h-10 w-10 border-2 border-black rounded-xl">
                                    <AvatarImage src={contact.photo} />
                                    <AvatarFallback className="font-black">{contact.name?.[0]}</AvatarFallback>
                                </Avatar>
                                <div className="text-left">
                                    <h4 className="font-black italic uppercase text-xs truncate">{contact.name}</h4>
                                    <p className="text-[8px] font-bold text-gray-500 uppercase tracking-widest">{contact.phone1}</p>
                                </div>
                            </div>
                        ))}
                    </ScrollArea>
                    <DialogFooter className="p-4 bg-black/5"><DialogClose asChild><Button variant="ghost" className="w-full font-black uppercase text-[10px]">ABORT</Button></DialogClose></DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
