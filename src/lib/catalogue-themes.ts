export type CatalogueTemplateId =
  | 'royal-gold'
  | 'editorial-luxury'
  | 'modern-bazaar'
  | 'noir-studio'
  | 'minimal-gallery'
  | 'catalog-list';

export type CatalogueColorToneId =
  | 'amber-gold'
  | 'royal-blue'
  | 'emerald-jade'
  | 'crimson-rose'
  | 'plum-indigo'
  | 'terracotta-spice'
  | 'teal-ocean'
  | 'obsidian-slate';

export type CatalogueSurfaceMode = 'auto' | 'light' | 'warm' | 'dark';

export type CatalogueCardStyle = 'bold' | 'soft' | 'sharp';

export interface CatalogueThemeConfig {
  template: CatalogueTemplateId;
  colorTone: CatalogueColorToneId;
  surfaceMode: CatalogueSurfaceMode;
  cardStyle?: CatalogueCardStyle;
  customAccentHex?: string;
}

export interface CatalogueTemplateDefinition {
  id: CatalogueTemplateId;
  name: string;
  hindiName: string;
  tagline: string;
  bestFor: string;
  defaultSurface: Exclude<CatalogueSurfaceMode, 'auto'>;
  defaultCardStyle: CatalogueCardStyle;
  layoutMode: 'sidebar-grid' | 'top-tabs-grid' | 'sidebar-list';
  identityVariant: 'classic-ribbon' | 'centered-editorial' | 'clean-retail' | 'noir-band';
  imageAspect: 'square' | 'portrait' | 'landscape';
}

export interface CatalogueColorToneDefinition {
  id: CatalogueColorToneId;
  name: string;
  accent: string;
  accentDark: string;
  accentLight: string;
  accentSoftLight: string;
  accentSoftDark: string;
  ribbonGradient: string;
  onAccentText: string;
}

export const CATALOGUE_TEMPLATES: CatalogueTemplateDefinition[] = [
  {
    id: 'royal-gold',
    name: 'Royal Showroom',
    hindiName: 'रॉयल शोरूम',
    tagline: 'Signature bordered ribbon, elevated 3D cards & sticky category rail',
    bestFor: 'Tattoo Studios, Jewellery, Salons & Bridal',
    defaultSurface: 'light',
    defaultCardStyle: 'bold',
    layoutMode: 'sidebar-grid',
    identityVariant: 'classic-ribbon',
    imageAspect: 'square',
  },
  {
    id: 'editorial-luxury',
    name: 'Boutique Editorial',
    hindiName: 'बुटीक एडिटोरियल',
    tagline: 'Centered magazine header, serif display type & 3-column portrait showcase',
    bestFor: 'Fashion, Cosmetics, Furniture & Photography',
    defaultSurface: 'warm',
    defaultCardStyle: 'soft',
    layoutMode: 'top-tabs-grid',
    identityVariant: 'centered-editorial',
    imageAspect: 'portrait',
  },
  {
    id: 'modern-bazaar',
    name: 'Smart Retail Store',
    hindiName: 'स्मार्ट रिटेल स्टोर',
    tagline: 'High-conversion 4-column retail cards with top filter bar & crisp pricing',
    bestFor: 'Electronics, Mobile, Hardware & General Stores',
    defaultSurface: 'light',
    defaultCardStyle: 'soft',
    layoutMode: 'top-tabs-grid',
    identityVariant: 'clean-retail',
    imageAspect: 'square',
  },
  {
    id: 'noir-studio',
    name: 'Noir Dark Studio',
    hindiName: 'डार्क लक्ज़री स्टूडियो',
    tagline: 'Deep obsidian canvas, metallic trim & moody gallery cards',
    bestFor: 'Tattoo & Piercing, Auto Detailing, Gym & Cafes',
    defaultSurface: 'dark',
    defaultCardStyle: 'soft',
    layoutMode: 'sidebar-grid',
    identityVariant: 'noir-band',
    imageAspect: 'square',
  },
  {
    id: 'minimal-gallery',
    name: 'Minimal Lookbook',
    hindiName: 'मिनिमल लुकबुक',
    tagline: 'Airy borderless photography cards, quiet typography & wide whitespace',
    bestFor: 'Interior Decor, Art, Bakery & Organic Brands',
    defaultSurface: 'light',
    defaultCardStyle: 'sharp',
    layoutMode: 'top-tabs-grid',
    identityVariant: 'centered-editorial',
    imageAspect: 'portrait',
  },
  {
    id: 'catalog-list',
    name: 'Pro Menu & Services',
    hindiName: 'प्रो मेन्यू और सर्विस',
    tagline: 'Fast-scan horizontal menu rows with instant price, duration & book buttons',
    bestFor: 'Restaurants, Clinics, Spa, Repair & Service Centres',
    defaultSurface: 'light',
    defaultCardStyle: 'soft',
    layoutMode: 'sidebar-list',
    identityVariant: 'clean-retail',
    imageAspect: 'square',
  },
];

