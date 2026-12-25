'use client';

import React, { useState, useMemo } from 'react';
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { collection, doc, addDoc, updateDoc, deleteDoc, serverTimestamp, query, orderBy } from 'firebase/firestore';
import {
  ShoppingBag,
  Plus,
  Search,
  Edit,
  Trash2,
  Loader2,
  Package,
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
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { logAdminAction } from '@/lib/admin-audit';
import type { AggregatedVendorItem } from '@/hooks/use-admin-vendor-data';

interface ProductManagementProps {
  items?: AggregatedVendorItem[];
  vendors?: any[];
  isAggregating?: boolean;
  onRefresh?: () => Promise<void> | void;
}

export function ProductManagement({
  items,
  vendors = [],
  isAggregating,
  onRefresh,
}: ProductManagementProps) {
  const { firestore, user } = useFirebase();
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [vendorFilter, setVendorFilter] = useState('ALL');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  const productsRef = useMemoFirebase(() => {
    if (items !== undefined || !firestore || !user) return null;
    return query(collection(firestore, 'products'), orderBy('updatedAt', 'desc'));
  }, [firestore, user?.uid, items !== undefined]);

  const { data: fallbackProducts, isLoading: isFallbackLoading } = useCollection<any>(productsRef);

  const products = useMemo(() => {
    if (items !== undefined) return items;
    return (fallbackProducts || []).map((p: any) => ({
      ...p,
      _docPath: `products/${p.id}`,
      _source: 'global_collection' as const,
      _vendorName: p.vendor || 'Platform Global',
    }));
  }, [items, fallbackProducts]);

  const isLoading = items !== undefined ? Boolean(isAggregating && products.length === 0) : isFallbackLoading;

  const initialFormState = {
    name: '',
    sku: '',
    price: '',
    salePrice: '',
    stock: '10',
    category: 'General',
    targetVendorId: 'GLOBAL',
    description: '',
    isFeatured: false,
    isBestseller: false,
    isNew: false,
    status: 'published',
    imageUrl: '',
  };

  const [form, setForm] = useState(initialFormState);

  const vendorOptions = useMemo(() => {
    const map = new Map<string, string>();
    products.forEach((p: any) => {
      if (p._vendorName) map.set(p._vendorId || 'GLOBAL', p._vendorName);
    });
    vendors.forEach((v: any) => {
      const uid = v.uid || v.id;
      const label = v.businessDetails?.name || v.displayName || v.email || 'Vendor';
      if (uid) map.set(uid, label);
    });
    return Array.from(map.entries());
  }, [products, vendors]);

  const handleEdit = (product: any) => {
    setEditingProduct(product);
    setForm({
      name: product.name || '',
      sku: product.sku || '',
      price: String(product.price ?? 0),
      salePrice: String(product.salePrice ?? product.price ?? 0),
      stock: String(product.stock ?? 0),
      category: product.category || 'General',
      targetVendorId: product._vendorId || 'GLOBAL',
      description: product.description || '',
      isFeatured: Boolean(product.isFeatured),
      isBestseller: Boolean(product.isBestseller),
      isNew: Boolean(product.isNew),
      status: product.status || 'published',
      imageUrl: product.imageUrl || '',
    });
    setIsDialogOpen(true);
  };

  const getDocRefFromItem = (item: any) => {
    if (!firestore) return null;
    const rawPath: string = item._docPath || `products/${item.id}`;
    const segments = rawPath.split('/').filter(Boolean);
    if (segments.length === 2) return doc(firestore, segments[0], segments[1]);
    if (segments.length === 4) return doc(firestore, segments[0], segments[1], segments[2], segments[3]);
    return doc(firestore, 'products', item.id);
  };

  const handleDelete = async (product: any) => {
    if (!firestore) return;
    const key = product._docPath || product.id;
    if (confirmDeleteKey !== key) {
      setConfirmDeleteKey(key);
      return;
    }
    const docRef = getDocRefFromItem(product);
    if (!docRef) return;
    try {
      await deleteDoc(docRef);
      setConfirmDeleteKey(null);
      await logAdminAction(firestore, {
        adminName: user?.displayName,
        adminEmail: user?.email,
        action: 'PRODUCT_DELETED',
        target: `${product.name} (${product._vendorName || 'Global'})`,
        status: 'WARN',
      });
      toast({ title: 'Product Deleted', description: `${product.name} removed from live Firestore.` });
      await onRefresh?.();
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Delete Failed', description: err?.message || 'Permission denied.' });
    }
  };

  const handleSave = async () => {
    if (!firestore) return;
    if (!form.name.trim()) {
      toast({ variant: 'destructive', title: 'Product name is required' });
      return;
    }
    setIsSaving(true);
    const mrp = Number(form.price) || 0;
    const sale = Number(form.salePrice) || mrp;
    const stockNum = Number(form.stock) || 0;

    const payload: Record<string, any> = {
      name: form.name.trim(),
      sku: form.sku.trim(),
      price: mrp,
      mrp,
      salePrice: sale,
      sellingPrice: sale,
      stock: stockNum,
      category: form.category.trim() || 'General',
      description: form.description.trim(),
      isFeatured: form.isFeatured,
      isBestseller: form.isBestseller,
      isNew: form.isNew,
      status: form.status,
      imageUrl: form.imageUrl.trim(),
      type: 'product',
      updatedAt: serverTimestamp(),
    };

    try {
      if (editingProduct) {
        const docRef = getDocRefFromItem(editingProduct);
        if (!docRef) return;
        await updateDoc(docRef, payload);
        await logAdminAction(firestore, {
          adminName: user?.displayName,
          adminEmail: user?.email,
          action: 'PRODUCT_UPDATED',
          target: `${payload.name} (${editingProduct._vendorName || 'Global'})`,
          status: 'SUCCESS',
        });
        toast({ title: 'Product Synced Live', description: 'Updated directly on vendor dashboard & catalog.' });
      } else {
        const isVendorTarget = form.targetVendorId && form.targetVendorId !== 'GLOBAL';
        const colRef = isVendorTarget
          ? collection(firestore, 'users', form.targetVendorId, 'items')
          : collection(firestore, 'products');
        const targetLabel = isVendorTarget
          ? vendorOptions.find(([id]) => id === form.targetVendorId)?.[1] || form.targetVendorId
          : 'Platform Global';
        await addDoc(colRef, {
          ...payload,
          vendor: targetLabel,
          createdAt: serverTimestamp(),
        });
        await logAdminAction(firestore, {
          adminName: user?.displayName,
          adminEmail: user?.email,
          action: 'PRODUCT_CREATED',
          target: `${payload.name} (${targetLabel})`,
          status: 'SUCCESS',
        });
        toast({ title: 'Product Published Live', description: `Added to ${targetLabel}.` });
      }
      setIsDialogOpen(false);
      await onRefresh?.();
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Save Failed', description: err?.message || 'Permission denied.' });
    } finally {
      setIsSaving(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p: any) => {
      const matchesVendor =
        vendorFilter === 'ALL' ||
        (vendorFilter === 'GLOBAL' ? !p._vendorId : p._vendorId === vendorFilter);
      if (!matchesVendor) return false;
      if (!q) return true;
      return (
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.sku || '').toLowerCase().includes(q) ||
        String(p.category || '').toLowerCase().includes(q) ||
        String(p._vendorName || '').toLowerCase().includes(q)
      );
    });
  }, [products, search, vendorFilter]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-20 text-left">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-border pb-5">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-gradient-to-br from-amber-500 to-orange-600 rounded-2xl shadow-lg border-2 border-amber-700/40">
            <ShoppingBag className="w-7 h-7 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-black uppercase tracking-tight text-foreground leading-none">
              Live Product Catalog
            </h2>
            <p className="text-xs font-semibold text-muted-foreground mt-1">
              Connected to all Vendor Dashboards &amp; Global Catalog ({products.length} live products)
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search product, SKU, vendor..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-10 bg-background border-border rounded-xl pl-10 text-xs font-semibold"
            />
          </div>
          <Select value={vendorFilter} onValueChange={setVendorFilter}>
            <SelectTrigger className="h-10 w-44 bg-background border-border rounded-xl text-xs font-bold">
              <SelectValue placeholder="All Vendors" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Stores ({products.length})</SelectItem>
              <SelectItem value="GLOBAL">Platform Global</SelectItem>
              {vendorOptions
                .filter(([id]) => id !== 'GLOBAL')
                .map(([id, label]) => (
                  <SelectItem key={id} value={id}>
                    {label}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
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
              setEditingProduct(null);
              setForm(initialFormState);
              setIsDialogOpen(true);
            }}
            className="h-10 px-4 bg-amber-600 hover:bg-amber-700 text-white font-black uppercase text-xs rounded-xl shadow"
          >
            <Plus className="mr-1.5 w-4 h-4" /> Add Product
          </Button>
        </div>
      </div>

      <Card className="bg-card border-2 border-border rounded-2xl overflow-hidden shadow-md">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/60">
              <TableRow className="border-b border-border hover:bg-transparent">
                <TableHead className="px-5 py-3.5 font-black uppercase text-[11px] text-muted-foreground">Product</TableHead>
                <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Vendor Store</TableHead>
                <TableHead className="font-black uppercase text-[11px] text-muted-foreground">SKU</TableHead>
                <TableHead className="font-black uppercase text-[11px] text-muted-foreground text-center">Stock</TableHead>
                <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Price (₹)</TableHead>
                <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Status</TableHead>
                <TableHead className="text-right px-5 font-black uppercase text-[11px] text-muted-foreground">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-36 text-center">
                    <Loader2 className="animate-spin mx-auto w-7 h-7 text-amber-500" />
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-36 text-center text-xs font-semibold text-muted-foreground">
                    No products found. Products added by Vendors in their Dashboard appear here automatically.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((product: any) => {
                  const rowKey = product._docPath || product.id;
                  const isConfirming = confirmDeleteKey === rowKey;
                  return (
                    <TableRow key={rowKey} className="border-b border-border hover:bg-accent/40 transition-colors">
                      <TableCell className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-xl bg-muted border border-border overflow-hidden flex items-center justify-center shrink-0">
                            {product.imageUrl ? (
                              <img src={product.imageUrl} alt={product.name} className="object-cover w-full h-full" />
                            ) : (
                              <Package className="w-5 h-5 text-muted-foreground/50" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-extrabold text-foreground truncate">{product.name}</p>
                            <p className="text-[11px] font-semibold text-muted-foreground">{product.category || 'General'}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-bold text-[11px] gap-1.5">
                          <Store className="w-3 h-3 text-sky-600" />
                          {product._vendorName || 'Platform Global'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <code className="text-[11px] font-mono text-amber-700 dark:text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded">
                          {product.sku || '—'}
                        </code>
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge
                          className={cn(
                            'px-2.5 py-0.5 font-bold text-[10px] border-none text-white',
                            (product.stock || 0) < 5 ? 'bg-rose-600' : 'bg-emerald-600'
                          )}
                        >
                          {product.stock || 0} pcs
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col leading-tight">
                          <span className="text-sm font-black text-foreground">₹{Number(product.salePrice || product.price || 0).toLocaleString('en-IN')}</span>
                          {Number(product.price) > Number(product.salePrice) && (
                            <span className="text-[10px] text-muted-foreground line-through">₹{Number(product.price).toLocaleString('en-IN')}</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={cn(
                            'px-2.5 py-0.5 font-bold text-[10px] uppercase text-white',
                            product.status === 'published' || product.status === 'active'
                              ? 'bg-sky-600'
                              : 'bg-slate-600'
                          )}
                        >
                          {product.status || 'published'}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-5 text-right">
                        <div className="flex justify-end items-center gap-1.5">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => handleEdit(product)}
                            className="h-9 w-9 rounded-lg hover:bg-sky-600 hover:text-white text-sky-600"
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            size={isConfirming ? 'sm' : 'icon'}
                            variant={isConfirming ? 'destructive' : 'ghost'}
                            onClick={() => handleDelete(product)}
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
          <DialogHeader className="p-5 bg-muted/60 border-b border-border flex flex-row items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-amber-600 rounded-xl text-white">
                <Package className="w-5 h-5" />
              </div>
              <div className="text-left">
                <DialogTitle className="text-lg font-black uppercase">
                  {editingProduct ? 'Edit Live Product' : 'Add Live Product'}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  {editingProduct
                    ? `Synced directly with ${editingProduct._vendorName || 'Global Catalog'}`
                    : 'Publish directly to a Vendor Dashboard or Global Catalog'}
                </DialogDescription>
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setIsDialogOpen(false)} className="rounded-full">
              <X className="w-4 h-4" />
            </Button>
          </DialogHeader>

          <ScrollArea className="max-h-[70vh]">
            <div className="p-6 space-y-5 text-left">
              {!editingProduct && (
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">Target Store / Vendor Dashboard</Label>
                  <Select
                    value={form.targetVendorId}
                    onValueChange={(v) => setForm({ ...form, targetVendorId: v })}
                  >
                    <SelectTrigger className="h-10 bg-background border-border rounded-xl text-xs font-bold">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="GLOBAL">Platform Global Catalog</SelectItem>
                      {vendorOptions
                        .filter(([id]) => id !== 'GLOBAL')
                        .map(([id, label]) => (
                          <SelectItem key={id} value={id}>
                            Vendor: {label}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">Product Name *</Label>
                  <Input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="h-10 bg-background border-border rounded-xl text-sm font-bold"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">SKU</Label>
                  <Input
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    className="h-10 bg-background border-border rounded-xl text-sm font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">MRP (₹) *</Label>
                  <Input
                    type="number"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="h-10 bg-background border-border rounded-xl text-sm font-bold"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">Offer / Selling Price (₹) *</Label>
                  <Input
                    type="number"
                    value={form.salePrice}
                    onChange={(e) => setForm({ ...form, salePrice: e.target.value })}
                    className="h-10 bg-background border-border rounded-xl text-sm font-bold text-emerald-600"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">Stock Qty</Label>
                  <Input
                    type="number"
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="h-10 bg-background border-border rounded-xl text-sm font-bold"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">Category</Label>
                  <Input
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    placeholder="e.g. Fashion, Electronics, Mehandi"
                    className="h-10 bg-background border-border rounded-xl text-sm font-semibold"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Image URL</Label>
                <Input
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                  placeholder="https://..."
                  className="h-10 bg-background border-border rounded-xl text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Description</Label>
                <Textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="min-h-[84px] bg-background border-border rounded-xl text-sm"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 bg-muted/60 rounded-xl border border-border">
                <ToggleNode label="Featured" active={form.isFeatured} onChange={(v: boolean) => setForm({ ...form, isFeatured: v })} />
                <ToggleNode label="Bestseller" active={form.isBestseller} onChange={(v: boolean) => setForm({ ...form, isBestseller: v })} />
                <ToggleNode label="New Arrival" active={form.isNew} onChange={(v: boolean) => setForm({ ...form, isNew: v })} />
                <ToggleNode
                  label="Published"
                  active={form.status === 'published' || form.status === 'active'}
                  onChange={(v: boolean) => setForm({ ...form, status: v ? 'published' : 'draft' })}
                />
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
              className="h-10 px-6 bg-amber-600 hover:bg-amber-700 text-white font-black uppercase text-xs rounded-xl"
            >
              {isSaving ? <Loader2 className="animate-spin mr-2 w-4 h-4" /> : <ShieldCheck className="mr-2 w-4 h-4" />}
              Save Live Product
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ToggleNode({ label, active, onChange }: { label: string; active: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <Label className="text-xs font-bold">{label}</Label>
      <Switch checked={active} onCheckedChange={onChange} />
    </div>
  );
}
