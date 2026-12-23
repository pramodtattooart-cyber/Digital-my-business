import { NextRequest, NextResponse } from 'next/server';
import {
  extractBearerToken,
  listFirestoreDocs,
  patchFirestoreDoc,
  verifyAdminRequest,
} from '@/lib/server/firestore-rest';
import {
  buildJobPortalVendorSyncPayload,
  lookupJobPortalReferralCode,
  syncVendorToJobPortalDirect,
  type JobPortalVendorInput,
} from '@/lib/server/job-portal-bridge';
import {
  DEFAULT_EXTERNAL_API_BASE_URL,
  DEFAULT_EXTERNAL_WEBSITE_URL,
  JOB_PORTAL_API_BASE_URL,
  dispatchExternalPostWithRetry,
  generateUniqueEventId,
  getExternalConnectionConfig,
  normalizeReferralCode,
  recordSyncLog,
  sanitizePhotoUrl,
  sanitizeString,
} from '@/lib/server/referral-bridge';

export const dynamic = 'force-dynamic';

/**
 * Admin-only 1-Click Bulk Synchronization:
 * Pushes ALL referral-linked vendors from Dukaango (`referred_vendors` + `users.agentReferralId`)
 * directly into the Job Portal (`Pramodtattoostudio-` / `dukaango-ogv4x` -> `vendors` & `workers/{uid}/referred_vendors`)
 * so every vendor with an Agent Refer ID appears in the Agent's My Vendor Network on JobConnect Pro.
 */
