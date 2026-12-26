import { PRIMARY_DOMAIN, PRIMARY_SITE_URL } from '@/lib/site-config';

export type VendorDomainStatus = 'VERIFIED' | 'PENDING_DNS' | 'SUBDOMAIN_ACTIVE' | 'SUSPENDED';

export interface CatalogueShareAnalytics {
  totalShares: number;
  whatsapp: number;
  facebook: number;
  instagram: number;
  telegram: number;
  twitter: number;
  copy: number;
  native: number;
  qrDownloads: number;
  qrOpens: number;
  qrScans: number;
  lastSharedAt?: string;
}

export interface ResolvedCatalogueUrls {
  /** Final active public URL encoded in QR & shared on WhatsApp/Social (ALWAYS clickable & scannable) */
  catalogueUrl: string;
  /** Display hostname without protocol */
  displayHost: string;
  /** Short clean display label (host + path) for UI headers & QR standee footer */
  displayUrlLabel: string;
  /** Whether a verified client custom domain is active or live hosted URL is used */
  mode: 'custom_domain' | 'verified_subdomain';
  /** Normalized client custom domain if configured */
  customDomain: string;
  /** Verified default subdomain slug (e.g. kingtattoo) */
  subdomainSlug: string;
  /** Full configured subdomain host (e.g. kingtattoo.proshahouse.com) */
  verifiedSubdomainHost: string;
  /** Branded subdomain URL for DNS / Admin reference */
  brandedSubdomainUrl: string;
  /** Domain verification status */
  domainStatus: VendorDomainStatus;
  /** Relative SSR path on the active app host for instant live preview */
  previewPath: string;
  /** Clean business-name storefront path (e.g. /shop/pramod-tattoo-studio) */
  shopPath: string;
  /** Full clean business-name storefront URL */
  shopUrl: string;
  /** Clean slug used in /shop/<slug> */
  shopSlug: string;
  /** Backward-compatible /catalogue/<vendorId> URL */
  legacyCatalogueUrl: string;
  /** Relative path to the dynamic server-side 1200x630 OG thumbnail PNG */
  ogImagePath: string;
}

const RESERVED_PLATFORM_HOSTS = new Set([
  PRIMARY_DOMAIN.toLowerCase(),
  `www.${PRIMARY_DOMAIN.toLowerCase()}`,
  'localhost',
  '127.0.0.1',
]);

/**
 * Normalizes a vendor-entered custom domain (e.g. "https://www.kingtattoo.com/shop" -> "www.kingtattoo.com").
 * Rejects bare platform domains, localhost, or invalid hostnames so another client's or main site's domain is never mis-assigned.
 */
export function normalizeCustomDomain(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  let candidate = raw.trim().toLowerCase();
  if (!candidate) return '';

  candidate = candidate.replace(/^https?:\/\//i, '');
  candidate = candidate.split('/')[0].split('?')[0].split('#')[0];
  candidate = candidate.replace(/:\d+$/, '');
  candidate = candidate.replace(/\.+$/, '');

  if (!candidate || candidate.length > 253) return '';
  if (RESERVED_PLATFORM_HOSTS.has(candidate)) return '';
  if (candidate.endsWith('.run.app') || candidate.endsWith('.web.app') || candidate.endsWith('.firebaseapp.com')) {
    return '';
  }

  const domainRegex = /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)+$/;
  if (!domainRegex.test(candidate)) return '';

  return candidate;
}

/**
 * Generates a clean DNS-safe subdomain label from business name or vendor ID.
 */
export function slugifyVendorSubdomain(name?: string | null, fallbackId?: string | null): string {
  const cleaned = String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);

  if (cleaned.length >= 3) return cleaned;

  const fallback = String(fallbackId || 'shop')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 18);

  return fallback.length >= 3 ? `shop-${fallback}` : 'verified-store';
}

/**
 * Normalizes a runtime origin string (adds https:// if missing and strips trailing slashes)
 * WITHOUT rewriting the active working host to an unpublished/404 host.
 */
