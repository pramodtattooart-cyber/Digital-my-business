import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { NextRequest } from 'next/server';
import {
  getFirestoreDoc,
  patchFirestoreDoc,
} from '@/lib/server/firestore-rest';
import {
  constantTimeEqual,
  getRuntimeAllInboundVendors,
  hashApiKey,
  normalizeReferralCode,
  sanitizePhotoUrl,
  sanitizeString,
} from '@/lib/server/referral-bridge';

const STORE_DIR = '/tmp/dmb-vendor-feed';
const VENDORS_FILE = path.join(STORE_DIR, 'vendors.json');
const CONFIG_FILE = path.join(STORE_DIR, 'config.json');
const CATALOGUE_CACHE_DIR = '/tmp/dmb-live-catalogues';
const FIRESTORE_CONFIG_COLLECTION = 'referral_bridge_config';
const FIRESTORE_CONFIG_DOC_ID = 'vendor_feed_export';

export const DEFAULT_ALLOWED_ORIGINS = [
  'https://jobconnect-pro.ai.studio',
  'https://ais-pre-6tw4f3thasmq275huwygg6-251363069032.asia-southeast1.run.app',
  'https://proshahouse.com',
  'https://www.proshahouse.com',
];

export interface PublicExportVendor {
  vendorId: string;
  shopName: string;
  vendorName: string;
  category: string;
  tagline: string;
  description: string;
  mobile: string;
  whatsapp: string;
  city: string;
  state: string;
  pincode: string;
  address: string;
  logo: string;
  banner: string;
  website: string;
  catalogueUrl: string;
  googleRating: number | null;
  googleReviewCount: number | null;
  googleMapsUri: string;
  referralId: string;
  agentName: string;
  verificationStatus: 'Verified' | 'Pending' | 'Rejected';
  subscriptionStatus: string;
  subscriptionPlan: string;
  isVerified: boolean;
  isActive: boolean;
  productsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface VendorFeedConfig {
  enabled: boolean;
  apiKeyHash: string | null;
  apiKeyPrefix: string | null;
  apiKeyUpdatedAt: string | null;
  allowedOrigins: string[];
  lastSyncedAt: string | null;
  syncedVendorCount: number;
  updatedAt: string;
}

interface VendorFeedRuntimeState {
  config: VendorFeedConfig;
  vendors: Map<string, PublicExportVendor>;
  loadedFromDisk: boolean;
}

const GLOBAL_FEED_KEY = '__DMB_VENDOR_FEED_EXPORT_STORE_V1__';

function ensureStoreDir() {
  try {
    if (!fs.existsSync(STORE_DIR)) {
      fs.mkdirSync(STORE_DIR, { recursive: true });
    }
  } catch {
    // Memory fallback always available
  }
}

function getDefaultConfig(): VendorFeedConfig {
  return {
    enabled: true,
    apiKeyHash: null,
    apiKeyPrefix: null,
    apiKeyUpdatedAt: null,
    allowedOrigins: [...DEFAULT_ALLOWED_ORIGINS],
    lastSyncedAt: null,
    syncedVendorCount: 0,
    updatedAt: new Date().toISOString(),
  };
}

function getRuntimeState(): VendorFeedRuntimeState {
  const g = globalThis as Record<string, any>;
  if (!g[GLOBAL_FEED_KEY]) {
    g[GLOBAL_FEED_KEY] = {
      config: getDefaultConfig(),
      vendors: new Map<string, PublicExportVendor>(),
      loadedFromDisk: false,
    } satisfies VendorFeedRuntimeState;
  }
  const state = g[GLOBAL_FEED_KEY] as VendorFeedRuntimeState;
  if (!state.loadedFromDisk) {
    state.loadedFromDisk = true;
    try {
      if (fs.existsSync(CONFIG_FILE)) {
        const raw = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
        if (raw && typeof raw === 'object') {
          state.config = {
            ...getDefaultConfig(),
            ...raw,
            allowedOrigins: Array.isArray(raw.allowedOrigins)
              ? sanitizeOriginsList(raw.allowedOrigins)
              : [...DEFAULT_ALLOWED_ORIGINS],
          };
        }
      }
    } catch {
      // Ignore corrupt config cache
    }
    try {
      if (fs.existsSync(VENDORS_FILE)) {
        const rawList = JSON.parse(fs.readFileSync(VENDORS_FILE, 'utf8'));
        if (Array.isArray(rawList)) {
          for (const item of rawList) {
            const sanitized = sanitizeExportVendor(item);
            if (sanitized) {
              state.vendors.set(sanitized.vendorId, sanitized);
            }
          }
        }
      }
    } catch {
      // Ignore corrupt vendor cache
    }
  }
  return state;
}

function persistConfigToDisk(config: VendorFeedConfig) {
  try {
    ensureStoreDir();
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config), 'utf8');
  } catch {
    // Ignore disk write failure
  }
}

