'use client';

import React, { useMemo, useState } from 'react';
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
  Plus,
  Edit,
  Trash2,
  Loader2,
  CheckCircle2,
  X,
  Crown,
  Sparkles,
  Users,
  ArrowRight,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const PLAN_CATEGORIES = ['General', 'Business', 'Creator', 'Enterprise', 'Special Offer'];
const VISIBILITY_OPTIONS = ['Public', 'Hidden (Direct Link Only)', 'Internal (Admin Only)'];

const STANDARD_SEED_PLANS = [
  {
    name: 'STARTER MONTHLY',
    category: 'General',
    price: 199,
    offerPrice: 99,
    durationDays: 30,
    isRecurring: true,
    isTrial: false,
    badge: 'STARTER',
    badgeColor: '#38bdf8',
    themeColor: '#2563eb',
    features: [
      'Live Shop & Product Catalog',
      'Bill Book & GST Invoicing',
      'Client Book & Appointments',
      'Direct UPI Payment Links',
    ],
    storageLimit: '5 GB',
    isActive: true,
    visibility: 'Public',
    supportLevel: 'Standard',
  },
  {
    name: 'BUSINESS PRO',
    category: 'Business',
    price: 4999,
    offerPrice: 2999,
    durationDays: 365,
    isRecurring: true,
    isTrial: false,
    badge: 'POPULAR',
    badgeColor: '#10b981',
    themeColor: '#059669',
    features: [
      'Everything in Starter Monthly',
      'AI Design Studio & Digital Album',
      'Finance, Wallet & Daily Reports',
      'Multi Social Post & Promotion Hub',
      'Priority Support',
    ],
    storageLimit: '50 GB',
    isActive: true,
    visibility: 'Public',
    supportLevel: 'Priority',
  },
  {
    name: 'ENTERPRISE MASTER',
    category: 'Enterprise',
    price: 14999,
    offerPrice: 9999,
    durationDays: 365,
    isRecurring: true,
    isTrial: false,
    badge: 'BEST VALUE',
    badgeColor: '#f59e0b',
    themeColor: '#d97706',
    features: [
      'Unlimited Products, Services & Bills',
      'Dedicated Custom Domain & SEO Boost',
      'Staff Accounts & Role Controls',
      'AI Assistant & Visual Counter',
      '24x7 Account Manager',
    ],
    storageLimit: 'Unlimited',
    isActive: true,
    visibility: 'Public',
    supportLevel: 'Dedicated',
  },
];

const INITIAL_FORM = {
  name: '',
  category: 'Business',
  price: 999,
  offerPrice: 499,
  durationDays: 30,
  isRecurring: true,
  isTrial: false,
  badge: 'POPULAR',
  badgeColor: '#3b82f6',
  themeColor: '#2563eb',
  features: [] as string[],
  storageLimit: '10 GB',
  isActive: true,
  visibility: 'Public',
  supportLevel: 'Standard',
};

