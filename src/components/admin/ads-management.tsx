'use client';

import React, { useState, useMemo } from 'react';
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { collection, doc, addDoc, updateDoc, deleteDoc, serverTimestamp, query, orderBy } from 'firebase/firestore';
import {
  Megaphone,
  Plus,
  Search,
  Edit,
  Trash2,
  Loader2,
  ImageIcon,
  Zap,
  ShieldCheck,
  BarChart3,
  MousePointer2,
  Eye,
  Check,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { logAdminAction } from '@/lib/admin-audit';

const adPositions = ['TOP', 'MIDDLE', 'BOTTOM', 'SIDEBAR', 'POPUP', 'CATALOGUE'];
const adTypes = ['BANNER', 'VIDEO', 'SPONSORED', 'POPUP'];

export function AdsManagement() {
  const { firestore, user } = useFirebase();
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editingAd, setEditingAd] = useState<any>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const adsRef = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'ads'), orderBy('createdAt', 'desc'));
  }, [firestore]);

  const { data: ads, isLoading } = useCollection<any>(adsRef);

  const initialFormState = {
    title: '',
    type: 'BANNER',
    imageUrl: '',
    videoUrl: '',
    targetUrl: '',
    position: 'TOP',
    priority: 1,
    startDate: '',
    endDate: '',
    isActive: true,
    stats: { clicks: 0, impressions: 0 },
  };

  const [form, setForm] = useState(initialFormState);

  const realStats = useMemo(() => {
    const list = ads || [];
    const activeCount = list.filter((a: any) => a.isActive || a.status === 'active').length;
    const totalImpressions = list.reduce((sum: number, a: any) => sum + (Number(a.stats?.impressions) || 0), 0);
    const totalClicks = list.reduce((sum: number, a: any) => sum + (Number(a.stats?.clicks) || 0), 0);
    const ctr = totalImpressions > 0 ? ((totalClicks / totalImpressions) * 100).toFixed(1) : '0.0';
    return { activeCount, totalImpressions, totalClicks, ctr };
  }, [ads]);

  const handleEdit = (ad: any) => {
    setEditingAd(ad);
    setForm({
      ...initialFormState,
      ...ad,
      isActive: ad.isActive ?? ad.status === 'active',
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (ad: any) => {
    if (!firestore) return;
    if (confirmDeleteId !== ad.id) {
      setConfirmDeleteId(ad.id);
      return;
    }
    try {
      await deleteDoc(doc(firestore, 'ads', ad.id));
      setConfirmDeleteId(null);
      await logAdminAction(firestore, {
        adminName: user?.displayName,
        adminEmail: user?.email,
        action: 'AD_DELETED',
        target: ad.title || ad.id,
        status: 'WARN',
      });
      toast({ title: 'Ad Campaign Removed' });
    } catch (e: any) {
      toast({ variant: 'destructive', title: 'Delete Failed', description: e?.message || 'Permission denied.' });
    }
  };

  const handleSave = async () => {
    if (!firestore) return;
    if (!form.title.trim()) {
      toast({ variant: 'destructive', title: 'Campaign title is required' });
      return;
    }
    setIsSaving(true);
    const isActive = Boolean(form.isActive);
    const payload = {
      title: form.title.trim(),
      type: form.type,
      imageUrl: form.imageUrl.trim(),
      videoUrl: (form.videoUrl || '').trim(),
      targetUrl: form.targetUrl.trim(),
      position: form.position,
      priority: Number(form.priority) || 1,
      startDate: form.startDate || '',
      endDate: form.endDate || '',
      isActive,
      // Required by firestore.rules so Vendor/User Dashboards can read live active ads
      status: isActive ? 'active' : 'inactive',
      stats: form.stats || { clicks: 0, impressions: 0 },
      updatedAt: serverTimestamp(),
    };

    try {
      if (editingAd) {
        await updateDoc(doc(firestore, 'ads', editingAd.id), payload);
        await logAdminAction(firestore, {
          adminName: user?.displayName,
          adminEmail: user?.email,
          action: 'AD_UPDATED',
          target: payload.title,
          status: 'SUCCESS',
        });
        toast({ title: 'Ad Updated Live', description: 'Synced to Vendor Dashboards.' });
      } else {
        await addDoc(collection(firestore, 'ads'), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        await logAdminAction(firestore, {
          adminName: user?.displayName,
          adminEmail: user?.email,
          action: 'AD_CREATED',
          target: payload.title,
          status: 'SUCCESS',
        });
        toast({ title: 'Ad Campaign Published Live', description: 'Visible immediately on active User Dashboards.' });
      }
      setIsDialogOpen(false);
      setForm(initialFormState);
    } catch (e: any) {
      toast({ variant: 'destructive', title: 'Save Failed', description: e?.message || 'Permission denied.' });
    } finally {
      setIsSaving(false);
    }
  };

  const filtered = (ads || []).filter((a: any) =>
    String(a.title || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-20 text-left">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-5">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-gradient-to-br from-pink-600 to-fuchsia-600 rounded-2xl shadow-lg">
            <Megaphone className="w-7 h-7 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-black uppercase tracking-tight text-foreground leading-none">
              Live Ads Manager
            </h2>
            <p className="text-xs font-semibold text-muted-foreground mt-1">
              Active campaigns publish directly into Vendor &amp; User Dashboards (/workspace)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search campaigns..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-10 bg-background border-border pl-10 rounded-xl text-xs font-semibold"
            />
          </div>
          <Button
            type="button"
            onClick={() => {
              setEditingAd(null);
              setForm(initialFormState);
              setIsDialogOpen(true);
            }}
            className="h-10 px-4 bg-pink-600 hover:bg-pink-700 text-white font-black uppercase text-xs rounded-xl shadow shrink-0"
          >
            <Plus className="mr-1.5 w-4 h-4" /> New Ad
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MiniStat label="Active Ads" value={String(realStats.activeCount)} icon={Zap} color="text-pink-600 bg-pink-500/10" />
        <MiniStat label="Impressions" value={realStats.totalImpressions.toLocaleString('en-IN')} icon={Eye} color="text-sky-600 bg-sky-500/10" />
        <MiniStat label="Clicks" value={realStats.totalClicks.toLocaleString('en-IN')} icon={MousePointer2} color="text-emerald-600 bg-emerald-500/10" />
        <MiniStat label="Avg CTR" value={`${realStats.ctr}%`} icon={BarChart3} color="text-purple-600 bg-purple-500/10" />
      </div>

      <Card className="bg-card border-2 border-border rounded-2xl overflow-hidden shadow-md">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/60">
              <TableRow className="border-b border-border hover:bg-transparent">
                <TableHead className="px-5 py-3.5 font-black uppercase text-[11px] text-muted-foreground">Campaign</TableHead>
                <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Type / Slot</TableHead>
                <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Metrics</TableHead>
                <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Status</TableHead>
                <TableHead className="text-right px-5 font-black uppercase text-[11px] text-muted-foreground">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-36 text-center">
                    <Loader2 className="animate-spin mx-auto w-7 h-7 text-pink-500" />
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-36 text-center text-xs font-semibold text-muted-foreground">
                    No ad campaigns yet. Click &quot;New Ad&quot; to publish a live campaign to user dashboards.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((ad: any) => {
                  const isActive = ad.isActive ?? ad.status === 'active';
                  const isConfirming = confirmDeleteId === ad.id;
                  return (
                    <TableRow key={ad.id} className="border-b border-border hover:bg-accent/40 transition-colors">
                      <TableCell className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-14 h-9 rounded-lg bg-muted border border-border flex items-center justify-center overflow-hidden shrink-0">
                            {ad.imageUrl ? (
                              <img src={ad.imageUrl} alt={ad.title} className="object-cover w-full h-full" />
                            ) : (
                              <ImageIcon className="w-4 h-4 text-muted-foreground" />
                            )}
                          </div>
                          <div>
                            <p className="text-sm font-extrabold text-foreground">{ad.title}</p>
                            <p className="text-[10px] font-semibold text-muted-foreground">Priority: {ad.priority || 1}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <Badge variant="secondary" className="w-fit text-[10px] font-bold">{ad.type}</Badge>
                          <Badge variant="outline" className="w-fit text-[10px] font-bold">{ad.position}</Badge>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col leading-tight">
                          <span className="text-xs font-bold text-foreground">{(ad.stats?.impressions || 0).toLocaleString('en-IN')} views</span>
                          <span className="text-[10px] font-bold text-pink-600">{(ad.stats?.clicks || 0).toLocaleString('en-IN')} clicks</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={cn('px-2.5 py-0.5 font-bold text-[10px] uppercase text-white', isActive ? 'bg-emerald-600' : 'bg-slate-600')}>
                          {isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-5 text-right">
                        <div className="flex justify-end items-center gap-1.5">
                          <Button size="icon" variant="ghost" onClick={() => handleEdit(ad)} className="h-9 w-9 rounded-lg text-sky-600 hover:bg-sky-600 hover:text-white">
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            size={isConfirming ? 'sm' : 'icon'}
                            variant={isConfirming ? 'destructive' : 'ghost'}
                            onClick={() => handleDelete(ad)}
                            className={cn(
                              'h-9 rounded-lg text-xs font-bold',
                              isConfirming ? 'px-2.5' : 'w-9 text-rose-600 hover:bg-rose-600 hover:text-white'
                            )}
                          >
                            {isConfirming ? (
                              <>
                                <Check className="w-3.5 h-3.5 mr-1" /> Confirm
                              </>
                            ) : (
                              <Trash2 className="w-4 h-4" />
                            )}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl bg-card border-2 border-border text-foreground rounded-2xl p-0 overflow-hidden shadow-2xl">
          <DialogHeader className="p-5 bg-muted/60 border-b border-border">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-pink-600 rounded-xl text-white">
                <Megaphone className="w-5 h-5" />
              </div>
              <div className="text-left">
                <DialogTitle className="text-lg font-black uppercase">
                  {editingAd ? 'Edit Ad Campaign' : 'Create Live Ad Campaign'}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Active ads appear live inside User &amp; Vendor Dashboards
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <ScrollArea className="max-h-[70vh]">
            <div className="p-6 space-y-5 text-left">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">Campaign Title *</Label>
                  <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="h-10 bg-background border-border rounded-xl text-sm font-bold" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">Ad Type</Label>
                  <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
                    <SelectTrigger className="h-10 bg-background border-border rounded-xl text-xs font-bold"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {adTypes.map((t) => (
                        <SelectItem key={t} value={t}>{t}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">Banner Image URL</Label>
                  <Input value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} placeholder="https://..." className="h-10 bg-background border-border rounded-xl text-xs" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">Target Link URL</Label>
                  <Input value={form.targetUrl} onChange={(e) => setForm({ ...form, targetUrl: e.target.value })} placeholder="https://..." className="h-10 bg-background border-border rounded-xl text-xs" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">Placement Slot</Label>
                  <Select value={form.position} onValueChange={(v) => setForm({ ...form, position: v })}>
                    <SelectTrigger className="h-10 bg-background border-border rounded-xl text-xs font-bold"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {adPositions.map((p) => (
                        <SelectItem key={p} value={p}>{p}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">Priority (1-10)</Label>
                  <Input type="number" min="1" max="10" value={form.priority} onChange={(e) => setForm({ ...form, priority: Number(e.target.value) })} className="h-10 bg-background border-border rounded-xl text-sm font-bold" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">Start Date</Label>
                  <Input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className="h-10 bg-background border-border rounded-xl text-xs" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">End Date</Label>
                  <Input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} className="h-10 bg-background border-border rounded-xl text-xs" />
                </div>
              </div>

              <div className="flex items-center justify-between p-4 bg-muted/60 rounded-xl border border-border">
                <Label className="text-xs font-bold">Campaign Active (Publish Live)</Label>
                <Switch checked={form.isActive} onCheckedChange={(v) => setForm({ ...form, isActive: v })} />
              </div>
            </div>
          </ScrollArea>

          <DialogFooter className="p-4 bg-muted/50 border-t border-border flex flex-row items-center justify-end gap-3">
            <Button variant="ghost" onClick={() => setIsDialogOpen(false)} className="h-10 px-4 text-xs font-bold">Cancel</Button>
            <Button onClick={handleSave} disabled={isSaving} className="h-10 px-6 bg-pink-600 hover:bg-pink-700 text-white font-black uppercase text-xs rounded-xl">
              {isSaving ? <Loader2 className="animate-spin mr-2 w-4 h-4" /> : <ShieldCheck className="mr-2 w-4 h-4" />}
              Save Ad Campaign
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MiniStat({
  label,
  value,
  icon: Icon,
  color,
}: {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}) {
  return (
    <Card className="bg-card border-2 border-border rounded-2xl p-4 shadow-sm text-left">
      <div className="flex items-center gap-3.5">
        <div className={cn('p-2.5 rounded-xl shrink-0', color)}>
          <Icon className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-black text-muted-foreground uppercase tracking-wider truncate">{label}</p>
          <h3 className="text-xl font-black font-mono tabular-nums text-foreground truncate">{value}</h3>
        </div>
      </div>
    </Card>
  );
}