function persistVendorsToDisk(vendors: Map<string, PublicExportVendor>) {
  try {
    ensureStoreDir();
    fs.writeFileSync(VENDORS_FILE, JSON.stringify(Array.from(vendors.values())), 'utf8');
  } catch {
    // Ignore disk write failure
  }
}

export function normalizeOrigin(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const isLocalhost =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
    if (parsed.protocol !== 'https:' && !isLocalhost) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

export function sanitizeOriginsList(origins: unknown[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of origins) {
    const clean = normalizeOrigin(item);
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
    if (out.length >= 25) break;
  }
  return out;
}

export function generateVendorFeedApiKey(): {
  rawKey: string;
  hash: string;
  prefix: string;
} {
  const rawKey = `dkg_vfeed_${crypto.randomBytes(24).toString('hex')}`;
  return {
    rawKey,
    hash: hashApiKey(rawKey),
    prefix: `${rawKey.slice(0, 15)}...${rawKey.slice(-4)}`,
  };
}

export function sanitizeExportVendor(raw: any): PublicExportVendor | null {
  if (!raw || typeof raw !== 'object') return null;
  const vendorId = sanitizeString(
    raw.vendorId || raw.externalVendorId || raw.uid || raw.id || '',
    128
  );
  if (!vendorId || !/^[a-zA-Z0-9_.\-]+$/.test(vendorId)) return null;

  const biz = raw.businessDetails && typeof raw.businessDetails === 'object' ? raw.businessDetails : {};
  const sub = raw.subscription && typeof raw.subscription === 'object' ? raw.subscription : {};

  const shopName = sanitizeString(
    raw.shopName || raw.businessName || biz.name || biz.shopName || '',
    180
  );
  const vendorName = sanitizeString(
    raw.vendorName || raw.ownerName || biz.ownerName || raw.displayName || '',
    140
  );

  if (!shopName && !vendorName) return null;

  const rawStatus = String(
    raw.verificationStatus || biz.verificationStatus || biz.kyc?.status || ''
  )
    .trim()
    .toLowerCase();
  const verificationStatus: 'Verified' | 'Pending' | 'Rejected' =
    rawStatus === 'verified' || rawStatus === 'approved' || raw.isVerified === true
      ? 'Verified'
      : rawStatus === 'rejected' || rawStatus === 'declined'
      ? 'Rejected'
      : 'Pending';

  const isDisabled =
    raw.isDisabled === true ||
    raw.isActive === false ||
    String(raw.status || '').toLowerCase() === 'suspended' ||
    String(raw.status || '').toLowerCase() === 'disabled' ||
    String(biz.accountStatus || '').toUpperCase() === 'DISABLED' ||
    String(biz.accountStatus || '').toUpperCase() === 'SUSPENDED';

  const subStatus = sanitizeString(
    raw.subscriptionStatus || sub.status || (raw.hasSubscription ? 'active' : 'free'),
    40
  ).toLowerCase();

  const referralId =
    normalizeReferralCode(
      raw.referralId || raw.agentReferralId || raw.referralSync?.referralId || ''
    ) || '';

  const logo = sanitizePhotoUrl(raw.logo || raw.photoUrl || biz.logo || raw.photoURL || '');
  const banner = sanitizePhotoUrl(
    raw.banner || raw.coverImage || biz.banner || (Array.isArray(raw.banners) ? raw.banners[0] : '') || ''
  );
  const website = sanitizePhotoUrl(
    raw.website || biz.onlineRadar?.websiteUrl || biz.website || ''
  );
  const catalogueUrl = sanitizePhotoUrl(
    raw.catalogueUrl ||
      (raw.verifiedSubdomainHost ? `https://${raw.verifiedSubdomainHost}` : '') ||
      (raw.customDomain ? `https://${raw.customDomain}` : '')
  );
  const googleMapsUri = sanitizePhotoUrl(
    raw.googleMapsUri || biz.googleMapsUri || biz.googleMapsEmbed || ''
  );

  const ratingRaw = raw.googleRating ?? biz.googleRating;
  const reviewCountRaw = raw.googleReviewCount ?? biz.googleReviewCount;
  const productsCountRaw =
    raw.productsCount ??
    (Array.isArray(raw.catalogItems) ? raw.catalogItems.length : 0);

  return {
    vendorId,
    shopName: shopName || vendorName,
    vendorName: vendorName || shopName,
    category: sanitizeString(raw.category || biz.category || biz.businessType || 'General', 120),
    tagline: sanitizeString(raw.tagline || biz.tagline || '', 200),
    description: sanitizeString(raw.description || biz.description || '', 1200),
    mobile: sanitizeString(raw.mobile || raw.publicPhone || biz.phone || raw.phoneNumber || '', 32),
    whatsapp: sanitizeString(
      raw.whatsapp ||
        biz.socialLinks?.whatsapp ||
        biz.onlineRadar?.whatsappNumber ||
        raw.mobile ||
        biz.phone ||
        '',
      32
    ),
    city: sanitizeString(raw.city || biz.city || '', 100),
    state: sanitizeString(raw.state || biz.state || '', 100),
    pincode: sanitizeString(raw.pincode || biz.pincode || '', 20),
    address: sanitizeString(raw.address || biz.address || '', 360),
    logo,
    banner,
    website,
    catalogueUrl,
    googleRating:
      typeof ratingRaw === 'number' && Number.isFinite(ratingRaw) ? Number(ratingRaw.toFixed(1)) : null,
    googleReviewCount:
      typeof reviewCountRaw === 'number' && Number.isFinite(reviewCountRaw)
        ? Math.max(0, Math.round(reviewCountRaw))
        : null,
    googleMapsUri,
    referralId,
    agentName: sanitizeString(raw.agentName || raw.referralSync?.agentName || '', 120),
    verificationStatus,
    subscriptionStatus: subStatus || 'free',
    subscriptionPlan: sanitizeString(raw.subscriptionPlan || sub.planName || 'Free', 80),
    isVerified: verificationStatus === 'Verified',
    isActive: !isDisabled,
    productsCount:
      typeof productsCountRaw === 'number' && Number.isFinite(productsCountRaw)
        ? Math.max(0, Math.round(productsCountRaw))
        : 0,
    createdAt: sanitizeString(
      typeof raw.createdAt === 'string' ? raw.createdAt : raw.registrationDate || new Date().toISOString(),
      64
    ),
    updatedAt: sanitizeString(
      typeof raw.updatedAt === 'string'
        ? raw.updatedAt
        : raw.lastUpdatedDate || raw.lastSyncDate || new Date().toISOString(),
      64
    ),
  };
}

export function upsertExportVendors(items: any[]): { addedOrUpdated: number; total: number } {
  const state = getRuntimeState();
  let count = 0;
  for (const raw of items) {
    const clean = sanitizeExportVendor(raw);
    if (!clean) continue;
    const prev = state.vendors.get(clean.vendorId);
    state.vendors.set(clean.vendorId, {
      ...(prev || clean),
      ...clean,
      // Preserve richer existing fields when partial update arrives
      logo: clean.logo || prev?.logo || '',
      banner: clean.banner || prev?.banner || '',
      catalogueUrl: clean.catalogueUrl || prev?.catalogueUrl || '',
      referralId: clean.referralId || prev?.referralId || '',
      agentName: clean.agentName || prev?.agentName || '',
      productsCount: Math.max(clean.productsCount || 0, prev?.productsCount || 0),
    });
    count += 1;
  }

  state.config.lastSyncedAt = new Date().toISOString();
  state.config.syncedVendorCount = state.vendors.size;
  state.config.updatedAt = new Date().toISOString();
  persistVendorsToDisk(state.vendors);
  persistConfigToDisk(state.config);

  return { addedOrUpdated: count, total: state.vendors.size };
}

function readCatalogueCacheVendors(): PublicExportVendor[] {
  const out: PublicExportVendor[] = [];
  const mem = (globalThis as Record<string, any>).__dmbLiveCatalogueSnapshots as
    | Map<string, Record<string, any>>
    | undefined;
  if (mem) {
    for (const rec of mem.values()) {
      const clean = sanitizeExportVendor(rec);
      if (clean) out.push(clean);
    }
  }
  try {
    if (fs.existsSync(CATALOGUE_CACHE_DIR)) {
      const files = fs
        .readdirSync(CATALOGUE_CACHE_DIR)
        .filter((f) => f.endsWith('.json'))
        .slice(0, 250);
      for (const file of files) {
        try {
          const parsed = JSON.parse(fs.readFileSync(path.join(CATALOGUE_CACHE_DIR, file), 'utf8'));
          const clean = sanitizeExportVendor(parsed);
          if (clean) out.push(clean);
        } catch {
          // Skip invalid cache file
        }
      }
    }
  } catch {
    // Ignore cache directory errors
  }
  return out;
}

export function getMergedExportVendors(): PublicExportVendor[] {
  const state = getRuntimeState();
  const byId = new Map<string, PublicExportVendor>();

  // 1. Catalogue snapshots
  for (const v of readCatalogueCacheVendors()) {
    byId.set(v.vendorId, v);
  }

  // 2. Referral bridge runtime vendors
  for (const r of getRuntimeAllInboundVendors()) {
    const clean = sanitizeExportVendor(r);
    if (clean) {
      const prev = byId.get(clean.vendorId);
      byId.set(clean.vendorId, prev ? { ...prev, ...clean } : clean);
    }
  }

  // 3. Primary synced Vendor Feed Store (freshest admin/vendor-synced records)
  for (const [id, v] of state.vendors.entries()) {
    const prev = byId.get(id);
    byId.set(
      id,
      prev
        ? {
            ...prev,
            ...v,
            logo: v.logo || prev.logo,
            banner: v.banner || prev.banner,
            catalogueUrl: v.catalogueUrl || prev.catalogueUrl,
            productsCount: Math.max(v.productsCount, prev.productsCount),
          }
        : v
    );
  }

  return Array.from(byId.values()).sort((a, b) =>
    String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''))
  );
}

