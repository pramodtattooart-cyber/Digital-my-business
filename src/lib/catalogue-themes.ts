export type CatalogueTemplateId =
  | 'royal-gold'
  | 'editorial-luxury'
  | 'modern-bazaar'
  | 'noir-studio'
  | 'minimal-gallery'
  | 'catalog-list';

export type CatalogueColorToneId =
  // 24 Official Dukaango Global Themes
  | 'royal-blue'
  | 'ocean-blue'
  | 'sky-blue'
  | 'midnight-black'
  | 'luxury-gold'
  | 'royal-purple'
  | 'lavender'
  | 'rose-pink'
  | 'coral-red'
  | 'wine-red'
  | 'emerald-green'
  | 'forest-green'
  | 'mint-green'
  | 'turquoise'
  | 'teal'
  | 'sunset-orange'
  | 'amber'
  | 'chocolate-brown'
  | 'silver-grey'
  | 'platinum'
  | 'pearl-white'
  | 'neon-cyber'
  | 'aqua-crystal'
  | 'premium-gradient'
  // Legacy aliases retained for backward compatibility with previously saved vendor themes
  | 'amber-gold'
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
  secondary: string;
  accentDark: string;
  accentLight: string;
  accentSoftLight: string;
  accentSoftDark: string;
  bgLight: string;
  bgDark: string;
  borderLight: string;
  borderDark: string;
  ribbonGradient: string;
  headerGradient: string;
  onAccentText: string;
  isNaturallyDark?: boolean;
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

