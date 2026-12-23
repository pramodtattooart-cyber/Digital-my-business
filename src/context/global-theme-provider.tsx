'use client';

import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { useTheme } from 'next-themes';

export type GlobalThemePresetId =
  | 'royal-ocean'
  | 'emerald-mint'
  | 'imperial-violet'
  | 'sunset-amber'
  | 'rose-crimson'
  | 'obsidian-slate';

export interface GlobalThemePreset {
  id: GlobalThemePresetId;
  name: string;
  tagline: string;
  swatch: string;
  secondarySwatch: string;
  accentSwatch: string;
  // HSL triplets ("H S% L%") for Tailwind / shadcn CSS variables
  primaryHsl: string;
  primaryForegroundHsl: string;
  secondaryHsl: string;
  accentHsl: string;
  ringHsl: string;
  borderHsl: string;
  // Direct hex / color tokens for 3D gradients, bevels, glows & unified page canvas
  primaryHex: string;
  primaryDarkHex: string;
  secondaryHex: string;
  accentHex: string;
  bgFromLight: string;
  bgViaLight: string;
  bgToLight: string;
  bgFromDark: string;
  bgViaDark: string;
  bgToDark: string;
  surfaceTintLight: string;
  surfaceTintDark: string;
  borderHexLight: string;
  borderHexDark: string;
  sidebarFromLight: string;
  sidebarToLight: string;
  sidebarFromDark: string;
  sidebarToDark: string;
  shadowRgba: string;
}