export async function getVendorFeedConfig(bearerToken?: string): Promise<VendorFeedConfig> {
  const state = getRuntimeState();
  if (bearerToken) {
    try {
      const remote = await getFirestoreDoc(
        FIRESTORE_CONFIG_COLLECTION,
        FIRESTORE_CONFIG_DOC_ID,
        bearerToken
      );
      if (remote) {
        state.config = {
          ...state.config,
          enabled: remote.enabled !== undefined ? Boolean(remote.enabled) : state.config.enabled,
          apiKeyHash:
            typeof remote.apiKeyHash === 'string' && remote.apiKeyHash.trim()
              ? remote.apiKeyHash.trim()
              : state.config.apiKeyHash,
          apiKeyPrefix:
            typeof remote.apiKeyPrefix === 'string' && remote.apiKeyPrefix.trim()
              ? remote.apiKeyPrefix.trim()
              : state.config.apiKeyPrefix,
          apiKeyUpdatedAt:
            typeof remote.apiKeyUpdatedAt === 'string'
              ? remote.apiKeyUpdatedAt
              : state.config.apiKeyUpdatedAt,
          allowedOrigins: Array.isArray(remote.allowedOrigins)
            ? sanitizeOriginsList(remote.allowedOrigins)
            : state.config.allowedOrigins,
          lastSyncedAt:
            typeof remote.lastSyncedAt === 'string'
              ? remote.lastSyncedAt
              : state.config.lastSyncedAt,
          updatedAt:
            typeof remote.updatedAt === 'string' ? remote.updatedAt : state.config.updatedAt,
        };
        persistConfigToDisk(state.config);
      }
    } catch {
      // Fall back to runtime/disk config if passcode-only admin session is used
    }
  }
  return {
    ...state.config,
    syncedVendorCount: getMergedExportVendors().length,
  };
}