export const CATALOGUE_COLOR_TONES: CatalogueColorToneDefinition[] = [
  {
    id: 'amber-gold',
    name: 'Royal Gold',
    accent: '#D97706',
    accentDark: '#92400E',
    accentLight: '#FACC15',
    accentSoftLight: '#FFFBEB',
    accentSoftDark: '#231A0B',
    ribbonGradient: 'linear-gradient(90deg, #92400E 0%, #FACC15 50%, #D97706 100%)',
    onAccentText: '#0B1120',
  },
  {
    id: 'royal-blue',
    name: 'Cobalt Blue',
    accent: '#2563EB',
    accentDark: '#1E3A8A',
    accentLight: '#60A5FA',
    accentSoftLight: '#EFF6FF',
    accentSoftDark: '#0F1B33',
    ribbonGradient: 'linear-gradient(90deg, #1E3A8A 0%, #3B82F6 50%, #2563EB 100%)',
    onAccentText: '#FFFFFF',
  },
  {
    id: 'emerald-jade',
    name: 'Emerald Jade',
    accent: '#059669',
    accentDark: '#065F46',
    accentLight: '#34D399',
    accentSoftLight: '#ECFDF5',
    accentSoftDark: '#09241B',
    ribbonGradient: 'linear-gradient(90deg, #065F46 0%, #10B981 50%, #059669 100%)',
    onAccentText: '#FFFFFF',
  },
  {
    id: 'crimson-rose',
    name: 'Crimson Ruby',
    accent: '#E11D48',
    accentDark: '#881337',
    accentLight: '#FB7185',
    accentSoftLight: '#FFF1F2',
    accentSoftDark: '#290E18',
    ribbonGradient: 'linear-gradient(90deg, #881337 0%, #F43F5E 50%, #E11D48 100%)',
    onAccentText: '#FFFFFF',
  },
  {
    id: 'plum-indigo',
    name: 'Royal Indigo',
    accent: '#4F46E5',
    accentDark: '#312E81',
    accentLight: '#818CF8',
    accentSoftLight: '#EEF2FF',
    accentSoftDark: '#171535',
    ribbonGradient: 'linear-gradient(90deg, #312E81 0%, #6366F1 50%, #4F46E5 100%)',
    onAccentText: '#FFFFFF',
  },
  {
    id: 'terracotta-spice',
    name: 'Saffron Flame',
    accent: '#EA580C',
    accentDark: '#9A3412',
    accentLight: '#FB923C',
    accentSoftLight: '#FFF7ED',
    accentSoftDark: '#2B150A',
    ribbonGradient: 'linear-gradient(90deg, #9A3412 0%, #F97316 50%, #DC2626 100%)',
    onAccentText: '#FFFFFF',
  },
  {
    id: 'teal-ocean',
    name: 'Ocean Teal',
    accent: '#0D9488',
    accentDark: '#115E59',
    accentLight: '#2DD4BF',
    accentSoftLight: '#F0FDFA',
    accentSoftDark: '#0A2524',
    ribbonGradient: 'linear-gradient(90deg, #115E59 0%, #14B8A6 50%, #0D9488 100%)',
    onAccentText: '#FFFFFF',
  },
  {
    id: 'obsidian-slate',
    name: 'Monochrome Noir',
    accent: '#18181B',
    accentDark: '#09090B',
    accentLight: '#A1A1AA',
    accentSoftLight: '#F4F4F5',
    accentSoftDark: '#18181B',
    ribbonGradient: 'linear-gradient(90deg, #09090B 0%, #52525B 50%, #18181B 100%)',
    onAccentText: '#FFFFFF',
  },
];

