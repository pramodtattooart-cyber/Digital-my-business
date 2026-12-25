'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Layout,
  Monitor,
  ShieldCheck,
  Loader2,
  Camera,
  CheckCircle2,
} from 'lucide-react';
import { useFirebase } from '@/firebase';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import Image from 'next/image';
import { logAdminAction } from '@/lib/admin-audit';

export function WebsiteControl() {
  const { firestore, user } = useFirebase();
  const { toast } = useToast();
  const [isSaving, setIsSaving] = useState(false);
  const [config, setConfig] = useState<any>({
    siteName: 'Digital My Business',
    tagline: 'All-in-One Business Operating System',
    heroTitle: 'Grow Your Business Digitally',
    heroDesc: 'Manage billing, digital catalogue, bookings, and customer engagement from one dashboard.',
    ctaText: 'Start Free',
    ctaLink: '/workspace',
    primaryColor: '#0284c7',
    secondaryColor: '#2563eb',
    showAnnouncement: false,
    announcementText: '',
    logoUrl: '',
    bannerUrl: '',
  });

  useEffect(() => {
    if (!firestore) return;
    const configRef = doc(firestore, 'system_config', 'website');
    const unsub = onSnapshot(
      configRef,
      (snap) => {
        if (snap.exists()) setConfig((prev: any) => ({ ...prev, ...snap.data() }));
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
        doc(firestore, 'system_config', 'website'),
        {
          ...config,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await logAdminAction(firestore, {
        adminName: user?.displayName,
        adminEmail: user?.email,
        action: 'WEBSITE_CONFIG_UPDATED',
        target: config.siteName || 'Public Website',
        status: 'SUCCESS',
      });
      toast({
        title: 'Public Website Updated Live',
        description: 'Changes are synced immediately to the public home page (/).',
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
          <div className="p-3.5 bg-gradient-to-br from-pink-600 to-rose-600 rounded-2xl shadow-lg">
            <Layout className="w-7 h-7 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-black uppercase tracking-tight text-foreground leading-none">
              Website Control
            </h2>
            <p className="text-xs font-semibold text-muted-foreground mt-1 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Live-connected to Public Home Page (/) via Firestore system_config/website
            </p>
          </div>
        </div>
        <Button
          onClick={handleSave}
          disabled={isSaving}
          className="h-11 px-6 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase text-xs rounded-xl shadow"
        >
          {isSaving ? <Loader2 className="animate-spin mr-2 w-4 h-4" /> : <ShieldCheck className="mr-2 w-4 h-4" />}
          Publish Live Changes
        </Button>
      </div>

      <Tabs defaultValue="home" className="w-full">
        <TabsList className="bg-muted border border-border p-1 rounded-xl h-11 mb-6">
          <TabsTrigger value="home" className="font-bold text-xs px-5 rounded-lg">Home Page &amp; Banner</TabsTrigger>
          <TabsTrigger value="branding" className="font-bold text-xs px-5 rounded-lg">Branding &amp; Media</TabsTrigger>
        </TabsList>

        <TabsContent value="home" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-6">
              <Card className="bg-card border-2 border-border rounded-2xl p-6 shadow-md">
                <CardHeader className="p-0 mb-5 flex flex-row items-center justify-between border-b border-border pb-4">
                  <div>
                    <CardTitle className="text-base font-black text-foreground">Hero &amp; Site Identity</CardTitle>
                    <CardDescription className="text-xs text-muted-foreground">Synced directly with public / header and hero section</CardDescription>
                  </div>
                  <Monitor className="w-5 h-5 text-sky-600" />
                </CardHeader>
                <CardContent className="p-0 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold">Website Name</Label>
                      <Input
                        value={config.siteName || ''}
                        onChange={(e) => setConfig({ ...config, siteName: e.target.value })}
                        className="h-10 bg-background border-border rounded-xl text-sm font-bold"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold">Tagline</Label>
                      <Input
                        value={config.tagline || ''}
                        onChange={(e) => setConfig({ ...config, tagline: e.target.value })}
                        className="h-10 bg-background border-border rounded-xl text-sm"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold">Hero Headline</Label>
                    <Input
                      value={config.heroTitle || ''}
                      onChange={(e) => setConfig({ ...config, heroTitle: e.target.value })}
                      className="h-11 bg-background border-border rounded-xl text-base font-black"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold">Hero Description</Label>
                    <Textarea
                      value={config.heroDesc || ''}
                      onChange={(e) => setConfig({ ...config, heroDesc: e.target.value })}
                      className="min-h-[90px] bg-background border-border rounded-xl text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold">Primary CTA Button Text</Label>
                      <Input
                        value={config.ctaText || ''}
                        onChange={(e) => setConfig({ ...config, ctaText: e.target.value })}
                        className="h-10 bg-background border-border rounded-xl text-sm font-bold"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold">CTA Link</Label>
                      <Input
                        value={config.ctaLink || ''}
                        onChange={(e) => setConfig({ ...config, ctaLink: e.target.value })}
                        className="h-10 bg-background border-border rounded-xl font-mono text-xs"
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-card border-2 border-border rounded-2xl p-6 shadow-md space-y-4">
                <div className="flex items-center justify-between border-b border-border pb-4">
                  <div>
                    <h3 className="text-base font-black text-foreground">Top Announcement Bar</h3>
                    <p className="text-xs text-muted-foreground">Displays live across the top of the public website</p>
                  </div>
                  <Switch
                    checked={Boolean(config.showAnnouncement)}
                    onCheckedChange={(v) => setConfig({ ...config, showAnnouncement: v })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">Announcement Message</Label>
                  <Input
                    value={config.announcementText || ''}
                    onChange={(e) => setConfig({ ...config, announcementText: e.target.value })}
                    placeholder="Enter live banner announcement..."
                    className="h-10 bg-background border-border rounded-xl text-sm font-semibold"
                  />
                </div>
              </Card>
            </div>

            <div className="lg:col-span-4">
              <Card className="bg-card border-2 border-border rounded-2xl p-6 shadow-md space-y-4">
                <div className="flex items-center gap-2 text-xs font-black uppercase text-sky-600">
                  <Monitor className="w-4 h-4" /> Live Preview
                </div>
                {config.showAnnouncement && config.announcementText && (
                  <div className="rounded-lg bg-sky-600 text-white text-[11px] font-bold px-3 py-1.5 text-center truncate">
                    {config.announcementText}
                  </div>
                )}
                <div className="p-4 rounded-xl bg-muted/60 border border-border space-y-3">
                  <p className="text-[11px] font-black uppercase text-sky-600">{config.siteName}</p>
                  <h4 className="text-lg font-black text-foreground leading-tight">{config.heroTitle}</h4>
                  <p className="text-xs text-muted-foreground line-clamp-3">{config.heroDesc}</p>
                  <div className="h-9 bg-sky-600 text-white rounded-lg flex items-center justify-center font-bold text-xs">
                    {config.ctaText || 'Start Free'}
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="branding">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <ImageConfigCard label="Website Logo URL" value={config.logoUrl || ''} onChange={(v: string) => setConfig({ ...config, logoUrl: v })} />
            <ImageConfigCard label="Hero Banner Image URL" value={config.bannerUrl || ''} onChange={(v: string) => setConfig({ ...config, bannerUrl: v })} />
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ImageConfigCard({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <Card className="bg-card border-2 border-border rounded-2xl p-6 shadow-md space-y-4">
      <h4 className="text-sm font-black uppercase text-foreground">{label}</h4>
      <div className="relative aspect-video rounded-xl border-2 border-dashed border-border bg-muted/50 flex items-center justify-center overflow-hidden">
        {value ? (
          <Image src={value} alt={label} fill className="object-contain p-4" unoptimized />
        ) : (
          <Camera className="w-10 h-10 text-muted-foreground/40" />
        )}
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs font-bold">Image URL</Label>
        <Input
          placeholder="https://..."
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-10 bg-background border-border rounded-xl font-mono text-xs"
        />
      </div>
    </Card>
  );
}