export async function POST(req: NextRequest) {
  const admin = await verifyAdminRequest(req);
  if (!admin) {
    return NextResponse.json(
      { success: false, error: 'Admin authentication required.' },
      { status: 403 }
    );
  }

  const token = extractBearerToken(req) || undefined;
  const webhookSecret =
    process.env.EXTERNAL_AGENT_WEBHOOK_SECRET?.trim() ||
    process.env.EXTERNAL_AGENT_API_KEY?.trim() ||
    process.env.REFERRAL_WEBHOOK_SECRET?.trim() ||
    process.env.REFERRAL_API_KEY?.trim() ||
    '';

  if (!webhookSecret || webhookSecret.length < 12) {
    return NextResponse.json(
      {
        success: false,
        missingWebhookSecret: true,
        error:
          'EXTERNAL_AGENT_WEBHOOK_SECRET is not set on this server. Add the Webhook Secret from JobConnect Pro Admin → Website Referral Bridge into AI Studio Settings → Secrets, then click Sync All again.',
      },
      { status: 503 }
    );
  }

  try {
    const conn = await getExternalConnectionConfig(token);
    const sourceWebsite =
      sanitizeString(process.env.EXTERNAL_SOURCE_WEBSITE || conn.websiteUrl, 200) ||
      DEFAULT_EXTERNAL_WEBSITE_URL;

    const [referredDocs, userDocs] = await Promise.all([
      listFirestoreDocs('referred_vendors', 250, token).catch(() => []),
      listFirestoreDocs('users', 250, token).catch(() => []),
    ]);

    const vendorMap = new Map<string, JobPortalVendorInput>();

    for (const r of referredDocs) {
      const code = normalizeReferralCode(r.referralId);
      const extId = sanitizeString(r.externalVendorId || r.id, 120);
      if (!code || !extId) continue;
      vendorMap.set(extId, {
        referralId: code,
        externalVendorId: extId,
        vendorName: sanitizeString(r.vendorName || r.shopName, 120),
        ownerName: sanitizeString(r.vendorName || r.shopName, 120),
        shopName: sanitizeString(r.shopName || r.vendorName, 150),
        mobile: sanitizeString(r.mobile, 30),
        email: sanitizeString(r.email, 150),
        category: sanitizeString(r.category, 80) || 'External Vendor',
        address: sanitizeString(r.address, 300),
        city: sanitizeString(r.city, 100),
        state: sanitizeString(r.state, 100),
        pincode: sanitizeString(r.pincode, 20),
        gstNumber: sanitizeString(r.gst, 40),
        panNumber: sanitizeString(r.pan, 25),
        photoUrl: sanitizePhotoUrl(r.photoUrl || r.logo),
        website: sanitizeString(r.website || sourceWebsite, 200),
        sourceWebsite,
        hasSubscription: Boolean(r.hasSubscription),
        subscriptionStatus: sanitizeString(r.subscriptionStatus, 40),
        subscriptionPlan: sanitizeString(r.subscriptionPlan, 120),
        subscriptionAmount: Number(r.subscriptionAmount || 0),
        subscriptionExpiryDate: sanitizeString(r.subscriptionExpiryDate, 64),
        verificationStatus: sanitizeString(r.verificationStatus || 'Pending', 40),
        status: sanitizeString(r.verificationStatus || 'Pending', 40),
        commission: Number(r.commission || 250),
        registrationDate: sanitizeString(r.registrationDate || r.createdAt, 64),
        lastUpdatedDate: new Date().toISOString(),
      });
    }

    for (const u of userDocs) {
      const code = normalizeReferralCode(u.agentReferralId || u.referralSync?.referralId);
      const uid = sanitizeString(u.uid || u.id, 120);
      if (!code || !uid) continue;
      const biz = u.businessDetails || {};
      const sub = u.subscription || {};
      const existing = vendorMap.get(uid);
      const hasSub = sub.status === 'ACTIVE' || sub.status === 'subscribed' || Boolean(existing?.hasSubscription);
      const ownerName = sanitizeString(biz.ownerName || u.displayName || existing?.vendorName, 120);
      const shopName = sanitizeString(biz.name || existing?.shopName || ownerName, 150);
      if (!ownerName && !shopName) continue;

      vendorMap.set(uid, {
        ...existing,
        referralId: code,
        externalVendorId: uid,
        vendorName: ownerName || shopName,
        ownerName: ownerName || shopName,
        shopName: shopName || ownerName,
        mobile: sanitizeString(biz.phone || u.phoneNumber || existing?.mobile, 30),
        email: sanitizeString(biz.email || u.email || existing?.email, 150),
        category: sanitizeString(biz.category || biz.businessType || existing?.category, 80) || 'External Vendor',
        address: sanitizeString(biz.address || existing?.address, 300),
        city: sanitizeString(biz.city || existing?.city, 100),
        state: sanitizeString(biz.state || existing?.state, 100),
        pincode: sanitizeString(biz.pincode || existing?.pincode, 20),
        gstNumber: sanitizeString(biz.registrationNumber || biz.tax?.gstin || biz.gstin || existing?.gstNumber, 40),
        panNumber: sanitizeString(biz.tax?.pan || biz.pan || existing?.panNumber, 25),
        photoUrl: sanitizePhotoUrl(biz.logo || u.photoURL || existing?.photoUrl),
        website: sanitizeString(biz.website || sourceWebsite, 200),
        sourceWebsite,
        hasSubscription: hasSub,
        subscriptionStatus: hasSub ? 'subscribed' : existing?.subscriptionStatus || 'without_subscription',
        subscriptionPlan: sanitizeString(sub.planName || existing?.subscriptionPlan, 120) || (hasSub ? 'Pro' : 'Free'),
        subscriptionAmount: Number(sub.amount ?? existing?.subscriptionAmount ?? 0),
        subscriptionExpiryDate: sanitizeString(sub.expiryDate || existing?.subscriptionExpiryDate, 64),
        verificationStatus:
          biz.kyc?.status === 'APPROVED' || biz.verificationStatus === 'Verified'
            ? 'Verified'
            : existing?.verificationStatus || 'Pending',
        status:
          biz.kyc?.status === 'APPROVED' || biz.verificationStatus === 'Verified'
            ? 'Verified'
            : existing?.status || 'Pending',
        commission: Number(existing?.commission || conn.defaultCommission || 250),
        registrationDate: sanitizeString(u.referralVerifiedAt || u.createdAt || existing?.registrationDate, 64),
        lastUpdatedDate: new Date().toISOString(),
      });
    }

    const candidates = Array.from(vendorMap.values()).slice(0, 60);
    const currentOrigin = req.nextUrl.origin;
    const candidateBaseUrls = Array.from(
      new Set(
        [conn.apiBaseUrl, DEFAULT_EXTERNAL_API_BASE_URL, JOB_PORTAL_API_BASE_URL]
          .map((u) => String(u || '').trim())
          .filter(Boolean)
      )
    );

    let syncedCount = 0;
    let failedCount = 0;
    const results: Array<{
      vendorId: string;
      vendorName: string;
      referralId: string;
      ok: boolean;
      channel?: string;
      error?: string;
    }> = [];

    for (const v of candidates) {
      const eventId = generateUniqueEventId('bulk');
      let synced = false;
      let channel = '';
      let errorMsg = '';

      // 1. Try JobConnect Pro HTTP POST /api/referrals/vendor-sync
      for (const baseUrl of candidateBaseUrls) {
        let targetOrigin = '';
        try {
          targetOrigin = new URL(baseUrl).origin;
        } catch {
          continue;
        }
        if (!targetOrigin || targetOrigin === currentOrigin) continue;

        const httpRes = await dispatchExternalPostWithRetry({
          endpointPath: '/api/referrals/vendor-sync',
          headerName: 'x-webhook-secret',
          secretValue: webhookSecret,
          payload: buildJobPortalVendorSyncPayload({ ...v, eventId }),
          eventType: 'bulk_vendor_sync',
          eventId,
          referralId: v.referralId,
          externalVendorId: v.externalVendorId,
          sourceWebsite,
          apiBaseUrl: baseUrl,
          maxAttempts: 1,
          bearerToken: token,
        });

        if (httpRes.ok) {
          synced = true;
          channel = 'job-portal-http-api';
          break;
        }
        errorMsg = httpRes.bodyText || `HTTP ${httpRes.status}`;
      }

      // 2. Automatic Fallback: Exact Direct Firestore Bridge into dukaango-ogv4x
      if (!synced) {
        const agent = await lookupJobPortalReferralCode(v.referralId).catch(() => null);
        const directRes = await syncVendorToJobPortalDirect({ ...v, eventId }, webhookSecret, agent);
        if (directRes.ok) {
          synced = true;
          channel = 'job-portal-direct-firestore';
          errorMsg = '';
          await recordSyncLog(
            {
              eventId,
              direction: 'outbound',
              endpoint: 'job-portal-firestore/vendors+workers',
              eventType: 'bulk_vendor_sync',
              sourceWebsite,
              targetUrl: `firestore://dukaango-ogv4x/vendors/${directRes.vendorDocId || ''}`,
              referralId: v.referralId,
              agentId: directRes.agent?.candidateUid || '',
              externalVendorId: v.externalVendorId,
              status: 'success',
              httpStatus: 200,
              attempts: 1,
            },
            token
          ).catch(() => {});
        } else {
          errorMsg = directRes.error || errorMsg || 'Sync failed.';
        }
      }

      if (synced) {
        syncedCount += 1;
        await patchFirestoreDoc(
          'users',
          v.externalVendorId,
          {
            referralSyncStatus: 'synced',
            referralLastSyncAt: new Date().toISOString(),
            referralSyncError: '',
          },
          true,
          token
        ).catch(() => {});
      } else {
        failedCount += 1;
      }

      results.push({
        vendorId: v.externalVendorId,
        vendorName: v.vendorName || v.shopName || 'Vendor',
        referralId: v.referralId,
        ok: synced,
        channel: channel || undefined,
        error: errorMsg || undefined,
      });
    }

    return NextResponse.json(
      {
        success: syncedCount > 0 || candidates.length === 0,
        totalProcessed: candidates.length,
        syncedCount,
        failedCount,
        results,
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error('POST /api/external-referral/sync-all error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Bulk Job Portal sync failed.' },
      { status: 500 }
    );
  }
}
