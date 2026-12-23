import { NextResponse } from 'next/server';
import {
  extractBearerToken,
  getFirestoreDoc,
  patchFirestoreDoc,
  verifyFirebaseIdTokenDetailed,
} from '@/lib/server/firestore-rest';
import { OFFICIAL_BRAND_LOGO } from '@/lib/brand-logo';
import { syncVendorToJobPortalDirect } from '@/lib/server/job-portal-bridge';

export const dynamic = 'force-dynamic';

interface GoogleSessionBody {
  businessName?: unknown;
  businessType?: unknown;
  phone?: unknown;
  referralId?: unknown;
  agentName?: unknown;
  agentId?: unknown;
}

function cleanString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeSafePhotoUrl(raw: string): string {
  const trimmed = raw.trim().slice(0, 2048);
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // ignore invalid URL
  }
  return '';
}

function deriveOwnerName(displayName: string, email: string): string {
  if (displayName.trim().length >= 2) {
    return displayName.trim().slice(0, 120);
  }
  const local = (email.split('@')[0] || 'Vendor').replace(/[._-]+/g, ' ').trim();
  const formatted = local
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
  return (formatted || 'Vendor Owner').slice(0, 120);
}

function sanitizeReferralId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (cleaned.length < 3 || cleaned.length > 40) return '';
  return cleaned;
}

/**
 * POST /api/auth/google-session
 *
 * Authoritative backend verification for Google Sign-In via Firebase Auth:
 * 1. Verifies the Bearer Firebase ID token with Google Identity Toolkit.
 * 2. Extracts verified Full Name, Gmail Address, Google Profile Picture & Google User ID.
 * 3. Checks Firestore `users/{uid}`:
 *    - Existing account -> preserves all existing profile, settings, subscription & wallet data;
 *      updates lastLoginAt and backfills missing Google fields without creating duplicates.
 *    - New account -> automatically creates a safe vendor profile in Firestore adhering to firestore.rules.
 */
