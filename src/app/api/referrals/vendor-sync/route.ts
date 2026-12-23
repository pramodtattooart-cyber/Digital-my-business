import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { extractBearerToken, verifyAdminRequest } from '@/lib/server/firestore-rest';
import {
  DEFAULT_EXTERNAL_WEBSITE_URL,
  findAgentByReferralCode,
  generateUniqueEventId,
  getExternalConnectionConfig,
  normalizeReferralCode,
  recordSyncLog,
  registerKnownAgentIdentity,
  sanitizePhotoUrl,
  sanitizeString,
  upsertReferredVendor,
  verifyInboundApiAuth,
} from '@/lib/server/referral-bridge';
import { lookupJobPortalReferralCode } from '@/lib/server/job-portal-bridge';

export const dynamic = 'force-dynamic';

const vendorSyncSchema = z.object({
  referralId: z.string().min(3).max(40).optional(),
  referralCode: z.string().min(3).max(40).optional(),
  referral_id: z.string().min(3).max(40).optional(),
  externalVendorId: z.string().min(1).max(120).optional(),
  vendor_id: z.string().min(1).max(120).optional(),
  vendorName: z.string().max(150).optional(),
  ownerName: z.string().max(150).optional(),
  vendor_name: z.string().max(150).optional(),
  shopName: z.string().max(200).optional(),
  business_name: z.string().max(200).optional(),
  mobile: z.string().max(30).optional(),
  phone: z.string().max(30).optional(),
  whatsapp: z.string().max(32).optional(),
  email: z.string().max(160).optional(),
  category: z.string().max(120).optional(),
  tagline: z.string().max(200).optional(),
  description: z.string().max(1500).optional(),
  photoUrl: z.string().max(350000).optional(),
  photo_url: z.string().max(350000).optional(),
  logo: z.string().max(350000).optional(),
  banner: z.string().max(350000).optional(),
  address: z.string().max(400).optional(),
  city: z.string().max(100).optional(),
  state: z.string().max(100).optional(),
  pincode: z.string().max(20).optional(),
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional(),
  googleRating: z.number().nullable().optional(),
  googleReviewCount: z.number().nullable().optional(),
  googleMapsUri: z.string().max(500).optional(),
  googlePlaceId: z.string().max(200).optional(),
  gst: z.string().max(40).optional(),
  gstNumber: z.string().max(40).optional(),
  pan: z.string().max(40).optional(),
  panNumber: z.string().max(40).optional(),
  website: z.string().max(200).optional(),
  policies: z
    .object({
      termsAndConditions: z.string().max(4000).optional(),
      privacyPolicy: z.string().max(4000).optional(),
      returnPolicy: z.string().max(4000).optional(),
    })
    .optional(),
  sourceWebsite: z.string().max(200).optional(),
  source_website: z.string().max(200).optional(),
  hasSubscription: z.boolean().optional(),
  subscriptionStatus: z.string().max(60).optional(),
  subscriptionPlan: z.string().max(120).optional(),
  planName: z.string().max(120).optional(),
  subscriptionAmount: z.union([z.number(), z.string()]).optional(),
  paymentStatus: z.string().max(60).optional(),
  subscriptionStartDate: z.string().max(60).optional(),
  subscriptionExpiryDate: z.string().max(60).optional(),
  commission: z.union([z.number(), z.string()]).optional(),
  vendorJoinedStatus: z.enum(['Joined', 'Pending', 'Inactive']).optional(),
  verificationStatus: z.string().max(40).optional(),
  status: z.string().max(40).optional(),
  registrationDate: z.string().max(60).optional(),
  lastUpdatedDate: z.string().max(60).optional(),
  eventId: z.string().max(120).optional(),
  event_id: z.string().max(120).optional(),
});

/**
 * Inbound Vendor Profile Sync API (Dukaango -> JobConnect Pro)
 * POST /api/referrals/vendor-sync
 *
 * Authentication:
 * - Server-side `x-api-key` or `x-webhook-secret` or `Authorization: Bearer dkg_live_...`
 *   matching REFERRAL_API_KEY, REFERRAL_WEBHOOK_SECRET, or Admin-generated API Key.
 * - Or verified Admin Firebase Bearer token (used by Admin Panel Live Integration Test Suite).
 *
 * Enforces:
 * - Referral ID server-side validation (local + JobConnect Pro directory; rejects unknown IDs with 404).
 * - Duplicate vendor prevention via sourceWebsite + externalVendorId.
 * - Event-level idempotency via unique eventId.
 */