export function toPublicShareableOrigin(rawOrigin?: string | null): string {
  const candidate = String(rawOrigin || '').trim().replace(/\/+$/, '');
  if (!candidate) return '';
  return /^https?:\/\//i.test(candidate) ? candidate : `https://${candidate}`;
}

/**
 * Resolves the active live origin for shareable URLs, QR codes & OG image URLs.
 * Always prefers the exact live origin the app is currently serving on (so dev preview,
 * published shared app URLs, and custom production hosts all open immediately without 404s).
 */
export function resolvePublicAppOrigin(requestOrigin?: string | null): string {
  const envOrigin =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_URL ||
    process.env.NEXT_PUBLIC_BASE_URL ||
    '';

  const normalizedReq = toPublicShareableOrigin(requestOrigin);
  const normalizedEnv = toPublicShareableOrigin(envOrigin);

  // If requestOrigin is localhost/127.0.0.1 and a public envOrigin exists, prefer the public envOrigin
  const isLocalReq = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalizedReq);
  if (normalizedReq && !isLocalReq) {
    return normalizedReq;
  }
  if (normalizedEnv) {
    return normalizedEnv;
  }
  if (normalizedReq) {
    return normalizedReq;
  }
  return PRIMARY_SITE_URL.replace(/\/+$/, '');
}

/**
 * Resolves the authoritative Live Catalogue URL for a vendor.
 * Priority 1: Client's VERIFIED Custom Domain (e.g. https://www.kingtattoo.com/catalogue)
 * Priority 2: Active Live Public URL (e.g. https://<live-public-host>/catalogue/<vendorId>)
 *             so every shared link & scanned QR code ALWAYS opens immediately on any phone/browser.
 */
