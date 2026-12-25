'use client';

import type { User } from 'firebase/auth';

const REFERRAL_STORAGE_KEY = 'dukaango_pending_referral_id';

export function sanitizeClientReferralCode(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 40);
}

/**
 * Captures ?ref=REF-XXXXXX from the current URL and preserves it across
 * registration and login redirects in both sessionStorage and localStorage.
 */
export function captureReferralFromUrl(): string {
  if (typeof window === 'undefined') return '';
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = sanitizeClientReferralCode(
      params.get('ref') || params.get('referralId') || params.get('code')
    );
    if (fromUrl) {
      window.sessionStorage.setItem(REFERRAL_STORAGE_KEY, fromUrl);
      window.localStorage.setItem(REFERRAL_STORAGE_KEY, fromUrl);
      return fromUrl;
    }
  } catch (e) {
    console.error('captureReferralFromUrl error:', e);
  }
  return getStoredReferralCode();
}

export function getStoredReferralCode(): string {
  if (typeof window === 'undefined') return '';
  try {
    const sess = window.sessionStorage.getItem(REFERRAL_STORAGE_KEY);
    if (sess) return sanitizeClientReferralCode(sess);
    const loc = window.localStorage.getItem(REFERRAL_STORAGE_KEY);
    if (loc) return sanitizeClientReferralCode(loc);
  } catch (e) {
    console.error('getStoredReferralCode error:', e);
  }
  return '';
}

export function setStoredReferralCode(code: string) {
  if (typeof window === 'undefined') return;
  const cleaned = sanitizeClientReferralCode(code);
  try {
    if (cleaned) {
      window.sessionStorage.setItem(REFERRAL_STORAGE_KEY, cleaned);
      window.localStorage.setItem(REFERRAL_STORAGE_KEY, cleaned);
    } else {
      window.sessionStorage.removeItem(REFERRAL_STORAGE_KEY);
      window.localStorage.removeItem(REFERRAL_STORAGE_KEY);
    }
  } catch (e) {
    console.error('setStoredReferralCode error:', e);
  }
}

export function clearStoredReferralCode() {
  setStoredReferralCode('');
}

export interface ReferralVerifyResponse {
  valid: boolean;
  referralId?: string;
  agentId?: string;
  agentName?: string;
  role?: string;
  source?: string;
  error?: string;
}

export async function verifyReferralCodeClient(code: string): Promise<ReferralVerifyResponse> {
  const cleaned = sanitizeClientReferralCode(code);
  if (!cleaned || cleaned.length < 3) {
    return { valid: false, error: 'Enter a valid Agent Referral ID (e.g. REF-SUP884).' };
  }
  try {
    const res = await fetch(`/api/external-referral/verify?code=${encodeURIComponent(cleaned)}`, {
      method: 'GET',
      cache: 'no-store',
    });
    const data = await res.json().catch(() => ({ valid: false, error: 'Verification failed.' }));
    return {
      valid: Boolean(res.ok && data.valid),
      referralId: data.referralId || cleaned,
      agentId: data.agentId,
      agentName: data.agentName,
      role: data.role,
      source: data.source,
      error: data.error,
    };
  } catch (err: any) {
    console.error('verifyReferralCodeClient error:', err);
    return { valid: false, error: 'Network error while verifying referral ID.' };
  }
}

export interface VendorApiPublicSettings {
  enabled: boolean;
  referralIdRequired: boolean;
}

export async function fetchVendorApiPublicSettings(): Promise<VendorApiPublicSettings> {
  try {
    const res = await fetch('/api/external-referral/public-settings', {
      method: 'GET',
      cache: 'no-store',
    });
    if (!res.ok) return { enabled: true, referralIdRequired: false };
    const data = await res.json().catch(() => ({}));
    return {
      enabled: data.enabled !== false,
      referralIdRequired: Boolean(data.referralIdRequired),
    };
  } catch {
    return { enabled: true, referralIdRequired: false };
  }
}

export function generateClientEventId(prefix = 'evt'): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export interface VendorSyncClientPayload {
  externalVendorId: string;
  referralId: string;
  agentName?: string;
  agentId?: string;
  eventType:
    | 'vendor_joined'
    | 'vendor_verified'
    | 'vendor_status_changed'
    | 'subscription_updated'
    | 'profile_updated';
  vendorName?: string;
  shopName?: string;
  mobile?: string;
  whatsapp?: string;
  email?: string;
  category?: string;
  tagline?: string;
  description?: string;
  photoUrl?: string;
  logo?: string;
  banner?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  latitude?: number | null;
  longitude?: number | null;
  googleRating?: number | null;
  googleReviewCount?: number | null;
  googleMapsUri?: string;
  googlePlaceId?: string;
  gst?: string;
  pan?: string;
  website?: string;
  policies?: {
    termsAndConditions?: string;
    privacyPolicy?: string;
    returnPolicy?: string;
  };
  socialLinks?: {
    whatsapp?: string;
    instagram?: string;
    facebook?: string;
    youtube?: string;
  };
  kycStatus?: string;
  ownerName?: string;
  hasSubscription?: boolean;
  subscriptionStatus?: string;
  subscriptionPlan?: string;
  subscriptionAmount?: number;
  paymentStatus?: string;
  subscriptionStartDate?: string;
  subscriptionExpiryDate?: string;
  verificationStatus?: string;
  status?: string;
  registrationDate?: string;
  lastUpdatedDate?: string;
  eventId?: string;
}

