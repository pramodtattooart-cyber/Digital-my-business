'use client';

import React, { useState } from 'react';
import { useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import { collection, addDoc, doc, setDoc, serverTimestamp, query, orderBy } from 'firebase/firestore';
import { Bell, Send, Loader2, Zap, XCircle } from 'lucide-react';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { ScrollArea } from '@/components/ui/scroll-area';
import { logAdminAction } from '@/lib/admin-audit';

export function NotificationManagement() {
  const { firestore, user } = useFirebase();
  const { toast } = useToast();
  const [isSending, setIsSending] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [form, setForm] = useState({
    title: '',
    message: '',
    target: 'all',
    type: 'ANNOUNCEMENT',
  });

  const notifsRef = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'admin_notifications'), orderBy('createdAt', 'desc'));
  }, [firestore]);

  const { data: notifications, isLoading } = useCollection<any>(notifsRef);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firestore || !form.title.trim() || !form.message.trim()) return;
    setIsSending(true);

    try {
      const created = await addDoc(collection(firestore, 'admin_notifications'), {
        title: form.title.trim(),
        message: form.message.trim(),
        target: form.target,
        type: form.type,
        createdAt: serverTimestamp(),
        status: 'SENT',
      });

      // Mirror live into system_config/global so User/Vendor Dashboard (/workspace) shows it immediately
      await setDoc(
        doc(firestore, 'system_config', 'global'),
        {
          latestBroadcast: {
            id: created.id,
            title: form.title.trim(),
            message: form.message.trim(),
            target: form.target,
            type: form.type,
            sentAt: new Date().toISOString(),
          },
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      await logAdminAction(firestore, {
        adminName: user?.displayName,
        adminEmail: user?.email,
        action: 'BROADCAST_SENT',
        target: `${form.title.trim()} (${form.target})`,
        status: 'SUCCESS',
      });

      toast({
        title: 'Live Broadcast Sent',
        description: 'Delivered immediately to active User & Vendor Dashboards.',
      });
      setForm({ title: '', message: '', target: 'all', type: 'ANNOUNCEMENT' });
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Broadcast Failed', description: err?.message || 'Permission denied.' });
    } finally {
      setIsSending(false);
    }
  };

  const handleClearLiveAlert = async () => {
    if (!firestore) return;
    setIsClearing(true);
    try {
      await setDoc(
        doc(firestore, 'system_config', 'global'),
        {
          latestBroadcast: null,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await logAdminAction(firestore, {
        adminName: user?.displayName,
        adminEmail: user?.email,
        action: 'BROADCAST_CLEARED',
        target: 'User Dashboard Banner',
        status: 'INFO',
      });
      toast({ title: 'Live Alert Cleared', description: 'Removed active broadcast banner from user dashboards.' });
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Clear Failed', description: err?.message });
    } finally {
      setIsClearing(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-20 text-left">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-5">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-gradient-to-br from-pink-600 to-rose-600 rounded-2xl shadow-lg">
            <Bell className="w-7 h-7 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-black uppercase tracking-tight text-foreground leading-none">
              Live Broadcast Center
            </h2>
            <p className="text-xs font-semibold text-muted-foreground mt-1">
              Messages sent here appear in real time inside Vendor &amp; User Dashboards (/workspace)
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={isClearing}
          onClick={handleClearLiveAlert}
          className="h-10 rounded-xl text-xs font-bold self-start md:self-auto"
        >
          {isClearing ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : <XCircle className="w-3.5 h-3.5 mr-1.5 text-rose-500" />}
          Clear Active Dashboard Alert
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5">
          <Card className="bg-card border-2 border-border rounded-2xl p-6 shadow-md">
            <form onSubmit={handleSend} className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Target Audience</Label>
                <Select value={form.target} onValueChange={(v) => setForm({ ...form, target: v })}>
                  <SelectTrigger className="h-10 bg-background border-border rounded-xl text-xs font-bold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Users &amp; Vendors</SelectItem>
                    <SelectItem value="vendors">Vendors Only</SelectItem>
                    <SelectItem value="users">Customers Only</SelectItem>
                    <SelectItem value="staff">Internal Staff</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Alert Title *</Label>
                <Input
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Festival Offer Live Now"
                  className="h-10 bg-background border-border rounded-xl text-sm font-bold"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Message *</Label>
                <Textarea
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  placeholder="Write the live announcement for vendor dashboards..."
                  className="min-h-[110px] bg-background border-border rounded-xl text-sm"
                  required
                />
              </div>
              <Button
                disabled={isSending}
                type="submit"
                className="w-full h-11 bg-pink-600 hover:bg-pink-700 text-white font-black uppercase text-xs rounded-xl shadow"
              >
                {isSending ? <Loader2 className="animate-spin mr-2 w-4 h-4" /> : <Send className="mr-2 w-4 h-4" />}
                Send Live Broadcast
              </Button>
            </form>
          </Card>
        </div>

        <div className="lg:col-span-7">
          <Card className="bg-card border-2 border-border rounded-2xl overflow-hidden shadow-md h-full flex flex-col">
            <CardHeader className="bg-muted/60 p-4 border-b border-border">
              <CardTitle className="text-sm font-black uppercase text-foreground">
                Broadcast History ({notifications?.length || 0})
              </CardTitle>
            </CardHeader>
            <ScrollArea className="flex-1 max-h-[420px]">
              <div className="p-4 space-y-3">
                {isLoading ? (
                  <div className="py-16 text-center">
                    <Loader2 className="animate-spin mx-auto w-7 h-7 text-pink-500" />
                  </div>
                ) : notifications && notifications.length > 0 ? (
                  notifications.map((notif: any) => (
                    <div
                      key={notif.id}
                      className="p-4 bg-muted/40 rounded-xl border border-border flex items-start justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="p-2 bg-pink-500/10 rounded-lg shrink-0 mt-0.5">
                          <Zap className="w-4 h-4 text-pink-600" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-extrabold text-sm text-foreground truncate">{notif.title}</h4>
                          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{notif.message}</p>
                          <p className="text-[10px] font-bold text-muted-foreground uppercase mt-1.5">
                            {String(notif.target || 'all').toUpperCase()} ·{' '}
                            {notif.createdAt?.toDate?.()?.toLocaleString('en-IN') || 'Just now'}
                          </p>
                        </div>
                      </div>
                      <Badge className="bg-emerald-600 text-white border-none text-[10px] font-bold shrink-0">
                        LIVE
                      </Badge>
                    </div>
                  ))
                ) : (
                  <div className="py-16 text-center text-xs font-semibold text-muted-foreground">
                    No broadcasts sent yet.
                  </div>
                )}
              </div>
            </ScrollArea>
          </Card>
        </div>
      </div>
    </div>
  );
}