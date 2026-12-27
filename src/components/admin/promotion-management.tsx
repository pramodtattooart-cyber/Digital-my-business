'use client';

import React, { useState, useMemo } from 'react';
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  query,
  orderBy,
} from 'firebase/firestore';
import {
  Ticket,
  Plus,
  Search,
  Edit,
  Trash2,
  Loader2,
  Percent,
  Tag,
  ShieldCheck,
  Check,
  CheckCircle2,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { logAdminAction } from '@/lib/admin-audit';

export function PromotionManagement() {
  const { firestore, user } = useFirebase();
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<any>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const couponsRef = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'coupons'), orderBy('createdAt', 'desc'));
  }, [firestore]);

  const { data: coupons, isLoading } = useCollection<any>(couponsRef);

  const initialFormState = {
    code: '',
    description: '',
    discountType: 'PERCENT',
    value: 10,
    usageLimit: 100,
    usedCount: 0,
    startDate: '',
    endDate: '',
    category: 'ALL',
    isActive: true,
  };

  const [form, setForm] = useState(initialFormState);

  const stats = useMemo(() => {
    const list = coupons || [];
    const active = list.filter((c: any) => c.isActive !== false).length;
    const totalUsed = list.reduce((sum: number, c: any) => sum + (Number(c.usedCount) || 0), 0);
    return { total: list.length, active, totalUsed };
  }, [coupons]);

  const handleEdit = (coupon: any) => {
    setEditingCoupon(coupon);
    setForm({ ...initialFormState, ...coupon });
    setIsDialogOpen(true);
  };

  const handleToggleActive = async (coupon: any) => {
    if (!firestore) return;
    const nextState = coupon.isActive === false;
    try {
      await updateDoc(doc(firestore, 'coupons', coupon.id), {
        isActive: nextState,
        updatedAt: serverTimestamp(),
      });
      await logAdminAction(firestore, {
        adminName: user?.displayName,
        adminEmail: user?.email,
        action: nextState ? 'COUPON_ENABLED' : 'COUPON_PAUSED',
        target: coupon.code || coupon.id,
        status: 'SUCCESS',
      });
      toast({ title: nextState ? 'Coupon Activated Live' : 'Coupon Paused' });
    } catch (e: any) {
      toast({ variant: 'destructive', title: 'Update Failed', description: e?.message });
    }
  };

  const handleDelete = async (coupon: any) => {
    if (!firestore) return;
    if (confirmDeleteId !== coupon.id) {
      setConfirmDeleteId(coupon.id);
      return;
    }
    try {
      await deleteDoc(doc(firestore, 'coupons', coupon.id));
      setConfirmDeleteId(null);
      await logAdminAction(firestore, {
        adminName: user?.displayName,
        adminEmail: user?.email,
        action: 'COUPON_DELETED',
        target: coupon.code || coupon.id,
        status: 'WARN',
      });
      toast({ title: 'Coupon Removed Live' });
    } catch (e: any) {
      toast({ variant: 'destructive', title: 'Delete Failed', description: e?.message });
    }
  };

  const handleSave = async () => {
    if (!firestore) return;
    const code = form.code.trim().toUpperCase();
    if (!code) {
      toast({ variant: 'destructive', title: 'Offer code is required' });
      return;
    }
    setIsSaving(true);
    const payload = {
      ...form,
      code,
      description: form.description.trim(),
      value: Math.max(0, Number(form.value) || 0),
      usageLimit: Math.max(1, Number(form.usageLimit) || 1),
      usedCount: Math.max(0, Number(form.usedCount) || 0),
      isActive: Boolean(form.isActive),
      updatedAt: serverTimestamp(),
    };

    try {
      if (editingCoupon) {
        await updateDoc(doc(firestore, 'coupons', editingCoupon.id), payload);
        await logAdminAction(firestore, {
          adminName: user?.displayName,
          adminEmail: user?.email,
          action: 'COUPON_UPDATED',
          target: code,
          status: 'SUCCESS',
        });
        toast({ title: 'Coupon Updated Live' });
      } else {
        await addDoc(collection(firestore, 'coupons'), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        await logAdminAction(firestore, {
          adminName: user?.displayName,
          adminEmail: user?.email,
          action: 'COUPON_CREATED',
          target: code,
          status: 'SUCCESS',
        });
        toast({ title: 'Coupon Published Live' });
      }
      setIsDialogOpen(false);
      setEditingCoupon(null);
      setForm(initialFormState);
    } catch (e: any) {
      toast({ variant: 'destructive', title: 'Save Failed', description: e?.message || 'Permission denied.' });
    } finally {
      setIsSaving(false);
    }
  };

  const filtered = (coupons || []).filter((c: any) =>
    String(c.code || '')
      .toLowerCase()
      .includes(search.trim().toLowerCase())
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-20 text-left">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-5">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-gradient-to-br from-rose-600 to-pink-600 rounded-2xl shadow-lg">
            <Ticket className="w-7 h-7 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-black uppercase tracking-tight text-foreground leading-none">
              Promotion Hub
            </h2>
            <p className="text-xs font-semibold text-muted-foreground mt-1 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              Live Firestore coupons ({stats.active} active · {stats.totalUsed} total redemptions)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Filter coupons..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-10 bg-background border-border pl-10 rounded-xl text-xs font-semibold"
            />
          </div>
          <Button
            onClick={() => {
              setEditingCoupon(null);
              setForm(initialFormState);
              setIsDialogOpen(true);
            }}
            className="h-10 px-4 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shrink-0"
          >
            <Plus className="mr-1.5 w-4 h-4" /> New Coupon
          </Button>
        </div>
      </div>

      <Card className="bg-card border-2 border-border rounded-2xl overflow-hidden shadow-md">
        <Table>
          <TableHeader className="bg-muted/60">
            <TableRow className="border-b border-border hover:bg-transparent">
              <TableHead className="px-5 py-3.5 font-black uppercase text-[11px] text-muted-foreground">Offer Code</TableHead>
              <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Discount</TableHead>
              <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Usage</TableHead>
              <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Validity</TableHead>
              <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Status</TableHead>
              <TableHead className="text-right px-5 font-black uppercase text-[11px] text-muted-foreground">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="h-36 text-center">
                  <Loader2 className="animate-spin mx-auto w-7 h-7 text-rose-500" />
                </TableCell>
              </TableRow>
            ) : filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-36 text-center text-xs text-muted-foreground">
                  No live coupons found. Click &ldquo;New Coupon&rdquo; to publish one.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((coupon: any) => {
                const limitVal = Math.max(1, Number(coupon.usageLimit) || 1);
                const usedVal = Math.max(0, Number(coupon.usedCount) || 0);
                const pct = Math.min(100, (usedVal / limitVal) * 100);
                const isActive = coupon.isActive !== false;
                return (
                  <TableRow key={coupon.id} className="border-b border-border hover:bg-accent/40">
                    <TableCell className="px-5 py-3.5">
                      <div className="flex flex-col">
                        <span className="text-sm font-black uppercase text-rose-600 dark:text-rose-400">
                          {coupon.code}
                        </span>
                        <span className="text-[11px] text-muted-foreground truncate max-w-[200px]">
                          {coupon.description || 'Platform discount offer'}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-xs font-bold">
                        <Percent className="w-3.5 h-3.5 text-rose-500" />
                        <span>
                          {coupon.value}
                          {coupon.discountType === 'PERCENT' ? '%' : ' ₹ OFF'}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <span className="text-xs font-mono font-bold">
                          {usedVal} / {limitVal}
                        </span>
                        <div className="w-20 h-1.5 bg-muted rounded-full overflow-hidden">
                          <div className="h-full bg-rose-500" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {coupon.endDate || 'Lifetime'}
                    </TableCell>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(coupon)}
                        title="Toggle live status"
                      >
                        <Badge
                          className={
                            isActive
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-none text-[10px]'
                              : 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-none text-[10px]'
                          }
                        >
                          {isActive ? 'Live' : 'Paused'}
                        </Badge>
                      </button>
                    </TableCell>
                    <TableCell className="px-5 text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => handleEdit(coupon)}
                          className="h-8 w-8 text-sky-600 hover:bg-sky-500/10"
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button
                          size={confirmDeleteId === coupon.id ? 'sm' : 'icon'}
                          variant={confirmDeleteId === coupon.id ? 'destructive' : 'ghost'}
                          onClick={() => handleDelete(coupon)}
                          className={
                            confirmDeleteId === coupon.id
                              ? 'h-8 px-2.5 text-[10px] font-bold'
                              : 'h-8 w-8 text-rose-500 hover:bg-rose-500/10'
                          }
                        >
                          {confirmDeleteId === coupon.id ? (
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
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-lg rounded-2xl p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-black">
              <Tag className="w-5 h-5 text-rose-500" />
              {editingCoupon ? 'Edit Live Coupon' : 'Create Live Coupon'}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Published directly to Firestore coupons collection.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold">Offer Code *</Label>
              <Input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="FESTIVAL50"
                className="font-mono font-bold uppercase"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold">Description</Label>
              <Input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Flat 50% off festive offer"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Discount Type</Label>
                <Select
                  value={form.discountType}
                  onValueChange={(v) => setForm({ ...form, discountType: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PERCENT">Percentage (%)</SelectItem>
                    <SelectItem value="FIXED">Fixed Amount (₹)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Discount Value *</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.value}
                  onChange={(e) => setForm({ ...form, value: Number(e.target.value) })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Usage Limit</Label>
                <Input
                  type="number"
                  min={1}
                  value={form.usageLimit}
                  onChange={(e) => setForm({ ...form, usageLimit: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Expiry Date (Optional)</Label>
                <Input
                  type="date"
                  value={form.endDate}
                  onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                />
              </div>
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-muted/50 border">
              <Label className="text-xs font-bold">Active Live Now</Label>
              <Switch
                checked={Boolean(form.isActive)}
                onCheckedChange={(v) => setForm({ ...form, isActive: v })}
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={isSaving}
              className="bg-rose-600 hover:bg-rose-700 text-white"
            >
              {isSaving ? (
                <Loader2 className="animate-spin mr-1.5 w-4 h-4" />
              ) : (
                <ShieldCheck className="mr-1.5 w-4 h-4" />
              )}
              Save Live Coupon
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}