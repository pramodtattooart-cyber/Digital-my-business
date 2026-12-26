import { NextRequest, NextResponse } from 'next/server';
import {
  extractBearerToken,
  getFirestoreDoc,
  listFirestoreDocs,
  runEqualityQuery,
  verifyAdminRequest,
  verifyFirebaseIdToken,
} from '@/lib/server/firestore-rest';
import {
  AGENT_DASHBOARD_PORTAL_URL,
  getRuntimeAllInboundVendors,
  getRuntimeInboundVendorsByReferral,
  normalizeReferralCode,
  sanitizePhotoUrl,
  sanitizeString,
  verifyInboundApiAuth,
} from '@/lib/server/referral-bridge';
import { computeAgentReferralStats, type ReferredVendorRecord } from '@/lib/referral-types';
import { getMergedExportVendors, normalizeOrigin } from '@/lib/server/vendor-feed-store';

export const dynamic = 'force-dynamic';

const ALLOWED_JOB_PORTAL_ORIGINS = new Set([
  'https://jobconnect-pro.ai.studio',
  'https://ais-pre-6tw4f3thasmq275huwygg6-251363069032.asia-southeast1.run.app',
  'https://proshahouse.com',
  'https://www.proshahouse.com',
]);

function getAllowedCorsOrigins(): Set<string> {
  const out = new Set<string>(ALLOWED_JOB_PORTAL_ORIGINS);
  for (const raw of String(process.env.EXTERNAL_ALLOWED_ORIGINS || '').split(',')) {
    const clean = normalizeOrigin(raw);
    if (clean) out.add(clean);
  }
  return out;
}

function buildCorsHeaders(req: NextRequest): Record<string, string> {
  const origin = req.headers.get('origin') || '';
  if (origin && getAllowedCorsOrigins().has(origin)) {
    return {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-api-key, x-webhook-secret, x-dukaango-secret',
      Vary: 'Origin',
    };
  }
  return {};
}

function jsonWithCors(req: NextRequest, body: any, status: number) {
  return NextResponse.json(body, { status, headers: buildCorsHeaders(req) });
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: buildCorsHeaders(req) });
}

/**
 * Inbound Pull API for the Agent Dashboard & JobConnect Pro Portal
 *
 * GET /api/referrals/vendors?referralId=REF-XXXX
 * GET /api/referrals/vendors?referralId=REF-XXXX&vendorId=<externalVendorId>
 *
 * Security & Agent Data Isolation:
 * - Requires a valid server-side API key (`x-api-key`, `x-webhook-secret`, or managed `Bearer dkg_live_...`),
 *   OR a verified Admin Firebase Bearer token,
 *   OR a verified signed-in Agent Firebase Bearer token whose own `referralCode` strictly matches `referralId`.
 * - Strictly isolates results to the requested `referralId` — never leaks another agent's private vendors.
 */
