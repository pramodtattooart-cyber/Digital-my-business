'use client';

import React, { useState, useMemo } from 'react';
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { collection, doc, addDoc, updateDoc, deleteDoc, serverTimestamp, query, orderBy } from 'firebase/firestore';
import {
  ListTree,
  Plus,
  Search,
  Edit,
  Trash2,
  Loader2,
  Layers,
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Switch } from '@/components/ui/switch';
import { logAdminAction } from '@/lib/admin-audit';
import type { AggregatedCategory } from '@/hooks/use-admin-vendor-data';

interface CategoryManagementProps {
  items?: AggregatedCategory[];
  isAggregating?: boolean;
  onRefresh?: () => Promise<void> | void;
}

export function CategoryManagement({
  items,
  isAggregating,
  onRefresh,
}: CategoryManagementProps) {
  const { firestore, user } = useFirebase();
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editingCategory, setEditingCategory] = useState<any>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  const categoriesRef = useMemoFirebase(() => {
    if (items !== undefined || !firestore) return null;
    return query(collection(firestore, 'categories'), orderBy('createdAt', 'desc'));
  }, [firestore, items !== undefined]);

  const { data: fallbackCategories, isLoading: isFallbackLoading } = useCollection<any>(categoriesRef);

  const categories = useMemo(() => {
    if (items !== undefined) return items;
    return (fallbackCategories || []).map((c: any) => ({
      ...c,
      _docPath: `categories/${c.id}`,
      _source: 'global_collection' as const,
      _vendorName: 'Platform Global',
    }));
  }, [items, fallbackCategories]);

  const isLoading = items !== undefined ? Boolean(isAggregating && categories.length === 0) : isFallbackLoading;

  const initialFormState = {
    name: '',
    parentId: 'none',
    status: 'active',
    imageUrl: '',
  };

  const [form, setForm] = useState(initialFormState);

  const getDocRef = (cat: any) => {
    if (!firestore) return null;
    const rawPath: string = cat._docPath || `categories/${cat.id}`;
    const segments = rawPath.split('/').filter(Boolean);
    if (segments.length === 2) return doc(firestore, segments[0], segments[1]);
    if (segments.length === 4) return doc(firestore, segments[0], segments[1], segments[2], segments[3]);
    return doc(firestore, 'categories', cat.id);
  };

  const handleEdit = (cat: any) => {
    setEditingCategory(cat);
    setForm({
      name: cat.name || '',
      parentId: cat.parentId || 'none',
      status: cat.status || 'active',
      imageUrl: cat.imageUrl || '',
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (cat: any) => {
    if (!firestore) return;
    const key = cat._docPath || cat.id;
    if (confirmDeleteKey !== key) {
      setConfirmDeleteKey(key);
      return;
    }
    const docRef = getDocRef(cat);
    if (!docRef) return;
    try {
      await deleteDoc(docRef);
      setConfirmDeleteKey(null);
      await logAdminAction(firestore, {
        adminName: user?.displayName,
        adminEmail: user?.email,
        action: 'CATEGORY_DELETED',
        target: `${cat.name} (${cat._vendorName || 'Global'})`,
        status: 'WARN',
      });
      toast({ title: 'Category Deleted', description: `${cat.name} removed from Firestore.` });
      await onRefresh?.();
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Delete Failed', description: err?.message || 'Permission denied.' });
    }
  };

  const handleSave = async () => {
    if (!firestore) return;
    if (!form.name.trim()) {
      toast({ variant: 'destructive', title: 'Category name is required' });
      return;
    }
    setIsSaving(true);
    const payload = {
      name: form.name.trim(),
      parentId: form.parentId || 'none',
      status: form.status === 'active' ? 'active' : 'inactive',
      imageUrl: form.imageUrl.trim(),
      updatedAt: serverTimestamp(),
    };

    try {
      if (editingCategory) {
        const docRef = getDocRef(editingCategory);
        if (!docRef) return;
        await updateDoc(docRef, payload);
        await logAdminAction(firestore, {
          adminName: user?.displayName,
          adminEmail: user?.email,
          action: 'CATEGORY_UPDATED',
          target: payload.name,
          status: 'SUCCESS',
        });
        toast({ title: 'Category Updated Live' });
      } else {
        await addDoc(collection(firestore, 'categories'), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        await logAdminAction(firestore, {
          adminName: user?.displayName,
          adminEmail: user?.email,
          action: 'CATEGORY_CREATED',
          target: payload.name,
          status: 'SUCCESS',
        });
        toast({ title: 'Global Category Published', description: 'Synced live to all vendor dashboards.' });
      }
      setIsDialogOpen(false);
      setForm(initialFormState);
      await onRefresh?.();
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Save Failed', description: err?.message || 'Permission denied.' });
    } finally {
      setIsSaving(false);
    }
  };

  const filtered = categories.filter((c: any) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(c.name || '').toLowerCase().includes(q) ||
      String(c._vendorName || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-20 text-left">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-5">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-gradient-to-br from-emerald-600 to-teal-600 rounded-2xl shadow-lg">
            <ListTree className="w-7 h-7 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-black uppercase tracking-tight text-foreground leading-none">
              Category Manager
            </h2>
            <p className="text-xs font-semibold text-muted-foreground mt-1">
              Global Platform Categories &amp; Vendor Store Categories ({categories.length} live)
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search category or store..."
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
              setEditingCategory(null);
              setForm(initialFormState);
              setIsDialogOpen(true);
            }}
            className="h-10 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase text-xs rounded-xl shadow"
          >
            <Plus className="mr-1.5 w-4 h-4" /> New Category
          </Button>
        </div>
      </div>

      <Card className="bg-card border-2 border-border rounded-2xl overflow-hidden shadow-md">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/60">
              <TableRow className="border-b border-border hover:bg-transparent">
                <TableHead className="px-5 py-3.5 font-black uppercase text-[11px] text-muted-foreground">Category</TableHead>
                <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Source / Store</TableHead>
                <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Parent</TableHead>
                <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Status</TableHead>
                <TableHead className="text-right px-5 font-black uppercase text-[11px] text-muted-foreground">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-36 text-center">
                    <Loader2 className="animate-spin mx-auto w-7 h-7 text-emerald-500" />
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-36 text-center text-xs font-semibold text-muted-foreground">
                    No categories yet. Add a global category or wait for vendors to create store categories.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((cat: any) => {
                  const rowKey = cat._docPath || cat.id;
                  const isConfirming = confirmDeleteKey === rowKey;
                  return (
                    <TableRow key={rowKey} className="border-b border-border hover:bg-accent/40 transition-colors">
                      <TableCell className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-muted border border-border flex items-center justify-center overflow-hidden shrink-0">
                            {cat.imageUrl ? (
                              <img src={cat.imageUrl} alt={cat.name} className="object-cover w-full h-full" />
                            ) : (
                              <Layers className="w-4 h-4 text-emerald-600" />
                            )}
                          </div>
                          <span className="text-sm font-extrabold text-foreground">{cat.name}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-bold text-[11px] gap-1.5">
                          <Store className="w-3 h-3 text-emerald-600" />
                          {cat._vendorName || 'Platform Global'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="text-[10px] font-bold uppercase">
                          {cat.parentId === 'none' || !cat.parentId
                            ? 'Root Category'
                            : categories.find((c: any) => c.id === cat.parentId)?.name || 'Parent'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={cn(
                            'px-2.5 py-0.5 font-bold text-[10px] uppercase text-white',
                            cat.status === 'active' ? 'bg-emerald-600' : 'bg-slate-600'
                          )}
                        >
                          {cat.status || 'active'}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-5 text-right">
                        <div className="flex justify-end items-center gap-1.5">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => handleEdit(cat)}
                            className="h-9 w-9 rounded-lg text-sky-600 hover:bg-sky-600 hover:text-white"
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            size={isConfirming ? 'sm' : 'icon'}
                            variant={isConfirming ? 'destructive' : 'ghost'}
                            onClick={() => handleDelete(cat)}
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
        <DialogContent className="max-w-lg bg-card border-2 border-border text-foreground rounded-2xl p-0 overflow-hidden shadow-2xl">
          <DialogHeader className="p-5 bg-muted/60 border-b border-border">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-emerald-600 rounded-xl text-white">
                <Layers className="w-5 h-5" />
              </div>
              <div className="text-left">
                <DialogTitle className="text-lg font-black uppercase">
                  {editingCategory ? 'Edit Category' : 'Create Global Category'}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Active global categories sync directly into User Dashboards
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="p-6 space-y-4 text-left">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold">Category Name *</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="h-10 bg-background border-border rounded-xl text-sm font-bold"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold">Parent Category</Label>
              <Select value={form.parentId} onValueChange={(v) => setForm({ ...form, parentId: v })}>
                <SelectTrigger className="h-10 bg-background border-border rounded-xl text-xs font-bold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Root Category (No Parent)</SelectItem>
                  {categories
                    .filter((c: any) => c.id !== editingCategory?.id)
                    .map((c: any) => (
                      <SelectItem key={c._docPath || c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between p-4 bg-muted/60 rounded-xl border border-border">
              <Label className="text-xs font-bold">Active Status</Label>
              <Switch
                checked={form.status === 'active'}
                onCheckedChange={(v) => setForm({ ...form, status: v ? 'active' : 'inactive' })}
              />
            </div>
          </div>

          <DialogFooter className="p-4 bg-muted/50 border-t border-border flex flex-row items-center justify-end gap-3">
            <Button variant="ghost" onClick={() => setIsDialogOpen(false)} className="h-10 px-4 text-xs font-bold">
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={isSaving}
              className="h-10 px-6 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase text-xs rounded-xl"
            >
              {isSaving ? <Loader2 className="animate-spin mr-2 w-4 h-4" /> : <ShieldCheck className="mr-2 w-4 h-4" />}
              Save Category
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