export async function updateVendorFeedConfig(
  patch: Partial<VendorFeedConfig>,
  bearerToken?: string
): Promise<VendorFeedConfig> {
  const state = getRuntimeState();
  const next: VendorFeedConfig = {
    ...state.config,
    ...patch,
    allowedOrigins:
      patch.allowedOrigins !== undefined
        ? sanitizeOriginsList(patch.allowedOrigins)
        : state.config.allowedOrigins,
    updatedAt: new Date().toISOString(),
  };
  state.config = next;
  persistConfigToDisk(next);

  if (bearerToken) {
    try {
      await patchFirestoreDoc(
        FIRESTORE_CONFIG_COLLECTION,
        FIRESTORE_CONFIG_DOC_ID,
        {
          enabled: next.enabled,
          apiKeyHash: next.apiKeyHash,
          apiKeyPrefix: next.apiKeyPrefix,
          apiKeyUpdatedAt: next.apiKeyUpdatedAt,
          allowedOrigins: next.allowedOrigins,
          lastSyncedAt: next.lastSyncedAt,
          syncedVendorCount: next.syncedVendorCount,
          updatedAt: next.updatedAt,
        },
        true,
        bearerToken
      );
    } catch {
      // Disk + memory config already persisted
    }
  }

  return {
    ...next,
    syncedVendorCount: getMergedExportVendors().length,
  };
}

