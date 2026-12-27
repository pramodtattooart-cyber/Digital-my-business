import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  extractBearerToken,
  getFirestoreDoc,
  patchFirestoreDoc,
  verifyAdminRequest,
  verifyFirebaseIdToken,
} from '@/lib/server/firestore-rest';
import {
  DEFAULT_EXTERNAL_API_BASE_URL,
  DEFAULT_EXTERNAL_WEBSITE_URL,
  JOB_PORTAL_API_BASE_URL,
  dispatchExternalPostWithRetry,
  findAgentByReferralCode,
  generateUniqueEventId,
  getExternalConnectionConfig,
  normalizeReferralCode,
  normalizeSubscriptionStatus,
  normalizeVerificationStatus,
  recordSyncLog,
  resolveConfiguredCommission,
  sanitizePhotoUrl,
  sanitizeString,
  upsertReferredVendor,
} from '@/lib/server/referral-bridge';
import {
  buildJobPortalTrackPayload,
  buildJobPortalVendorSyncPayload,
  lookupJobPortalReferralCode,
  syncVendorToJobPortalDirect,
  type JobPortalVendorInput,
} from '@/lib/server/job-portal-bridge';
import { upsertExportVendors } from '@/lib/server/vendor-feed-store';
import {
  dispatchAgentWebhookEvent,
  type AgentWebhookEvent,
} from '@/lib/server/agent-webhook-store';

export const dynamic = 'force-dynamic';

const syncVendorRequestSchema = z.object({
  externalVendorId: z.string().min(1).max(120),
  referralId: z.string().min(3).max(40),
  agentName: z.string().max(120).optional(),
  agentId: z.string().max(128).optional(),
  eventId: z.string().max(120).optional(),
  eventType: z
    .enum([
      'vendor_joined',
      'vendor_verified',
      'vendor_status_changed',
      'subscription_updated',
      'profile_updated',
    ])
    .default('profile_updated'),
  vendorName: z.string().max(150).optional(),
  shopName: z.string().max(200).optional(),
  mobile: z.string().max(30).optional(),
  whatsapp: z.string().max(32).optional(),
  email: z.string().max(160).optional(),
  category: z.string().max(120).optional(),
  tagline: z.string().max(200).optional(),
  description: z.string().max(1500).optional(),
  photoUrl: z.string().max(350000).optional(),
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
  pan: z.string().max(40).optional(),
  website: z.string().max(200).optional(),
  policies: z
    .object({
      termsAndConditions: z.string().max(4000).optional(),
      privacyPolicy: z.string().max(4000).optional(),
      returnPolicy: z.string().max(4000).optional(),
    })
    .optional(),
  socialLinks: z
    .object({
      whatsapp: z.string().max(100).optional(),
      instagram: z.string().max(300).optional(),
      facebook: z.string().max(300).optional(),
      youtube: z.string().max(300).optional(),
    })
    .optional(),
  kycStatus: z.string().max(40).optional(),
  ownerName: z.string().max(150).optional(),
  hasSubscription: z.boolean().optional(),
  subscriptionStatus: z.string().max(60).optional(),
  subscriptionPlan: z.string().max(120).optional(),
  subscriptionAmount: z.number().min(0).optional(),
  paymentStatus: z.string().max(60).optional(),
  subscriptionStartDate: z.string().max(60).optional(),
  subscriptionExpiryDate: z.string().max(60).optional(),
  verificationStatus: z.string().max(40).optional(),
  status: z.string().max(40).optional(),
  registrationDate: z.string().max(60).optional(),
  lastUpdatedDate: z.string().max(60).optional(),
});

