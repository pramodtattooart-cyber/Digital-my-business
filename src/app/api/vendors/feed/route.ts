import { NextRequest, NextResponse } from 'next/server';
import {
  extractBearerToken,
  listFirestoreDocs,
  verifyAdminRequest,
} from '@/lib/server/firestore-rest';
import {
  buildVendorFeedCorsHeaders,
  getMergedExportVendors,
  upsertExportVendors,
  verifyVendorFeedApiKey,
} from '@/lib/server/vendor-feed-store';
import {
  normalizeReferralCode,
  sanitizeString,
  verifyInboundApiAuth,
} from '@/lib/server/referral-bridge';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function jsonWithCors(req: NextRequest, body: any, status: number) {
  return NextResponse.json(body, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      ...buildVendorFeedCorsHeaders(req),
    },
  });
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: buildVendorFeedCorsHeaders(req),
  });
}

/**
 * External Vendor Data Feed API
 *
 * GET /api/vendors/feed
 * Query params (all optional):
 * - vendorId=<id>        -> returns single vendor object
 * - referralId=REF-XXXX  -> filter vendors linked to a Referral ID (aliases: referId, ref, code)
 * - city=<city>          -> filter by city (case-insensitive substring)
 * - category=<category>  -> filter by category (case-insensitive substring)
 * - search=<text>        -> search shopName, vendorName, city, category, description
 * - status=verified|pending|active|all -> filter by verification/active status
 * - limit=1..200         -> max vendors returned (default 50)
 *
 * Authentication:
 * - x-api-key: <VENDOR_SOURCE_API_KEY | VENDOR_FEED_API_KEY | REFERRAL_API_KEY>
 *   (or Authorization: Bearer dkg_vfeed_... / managed referral API key)
 * - OR verified Admin session (for live testing inside Admin Panel)
 */
export async function GET(req: NextRequest) {
  let isAdminTester = false;
  const feedKeyCheck = verifyVendorFeedApiKey(req);
  const apiCheck = feedKeyCheck.ok ? feedKeyCheck : verifyInboundApiAuth(req);

  if (!apiCheck.ok) {
    const admin = await verifyAdminRequest(req);
    if (!admin) {
      return jsonWithCors(
        req,
        {
          success: false,
          error: feedKeyCheck.error || apiCheck.error || 'Unauthorized',
        },
        feedKeyCheck.status === 503 && apiCheck.status === 503 ? 503 : feedKeyCheck.status
      );
    }
    isAdminTester = true;
  }

  try {
    // If Admin calls live test with a Firebase ID token, also refresh store directly from Firestore
    if (isAdminTester) {
      const token = extractBearerToken(req);
      if (token && !token.startsWith('dkg_')) {
        const [usersDocs, referredDocs] = await Promise.all([
          listFirestoreDocs('users', 250, token).catch(() => []),
          listFirestoreDocs('referred_vendors', 250, token).catch(() => []),
        ]);
        const combined = [...usersDocs, ...referredDocs];
        if (combined.length > 0) {
          upsertExportVendors(combined);
        }
      }
    }

    const searchParams = req.nextUrl.searchParams;
    const vendorIdFilter = sanitizeString(searchParams.get('vendorId') || '', 128);
    const rawReferralId =
      searchParams.get('referralId') ||
      searchParams.get('referId') ||
      searchParams.get('ref') ||
      searchParams.get('code') ||
      '';
    const referralIdFilter = rawReferralId ? normalizeReferralCode(rawReferralId) : null;
    const cityFilter = sanitizeString(searchParams.get('city') || '', 80).toLowerCase();
    const categoryFilter = sanitizeString(searchParams.get('category') || '', 80).toLowerCase();
    const searchFilter = sanitizeString(searchParams.get('search') || searchParams.get('q') || '', 100).toLowerCase();
    const statusFilter = sanitizeString(searchParams.get('status') || 'all', 24).toLowerCase();
    const rawLimit = Number(searchParams.get('limit') || 50);
    const limitCount = Number.isFinite(rawLimit)
      ? Math.min(Math.max(Math.round(rawLimit), 1), 200)
      : 50;

    let vendors = getMergedExportVendors();

    if (vendorIdFilter) {
      const match = vendors.find((v) => v.vendorId === vendorIdFilter);
      if (!match) {
        return jsonWithCors(
          req,
          { success: false, error: 'Vendor not found.' },
          404
        );
      }
      return jsonWithCors(
        req,
        {
          success: true,
          vendor: match,
          generatedAt: new Date().toISOString(),
        },
        200
      );
    }

    if (rawReferralId && !referralIdFilter) {
      return jsonWithCors(
        req,
        { success: false, error: 'Invalid referralId format.' },
        400
      );
    }

    if (referralIdFilter) {
      vendors = vendors.filter((v) => normalizeReferralCode(v.referralId) === referralIdFilter);
    }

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

    if (statusFilter === 'verified') {
      vendors = vendors.filter((v) => v.isVerified);
    } else if (statusFilter === 'pending') {
      vendors = vendors.filter((v) => v.verificationStatus === 'Pending');
    } else if (statusFilter === 'active') {
      vendors = vendors.filter((v) => v.isActive);
    }

    if (searchFilter) {
      vendors = vendors.filter(
        (v) =>
          v.shopName.toLowerCase().includes(searchFilter) ||
          v.vendorName.toLowerCase().includes(searchFilter) ||
          v.category.toLowerCase().includes(searchFilter) ||
          v.city.toLowerCase().includes(searchFilter) ||
          v.description.toLowerCase().includes(searchFilter) ||
          v.referralId.toLowerCase().includes(searchFilter)
      );
    }

    const totalMatched = vendors.length;
    const sliced = vendors.slice(0, limitCount);

    return jsonWithCors(
      req,
      {
        success: true,
        count: sliced.length,
        total: totalMatched,
        generatedAt: new Date().toISOString(),
        filters: {
          referralId: referralIdFilter || null,
          city: cityFilter || null,
          category: categoryFilter || null,
          status: statusFilter,
          limit: limitCount,
        },
        vendors: sliced,
      },
      200
    );
  } catch (err: any) {
    console.error('GET /api/vendors/feed error:', err);
    return jsonWithCors(
      req,
      { success: false, error: 'Failed to load vendor feed.' },
      500
    );
  }
}