export function verifyVendorFeedApiKey(req: NextRequest): {
  ok: boolean;
  status: number;
  error?: string;
} {
  const state = getRuntimeState();
  if (!state.config.enabled) {
    return { ok: false, status: 503, error: 'Vendor Export API is currently disabled by Admin.' };
  }

  const authHeader = req.headers.get('authorization') || '';
  const bearerCandidate = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';

  const provided = (
    req.headers.get('x-api-key') ||
    req.headers.get('x-vendor-api-key') ||
    req.headers.get('x-dukaango-secret') ||
    (bearerCandidate.startsWith('dkg_') ? bearerCandidate : '')
  ).trim();

  if (!provided) {
    return {
      ok: false,
      status: 401,
      error: 'Missing API key. Send x-api-key header or Authorization: Bearer <API_KEY>.',
    };
  }

  const envKeys = [
    process.env.DUKAANGO_API_KEY?.trim(),
    process.env.VENDOR_SOURCE_API_KEY?.trim(),
    process.env.VENDOR_FEED_API_KEY?.trim(),
    process.env.REFERRAL_API_KEY?.trim(),
  ].filter(Boolean) as string[];

  const storedHash = state.config.apiKeyHash?.trim() || '';

  if (envKeys.length === 0 && !storedHash) {
    return {
      ok: false,
      status: 503,
      error:
        'No Vendor Export API key configured yet. Add VENDOR_SOURCE_API_KEY (or VENDOR_FEED_API_KEY) in Secrets or generate a key in Admin Panel -> Vendor Export API.',
    };
  }

  for (const secret of envKeys) {
    if (constantTimeEqual(provided, secret)) {
      return { ok: true, status: 200 };
    }
  }

  if (storedHash) {
    const providedHash = hashApiKey(provided);
    if (constantTimeEqual(providedHash, storedHash)) {
      return { ok: true, status: 200 };
    }
  }

  return { ok: false, status: 403, error: 'Invalid Vendor Export API key.' };
}

export function buildVendorFeedCorsHeaders(req: NextRequest): Record<string, string> {
  const origin = req.headers.get('origin') || '';
  if (!origin) return {};
  const normalized = normalizeOrigin(origin);
  if (!normalized) return {};

  const state = getRuntimeState();
  const allowed = new Set(state.config.allowedOrigins);

  // Also allow same-origin requests
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || '';
  const proto = req.headers.get('x-forwarded-proto') || 'https';
  if (host) {
    const selfOrigin = normalizeOrigin(`${proto}://${host}`);
    if (selfOrigin) allowed.add(selfOrigin);
  }

  if (!allowed.has(normalized)) {
    return {};
  }

  return {
    'Access-Control-Allow-Origin': normalized,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-api-key, x-vendor-api-key',
    Vary: 'Origin',
  };
}