export async function POST(req: NextRequest) {
  let adminBearerToken: string | undefined;
  const authCheck = verifyInboundApiAuth(req);
  if (!authCheck.ok) {
    const admin = await verifyAdminRequest(req);
    if (!admin) {
      return NextResponse.json({ success: false, error: authCheck.error }, { status: authCheck.status });
    }
    adminBearerToken = extractBearerToken(req) || undefined;
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = vendorSyncSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        error: 'Invalid vendor sync payload.',
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const referralCode = normalizeReferralCode(
    data.referralId || data.referral_id || data.referralCode || ''
  );
  const externalVendorId = sanitizeString(data.externalVendorId || data.vendor_id, 120);
  const sourceWebsite =
    sanitizeString(data.sourceWebsite || data.source_website || data.website, 200) ||
    DEFAULT_EXTERNAL_WEBSITE_URL;
  const eventId =
    sanitizeString(
      data.eventId || data.event_id || req.headers.get('x-event-id') || '',
      120
    ) || generateUniqueEventId('evt');

  if (!referralCode) {
    return NextResponse.json(
      { success: false, error: 'A valid referralId is required.' },
      { status: 400 }
    );
  }

  if (!externalVendorId) {
    return NextResponse.json(
      { success: false, error: 'A valid externalVendorId is required.' },
      { status: 400 }
    );
  }

  try {
    const connCfg = await getExternalConnectionConfig(adminBearerToken);
    if (!connCfg.enabled) {
      await recordSyncLog(
        {
          eventId,
          direction: 'inbound',
          endpoint: '/api/referrals/vendor-sync',
          eventType: 'vendor_sync',
          sourceWebsite,
          referralId: referralCode,
          externalVendorId,
          status: 'failed',
          httpStatus: 403,
          attempts: 1,
          errorMessage: 'Vendor API integration is currently disabled in Admin Panel.',
          payloadSnapshot: JSON.stringify({ ...data, eventId }),
        },
        adminBearerToken
      );
      return NextResponse.json(
        { success: false, eventId, error: 'Vendor API integration is currently disabled.' },
        { status: 403 }
      );
    }

    let agent = await findAgentByReferralCode(referralCode, adminBearerToken);
    if (!agent) {
      const jpAgent = await lookupJobPortalReferralCode(referralCode).catch(() => null);
      if (jpAgent?.found) {
        agent = {
          agentId: jpAgent.candidateUid || jpAgent.workerDocId || `JP_${jpAgent.referralId}`,
          agentName: jpAgent.agentName,
          referralId: jpAgent.referralId,
          role: jpAgent.role || 'Agent',
          status: 'Active',
          sourceCollection: 'external',
        };
        registerKnownAgentIdentity(agent);
      }
    }

    if (!agent) {
      await recordSyncLog(
        {
          eventId,
          direction: 'inbound',
          endpoint: '/api/referrals/vendor-sync',
          eventType: 'vendor_sync',
          sourceWebsite,
          referralId: referralCode,
          externalVendorId,
          status: 'failed',
          httpStatus: 404,
          attempts: 1,
          errorMessage: `Referral ID ${referralCode} does not exist.`,
          payloadSnapshot: JSON.stringify({ ...data, eventId }),
        },
        adminBearerToken
      );
      return NextResponse.json(
        { success: false, eventId, error: `Invalid referral ID: ${referralCode}` },
        { status: 404 }
      );
    }

    const safePhoto = sanitizePhotoUrl(data.photoUrl || data.photo_url || data.logo);
    const result = await upsertReferredVendor(
      {
        ...data,
        externalVendorId,
        referralId: agent.referralId,
        vendorName: data.vendorName || data.ownerName || data.vendor_name,
        shopName: data.shopName || data.business_name,
        mobile: data.mobile || data.phone,
        photoUrl: safePhoto || undefined,
        logo: safePhoto || sanitizePhotoUrl(data.logo) || undefined,
        gst: data.gst || data.gstNumber,
        pan: data.pan || data.panNumber,
        subscriptionPlan: data.subscriptionPlan || data.planName,
        sourceWebsite,
        subscriptionAmount:
          data.subscriptionAmount !== undefined ? Number(data.subscriptionAmount) : undefined,
        commission: data.commission !== undefined ? Number(data.commission) : undefined,
        lastUpdatedDate: data.lastUpdatedDate || new Date().toISOString(),
        eventId,
      },
      agent,
      { bearerToken: adminBearerToken }
    );

    await recordSyncLog(
      {
        eventId: result.eventId,
        direction: 'inbound',
        endpoint: '/api/referrals/vendor-sync',
        eventType: result.deduplicated
          ? 'vendor_event_deduplicated'
          : result.created
          ? 'vendor_registered'
          : 'vendor_updated',
        sourceWebsite,
        referralId: agent.referralId,
        agentId: agent.agentId,
        externalVendorId,
        status: 'success',
        httpStatus: 200,
        attempts: 1,
        responseSnippet: JSON.stringify({
          id: result.vendor.id,
          created: result.created,
          deduplicated: result.deduplicated,
          eventId: result.eventId,
          verificationStatus: result.vendor.verificationStatus,
          subscriptionStatus: result.vendor.subscriptionStatus,
        }),
      },
      adminBearerToken
    );

    return NextResponse.json(
      {
        success: true,
        created: result.created,
        deduplicated: result.deduplicated,
        eventId: result.eventId,
        id: result.vendor.id,
        externalVendorId: result.vendor.externalVendorId,
        referralId: agent.referralId,
        agentId: agent.agentId,
        agentName: agent.agentName,
        vendor: result.vendor,
        stats: result.stats,
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error('POST /api/referrals/vendor-sync error:', err);
    const isConflict = String(err?.message || '').startsWith('Conflict:');
    await recordSyncLog(
      {
        eventId,
        direction: 'inbound',
        endpoint: '/api/referrals/vendor-sync',
        eventType: 'vendor_sync',
        sourceWebsite,
        referralId: referralCode,
        externalVendorId,
        status: 'failed',
        httpStatus: isConflict ? 409 : 500,
        attempts: 1,
        errorMessage: err?.message || 'Internal server error',
        payloadSnapshot: JSON.stringify({ ...data, eventId }),
      },
      adminBearerToken
    );
    return NextResponse.json(
      {
        success: false,
        eventId,
        error: isConflict ? err.message : 'Failed to synchronize vendor profile.',
      },
      { status: isConflict ? 409 : 500 }
    );
  }
}
