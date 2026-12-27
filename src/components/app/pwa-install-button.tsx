'use client';

import React, { useState } from 'react';
import {
  Download,
  Smartphone,
  Monitor,
  Laptop,
  Share,
  MoreVertical,
  PlusSquare,
  CheckCircle2,
  ExternalLink,
  Copy,
  Check,
  AlertCircle,
} from 'lucide-react';
import { usePWAInstall } from '@/hooks/use-pwa-install';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

type PWAInstallButtonProps = {
  className?: string;
  compactOnMobile?: boolean;
};

export function PWAInstallButton({
  className,
  compactOnMobile = true,
}: PWAInstallButtonProps) {
  const {
    canNativeInstall,
    isInstalled,
    isReady,
    platform,
    isSafari,
    isInIframe,
    currentUrl,
    triggerInstall,
  } = usePWAInstall();
  const { toast } = useToast();
  const [guideOpen, setGuideOpen] = useState(false);
  const [justInstalled, setJustInstalled] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Hide once already running as an installed standalone app
  if (!isReady || isInstalled) return null;

  const handleClick = async () => {
    if (canNativeInstall) {
      const result = await triggerInstall();
      if (result === 'accepted') {
        setJustInstalled(true);
        return;
      }
      if (result === 'manual') {
        setGuideOpen(true);
      }
      return;
    }
    setGuideOpen(true);
  };

  const handleCopyUrl = async () => {
    if (!currentUrl) return;
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopiedLink(true);
      toast({
        title: 'App link copied',
        description: 'Open Chrome, Edge, or Safari and paste the link to install on Mac or PC.',
      });
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      toast({
        title: 'Copy failed',
        description: 'Please copy the URL directly from your browser address bar.',
        variant: 'destructive',
      });
    }
  };

  if (justInstalled) {
    return (
      <span className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-700 text-xs font-extrabold whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5" />
        Installed
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="Download App"
        title="Download App for Mac, Windows PC, Laptop & Mobile"
        className={cn(
          'inline-flex items-center justify-center gap-1.5 h-9 sm:h-10 px-3 sm:px-4 rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-sky-600 hover:brightness-105 text-white border-2 border-emerald-700/30 shadow-[0_4px_12px_rgba(16,185,129,0.28)] font-extrabold text-xs sm:text-[13px] whitespace-nowrap shrink-0 transition-all active:scale-95 cursor-pointer',
          className
        )}
      >
        <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
        <span className={compactOnMobile ? 'hidden sm:inline' : 'inline'}>
          Download App
        </span>
        {compactOnMobile && <span className="sm:hidden">App</span>}
      </button>

      <Dialog open={guideOpen} onOpenChange={setGuideOpen}>
        <DialogContent className="bg-white border-2 border-sky-200 rounded-3xl max-w-md max-h-[90vh] overflow-y-auto text-slate-900 p-6">
          <DialogHeader className="text-left space-y-1.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-500 to-emerald-500 text-white flex items-center justify-center shadow-md mb-1">
              <Download className="w-6 h-6" />
            </div>
            <DialogTitle className="text-lg font-black uppercase text-slate-900">
              Download &amp; Install App
            </DialogTitle>
            <DialogDescription className="text-xs font-semibold text-slate-600">
              Digital My Business ko Mac, Windows PC, Laptop aur Mobile par direct app ki tarah install karein — bina App Store / Play Store ke.
            </DialogDescription>
          </DialogHeader>

          {isInIframe && currentUrl && (
            <div className="mt-2 p-3.5 rounded-2xl bg-amber-50 border-2 border-amber-300 space-y-2.5 text-left">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <p className="text-xs font-semibold text-amber-900 leading-relaxed">
                  Preview window ke andar Mac/PC browser install allow nahi karta. Pehle is app ko{' '}
                  <strong>direct naye browser tab</strong> me kholein, phir <strong>Download App</strong> dabayein.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={currentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 h-9 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black flex items-center justify-center gap-1.5 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Open in New Tab
                </a>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleCopyUrl}
                  className="h-9 px-3 rounded-xl border-amber-400 bg-white text-amber-900 hover:bg-amber-100 text-xs font-bold"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </Button>
              </div>
            </div>
          )}

          <div className="space-y-2.5 mt-2">
            {/* MacBook / iMac */}
            <div
              className={cn(
                'p-3.5 rounded-2xl border-2 text-left transition-colors',
                platform === 'mac'
                  ? 'bg-indigo-50 border-indigo-400'
                  : 'bg-sky-50/60 border-sky-100'
              )}
            >
              <div className="flex items-center gap-2 font-black text-xs uppercase text-slate-900 mb-1">
                <Laptop className="w-4 h-4 text-indigo-600 shrink-0" />
                <span>MacBook / iMac ({isSafari ? 'Safari' : 'Chrome, Edge & Safari'})</span>
              </div>
              <p className="text-xs text-slate-600 font-medium leading-relaxed">
                <strong>Safari me:</strong> Upar menu bar me <strong>File</strong> →{' '}
                <strong>&quot;Add to Dock...&quot;</strong> click karein (macOS Sonoma ya naya version).
                <br />
                <strong>Chrome / Edge me:</strong> Address bar ke right side{' '}
                <strong>⊕ Install</strong> icon ya{' '}
                <MoreVertical className="w-3.5 h-3.5 inline -mt-0.5 text-slate-800" /> menu →{' '}
                <strong>&quot;Install Digital My Business&quot;</strong> par click karein.
              </p>
            </div>

            {/* Windows PC / Laptop */}
            <div
              className={cn(
                'p-3.5 rounded-2xl border-2 text-left transition-colors',
                platform === 'windows'
                  ? 'bg-blue-50 border-blue-400'
                  : 'bg-sky-50/60 border-sky-100'
              )}
            >
              <div className="flex items-center gap-2 font-black text-xs uppercase text-slate-900 mb-1">
                <Monitor className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Windows PC &amp; Laptop (Chrome / Edge)</span>
              </div>
              <p className="text-xs text-slate-600 font-medium leading-relaxed">
                Address bar me right side <strong>⊕ Install</strong> icon par click karein, ya{' '}
                <MoreVertical className="w-3.5 h-3.5 inline -mt-0.5 text-slate-800" /> menu →{' '}
                <strong>&quot;Cast, save, and share&quot; / &quot;Apps&quot;</strong> →{' '}
                <strong>&quot;Install Digital My Business&quot;</strong> chunein.
              </p>
            </div>

            {/* Android */}
            <div
              className={cn(
                'p-3.5 rounded-2xl border-2 text-left transition-colors',
                platform === 'android'
                  ? 'bg-emerald-50 border-emerald-400'
                  : 'bg-sky-50/60 border-sky-100'
              )}
            >
              <div className="flex items-center gap-2 font-black text-xs uppercase text-slate-900 mb-1">
                <Smartphone className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Android Mobile (Chrome)</span>
              </div>
              <p className="text-xs text-slate-600 font-medium leading-relaxed">
                Chrome me upar right side{' '}
                <MoreVertical className="w-3.5 h-3.5 inline -mt-0.5 text-slate-800" /> menu dabayein →{' '}
                <strong>&quot;Install app&quot;</strong> ya{' '}
                <strong>&quot;Add to Home screen&quot;</strong> select karein.
              </p>
            </div>

            {/* iOS / iPhone */}
            <div
              className={cn(
                'p-3.5 rounded-2xl border-2 text-left transition-colors',
                platform === 'ios'
                  ? 'bg-sky-50 border-sky-400'
                  : 'bg-sky-50/60 border-sky-100'
              )}
            >
              <div className="flex items-center gap-2 font-black text-xs uppercase text-slate-900 mb-1">
                <Smartphone className="w-4 h-4 text-sky-600 shrink-0" />
                <span>iPhone / iPad (Safari)</span>
              </div>
              <p className="text-xs text-slate-600 font-medium leading-relaxed">
                Safari me neeche{' '}
                <Share className="w-3.5 h-3.5 inline -mt-0.5 text-sky-700" />{' '}
                <strong>Share</strong> button dabayein →{' '}
                <PlusSquare className="w-3.5 h-3.5 inline -mt-0.5 text-sky-700" />{' '}
                <strong>&quot;Add to Home Screen&quot;</strong> tap karein.
              </p>
            </div>
          </div>

          <div className="pt-2">
            {canNativeInstall ? (
              <Button
                type="button"
                onClick={async () => {
                  const res = await triggerInstall();
                  if (res === 'accepted') {
                    setGuideOpen(false);
                    setJustInstalled(true);
                  }
                }}
                className="w-full h-11 bg-gradient-to-r from-emerald-500 to-sky-600 hover:brightness-105 text-white font-black uppercase text-xs rounded-xl shadow-md"
              >
                <Download className="w-4 h-4 mr-2" /> Install Now
              </Button>
            ) : (
              <Button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="w-full h-11 bg-gradient-to-r from-sky-500 to-blue-600 hover:brightness-105 text-white font-black uppercase text-xs rounded-xl shadow-md"
              >
                Got It
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
