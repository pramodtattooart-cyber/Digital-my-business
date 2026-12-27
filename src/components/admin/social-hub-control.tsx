'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useFirebase } from '@/firebase';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import {
  Share2,
  Instagram,
  Facebook,
  Youtube,
  MessageSquare,
  Twitter,
  Loader2,
  ShieldCheck,
  Globe,
  ExternalLink,
  CheckCircle2,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { logAdminAction } from '@/lib/admin-audit';
import { cn } from '@/lib/utils';

const SOCIAL_CHANNELS = [
  { id: 'instagram', label: 'Instagram', icon: Instagram, color: 'text-pink-500', placeholder: 'https://instagram.com/yourbusiness' },
  { id: 'facebook', label: 'Facebook', icon: Facebook, color: 'text-blue-500', placeholder: 'https://facebook.com/yourbusiness' },
  { id: 'youtube', label: 'YouTube', icon: Youtube, color: 'text-red-500', placeholder: 'https://youtube.com/@yourbusiness' },
  { id: 'whatsapp', label: 'WhatsApp', icon: MessageSquare, color: 'text-emerald-500', placeholder: 'https://wa.me/919876543210' },
  { id: 'twitter', label: 'X (Twitter)', icon: Twitter, color: 'text-slate-100', placeholder: 'https://x.com/yourbusiness' },
  { id: 'telegram', label: 'Telegram', icon: Globe, color: 'text-sky-400', placeholder: 'https://t.me/yourchannel' },
] as const;

function safeExternalUrl(raw: string): string | null {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

export function SocialHubControl() {
  const { firestore, user } = useFirebase();
  const { toast } = useToast();
  const [isSaving, setIsSaving] = useState(false);
  const [config, setConfig] = useState<Record<string, any>>({
    instagram: '',
    facebook: '',
    youtube: '',
    whatsapp: '',
    twitter: '',
    telegram: '',
  });

  useEffect(() => {
    if (!firestore) return;
    const unsub = onSnapshot(
      doc(firestore, 'system_config', 'social'),
      (snap) => {
        if (snap.exists()) setConfig((prev) => ({ ...prev, ...snap.data() }));
      },
      (error) => {
        console.error('Social hub snapshot error:', error);
      }
    );
    return () => unsub();
  }, [firestore]);

  const connectedChannels = useMemo(
    () =>
      SOCIAL_CHANNELS.map((ch) => ({
        ...ch,
        url: safeExternalUrl(String(config[ch.id] || '')),
      })).filter((ch) => Boolean(ch.url)),
    [config]
  );

  const handleSave = async () => {
    if (!firestore) return;
    setIsSaving(true);
    try {
      const sanitized: Record<string, string> = {};
      for (const ch of SOCIAL_CHANNELS) {
        const val = String(config[ch.id] || '').trim();
        if (val && !safeExternalUrl(val)) {
          toast({
            variant: 'destructive',
            title: `Invalid ${ch.label} URL`,
            description: 'Please use a full https:// link.',
          });
          setIsSaving(false);
          return;
        }
        sanitized[ch.id] = val;
      }

      await setDoc(
        doc(firestore, 'system_config', 'social'),
        {
          ...sanitized,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      await logAdminAction(firestore, {
        adminName: user?.displayName,
        adminEmail: user?.email,
        action: 'SOCIAL_HUB_UPDATED',
        target: `${Object.values(sanitized).filter(Boolean).length} channels linked`,
        status: 'SUCCESS',
      });

      toast({
        title: 'Social Hub Synced Live',
        description: `${Object.values(sanitized).filter(Boolean).length} verified channel links saved to Firestore.`,
      });
    } catch (e: any) {
      console.error('Save social hub config error:', e);
      toast({ variant: 'destructive', title: 'Sync Failed', description: e?.message || 'Permission denied.' });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-16 text-left">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-5">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-gradient-to-br from-blue-600 to-sky-600 rounded-2xl shadow-lg">
            <Share2 className="w-7 h-7 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-black uppercase tracking-tight text-foreground leading-none">
              Social Hub Control
            </h2>
            <p className="text-xs font-semibold text-muted-foreground mt-1 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              Live Firestore sync ({connectedChannels.length}/{SOCIAL_CHANNELS.length} channels active)
            </p>
          </div>
        </div>
        <Button
          onClick={handleSave}
          disabled={isSaving}
          className="h-11 px-6 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-xs rounded-xl shadow"
        >
          {isSaving ? <Loader2 className="animate-spin mr-2 w-4 h-4" /> : <ShieldCheck className="mr-2 w-4 h-4" />}
          Save Live Links
        </Button>
      </div>

      <Card className="bg-card border-2 border-border rounded-2xl p-6 shadow-md">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {SOCIAL_CHANNELS.map((ch) => {
            const Icon = ch.icon;
            const liveUrl = safeExternalUrl(String(config[ch.id] || ''));
            return (
              <div key={ch.id} className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className={cn('text-xs font-bold flex items-center gap-1.5', ch.color)}>
                    <Icon className="w-4 h-4" /> {ch.label}
                  </Label>
                  {liveUrl ? (
                    <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-none text-[10px]">
                      Live
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-[10px] text-muted-foreground">
                      Not set
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    value={config[ch.id] || ''}
                    onChange={(e) => setConfig({ ...config, [ch.id]: e.target.value })}
                    className="h-10 bg-background border-border rounded-xl font-mono text-xs"
                    placeholder={ch.placeholder}
                  />
                  {liveUrl && (
                    <a
                      href={liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-10 w-10 shrink-0 rounded-xl border border-border bg-muted/50 hover:bg-accent flex items-center justify-center text-sky-600"
                      title={`Test ${ch.label} link`}
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <Card className="bg-card border-2 border-border rounded-2xl p-6 shadow-md space-y-3">
        <h3 className="text-sm font-black uppercase tracking-wide text-foreground">
          Live Connected Channels ({connectedChannels.length})
        </h3>
        {connectedChannels.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Add one or more official HTTPS social media links above and click Save Live Links.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2.5">
            {connectedChannels.map((ch) => {
              const Icon = ch.icon;
              return (
                <a
                  key={ch.id}
                  href={ch.url!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-border bg-muted/40 hover:bg-accent text-xs font-bold transition-colors"
                >
                  <Icon className={cn('w-4 h-4', ch.color)} />
                  <span>{ch.label}</span>
                  <ExternalLink className="w-3 h-3 text-muted-foreground" />
                </a>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}