export const GLOBAL_THEME_PRESETS: GlobalThemePreset[] = [
  {
    id: 'royal-ocean',
    name: 'Royal Ocean',
    tagline: 'Sky Blue & Indigo 3D',
    swatch: '#2563EB',
    secondarySwatch: '#0284C7',
    accentSwatch: '#EC4899',
    primaryHsl: '221 83% 53%',
    primaryForegroundHsl: '0 0% 100%',
    secondaryHsl: '204 100% 96%',
    accentHsl: '214 100% 95%',
    ringHsl: '221 83% 53%',
    borderHsl: '206 80% 87%',
    primaryHex: '#2563EB',
    primaryDarkHex: '#1E3A8A',
    secondaryHex: '#0284C7',
    accentHex: '#7C3AED',
    bgFromLight: '#E0F2FE',
    bgViaLight: '#F4F9FF',
    bgToLight: '#FCE7F3',
    bgFromDark: '#090E1A',
    bgViaDark: '#0D1426',
    bgToDark: '#12182B',
    surfaceTintLight: '#EFF6FF',
    surfaceTintDark: '#131D33',
    borderHexLight: '#BFDBFE',
    borderHexDark: '#233554',
    sidebarFromLight: '#E2EBF5',
    sidebarToLight: '#CFDEF0',
    sidebarFromDark: '#111A2E',
    sidebarToDark: '#0B1220',
    shadowRgba: '37, 99, 235',
  },
  {
    id: 'emerald-mint',
    name: 'Emerald Mint',
    tagline: 'Fresh Jade & Teal 3D',
    swatch: '#059669',
    secondarySwatch: '#0D9488',
    accentSwatch: '#F59E0B',
    primaryHsl: '160 84% 39%',
    primaryForegroundHsl: '0 0% 100%',
    secondaryHsl: '152 81% 96%',
    accentHsl: '166 76% 94%',
    ringHsl: '160 84% 39%',
    borderHsl: '156 62% 84%',
    primaryHex: '#059669',
    primaryDarkHex: '#065F46',
    secondaryHex: '#0D9488',
    accentHex: '#10B981',
    bgFromLight: '#DCFCE7',
    bgViaLight: '#F0FDF9',
    bgToLight: '#FEF3C7',
    bgFromDark: '#071412',
    bgViaDark: '#0A1C19',
    bgToDark: '#0D2220',
    surfaceTintLight: '#ECFDF5',
    surfaceTintDark: '#0F2924',
    borderHexLight: '#A7F3D0',
    borderHexDark: '#1D4D42',
    sidebarFromLight: '#DCF0E8',
    sidebarToLight: '#C5E6DA',
    sidebarFromDark: '#0C211D',
    sidebarToDark: '#071512',
    shadowRgba: '5, 150, 105',
  },
  {
    id: 'imperial-violet',
    name: 'Imperial Violet',
    tagline: 'Royal Purple & Orchid 3D',
    swatch: '#7C3AED',
    secondarySwatch: '#4F46E5',
    accentSwatch: '#EC4899',
    primaryHsl: '262 83% 58%',
    primaryForegroundHsl: '0 0% 100%',
    secondaryHsl: '263 100% 97%',
    accentHsl: '270 100% 95%',
    ringHsl: '262 83% 58%',
    borderHsl: '262 75% 88%',
    primaryHex: '#7C3AED',
    primaryDarkHex: '#4C1D95',
    secondaryHex: '#4F46E5',
    accentHex: '#DB2777',
    bgFromLight: '#EDE9FE',
    bgViaLight: '#F8F5FF',
    bgToLight: '#FCE7F3',
    bgFromDark: '#0E0A1D',
    bgViaDark: '#150F2B',
    bgToDark: '#1D1233',
    surfaceTintLight: '#F5F3FF',
    surfaceTintDark: '#1F163B',
    borderHexLight: '#DDD6FE',
    borderHexDark: '#38286B',
    sidebarFromLight: '#EAE4F7',
    sidebarToLight: '#D8CEF0',
    sidebarFromDark: '#18112E',
    sidebarToDark: '#0F0B1F',
    shadowRgba: '124, 58, 237',
  },
  {
    id: 'sunset-amber',
    name: 'Sunset Amber',
    tagline: 'Golden Terracotta & Flame',
    swatch: '#D97706',
    secondarySwatch: '#EA580C',
    accentSwatch: '#E11D48',
    primaryHsl: '32 95% 44%',
    primaryForegroundHsl: '0 0% 100%',
    secondaryHsl: '48 100% 96%',
    accentHsl: '34 100% 94%',
    ringHsl: '32 95% 44%',
    borderHsl: '38 82% 84%',
    primaryHex: '#D97706',
    primaryDarkHex: '#92400E',
    secondaryHex: '#EA580C',
    accentHex: '#E11D48',
    bgFromLight: '#FEF3C7',
    bgViaLight: '#FFFBEB',
    bgToLight: '#FFEDD5',
    bgFromDark: '#160F08',
    bgViaDark: '#1F150B',
    bgToDark: '#26180E',
    surfaceTintLight: '#FFFBEB',
    surfaceTintDark: '#2B1D10',
    borderHexLight: '#FDE68A',
    borderHexDark: '#59391A',
    sidebarFromLight: '#F5EBD8',
    sidebarToLight: '#EBD9BC',
    sidebarFromDark: '#21170E',
    sidebarToDark: '#150E08',
    shadowRgba: '217, 119, 6',
  },
  {
    id: 'rose-crimson',
    name: 'Rose Crimson',
    tagline: 'Ruby Rose & Berry 3D',
    swatch: '#E11D48',
    secondarySwatch: '#BE185D',
    accentSwatch: '#F59E0B',
    primaryHsl: '347 77% 50%',
    primaryForegroundHsl: '0 0% 100%',
    secondaryHsl: '355 100% 97%',
    accentHsl: '351 100% 95%',
    ringHsl: '347 77% 50%',
    borderHsl: '351 80% 88%',
    primaryHex: '#E11D48',
    primaryDarkHex: '#881337',
    secondaryHex: '#BE185D',
    accentHex: '#F97316',
    bgFromLight: '#FFE4E6',
    bgViaLight: '#FFF5F6',
    bgToLight: '#FEF3C7',
    bgFromDark: '#17090F',
    bgViaDark: '#210D16',
    bgToDark: '#29101C',
    surfaceTintLight: '#FFF1F2',
    surfaceTintDark: '#2E131F',
    borderHexLight: '#FECDD3',
    borderHexDark: '#5E2038',
    sidebarFromLight: '#F4E1E5',
    sidebarToLight: '#E8CCD3',
    sidebarFromDark: '#240F18',
    sidebarToDark: '#16090F',
    shadowRgba: '225, 29, 72',
  },
  {
    id: 'obsidian-slate',
    name: 'Obsidian Slate',
    tagline: 'Executive Graphite & Cyan',
    swatch: '#334155',
    secondarySwatch: '#0284C7',
    accentSwatch: '#06B6D4',
    primaryHsl: '215 25% 27%',
    primaryForegroundHsl: '0 0% 100%',
    secondaryHsl: '210 40% 96%',
    accentHsl: '210 40% 93%',
    ringHsl: '199 89% 48%',
    borderHsl: '214 32% 86%',
    primaryHex: '#1E293B',
    primaryDarkHex: '#0F172A',
    secondaryHex: '#0284C7',
    accentHex: '#0EA5E9',
    bgFromLight: '#E2E8F0',
    bgViaLight: '#F8FAFC',
    bgToLight: '#E0F2FE',
    bgFromDark: '#090D14',
    bgViaDark: '#0F172A',
    bgToDark: '#141E33',
    surfaceTintLight: '#F1F5F9',
    surfaceTintDark: '#162033',
    borderHexLight: '#CBD5E1',
    borderHexDark: '#2D3C54',
    sidebarFromLight: '#DFE5EC',
    sidebarToLight: '#CBD5E1',
    sidebarFromDark: '#151E2E',
    sidebarToDark: '#0C121E',
    shadowRgba: '30, 41, 59',
  },
];

