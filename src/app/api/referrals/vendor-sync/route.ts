import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  DEFAULT_EXTERNAL_WEBSITE_URL,
  findAgentByReferralCode,
  getExternalConnectionConfig,
  normalizeReferralCode,
  recordSyncLog,
  sanitizeString,
  upsertReferredVendor,
  verifyInboundWebhookSecret,
} from '@/lib/server/referral-bridge';

export const dynamic = 'force-dynamic';

const vendorSyncSchema = z.object({
  referralId: z.string().min(3).max(40).optional(),
  referralCode: z.string().min(3).max(40).optional(),
  externalVendorId: z.string().min(1).max(120),
  vendorName: z.string().max(150).optional(),
  shopName: z.string().max(200).optional(),
  mobile: z.string().max(30).optional(),
  whatsapp: z.string().max(32).optional(),
  email: z.string().max(160).optional(),
  category: z.string().max(120).optional(),
  tagline: z.string().max(200).optional(),
  description: z.string().max(1500).optional(),
  logo: z.string().max(2048).optional(),
  banner: z.string().max(2048).optional(),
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
  pan: z.string().max(40).optional(),
  website: z.string().max(200).optional(),
  policies: z
    .object({
      termsAndConditions: z.string().max(4000).optional(),
      privacyPolicy: z.string().max(4000).optional(),
      returnPolicy: z.string().max(4000).optional(),
    })
    .optional(),
  sourceWebsite: z.string().max(200).optional(),
  hasSubscription: z.boolean().optional(),
  subscriptionStatus: z.string().max(60).optional(),
  subscriptionPlan: z.string().max(120).optional(),
  subscriptionAmount: z.union([z.number(), z.string()]).optional(),
  paymentStatus: z.string().max(60).optional(),
  subscriptionStartDate: z.string().max(60).optional(),
  subscriptionExpiryDate: z.string().max(60).optional(),
  commission: z.union([z.number(), z.string()]).optional(),
  vendorJoinedStatus: z.enum(['Joined', 'Pending', 'Inactive']).optional(),
  verificationStatus: z.string().max(40).optional(),
  status: z.string().max(40).optional(),
  registrationDate: z.string().max(60).optional(),
});

/**
 * API 2 – Full Vendor Profile Sync
 * POST /api/referrals/vendor-sync
 * Header: x-webhook-secret: SERVER_SIDE_SECRET
 *
 * Receives complete vendor profile / subscription / verification updates from external
 * websites, maps strictly to the verified agent via referralId, prevents duplicates via
 * (sourceWebsite + externalVendorId), and preserves existing non-empty fields & history.
 */
export async function POST(req: NextRequest) {
  const authCheck = verifyInboundWebhookSecret(req);
  if (!authCheck.ok) {
    return NextResponse.json({ success: false, error: authCheck.error }, { status: authCheck.status });
  }

  let body: any;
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
  const referralCode = normalizeReferralCode(data.referralId || data.referralCode || '');
  const sourceWebsite =
    sanitizeString(data.sourceWebsite || data.website, 200) || DEFAULT_EXTERNAL_WEBSITE_URL;

  if (!referralCode) {
    return NextResponse.json(
      { success: false, error: 'A valid referralId is required.' },
      { status: 400 }
    );
  }

  try {
    const connCfg = await getExternalConnectionConfig();
    if (!connCfg.enabled) {
      await recordSyncLog({
        direction: 'inbound',
        endpoint: '/api/referrals/vendor-sync',
        eventType: 'vendor_sync',
        sourceWebsite,
        referralId: referralCode,
        externalVendorId: data.externalVendorId,
        status: 'failed',
        httpStatus: 403,
        attempts: 1,
        errorMessage: 'External referral sync is disabled in Admin Panel.',
        payloadSnapshot: JSON.stringify(data),
      });
      return NextResponse.json(
        { success: false, error: 'External referral sync is currently disabled.' },
        { status: 403 }
      );
    }

    // Authoritative agent lookup: NEVER accept untrusted agentId from external payload
    const agent = await findAgentByReferralCode(referralCode);
    if (!agent) {
      await recordSyncLog({
        direction: 'inbound',
        endpoint: '/api/referrals/vendor-sync',
        eventType: 'vendor_sync',
        sourceWebsite,
        referralId: referralCode,
        externalVendorId: data.externalVendorId,
        status: 'failed',
        httpStatus: 404,
        attempts: 1,
        errorMessage: `Referral ID ${referralCode} does not exist.`,
        payloadSnapshot: JSON.stringify(data),
      });
      return NextResponse.json(
        { success: false, error: `Invalid referral ID: ${referralCode}` },
        { status: 404 }
      );
    }

    const result = await upsertReferredVendor(
      {
        ...data,
        referralId: agent.referralId,
        sourceWebsite,
        subscriptionAmount:
          data.subscriptionAmount !== undefined ? Number(data.subscriptionAmount) : undefined,
        commission: data.commission !== undefined ? Number(data.commission) : undefined,
      },
      agent
    );

    await recordSyncLog({
      direction: 'inbound',
      endpoint: '/api/referrals/vendor-sync',
      eventType: result.created ? 'vendor_registered' : 'vendor_updated',
      sourceWebsite,
      referralId: agent.referralId,
      agentId: agent.agentId,
      externalVendorId: data.externalVendorId,
      status: 'success',
      httpStatus: 200,
      attempts: 1,
      responseSnippet: JSON.stringify({
        id: result.vendor.id,
        created: result.created,
        verificationStatus: result.vendor.verificationStatus,
        subscriptionStatus: result.vendor.subscriptionStatus,
      }),
    });

    return NextResponse.json(
      {
        success: true,
        created: result.created,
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
    await recordSyncLog({
      direction: 'inbound',
      endpoint: '/api/referrals/vendor-sync',
      eventType: 'vendor_sync',
      sourceWebsite,
      referralId: referralCode,
      externalVendorId: data.externalVendorId,
      status: 'failed',
      httpStatus: isConflict ? 409 : 500,
      attempts: 1,
      errorMessage: err?.message || 'Internal server error',
      payloadSnapshot: JSON.stringify(data),
    });
    return NextResponse.json(
      { success: false, error: isConflict ? err.message : 'Failed to synchronize vendor profile.' },
      { status: isConflict ? 409 : 500 }
    );
  }
}
