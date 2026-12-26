export const OFFICIAL_BRAND_LOGO =
  '/assets/aistudio/cb3a2cc1-cd65-4950-9309-63d3d9e758ed_38aaf656.png';

export const BRAND_NAME = 'Digital My Business';
export const BRAND_TAGLINE = 'Build • Bill • Manage • Grow';

const PLATFORM_LOGO_MARKERS = [
  'picsum.photos/seed/billbookpro-hub',
  'picsum.photos/seed/dukaango',
  'c299568e-4e7b-4333-b4bf-97e7e6fbcdbe_ddf81ac2.png',
  'cb3a2cc1-cd65-4950-9309-63d3d9e758ed_38aaf656.png',
];

const PLATFORM_NAME_KEYS = new Set([
  '',
  'SUPREME HUB',
  'DIGITAL MY BUSINESS',
  'DUKAANGO VENDOR',
  'DUKAANGO',
  'BILLBOOKPRO',
  'VENDOR',
]);

/**
 * True when the logo value is empty or points to the platform's default logo / legacy placeholders.
 */
export function isPlatformBrandLogo(logo?: string | null): boolean {
  const trimmed = (logo || '').trim();
  if (!trimmed) return true;
  return PLATFORM_LOGO_MARKERS.some((marker) => trimmed.includes(marker));
}

/**
 * True when the business name is empty or still set to a platform default label.
 */
export function isPlatformBrandName(name?: string | null): boolean {
  return PLATFORM_NAME_KEYS.has((name || '').trim().toUpperCase());
}

/**
 * Computes 1–2 crisp uppercase monogram initials from a vendor/business name.
 */
export function getVendorInitials(name?: string | null): string {
  const cleaned = (name || '')
    .replace(/[^a-zA-Z0-9\u0900-\u097F\s]/g, ' ')
    .trim();
  if (!cleaned) return 'VB';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
}

export interface VendorPresentation {
  hasVendorProfile: boolean;
  showPlatformBrand: boolean;
  /** Display name: vendor's own business/profile name once signed in, or BRAND_NAME at start */
  name: string;
  /** Vendor's custom logo (or account photoURL fallback) if available; null means show monogram */
  customLogo: string | null;
  /** Final image URL when platform brand should be shown or a vendor logo exists */
  imageSrc: string | null;
  initials: string;
}

/**
 * Resolves whether the UI should present the platform brand ("Digital My Business" + official logo)
 * or strictly the vendor's own profile branding (business logo / initials + business name).
 *
 * Landing / Login / Guest mode -> platform brand.
 * Once a vendor profile exists -> strictly vendor's own logo & business name.
 */
export function resolveVendorPresentation(params: {
  businessName?: string | null;
  ownerName?: string | null;
  logo?: string | null;
  displayName?: string | null;
  photoURL?: string | null;
  isGuest?: boolean;
  /** When true (inside /workspace), strictly show vendor identity — never the platform logo/name */
  forceVendorMode?: boolean;
}): VendorPresentation {
  const realBusinessName = !isPlatformBrandName(params.businessName)
    ? (params.businessName || '').trim()
    : '';
  const realOwnerName = !isPlatformBrandName(params.ownerName)
    ? (params.ownerName || '').trim()
    : '';
  const realDisplayName = !isPlatformBrandName(params.displayName)
    ? (params.displayName || '').trim()
    : '';
  const hasCustomLogo = !isPlatformBrandLogo(params.logo);
  const rawPhoto = (params.photoURL || '').trim();
  const accountPhoto = rawPhoto && !isPlatformBrandLogo(rawPhoto) ? rawPhoto : '';

  const hasAnyVendorIdentity = Boolean(
    realBusinessName || realOwnerName || realDisplayName || hasCustomLogo || accountPhoto
  );
  const hasVendorProfile = params.forceVendorMode
    ? true
    : (!params.isGuest && hasAnyVendorIdentity) || hasCustomLogo || Boolean(realBusinessName);

  if (!hasVendorProfile) {
    return {
      hasVendorProfile: false,
      showPlatformBrand: true,
      name: BRAND_NAME,
      customLogo: null,
      imageSrc: OFFICIAL_BRAND_LOGO,
      initials: 'DM',
    };
  }

  const vendorName = realBusinessName || realOwnerName || realDisplayName || 'My Business';
  const customLogo = hasCustomLogo
    ? (params.logo || '').trim()
    : accountPhoto || null;

  return {
    hasVendorProfile: true,
    showPlatformBrand: false,
    name: vendorName,
    customLogo,
    imageSrc: customLogo,
    initials: getVendorInitials(vendorName),
  };
}

/**
 * Resolves the active logo URL for a workspace or vendor.
 * Replaces empty values and legacy default placeholder URLs with the official
 * logo while preserving any custom uploaded business logo.
 */
export function resolveBrandLogo(logo?: string | null): string {
  const trimmed = (logo || '').trim();
  if (isPlatformBrandLogo(trimmed)) {
    return OFFICIAL_BRAND_LOGO;
  }
  return trimmed;
}