const STORAGE_KEY = 'dmb_global_theme_v1';

interface StoredThemeConfig {
  presetId: GlobalThemePresetId;
  customPrimaryHex?: string;
}

interface GlobalThemeContextValue {
  presetId: GlobalThemePresetId;
  preset: GlobalThemePreset;
  presets: GlobalThemePreset[];
  customPrimaryHex: string;
  setPresetId: (id: GlobalThemePresetId) => void;
  setCustomPrimaryHex: (hex: string) => void;
  resetCustomColor: () => void;
  colorMode: 'light' | 'dark';
  toggleColorMode: () => void;
}

const GlobalThemeContext = createContext<GlobalThemeContextValue | undefined>(undefined);

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const num = parseInt(clean, 16);
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function rgbToHslTriplet(r: number, g: number, b: number): { h: number; s: number; l: number; str: string } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
  }

  const hr = Math.round(h);
  const sr = Math.round(s * 100);
  const lr = Math.round(l * 100);
  return { h: hr, s: sr, l: lr, str: `${hr} ${sr}% ${lr}%` };
}

function darkenHex(hex: string, factor = 0.62): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return '#1E3A8A';
  const r = Math.max(0, Math.min(255, Math.round(rgb.r * factor)));
  const g = Math.max(0, Math.min(255, Math.round(rgb.g * factor)));
  const b = Math.max(0, Math.min(255, Math.round(rgb.b * factor)));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).toUpperCase()}`;
}

function applyThemeToDocument(
  preset: GlobalThemePreset,
  customHex: string,
  isDark: boolean
) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-global-theme', preset.id);

  const customRgb = customHex ? hexToRgb(customHex) : null;
  const customHsl = customRgb ? rgbToHslTriplet(customRgb.r, customRgb.g, customRgb.b) : null;

  const primaryHex = customRgb ? customHex : preset.primaryHex;
  const primaryDarkHex = customRgb ? darkenHex(customHex, 0.58) : preset.primaryDarkHex;
  const primaryHsl = customHsl ? customHsl.str : preset.primaryHsl;
  const shadowRgba = customRgb
    ? `${customRgb.r}, ${customRgb.g}, ${customRgb.b}`
    : preset.shadowRgba;

  // Core Tailwind / shadcn semantic tokens
  root.style.setProperty('--primary', primaryHsl);
  root.style.setProperty('--primary-foreground', preset.primaryForegroundHsl);
  root.style.setProperty('--ring', primaryHsl);
  if (!isDark) {
    root.style.setProperty('--secondary', preset.secondaryHsl);
    root.style.setProperty('--accent', preset.accentHsl);
    root.style.setProperty('--border', preset.borderHsl);
    root.style.setProperty('--input', preset.borderHsl);
  } else {
    root.style.removeProperty('--secondary');
    root.style.removeProperty('--accent');
    root.style.removeProperty('--border');
    root.style.removeProperty('--input');
  }

  // Centralized 3D Global Theme Tokens
  root.style.setProperty('--brand-primary', primaryHex);
  root.style.setProperty('--brand-primary-dark', primaryDarkHex);
  root.style.setProperty('--brand-secondary', preset.secondaryHex);
  root.style.setProperty('--brand-accent', preset.accentHex);
  root.style.setProperty('--brand-shadow-rgb', shadowRgba);
  root.style.setProperty(
    '--brand-gradient',
    `linear-gradient(135deg, ${primaryHex} 0%, ${preset.secondaryHex} 52%, ${preset.accentHex} 100%)`
  );
  root.style.setProperty(
    '--brand-gradient-soft',
    isDark
      ? `linear-gradient(135deg, ${preset.surfaceTintDark} 0%, ${preset.bgToDark} 100%)`
      : `linear-gradient(135deg, #FFFFFF 0%, ${preset.surfaceTintLight} 100%)`
  );
  root.style.setProperty(
    '--brand-bg-from',
    isDark ? preset.bgFromDark : preset.bgFromLight
  );
  root.style.setProperty(
    '--brand-bg-via',
    isDark ? preset.bgViaDark : preset.bgViaLight
  );
  root.style.setProperty(
    '--brand-bg-to',
    isDark ? preset.bgToDark : preset.bgToLight
  );
  root.style.setProperty(
    '--brand-surface-tint',
    isDark ? preset.surfaceTintDark : preset.surfaceTintLight
  );
  root.style.setProperty(
    '--brand-border',
    isDark ? preset.borderHexDark : preset.borderHexLight
  );
  root.style.setProperty(
    '--brand-sidebar-from',
    isDark ? preset.sidebarFromDark : preset.sidebarFromLight
  );
  root.style.setProperty(
    '--brand-sidebar-to',
    isDark ? preset.sidebarToDark : preset.sidebarToLight
  );
}

