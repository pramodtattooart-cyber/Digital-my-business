'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Layers,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAppState } from '@/context/app-state-provider';
import { useFirebase, useUser } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

const MAX_POSTERS = 8;
const MAX_TOTAL_BYTES = 760 * 1024; // Keep comfortably under Firestore 1MB doc limit

/**
 * Resolves a clean deduplicated list of banner poster URLs/data-URLs from businessDetails.
 */
export function resolvePosterList(businessDetails?: any): string[] {
  if (!businessDetails || typeof businessDetails !== 'object') return [];
  const list: string[] = [];
  const seen = new Set<string>();

  const pushUnique = (val: unknown) => {
    if (typeof val !== 'string') return;
    const trimmed = val.trim();
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    list.push(trimmed);
  };

  if (Array.isArray(businessDetails.banners)) {
    businessDetails.banners.forEach(pushUnique);
  }
  pushUnique(businessDetails.banner);

  return list;
}

/**
 * Compresses an uploaded poster image via offscreen canvas so multiple posters
 * upload fast and safely fit within Firestore document size limits.
 */
function compressPosterImage(file: File, maxDim = 1100, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const img = new window.Image();
      img.onerror = () => resolve(dataUrl);
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          canvas.width = Math.max(1, width);
          canvas.height = Math.max(1, height);
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(dataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const out = canvas.toDataURL('image/jpeg', quality);
          resolve(out.length < dataUrl.length ? out : dataUrl);
        } catch {
          resolve(dataUrl);
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

interface MultiPosterBannerProps {
  onOpenSettings?: () => void;
  showControls?: boolean;
}

export function MultiPosterBanner({ onOpenSettings, showControls = true }: MultiPosterBannerProps) {
  const { businessDetails, setBusinessDetails, isGuestMode } = useAppState();
  const { firestore } = useFirebase();
  const { user } = useUser();
  const { toast } = useToast();

  const posters = useMemo(() => resolvePosterList(businessDetails), [businessDetails]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isManagerOpen, setIsManagerOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    if (posters.length === 0) {
      setActiveIndex(0);
    } else if (activeIndex >= posters.length) {
      setActiveIndex(posters.length - 1);
    }
  }, [posters.length, activeIndex]);

  // Smooth auto-sliding when 2+ posters exist
  useEffect(() => {
    if (posters.length <= 1 || isPaused || isManagerOpen) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % posters.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [posters.length, isPaused, isManagerOpen]);

  const persistPosters = async (nextPosters: string[], toastTitle: string, toastDesc: string) => {
    const primaryBanner = nextPosters[0] || '';
    const updatedDetails = {
      ...(businessDetails || {}),
      banner: primaryBanner,
      banners: nextPosters,
    };

    setBusinessDetails(updatedDetails);

    if (isGuestMode || !firestore || !user?.uid) {
      try {
        if (typeof window !== 'undefined') {
          const serialized = JSON.stringify(updatedDetails);
          window.sessionStorage.setItem('dmb_guest_business_details', serialized);
          window.localStorage.setItem('dmb_guest_business_details', serialized);
        }
        toast({ title: toastTitle, description: toastDesc });
      } catch {
        toast({
          variant: 'destructive',
          title: 'Storage Limit Reached',
          description: 'Too many large posters for browser storage. Please remove an older poster first.',
        });
      }
      return;
    }

    try {
      await setDoc(
        doc(firestore, 'users', user.uid),
        {
          businessDetails: {
            banner: primaryBanner,
            banners: nextPosters,
          },
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      toast({ title: toastTitle, description: toastDesc });
    } catch (err) {
      console.error('Multi-poster save error:', err);
      toast({
        variant: 'destructive',
        title: 'Save Failed',
        description: 'Could not save posters to cloud. Try uploading fewer or smaller images.',
      });
    }
  };

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const imageFiles = files.filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) {
      toast({
        variant: 'destructive',
        title: 'Invalid File',
        description: 'Please select JPG, PNG, or WebP poster images.',
      });
      return;
    }

    const remainingSlots = MAX_POSTERS - posters.length;
    if (remainingSlots <= 0) {
      toast({
        variant: 'destructive',
        title: `Maximum ${MAX_POSTERS} Posters Allowed`,
        description: 'Open Manage Posters to remove an old poster before uploading more.',
      });
      return;
    }

    const filesToProcess = imageFiles.slice(0, remainingSlots);
    setIsUploading(true);
    try {
      const compressedList: string[] = [];
      for (const file of filesToProcess) {
        let compressed = await compressPosterImage(file, 1100, 0.72);
        if (compressed.length > 130 * 1024) {
          compressed = await compressPosterImage(file, 880, 0.62);
        }
        compressedList.push(compressed);
      }

      const combined = [...posters, ...compressedList];
      const approxBytes = combined.reduce((sum, item) => sum + item.length, 0);
      if (approxBytes > MAX_TOTAL_BYTES) {
        toast({
          variant: 'destructive',
          title: 'Poster Storage Full',
          description: 'Please remove an existing poster or upload smaller images so all slides save cleanly.',
        });
        return;
      }

      await persistPosters(
        combined,
        `${compressedList.length} Poster${compressedList.length > 1 ? 's' : ''} Uploaded`,
        `Total ${combined.length} poster${combined.length > 1 ? 's' : ''} live in your sliding banner.`
      );
      setActiveIndex(posters.length);
    } catch {
      toast({
        variant: 'destructive',
        title: 'Upload Failed',
        description: 'Unable to process selected poster images.',
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemovePoster = async (indexToRemove: number) => {
    const next = posters.filter((_, idx) => idx !== indexToRemove);
    setIsUploading(true);
    try {
      await persistPosters(next, 'Poster Removed', 'Updated sliding banner saved.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleMovePoster = async (fromIndex: number, direction: -1 | 1) => {
    const toIndex = fromIndex + direction;
    if (toIndex < 0 || toIndex >= posters.length) return;
    const next = [...posters];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    setIsUploading(true);
    try {
      await persistPosters(next, 'Slide Order Updated', 'Poster sequence saved.');
      setActiveIndex(toIndex);
    } finally {
      setIsUploading(false);
    }
  };

  const goPrev = () => {
    if (posters.length <= 1) return;
    setActiveIndex((prev) => (prev - 1 + posters.length) % posters.length);
  };

  const goNext = () => {
    if (posters.length <= 1) return;
    setActiveIndex((prev) => (prev + 1) % posters.length);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    setIsPaused(true);
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const startX = touchStartXRef.current;
    const endX = e.changedTouches[0]?.clientX ?? null;
    touchStartXRef.current = null;
    if (startX !== null && endX !== null && posters.length > 1) {
      const delta = startX - endX;
      if (Math.abs(delta) > 40) {
        if (delta > 0) goNext();
        else goPrev();
      }
    }
    setIsPaused(false);
  };

  return (
    <>
      {/* Hidden Multi-File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleFilesSelected}
        className="hidden"
      />

      {/* SLIDING MULTI-POSTER COVER BANNER */}
      <div
        className="relative w-full h-[210px] sm:h-[310px] md:h-[370px] overflow-hidden bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#0d1117] group select-none"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {posters.length > 0 ? (
          <>
            {/* Horizontal Sliding Track */}
            <div
              className="flex w-full h-full transition-transform duration-700 ease-out"
              style={{ transform: `translateX(-${activeIndex * 100}%)` }}
            >
              {posters.map((src, idx) => (
                <div key={`${idx}-${src.slice(0, 24)}`} className="w-full h-full shrink-0 relative">
                  <img
                    src={src}
                    alt={`${businessDetails.name || 'Business'} Poster ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </div>
              ))}
            </div>

            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/25 pointer-events-none" />

            {/* Left / Right Slide Controls */}
            {posters.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous poster"
                  className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-20 h-9 w-9 sm:h-11 sm:w-11 rounded-full bg-black/55 hover:bg-black/80 text-white border border-white/25 flex items-center justify-center backdrop-blur-sm transition-all shadow-lg"
                >
                  <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next poster"
                  className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-20 h-9 w-9 sm:h-11 sm:w-11 rounded-full bg-black/55 hover:bg-black/80 text-white border border-white/25 flex items-center justify-center backdrop-blur-sm transition-all shadow-lg"
                >
                  <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
                </button>
              </>
            )}

            {/* Bottom-Right Slide Dots & Counter */}
            {posters.length > 1 && (
              <div className="absolute bottom-3 sm:bottom-4 right-3 sm:right-6 z-20 flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/60 backdrop-blur-md border border-white/20">
                <div className="flex items-center gap-1.5">
                  {posters.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      aria-label={`Go to poster ${idx + 1}`}
                      className={cn(
                        'h-2 rounded-full transition-all',
                        activeIndex === idx ? 'w-6 bg-amber-400' : 'w-2 bg-white/45 hover:bg-white/80'
                      )}
                    />
                  ))}
                </div>
                <span className="text-[10px] font-black text-white/90 pl-1 border-l border-white/20">
                  {activeIndex + 1}/{posters.length}
                </span>
              </div>
            )}
          </>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-center px-6 gap-3">
            <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 text-amber-400">
              <ImageIcon className="w-8 h-8" />
            </div>
            <p className="text-xs sm:text-sm font-bold text-gray-200 max-w-md">
              {showControls
                ? 'Upload multiple shop posters right here to display an auto-sliding banner.'
                : 'Banner posters can be uploaded from Settings.'}
            </p>
            {showControls && (
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <Button
                  type="button"
                  size="sm"
                  disabled={isUploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs rounded-full px-5 shadow-md"
                >
                  {isUploading ? (
                    <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4 mr-1.5" />
                  )}
                  Upload Multi Posters
                </Button>
                {onOpenSettings && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={onOpenSettings}
                    className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-full px-5"
                  >
                    Import Poster from Google
                  </Button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Top-Right Floating Multi-Poster Upload & Manage Controls */}
        {showControls && (
          <div className="absolute top-3 right-3 sm:top-4 sm:right-6 z-20 flex items-center gap-2">
            <button
              type="button"
              disabled={isUploading || posters.length >= MAX_POSTERS}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-full bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-black text-[11px] sm:text-xs uppercase shadow-lg border border-amber-200/80 transition-all"
            >
              {isUploading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              <span>{posters.length > 0 ? 'Add Posters' : 'Upload Posters'}</span>
            </button>

            {posters.length > 0 && (
              <button
                type="button"
                onClick={() => setIsManagerOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:py-2 rounded-full bg-black/65 hover:bg-black/85 text-white font-bold text-[11px] sm:text-xs border border-white/25 backdrop-blur-md shadow-lg transition-all"
              >
                <Layers className="w-3.5 h-3.5 text-amber-400" />
                <span>Manage ({posters.length})</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* MULTI-POSTER MANAGER MODAL */}
      <Dialog open={isManagerOpen} onOpenChange={setIsManagerOpen}>
        <DialogContent className="max-w-2xl bg-white dark:bg-[#161b22] border-2 border-amber-500 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-black uppercase tracking-tight flex items-center gap-2">
              <Layers className="w-5 h-5 text-amber-500" />
              Multi-Poster Banner Manager ({posters.length}/{MAX_POSTERS})
            </DialogTitle>
            <DialogDescription className="text-xs font-medium">
              Upload multiple shop posters, reorder slides, or remove old banners. Changes save automatically.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                Slide #1 is also used as your main cover banner across your profile.
              </span>
              <Button
                type="button"
                size="sm"
                disabled={isUploading || posters.length >= MAX_POSTERS}
                onClick={() => fileInputRef.current?.click()}
                className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-black uppercase text-xs rounded-xl"
              >
                {isUploading ? (
                  <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4 mr-1.5" />
                )}
                Upload More Posters
              </Button>
            </div>

            {posters.length === 0 ? (
              <div className="p-8 rounded-xl border-2 border-dashed border-slate-300 dark:border-white/15 text-center space-y-2">
                <ImageIcon className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-xs font-bold text-slate-500">No posters uploaded yet.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[55vh] overflow-y-auto pr-1">
                {posters.map((src, idx) => (
                  <div
                    key={`${idx}-${src.slice(0, 24)}`}
                    className={cn(
                      'rounded-xl border-2 overflow-hidden bg-slate-950',
                      idx === activeIndex ? 'border-amber-500' : 'border-slate-300 dark:border-white/15'
                    )}
                  >
                    <div className="relative aspect-[16/7] w-full bg-slate-900">
                      <img src={src} alt={`Poster ${idx + 1}`} className="w-full h-full object-cover" />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/75 text-amber-300 text-[10px] font-black uppercase border border-white/20">
                        Slide #{idx + 1}
                      </span>
                    </div>
                    <div className="px-2.5 py-2 bg-white dark:bg-[#0d1117] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0 || isUploading}
                          onClick={() => void handleMovePoster(idx, -1)}
                          title="Move Earlier"
                          className="h-7 w-7 rounded-lg border border-slate-300 dark:border-white/15 hover:bg-amber-100 dark:hover:bg-white/10 disabled:opacity-35 flex items-center justify-center"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === posters.length - 1 || isUploading}
                          onClick={() => void handleMovePoster(idx, 1)}
                          title="Move Later"
                          className="h-7 w-7 rounded-lg border border-slate-300 dark:border-white/15 hover:bg-amber-100 dark:hover:bg-white/10 disabled:opacity-35 flex items-center justify-center"
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={isUploading}
                        onClick={() => void handleRemovePoster(idx)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-600 text-red-700 hover:text-white border border-red-200 text-[11px] font-bold transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