export const CATALOGUE_SURFACE_MODES: Array<{
  id: CatalogueSurfaceMode;
  label: string;
  desc: string;
}> = [
  { id: 'auto', label: 'Template Default', desc: 'Uses the style preset canvas' },
  { id: 'light', label: 'Crisp Light', desc: 'Clean bright storefront canvas' },
  { id: 'warm', label: 'Warm Ivory', desc: 'Boutique soft paper finish' },
  { id: 'dark', label: 'Deep Dark', desc: 'Luxury charcoal dark mode' },
];

export const DEFAULT_CATALOGUE_THEME: CatalogueThemeConfig = {
  template: 'royal-gold',
  colorTone: 'amber-gold',
  surfaceMode: 'auto',
  cardStyle: 'bold',
  customAccentHex: '',
};

const VALID_TEMPLATES = new Set<CatalogueTemplateId>(CATALOGUE_TEMPLATES.map((t) => t.id));
const VALID_TONES = new Set<CatalogueColorToneId>(CATALOGUE_COLOR_TONES.map((t) => t.id));
const VALID_SURFACES = new Set<CatalogueSurfaceMode>(['auto', 'light', 'warm', 'dark']);
const VALID_CARDS = new Set<CatalogueCardStyle>(['bold', 'soft', 'sharp']);

export function sanitizeHexColor(raw?: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed.toUpperCase() : '';
}

function getRelativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function darkenHex(hex: string, factor = 0.72): string {
  const clean = hex.replace('#', '');
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function normalizeCatalogueTheme(raw?: any): CatalogueThemeConfig {
  const src = raw && typeof raw === 'object' ? raw : {};
  const template: CatalogueTemplateId = VALID_TEMPLATES.has(src.template)
    ? src.template
    : DEFAULT_CATALOGUE_THEME.template;
  const colorTone: CatalogueColorToneId = VALID_TONES.has(src.colorTone)
    ? src.colorTone
    : DEFAULT_CATALOGUE_THEME.colorTone;
  const surfaceMode: CatalogueSurfaceMode = VALID_SURFACES.has(src.surfaceMode)
    ? src.surfaceMode
    : DEFAULT_CATALOGUE_THEME.surfaceMode;
  const templateMeta = CATALOGUE_TEMPLATES.find((t) => t.id === template) || CATALOGUE_TEMPLATES[0];
  const cardStyle: CatalogueCardStyle = VALID_CARDS.has(src.cardStyle)
    ? src.cardStyle
    : templateMeta.defaultCardStyle;
  const customAccentHex = sanitizeHexColor(src.customAccentHex);

  return {
    template,
    colorTone,
    surfaceMode,
    cardStyle,
    customAccentHex,
  };
}

export interface ResolvedCatalogueThemeStyles {
  config: CatalogueThemeConfig;
  templateMeta: CatalogueTemplateDefinition;
  toneMeta: CatalogueColorToneDefinition;
  effectiveSurface: 'light' | 'warm' | 'dark';
  isDark: boolean;
  accent: string;
  accentDark: string;
  accentLight: string;
  onAccentText: string;
  ribbonGradient: string;
  pageBg: string;
  surfaceBg: string;
  cardBg: string;
  cardBorder: string;
  headerBg: string;
  textPrimary: string;
  textSecondary: string;
  identityBg: string;
  identityBorder: string;
  headingClass: string;
  cardRadiusClass: string;
  cardFrameClass: string;
  gridColsClass: string;
}

export function resolveCatalogueThemeStyles(raw?: any): ResolvedCatalogueThemeStyles {
  const config = normalizeCatalogueTheme(raw);
  const templateMeta =
    CATALOGUE_TEMPLATES.find((t) => t.id === config.template) || CATALOGUE_TEMPLATES[0];
  const toneMeta =
    CATALOGUE_COLOR_TONES.find((t) => t.id === config.colorTone) || CATALOGUE_COLOR_TONES[0];

  const effectiveSurface: 'light' | 'warm' | 'dark' =
    config.surfaceMode === 'auto' ? templateMeta.defaultSurface : config.surfaceMode;
  const isDark = effectiveSurface === 'dark';

  const customHex = sanitizeHexColor(config.customAccentHex);
  const accent = customHex || toneMeta.accent;
  const accentDark = customHex ? darkenHex(customHex, 0.68) : toneMeta.accentDark;
  const accentLight = customHex || toneMeta.accentLight;
  const onAccentText = customHex
    ? getRelativeLuminance(customHex) > 0.44
      ? '#0B1120'
      : '#FFFFFF'
    : toneMeta.onAccentText;
  const ribbonGradient = customHex
    ? `linear-gradient(90deg, ${accentDark} 0%, ${accent} 55%, ${accentDark} 100%)`
    : toneMeta.ribbonGradient;

  const pageBg =
    effectiveSurface === 'dark'
      ? '#090C12'
      : effectiveSurface === 'warm'
      ? '#FAF7F2'
      : '#F4F6FA';

  const surfaceBg =
    effectiveSurface === 'dark'
      ? '#121824'
      : effectiveSurface === 'warm'
      ? '#FFFFFF'
      : '#FFFFFF';

  const cardBg =
    effectiveSurface === 'dark'
      ? '#151C2B'
      : effectiveSurface === 'warm'
      ? '#FFFFFF'
      : '#FFFFFF';

  const cardBorder =
    config.cardStyle === 'bold'
      ? isDark
        ? 'rgba(255,255,255,0.2)'
        : '#111827'
      : isDark
      ? 'rgba(255,255,255,0.12)'
      : 'rgba(15,23,42,0.12)';

  const headerBg = isDark
    ? 'linear-gradient(90deg, #070A10 0%, #111827 50%, #070A10 100%)'
    : 'linear-gradient(90deg, #0C111B 0%, #162033 50%, #0C111B 100%)';

  const textPrimary = isDark ? '#F8FAFC' : '#0F172A';
  const textSecondary = isDark ? '#94A3B8' : '#475569';

  const identityBg =
    effectiveSurface === 'dark'
      ? `linear-gradient(135deg, ${toneMeta.accentSoftDark} 0%, #121826 100%)`
      : templateMeta.identityVariant === 'classic-ribbon'
      ? `linear-gradient(90deg, ${toneMeta.accentSoftLight} 0%, #FFFFFF 50%, ${toneMeta.accentSoftLight} 100%)`
      : effectiveSurface === 'warm'
      ? '#FFFDF9'
      : '#FFFFFF';

  const identityBorder =
    templateMeta.identityVariant === 'classic-ribbon'
      ? accent
      : isDark
      ? 'rgba(255,255,255,0.14)'
      : 'rgba(15,23,42,0.12)';

  const headingClass =
    templateMeta.id === 'editorial-luxury' || templateMeta.id === 'minimal-gallery'
      ? 'font-serif tracking-tight'
      : templateMeta.id === 'royal-gold'
      ? 'font-black italic uppercase tracking-tighter'
      : 'font-extrabold tracking-tight';

  const cardRadiusClass =
    config.cardStyle === 'sharp'
      ? 'rounded-lg'
      : config.cardStyle === 'bold'
      ? 'rounded-[1.8rem]'
      : 'rounded-2xl';

  const cardFrameClass =
    config.cardStyle === 'bold'
      ? 'border-[3px] border-b-[10px] shadow-lg'
      : config.cardStyle === 'sharp'
      ? 'border shadow-sm hover:shadow-md'
      : 'border shadow-md hover:shadow-xl';

  const gridColsClass =
    templateMeta.layoutMode === 'sidebar-list'
      ? 'grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5'
      : templateMeta.id === 'editorial-luxury' || templateMeta.id === 'minimal-gallery'
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8'
      : templateMeta.layoutMode === 'top-tabs-grid'
      ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6'
      : 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-7';

  return {
    config,
    templateMeta,
    toneMeta,
    effectiveSurface,
    isDark,
    accent,
    accentDark,
    accentLight,
    onAccentText,
    ribbonGradient,
    pageBg,
    surfaceBg,
    cardBg,
    cardBorder,
    headerBg,
    textPrimary,
    textSecondary,
    identityBg,
    identityBorder,
    headingClass,
    cardRadiusClass,
    cardFrameClass,
    gridColsClass,
  };
}