export function PlanManagement({
  vendors = [],
  plans: externalPlans,
  onNavigate,
}: {
  vendors?: any[];
  plans?: any[];
  onNavigate?: (view: string) => void;
}) {
  const { firestore } = useFirebase();
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [editingPlan, setEditingPlan] = useState<any>(null);
  const [confirmDeletePlan, setConfirmDeletePlan] = useState<any>(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [featureInput, setFeatureInput] = useState('');

  // Use passed plans from AdminPage if available, otherwise subscribe directly
  const plansRef = useMemoFirebase(() => {
    if (externalPlans !== undefined || !firestore) return null;
    return query(collection(firestore, 'subscription_plans'), orderBy('price', 'asc'));
  }, [firestore, externalPlans]);

  const { data: fetchedPlans, isLoading: isFetching } = useCollection<any>(plansRef);
  const plans = externalPlans ?? fetchedPlans ?? [];
  const isLoading = externalPlans === undefined && isFetching;

  const subscriberCountByPlan = useMemo(() => {
    const map = new Map<string, number>();
    (vendors || []).forEach((v: any) => {
      if (v.subscription?.status !== 'ACTIVE' && v.subscription?.status !== 'TRIAL') return;
      const key = String(v.subscription?.planId || v.subscription?.planName || '').toLowerCase();
      if (!key) return;
      map.set(key, (map.get(key) || 0) + 1);
    });
    return map;
  }, [vendors]);

  const getSubscriberCount = (plan: any) => {
    const byId = subscriberCountByPlan.get(String(plan.id || '').toLowerCase()) || 0;
    const byName = subscriberCountByPlan.get(String(plan.name || '').toLowerCase()) || 0;
    return Math.max(byId, byName);
  };

  const handleOpenCreate = () => {
    setEditingPlan(null);
    setForm(INITIAL_FORM);
    setFeatureInput('');
    setIsDialogOpen(true);
  };

  const handleEdit = (plan: any) => {
    setEditingPlan(plan);
    setForm({
      ...INITIAL_FORM,
      ...plan,
      features: Array.isArray(plan.features)
        ? plan.features.map((f: any) => (typeof f === 'string' ? f : f?.label || ''))
        : [],
    });
    setFeatureInput('');
    setIsDialogOpen(true);
  };

  const handleSave = async () => {
    if (!firestore) return;
    if (!form.name.trim()) {
      toast({ variant: 'destructive', title: 'Plan name is required' });
      return;
    }
    setIsSaving(true);
    const payload = {
      ...form,
      name: form.name.trim().toUpperCase(),
      price: Number(form.price) || 0,
      offerPrice: Number(form.offerPrice) || 0,
      durationDays: Number(form.durationDays) || 30,
      updatedAt: serverTimestamp(),
    };

    try {
      if (editingPlan) {
        await updateDoc(doc(firestore, 'subscription_plans', editingPlan.id), payload);
        toast({ title: 'Plan Updated', description: `${payload.name} synced live to Firestore.` });
      } else {
        await addDoc(collection(firestore, 'subscription_plans'), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        toast({ title: 'Plan Created', description: `${payload.name} is now available live.` });
      }
      setIsDialogOpen(false);
      setForm(INITIAL_FORM);
    } catch (e) {
      console.error('Save subscription plan error:', e);
      toast({ variant: 'destructive', title: 'Could not save plan' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSeedStandardPlans = async () => {
    if (!firestore) return;
    setIsSeeding(true);
    try {
      for (const plan of STANDARD_SEED_PLANS) {
        await addDoc(collection(firestore, 'subscription_plans'), {
          ...plan,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      toast({
        title: 'Standard 3 Plans Published',
        description: 'Starter (₹99), Business Pro (₹2,999), and Enterprise (₹9,999) are now live.',
      });
    } catch (e) {
      console.error('Seed plans error:', e);
      toast({ variant: 'destructive', title: 'Failed to load default plans' });
    } finally {
      setIsSeeding(false);
    }
  };

  const handleToggleActive = async (plan: any) => {
    if (!firestore) return;
    try {
      await updateDoc(doc(firestore, 'subscription_plans', plan.id), {
        isActive: !plan.isActive,
        updatedAt: serverTimestamp(),
      });
      toast({
        title: plan.isActive ? 'Plan Paused' : 'Plan Activated',
        description: `${plan.name} updated live.`,
      });
    } catch (e) {
      console.error('Toggle plan active error:', e);
      toast({ variant: 'destructive', title: 'Update Failed' });
    }
  };

  const handleConfirmDelete = async () => {
    if (!firestore || !confirmDeletePlan) return;
    try {
      await deleteDoc(doc(firestore, 'subscription_plans', confirmDeletePlan.id));
      toast({ title: 'Plan Deleted', description: `${confirmDeletePlan.name} removed.` });
      setConfirmDeletePlan(null);
    } catch (e) {
      console.error('Delete plan error:', e);
      toast({ variant: 'destructive', title: 'Delete Failed' });
    }
  };

  const addFeature = () => {
    if (!featureInput.trim()) return;
    setForm((prev) => ({ ...prev, features: [...prev.features, featureInput.trim()] }));
    setFeatureInput('');
  };

  const removeFeature = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      features: prev.features.filter((_, i) => i !== idx),
    }));
  };

  const activePlansCount = plans.filter((p: any) => p.isActive !== false).length;

  return (
    <div className="space-y-6 pb-20 text-left">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-50">
            Subscription Master
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Configure live pricing tiers stored in Firestore. Plans sync immediately to All Vendors, Active Subscribers, and Vendor Checkout.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onNavigate && (
            <Button
              type="button"
              variant="outline"
              onClick={() => onNavigate('subscribers')}
              className="h-9 px-3.5 rounded-lg border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 text-xs font-medium"
            >
              Active Subscribers <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
            </Button>
          )}
          <Button
            type="button"
            onClick={handleOpenCreate}
            className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium whitespace-nowrap"
          >
            <Plus className="w-4 h-4 mr-1.5" /> Create Plan
          </Button>
        </div>
      </div>

      {/* Live Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <div className="rounded-xl bg-[#111827] border border-slate-800 p-4">
          <p className="text-xs text-slate-400">Configured Plans</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-100 mt-1.5">
            {plans.length}
          </p>
        </div>
        <div className="rounded-xl bg-[#111827] border border-slate-800 p-4">
          <p className="text-xs text-slate-400">Active Public Plans</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-emerald-400 mt-1.5">
            {activePlansCount}
          </p>
        </div>
        <div className="rounded-xl bg-[#111827] border border-slate-800 p-4 col-span-2 md:col-span-1">
          <p className="text-xs text-slate-400">Subscribed Vendors</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-blue-400 mt-1.5">
            {
              (vendors || []).filter(
                (v: any) => v.subscription?.status === 'ACTIVE' || v.subscription?.status === 'TRIAL'
              ).length
            }
          </p>
        </div>
      </div>

      {/* Empty State with 1-click Seed */}
      {!isLoading && plans.length === 0 ? (
        <div className="rounded-xl bg-[#111827] border border-slate-800 p-10 text-center space-y-4">
          <Crown className="w-10 h-10 text-amber-400 mx-auto" />
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="text-base font-semibold text-slate-100">No Subscription Plans Yet</h3>
            <p className="text-xs text-slate-400">
              Create your first custom subscription tier or load the 3 standard plans (₹99 Starter, ₹2,999 Business Pro, ₹9,999 Enterprise) directly into Firestore.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button
              type="button"
              disabled={isSeeding}
              onClick={handleSeedStandardPlans}
              className="h-10 px-5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium"
            >
              {isSeeding ? (
                <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
              ) : (
                <Sparkles className="w-4 h-4 mr-1.5" />
              )}
              Load Standard 3 Plans (₹99 / ₹2,999 / ₹9,999)
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleOpenCreate}
              className="h-10 px-5 rounded-lg border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 text-xs font-medium"
            >
              <Plus className="w-4 h-4 mr-1.5" /> Create Custom Plan
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {isLoading
            ? Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className="h-80 rounded-xl bg-[#111827] border border-slate-800 animate-pulse"
                />
              ))
            : plans.map((plan: any) => {
                const subCount = getSubscriberCount(plan);
                const displayPrice = Number(plan.offerPrice || plan.price || 0);
                const originalPrice = Number(plan.price || 0);

                return (
                  <div
                    key={plan.id}
                    className="rounded-xl bg-[#111827] border border-slate-800 flex flex-col overflow-hidden"
                  >
                    <div className="p-5 border-b border-slate-800 flex items-start justify-between gap-3 bg-[#0B1120]/60">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs text-slate-400">
                          <span>{plan.category || 'Business'}</span>
                          <span aria-hidden="true">·</span>
                          <span>{plan.visibility || 'Public'}</span>
                        </div>
                        <h3 className="text-lg font-semibold text-slate-50 truncate mt-1">
                          {plan.name}
                        </h3>
                      </div>
                      <Switch
                        checked={plan.isActive !== false}
                        onCheckedChange={() => handleToggleActive(plan)}
                        className="data-[state=checked]:bg-emerald-600 data-[state=unchecked]:bg-slate-700"
                      />
                    </div>

                    <div className="p-5 space-y-5 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="flex items-baseline gap-2">
                          <span className="text-3xl font-semibold font-mono tabular-nums text-emerald-400">
                            ₹{displayPrice.toLocaleString('en-IN')}
                          </span>
                          {originalPrice > displayPrice && (
                            <span className="text-sm font-mono tabular-nums text-slate-500 line-through">
                              ₹{originalPrice.toLocaleString('en-IN')}
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-slate-400 font-mono tabular-nums">
                          / {plan.durationDays} days
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-xs py-2.5 px-3 rounded-lg bg-[#0B1120] border border-slate-800">
                        <span className="flex items-center gap-1.5 text-slate-400">
                          <Users className="w-3.5 h-3.5 text-blue-400" /> Active Vendors
                        </span>
                        <span className="font-mono tabular-nums font-medium text-slate-100">
                          {subCount}
                        </span>
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs font-medium text-slate-400">Included Features</p>
                        <div className="space-y-1.5">
                          {(plan.features || []).map((f: any, idx: number) => (
                            <div key={idx} className="flex items-start gap-2 text-xs text-slate-300">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                              <span>{typeof f === 'string' ? f : f?.label || 'Feature'}</span>
                            </div>
                          ))}
                          {(!plan.features || plan.features.length === 0) && (
                            <p className="text-xs text-slate-500">No features listed yet.</p>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="p-4 border-t border-slate-800 bg-[#0B1120]/50 flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          'text-xs font-medium',
                          plan.isActive !== false ? 'text-emerald-400' : 'text-rose-400'
                        )}
                      >
                        {plan.isActive !== false ? 'Active' : 'Paused'} · {plan.storageLimit || '5 GB'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => handleEdit(plan)}
                          className="h-8 px-3 border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs"
                        >
                          <Edit className="w-3.5 h-3.5 mr-1" /> Edit
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => setConfirmDeletePlan(plan)}
                          className="h-8 w-8 text-rose-400 hover:text-rose-300 hover:bg-rose-950/60"
                          aria-label="Delete plan"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
        </div>
      )}

      {/* Create / Edit Plan Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="bg-[#0F172A] border border-slate-800 text-slate-100 rounded-2xl max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold text-slate-50">
              {editingPlan ? `Edit Plan — ${editingPlan.name}` : 'Create Subscription Plan'}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-400">
              Saved directly to Firestore subscription_plans and immediately available for vendor checkout &amp; assignment.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 py-2 text-left">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300">Plan Name</Label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. BUSINESS PRO"
                  className="h-10 bg-[#0B1120] border-slate-800 text-slate-100 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300">Category</Label>
                <Select
                  value={form.category}
                  onValueChange={(v) => setForm({ ...form, category: v })}
                >
                  <SelectTrigger className="h-10 bg-[#0B1120] border-slate-800 text-slate-100 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#0F172A] border-slate-800 text-slate-100">
                    {PLAN_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300">Regular Price (₹)</Label>
                <Input
                  type="number"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                  className="h-10 bg-[#0B1120] border-slate-800 text-slate-100 font-mono tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-emerald-400">Offer Price (₹)</Label>
                <Input
                  type="number"
                  value={form.offerPrice}
                  onChange={(e) => setForm({ ...form, offerPrice: Number(e.target.value) })}
                  className="h-10 bg-[#0B1120] border-emerald-800 text-emerald-400 font-mono tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300">Duration (Days)</Label>
                <Input
                  type="number"
                  value={form.durationDays}
                  onChange={(e) => setForm({ ...form, durationDays: Number(e.target.value) })}
                  className="h-10 bg-[#0B1120] border-slate-800 text-slate-100 font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300">Storage Limit</Label>
                <Input
                  value={form.storageLimit}
                  onChange={(e) => setForm({ ...form, storageLimit: e.target.value })}
                  placeholder="e.g. 50 GB"
                  className="h-10 bg-[#0B1120] border-slate-800 text-slate-100 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300">Visibility</Label>
                <Select
                  value={form.visibility}
                  onValueChange={(v) => setForm({ ...form, visibility: v })}
                >
                  <SelectTrigger className="h-10 bg-[#0B1120] border-slate-800 text-slate-100 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#0F172A] border-slate-800 text-slate-100">
                    {VISIBILITY_OPTIONS.map((v) => (
                      <SelectItem key={v} value={v}>
                        {v}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Feature list */}
            <div className="space-y-2">
              <Label className="text-xs text-slate-300">Included Features</Label>
              <div className="flex gap-2">
                <Input
                  value={featureInput}
                  onChange={(e) => setFeatureInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addFeature();
                    }
                  }}
                  placeholder="Add a feature (press Enter)..."
                  className="h-9 bg-[#0B1120] border-slate-800 text-slate-100 text-xs flex-1"
                />
                <Button
                  type="button"
                  onClick={addFeature}
                  variant="outline"
                  className="h-9 px-3 border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 text-xs"
                >
                  Add
                </Button>
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto pt-1">
                {form.features.map((f, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-800 text-xs text-slate-200"
                  >
                    <span className="truncate">{f}</span>
                    <button
                      type="button"
                      onClick={() => removeFeature(i)}
                      className="text-slate-500 hover:text-rose-400"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="flex items-center justify-between p-3 rounded-lg bg-[#0B1120] border border-slate-800">
                <span className="text-xs text-slate-300">Active &amp; Live</span>
                <Switch
                  checked={form.isActive}
                  onCheckedChange={(v) => setForm({ ...form, isActive: v })}
                  className="data-[state=checked]:bg-emerald-600"
                />
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-[#0B1120] border border-slate-800">
                <span className="text-xs text-slate-300">Trial Tier</span>
                <Switch
                  checked={form.isTrial}
                  onCheckedChange={(v) => setForm({ ...form, isTrial: v })}
                  className="data-[state=checked]:bg-blue-600"
                />
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsDialogOpen(false)}
              className="border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 text-xs"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={isSaving}
              onClick={handleSave}
              className="bg-blue-600 hover:bg-blue-500 text-white text-xs"
            >
              {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />}
              {editingPlan ? 'Save Changes' : 'Publish Plan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm Delete Plan Dialog */}
      <Dialog
        open={Boolean(confirmDeletePlan)}
        onOpenChange={(open) => !open && setConfirmDeletePlan(null)}
      >
        <DialogContent className="bg-[#0F172A] border border-slate-800 text-slate-100 rounded-2xl max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-rose-400">
              Delete Subscription Plan
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-400">
              Remove <span className="text-slate-100 font-medium">{confirmDeletePlan?.name}</span>{' '}
              from Firestore? Existing vendor records remain untouched.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmDeletePlan(null)}
              className="border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 text-xs"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleConfirmDelete}
              className="bg-rose-600 hover:bg-rose-500 text-white text-xs"
            >
              Delete Plan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
