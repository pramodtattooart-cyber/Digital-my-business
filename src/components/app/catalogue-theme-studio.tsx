'use client';

import React, { useEffect, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Check, LayoutTemplate, Loader2, Palette, RotateCcw, Save, SunMoon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAppState } from '@/context/app-state-provider';
import { useFirebase, useUser } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
  applyCatalogueThemeCssVariables,
  CATALOGUE_COLOR_TONES,
  CATALOGUE_SURFACE_MODES,
  CATALOGUE_TEMPLATES,
  DEFAULT_CATALOGUE_THEME,
  normalizeCatalogueTheme,
  resolveCatalogueThemeStyles,
  sanitizeHexColor,
  type CatalogueCardStyle,
  type CatalogueColorToneId,
  type CatalogueSurfaceMode,
  type CatalogueTemplateId,
  type CatalogueThemeConfig,
} from '@/lib/catalogue-themes';
import { syncPublicLiveCatalogue } from '@/components/app/catalogue-qr-share-studio';

interface CatalogueThemeStudioProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  publishedItems: any[];
  importedGooglePhotos?: any[];
}

function TemplateMiniWireframe({
  templateId,
  accent,
}: {
  templateId: CatalogueTemplateId;
  accent: string;
}) {
  const isNoir = templateId === 'noir-studio';
  const isWarm = templateId === 'editorial-luxury';
  const isList = templateId === 'catalog-list';
  const isSidebar = templateId === 'royal-gold' || templateId === 'noir-studio' || templateId === 'catalog-list';
  const bg = isNoir ? '#0B0F17' : isWarm ? '#FAF6EF' : '#F8FAFC';
  const card = isNoir ? '#182032' : '#FFFFFF';
  const border = isNoir ? 'rgba(255,255,255,0.16)' : templateId === 'royal-gold' ? '#111827' : 'rgba(15,23,42,0.12)';
  const line = isNoir ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.16)';

  return (
    <div
      className="w-full h-24 rounded-xl overflow-hidden border p-2 flex flex-col gap-1.5 select-none"
      style={{ backgroundColor: bg, borderColor: border }}
    >
      {/* Mini Hero Banner */}
      <div
        className="w-full h-5 rounded-md relative overflow-hidden"
        style={{
          background: isNoir
            ? `linear-gradient(90deg, #111827, ${accent}55)`
            : `linear-gradient(90deg, ${accent}CC, ${accent}55)`,
        }}
      >
        <div
          className="absolute bottom-1 left-1.5 w-3 h-3 rounded-full border"
          style={{ backgroundColor: '#FFFFFF', borderColor: accent }}
        />
      </div>

      {/* Mini Body Layout */}
      <div className="flex-1 flex gap-1.5 min-h-0">
        {isSidebar && (
          <div
            className="w-7 rounded-md p-1 flex flex-col gap-1 border shrink-0"
            style={{ backgroundColor: card, borderColor: border }}
          >
            <div className="h-1.5 w-full rounded-sm" style={{ backgroundColor: accent }} />
            <div className="h-1 w-4/5 rounded-sm" style={{ backgroundColor: line }} />
            <div className="h-1 w-3/4 rounded-sm" style={{ backgroundColor: line }} />
          </div>
        )}

        <div className="flex-1 flex flex-col gap-1 min-w-0">
          {!isSidebar && (
            <div className="flex items-center gap-1">
              <div className="h-1.5 w-7 rounded-sm" style={{ backgroundColor: accent }} />
              <div className="h-1.5 w-6 rounded-sm" style={{ backgroundColor: line }} />
              <div className="h-1.5 w-6 rounded-sm" style={{ backgroundColor: line }} />
            </div>
          )}

          {isList ? (
            <div className="flex-1 flex flex-col gap-1">
              {[0, 1].map((idx) => (
                <div
                  key={idx}
                  className="flex-1 rounded-md border px-1.5 flex items-center gap-1.5"
                  style={{ backgroundColor: card, borderColor: border }}
                >
                  <div className="w-4 h-3.5 rounded-sm shrink-0" style={{ backgroundColor: line }} />
                  <div className="flex-1 space-y-0.5">
                    <div className="h-1 w-3/4 rounded-sm" style={{ backgroundColor: line }} />
                    <div className="h-1 w-1/2 rounded-sm" style={{ backgroundColor: accent }} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className={cn('flex-1 grid gap-1', templateId === 'modern-bazaar' ? 'grid-cols-4' : 'grid-cols-3')}>
              {(templateId === 'modern-bazaar' ? [0, 1, 2, 3] : [0, 1, 2]).map((idx) => (
                <div
                  key={idx}
                  className={cn(
                    'rounded-md border p-1 flex flex-col justify-between',
                    templateId === 'royal-gold' && 'border-b-2'
                  )}
                  style={{ backgroundColor: card, borderColor: border }}
                >
                  <div
                    className={cn('w-full rounded-sm', templateId === 'editorial-luxury' || templateId === 'minimal-gallery' ? 'h-5' : 'h-4')}
                    style={{ backgroundColor: line }}
                  />
                  <div className="h-1 w-2/3 rounded-sm" style={{ backgroundColor: accent }} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function CatalogueThemeStudio({
  open,
  onOpenChange,
  publishedItems,
  importedGooglePhotos,
}: CatalogueThemeStudioProps) {
  const { businessDetails, setBusinessDetails, currentUser, isGuestMode } = useAppState();
  const { firestore } = useFirebase();
  const { user } = useUser();
  const { toast } = useToast();

  const [draft, setDraft] = useState<CatalogueThemeConfig>(() =>
    normalizeCatalogueTheme(businessDetails?.catalogueTheme)
  );
  const [originalTheme, setOriginalTheme] = useState<CatalogueThemeConfig>(() =>
    normalizeCatalogueTheme(businessDetails?.catalogueTheme)
  );
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (open) {
      const current = normalizeCatalogueTheme(businessDetails?.catalogueTheme);
      setDraft(current);
      setOriginalTheme(current);
      applyCatalogueThemeCssVariables(current);
    }
  }, [open, businessDetails?.catalogueTheme]);

  // Apply live preview immediately to the ENTIRE website via CSS variables (no reload!)
  const updateDraft = (patch: Partial<CatalogueThemeConfig>) => {
    const next = normalizeCatalogueTheme({ ...draft, ...patch });
    setDraft(next);
    applyCatalogueThemeCssVariables(next);
    setBusinessDetails({
      ...(businessDetails || {}),
      catalogueTheme: next,
    });
  };

  const handleCancel = () => {
    applyCatalogueThemeCssVariables(originalTheme);
    setBusinessDetails({
      ...(businessDetails || {}),
      catalogueTheme: originalTheme,
    });
    onOpenChange(false);
  };

  const handleSaveTheme = async () => {
    setIsSaving(true);
    const finalTheme = normalizeCatalogueTheme(draft);
    const updatedDetails = {
      ...(businessDetails || {}),
      catalogueTheme: finalTheme,
    };

    try {
      applyCatalogueThemeCssVariables(finalTheme);
      setBusinessDetails(updatedDetails);
      setOriginalTheme(finalTheme);

      if (isGuestMode || !firestore || !user?.uid) {
        if (typeof window !== 'undefined') {
          try {
            const serialized = JSON.stringify(updatedDetails);
            window.sessionStorage.setItem('dmb_guest_business_details', serialized);
            window.localStorage.setItem('dmb_guest_business_details', serialized);
          } catch {
            // ignore storage limit
          }
        }
        await syncPublicLiveCatalogue({
          firestore: undefined,
          uid: currentUser?.uid || 'GUEST_NODE',
          businessDetails: updatedDetails,
          publishedItems,
          importedGooglePhotos,
        }).catch(() => {});
        toast({
          title: 'Global Theme Applied & Saved',
          description: 'Selected color theme & layout updated instantly across your website and Live Shop.',
        });
        onOpenChange(false);
        return;
      }

      await setDoc(
        doc(firestore, 'users', user.uid),
        {
          businessDetails: {
            catalogueTheme: finalTheme,
          },
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      await syncPublicLiveCatalogue({
        firestore,
        uid: user.uid,
        businessDetails: updatedDetails,
        publishedItems,
        importedGooglePhotos,
      });

      toast({
        title: 'Global Theme Published Live',
        description: 'Your 24-theme style now syncs instantly across your Dashboard, Live Shop & shared links.',
      });
      onOpenChange(false);
    } catch (err) {
      console.error('Save catalogue theme error:', err);
      toast({
        variant: 'destructive',
        title: 'Could Not Save Theme',
        description: 'Please try again in a moment.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const previewResolved = resolveCatalogueThemeStyles(draft);

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) handleCancel();
        else onOpenChange(true);
      }}
    >
      <DialogContent className="max-w-5xl max-h-[92vh] overflow-y-auto bg-[#0b1018] text-white border-2 border-amber-500/70 rounded-3xl p-0 shadow-2xl">
        <div className="h-2.5 w-full" style={{ background: previewResolved.ribbonGradient }} />

        <div className="p-5 sm:p-7 space-y-6">
          <DialogHeader className="text-left space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className="h-11 w-11 rounded-2xl flex items-center justify-center shrink-0 shadow-md"
                  style={{
                    backgroundColor: previewResolved.accent,
                    color: previewResolved.onAccentText,
                  }}
                >
                  <Palette className="w-5 h-5" />
                </div>
                <div>
                  <DialogTitle className="text-lg sm:text-2xl font-black tracking-tight text-white">
                    Global 24 Color Theme &amp; Layout Studio
                  </DialogTitle>
                  <DialogDescription className="text-xs sm:text-sm text-slate-400">
                    Choose from 6 storefront layouts, 24 instant global color themes (updates entire website without reload), or any custom brand hex color.
                  </DialogDescription>
                </div>
              </div>

              <button
                type="button"
                onClick={() => updateDraft(DEFAULT_CATALOGUE_THEME)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-slate-200 border border-white/15"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset Default
              </button>
            </div>
          </DialogHeader>

          {/* 1. 24 PREMIUM GLOBAL COLOR THEMES (WITH LIVE CARD & BUTTON PREVIEW) */}
          <section className="space-y-3 rounded-2xl bg-[#111827] border border-white/10 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-black uppercase tracking-wider text-amber-300 flex items-center gap-2">
                <Palette className="w-4 h-4" />
                1. Global Color Theme Library (24 Themes — Instant Preview)
              </h3>
              <span
                className="text-[11px] font-black px-2.5 py-1 rounded-lg border"
                style={{
                  backgroundColor: `${previewResolved.accent}22`,
                  borderColor: previewResolved.accent,
                  color: '#FFFFFF',
                }}
              >
                Active: {previewResolved.toneMeta.name} ({previewResolved.accent})
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {CATALOGUE_COLOR_TONES.map((tone, idx) => {
                const isSelected = !draft.customAccentHex && previewResolved.toneMeta.id === tone.id;
                const previewBg = tone.isNaturallyDark ? tone.bgDark : tone.bgLight;
                const previewCard = tone.isNaturallyDark ? '#161F30' : '#FFFFFF';
                const previewText = tone.isNaturallyDark ? '#F8FAFC' : '#0F172A';
                const previewBorder = tone.isNaturallyDark ? tone.borderDark : tone.borderLight;

                return (
                  <button
                    key={tone.id}
                    type="button"
                    onClick={() =>
                      updateDraft({
                        colorTone: tone.id as CatalogueColorToneId,
                        customAccentHex: '',
                      })
                    }
                    className={cn(
                      'text-left rounded-2xl overflow-hidden border-2 transition-all flex flex-col bg-[#0d1422] hover:scale-[1.01]',
                      isSelected
                        ? 'border-white shadow-[0_0_0_2px_rgba(255,255,255,0.3),0_10px_28px_rgba(0,0,0,0.6)]'
                        : 'border-white/10 hover:border-white/35'
                    )}
                  >
                    {/* Live Header Gradient Bar */}
                    <div className="h-2.5 w-full" style={{ background: tone.ribbonGradient }} />

                    {/* Mini Live Card + Button Preview */}
                    <div className="p-2.5 space-y-2" style={{ backgroundColor: previewBg }}>
                      <div
                        className="rounded-lg p-2 border space-y-1.5"
                        style={{ backgroundColor: previewCard, borderColor: previewBorder }}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className="text-[10px] font-black truncate"
                            style={{ color: previewText }}
                          >
                            {idx + 1}. {tone.name}
                          </span>
                          {isSelected && (
                            <span
                              className="w-4 h-4 rounded-full flex items-center justify-center shrink-0"
                              style={{ backgroundColor: tone.accent, color: tone.onAccentText }}
                            >
                              <Check className="w-2.5 h-2.5" />
                            </span>
                          )}
                        </div>

                        {/* Swatches: Primary, Secondary, Background */}
                        <div className="flex items-center gap-1">
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-black/20"
                            style={{ backgroundColor: tone.accent }}
                            title="Primary"
                          />
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-black/20"
                            style={{ backgroundColor: tone.secondary }}
                            title="Secondary"
                          />
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-black/25"
                            style={{ backgroundColor: previewBg }}
                            title="Background"
                          />
                          <span
                            className="ml-auto px-2 py-0.5 rounded text-[9px] font-black uppercase"
                            style={{
                              backgroundColor: tone.accent,
                              color: tone.onAccentText,
                            }}
                          >
                            Button
                          </span>
                        </div>
                      </div>

                      {/* Explicit Select / Active Bar */}
                      <div
                        className="w-full py-1 rounded-lg text-center text-[10px] font-black uppercase tracking-wider"
                        style={{
                          backgroundColor: isSelected ? tone.accent : 'rgba(15,23,42,0.12)',
                          color: isSelected
                            ? tone.onAccentText
                            : tone.isNaturallyDark
                            ? '#E2E8F0'
                            : '#1E293B',
                        }}
                      >
                        {isSelected ? '✓ Active Theme' : 'Select Theme'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Custom Brand Color Picker */}
            <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-white/10">
              <label className="text-xs font-bold text-slate-300">Custom Brand Color:</label>
              <input
                type="color"
                value={sanitizeHexColor(draft.customAccentHex) || previewResolved.accent}
                onChange={(e) => updateDraft({ customAccentHex: e.target.value.toUpperCase() })}
                className="h-9 w-12 rounded-lg bg-transparent border border-white/25 cursor-pointer"
                aria-label="Pick custom brand hex color"
              />
              <Input
                value={draft.customAccentHex || ''}
                onChange={(e) => {
                  const val = e.target.value.toUpperCase();
                  if (/^#?[0-9A-F]{0,6}$/.test(val)) {
                    const formatted = val.startsWith('#') || !val ? val : `#${val}`;
                    if (formatted.length === 7 || formatted.length === 0) {
                      updateDraft({ customAccentHex: formatted });
                    } else {
                      setDraft((prev) => ({ ...prev, customAccentHex: formatted }));
                    }
                  }
                }}
                placeholder="#D97706"
                className="w-32 h-9 bg-black/40 border-white/20 text-white font-mono text-xs rounded-lg"
              />
              {draft.customAccentHex && (
                <button
                  type="button"
                  onClick={() => updateDraft({ customAccentHex: '' })}
                  className="text-xs font-bold text-amber-300 hover:underline"
                >
                  Clear Custom Color
                </button>
              )}
            </div>
          </section>

          {/* 2. 6 DESIGN TEMPLATES */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-amber-300 flex items-center gap-2">
                <LayoutTemplate className="w-4 h-4" />
                2. Storefront Layout &amp; Style (6 Designs)
              </h3>
              <span className="text-[11px] text-slate-400 font-semibold">
                Active: {previewResolved.templateMeta.name}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {CATALOGUE_TEMPLATES.map((tpl) => {
                const isSelected = draft.template === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() =>
                      updateDraft({
                        template: tpl.id,
                        cardStyle: tpl.defaultCardStyle,
                      })
                    }
                    className={cn(
                      'text-left p-3 rounded-2xl border-2 transition-all flex flex-col gap-2.5',
                      isSelected
                        ? 'bg-[#172136] border-amber-400 shadow-[0_8px_24px_rgba(245,158,11,0.2)]'
                        : 'bg-[#111827] border-white/10 hover:border-white/30'
                    )}
                  >
                    <TemplateMiniWireframe templateId={tpl.id} accent={previewResolved.accent} />

                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-black text-white truncate">
                          {tpl.name}
                        </p>
                        {isSelected && (
                          <span
                            className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                            style={{
                              backgroundColor: previewResolved.accent,
                              color: previewResolved.onAccentText,
                            }}
                          >
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-bold text-amber-300/90">{tpl.hindiName}</p>
                      <p className="text-[11px] text-slate-300 leading-snug line-clamp-2">
                        {tpl.tagline}
                      </p>
                      <p className="text-[10px] text-slate-400 pt-0.5 truncate">
                        Best for: {tpl.bestFor}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. SURFACE THEME MODE & CARD FRAME STYLE */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="rounded-2xl bg-[#111827] border border-white/10 p-4 space-y-3">
              <h3 className="text-xs font-black uppercase tracking-wider text-amber-300 flex items-center gap-2">
                <SunMoon className="w-4 h-4" />
                3. Background Surface Theme
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {CATALOGUE_SURFACE_MODES.map((mode) => {
                  const isSelected = draft.surfaceMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => updateDraft({ surfaceMode: mode.id as CatalogueSurfaceMode })}
                      className={cn(
                        'p-2.5 rounded-xl border-2 text-left transition-all',
                        isSelected
                          ? 'bg-white/10 border-amber-400 text-white'
                          : 'bg-black/30 border-white/10 text-slate-300 hover:border-white/30'
                      )}
                    >
                      <p className="text-xs font-black">{mode.label}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">{mode.desc}</p>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="rounded-2xl bg-[#111827] border border-white/10 p-4 space-y-3">
              <h3 className="text-xs font-black uppercase tracking-wider text-amber-300">
                4. Product Card Style
              </h3>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'bold', label: 'Bold 3D', desc: 'Thick showcase frame' },
                    { id: 'soft', label: 'Smooth', desc: 'Clean modern rounded' },
                    { id: 'sharp', label: 'Editorial', desc: 'Crisp sharp corners' },
                  ] as Array<{ id: CatalogueCardStyle; label: string; desc: string }>
                ).map((cs) => {
                  const isSelected = draft.cardStyle === cs.id;
                  return (
                    <button
                      key={cs.id}
                      type="button"
                      onClick={() => updateDraft({ cardStyle: cs.id })}
                      className={cn(
                        'p-2.5 rounded-xl border-2 text-left transition-all',
                        isSelected
                          ? 'bg-white/10 border-amber-400 text-white'
                          : 'bg-black/30 border-white/10 text-slate-300 hover:border-white/30'
                      )}
                    >
                      <p className="text-xs font-black">{cs.label}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">{cs.desc}</p>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          <DialogFooter className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
            <p className="text-xs text-slate-400">
              Selected theme updates the entire website instantaneously and saves permanently for your store.
            </p>
            <div className="flex items-center gap-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={handleCancel}
                className="h-11 px-5 rounded-xl border-white/20 bg-white/5 hover:bg-white/10 text-white font-bold text-xs"
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={isSaving}
                onClick={() => void handleSaveTheme()}
                className="h-11 px-6 rounded-xl font-black uppercase text-xs shadow-lg"
                style={{
                  backgroundColor: previewResolved.accent,
                  color: previewResolved.onAccentText,
                }}
              >
                {isSaving ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Save className="w-4 h-4 mr-2" />
                )}
                Save &amp; Publish Design
              </Button>
            </div>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