// All 24 Official Dukaango Color Themes
export const CATALOGUE_COLOR_TONES: CatalogueColorToneDefinition[] = [
  {
    id: 'royal-blue',
    name: 'Royal Blue',
    accent: '#2563EB',
    secondary: '#1D4ED8',
    accentDark: '#1E3A8A',
    accentLight: '#60A5FA',
    accentSoftLight: '#EFF6FF',
    accentSoftDark: '#0F1B33',
    bgLight: '#EEF4FF',
    bgDark: '#090F1E',
    borderLight: '#BFDBFE',
    borderDark: '#1E3A8A',
    ribbonGradient: 'linear-gradient(90deg, #1E3A8A 0%, #2563EB 50%, #3B82F6 100%)',
    headerGradient: 'linear-gradient(135deg, #0F172A 0%, #1E3A8A 55%, #2563EB 100%)',
    onAccentText: '#FFFFFF',
  },
  {
    id: 'ocean-blue',
    name: 'Ocean Blue',
    accent: '#0284C7',
    secondary: '#0369A1',
    accentDark: '#0C4A6E',
    accentLight: '#38BDF8',
    accentSoftLight: '#F0F9FF',
    accentSoftDark: '#082032',
    bgLight: '#E8F6FD',
    bgDark: '#061523',
    borderLight: '#BAE6FD',
    borderDark: '#075985',
    ribbonGradient: 'linear-gradient(90deg, #0C4A6E 0%, #0284C7 50%, #0EA5E9 100%)',
    headerGradient: 'linear-gradient(135deg, #061A2B 0%, #0C4A6E 55%, #0284C7 100%)',
    onAccentText: '#FFFFFF',
  },
  {
    id: 'sky-blue',
    name: 'Sky Blue',
    accent: '#0EA5E9',
    secondary: '#38BDF8',
    accentDark: '#0369A1',
    accentLight: '#7DD3FC',
    accentSoftLight: '#F0F9FF',
    accentSoftDark: '#0A2536',
    bgLight: '#F0F9FF',
    bgDark: '#081826',
    borderLight: '#BAE6FD',
    borderDark: '#0284C7',
    ribbonGradient: 'linear-gradient(90deg, #0369A1 0%, #0EA5E9 55%, #38BDF8 100%)',
    headerGradient: 'linear-gradient(135deg, #082F49 0%, #0284C7 55%, #38BDF8 100%)',
    onAccentText: '#FFFFFF',
  },
  {
    id: 'midnight-black',
    name: 'Midnight Black',
    accent: '#18181B',
    secondary: '#3F3F46',
    accentDark: '#09090B',
    accentLight: '#A1A1AA',
    accentSoftLight: '#F4F4F5',
    accentSoftDark: '#18181B',
    bgLight: '#F1F2F4',
    bgDark: '#09090B',
    borderLight: '#D4D4D8',
    borderDark: '#27272A',
    ribbonGradient: 'linear-gradient(90deg, #09090B 0%, #27272A 50%, #52525B 100%)',
    headerGradient: 'linear-gradient(135deg, #050507 0%, #18181B 55%, #3F3F46 100%)',
    onAccentText: '#FFFFFF',
    isNaturallyDark: true,
  },
  {
    id: 'luxury-gold',
    name: 'Luxury Gold',
    accent: '#D97706',
    secondary: '#F59E0B',
    accentDark: '#92400E',
    accentLight: '#FACC15',
    accentSoftLight: '#FFFBEB',
    accentSoftDark: '#231A0B',
    bgLight: '#FBF7EE',
    bgDark: '#120E06',
    borderLight: '#FDE68A',
    borderDark: '#78350F',
    ribbonGradient: 'linear-gradient(90deg, #92400E 0%, #FACC15 50%, #D97706 100%)',
    headerGradient: 'linear-gradient(135deg, #141008 0%, #78350F 55%, #D97706 100%)',
    onAccentText: '#0B1120',
  },
  {
    id: 'royal-purple',
    name: 'Royal Purple',
    accent: '#7C3AED',
    secondary: '#6D28D9',
    accentDark: '#4C1D95',
    accentLight: '#A78BFA',
    accentSoftLight: '#F5F3FF',
    accentSoftDark: '#1D1236',
    bgLight: '#F4F0FF',
    bgDark: '#0F091F',
    borderLight: '#DDD6FE',
    borderDark: '#5B21B6',
    ribbonGradient: 'linear-gradient(90deg, #4C1D95 0%, #7C3AED 50%, #9333EA 100%)',
    headerGradient: 'linear-gradient(135deg, #180C33 0%, #4C1D95 55%, #7C3AED 100%)',
    onAccentText: '#FFFFFF',
  },
  {
    id: 'lavender',
    name: 'Lavender',
    accent: '#8B5CF6',
    secondary: '#C084FC',
    accentDark: '#5B21B6',
    accentLight: '#DDD6FE',
    accentSoftLight: '#F5F3FF',
    accentSoftDark: '#22193A',
    bgLight: '#F6F3FF',
    bgDark: '#130E22',
    borderLight: '#E9D5FF',
    borderDark: '#6D28D9',
    ribbonGradient: 'linear-gradient(90deg, #6D28D9 0%, #8B5CF6 50%, #C084FC 100%)',
    headerGradient: 'linear-gradient(135deg, #2E1065 0%, #7C3AED 55%, #A78BFA 100%)',
    onAccentText: '#FFFFFF',
  },
  {
    id: 'rose-pink',
    name: 'Rose Pink',
    accent: '#E11D48',
    secondary: '#EC4899',
    accentDark: '#9F1239',
    accentLight: '#FB7185',
    accentSoftLight: '#FFF1F2',
    accentSoftDark: '#2D0F1C',
    bgLight: '#FFF1F5',
    bgDark: '#18080F',
    borderLight: '#FECDD3',
    borderDark: '#9F1239',
    ribbonGradient: 'linear-gradient(90deg, #9F1239 0%, #E11D48 50%, #EC4899 100%)',
    headerGradient: 'linear-gradient(135deg, #3B071B 0%, #9F1239 55%, #E11D48 100%)',
    onAccentText: '#FFFFFF',
  },
  {
    id: 'coral-red',
    name: 'Coral Red',
    accent: '#EF4444',
    secondary: '#F97316',
    accentDark: '#B91C1C',
    accentLight: '#FCA5A5',
    accentSoftLight: '#FEF2F2',
    accentSoftDark: '#2F1111',
    bgLight: '#FFF3F1',
    bgDark: '#1A0A0A',
    borderLight: '#FECACA',
    borderDark: '#991B1B',
    ribbonGradient: 'linear-gradient(90deg, #B91C1C 0%, #EF4444 50%, #FB7185 100%)',
    headerGradient: 'linear-gradient(135deg, #3B0A0A 0%, #B91C1C 55%, #EF4444 100%)',
    onAccentText: '#FFFFFF',
  },
  {
    id: 'wine-red',
    name: 'Wine Red',
    accent: '#881337',
    secondary: '#BE123C',
    accentDark: '#4C0519',
    accentLight: '#F43F5E',
    accentSoftLight: '#FFF1F2',
    accentSoftDark: '#280812',
    bgLight: '#FBF1F3',
    bgDark: '#14050A',
    borderLight: '#FECDD3',
    borderDark: '#881337',
    ribbonGradient: 'linear-gradient(90deg, #4C0519 0%, #881337 50%, #BE123C 100%)',
    headerGradient: 'linear-gradient(135deg, #24030C 0%, #4C0519 55%, #881337 100%)',
    onAccentText: '#FFFFFF',
  },
  {
    id: 'emerald-green',
    name: 'Emerald Green',
    accent: '#059669',
    secondary: '#10B981',
    accentDark: '#065F46',
    accentLight: '#34D399',
    accentSoftLight: '#ECFDF5',
    accentSoftDark: '#09241B',
    bgLight: '#ECFDF5',
    bgDark: '#071712',
    borderLight: '#A7F3D0',
    borderDark: '#047857',
    ribbonGradient: 'linear-gradient(90deg, #065F46 0%, #059669 50%, #10B981 100%)',
    headerGradient: 'linear-gradient(135deg, #022C22 0%, #065F46 55%, #059669 100%)',
    onAccentText: '#FFFFFF',
  },
  {
    id: 'forest-green',
    name: 'Forest Green',
    accent: '#15803D',
    secondary: '#166534',
    accentDark: '#14532D',
    accentLight: '#4ADE80',
    accentSoftLight: '#F0FDF4',
    accentSoftDark: '#0A2112',
    bgLight: '#EFFAF2',
    bgDark: '#07160C',
    borderLight: '#BBF7D0',
    borderDark: '#166534',
    ribbonGradient: 'linear-gradient(90deg, #14532D 0%, #15803D 50%, #22C55E 100%)',
    headerGradient: 'linear-gradient(135deg, #052E16 0%, #14532D 55%, #15803D 100%)',
    onAccentText: '#FFFFFF',
  },
  {
    id: 'mint-green',
    name: 'Mint Green',
    accent: '#10B981',
    secondary: '#34D399',
    accentDark: '#047857',
    accentLight: '#6EE7B7',
    accentSoftLight: '#ECFDF5',
    accentSoftDark: '#0A2A22',
    bgLight: '#EEFCF6',
    bgDark: '#061A15',
    borderLight: '#A7F3D0',
    borderDark: '#059669',
    ribbonGradient: 'linear-gradient(90deg, #047857 0%, #10B981 55%, #6EE7B7 100%)',
    headerGradient: 'linear-gradient(135deg, #064E3B 0%, #059669 55%, #34D399 100%)',
    onAccentText: '#FFFFFF',
  },
  {
    id: 'turquoise',
    name: 'Turquoise',
    accent: '#06B6D4',
    secondary: '#14B8A6',
    accentDark: '#0E7490',
    accentLight: '#67E8F9',
    accentSoftLight: '#ECFEFF',
    accentSoftDark: '#08272F',
    bgLight: '#ECFEFF',
    bgDark: '#061A20',
    borderLight: '#A5F3FC',
    borderDark: '#0E7490',
    ribbonGradient: 'linear-gradient(90deg, #0E7490 0%, #06B6D4 50%, #2DD4BF 100%)',
    headerGradient: 'linear-gradient(135deg, #083344 0%, #0E7490 55%, #06B6D4 100%)',
    onAccentText: '#062028',
  },
  {
    id: 'teal',
    name: 'Teal',
    accent: '#0D9488',
    secondary: '#0F766E',
    accentDark: '#115E59',
    accentLight: '#2DD4BF',
    accentSoftLight: '#F0FDFA',
    accentSoftDark: '#0A2524',
    bgLight: '#EEFAF8',
    bgDark: '#061817',
    borderLight: '#99F6E4',
    borderDark: '#0F766E',
    ribbonGradient: 'linear-gradient(90deg, #115E59 0%, #0D9488 50%, #14B8A6 100%)',
    headerGradient: 'linear-gradient(135deg, #042F2E 0%, #115E59 55%, #0D9488 100%)',
    onAccentText: '#FFFFFF',
  },
  {
    id: 'sunset-orange',
    name: 'Sunset Orange',
    accent: '#EA580C',
    secondary: '#F97316',
    accentDark: '#9A3412',
    accentLight: '#FB923C',
    accentSoftLight: '#FFF7ED',
    accentSoftDark: '#2B150A',
    bgLight: '#FFF5EC',
    bgDark: '#1A0D06',
    borderLight: '#FED7AA',
    borderDark: '#C2410C',
    ribbonGradient: 'linear-gradient(90deg, #9A3412 0%, #EA580C 50%, #DC2626 100%)',
    headerGradient: 'linear-gradient(135deg, #431407 0%, #9A3412 55%, #EA580C 100%)',
    onAccentText: '#FFFFFF',
  },
  {
    id: 'amber',
    name: 'Amber',
    accent: '#F59E0B',
    secondary: '#D97706',
    accentDark: '#B45309',
    accentLight: '#FCD34D',
    accentSoftLight: '#FFFBEB',
    accentSoftDark: '#2A1D08',
    bgLight: '#FFF9E8',
    bgDark: '#171005',
    borderLight: '#FDE68A',
    borderDark: '#B45309',
    ribbonGradient: 'linear-gradient(90deg, #B45309 0%, #F59E0B 50%, #FCD34D 100%)',
    headerGradient: 'linear-gradient(135deg, #451A03 0%, #B45309 55%, #F59E0B 100%)',
    onAccentText: '#0B1120',
  },
  {
    id: 'chocolate-brown',
    name: 'Chocolate Brown',
    accent: '#78350F',
    secondary: '#92400E',
    accentDark: '#451A03',
    accentLight: '#D97706',
    accentSoftLight: '#FEF3C7',
    accentSoftDark: '#241409',
    bgLight: '#F8F2EC',
    bgDark: '#160D07',
    borderLight: '#E7D5C4',
    borderDark: '#78350F',
    ribbonGradient: 'linear-gradient(90deg, #451A03 0%, #78350F 50%, #B45309 100%)',
    headerGradient: 'linear-gradient(135deg, #210F06 0%, #451A03 55%, #78350F 100%)',
    onAccentText: '#FFFFFF',
  },
  {
    id: 'silver-grey',
    name: 'Silver Grey',
    accent: '#475569',
    secondary: '#64748B',
    accentDark: '#1E293B',
    accentLight: '#CBD5E1',
    accentSoftLight: '#F1F5F9',
    accentSoftDark: '#1E293B',
    bgLight: '#F1F5F9',
    bgDark: '#0F172A',
    borderLight: '#CBD5E1',
    borderDark: '#334155',
    ribbonGradient: 'linear-gradient(90deg, #1E293B 0%, #475569 50%, #94A3B8 100%)',
    headerGradient: 'linear-gradient(135deg, #0F172A 0%, #334155 55%, #64748B 100%)',
    onAccentText: '#FFFFFF',
  },
  {
    id: 'platinum',
    name: 'Platinum',
    accent: '#334155',
    secondary: '#94A3B8',
    accentDark: '#0F172A',
    accentLight: '#E2E8F0',
    accentSoftLight: '#F8FAFC',
    accentSoftDark: '#1A2332',
    bgLight: '#F4F6F9',
    bgDark: '#0C111B',
    borderLight: '#CBD5E1',
    borderDark: '#475569',
    ribbonGradient: 'linear-gradient(90deg, #0F172A 0%, #64748B 50%, #CBD5E1 100%)',
    headerGradient: 'linear-gradient(135deg, #0A0F18 0%, #1E293B 55%, #475569 100%)',
    onAccentText: '#FFFFFF',
  },
  {
    id: 'pearl-white',
    name: 'Pearl White',
    accent: '#0F172A',
    secondary: '#64748B',
    accentDark: '#020617',
    accentLight: '#94A3B8',
    accentSoftLight: '#FFFFFF',
    accentSoftDark: '#1E293B',
    bgLight: '#FAFBFC',
    bgDark: '#111827',
    borderLight: '#E2E8F0',
    borderDark: '#334155',
    ribbonGradient: 'linear-gradient(90deg, #E2E8F0 0%, #94A3B8 50%, #475569 100%)',
    headerGradient: 'linear-gradient(135deg, #1E293B 0%, #334155 55%, #475569 100%)',
    onAccentText: '#FFFFFF',
  },
  {
    id: 'neon-cyber',
    name: 'Neon Cyber',
    accent: '#00D4FF',
    secondary: '#A855F7',
    accentDark: '#0284C7',
    accentLight: '#67E8F9',
    accentSoftLight: '#ECFEFF',
    accentSoftDark: '#13112B',
    bgLight: '#EEF6FF',
    bgDark: '#070617',
    borderLight: '#A5F3FC',
    borderDark: '#7E22CE',
    ribbonGradient: 'linear-gradient(90deg, #7C3AED 0%, #EC4899 50%, #00D4FF 100%)',
    headerGradient: 'linear-gradient(135deg, #070617 0%, #3B0764 55%, #0284C7 100%)',
    onAccentText: '#070617',
    isNaturallyDark: true,
  },
  {
    id: 'aqua-crystal',
    name: 'Aqua Crystal',
    accent: '#0891B2',
    secondary: '#22D3EE',
    accentDark: '#155E75',
    accentLight: '#A5F3FC',
    accentSoftLight: '#ECFEFF',
    accentSoftDark: '#082630',
    bgLight: '#EAFBFD',
    bgDark: '#051820',
    borderLight: '#CFFAFE',
    borderDark: '#0E7490',
    ribbonGradient: 'linear-gradient(90deg, #155E75 0%, #0891B2 50%, #22D3EE 100%)',
    headerGradient: 'linear-gradient(135deg, #083344 0%, #0891B2 55%, #22D3EE 100%)',
    onAccentText: '#FFFFFF',
  },
  {
    id: 'premium-gradient',
    name: 'Premium Gradient',
    accent: '#6366F1',
    secondary: '#EC4899',
    accentDark: '#4338CA',
    accentLight: '#F472B6',
    accentSoftLight: '#EEF2FF',
    accentSoftDark: '#1E1535',
    bgLight: '#F5F3FF',
    bgDark: '#0D0B1F',
    borderLight: '#C7D2FE',
    borderDark: '#4F46E5',
    ribbonGradient: 'linear-gradient(90deg, #4F46E5 0%, #A855F7 50%, #EC4899 100%)',
    headerGradient: 'linear-gradient(135deg, #1E1B4B 0%, #6D28D9 52%, #BE185D 100%)',
    onAccentText: '#FFFFFF',
  },
];

