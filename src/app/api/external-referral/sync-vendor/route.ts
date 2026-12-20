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
  DEFAULT_EXTERNAL_WEBSITE_URL,
  dispatchExternalPostWithRetry,
  findAgentByReferralCode,
  getExternalConnectionConfig,
  normalizeReferralCode,
  normalizeSubscriptionStatus,
  normalizeVerificationStatus,
  resolveConfiguredCommission,
  sanitizeString,
  upsertReferredVendor,
} from '@/lib/server/referral-bridge';

export const dynamic = 'force-dynamic';

const syncVendorRequestSchema = z.object({
  externalVendorId: z.string().min(1).max(120),
  referralId: z.string().min(3).max(40),
  agentName: z.string().max(120).optional(),
  agentId: z.string().max(128).optional(),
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
});

/**
 * Authenticated server-side proxy for syncing vendor registration, profile edits,
 * verification changes, and subscription lifecycle events to the Agent Website.
 *
 * Security:
 * - Requires Firebase ID token (owner UID must match externalVendorId OR caller is Admin).
 * - Never exposes x-api-key or x-webhook-secret to the browser.
 * - Dynamically resolves commission from existing plan/bridge configuration.
 */
export async function POST(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!token) {
    return NextResponse.json({ success: false, error: 'Authentication required.' }, { status: 401 });
  }

  const verifiedUser = await verifyFirebaseIdToken(token);
  if (!verifiedUser) {
    return NextResponse.json({ success: false, error: 'Invalid or expired auth token.' }, { status: 401 });
  }

  let rawBody: any;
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

  // Enforce ownership: vendor can only sync their own UID; admins can sync any vendor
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

  try {
    const conn = await getExternalConnectionConfig();
    const sourceWebsite =
      sanitizeString(process.env.EXTERNAL_SOURCE_WEBSITE || conn.websiteUrl, 200) ||
      DEFAULT_EXTERNAL_WEBSITE_URL;

    // Load authoritative vendor record from Firestore `users/{uid}` to fill any unprovided fields
    const userDoc = await getFirestoreDoc('users', input.externalVendorId, token).catch(() => null);
    const biz = userDoc?.businessDetails || {};
    const sub = userDoc?.subscription || {};

    // Subscription payment guard: only mark subscribed when payment is confirmed or active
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

    const commission = await resolveConfiguredCommission(subscriptionPlan, subscriptionAmount);

    const resolveNumeric = (val: unknown): number | null => {
      if (typeof val === 'number' && Number.isFinite(val)) return val;
      if (typeof val === 'string' && val.trim() !== '') {
        const parsedNum = Number(val);
        if (Number.isFinite(parsedNum)) return parsedNum;
      }
      return null;
    };

    const sanitizeMediaUrl = (raw: unknown): string => {
      if (typeof raw !== 'string') return '';
      const trimmed = raw.trim();
      if (!trimmed) return '';
      if (trimmed.startsWith('https://') || trimmed.startsWith('http://') || trimmed.startsWith('/')) {
        return trimmed.slice(0, 2048);
      }
      if (trimmed.startsWith('data:image/') && trimmed.length <= 220000) {
        return trimmed;
      }
      return '';
    };

    const rawPolicies = input.policies || biz.policies || {};
    const vendorPayload = {
      referralId: referralCode,
      externalVendorId: input.externalVendorId,
      vendorName: sanitizeString(
        input.vendorName ?? userDoc?.displayName ?? biz.ownerName,
        150
      ),
      shopName: sanitizeString(input.shopName ?? biz.name, 200),
      mobile: sanitizeString(input.mobile ?? userDoc?.phoneNumber ?? biz.phone, 30),
      whatsapp: sanitizeString(input.whatsapp ?? biz.socialLinks?.whatsapp ?? biz.phone, 32),
      email: sanitizeString(input.email ?? userDoc?.email ?? verifiedUser.email, 160),
      category: sanitizeString(input.category ?? biz.category ?? biz.businessType, 120),
      tagline: sanitizeString(input.tagline ?? biz.tagline, 200),
      description: sanitizeString(input.description ?? biz.description, 1500),
      logo: sanitizeMediaUrl(input.logo ?? biz.logo ?? userDoc?.photoURL),
      banner: sanitizeMediaUrl(input.banner ?? biz.banner),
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
      gst: sanitizeString(input.gst ?? biz.tax?.gstin ?? biz.gstin ?? biz.gst, 40),
      pan: sanitizeString(input.pan ?? biz.tax?.pan ?? biz.pan, 40),
      website: sanitizeString(input.website ?? biz.website ?? sourceWebsite, 200),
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
      registrationDate: sanitizeString(
        input.registrationDate ?? userDoc?.createdAt ?? new Date().toISOString(),
        60
      ),
    };

    // 1. Local Agent upsert (if the agent belongs to this Firebase project)
    let localSynced = false;
    let localAgentName = '';
    const localAgent = await findAgentByReferralCode(referralCode).catch(() => null);
    if (localAgent) {
      await upsertReferredVendor(vendorPayload, localAgent).catch((err) => {
        console.warn('Local referred_vendors upsert skipped:', err?.message);
      });
      localSynced = true;
      localAgentName = localAgent.agentName;
    }

    // 2. Outbound sync to configured External Agent Website (if enabled & distinct host & secrets configured)
    let externalSyncResult: { ok: boolean; status: number; error?: string } | null = null;
    const outboundWebhookSecret = process.env.EXTERNAL_AGENT_WEBHOOK_SECRET?.trim() || '';
    const outboundApiKey = process.env.EXTERNAL_AGENT_API_KEY?.trim() || '';
    const missingEnvVars: string[] = [];
    if (!process.env.EXTERNAL_AGENT_API_BASE_URL?.trim()) {
      missingEnvVars.push('EXTERNAL_AGENT_API_BASE_URL');
    }
    if (!outboundWebhookSecret) {
      missingEnvVars.push('EXTERNAL_AGENT_WEBHOOK_SECRET');
    }
    if (!outboundApiKey) {
      missingEnvVars.push('EXTERNAL_AGENT_API_KEY');
    }
    const currentOrigin = req.nextUrl.origin;

    if (conn.enabled && conn.apiBaseUrl) {
      let targetOrigin = '';
      try {
        targetOrigin = new URL(conn.apiBaseUrl).origin;
      } catch {
        targetOrigin = '';
      }

      const isRemoteHost = Boolean(targetOrigin && targetOrigin !== currentOrigin);
      if (isRemoteHost && outboundWebhookSecret) {
        const resSync = await dispatchExternalPostWithRetry({
          endpointPath: '/api/referrals/vendor-sync',
          headerName: 'x-webhook-secret',
          secretValue: outboundWebhookSecret,
          payload: vendorPayload,
          eventType: input.eventType,
          referralId: referralCode,
          agentId: localAgent?.agentId,
          externalVendorId: input.externalVendorId,
          sourceWebsite,
          apiBaseUrl: conn.apiBaseUrl,
        });
        externalSyncResult = {
          ok: resSync.ok,
          status: resSync.status,
          error: resSync.ok ? undefined : resSync.bodyText,
        };

        // Also send tracking counter event when vendor joined or verification changed
        if (
          outboundApiKey &&
          (input.eventType === 'vendor_joined' ||
            input.eventType === 'vendor_verified' ||
            input.eventType === 'vendor_status_changed')
        ) {
          const trackEvent =
            verificationStatus === 'Verified'
              ? 'verified'
              : input.eventType === 'vendor_joined'
              ? 'joined'
              : 'status_changed';

          await dispatchExternalPostWithRetry({
            endpointPath: '/api/track-referral',
            headerName: 'x-api-key',
            secretValue: outboundApiKey,
            payload: {
              referralId: referralCode,
              externalVendorId: input.externalVendorId,
              event: trackEvent,
              verificationStatus,
              vendorName: vendorPayload.vendorName,
              shopName: vendorPayload.shopName,
              mobile: vendorPayload.mobile,
              email: vendorPayload.email,
              sourceWebsite,
            },
            eventType: `track_${trackEvent}`,
            referralId: referralCode,
            agentId: localAgent?.agentId,
            externalVendorId: input.externalVendorId,
            sourceWebsite,
            apiBaseUrl: conn.apiBaseUrl,
          });
        }
      }
    }

    // 3. Persist sync status & permanent referral fields on the vendor's `users/{uid}` document
    const now = new Date().toISOString();
    const resolvedAgentName =
      localAgentName || sanitizeString(input.agentName, 120) || userDoc?.agentName || '';
    const resolvedAgentId =
      localAgent?.agentId || sanitizeString(input.agentId, 128) || userDoc?.agentId || '';
    const overallStatus =
      externalSyncResult === null
        ? localSynced
          ? 'synced'
          : 'pending_external_config'
        : externalSyncResult.ok
        ? 'synced'
        : 'failed';

    const syncErrorMsg =
      externalSyncResult && !externalSyncResult.ok
        ? externalSyncResult.error || 'External Agent Website API sync failed.'
        : overallStatus === 'pending_external_config'
        ? `External Agent API secrets not set yet (${missingEnvVars.join(', ')}). Referral ID saved on your profile.`
        : '';

    await patchFirestoreDoc(
      'users',
      input.externalVendorId,
      {
        agentReferralId: referralCode,
        agentName: resolvedAgentName,
        agentId: resolvedAgentId,
        referralVerifiedAt: userDoc?.referralVerifiedAt || now,
        referralSyncStatus: overallStatus,
        referralLastSyncAt: now,
        referralSyncError: syncErrorMsg.slice(0, 480),
        referralSync: {
          referralId: referralCode,
          agentName: resolvedAgentName,
          lastEvent: input.eventType,
          lastSyncAt: now,
          status: overallStatus,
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
        success: localSynced || Boolean(externalSyncResult?.ok),
        localSynced,
        externalSynced: Boolean(externalSyncResult?.ok),
        status: overallStatus,
        referralId: referralCode,
        agentName: resolvedAgentName || undefined,
        targetApiBaseUrl: conn.apiBaseUrl,
        missingEnvVars: missingEnvVars.length > 0 ? missingEnvVars : undefined,
        error: syncErrorMsg || undefined,
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error('POST /api/external-referral/sync-vendor error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Vendor synchronization failed.' },
      { status: 500 }
    );
  }
}
