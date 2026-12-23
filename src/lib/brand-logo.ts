export const OFFICIAL_BRAND_LOGO =
  '/assets/aistudio/cb3a2cc1-cd65-4950-9309-63d3d9e758ed_38aaf656.png';

export const BRAND_NAME = 'Digital My Business';
export const BRAND_TAGLINE = 'Build • Bill • Manage • Grow';

/**
 * Resolves the active logo URL for a workspace or vendor.
 * Replaces empty values and legacy default placeholder URLs with the official
 * logo while preserving any custom uploaded business logo.
 */
export function resolveBrandLogo(logo?: string | null): string {
  const trimmed = (logo || '').trim();
  if (
    !trimmed ||
    trimmed.includes('picsum.photos/seed/billbookpro-hub') ||
    trimmed.includes('picsum.photos/seed/dukaango') ||
    trimmed.includes('c299568e-4e7b-4333-b4bf-97e7e6fbcdbe_ddf81ac2.png')
  ) {
    return OFFICIAL_BRAND_LOGO;
  }
  return trimmed;
}