// Backward-compatible mapping from old 8 tone IDs to the new 24 theme IDs
const LEGACY_TONE_MAP: Record<string, CatalogueColorToneId> = {
  'amber-gold': 'luxury-gold',
  'emerald-jade': 'emerald-green',
  'crimson-rose': 'rose-pink',
  'plum-indigo': 'royal-purple',
  'terracotta-spice': 'sunset-orange',
  'teal-ocean': 'teal',
  'obsidian-slate': 'midnight-black',
};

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
  colorTone: 'luxury-gold',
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

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const num = parseInt(clean, 16);
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function rgbToHslTriplet(r: number, g: number, b: number): string {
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

  return `${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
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

  const rawTone = String(src.colorTone || '').trim();
  const mappedTone = LEGACY_TONE_MAP[rawTone] || (rawTone as CatalogueColorToneId);
  const colorTone: CatalogueColorToneId = VALID_TONES.has(mappedTone)
    ? mappedTone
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
  secondary: string;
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
    config.surfaceMode === 'auto'
      ? toneMeta.isNaturallyDark
        ? 'dark'
        : templateMeta.defaultSurface
      : config.surfaceMode;
  const isDark = effectiveSurface === 'dark';

  const customHex = sanitizeHexColor(config.customAccentHex);
  const accent = customHex || toneMeta.accent;
  const secondary = customHex ? darkenHex(customHex, 0.84) : toneMeta.secondary;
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
      ? toneMeta.bgDark
      : effectiveSurface === 'warm'
      ? '#FAF7F2'
      : toneMeta.bgLight;

  const surfaceBg =
    effectiveSurface === 'dark'
      ? toneMeta.accentSoftDark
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
        ? toneMeta.borderDark
        : '#111827'
      : isDark
      ? toneMeta.borderDark
      : toneMeta.borderLight;

  const headerBg = customHex
    ? `linear-gradient(135deg, #090D16 0%, ${accentDark} 55%, ${accent} 100%)`
    : toneMeta.headerGradient;

  const textPrimary = isDark ? '#F8FAFC' : '#0F172A';
  const textSecondary = isDark ? '#CBD5E1' : '#475569';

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
      ? toneMeta.borderDark
      : toneMeta.borderLight;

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
    secondary,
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

/**
 * Applies any of the 24 Dukaango Global Color Themes instantaneously across
 * the entire DOM via CSS custom properties (zero reload required).
 */
export function applyCatalogueThemeCssVariables(rawTheme?: any) {
  if (typeof document === 'undefined') return;
  const resolved = resolveCatalogueThemeStyles(rawTheme);
  const root = document.documentElement;
  const rgb = hexToRgb(resolved.accent);
  const primaryHsl = rgb ? rgbToHslTriplet(rgb.r, rgb.g, rgb.b) : '221 83% 53%';
  const shadowRgb = rgb ? `${rgb.r}, ${rgb.g}, ${rgb.b}` : '37, 99, 235';

  root.setAttribute('data-dukaango-theme', resolved.toneMeta.id);
  root.style.setProperty('--primary', primaryHsl);
  root.style.setProperty('--ring', primaryHsl);
  root.style.setProperty('--brand-primary', resolved.accent);
  root.style.setProperty('--brand-primary-dark', resolved.accentDark);
  root.style.setProperty('--brand-secondary', resolved.secondary);
  root.style.setProperty('--brand-accent', resolved.accentLight);
  root.style.setProperty('--brand-shadow-rgb', shadowRgb);
  root.style.setProperty('--brand-gradient', resolved.ribbonGradient);
  root.style.setProperty('--brand-header-gradient', resolved.headerBg);
  root.style.setProperty('--brand-on-primary', resolved.onAccentText);
  root.style.setProperty('--brand-bg-from', resolved.isDark ? resolved.toneMeta.bgDark : resolved.toneMeta.bgLight);
  root.style.setProperty('--brand-bg-via', resolved.isDark ? resolved.toneMeta.accentSoftDark : '#FFFFFF');
  root.style.setProperty('--brand-bg-to', resolved.isDark ? resolved.toneMeta.bgDark : resolved.toneMeta.accentSoftLight);
  root.style.setProperty('--brand-surface-tint', resolved.isDark ? resolved.toneMeta.accentSoftDark : resolved.toneMeta.accentSoftLight);
  root.style.setProperty('--brand-border', resolved.isDark ? resolved.toneMeta.borderDark : resolved.toneMeta.borderLight);
  root.style.setProperty('--brand-sidebar-from', resolved.isDark ? resolved.toneMeta.accentSoftDark : resolved.toneMeta.accentSoftLight);
  root.style.setProperty('--brand-sidebar-to', resolved.isDark ? resolved.toneMeta.bgDark : resolved.toneMeta.bgLight);
}
