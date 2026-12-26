import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  extractBearerToken,
  patchFirestoreDoc,
  verifyFirebaseIdToken,
} from '@/lib/server/firestore-rest';
import {
  buildJobPortalTrackPayload,
  buildJobPortalVendorSyncPayload,
  lookupJobPortalReferralCode,
  syncVendorToJobPortalDirect,
} from '@/lib/server/job-portal-bridge';
import {
  DEFAULT_EXTERNAL_API_BASE_URL,
  DEFAULT_EXTERNAL_WEBSITE_URL,
  JOB_PORTAL_API_BASE_URL,
  dispatchExternalPostWithRetry,
  findAgentByReferralCode,
  getExternalConnectionConfig,
  normalizeReferralCode,
  recordSyncLog,
  resolveConfiguredCommission,
  sanitizeString,
  upsertReferredVendor,
} from '@/lib/server/referral-bridge';
import { upsertExportVendors } from '@/lib/server/vendor-feed-store';

export const dynamic = 'force-dynamic';

const homepageConnectSchema = z.object({
  referralId: z.string().min(3, 'Enter a valid Agent Referral ID.').max(40),
  vendorName: z.string().min(2, 'Enter vendor owner name.').max(150),
  shopName: z.string().max(200).optional(),
  mobile: z
    .string()
    .max(30)
    .optional(),
  email: z.string().max(160).optional(),
  category: z.string().max(120).optional(),
  address: z.string().max(400).optional(),
  city: z.string().max(100).optional(),
  state: z.string().max(100).optional(),
  pincode: z.string().max(20).optional(),
  photoUrl: z.string().max(2048).optional(),
  gst: z.string().max(40).optional(),
  pan: z.string().max(40).optional(),
  externalVendorId: z.string().max(120).optional(),
});

/**
 * Homepage quick-connect endpoint for linking a vendor to a Job Portal Agent Referral ID.
 * - Verifies the Referral ID strictly against local agents or the Job Portal live registry.
 * - Immediately syncs vendor details to the Agent's Job Portal dashboard (Direct Firestore
 *   bridge with HTTP REST fallback).
 * - If the visitor is signed in, also indexes in local Firestore (`referred_vendors` + `users/{uid}`).
 */
