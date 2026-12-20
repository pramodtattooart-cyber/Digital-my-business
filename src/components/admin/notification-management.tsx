'use client';

import React, { useState } from 'react';
import { useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import { collection, addDoc, serverTimestamp, query, orderBy } from 'firebase/firestore';
import { Bell, Send, Users, Store, Loader2, Trash2, Zap, ShieldCheck } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';

export function NotificationManagement() {
    const { firestore } = useFirebase();
    const { toast } = useToast();
    const [isSending, setIsSending] = useState(false);
    const [form, setForm] = useState({
        title: '',
        message: '',
        target: 'all',
        type: 'PROMOTIONAL'
    });

    const notifsRef = useMemoFirebase(() => {
        if (!firestore) return null;
        return query(collection(firestore, 'admin_notifications'), orderBy('createdAt', 'desc'));
    }, [firestore]);

    const { data: notifications, isLoading } = useCollection(notifsRef);

    const handleSend = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!firestore) return;
        setIsSending(true);

        try {
            await addDoc(collection(firestore, 'admin_notifications'), {
                ...form,
                createdAt: serverTimestamp(),
                status: 'SENT'
            });
            toast({ title: "BROADCAST TRANSMITTED ✓" });
            setForm({ title: '', message: '', target: 'all', type: 'PROMOTIONAL' });
        } catch (e) {
            console.error("Send broadcast notification error:", e);
            toast({ variant: 'destructive', title: "Signal Error" });
        } finally {
            setIsSending(false);
        }
    };

    return (
        <div className="space-y-10 animate-in fade-in duration-500">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6 border-b-2 border-white/5 pb-8 text-left">
                <div className="flex items-center gap-6">
                    <div className="p-4 bg-pink-600 rounded-3xl shadow-xl transform -rotate-3"><Bell className="w-10 h-10 text-white" /></div>
                    <div>
                        <h2 className="text-3xl font-black italic uppercase tracking-tighter text-white">Broadcast Center</h2>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-2">Neural Notification Dispatch</p>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                <div className="lg:col-span-5">
                    <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-8 border-b-[15px] shadow-2xl text-left">
                        <form onSubmit={handleSend} className="space-y-8">
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Target Node</Label>
                                <Select value={form.target} onValueChange={(v) => setForm({...form, target: v})}>
                                    <SelectTrigger className="h-14 bg-black/40 border-2 border-white/5 rounded-xl font-black uppercase italic"><SelectValue /></SelectTrigger>
                                    <SelectContent className="bg-[#161b22] border-4 border-black text-white">
                                        <SelectItem value="all">ALL NODES (UNIVERSAL)</SelectItem>
                                        <SelectItem value="vendors">VENDORS ONLY</SelectItem>
                                        <SelectItem value="users">CUSTOMERS ONLY</SelectItem>
                                        <SelectItem value="staff">INTERNAL STAFF</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Message Title*</Label>
                                <Input value={form.title} onChange={e => setForm({...form, title: e.target.value.toUpperCase()})} className="h-14 bg-black/40 border-2 border-white/5 rounded-xl font-black italic px-6 text-pink-500" required />
                            </div>
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Broadcast Narrative*</Label>
                                <Textarea value={form.message} onChange={e => setForm({...form, message: e.target.value})} className="min-h-[120px] bg-black/40 border-2 border-white/5 rounded-2xl p-6 font-bold text-sm italic" required />
                            </div>
                            <Button disabled={isSending} type="submit" className="w-full h-18 bg-pink-600 hover:bg-pink-700 text-white font-black uppercase rounded-2xl shadow-xl border-b-10 border-pink-950 active:border-b-0 transition-all">
                                {isSending ? <Loader2 className="animate-spin mr-3" /> : <Send className="mr-3 w-5 h-5" />} TRANSMIT SIGNAL
                            </Button>
                        </form>
                    </Card>
                </div>

                <div className="lg:col-span-7">
                    <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] overflow-hidden border-b-[15px] shadow-2xl h-full flex flex-col">
                        <CardHeader className="bg-black/40 p-6 border-b border-white/5"><CardTitle className="text-xl font-black italic uppercase text-white">Transmission Logs</CardTitle></CardHeader>
                        <ScrollArea className="flex-1">
                            <div className="p-6 space-y-4">
                                {isLoading ? (
                                    <div className="py-20 text-center"><Loader2 className="animate-spin mx-auto w-10 h-10 text-pink-500" /></div>
                                ) : notifications?.map(notif => (
                                    <div key={notif.id} className="p-6 bg-black/40 rounded-2xl border-2 border-white/5 flex items-center justify-between group hover:border-pink-500/30 transition-all">
                                        <div className="flex items-center gap-5 overflow-hidden text-left">
                                            <div className="p-3 bg-pink-600/10 rounded-xl group-hover:rotate-12 transition-transform"><Zap className="w-5 h-5 text-pink-500" /></div>
                                            <div className="overflow-hidden">
                                                <h4 className="font-black italic uppercase text-white truncate">{notif.title}</h4>
                                                <p className="text-[10px] text-gray-500 uppercase tracking-widest">{notif.target.toUpperCase()} • {notif.createdAt?.toDate?.().toLocaleDateString()}</p>
                                            </div>
                                        </div>
                                        <Badge className="bg-emerald-600 text-white border-none font-black text-[8px] uppercase px-3 h-5">SENT ✓</Badge>
                                    </div>
                                ))}
                                {notifications?.length === 0 && <div className="py-20 text-center opacity-20 italic font-black uppercase">Archive Empty</div>}
                            </div>
                        </ScrollArea>
                    </Card>
                </div>
            </div>
        </div>
    );
}