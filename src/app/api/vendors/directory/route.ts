import { NextRequest, NextResponse } from 'next/server';
import {
  extractBearerToken,
  listFirestoreDocs,
  verifyAdminRequest,
} from '@/lib/server/firestore-rest';
import { normalizeReferralCode, sanitizeString } from '@/lib/server/referral-bridge';
import {
  getMergedExportVendors,
  upsertExportVendors,
} from '@/lib/server/vendor-feed-store';

export const dynamic = 'force-dynamic';

/**
 * GET /api/vendors/directory
 * Same-origin read-only public storefront vendor directory for the built-in Job Portal
 * ("Live Vendor Posts" & Partner Shops showcase).
 *
 * Security:
 * - Returns strictly sanitized PublicExportVendor storefront fields (no bank, PAN, GST,
 *   wallet, or private internal fields).
 * - Opportunistically refreshes from Firestore ONLY when the caller is a verified Admin
 *   (or uses the server's live synced vendor-feed store + published catalogues + referral bridge).
 */
export async function GET(req: NextRequest) {
  try {
    // If an Admin opens the Job Portal, opportunistically hydrate the vendor directory
    // from live Firestore `users` + `referred_vendors` so cold starts are immediately populated.
    const bearer = extractBearerToken(req);
    if (bearer) {
      const admin = await verifyAdminRequest(req).catch(() => null);
      if (admin) {
        try {
          const [usersList, refList] = await Promise.all([
            listFirestoreDocs('users', 200, bearer).catch(() => []),
            listFirestoreDocs('referred_vendors', 200, bearer).catch(() => []),
          ]);
          const toUpsert: any[] = [];
          for (const u of usersList) {
            if (!u || typeof u !== 'object') continue;
            const biz = u.businessDetails && typeof u.businessDetails === 'object' ? u.businessDetails : {};
            const hasShop = Boolean(biz.name || biz.ownerName || u.displayName);
            if (!hasShop) continue;
            toUpsert.push({
              ...u,
              vendorId: u.id || u.uid,
              shopName: biz.name || u.displayName || '',
              vendorName: biz.ownerName || u.displayName || biz.name || '',
            });
          }
          for (const rv of refList) {
            if (!rv || typeof rv !== 'object') continue;
            toUpsert.push({
              ...rv,
              vendorId: rv.externalVendorId || rv.id,
            });
          }
          if (toUpsert.length > 0) {
            upsertExportVendors(toUpsert);
          }
        } catch {
          // Non-fatal: continue with existing merged vendor feed cache
        }
      }
    }

    const sp = req.nextUrl.searchParams;
    const rawRef = sp.get('referralId') || sp.get('ref') || '';
    const refFilter = rawRef ? normalizeReferralCode(rawRef) : '';
    const cityFilter = sanitizeString(sp.get('city') || '', 80).toLowerCase();
    const categoryFilter = sanitizeString(sp.get('category') || '', 80).toLowerCase();
    const searchFilter = sanitizeString(sp.get('search') || sp.get('q') || '', 120).toLowerCase();
    const statusFilter = sanitizeString(sp.get('status') || '', 30).toLowerCase();
    const includeInactive = sp.get('includeInactive') === 'true';

    const limitParam = Number(sp.get('limit') || 100);
    const limit = Number.isFinite(limitParam) ? Math.min(200, Math.max(1, Math.round(limitParam))) : 100;

    let vendors = getMergedExportVendors();

    if (!includeInactive) {
      vendors = vendors.filter((v) => v.isActive);
    }
    if (refFilter) {
      vendors = vendors.filter((v) => v.referralId === refFilter);
    }
    if (cityFilter) {
      vendors = vendors.filter((v) => v.city.toLowerCase().includes(cityFilter));
    }
    if (categoryFilter && categoryFilter !== 'all') {
      vendors = vendors.filter((v) => v.category.toLowerCase().includes(categoryFilter));
    }
    if (statusFilter === 'verified') {
      vendors = vendors.filter((v) => v.verificationStatus === 'Verified');
    } else if (statusFilter === 'pending') {
      vendors = vendors.filter((v) => v.verificationStatus === 'Pending');
    } else if (statusFilter === 'subscribed') {
      vendors = vendors.filter((v) => ['active', 'subscribed', 'paid'].includes(v.subscriptionStatus));
    }
    if (searchFilter) {
      vendors = vendors.filter((v) =>
        [
          v.shopName,
          v.vendorName,
          v.category,
          v.city,
          v.state,
          v.address,
          v.referralId,
          v.agentName,
          v.mobile,
        ]
          .filter(Boolean)
          .some((field) => field.toLowerCase().includes(searchFilter))
      );
    }

    const total = vendors.length;
    const sliced = vendors.slice(0, limit);

    return NextResponse.json(
      {
        success: true,
        total,
        count: sliced.length,
        fetchedAt: new Date().toISOString(),
        vendors: sliced,
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  } catch (err: any) {
    console.error('GET /api/vendors/directory error:', err);
    return NextResponse.json(
      { success: false, error: 'Failed to load vendor directory.', vendors: [] },
      { status: 500 }
    );
  }
}
