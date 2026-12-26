import { NextRequest, NextResponse } from 'next/server';
import {
  extractBearerToken,
  getFirestoreDoc,
  runEqualityQuery,
  verifyAdminRequest,
  verifyFirebaseIdToken,
} from '@/lib/server/firestore-rest';
import {
  getRuntimeInboundVendorsByReferral,
  normalizeReferralCode,
  sanitizePhotoUrl,
  sanitizeString,
  verifyInboundApiAuth,
} from '@/lib/server/referral-bridge';
import {
  DEFAULT_ALLOWED_ORIGINS,
  getMergedExportVendors,
  normalizeOrigin,
  verifyVendorFeedApiKey,
} from '@/lib/server/vendor-feed-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function getAllowedOrigins(): Set<string> {
  const allowed = new Set<string>(DEFAULT_ALLOWED_ORIGINS);
  const envOrigins = String(process.env.EXTERNAL_ALLOWED_ORIGINS || '');
  for (const raw of envOrigins.split(',')) {
    const normalized = normalizeOrigin(raw);
    if (normalized) allowed.add(normalized);
  }
  return allowed;
}

function buildCorsHeaders(req: NextRequest): Record<string, string> {
  const origin = req.headers.get('origin') || '';
  if (origin && getAllowedOrigins().has(origin)) {
    return {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers':
        'Content-Type, Authorization, x-api-key, x-webhook-secret, x-dukaango-secret',
      Vary: 'Origin',
    };
  }
  return {};
}

function jsonWithCors(req: NextRequest, body: Record<string, any>, status: number) {
  return NextResponse.json(body, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      ...buildCorsHeaders(req),
    },
  });
}

