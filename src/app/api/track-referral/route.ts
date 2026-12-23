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
  verifyInboundApiKey,
} from '@/lib/server/referral-bridge';

export const dynamic = 'force-dynamic';

const trackReferralSchema = z.object({
  // camelCase fields
  referralId: z.string().min(3).max(40).optional(),
  referralCode: z.string().min(3).max(40).optional(),
  code: z.string().min(3).max(40).optional(),
  externalVendorId: z.string().min(1).max(120).optional(),
  vendorName: z.string().max(150).optional(),
  shopName: z.string().max(200).optional(),
  mobile: z.string().max(30).optional(),
  email: z.string().max(160).optional(),
  sourceWebsite: z.string().max(200).optional(),
  website: z.string().max(200).optional(),
  // snake_case aliases (JobConnect Pro compatibility)
  referral_id: z.string().min(3).max(40).optional(),
  vendor_id: z.string().min(1).max(120).optional(),
  vendor_name: z.string().max(150).optional(),
  business_name: z.string().max(200).optional(),
  phone: z.string().max(30).optional(),
  source_website: z.string().max(200).optional(),
  timestamp: z.string().max(60).optional(),
  event: z
    .enum([
      'joined',
      'vendor_joined',
      'verified',
      'vendor_verified',
      'pending',
      'rejected',
      'status_changed',
    ])
    .optional(),
  status: z.string().max(40).optional(),
  verificationStatus: z.string().max(40).optional(),
});

/**
 * API 1 – Referral Tracking
 * POST /api/track-referral
 * Header: x-api-key: SERVER_SIDE_SECRET
 *
 * Accepts both camelCase and snake_case payloads for full JobConnect Pro interoperability.
 */
export async function POST(req: NextRequest) {
  const authCheck = verifyInboundApiKey(req);
  if (!authCheck.ok) {
    return NextResponse.json({ success: false, error: authCheck.error }, { status: authCheck.status });
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = trackReferralSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        error: 'Validation failed.',
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const rawCode = data.referralId || data.referral_id || data.referralCode || data.code || '';
  const referralCode = normalizeReferralCode(rawCode);
  const externalVendorId = sanitizeString(data.externalVendorId || data.vendor_id, 120);
  const sourceWebsite =
    sanitizeString(data.sourceWebsite || data.source_website || data.website, 200) ||
    DEFAULT_EXTERNAL_WEBSITE_URL;

  if (!referralCode) {
    return NextResponse.json(
      { success: false, error: 'A valid referralId (or referral_id) is required.' },
      { status: 400 }
    );
  }

  if (!externalVendorId) {
    return NextResponse.json(
      { success: false, error: 'A valid externalVendorId (or vendor_id) is required.' },
      { status: 400 }
    );
  }

  try {
    const connCfg = await getExternalConnectionConfig();
    if (!connCfg.enabled) {
      await recordSyncLog({
        direction: 'inbound',
        endpoint: '/api/track-referral',
        eventType: data.event || 'track',
        sourceWebsite,
        referralId: referralCode,
        externalVendorId,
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

    const agent = await findAgentByReferralCode(referralCode);
    if (!agent) {
      await recordSyncLog({
        direction: 'inbound',
        endpoint: '/api/track-referral',
        eventType: data.event || 'track',
        sourceWebsite,
        referralId: referralCode,
        externalVendorId,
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

    let verificationStatus = data.verificationStatus || data.status;
    if (!verificationStatus) {
      if (data.event === 'verified' || data.event === 'vendor_verified') {
        verificationStatus = 'Verified';
      } else if (data.event === 'rejected') {
        verificationStatus = 'Rejected';
      } else if (data.event === 'pending') {
        verificationStatus = 'Pending';
      }
    }

    const result = await upsertReferredVendor(
      {
        externalVendorId,
        referralId: agent.referralId,
        vendorName: data.vendorName || data.vendor_name,
        shopName: data.shopName || data.business_name,
        mobile: data.mobile || data.phone,
        email: data.email,
        sourceWebsite,
        website: data.website || sourceWebsite,
        vendorJoinedStatus: 'Joined',
        verificationStatus,
        registrationDate: data.timestamp,
      },
      agent
    );

    await recordSyncLog({
      direction: 'inbound',
      endpoint: '/api/track-referral',
      eventType: data.event || verificationStatus || 'joined',
      sourceWebsite,
      referralId: agent.referralId,
      agentId: agent.agentId,
      externalVendorId,
      status: 'success',
      httpStatus: 200,
      attempts: 1,
      responseSnippet: JSON.stringify({ id: result.vendor.id, created: result.created }),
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
        verificationStatus: result.vendor.verificationStatus,
        vendorJoinedStatus: result.vendor.vendorJoinedStatus,
        stats: result.stats,
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error('POST /api/track-referral error:', err);
    const isConflict = String(err?.message || '').startsWith('Conflict:');
    await recordSyncLog({
      direction: 'inbound',
      endpoint: '/api/track-referral',
      eventType: data.event || 'track',
      sourceWebsite,
      referralId: referralCode,
      externalVendorId,
      status: 'failed',
      httpStatus: isConflict ? 409 : 500,
      attempts: 1,
      errorMessage: err?.message || 'Internal server error',
      payloadSnapshot: JSON.stringify(data),
    });
    return NextResponse.json(
      { success: false, error: isConflict ? err.message : 'Failed to track referral event.' },
      { status: isConflict ? 409 : 500 }
    );
  }
}
