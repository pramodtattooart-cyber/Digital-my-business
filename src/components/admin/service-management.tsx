'use client';

import React, { useState, useMemo } from 'react';
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { collection, doc, addDoc, updateDoc, deleteDoc, serverTimestamp, query, orderBy } from 'firebase/firestore';
import {
  UserCog,
  Plus,
  Search,
  Edit,
  Trash2,
  Loader2,
  Clock,
  Zap,
  X,
  ShieldCheck,
  RefreshCw,
  Store,
  Check,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Switch } from '@/components/ui/switch';
import { logAdminAction } from '@/lib/admin-audit';
import type { AggregatedVendorItem } from '@/hooks/use-admin-vendor-data';

interface ServiceManagementProps {
  items?: AggregatedVendorItem[];
  vendors?: any[];
  isAggregating?: boolean;
  onRefresh?: () => Promise<void> | void;
}

export function ServiceManagement({
  items,
  vendors = [],
  isAggregating,
  onRefresh,
}: ServiceManagementProps) {
  const { firestore, user } = useFirebase();
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editingService, setEditingService] = useState<any>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  const servicesRef = useMemoFirebase(() => {
    if (items !== undefined || !firestore) return null;
    return query(collection(firestore, 'services'), orderBy('createdAt', 'desc'));
  }, [firestore, items !== undefined]);

  const { data: fallbackServices, isLoading: isFallbackLoading } = useCollection<any>(servicesRef);

  const services = useMemo(() => {
    if (items !== undefined) return items;
    return (fallbackServices || []).map((s: any) => ({
      ...s,
      _docPath: `services/${s.id}`,
      _source: 'global_collection' as const,
      _vendorName: s.vendor || 'Platform Global',
    }));
  }, [items, fallbackServices]);

  const isLoading = items !== undefined ? Boolean(isAggregating && services.length === 0) : isFallbackLoading;

  const initialFormState = {
    name: '',
    price: '',
    duration: '60',
    category: 'Service',
    targetVendorId: 'GLOBAL',
    description: '',
    status: 'active',
    allowBooking: true,
  };

  const [form, setForm] = useState(initialFormState);

  const getDocRef = (service: any) => {
    if (!firestore) return null;
    const rawPath: string = service._docPath || `services/${service.id}`;
    const segments = rawPath.split('/').filter(Boolean);
    if (segments.length === 2) return doc(firestore, segments[0], segments[1]);
    if (segments.length === 4) return doc(firestore, segments[0], segments[1], segments[2], segments[3]);
    return doc(firestore, 'services', service.id);
  };

  const handleEdit = (service: any) => {
    setEditingService(service);
    setForm({
      name: service.name || '',
      price: String(service.price ?? service.salePrice ?? 0),
      duration: String(service.duration ?? 60),
      category: service.category || 'Service',
      targetVendorId: service._vendorId || 'GLOBAL',
      description: service.description || '',
      status: service.status || 'active',
      allowBooking: service.allowBooking !== false,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (service: any) => {
    if (!firestore) return;
    const key = service._docPath || service.id;
    if (confirmDeleteKey !== key) {
      setConfirmDeleteKey(key);
      return;
    }
    const docRef = getDocRef(service);
    if (!docRef) return;
    try {
      await deleteDoc(docRef);
      setConfirmDeleteKey(null);
      await logAdminAction(firestore, {
        adminName: user?.displayName,
        adminEmail: user?.email,
        action: 'SERVICE_DELETED',
        target: `${service.name} (${service._vendorName || 'Global'})`,
        status: 'WARN',
      });
      toast({ title: 'Service Removed', description: `${service.name} deleted from Firestore.` });
      await onRefresh?.();
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Delete Failed', description: err?.message || 'Permission denied.' });
    }
  };

  const handleSave = async () => {
    if (!firestore) return;
    if (!form.name.trim()) {
      toast({ variant: 'destructive', title: 'Service name is required' });
      return;
    }
    setIsSaving(true);
    const priceNum = Number(form.price) || 0;
    const payload = {
      name: form.name.trim(),
      price: priceNum,
      mrp: priceNum,
      salePrice: priceNum,
      sellingPrice: priceNum,
      duration: Number(form.duration) || 60,
      category: form.category.trim() || 'Service',
      description: form.description.trim(),
      status: form.status,
      allowBooking: form.allowBooking,
      type: 'service',
      updatedAt: serverTimestamp(),
    };

    try {
      if (editingService) {
        const docRef = getDocRef(editingService);
        if (!docRef) return;
        await updateDoc(docRef, payload);
        await logAdminAction(firestore, {
          adminName: user?.displayName,
          adminEmail: user?.email,
          action: 'SERVICE_UPDATED',
          target: `${payload.name} (${editingService._vendorName || 'Global'})`,
          status: 'SUCCESS',
        });
        toast({ title: 'Service Updated Live' });
      } else {
        const isVendorTarget = form.targetVendorId && form.targetVendorId !== 'GLOBAL';
        const colRef = isVendorTarget
          ? collection(firestore, 'users', form.targetVendorId, 'items')
          : collection(firestore, 'services');
        await addDoc(colRef, { ...payload, createdAt: serverTimestamp() });
        await logAdminAction(firestore, {
          adminName: user?.displayName,
          adminEmail: user?.email,
          action: 'SERVICE_CREATED',
          target: payload.name,
          status: 'SUCCESS',
        });
        toast({ title: 'Service Published Live' });
      }
      setIsDialogOpen(false);
      await onRefresh?.();
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Save Failed', description: err?.message || 'Permission denied.' });
    } finally {
      setIsSaving(false);
    }
  };

  const filtered = services.filter((s: any) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(s.name || '').toLowerCase().includes(q) ||
      String(s.category || '').toLowerCase().includes(q) ||
      String(s._vendorName || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-20 text-left">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-5">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-gradient-to-br from-purple-600 to-indigo-600 rounded-2xl shadow-lg">
            <UserCog className="w-7 h-7 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-black uppercase tracking-tight text-foreground leading-none">
              Live Service Book
            </h2>
            <p className="text-xs font-semibold text-muted-foreground mt-1">
              Connected to all Vendor Service Books &amp; Platform Services ({services.length} live)
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search service or vendor..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-10 bg-background border-border pl-10 rounded-xl text-xs font-semibold"
            />
          </div>
          {onRefresh && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onRefresh()}
              disabled={isAggregating}
              className="h-10 rounded-xl font-bold text-xs"
            >
              <RefreshCw className={cn('w-3.5 h-3.5 mr-1.5', isAggregating && 'animate-spin')} />
              Sync
            </Button>
          )}
          <Button
            type="button"
            onClick={() => {
              setEditingService(null);
              setForm(initialFormState);
              setIsDialogOpen(true);
            }}
            className="h-10 px-4 bg-purple-600 hover:bg-purple-700 text-white font-black uppercase text-xs rounded-xl shadow"
          >
            <Plus className="mr-1.5 w-4 h-4" /> Add Service
          </Button>
        </div>
      </div>

      <Card className="bg-card border-2 border-border rounded-2xl overflow-hidden shadow-md">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/60">
              <TableRow className="border-b border-border hover:bg-transparent">
                <TableHead className="px-5 py-3.5 font-black uppercase text-[11px] text-muted-foreground">Service</TableHead>
                <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Vendor Store</TableHead>
                <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Duration</TableHead>
                <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Price (₹)</TableHead>
                <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Status</TableHead>
                <TableHead className="text-right px-5 font-black uppercase text-[11px] text-muted-foreground">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-36 text-center">
                    <Loader2 className="animate-spin mx-auto w-7 h-7 text-purple-500" />
                  </TableCell>
                </TableRow>
              ) : filtered.length > 0 ? (
                filtered.map((service: any) => {
                  const rowKey = service._docPath || service.id;
                  const isConfirming = confirmDeleteKey === rowKey;
                  return (
                    <TableRow key={rowKey} className="border-b border-border hover:bg-accent/40 transition-colors">
                      <TableCell className="px-5 py-3.5">
                        <div className="flex flex-col text-left">
                          <span className="text-sm font-extrabold text-foreground">{service.name}</span>
                          <span className="text-[11px] font-semibold text-muted-foreground">{service.category || 'Service'}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-bold text-[11px] gap-1.5">
                          <Store className="w-3 h-3 text-purple-600" />
                          {service._vendorName || 'Platform Global'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                          <Clock className="w-3.5 h-3.5 text-purple-500" /> {service.duration || 60} mins
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm font-black text-foreground">₹{Number(service.price || service.salePrice || 0).toLocaleString('en-IN')}</span>
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={cn(
                            'px-2.5 py-0.5 font-bold text-[10px] uppercase text-white',
                            service.status === 'active' || service.status === 'published'
                              ? 'bg-emerald-600'
                              : 'bg-slate-600'
                          )}
                        >
                          {service.status || 'active'}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-5 text-right">
                        <div className="flex justify-end items-center gap-1.5">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => handleEdit(service)}
                            className="h-9 w-9 rounded-lg text-sky-600 hover:bg-sky-600 hover:text-white"
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            size={isConfirming ? 'sm' : 'icon'}
                            variant={isConfirming ? 'destructive' : 'ghost'}
                            onClick={() => handleDelete(service)}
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
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="h-36 text-center text-xs font-semibold text-muted-foreground">
                    No services listed yet. Services created by Vendors in their Service Book sync here automatically.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-xl bg-card border-2 border-border text-foreground rounded-2xl p-0 overflow-hidden shadow-2xl">
          <DialogHeader className="p-5 bg-muted/60 border-b border-border flex flex-row items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-purple-600 rounded-xl text-white">
                <Zap className="w-5 h-5" />
              </div>
              <div className="text-left">
                <DialogTitle className="text-lg font-black uppercase">
                  {editingService ? 'Edit Live Service' : 'Add Live Service'}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Synced directly with Vendor Dashboard &amp; Booking Catalog
                </DialogDescription>
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setIsDialogOpen(false)} className="rounded-full">
              <X className="w-4 h-4" />
            </Button>
          </DialogHeader>

          <ScrollArea className="max-h-[70vh]">
            <div className="p-6 space-y-5 text-left">
              {!editingService && (
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">Target Store / Vendor</Label>
                  <Select
                    value={form.targetVendorId}
                    onValueChange={(v) => setForm({ ...form, targetVendorId: v })}
                  >
                    <SelectTrigger className="h-10 bg-background border-border rounded-xl text-xs font-bold">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="GLOBAL">Platform Global Service</SelectItem>
                      {vendors.map((v: any) => {
                        const uid = v.uid || v.id;
                        const label = v.businessDetails?.name || v.displayName || v.email || uid;
                        return (
                          <SelectItem key={uid} value={uid}>
                            Vendor: {label}
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Service Name *</Label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="h-10 bg-background border-border rounded-xl text-sm font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">Price (₹) *</Label>
                  <Input
                    type="number"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="h-10 bg-background border-border rounded-xl text-sm font-bold text-emerald-600"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">Duration (Minutes)</Label>
                  <Input
                    type="number"
                    value={form.duration}
                    onChange={(e) => setForm({ ...form, duration: e.target.value })}
                    className="h-10 bg-background border-border rounded-xl text-sm font-bold"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Category</Label>
                <Input
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="h-10 bg-background border-border rounded-xl text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Description</Label>
                <Textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="min-h-[80px] bg-background border-border rounded-xl text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-4 p-4 bg-muted/60 rounded-xl border border-border">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold">Active</Label>
                  <Switch
                    checked={form.status === 'active' || form.status === 'published'}
                    onCheckedChange={(v) => setForm({ ...form, status: v ? 'active' : 'inactive' })}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold">Allow Booking</Label>
                  <Switch
                    checked={form.allowBooking}
                    onCheckedChange={(v) => setForm({ ...form, allowBooking: v })}
                  />
                </div>
              </div>
            </div>
          </ScrollArea>

          <DialogFooter className="p-4 bg-muted/50 border-t border-border flex flex-row items-center justify-end gap-3">
            <Button variant="ghost" onClick={() => setIsDialogOpen(false)} className="h-10 px-4 text-xs font-bold">
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={isSaving}
              className="h-10 px-6 bg-purple-600 hover:bg-purple-700 text-white font-black uppercase text-xs rounded-xl"
            >
              {isSaving ? <Loader2 className="animate-spin mr-2 w-4 h-4" /> : <ShieldCheck className="mr-2 w-4 h-4" />}
              Save Live Service
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