function toShopSlug(rawName: string, fallbackId: string): string {
  const base = String(rawName || '')
    .toLowerCase()
    .trim()
    .replace(/['"`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  if (base.length >= 2) return base;
  return String(fallbackId || 'shop')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'shop';
}

export interface AgentMyVendorItem {
  vendorId: string;
  referId: string;
  referralId: string;
  agentId: string;
  agentName: string;
  shopName: string;
  vendorName: string;
  category: string;
  tagline: string;
  description: string;
  mobile: string;
  whatsapp: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  logo: string;
  banner: string;
  website: string;
  shopSlug: string;
  liveShopUrl: string;
  googleRating: number | null;
  googleReviewCount: number | null;
  googleMapsUri: string;
  gst: string;
  verificationStatus: 'Verified' | 'Pending' | 'Rejected';
  vendorJoinedStatus: 'Joined' | 'Pending' | 'Inactive';
  hasSubscription: boolean;
  subscriptionStatus: string;
  subscriptionPlan: string;
  isVerified: boolean;
  isActive: boolean;
  productsCount: number;
  registrationDate: string;
  lastSyncDate: string;
}

function buildPartnerRecord(raw: any, referId: string, origin: string): AgentMyVendorItem | null {
  const vendorId = sanitizeString(raw?.vendorId || raw?.externalVendorId || raw?.uid || raw?.id || '', 128);
  if (!vendorId || !/^[a-zA-Z0-9_.\-]+$/.test(vendorId)) return null;

  const biz = raw?.businessDetails && typeof raw.businessDetails === 'object' ? raw.businessDetails : {};
  const sub = raw?.subscription && typeof raw.subscription === 'object' ? raw.subscription : {};

  const shopName = sanitizeString(raw?.shopName || raw?.businessName || biz.name || biz.shopName || '', 180);
  const vendorName = sanitizeString(raw?.vendorName || raw?.ownerName || biz.ownerName || raw?.displayName || '', 140);
  if (!shopName && !vendorName) return null;

  const rawVerif = String(
    raw?.verificationStatus || biz.verificationStatus || biz.kyc?.status || ''
  )
    .trim()
    .toLowerCase();
  const verificationStatus: 'Verified' | 'Pending' | 'Rejected' =
    rawVerif === 'verified' || rawVerif === 'approved' || raw?.isVerified === true
      ? 'Verified'
      : rawVerif === 'rejected' || rawVerif === 'declined'
      ? 'Rejected'
      : 'Pending';

  const isDisabled =
    raw?.isDisabled === true ||
    raw?.isActive === false ||
    raw?.vendorJoinedStatus === 'Inactive' ||
    raw?.status === 'suspended' ||
    raw?.status === 'disabled' ||
    biz.accountStatus === 'DISABLED' ||
    biz.accountStatus === 'SUSPENDED';

  const rawSlug = sanitizeString(
    raw?.shopSlug || biz.shopSlug || biz.verifiedSubdomain || raw?.verifiedSubdomain || '',
    80
  );
  const shopSlug = toShopSlug(rawSlug || shopName || vendorName, vendorId);
  const liveShopUrl = origin ? `${origin}/shop/${encodeURIComponent(shopSlug)}` : `/shop/${encodeURIComponent(shopSlug)}`;

  const subStatus = String(
    raw?.subscriptionStatus || sub.status || (raw?.hasSubscription ? 'subscribed' : 'without_subscription')
  ).toLowerCase();
  const hasSubscription =
    raw?.hasSubscription === true || subStatus === 'active' || subStatus === 'subscribed' || subStatus === 'paid';

  const resolvedLogo = sanitizePhotoUrl(raw?.logo || raw?.photoUrl || biz.logo || raw?.photoURL || '');
  const resolvedBanner = sanitizePhotoUrl(raw?.banner || biz.banner || '');
  const regDate = sanitizeString(
    raw?.registrationDate || raw?.referralVerifiedAt || raw?.createdAt || new Date().toISOString(),
    60
  );
  const syncDate = sanitizeString(
    raw?.lastSyncDate || raw?.lastUpdatedDate || raw?.referralLastSyncAt || raw?.updatedAt || regDate,
    60
  );

  return {
    vendorId,
    referId,
    referralId: referId,
    agentId: sanitizeString(raw?.agentId || `EXT_${referId}`, 128),
    agentName: sanitizeString(raw?.agentName || raw?.referralSync?.agentName || `Agent (${referId})`, 140),
    shopName: shopName || vendorName,
    vendorName,
    category: sanitizeString(raw?.category || biz.category || biz.businessType || '', 120),
    tagline: sanitizeString(raw?.tagline || biz.tagline || '', 200),
    description: sanitizeString(raw?.description || biz.description || '', 1200),
    mobile: sanitizeString(raw?.mobile || biz.phone || raw?.phoneNumber || '', 30),
    whatsapp: sanitizeString(
      raw?.whatsapp || biz.socialLinks?.whatsapp || biz.onlineRadar?.whatsappNumber || biz.phone || '',
      32
    ),
    email: sanitizeString(raw?.email || biz.email || '', 160),
    address: sanitizeString(raw?.address || biz.address || '', 400),
    city: sanitizeString(raw?.city || biz.city || '', 100),
    state: sanitizeString(raw?.state || biz.state || '', 100),
    pincode: sanitizeString(raw?.pincode || biz.pincode || '', 20),
    logo: resolvedLogo,
    banner: resolvedBanner,
    website: sanitizeString(raw?.website || biz.onlineRadar?.websiteUrl || biz.website || '', 220),
    shopSlug,
    liveShopUrl,
    googleRating:
      typeof raw?.googleRating === 'number'
        ? raw.googleRating
        : typeof biz.googleRating === 'number'
        ? biz.googleRating
        : null,
    googleReviewCount:
      typeof raw?.googleReviewCount === 'number'
        ? raw.googleReviewCount
        : typeof biz.googleReviewCount === 'number'
        ? biz.googleReviewCount
        : null,
    googleMapsUri: sanitizeString(raw?.googleMapsUri || biz.googleMapsUri || '', 500),
    gst: sanitizeString(raw?.gst || biz.registrationNumber || biz.tax?.gstin || biz.gstin || '', 40),
    verificationStatus,
    vendorJoinedStatus: isDisabled ? 'Inactive' : 'Joined',
    hasSubscription,
    subscriptionStatus: subStatus,
    subscriptionPlan: sanitizeString(raw?.subscriptionPlan || sub.planName || (hasSubscription ? 'Pro' : 'Free'), 120),
    isVerified: verificationStatus === 'Verified',
    isActive: !isDisabled,
    productsCount: Math.max(0, Number(raw?.productsCount || 0) || 0),
    registrationDate: regDate,
    lastSyncDate: syncDate,
  };
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: buildCorsHeaders(req) });
}