export function resolveVendorCatalogueUrls(
  businessDetails?: Record<string, any> | null,
  vendorId?: string | null,
  runtimeOrigin?: string | null
): ResolvedCatalogueUrls {
  const safeVendorId =
    String(vendorId || businessDetails?.vendorId || 'demo-vendor')
      .replace(/[^a-zA-Z0-9_.-]/g, '')
      .slice(0, 128) || 'demo-vendor';

  const customDomain = normalizeCustomDomain(
    businessDetails?.customDomain ||
      businessDetails?.onlineRadar?.customDomain ||
      businessDetails?.onlineRadar?.websiteUrl ||
      businessDetails?.website
  );

  const rawSubdomain = String(
    businessDetails?.verifiedSubdomain ||
      businessDetails?.onlineRadar?.storeSlug ||
      businessDetails?.seoSlug ||
      ''
  )
    .toLowerCase()
    .replace(new RegExp(`\\.${PRIMARY_DOMAIN.replace(/\./g, '\\.')}$`, 'i'), '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);

  const subdomainSlug =
    rawSubdomain.length >= 3
      ? rawSubdomain
      : slugifyVendorSubdomain(businessDetails?.name || businessDetails?.businessName, safeVendorId);

  const verifiedSubdomainHost = `${subdomainSlug}.${PRIMARY_DOMAIN}`;
  const brandedSubdomainUrl = `https://${verifiedSubdomainHost}/catalogue`;

  const rawStatus = String(businessDetails?.domainStatus || '').toUpperCase();
  let domainStatus: VendorDomainStatus;
  if (rawStatus === 'SUSPENDED') {
    domainStatus = 'SUSPENDED';
  } else if (customDomain) {
    domainStatus = rawStatus === 'VERIFIED' ? 'VERIFIED' : 'PENDING_DNS';
  } else {
    domainStatus = 'SUBDOMAIN_ACTIVE';
  }

  // Only route QR & public share links to the custom domain once DNS is VERIFIED;
  // otherwise use the live working app origin so links & QR scans NEVER fail with DNS errors.
  const useVerifiedCustomDomain = Boolean(customDomain) && domainStatus === 'VERIFIED';

  const previewPath = `/catalogue/${encodeURIComponent(safeVendorId)}`;
  const shopSlug = subdomainSlug;
  const shopPath = `/shop/${encodeURIComponent(shopSlug)}`;
  const ogImagePath = `/api/catalogue/${encodeURIComponent(safeVendorId)}/og`;

  const browserOrigin =
    runtimeOrigin || (typeof window !== 'undefined' ? window.location.origin : '');
  const activePublicOrigin = resolvePublicAppOrigin(browserOrigin);

  let activeLiveHost = PRIMARY_DOMAIN;
  try {
    activeLiveHost = new URL(activePublicOrigin).host;
  } catch {
    activeLiveHost = PRIMARY_DOMAIN;
  }

  const shopUrl = `${activePublicOrigin}${shopPath}`;
  const legacyCatalogueUrl = `${activePublicOrigin}${previewPath}`;
  const displayHost = useVerifiedCustomDomain ? customDomain : activeLiveHost;
  const catalogueUrl = useVerifiedCustomDomain
    ? `https://${customDomain}/catalogue`
    : shopUrl;
  const displayUrlLabel = useVerifiedCustomDomain
    ? `${customDomain}/catalogue`
    : `${activeLiveHost}${shopPath}`;

  return {
    catalogueUrl,
    displayHost,
    displayUrlLabel,
    mode: useVerifiedCustomDomain ? 'custom_domain' : 'verified_subdomain',
    customDomain,
    subdomainSlug,
    verifiedSubdomainHost,
    brandedSubdomainUrl,
    domainStatus,
    previewPath,
    shopPath,
    shopUrl,
    shopSlug,
    legacyCatalogueUrl,
    ogImagePath,
  };
}

export function buildSocialShareMessage(businessName: string, catalogueUrl: string, tagline?: string): string {
  const cleanName = (businessName || 'Our Business').trim();
  const cleanTagline = (tagline || '').trim();
  return cleanTagline
    ? `Explore *${cleanName}* — ${cleanTagline}\n\nView Live Catalogue, Prices & Instant Booking:\n${catalogueUrl}`
    : `Explore *${cleanName}* Live Digital Catalogue!\n\nBrowse latest products, services, offers & book instantly:\n${catalogueUrl}`;
}

export function buildSocialShareUrls(params: {
  businessName: string;
  catalogueUrl: string;
  tagline?: string;
}) {
  const message = buildSocialShareMessage(params.businessName, params.catalogueUrl, params.tagline);
  const encodedUrl = encodeURIComponent(params.catalogueUrl);
  const encodedText = encodeURIComponent(message);
  const encodedShortText = encodeURIComponent(
    `${params.businessName || 'Live Catalogue'} — Explore our Live Digital Catalogue:`
  );

  return {
    message,
    whatsapp: `https://wa.me/?text=${encodedText}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    telegram: `https://t.me/share/url?url=${encodedUrl}&text=${encodedShortText}`,
    twitter: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedShortText}`,
  };
}

export function normalizeShareAnalytics(raw?: any): CatalogueShareAnalytics {
  const base = raw && typeof raw === 'object' ? raw : {};
  const whatsapp = Number(base.whatsapp || 0);
  const facebook = Number(base.facebook || 0);
  const instagram = Number(base.instagram || 0);
  const telegram = Number(base.telegram || 0);
  const twitter = Number(base.twitter || 0);
  const copy = Number(base.copy || 0);
  const native = Number(base.native || 0);
  const qrDownloads = Number(base.qrDownloads || 0);
  const qrOpens = Number(base.qrOpens || 0);
  const qrScans = Number(base.qrScans || 0);
  const computedTotal = whatsapp + facebook + instagram + telegram + twitter + copy + native;

  const normalized: CatalogueShareAnalytics = {
    totalShares: Math.max(Number(base.totalShares || 0), computedTotal),
    whatsapp,
    facebook,
    instagram,
    telegram,
    twitter,
    copy,
    native,
    qrDownloads,
    qrOpens,
    qrScans,
  };
  if (typeof base.lastSharedAt === 'string' && base.lastSharedAt.trim()) {
    normalized.lastSharedAt = base.lastSharedAt.trim();
  }
  return normalized;
}