export async function POST(req: Request) {
  try {
    const idToken = extractBearerToken(req);
    if (!idToken) {
      return NextResponse.json(
        { verified: false, error: 'Missing Google authentication token.' },
        { status: 401 }
      );
    }

    const verifiedUser = await verifyFirebaseIdTokenDetailed(idToken);
    if (!verifiedUser || !verifiedUser.uid || !verifiedUser.email) {
      return NextResponse.json(
        { verified: false, error: 'Google ID token verification failed. Please sign in again.' },
        { status: 401 }
      );
    }

    if (!verifiedUser.providerIds.includes('google.com')) {
      return NextResponse.json(
        { verified: false, error: 'This session is not authenticated with a Google account.' },
        { status: 403 }
      );
    }

    let body: GoogleSessionBody = {};
    try {
      const parsed = await req.json();
      if (parsed && typeof parsed === 'object') {
        body = parsed as GoogleSessionBody;
      }
    } catch {
      // Optional JSON body
    }

    const safeEmail = verifiedUser.email.toLowerCase().slice(0, 254);
    const ownerName = deriveOwnerName(verifiedUser.displayName, safeEmail);
    const safePhotoURL = sanitizeSafePhotoUrl(verifiedUser.photoURL || '');
    const safeGoogleUserId = (verifiedUser.googleUserId || verifiedUser.uid).slice(0, 128);
    const requestedBizName = cleanString(body.businessName, 160);
    const requestedBizType = cleanString(body.businessType, 100) || 'Retail / Product Store';
    const requestedPhone = cleanString(body.phone, 32);
    const requestedReferralId = sanitizeReferralId(body.referralId);
    const requestedAgentName = cleanString(body.agentName, 120);
    const requestedAgentId = cleanString(body.agentId, 128);
    const nowIso = new Date().toISOString();

    const existingDoc = await getFirestoreDoc('users', verifiedUser.uid, idToken);
    const isNewAccount = !existingDoc;

    let savedProfile: Record<string, any> | null = existingDoc;

    if (isNewAccount) {
      const initialBizName = requestedBizName || ownerName;
      const newProfilePayload: Record<string, unknown> = {
        uid: verifiedUser.uid,
        googleUserId: safeGoogleUserId,
        email: safeEmail,
        authEmail: safeEmail,
        displayName: ownerName,
        photoURL: safePhotoURL,
        phoneNumber: requestedPhone,
        emailVerified: true,
        role: 'vendor',
        wallet: 0,
        isAdmin: false,
        loginMethod: 'google',
        provider: 'google.com',
        createdAt: nowIso,
        updatedAt: nowIso,
        lastLoginAt: nowIso,
        businessDetails: {
          name: initialBizName,
          ownerName,
          category: requestedBizType,
          businessType: requestedBizType,
          phone: requestedPhone,
          email: safeEmail,
          address: '',
          logo: OFFICIAL_BRAND_LOGO,
          themeColor: '#0284C7',
          accountStatus: 'active',
        },
      };

      if (requestedReferralId) {
        newProfilePayload.agentReferralId = requestedReferralId;
        if (requestedAgentName) newProfilePayload.agentName = requestedAgentName;
        if (requestedAgentId) newProfilePayload.agentId = requestedAgentId;
        newProfilePayload.referralVerifiedAt = nowIso;
        newProfilePayload.referralSyncStatus = 'pending';
      }

      savedProfile = await patchFirestoreDoc(
        'users',
        verifiedUser.uid,
        newProfilePayload,
        false,
        idToken
      );
    } else {
      // Existing account: never overwrite subscription, wallet, role, settings, or businessDetails.
      const patchPayload: Record<string, unknown> = {
        updatedAt: nowIso,
        lastLoginAt: nowIso,
        emailVerified: true,
        loginMethod: 'google',
        provider: 'google.com',
      };

      if (!existingDoc?.email) patchPayload.email = safeEmail;
      if (!existingDoc?.authEmail) patchPayload.authEmail = safeEmail;
      if (!existingDoc?.displayName) patchPayload.displayName = ownerName;
      if (safePhotoURL && !existingDoc?.photoURL) patchPayload.photoURL = safePhotoURL;
      if (safeGoogleUserId && !existingDoc?.googleUserId) {
        patchPayload.googleUserId = safeGoogleUserId;
      }
      if (requestedPhone && !existingDoc?.phoneNumber) {
        patchPayload.phoneNumber = requestedPhone;
      }

      const existingRef = sanitizeReferralId(existingDoc?.agentReferralId);
      if (requestedReferralId && !existingRef) {
        patchPayload.agentReferralId = requestedReferralId;
        if (requestedAgentName) patchPayload.agentName = requestedAgentName;
        if (requestedAgentId) patchPayload.agentId = requestedAgentId;
        patchPayload.referralVerifiedAt = nowIso;
        patchPayload.referralSyncStatus = 'pending';
      }

      savedProfile = await patchFirestoreDoc(
        'users',
        verifiedUser.uid,
        patchPayload,
        true,
        idToken
      );
    }

    const effectiveBizName =
      cleanString(savedProfile?.businessDetails?.name, 160) || requestedBizName || ownerName;
    const effectiveBizType =
      cleanString(savedProfile?.businessDetails?.category, 100) ||
      cleanString(savedProfile?.businessDetails?.businessType, 100) ||
      requestedBizType;
    const effectivePhone =
      cleanString(savedProfile?.phoneNumber, 32) ||
      cleanString(savedProfile?.businessDetails?.phone, 32) ||
      requestedPhone;
    const effectiveRef = sanitizeReferralId(savedProfile?.agentReferralId) || requestedReferralId;
    let effectiveAgentName = cleanString(savedProfile?.agentName, 120) || requestedAgentName;

    // Automatically push referral-linked vendor into Job Portal on Google Sign-In/Sign-Up
    const webhookSecret =
      process.env.EXTERNAL_AGENT_WEBHOOK_SECRET?.trim() ||
      process.env.EXTERNAL_AGENT_API_KEY?.trim() ||
      process.env.REFERRAL_WEBHOOK_SECRET?.trim() ||
      process.env.REFERRAL_API_KEY?.trim() ||
      '';
    if (
      effectiveRef &&
      webhookSecret &&
      savedProfile?.referralSyncStatus !== 'synced'
    ) {
      const biz = savedProfile?.businessDetails || {};
      const sub = savedProfile?.subscription || {};
      const hasSub = sub.status === 'ACTIVE' || sub.status === 'subscribed';
      const syncRes = await syncVendorToJobPortalDirect(
        {
          referralId: effectiveRef,
          externalVendorId: verifiedUser.uid,
          vendorName: ownerName,
          ownerName,
          shopName: effectiveBizName,
          mobile: effectivePhone,
          email: safeEmail,
          category: effectiveBizType,
          address: cleanString(biz.address, 300),
          city: cleanString(biz.city, 100),
          state: cleanString(biz.state, 100),
          pincode: cleanString(biz.pincode, 20),
          photoUrl: safePhotoURL,
          hasSubscription: hasSub,
          subscriptionStatus: hasSub ? 'subscribed' : 'without_subscription',
          subscriptionPlan: cleanString(sub.planName, 120) || (hasSub ? 'Pro' : 'Free'),
          subscriptionAmount: Number(sub.amount || 0),
          verificationStatus:
            biz.kyc?.status === 'APPROVED' || biz.verificationStatus === 'Verified'
              ? 'Verified'
              : 'Pending',
          registrationDate: cleanString(savedProfile?.createdAt, 64) || nowIso,
          lastUpdatedDate: nowIso,
        },
        webhookSecret
      ).catch(() => null);

      if (syncRes?.ok) {
        if (syncRes.agent?.agentName) effectiveAgentName = syncRes.agent.agentName;
        await patchFirestoreDoc(
          'users',
          verifiedUser.uid,
          {
            ...(syncRes.agent?.agentName ? { agentName: syncRes.agent.agentName } : {}),
            ...(syncRes.agent?.candidateUid ? { agentId: syncRes.agent.candidateUid } : {}),
            referralSyncStatus: 'synced',
            referralLastSyncAt: nowIso,
            referralSyncError: '',
          },
          true,
          idToken
        ).catch(() => {});
      }
    }

    return NextResponse.json({
      verified: true,
      isNewAccount,
      user: {
        uid: verifiedUser.uid,
        googleUserId: safeGoogleUserId,
        email: safeEmail,
        displayName: ownerName,
        photoURL: safePhotoURL,
        emailVerified: true,
      },
      profile: {
        businessName: effectiveBizName,
        businessType: effectiveBizType,
        phone: effectivePhone,
        email: safeEmail,
        referralId: effectiveRef,
        referralAgentName: effectiveAgentName,
        referralLocked: Boolean(effectiveRef),
        hasSubscription: Boolean(savedProfile?.subscription?.status === 'ACTIVE'),
        role: cleanString(savedProfile?.role, 32) || 'vendor',
      },
    });
  } catch (error: any) {
    console.error('/api/auth/google-session error:', error?.message || error);
    return NextResponse.json(
      {
        verified: false,
        error: 'Unable to complete Google account verification right now. Please try again.',
      },
      { status: 500 }
    );
  }
}
