'use client';

import React, { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import {
  Globe,
  ShieldCheck,
  Loader2,
  ShieldAlert,
  Power,
  Ban,
  ShoppingCart,
  CalendarX,
  UserX,
  CheckCircle2,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useFirebase } from '@/firebase';
import { doc, setDoc, serverTimestamp, onSnapshot } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { logAdminAction } from '@/lib/admin-audit';

export function SystemSettings() {
  const { firestore, user } = useFirebase();
  const { toast } = useToast();
  const [isSaving, setIsSaving] = useState(false);

  const [settings, setSettings] = useState({
    appName: 'Digital My Business',
    supportEmail: 'support@digitalmybusiness.app',
    maintenanceMode: false,
    newRegistrations: true,
    vendorEnrollment: true,
    checkoutActive: true,
    bookingActive: true,
    globalBannerMessage: '',
    isGlobalBannerActive: false,
  });

  useEffect(() => {
    if (!firestore) return;
    const unsub = onSnapshot(
      doc(firestore, 'system_config', 'global'),
      (snap) => {
        if (snap.exists()) setSettings((prev) => ({ ...prev, ...snap.data() }));
      },
      () => {}
    );
    return () => unsub();
  }, [firestore]);

  const handleSave = async () => {
    if (!firestore) return;
    setIsSaving(true);
    try {
      await setDoc(
        doc(firestore, 'system_config', 'global'),
        {
          ...settings,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await logAdminAction(firestore, {
        adminName: user?.displayName,
        adminEmail: user?.email,
        action: 'SYSTEM_CONTROLS_UPDATED',
        target: `Maintenance=${settings.maintenanceMode}, Checkout=${settings.checkoutActive}, Bookings=${settings.bookingActive}`,
        status: settings.maintenanceMode ? 'WARN' : 'SUCCESS',
      });
      toast({
        title: 'Global Controls Saved Live',
        description: 'Applied immediately across Public Website (/) and User Dashboards (/workspace).',
      });
    } catch (e: any) {
      toast({ variant: 'destructive', title: 'Save Failed', description: e?.message || 'Permission denied.' });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-20 text-left">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-5">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-gradient-to-br from-rose-600 to-red-700 rounded-2xl shadow-lg">
            <ShieldAlert className="w-7 h-7 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-black uppercase tracking-tight text-foreground leading-none">
              Global System Controls
            </h2>
            <p className="text-xs font-semibold text-muted-foreground mt-1 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Live Kill-Switches synced immediately to / and /workspace
            </p>
          </div>
        </div>
        <Button
          onClick={handleSave}
          disabled={isSaving}
          className="h-11 px-6 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase text-xs rounded-xl shadow"
        >
          {isSaving ? <Loader2 className="animate-spin mr-2 w-4 h-4" /> : <ShieldCheck className="mr-2 w-4 h-4" />}
          Save Live Controls
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-6">
          <Card className="bg-card border-2 border-border rounded-2xl p-6 shadow-md space-y-5">
            <h4 className="text-xs font-black uppercase text-rose-600 tracking-wider flex items-center gap-2 border-b border-border pb-3">
              <Power className="w-4 h-4" /> Live Kill-Switches
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <DangerToggle
                icon={Ban}
                label="Maintenance Mode"
                desc="Locks public / and /workspace with maintenance screen."
                active={Boolean(settings.maintenanceMode)}
                onChange={(v: boolean) => setSettings({ ...settings, maintenanceMode: v })}
              />
              <DangerToggle
                icon={UserX}
                label="Pause New Signups"
                desc="Stop new vendor/user account registrations."
                active={!settings.newRegistrations}
                onChange={(v: boolean) => setSettings({ ...settings, newRegistrations: !v })}
              />
              <DangerToggle
                icon={ShoppingCart}
                label="Freeze Billing / Checkout"
                desc="Shows billing pause notice in user dashboards."
                active={!settings.checkoutActive}
                onChange={(v: boolean) => setSettings({ ...settings, checkoutActive: !v })}
              />
              <DangerToggle
                icon={CalendarX}
                label="Pause Bookings"
                desc="Temporarily pause appointment booking flows."
                active={!settings.bookingActive}
                onChange={(v: boolean) => setSettings({ ...settings, bookingActive: !v })}
              />
            </div>
          </Card>

          <Card className="bg-card border-2 border-border rounded-2xl p-6 shadow-md space-y-4">
            <h4 className="text-xs font-black uppercase text-sky-600 tracking-wider flex items-center gap-2 border-b border-border pb-3">
              <Globe className="w-4 h-4" /> Platform Banner &amp; Identity
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Platform Name</Label>
                <Input
                  value={settings.appName}
                  onChange={(e) => setSettings({ ...settings, appName: e.target.value })}
                  className="h-10 bg-background border-border rounded-xl text-sm font-bold"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Support Email</Label>
                <Input
                  value={settings.supportEmail}
                  onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })}
                  className="h-10 bg-background border-border rounded-xl text-sm"
                />
              </div>
            </div>
            <div className="flex items-center justify-between p-4 bg-muted/50 rounded-xl border border-border">
              <div>
                <Label className="text-xs font-bold">Global Announcement Banner</Label>
                <p className="text-[11px] text-muted-foreground">Display live notice bar on Public Website</p>
              </div>
              <Switch
                checked={Boolean(settings.isGlobalBannerActive)}
                onCheckedChange={(v) => setSettings({ ...settings, isGlobalBannerActive: v })}
              />
            </div>
            <Input
              value={settings.globalBannerMessage}
              onChange={(e) => setSettings({ ...settings, globalBannerMessage: e.target.value })}
              placeholder="Enter live banner message..."
              className="h-10 bg-background border-border rounded-xl text-sm font-semibold"
              disabled={!settings.isGlobalBannerActive}
            />
          </Card>
        </div>

        <div className="lg:col-span-4">
          <Card className="bg-card border-2 border-border rounded-2xl p-6 shadow-md space-y-4">
            <h4 className="text-xs font-black uppercase tracking-wider text-muted-foreground border-b border-border pb-3">
              Live Sync State
            </h4>
            <div className="space-y-3 text-xs">
              <StatusRow label="Public Site (/)" ok={!settings.maintenanceMode} okText="Live" offText="Maintenance" />
              <StatusRow label="User Dashboard (/workspace)" ok={!settings.maintenanceMode} okText="Live" offText="Maintenance" />
              <StatusRow label="Checkout & Billing" ok={settings.checkoutActive} okText="Active" offText="Frozen" />
              <StatusRow label="Appointment Bookings" ok={settings.bookingActive} okText="Active" offText="Paused" />
              <StatusRow label="New Registrations" ok={settings.newRegistrations} okText="Open" offText="Closed" />
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function StatusRow({ label, ok, okText, offText }: { label: string; ok: boolean; okText: string; offText: string }) {
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-border/60 last:border-b-0">
      <span className="font-semibold text-muted-foreground">{label}</span>
      <Badge className={cn('text-[10px] font-bold text-white', ok ? 'bg-emerald-600' : 'bg-rose-600')}>
        {ok ? okText : offText}
      </Badge>
    </div>
  );
}

function DangerToggle({
  label,
  desc,
  active,
  onChange,
  icon: Icon,
}: {
  label: string;
  desc: string;
  active: boolean;
  onChange: (v: boolean) => void;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 p-4 rounded-xl border-2 transition-all',
        active
          ? 'bg-rose-500/10 border-rose-500/40'
          : 'bg-muted/40 border-border'
      )}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={cn(
            'p-2 rounded-lg shrink-0',
            active ? 'bg-rose-600 text-white' : 'bg-background text-muted-foreground border border-border'
          )}
        >
          <Icon className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <p className={cn('text-xs font-black truncate', active ? 'text-rose-600 dark:text-rose-400' : 'text-foreground')}>
            {label}
          </p>
          <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">{desc}</p>
        </div>
      </div>
      <Switch checked={active} onCheckedChange={onChange} />
    </div>
  );
}