export function GlobalThemeProvider({ children }: { children: React.ReactNode }) {
  const { resolvedTheme, setTheme } = useTheme();
  const [presetId, setPresetIdState] = useState<GlobalThemePresetId>('royal-ocean');
  const [customPrimaryHex, setCustomPrimaryHexState] = useState<string>('');
  const [hydrated, setHydrated] = useState(false);

  // Hydrate persisted theme config
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: StoredThemeConfig = JSON.parse(raw);
        if (parsed?.presetId && GLOBAL_THEME_PRESETS.some((p) => p.id === parsed.presetId)) {
          setPresetIdState(parsed.presetId);
        }
        if (typeof parsed?.customPrimaryHex === 'string' && hexToRgb(parsed.customPrimaryHex)) {
          setCustomPrimaryHexState(parsed.customPrimaryHex.toUpperCase());
        }
      }
    } catch {
      // ignore storage errors
    } finally {
      setHydrated(true);
    }

    const onStorage = (ev: StorageEvent) => {
      if (ev.key !== STORAGE_KEY || !ev.newValue) return;
      try {
        const parsed: StoredThemeConfig = JSON.parse(ev.newValue);
        if (parsed?.presetId && GLOBAL_THEME_PRESETS.some((p) => p.id === parsed.presetId)) {
          setPresetIdState(parsed.presetId);
        }
        setCustomPrimaryHexState(
          typeof parsed?.customPrimaryHex === 'string' && hexToRgb(parsed.customPrimaryHex)
            ? parsed.customPrimaryHex.toUpperCase()
            : ''
        );
      } catch {
        // ignore
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const preset = useMemo(
    () => GLOBAL_THEME_PRESETS.find((p) => p.id === presetId) || GLOBAL_THEME_PRESETS[0],
    [presetId]
  );

  const colorMode: 'light' | 'dark' = hydrated && resolvedTheme === 'dark' ? 'dark' : 'light';

  // Apply CSS custom properties whenever theme preset, custom color, or light/dark mode changes
  useEffect(() => {
    if (!hydrated) return;
    applyThemeToDocument(preset, customPrimaryHex, resolvedTheme === 'dark');
  }, [preset, customPrimaryHex, resolvedTheme, hydrated]);

  const persist = useCallback((nextPreset: GlobalThemePresetId, nextCustom: string) => {
    try {
      const payload: StoredThemeConfig = {
        presetId: nextPreset,
        ...(nextCustom ? { customPrimaryHex: nextCustom } : {}),
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage errors
    }
  }, []);

  const setPresetId = useCallback(
    (id: GlobalThemePresetId) => {
      setPresetIdState(id);
      setCustomPrimaryHexState('');
      persist(id, '');
    },
    [persist]
  );

  const setCustomPrimaryHex = useCallback(
    (hex: string) => {
      const cleaned = hex.trim().toUpperCase();
      if (!hexToRgb(cleaned)) return;
      setCustomPrimaryHexState(cleaned);
      persist(presetId, cleaned);
    },
    [presetId, persist]
  );

  const resetCustomColor = useCallback(() => {
    setCustomPrimaryHexState('');
    persist(presetId, '');
  }, [presetId, persist]);

  const toggleColorMode = useCallback(() => {
    setTheme(colorMode === 'dark' ? 'light' : 'dark');
  }, [colorMode, setTheme]);

  const value = useMemo<GlobalThemeContextValue>(
    () => ({
      presetId,
      preset,
      presets: GLOBAL_THEME_PRESETS,
      customPrimaryHex,
      setPresetId,
      setCustomPrimaryHex,
      resetCustomColor,
      colorMode,
      toggleColorMode,
    }),
    [
      presetId,
      preset,
      customPrimaryHex,
      setPresetId,
      setCustomPrimaryHex,
      resetCustomColor,
      colorMode,
      toggleColorMode,
    ]
  );

  return <GlobalThemeContext.Provider value={value}>{children}</GlobalThemeContext.Provider>;
}

export function useGlobalTheme() {
  const ctx = useContext(GlobalThemeContext);
  if (!ctx) {
    throw new Error('useGlobalTheme must be used inside GlobalThemeProvider');
  }
  return ctx;
}