export interface VendorSyncClientResult {
  success: boolean;
  localSynced?: boolean;
  builtInPortalSynced?: boolean;
  externalSynced?: boolean;
  status?: string;
  referralId?: string;
  agentName?: string;
  targetApiBaseUrl?: string;
  missingEnvVars?: string[];
  error?: string;
}

export async function syncVendorProfileClient(
  firebaseUser: User | null | undefined,
  payload: VendorSyncClientPayload
): Promise<VendorSyncClientResult> {
  if (!firebaseUser || !payload.referralId) {
    return { success: false, error: 'Missing user session or referral ID.' };
  }
  try {
    const idToken = await firebaseUser.getIdToken();
    const enrichedPayload: VendorSyncClientPayload = {
      ...payload,
      photoUrl: payload.photoUrl || payload.logo || '',
      lastUpdatedDate: payload.lastUpdatedDate || new Date().toISOString(),
      eventId: payload.eventId || generateClientEventId('evt'),
    };
    const res = await fetch('/api/external-referral/sync-vendor', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(enrichedPayload),
    });
    const data = await res.json().catch(() => ({ success: false }));
    return {
      success: Boolean(res.ok && data.success),
      localSynced: Boolean(data.localSynced),
      builtInPortalSynced: Boolean(data.builtInPortalSynced),
      externalSynced: Boolean(data.externalSynced),
      status: data.status,
      referralId: data.referralId,
      agentName: data.agentName,
      targetApiBaseUrl: data.targetApiBaseUrl,
      missingEnvVars: Array.isArray(data.missingEnvVars) ? data.missingEnvVars : undefined,
      error: data.error,
    };
  } catch (err: any) {
    console.error('syncVendorProfileClient error:', err);
    return { success: false, error: err?.message || 'Sync request failed.' };
  }
}

export interface HomepageReferralConnectPayload {
  referralId: string;
  vendorName: string;
  shopName?: string;
  mobile: string;
  email?: string;
  category?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  photoUrl?: string;
  gst?: string;
  pan?: string;
  externalVendorId?: string;
}

export interface HomepageReferralConnectResult {
  success: boolean;
  referralId?: string;
  agentId?: string;
  agentName?: string;
  externalVendorId?: string;
  jobPortalSynced?: boolean;
  builtInPortalSynced?: boolean;
  externalSynced?: boolean;
  localSynced?: boolean;
  syncMethod?: string;
  message?: string;
  error?: string;
  missingWebhookSecret?: boolean;
}

export async function connectHomepageReferralClient(
  payload: HomepageReferralConnectPayload,
  firebaseUser?: User | null
): Promise<HomepageReferralConnectResult> {
  const cleanCode = sanitizeClientReferralCode(payload.referralId);
  if (!cleanCode) {
    return { success: false, error: 'Please enter a valid Agent Referral ID.' };
  }

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (firebaseUser) {
      const idToken = await firebaseUser.getIdToken().catch(() => '');
      if (idToken) headers.Authorization = `Bearer ${idToken}`;
    }

    const res = await fetch('/api/external-referral/homepage-connect', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ...payload,
        referralId: cleanCode,
      }),
    });
    const data = await res.json().catch(() => ({ success: false, error: 'Connection failed.' }));
    const syncedRemote = Boolean(data.jobPortalSynced ?? data.builtInPortalSynced ?? data.externalSynced);
    return {
      success: Boolean(res.ok && data.success),
      referralId: data.referralId || cleanCode,
      agentId: data.agentId,
      agentName: data.agentName,
      externalVendorId: data.externalVendorId,
      jobPortalSynced: syncedRemote,
      builtInPortalSynced: Boolean(data.builtInPortalSynced),
      externalSynced: Boolean(data.externalSynced),
      localSynced: Boolean(data.localSynced),
      syncMethod: data.syncMethod,
      message: data.message,
      error: data.error,
      missingWebhookSecret: Boolean(data.missingWebhookSecret),
    };
  } catch (err: any) {
    console.error('connectHomepageReferralClient error:', err);
    return { success: false, error: err?.message || 'Network error while connecting referral ID.' };
  }
}