/**
 * External Agent Website "My Vendors" Pull API
 *
 * GET /api/agent/my-vendors?referId=REF-XXXX
 * (Also accepts ?referralId=, ?ref=, or ?code=)
 *
 * Optional filters:
 * - vendorId=<id>
 * - status=verified|pending|active
 * - city=<city>
 * - category=<category>
 * - search=<query>
 * - limit=1..200 (default 100)
 *
 * Security:
 * - Server-to-server: `x-api-key`, `x-webhook-secret`, `x-dukaango-secret`, or `Authorization: Bearer <key>`
 *   matching REFERRAL_API_KEY, REFERRAL_WEBHOOK_SECRET, VENDOR_FEED_API_KEY, or Admin-generated managed keys.
 * - Or verified Admin Firebase Bearer token.
 * - Or signed-in Agent Firebase Bearer token whose own referralCode matches `referId`.
 * - Strictly isolates results to the requested `referId` and strips private credentials/PII.
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const rawCode = sp.get('referId') || sp.get('referralId') || sp.get('ref') || sp.get('code') || '';
  const referId = normalizeReferralCode(rawCode);

  if (!referId) {
    return jsonWithCors(
      req,
      {
        success: false,
        error: 'Valid referId query parameter is required (e.g. ?referId=REF-SUP884).',
      },
      400
    );
  }

  let authBearerToken: string | undefined;
  let restrictToVendorUid: string | null = null;

  const referralKeyCheck = verifyInboundApiAuth(req);
  const feedKeyCheck = referralKeyCheck.ok ? referralKeyCheck : verifyVendorFeedApiKey(req);

  if (!feedKeyCheck.ok) {
    const adminUser = await verifyAdminRequest(req);
    if (adminUser) {
      authBearerToken = extractBearerToken(req) || undefined;
    } else {
      const token = extractBearerToken(req);
      const signedInUser = token ? await verifyFirebaseIdToken(token) : null;
      if (!signedInUser || !token) {
        return jsonWithCors(
          req,
          {
            success: false,
            error:
              referralKeyCheck.status === 401 || feedKeyCheck.status === 401
                ? 'Unauthorized: provide a valid x-api-key or x-webhook-secret header.'
                : referralKeyCheck.error,
          },
          referralKeyCheck.status === 503 && feedKeyCheck.status === 503 ? 503 : 401
        );
      }

      const [userDoc, senaDoc] = await Promise.all([
        getFirestoreDoc('users', signedInUser.uid, token).catch(() => null),
        getFirestoreDoc('sena_members', signedInUser.uid, token).catch(() => null),
      ]);
      const ownedCodes = new Set(
        [
          normalizeReferralCode(userDoc?.referralCode),
          normalizeReferralCode(userDoc?.businessDetails?.referralCode),
          normalizeReferralCode(senaDoc?.referralCode),
        ].filter(Boolean) as string[]
      );
      const vendorOwnLinkedRef = normalizeReferralCode(
        userDoc?.agentReferralId || userDoc?.referralSync?.referralId
      );

      if (!ownedCodes.has(referId)) {
        if (vendorOwnLinkedRef && vendorOwnLinkedRef === referId) {
          restrictToVendorUid = signedInUser.uid;
        } else {
          return jsonWithCors(
            req,
            {
              success: false,
              error: 'Forbidden: you can only fetch vendors linked to your own Refer ID.',
            },
            403
          );
        }
      }
      authBearerToken = token;
    }
  }

  try {
    const origin = normalizeOrigin(req.nextUrl.origin) || '';

    // 1. Firestore authoritative sources (when accessible via bearer token / public rules)
    const [referredDocs, linkedUsers] = await Promise.all([
      runEqualityQuery('referred_vendors', 'referralId', referId, 200, authBearerToken).catch(() => []),
      runEqualityQuery('users', 'agentReferralId', referId, 200, authBearerToken).catch(() => []),
    ]);

    if (restrictToVendorUid && authBearerToken) {
      const selfUserDoc = await getFirestoreDoc('users', restrictToVendorUid, authBearerToken).catch(
        () => null
      );
      if (selfUserDoc) {
        linkedUsers.push({ ...selfUserDoc, uid: restrictToVendorUid, id: restrictToVendorUid });
      }
    }

    // 2. Persistent disk-backed vendor export feed (survives server restarts)
    const diskFeedDocs = getMergedExportVendors().filter(
      (v) => normalizeReferralCode(v.referralId) === referId
    );

    // 3. Runtime webhook cache
    const runtimeDocs = getRuntimeInboundVendorsByReferral(referId);

    const byVendorId = new Map<string, AgentMyVendorItem>();
    const mergeRecord = (raw: any) => {
      const rec = buildPartnerRecord(raw, referId, origin);
      if (!rec) return;
      if (restrictToVendorUid && rec.vendorId !== restrictToVendorUid) return;
      const existing = byVendorId.get(rec.vendorId);
      if (!existing) {
        byVendorId.set(rec.vendorId, rec);
        return;
      }
      const isNewer = String(rec.lastSyncDate || '') >= String(existing.lastSyncDate || '');
      const base = isNewer ? existing : rec;
      const overlay = isNewer ? rec : existing;
      byVendorId.set(rec.vendorId, {
        ...base,
        ...overlay,
        logo: overlay.logo || base.logo,
        banner: overlay.banner || base.banner,
        productsCount: Math.max(base.productsCount, overlay.productsCount),
      });
    };

    for (const r of runtimeDocs) mergeRecord(r);
    for (const d of diskFeedDocs) mergeRecord(d);
    for (const u of linkedUsers) mergeRecord(u);
    for (const f of referredDocs) mergeRecord(f);

    let vendors = Array.from(byVendorId.values()).sort((a, b) =>
      String(b.lastSyncDate || b.registrationDate).localeCompare(
        String(a.lastSyncDate || a.registrationDate)
      )
    );

    const stats = {
      totalVendors: vendors.length,
      activeVendors: vendors.filter((v) => v.isActive).length,
      verifiedVendors: vendors.filter((v) => v.isVerified).length,
      pendingVendors: vendors.filter((v) => v.verificationStatus === 'Pending').length,
      subscribedVendors: vendors.filter((v) => v.hasSubscription).length,
    };

    const vendorIdFilter = sanitizeString(sp.get('vendorId') || sp.get('externalVendorId') || '', 128);
    if (vendorIdFilter) {
      const match = vendors.find((v) => v.vendorId === vendorIdFilter);
      if (!match) {
        return jsonWithCors(
          req,
          { success: false, error: 'Vendor not found under this Refer ID.' },
          404
        );
      }
      return jsonWithCors(
        req,
        {
          success: true,
          referId,
          referralId: referId,
          vendor: match,
          generatedAt: new Date().toISOString(),
        },
        200
      );
    }

    const statusFilter = sanitizeString(sp.get('status') || 'all', 24).toLowerCase();
    const cityFilter = sanitizeString(sp.get('city') || '', 80).toLowerCase();
    const categoryFilter = sanitizeString(sp.get('category') || '', 80).toLowerCase();
    const searchFilter = sanitizeString(sp.get('search') || sp.get('q') || '', 100).toLowerCase();
    const rawLimit = Number(sp.get('limit') || 100);
    const limitCount = Number.isFinite(rawLimit)
      ? Math.min(Math.max(Math.round(rawLimit), 1), 200)
      : 100;

    if (statusFilter === 'verified') vendors = vendors.filter((v) => v.isVerified);
    else if (statusFilter === 'pending') vendors = vendors.filter((v) => v.verificationStatus === 'Pending');
    else if (statusFilter === 'active') vendors = vendors.filter((v) => v.isActive);

    if (cityFilter) {
      vendors = vendors.filter(
        (v) =>
          v.city.toLowerCase().includes(cityFilter) ||
          v.state.toLowerCase().includes(cityFilter) ||
          v.address.toLowerCase().includes(cityFilter)
      );
    }

    if (categoryFilter && categoryFilter !== 'all') {
      vendors = vendors.filter((v) => v.category.toLowerCase().includes(categoryFilter));
    }

    if (searchFilter) {
      vendors = vendors.filter(
        (v) =>
          v.shopName.toLowerCase().includes(searchFilter) ||
          v.vendorName.toLowerCase().includes(searchFilter) ||
          v.category.toLowerCase().includes(searchFilter) ||
          v.city.toLowerCase().includes(searchFilter) ||
          v.mobile.toLowerCase().includes(searchFilter)
      );
    }

    const totalFiltered = vendors.length;
    const sliced = vendors.slice(0, limitCount);

    return jsonWithCors(
      req,
      {
        success: true,
        referId,
        referralId: referId,
        count: sliced.length,
        total: totalFiltered,
        stats,
        generatedAt: new Date().toISOString(),
        vendors: sliced,
      },
      200
    );
  } catch (err) {
    console.error('GET /api/agent/my-vendors error:', err);
    return jsonWithCors(
      req,
      { success: false, error: 'Failed to load referred vendors.' },
      500
    );
  }
}