export async function GET(req: NextRequest) {
  const rawCode =
    req.nextUrl.searchParams.get('referralId') ||
    req.nextUrl.searchParams.get('ref') ||
    req.nextUrl.searchParams.get('code') ||
    '';

  const isAllQuery = rawCode.trim().toUpperCase() === 'ALL';
  const referralId = isAllQuery ? 'ALL' : normalizeReferralCode(rawCode);
  if (!referralId) {
    return jsonWithCors(
      req,
      { success: false, error: 'Valid referralId query parameter is required (e.g. ?referralId=REF-SUP884).' },
      400
    );
  }

  let authBearerToken: string | undefined;
  let restrictToVendorUid: string | null = null;
  const apiKeyCheck = verifyInboundApiAuth(req);
  if (!apiKeyCheck.ok) {
    const adminUser = await verifyAdminRequest(req);
    if (adminUser) {
      authBearerToken = extractBearerToken(req) || undefined;
    } else {
      if (isAllQuery) {
        return jsonWithCors(
          req,
          { success: false, error: 'Forbidden: only admins can list all referral IDs.' },
          403
        );
      }
      const token = extractBearerToken(req);
      const signedInUser = token ? await verifyFirebaseIdToken(token) : null;
      if (!signedInUser || !token) {
        return jsonWithCors(req, { success: false, error: apiKeyCheck.error }, apiKeyCheck.status);
      }

      // Verify signed-in user actually owns this referralId as an Agent, OR entered it on their own vendor profile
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

      if (!ownedCodes.has(referralId)) {
        if (vendorOwnLinkedRef && vendorOwnLinkedRef === referralId) {
          // Strict data isolation: a vendor can ONLY see their own linked profile under this agent's Refer ID
          restrictToVendorUid = signedInUser.uid;
        } else {
          return jsonWithCors(
            req,
            { success: false, error: 'Forbidden: you can only view vendors linked to your own Referral ID.' },
            403
          );
        }
      }
      authBearerToken = token;
    }
  } else if (isAllQuery) {
    return jsonWithCors(
      req,
      { success: false, error: 'Specify a specific referralId when authenticating with an API key.' },
      400
    );
  }

  const vendorIdFilter = sanitizeString(
    req.nextUrl.searchParams.get('vendorId') || req.nextUrl.searchParams.get('externalVendorId') || '',
    128
  );

  try {
    // 1. Primary source: Firestore referred_vendors indexed by referralId (or all for verified Admin)
    const referredDocs = isAllQuery
      ? ((await listFirestoreDocs('referred_vendors', 250, authBearerToken).catch(
          () => []
        )) as ReferredVendorRecord[])
      : ((await runEqualityQuery(
          'referred_vendors',
          'referralId',
          referralId,
          200,
          authBearerToken
        ).catch(() => [])) as ReferredVendorRecord[]);

    // 2. Runtime inbound webhook cache + persistent disk export feed (survives restarts)
    const runtimeDocs = isAllQuery
      ? getRuntimeAllInboundVendors()
      : getRuntimeInboundVendorsByReferral(referralId);
    const diskFeedDocs = getMergedExportVendors().filter(
      (v) => isAllQuery || normalizeReferralCode(v.referralId) === referralId
    );

    // 3. Secondary merge: users linked with agentReferralId (ensures zero gaps even if referred_vendors doc is missing)
    const linkedUsers = isAllQuery
      ? (await listFirestoreDocs('users', 250, authBearerToken).catch(() => [])).filter((u) =>
          Boolean(normalizeReferralCode(u?.agentReferralId || u?.referralSync?.referralId))
        )
      : await runEqualityQuery(
          'users',
          'agentReferralId',
          referralId,
          200,
          authBearerToken
        ).catch(() => []);

    // If vendor is viewing their own linked record, also ensure their own user doc is included directly
    if (restrictToVendorUid && authBearerToken) {
      const selfUserDoc = await getFirestoreDoc('users', restrictToVendorUid, authBearerToken).catch(
        () => null
      );
      if (selfUserDoc) {
        linkedUsers.push({ ...selfUserDoc, uid: restrictToVendorUid, id: restrictToVendorUid });
      }
    }

    const byVendorId = new Map<string, ReferredVendorRecord>();

    // First populate persistent disk feed & runtime docs, then overlay fresher Firestore docs
    for (const d of diskFeedDocs) {
      const refCode = normalizeReferralCode(d.referralId);
      if (!d.vendorId || !refCode) continue;
      byVendorId.set(d.vendorId, {
        id: d.vendorId,
        externalVendorId: d.vendorId,
        referralId: refCode,
        agentId: `EXT_${refCode}`,
        agentName: d.agentName || `Agent (${refCode})`,
        vendorName: d.vendorName,
        shopName: d.shopName,
        mobile: d.mobile,
        whatsapp: d.whatsapp,
        email: '',
        category: d.category,
        tagline: d.tagline,
        description: d.description,
        photoUrl: d.logo,
        logo: d.logo,
        banner: d.banner,
        address: d.address,
        city: d.city,
        state: d.state,
        pincode: d.pincode,
        website: d.website,
        googleRating: d.googleRating,
        googleReviewCount: d.googleReviewCount,
        googleMapsUri: d.googleMapsUri,
        hasSubscription: d.subscriptionStatus === 'subscribed',
        subscriptionStatus: d.subscriptionStatus,
        subscriptionPlan: d.subscriptionPlan,
        subscriptionAmount: 0,
        commission: 0,
        vendorJoinedStatus: d.isActive ? 'Joined' : 'Inactive',
        verificationStatus: d.verificationStatus,
        sourceWebsite: d.website,
        registrationDate: d.createdAt,
        lastUpdatedDate: d.updatedAt,
        lastSyncDate: d.updatedAt,
      });
    }

    for (const rec of runtimeDocs) {
      const key = String(rec.externalVendorId || rec.id);
      if (key) byVendorId.set(key, rec);
    }

    for (const rec of referredDocs) {
      const key = String(rec.externalVendorId || rec.id);
      if (!key) continue;
      const existing = byVendorId.get(key);
      if (
        !existing ||
        String(rec.lastSyncDate || rec.lastUpdatedDate || '') >=
          String(existing.lastSyncDate || existing.lastUpdatedDate || '')
      ) {
        byVendorId.set(key, {
          ...rec,
          photoUrl: rec.photoUrl || rec.logo || '',
          lastUpdatedDate: rec.lastUpdatedDate || rec.lastSyncDate || rec.registrationDate,
        });
      }
    }

    for (const u of linkedUsers) {
      const uid = String(u.uid || u.id || '');
      const userRefCode =
        normalizeReferralCode(u.agentReferralId || u.referralSync?.referralId) ||
        (isAllQuery ? '' : referralId);
      if (!uid || !userRefCode || byVendorId.has(uid)) continue;
      const biz = u.businessDetails || {};
      const sub = u.subscription || {};
      const resolvedPhoto = sanitizePhotoUrl(biz.logo || u.photoURL || '');
      const isDisabled =
        u.isDisabled === true ||
        u.status === 'suspended' ||
        u.status === 'disabled' ||
        biz.accountStatus === 'DISABLED' ||
        biz.accountStatus === 'SUSPENDED';
      const fallbackRecord: ReferredVendorRecord = {
        id: uid,
        externalVendorId: uid,
        referralId: userRefCode,
        agentId: String(u.agentId || `EXT_${userRefCode}`),
        agentName: String(u.agentName || u.referralSync?.agentName || `Agent (${userRefCode})`),
        vendorName: sanitizeString(biz.ownerName || u.displayName || '', 150),
        shopName: sanitizeString(biz.name || '', 200),
        mobile: sanitizeString(biz.phone || u.phoneNumber || '', 30),
        whatsapp: sanitizeString(biz.socialLinks?.whatsapp || biz.onlineRadar?.whatsappNumber || biz.phone || '', 32),
        email: sanitizeString(biz.email || u.email || '', 160),
        category: sanitizeString(biz.category || biz.businessType || '', 120),
        tagline: sanitizeString(biz.tagline || '', 200),
        description: sanitizeString(biz.description || '', 1500),
        photoUrl: resolvedPhoto,
        logo: resolvedPhoto,
        banner: sanitizePhotoUrl(biz.banner || ''),
        address: sanitizeString(biz.address || '', 400),
        city: sanitizeString(biz.city || '', 100),
        state: sanitizeString(biz.state || '', 100),
        pincode: sanitizeString(biz.pincode || '', 20),
        gst: sanitizeString(biz.registrationNumber || biz.tax?.gstin || biz.gstin || '', 40),
        pan: sanitizeString(biz.tax?.pan || biz.pan || '', 40),
        website: sanitizeString(biz.onlineRadar?.websiteUrl || biz.website || '', 200),
        googleRating: typeof biz.googleRating === 'number' ? biz.googleRating : null,
        googleReviewCount: typeof biz.googleReviewCount === 'number' ? biz.googleReviewCount : null,
        googleMapsUri: sanitizeString(biz.googleMapsUri || biz.googleMapsEmbed || '', 500),
        googlePlaceId: sanitizeString(biz.googlePlaceId || '', 200),
        hasSubscription: sub.status === 'ACTIVE' || sub.status === 'subscribed',
        subscriptionStatus: String(sub.status || 'without_subscription').toLowerCase(),
        subscriptionPlan: String(sub.planName || 'Free'),
        subscriptionAmount: Number(sub.amount || 0),
        commission: 0,
        vendorJoinedStatus: isDisabled ? 'Inactive' : 'Joined',
        verificationStatus:
          biz.kyc?.status === 'APPROVED' || biz.verificationStatus === 'Verified'
            ? 'Verified'
            : biz.kyc?.status === 'REJECTED' || biz.verificationStatus === 'Rejected'
            ? 'Rejected'
            : 'Pending',
        sourceWebsite: String(biz.website || ''),
        registrationDate: String(u.referralVerifiedAt || u.createdAt || new Date().toISOString()),
        lastUpdatedDate: String(u.referralLastSyncAt || u.updatedAt || new Date().toISOString()),
        lastSyncDate: String(u.referralLastSyncAt || u.updatedAt || new Date().toISOString()),
      };
      byVendorId.set(uid, fallbackRecord);
    }

    let vendors = Array.from(byVendorId.values())
      .filter((v) => isAllQuery || normalizeReferralCode(v.referralId) === referralId)
      .filter((v) => (!restrictToVendorUid ? true : v.externalVendorId === restrictToVendorUid || v.id === restrictToVendorUid))
      .sort((a, b) =>
        String(b.lastSyncDate || b.lastUpdatedDate || b.registrationDate || '').localeCompare(
          String(a.lastSyncDate || a.lastUpdatedDate || a.registrationDate || '')
        )
      );

    if (vendorIdFilter) {
      vendors = vendors.filter(
        (v) => v.externalVendorId === vendorIdFilter || v.id === vendorIdFilter
      );
      if (vendors.length === 0) {
        return jsonWithCors(
          req,
          { success: false, error: 'Vendor not found under this referral ID.' },
          404
        );
      }
      return jsonWithCors(
        req,
        {
          success: true,
          referralId,
          agentDashboardPortal: AGENT_DASHBOARD_PORTAL_URL,
          vendor: vendors[0],
        },
        200
      );
    }

    const stats = computeAgentReferralStats(vendors);

    return jsonWithCors(
      req,
      {
        success: true,
        referralId,
        agentDashboardPortal: AGENT_DASHBOARD_PORTAL_URL,
        count: vendors.length,
        stats,
        vendors,
      },
      200
    );
  } catch (err: any) {
    console.error('GET /api/referrals/vendors error:', err);
    return jsonWithCors(
      req,
      { success: false, error: 'Failed to load referred vendors.' },
      500
    );
  }
}