export async function POST(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!token) {
    return NextResponse.json({ success: false, error: 'Authentication required.' }, { status: 401 });
  }

  const verifiedUser = await verifyFirebaseIdToken(token);
  if (!verifiedUser) {
    return NextResponse.json({ success: false, error: 'Invalid or expired auth token.' }, { status: 401 });
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = syncVendorRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        error: 'Invalid sync payload.',
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const input = parsed.data;

  if (verifiedUser.uid !== input.externalVendorId) {
    const adminUser = await verifyAdminRequest(req);
    if (!adminUser) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: you can only synchronize your own vendor profile.' },
        { status: 403 }
      );
    }
  }

  const referralCode = normalizeReferralCode(input.referralId);
  if (!referralCode) {
    return NextResponse.json({ success: false, error: 'Invalid referral ID format.' }, { status: 400 });
  }

  const eventId = sanitizeString(input.eventId, 120) || generateUniqueEventId('evt');
  const now = new Date().toISOString();

  try {
    const conn = await getExternalConnectionConfig(token);
    const sourceWebsite =
      sanitizeString(process.env.EXTERNAL_SOURCE_WEBSITE || conn.websiteUrl, 200) ||
      DEFAULT_EXTERNAL_WEBSITE_URL;

    const userDoc = await getFirestoreDoc('users', input.externalVendorId, token).catch(() => null);
    const biz = userDoc?.businessDetails || {};
    const sub = userDoc?.subscription || {};

    const rawSubStatus =
      input.subscriptionStatus ??
      sub.status ??
      (input.hasSubscription ? 'subscribed' : 'without_subscription');
    const normalizedSubStatus =
      normalizeSubscriptionStatus(rawSubStatus, input.hasSubscription) || 'without_subscription';
    const paymentStatus = sanitizeString(
      input.paymentStatus ?? sub.paymentStatus ?? (normalizedSubStatus === 'subscribed' ? 'paid' : 'unpaid'),
      60
    );
    const isPaidActive =
      normalizedSubStatus === 'subscribed' &&
      paymentStatus.toLowerCase() !== 'pending' &&
      paymentStatus.toLowerCase() !== 'failed';

    const effectiveSubStatus =
      normalizedSubStatus === 'subscribed' && !isPaidActive
        ? 'without_subscription'
        : normalizedSubStatus;

    const subscriptionPlan = sanitizeString(
      input.subscriptionPlan ?? sub.planName ?? (isPaidActive ? 'Pro' : 'Free'),
      120
    );
    const subscriptionAmount =
      input.subscriptionAmount !== undefined
        ? input.subscriptionAmount
        : Number(sub.amount || 0);

    const verificationStatus =
      normalizeVerificationStatus(
        input.verificationStatus ?? input.status ?? biz.verificationStatus ?? biz.accountStatus
      ) || 'Pending';

    const commission = await resolveConfiguredCommission(subscriptionPlan, subscriptionAmount, token);

    const resolveNumeric = (val: unknown): number | null => {
      if (typeof val === 'number' && Number.isFinite(val)) return val;
      if (typeof val === 'string' && val.trim() !== '') {
        const parsedNum = Number(val);
        if (Number.isFinite(parsedNum)) return parsedNum;
      }
      return null;
    };

    const rawPolicies = input.policies || biz.policies || {};
    const rawSocial = input.socialLinks || biz.socialLinks || {};
    const resolvedOwnerName = sanitizeString(
      input.ownerName ?? input.vendorName ?? biz.ownerName ?? userDoc?.displayName,
      150
    );
    const resolvedPhotoUrl = sanitizePhotoUrl(
      input.photoUrl ?? input.logo ?? biz.logo ?? userDoc?.photoURL
    );
    const resolvedRegistrationDate = sanitizeString(
      input.registrationDate ?? userDoc?.createdAt ?? now,
      60
    );
    const resolvedLastUpdatedDate = sanitizeString(input.lastUpdatedDate ?? now, 60);

    const vendorPayload = {
      referralId: referralCode,
      externalVendorId: input.externalVendorId,
      vendorName: resolvedOwnerName,
      ownerName: resolvedOwnerName,
      shopName: sanitizeString(input.shopName ?? biz.name, 200),
      mobile: sanitizeString(input.mobile ?? userDoc?.phoneNumber ?? biz.phone, 30),
      whatsapp: sanitizeString(input.whatsapp ?? rawSocial.whatsapp ?? biz.onlineRadar?.whatsappNumber ?? biz.phone, 32),
      email: sanitizeString(input.email ?? userDoc?.email ?? verifiedUser.email, 160),
      category: sanitizeString(input.category ?? biz.category ?? biz.businessType, 120),
      tagline: sanitizeString(input.tagline ?? biz.tagline, 200),
      description: sanitizeString(input.description ?? biz.description, 1500),
      photoUrl: resolvedPhotoUrl,
      logo: resolvedPhotoUrl,
      banner: sanitizePhotoUrl(input.banner ?? biz.banner),
      address: sanitizeString(input.address ?? biz.address, 400),
      city: sanitizeString(input.city ?? biz.city, 100),
      state: sanitizeString(input.state ?? biz.state, 100),
      pincode: sanitizeString(input.pincode ?? biz.pincode, 20),
      latitude: resolveNumeric(input.latitude ?? biz.latitude ?? biz.googleLocation?.lat),
      longitude: resolveNumeric(input.longitude ?? biz.longitude ?? biz.googleLocation?.lng),
      googleRating: resolveNumeric(input.googleRating ?? biz.googleRating),
      googleReviewCount: resolveNumeric(input.googleReviewCount ?? biz.googleReviewCount),
      googleMapsUri: sanitizeString(input.googleMapsUri ?? biz.googleMapsUri, 500),
      googlePlaceId: sanitizeString(input.googlePlaceId ?? biz.googlePlaceId, 200),
      gst: sanitizeString(input.gst ?? biz.registrationNumber ?? biz.tax?.gstin ?? biz.gstin ?? biz.gst, 40),
      pan: sanitizeString(input.pan ?? biz.tax?.pan ?? biz.pan, 40),
      kycStatus: sanitizeString(input.kycStatus ?? biz.kyc?.status ?? 'REQUIRED', 40),
      website: sanitizeString(input.website ?? biz.website ?? sourceWebsite, 200),
      socialLinks: {
        whatsapp: sanitizeString(rawSocial.whatsapp ?? biz.onlineRadar?.whatsappNumber ?? '', 100),
        instagram: sanitizeString(rawSocial.instagram ?? biz.instagramUsername ?? '', 300),
        facebook: sanitizeString(rawSocial.facebook ?? '', 300),
        youtube: sanitizeString(rawSocial.youtube ?? biz.youtubeVideoUrl ?? '', 300),
      },
      policies: {
        termsAndConditions: sanitizeString(rawPolicies.termsAndConditions, 4000),
        privacyPolicy: sanitizeString(rawPolicies.privacyPolicy, 4000),
        returnPolicy: sanitizeString(rawPolicies.returnPolicy, 4000),
      },
      sourceWebsite,
      hasSubscription: isPaidActive,
      subscriptionStatus: effectiveSubStatus,
      subscriptionPlan,
      subscriptionAmount,
      paymentStatus,
      subscriptionStartDate: sanitizeString(
        input.subscriptionStartDate ?? sub.startDate ?? '',
        60
      ),
      subscriptionExpiryDate: sanitizeString(
        input.subscriptionExpiryDate ?? sub.expiryDate ?? '',
        60
      ),
      status: verificationStatus,
      verificationStatus,
      vendorJoinedStatus: 'Joined' as const,
      commission,
      registrationDate: resolvedRegistrationDate,
      lastUpdatedDate: resolvedLastUpdatedDate,
      eventId,
    };

    const [localAgent, jobPortalAgent] = await Promise.all([
      findAgentByReferralCode(referralCode, token).catch(() => null),
      lookupJobPortalReferralCode(referralCode).catch(() => null),
    ]);

    const effectiveAgent = localAgent
      ? localAgent
      : jobPortalAgent?.found
      ? {
          agentId: jobPortalAgent.candidateUid,
          agentName: jobPortalAgent.agentName,
          referralId: jobPortalAgent.referralId,
          role: jobPortalAgent.role || 'Job Portal Agent',
          status: 'Active',
          sourceCollection: 'external' as const,
        }
      : {
          agentId: sanitizeString(input.agentId, 128) || `EXT_${referralCode}`,
          agentName: sanitizeString(input.agentName, 120) || `Agent (${referralCode})`,
          referralId: referralCode,
          role: 'External Agent',
          status: 'Active',
          sourceCollection: 'external' as const,
        };

    const isCallerAdmin = Boolean(await verifyAdminRequest(req).catch(() => null));
    const localReferredPayload = isCallerAdmin
      ? vendorPayload
      : {
          ...vendorPayload,
          commission: 0,
          verificationStatus: 'Pending',
          status: 'Pending',
        };

    let localSynced = false;
    let localAgentName = effectiveAgent.agentName;
    await upsertReferredVendor(localReferredPayload, effectiveAgent, {
      bearerToken: token,
      allowReassign: true,
    })
      .then(() => {
        localSynced = true;
      })
      .catch((err) => {
        const msg = String(err?.message || '');
        if (!msg.includes('(403)') && !msg.includes('PERMISSION_DENIED')) {
          console.warn('referred_vendors upsert skipped:', msg.slice(0, 160));
        }
      });

    // Immediately publish sanitized storefront record to live Vendor Export Feed & built-in Job Portal directory
    let builtInPortalSynced = false;
    try {
      upsertExportVendors([
        {
          ...localReferredPayload,
          vendorId: input.externalVendorId,
          agentName: effectiveAgent.agentName,
        },
      ]);
      builtInPortalSynced = true;
    } catch {
      // Non-fatal cache update
    }

    // Non-blocking outbound webhook dispatch to configured Agent Website
    const webhookEvent: AgentWebhookEvent =
      input.eventType === 'vendor_joined'
        ? 'vendor.created'
        : input.eventType === 'vendor_verified'
          ? 'vendor.verified'
          : input.eventType === 'subscription_updated'
            ? 'vendor.subscription_updated'
            : 'vendor.profile_updated';
    void dispatchAgentWebhookEvent({
      event: webhookEvent,
      vendor: {
        ...localReferredPayload,
        vendorId: input.externalVendorId,
        agentName: effectiveAgent.agentName,
      },
      eventId,
    }).catch(() => {});

    let externalSyncResult: { ok: boolean; status: number; channel?: string; error?: string } | null =
      null;
    const outboundWebhookSecret =
      process.env.EXTERNAL_AGENT_WEBHOOK_SECRET?.trim() ||
      process.env.EXTERNAL_AGENT_API_KEY?.trim() ||
      process.env.REFERRAL_WEBHOOK_SECRET?.trim() ||
      process.env.REFERRAL_API_KEY?.trim() ||
      '';
    const outboundApiKey =
      process.env.EXTERNAL_AGENT_API_KEY?.trim() ||
      process.env.REFERRAL_API_KEY?.trim() ||
      outboundWebhookSecret;

    const missingEnvVars: string[] = [];
    if (!outboundWebhookSecret) {
      missingEnvVars.push('EXTERNAL_AGENT_WEBHOOK_SECRET');
    }

    const jpInput: JobPortalVendorInput = {
      referralId: effectiveAgent.referralId,
      externalVendorId: input.externalVendorId,
      vendorName: vendorPayload.vendorName || vendorPayload.shopName,
      ownerName: vendorPayload.ownerName || vendorPayload.vendorName,
      shopName: vendorPayload.shopName || vendorPayload.vendorName,
      mobile: vendorPayload.mobile,
      whatsapp: vendorPayload.whatsapp,
      email: vendorPayload.email,
      category: vendorPayload.category || 'MyBusiness Vendor',
      tagline: vendorPayload.tagline,
      description: vendorPayload.description,
      address: vendorPayload.address,
      city: vendorPayload.city,
      state: vendorPayload.state,
      pincode: vendorPayload.pincode,
      website: vendorPayload.website || sourceWebsite,
      sourceWebsite,
      photoUrl: vendorPayload.photoUrl.startsWith('http') ? vendorPayload.photoUrl : '',
      logo: vendorPayload.logo.startsWith('http') ? vendorPayload.logo : '',
      gst: vendorPayload.gst,
      pan: vendorPayload.pan,
      hasSubscription: vendorPayload.hasSubscription,
      subscriptionStatus: vendorPayload.subscriptionStatus,
      subscriptionPlan: vendorPayload.subscriptionPlan,
      subscriptionAmount: vendorPayload.subscriptionAmount,
      paymentStatus: vendorPayload.paymentStatus,
      subscriptionStartDate: vendorPayload.subscriptionStartDate,
      subscriptionExpiryDate: vendorPayload.subscriptionExpiryDate,
      verificationStatus: vendorPayload.verificationStatus,
      status: vendorPayload.status,
      commission: Math.min(1000, Number(vendorPayload.commission || 250)),
      registrationDate: vendorPayload.registrationDate,
      lastUpdatedDate: vendorPayload.lastUpdatedDate,
      eventId,
    };

    const jpVendorPayload = buildJobPortalVendorSyncPayload(jpInput);

    if (!conn.enabled) {
      await recordSyncLog(
        {
          eventId,
          direction: 'outbound',
          endpoint: '/api/referrals/vendor-sync',
          eventType: input.eventType,
          sourceWebsite,
          targetUrl: conn.apiBaseUrl || DEFAULT_EXTERNAL_API_BASE_URL,
          referralId: effectiveAgent.referralId,
          agentId: effectiveAgent.agentId,
          externalVendorId: input.externalVendorId,
          status: 'pending',
          httpStatus: 0,
          attempts: 0,
          errorMessage: 'External Website Sync is disabled in Admin Panel. Enable Sync and retry.',
          payloadSnapshot: JSON.stringify(jpVendorPayload),
        },
        token
      ).catch(() => {});
    } else if (!outboundWebhookSecret) {
      if (!missingEnvVars.includes('EXTERNAL_AGENT_WEBHOOK_SECRET')) {
        missingEnvVars.push('EXTERNAL_AGENT_WEBHOOK_SECRET');
      }
      await recordSyncLog(
        {
          eventId,
          direction: 'outbound',
          endpoint: '/api/referrals/vendor-sync',
          eventType: input.eventType,
          sourceWebsite,
          targetUrl: `firestore://dukaango-ogv4x/vendors`,
          referralId: effectiveAgent.referralId,
          agentId: effectiveAgent.agentId,
          externalVendorId: input.externalVendorId,
          status: 'pending',
          httpStatus: 0,
          attempts: 0,
          errorMessage:
            'EXTERNAL_AGENT_WEBHOOK_SECRET is not configured in server environment. Add the secret from JobConnect Pro Admin → Website Referral Bridge in AI Studio Secrets, then retry sync.',
          payloadSnapshot: JSON.stringify(jpVendorPayload),
        },
        token
      ).catch(() => {});
    } else {
      const currentOrigin = req.nextUrl.origin;
      const candidateBaseUrls = Array.from(
        new Set(
          [conn.apiBaseUrl, DEFAULT_EXTERNAL_API_BASE_URL, JOB_PORTAL_API_BASE_URL]
            .map((u) => String(u || '').trim())
            .filter(Boolean)
        )
      );

      // 1. Primary: Official JobConnect Pro Vendor Profile Sync API
      // Headers: Content-Type: application/json, x-webhook-secret: <EXTERNAL_AGENT_WEBHOOK_SECRET>
      let httpErrorText = '';
      let httpLastStatus = 0;

      for (const baseUrl of candidateBaseUrls) {
        let targetOrigin = '';
        try {
          targetOrigin = new URL(baseUrl).origin;
        } catch {
          continue;
        }
        if (!targetOrigin || targetOrigin === currentOrigin) continue;

        const resSync = await dispatchExternalPostWithRetry({
          endpointPath: '/api/referrals/vendor-sync',
          headerName: 'x-webhook-secret',
          secretValue: outboundWebhookSecret,
          payload: jpVendorPayload,
          eventType: input.eventType,
          eventId,
          referralId: effectiveAgent.referralId,
          agentId: effectiveAgent.agentId,
          externalVendorId: input.externalVendorId,
          sourceWebsite,
          apiBaseUrl: baseUrl,
          maxAttempts: 2,
          bearerToken: token,
        });

        httpLastStatus = resSync.status;
        if (resSync.ok) {
          externalSyncResult = {
            ok: true,
            status: resSync.status,
            channel: 'job-portal-http-api',
          };
          break;
        }
        httpErrorText = resSync.bodyText || `HTTP ${resSync.status}`;
      }

      // 2. Automatic Fallback: Direct JobConnect Pro Firestore Bridge (works even when preview URL returns 302)
      if (!externalSyncResult?.ok) {
        const directRes = await syncVendorToJobPortalDirect(
          jpInput,
          outboundWebhookSecret,
          jobPortalAgent
        );
        if (directRes.ok) {
          externalSyncResult = {
            ok: true,
            status: directRes.status,
            channel: 'job-portal-direct-firestore',
          };
          if (directRes.agent?.agentName) localAgentName = directRes.agent.agentName;
          await recordSyncLog(
            {
              eventId,
              direction: 'outbound',
              endpoint: 'job-portal-firestore/vendors+workers',
              eventType: input.eventType,
              sourceWebsite,
              targetUrl: `firestore://dukaango-ogv4x/vendors/${directRes.vendorDocId || ''}`,
              referralId: effectiveAgent.referralId,
              agentId: directRes.agent?.workerDocId || effectiveAgent.agentId,
              externalVendorId: input.externalVendorId,
              status: 'success',
              httpStatus: directRes.status || 200,
              attempts: 1,
              responseSnippet: JSON.stringify({
                vendorDocId: directRes.vendorDocId,
                workerSynced: directRes.workerSynced,
                agentName: directRes.agent?.agentName,
                eventId,
              }),
            },
            token
          ).catch(() => {});
        } else {
          const failureReason =
            directRes.error || httpErrorText || 'External Job Portal sync failed.';
          externalSyncResult = {
            ok: false,
            status: directRes.status || httpLastStatus,
            channel: 'dual-channel',
            error: failureReason,
          };
          await recordSyncLog(
            {
              eventId,
              direction: 'outbound',
              endpoint: 'job-portal-firestore/vendors+workers',
              eventType: input.eventType,
              sourceWebsite,
              targetUrl: `firestore://dukaango-ogv4x/vendors`,
              referralId: effectiveAgent.referralId,
              agentId: effectiveAgent.agentId,
              externalVendorId: input.externalVendorId,
              status: 'failed',
              httpStatus: directRes.status || httpLastStatus || 0,
              attempts: 2,
              errorMessage: failureReason,
              payloadSnapshot: JSON.stringify(jpVendorPayload),
            },
            token
          ).catch(() => {});
        }
      }

      // Optional event tracking webhook if EXTERNAL_AGENT_API_KEY is separately configured
      if (
        outboundApiKey &&
        externalSyncResult?.channel === 'job-portal-http-api' &&
        (input.eventType === 'vendor_joined' ||
          input.eventType === 'vendor_verified' ||
          input.eventType === 'vendor_status_changed')
      ) {
        const trackEvent: 'joined' | 'verified' | 'status_changed' =
          input.eventType === 'vendor_verified'
            ? 'verified'
            : input.eventType === 'vendor_status_changed'
            ? 'status_changed'
            : 'joined';
        const jpTrackPayload = buildJobPortalTrackPayload(jpInput, trackEvent);
        await dispatchExternalPostWithRetry({
          endpointPath: '/api/track-referral',
          headerName: 'x-api-key',
          secretValue: outboundApiKey,
          payload: jpTrackPayload,
          eventType: `track_${trackEvent}`,
          eventId: `${eventId}_trk`,
          referralId: effectiveAgent.referralId,
          agentId: effectiveAgent.agentId,
          externalVendorId: input.externalVendorId,
          sourceWebsite,
          apiBaseUrl: conn.apiBaseUrl || DEFAULT_EXTERNAL_API_BASE_URL,
          maxAttempts: 1,
          bearerToken: token,
        }).catch(() => {});
      }
    }

    const resolvedAgentName =
      localAgentName || sanitizeString(input.agentName, 120) || userDoc?.agentName || '';
    const resolvedAgentId =
      effectiveAgent.agentId || sanitizeString(input.agentId, 128) || userDoc?.agentId || '';
    const externalSynced = Boolean(externalSyncResult?.ok);
    const overallStatus: 'synced' | 'failed' | 'pending' = externalSynced
      ? 'synced'
      : externalSyncResult && !externalSyncResult.ok
      ? 'failed'
      : 'pending';

    const syncErrorMsg = externalSynced
      ? ''
      : externalSyncResult?.error
      ? externalSyncResult.error
      : !conn.enabled
      ? 'External sync is disabled in Admin Panel. Vendor saved safely in Dukaango and queued as Pending.'
      : missingEnvVars.length > 0
      ? 'Saved safely in Dukaango (Pending JobConnect Pro Sync). Configure EXTERNAL_AGENT_WEBHOOK_SECRET in AI Studio Secrets to deliver live.'
      : 'Pending delivery to JobConnect Pro.';

    await patchFirestoreDoc(
      'users',
      input.externalVendorId,
      {
        agentReferralId: effectiveAgent.referralId,
        agentName: resolvedAgentName,
        agentId: resolvedAgentId,
        referralVerifiedAt: userDoc?.referralVerifiedAt || now,
        referralSyncStatus: overallStatus,
        referralLastSyncAt: now,
        referralSyncError: syncErrorMsg.slice(0, 480),
        referralSync: {
          referralId: effectiveAgent.referralId,
          agentName: resolvedAgentName,
          lastEvent: input.eventType,
          lastEventId: eventId,
          lastSyncAt: now,
          status: overallStatus,
          channel: externalSynced
            ? externalSyncResult!.channel
            : builtInPortalSynced
            ? 'local-queued'
            : 'local',
          lastError: syncErrorMsg || null,
        },
      },
      true,
      token
    ).catch((err) => {
      console.error('Could not update vendor referralSync metadata:', err);
    });

    return NextResponse.json(
      {
        success: localSynced || builtInPortalSynced || externalSynced,
        eventId,
        localSynced,
        builtInPortalSynced,
        externalSynced,
        missingEnvVars: missingEnvVars.length > 0 ? missingEnvVars : undefined,
        channel: externalSynced
          ? externalSyncResult!.channel
          : builtInPortalSynced
          ? 'local-queued'
          : localSynced
          ? 'local'
          : 'none',
        status: overallStatus,
        referralId: effectiveAgent.referralId,
        agentId: resolvedAgentId || undefined,
        agentName: resolvedAgentName || undefined,
        targetApiBaseUrl: conn.apiBaseUrl,
        error: syncErrorMsg || undefined,
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error('POST /api/external-referral/sync-vendor error:', err);
    return NextResponse.json(
      { success: false, eventId, error: err?.message || 'Vendor synchronization failed.' },
      { status: 500 }
    );
  }
}