export async function POST(req: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = homepageConnectSchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstFieldErr = Object.values(parsed.error.flatten().fieldErrors).flat()[0];
    return NextResponse.json(
      {
        success: false,
        error: firstFieldErr || 'Please check your referral details.',
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const referralCode = normalizeReferralCode(data.referralId);
  if (!referralCode) {
    return NextResponse.json(
      { success: false, error: 'Enter a valid Agent Referral ID (e.g. REF-SUP884).' },
      { status: 400 }
    );
  }

  try {
    const token = extractBearerToken(req) || undefined;
    const verifiedUser = token ? await verifyFirebaseIdToken(token).catch(() => null) : null;
    const conn = await getExternalConnectionConfig(token);
    const sourceWebsite =
      sanitizeString(process.env.EXTERNAL_SOURCE_WEBSITE || conn.websiteUrl, 200) ||
      DEFAULT_EXTERNAL_WEBSITE_URL;

    // 1. Authoritatively verify Agent Referral ID
    const localAgent = verifiedUser
      ? await findAgentByReferralCode(referralCode, token).catch(() => null)
      : null;
    const jobPortalAgent = await lookupJobPortalReferralCode(referralCode).catch(() => null);

    if (!localAgent && !jobPortalAgent) {
      return NextResponse.json(
        {
          success: false,
          error: `Agent Referral ID "${referralCode}" was not found on Job Portal. Please verify the ID with your agent.`,
        },
        { status: 404 }
      );
    }

    const resolvedAgentName = jobPortalAgent?.agentName || localAgent?.agentName || `Agent (${referralCode})`;
    const resolvedAgentId = jobPortalAgent?.agentId || localAgent?.agentId || `JP_${referralCode}`;

    const cleanMobileDigits = String(data.mobile || '').replace(/\D/g, '').slice(-10);
    const externalVendorId = verifiedUser
      ? verifiedUser.uid
      : sanitizeString(data.externalVendorId, 120) || `HP_${cleanMobileDigits || Date.now()}`;
    const vendorName = sanitizeString(data.vendorName, 150);
    const shopName = sanitizeString(data.shopName, 200) || vendorName;
    const commission = await resolveConfiguredCommission('Free', 0, token);
    const nowIso = new Date().toISOString();

    const syncInput = {
      referralId: referralCode,
      externalVendorId,
      vendorName,
      ownerName: vendorName,
      shopName,
      mobile: sanitizeString(data.mobile, 30),
      whatsapp: sanitizeString(data.mobile, 32),
      email: sanitizeString(data.email || verifiedUser?.email || '', 160),
      category: sanitizeString(data.category, 120) || 'Retail / Local Business',
      address: sanitizeString(data.address, 400),
      city: sanitizeString(data.city, 100),
      state: sanitizeString(data.state, 100),
      pincode: sanitizeString(data.pincode, 20),
      photoUrl: sanitizeString(data.photoUrl, 2048),
      logo: sanitizeString(data.photoUrl, 2048),
      gst: sanitizeString(data.gst, 40),
      pan: sanitizeString(data.pan, 40),
      website: sourceWebsite,
      sourceWebsite,
      hasSubscription: false,
      subscriptionStatus: 'without_subscription',
      subscriptionPlan: 'Free',
      subscriptionAmount: 0,
      verificationStatus: 'Pending',
      status: 'Pending',
      commission,
      registrationDate: nowIso,
      lastUpdatedDate: nowIso,
    };

    // Immediately add vendor to the live Vendor Directory & Export Feed store
    let builtInPortalSynced = false;
    try {
      upsertExportVendors([
        {
          ...syncInput,
          vendorId: externalVendorId,
          agentName: resolvedAgentName,
        },
      ]);
      builtInPortalSynced = true;
    } catch {
      // Non-fatal
    }

    // 2. Push to Job Portal Agent Dashboard (HTTP POST /api/referrals/vendor-sync -> Direct Firestore Bridge fallback)
    const webhookSecret =
      process.env.EXTERNAL_AGENT_WEBHOOK_SECRET?.trim() ||
      process.env.EXTERNAL_AGENT_API_KEY?.trim() ||
      process.env.REFERRAL_WEBHOOK_SECRET?.trim() ||
      process.env.REFERRAL_API_KEY?.trim() ||
      '';
    const apiKey =
      process.env.EXTERNAL_AGENT_API_KEY?.trim() || process.env.REFERRAL_API_KEY?.trim() || '';

    let jobPortalSynced = false;
    let syncMethod = 'verified_only';
    let syncError = '';

    const missingWebhookSecret = !webhookSecret;
    const jpPayload = buildJobPortalVendorSyncPayload(syncInput);

    if (!conn.enabled) {
      syncError = 'External Website Sync is disabled in Admin Panel.';
    } else if (missingWebhookSecret) {
      syncError =
        'EXTERNAL_AGENT_WEBHOOK_SECRET is not configured in server environment. Saved safely locally as Pending; add the secret from JobConnect Pro Admin → Website Referral Bridge to push live.';
    } else {
      const candidateBaseUrls = Array.from(
        new Set(
          [conn.apiBaseUrl, DEFAULT_EXTERNAL_API_BASE_URL, JOB_PORTAL_API_BASE_URL]
            .map((u) => String(u || '').trim())
            .filter(Boolean)
        )
      );

      for (const baseUrl of candidateBaseUrls) {
        const httpRes = await dispatchExternalPostWithRetry({
          endpointPath: '/api/referrals/vendor-sync',
          headerName: 'x-webhook-secret',
          secretValue: webhookSecret,
          payload: jpPayload,
          eventType: 'homepage_vendor_joined',
          referralId: referralCode,
          agentId: resolvedAgentId,
          externalVendorId,
          sourceWebsite,
          apiBaseUrl: baseUrl,
          maxAttempts: 2,
        });
        if (httpRes.ok) {
          jobPortalSynced = true;
          syncMethod = 'job_portal_http';
          syncError = '';
          if (apiKey) {
            await dispatchExternalPostWithRetry({
              endpointPath: '/api/track-referral',
              headerName: 'x-api-key',
              secretValue: apiKey,
              payload: buildJobPortalTrackPayload(syncInput, 'joined'),
              eventType: 'track_joined',
              referralId: referralCode,
              agentId: resolvedAgentId,
              externalVendorId,
              sourceWebsite,
              apiBaseUrl: baseUrl,
              maxAttempts: 1,
            }).catch(() => {});
          }
          break;
        }
        syncError = httpRes.bodyText || `HTTP ${httpRes.status} sync to Job Portal failed.`;
      }

      if (!jobPortalSynced && jobPortalAgent) {
        const directRes = await syncVendorToJobPortalDirect(syncInput, webhookSecret, jobPortalAgent);
        if (directRes.ok) {
          jobPortalSynced = true;
          syncMethod = 'job_portal_firestore';
          syncError = '';
        } else if (directRes.error) {
          syncError = directRes.error;
        }
      }
    }

    const overallStatus: 'synced' | 'pending' | 'failed' = jobPortalSynced
      ? 'synced'
      : missingWebhookSecret || !conn.enabled
      ? 'pending'
      : 'failed';

    // 3. Index in local Firestore when visitor is authenticated
    let localSynced = false;
    if (verifiedUser && token) {
      const effectiveAgent = localAgent || {
        agentId: resolvedAgentId,
        agentName: resolvedAgentName,
        referralId: referralCode,
        role: jobPortalAgent?.role || 'Job Portal Agent',
        status: 'Active',
        sourceCollection: 'external' as const,
      };

      await upsertReferredVendor(
        {
          ...syncInput,
          commission: 0,
          verificationStatus: 'Pending',
          status: 'Pending',
        },
        effectiveAgent,
        {
          bearerToken: token,
          allowReassign: true,
        }
      )
        .then(() => {
          localSynced = true;
        })
        .catch(() => {});

      await patchFirestoreDoc(
        'users',
        verifiedUser.uid,
        {
          agentReferralId: referralCode,
          agentName: resolvedAgentName,
          agentId: resolvedAgentId,
          referralVerifiedAt: nowIso,
          referralSyncStatus: overallStatus,
          referralLastSyncAt: nowIso,
          referralSyncError: syncError.slice(0, 480),
        },
        true,
        token
      ).catch(() => {});
    }

    await recordSyncLog(
      {
        direction: 'outbound',
        endpoint:
          syncMethod === 'job_portal_firestore'
            ? 'firestore:dukaango-ogv4x/vendors'
            : '/api/referrals/vendor-sync',
        eventType: 'homepage_connect',
        sourceWebsite,
        referralId: referralCode,
        agentId: resolvedAgentId,
        externalVendorId,
        status: jobPortalSynced ? 'success' : missingWebhookSecret || !conn.enabled ? 'pending' : 'failed',
        httpStatus: jobPortalSynced ? 200 : 0,
        attempts: missingWebhookSecret || !conn.enabled ? 0 : 1,
        errorMessage: jobPortalSynced ? undefined : syncError,
        payloadSnapshot: jobPortalSynced ? undefined : JSON.stringify(jpPayload),
      },
      token || undefined
    ).catch(() => {});

    return NextResponse.json(
      {
        success: true,
        status: overallStatus,
        referralId: referralCode,
        agentId: resolvedAgentId,
        agentName: resolvedAgentName,
        externalVendorId,
        jobPortalSynced,
        externalSynced: jobPortalSynced,
        builtInPortalSynced,
        localSynced,
        missingWebhookSecret,
        syncMethod: jobPortalSynced ? syncMethod : builtInPortalSynced ? 'local_queued' : syncMethod,
        error: jobPortalSynced ? undefined : syncError,
        message: jobPortalSynced
          ? `Vendor "${shopName}" synced live to JobConnect Pro (Agent ${resolvedAgentName} • ${referralCode}).`
          : `Vendor "${shopName}" linked to ${resolvedAgentName} (${referralCode}) and saved safely as Pending. ${syncError}`,
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error('POST /api/external-referral/homepage-connect error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to connect referral ID.' },
      { status: 500 }
    );
  }
}
