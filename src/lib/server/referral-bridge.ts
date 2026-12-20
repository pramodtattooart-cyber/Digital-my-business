import crypto from 'crypto';
import {
  getFirestoreDoc,
  patchFirestoreDoc,
  createFirestoreDoc,
  listFirestoreDocs,
  runEqualityQuery,
} from './firestore-rest';
import {
  type ExternalWebsiteConnection,
  type ReferralSyncLog,
  type ReferredVendorRecord,
  type SubscriptionHistoryEntry,
  type VendorVerificationStatus,
  type VerificationHistoryEntry,
  computeAgentReferralStats,
  isVendorSubscribed,
} from '../referral-types';

import { PRIMARY_SITE_URL } from '../site-config';

export const EXTERNAL_CONNECTION_DOC_ID = 'dukaango_primary';
export const DEFAULT_EXTERNAL_API_BASE_URL =
  'https://ais-dev-6tw4f3thasmq275huwygg6-251363069032.asia-southeast1.run.app';
export const DEFAULT_EXTERNAL_WEBSITE_URL = PRIMARY_SITE_URL || 'https://proshahouse.com';

export function constantTimeEqual(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function normalizeReferralCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const normalized = raw.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,40}$/.test(normalized)) return null;
  return normalized;
}

export function sanitizeString(val: unknown, maxLen: number = 300): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

export function sanitizeNumber(val: unknown): number | undefined {
  if (val === undefined || val === null || val === '') return undefined;
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return undefined;
  return n;
}

export function normalizeVerificationStatus(raw: unknown): VendorVerificationStatus | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  const v = raw.trim().toLowerCase();
  if (v === 'verified' || v === 'approved' || v === 'active') return 'Verified';
  if (v === 'rejected' || v === 'declined' || v === 'suspended') return 'Rejected';
  if (v === 'pending' || v === 'unverified' || v === 'pending verification') return 'Pending';
  return undefined;
}

export function normalizeSubscriptionStatus(
  rawStatus: unknown,
  hasSubscription?: boolean
): string | undefined {
  if (typeof rawStatus === 'string' && rawStatus.trim()) {
    const s = rawStatus.trim().toLowerCase();
    if (s === 'active' || s === 'subscribed' || s === 'paid') return 'subscribed';
    if (s === 'trial') return 'trial';
    if (s === 'expired') return 'expired';
    if (s === 'cancelled' || s === 'canceled') return 'cancelled';
    if (s === 'without_subscription' || s === 'free' || s === 'none' || s === 'inactive') {
      return 'without_subscription';
    }
    return s;
  }
  if (typeof hasSubscription === 'boolean') {
    return hasSubscription ? 'subscribed' : 'without_subscription';
  }
  return undefined;
}

/**
 * SSRF-safe external URL validator:
 * Allows only public HTTPS URLs and blocks loopback, private RFC1918, and cloud metadata IPs.
 */
export function validateExternalHttpsUrl(rawUrl: string): { ok: true; url: URL } | { ok: false; error: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, error: 'Invalid URL format.' };
  }

  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only HTTPS external URLs are permitted.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '::1' ||
    host === '[::1]' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal' ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^0\./.test(host) ||
    /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(host)
  ) {
    return { ok: false, error: 'Private, loopback, or metadata hosts are not allowed.' };
  }

  return { ok: true, url: parsed };
}

export function verifyInboundApiKey(req: Request): { ok: true } | { ok: false; status: number; error: string } {
  const expected = process.env.REFERRAL_API_KEY?.trim() || '';
  if (!expected) {
    return {
      ok: false,
      status: 503,
      error: 'Server configuration missing: REFERRAL_API_KEY is not configured.',
    };
  }
  const provided = (req.headers.get('x-api-key') || '').trim();
  if (!provided || !constantTimeEqual(provided, expected)) {
    return { ok: false, status: 401, error: 'Unauthorized: invalid x-api-key.' };
  }
  return { ok: true };
}

export function verifyInboundWebhookSecret(
  req: Request
): { ok: true } | { ok: false; status: number; error: string } {
  const expected = process.env.REFERRAL_WEBHOOK_SECRET?.trim() || '';
  if (!expected) {
    return {
      ok: false,
      status: 503,
      error: 'Server configuration missing: REFERRAL_WEBHOOK_SECRET is not configured.',
    };
  }
  const provided = (req.headers.get('x-webhook-secret') || '').trim();
  if (!provided || !constantTimeEqual(provided, expected)) {
    return { ok: false, status: 401, error: 'Unauthorized: invalid x-webhook-secret.' };
  }
  return { ok: true };
}

export interface VerifiedAgentIdentity {
  agentId: string;
  agentName: string;
  referralId: string;
  role: string;
  status: string;
  sourceCollection: 'sena_members' | 'users';
}

/**
 * Authoritatively maps a referral code to its exact agent account.
 * NEVER falls back to a default agent or another agent.
 */
export async function findAgentByReferralCode(rawCode: string): Promise<VerifiedAgentIdentity | null> {
  const code = normalizeReferralCode(rawCode);
  if (!code) return null;

  try {
    const senaMatches = await runEqualityQuery('sena_members', 'referralCode', code, 5);
    if (senaMatches.length > 0) {
      const agent = senaMatches[0];
      return {
        agentId: String(agent.uid || agent.id),
        agentName: String(agent.name || agent.displayName || 'Verified Agent'),
        referralId: String(agent.referralCode || code).toUpperCase(),
        role: String(agent.role || 'Agent'),
        status: String(agent.status || 'Active'),
        sourceCollection: 'sena_members',
      };
    }
  } catch (err) {
    console.warn('Local sena_members lookup skipped (falling back to external agent API):', (err as Error)?.message);
  }

  try {
    const userMatches = await runEqualityQuery('users', 'referralCode', code, 5);
    if (userMatches.length > 0) {
      const u = userMatches[0];
      return {
        agentId: String(u.uid || u.id),
        agentName: String(u.displayName || u.businessDetails?.ownerName || u.businessDetails?.name || 'Verified Agent'),
        referralId: String(u.referralCode || code).toUpperCase(),
        role: String(u.role || 'Agent'),
        status: String(u.businessDetails?.accountStatus || 'active'),
        sourceCollection: 'users',
      };
    }
  } catch (err) {
    console.warn('Local users referral lookup skipped (falling back to external agent API):', (err as Error)?.message);
  }

  return null;
}

export function buildVendorDocId(sourceWebsite: string, externalVendorId: string): string {
  let hostPart = 'external';
  try {
    const normalizedUrl = sourceWebsite.startsWith('http') ? sourceWebsite : `https://${sourceWebsite}`;
    hostPart = new URL(normalizedUrl).hostname.toLowerCase().replace(/[^a-z0-9]/g, '_');
  } catch {
    hostPart = sourceWebsite.toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 40) || 'external';
  }
  const vendorPart = externalVendorId.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 72);
  return `${hostPart}__${vendorPart}`;
}

export async function getExternalConnectionConfig(): Promise<ExternalWebsiteConnection> {
  const doc = await getFirestoreDoc('referral_bridge_config', EXTERNAL_CONNECTION_DOC_ID).catch(() => null);
  const envApiBase = process.env.EXTERNAL_AGENT_API_BASE_URL?.trim() || DEFAULT_EXTERNAL_API_BASE_URL;
  const envSourceSite = process.env.EXTERNAL_SOURCE_WEBSITE?.trim() || DEFAULT_EXTERNAL_WEBSITE_URL;
  const envCommission = Number(process.env.REFERRAL_DEFAULT_COMMISSION || 0);

  if (!doc) {
    return {
      id: EXTERNAL_CONNECTION_DOC_ID,
      websiteName: 'Dukaango.com',
      websiteUrl: envSourceSite,
      apiBaseUrl: envApiBase,
      enabled: true,
      connectionStatus: 'untested',
      apiConnectionStatus: 'untested',
      webhookAuthStatus:
        process.env.REFERRAL_WEBHOOK_SECRET || process.env.EXTERNAL_AGENT_WEBHOOK_SECRET
          ? 'verified'
          : 'unconfigured',
      lastSuccessfulSyncAt: null,
      lastFailedSyncAt: null,
      lastErrorMessage: null,
      defaultCommission: Number.isFinite(envCommission) ? envCommission : 0,
    };
  }

  return {
    id: EXTERNAL_CONNECTION_DOC_ID,
    websiteName: String(doc.websiteName || 'Dukaango.com'),
    websiteUrl: String(doc.websiteUrl || envSourceSite),
    apiBaseUrl: String(doc.apiBaseUrl || envApiBase),
    enabled: doc.enabled !== false,
    connectionStatus: doc.connectionStatus || 'untested',
    apiConnectionStatus: doc.apiConnectionStatus || 'untested',
    webhookAuthStatus: doc.webhookAuthStatus || 'untested',
    lastSuccessfulSyncAt: doc.lastSuccessfulSyncAt || null,
    lastFailedSyncAt: doc.lastFailedSyncAt || null,
    lastErrorMessage: doc.lastErrorMessage || null,
    defaultCommission:
      typeof doc.defaultCommission === 'number'
        ? doc.defaultCommission
        : Number.isFinite(envCommission)
        ? envCommission
        : 0,
    updatedAt: doc.updatedAt || undefined,
  };
}

export async function updateExternalConnectionConfig(
  patch: Partial<ExternalWebsiteConnection>
): Promise<ExternalWebsiteConnection> {
  const current = await getExternalConnectionConfig();
  const next: ExternalWebsiteConnection = {
    ...current,
    ...patch,
    id: EXTERNAL_CONNECTION_DOC_ID,
    updatedAt: new Date().toISOString(),
  };
  await patchFirestoreDoc('referral_bridge_config', EXTERNAL_CONNECTION_DOC_ID, next as any, true);
  return next;
}

/**
 * Resolves commission dynamically from existing subscription_plans config or bridge config.
 * Never invents a random hardcoded number.
 */
export async function resolveConfiguredCommission(
  subscriptionPlan?: string,
  subscriptionAmount?: number
): Promise<number> {
  try {
    if (subscriptionPlan && subscriptionPlan.toLowerCase() !== 'free') {
      const plans = await listFirestoreDocs('subscription_plans', 50);
      const matched = plans.find(
        (p) => String(p.name || '').trim().toLowerCase() === subscriptionPlan.trim().toLowerCase()
      );
      if (matched) {
        if (typeof matched.agentCommission === 'number' && matched.agentCommission >= 0) {
          return matched.agentCommission;
        }
        if (typeof matched.commissionPercent === 'number' && matched.commissionPercent > 0 && subscriptionAmount) {
          return Math.round((subscriptionAmount * matched.commissionPercent) / 100);
        }
      }
    }
    const cfg = await getExternalConnectionConfig();
    if (typeof cfg.defaultCommission === 'number' && cfg.defaultCommission >= 0) {
      return cfg.defaultCommission;
    }
  } catch (err) {
    console.error('resolveConfiguredCommission error:', err);
  }
  const envDefault = Number(process.env.REFERRAL_DEFAULT_COMMISSION || 0);
  return Number.isFinite(envDefault) && envDefault >= 0 ? envDefault : 0;
}

export async function recordSyncLog(
  entry: Omit<ReferralSyncLog, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<ReferralSyncLog> {
  const now = new Date().toISOString();
  const id = entry.id || `sync_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const fullLog: ReferralSyncLog = {
    ...entry,
    id,
    createdAt: now,
    updatedAt: now,
  };
  try {
    await patchFirestoreDoc('referral_sync_logs', id, fullLog as any, true);
    if (entry.status === 'success') {
      await updateExternalConnectionConfig({
        connectionStatus: 'connected',
        apiConnectionStatus: 'ok',
        lastSuccessfulSyncAt: now,
        lastErrorMessage: null,
      });
    } else if (entry.status === 'failed') {
      await updateExternalConnectionConfig({
        lastFailedSyncAt: now,
        lastErrorMessage: entry.errorMessage || 'Sync request failed',
      });
    }
  } catch (err) {
    console.error('recordSyncLog error:', err);
  }
  return fullLog;
}

/**
 * Recomputes live, non-duplicated referral counters for an agent from `referred_vendors`.
 */
export async function syncAgentCountersFromVendors(agentId: string, sourceCollection: 'sena_members' | 'users' = 'sena_members') {
  const agentVendors = (await runEqualityQuery(
    'referred_vendors',
    'agentId',
    agentId,
    300
  )) as ReferredVendorRecord[];

  const stats = computeAgentReferralStats(agentVendors);
  const now = new Date().toISOString();

  await patchFirestoreDoc(
    sourceCollection,
    agentId,
    {
      referredVendorsTotal: stats.totalReferred,
      referredVendorsJoined: stats.totalJoined,
      referredVendorsVerified: stats.totalVerified,
      referredVendorsPending: stats.totalPendingVerification,
      referredVendorsSubscribed: stats.totalWithSubscription,
      referredVendorsWithoutSubscription: stats.totalWithoutSubscription,
      referredSubscriptionRevenue: stats.totalSubscriptionRevenue,
      referredCommissionTotal: stats.totalCommission,
      lastReferralSyncAt: now,
    },
    true
  ).catch((err) => {
    console.error(`Failed updating counters on ${sourceCollection}/${agentId}:`, err);
  });

  return stats;
}

export interface VendorSyncInput {
  externalVendorId: string;
  referralId: string;
  vendorName?: string;
  shopName?: string;
  mobile?: string;
  email?: string;
  category?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  gst?: string;
  pan?: string;
  website?: string;
  logo?: string;
  banner?: string;
  tagline?: string;
  description?: string;
  whatsapp?: string;
  latitude?: number | null;
  longitude?: number | null;
  googleRating?: number | null;
  googleReviewCount?: number | null;
  googleMapsUri?: string;
  googlePlaceId?: string;
  policies?: {
    termsAndConditions?: string;
    privacyPolicy?: string;
    returnPolicy?: string;
  };
  sourceWebsite?: string;
  hasSubscription?: boolean;
  subscriptionStatus?: string;
  subscriptionPlan?: string;
  subscriptionAmount?: number;
  paymentStatus?: string;
  subscriptionStartDate?: string;
  subscriptionExpiryDate?: string;
  commission?: number;
  vendorJoinedStatus?: 'Joined' | 'Pending' | 'Inactive';
  verificationStatus?: string;
  status?: string; // alias for verificationStatus
  registrationDate?: string;
}

/**
 * Idempotent vendor profile upsert:
 * - Keyed strictly by sourceWebsite + externalVendorId.
 * - Preserves existing non-empty fields (never overwrites with missing/empty values).
 * - Appends subscriptionHistory and verificationHistory on state transitions.
 * - Updates live non-duplicate agent counters.
 */
export async function upsertReferredVendor(
  input: VendorSyncInput,
  agent: VerifiedAgentIdentity
): Promise<{ vendor: ReferredVendorRecord; created: boolean; stats: ReturnType<typeof computeAgentReferralStats> }> {
  const sourceWebsite =
    sanitizeString(input.sourceWebsite || input.website, 200) || DEFAULT_EXTERNAL_WEBSITE_URL;
  const docId = buildVendorDocId(sourceWebsite, input.externalVendorId);
  const existing = (await getFirestoreDoc('referred_vendors', docId)) as ReferredVendorRecord | null;
  const now = new Date().toISOString();

  // Prevent re-assigning an existing vendor to a different agent silently
  if (existing && existing.agentId && existing.agentId !== agent.agentId) {
    throw new Error(
      `Conflict: vendor ${input.externalVendorId} is already assigned to referral ${existing.referralId}.`
    );
  }

  const pickNonEmpty = (incoming: unknown, prev: string = '', maxLen: number = 300): string => {
    const cleaned = sanitizeString(incoming, maxLen);
    return cleaned.length > 0 ? cleaned : prev;
  };

  const incomingVerification = normalizeVerificationStatus(
    input.verificationStatus ?? input.status
  );
  const finalVerification: VendorVerificationStatus =
    incomingVerification || existing?.verificationStatus || 'Pending';

  const incomingSubStatus = normalizeSubscriptionStatus(
    input.subscriptionStatus,
    input.hasSubscription
  );
  const finalSubStatus =
    incomingSubStatus || existing?.subscriptionStatus || 'without_subscription';

  const incomingSubPlan = sanitizeString(input.subscriptionPlan, 120);
  const finalSubPlan = incomingSubPlan || existing?.subscriptionPlan || 'Free';

  const incomingSubAmount = sanitizeNumber(input.subscriptionAmount);
  const finalSubAmount =
    incomingSubAmount !== undefined ? incomingSubAmount : Number(existing?.subscriptionAmount || 0);

  const finalHasSubscription = isVendorSubscribed({
    hasSubscription:
      typeof input.hasSubscription === 'boolean' ? input.hasSubscription : existing?.hasSubscription,
    subscriptionStatus: finalSubStatus,
  });

  const incomingCommission = sanitizeNumber(input.commission);
  const finalCommission =
    incomingCommission !== undefined
      ? incomingCommission
      : existing?.commission !== undefined
      ? Number(existing.commission)
      : await resolveConfiguredCommission(finalSubPlan, finalSubAmount);

  // Build verification history (preserving previous entries)
  const verificationHistory: VerificationHistoryEntry[] = Array.isArray(existing?.verificationHistory)
    ? [...existing.verificationHistory]
    : [];
  if (!existing || existing.verificationStatus !== finalVerification) {
    verificationHistory.push({
      status: finalVerification,
      previousStatus: existing?.verificationStatus,
      recordedAt: now,
      source: sourceWebsite,
    });
  }

  // Build subscription history (preserving previous transactions when expired/cancelled/upgraded)
  const subscriptionHistory: SubscriptionHistoryEntry[] = Array.isArray(existing?.subscriptionHistory)
    ? [...existing.subscriptionHistory]
    : [];
  const subChanged =
    !existing ||
    existing.subscriptionStatus !== finalSubStatus ||
    existing.subscriptionPlan !== finalSubPlan ||
    Number(existing.subscriptionAmount || 0) !== finalSubAmount;

  if (subChanged && (finalSubAmount > 0 || finalSubStatus !== 'without_subscription' || existing)) {
    subscriptionHistory.push({
      status: finalSubStatus,
      plan: finalSubPlan,
      amount: finalSubAmount,
      paymentStatus: sanitizeString(input.paymentStatus, 60) || undefined,
      startDate: sanitizeString(input.subscriptionStartDate, 60) || undefined,
      expiryDate: sanitizeString(input.subscriptionExpiryDate, 60) || undefined,
      recordedAt: now,
      source: sourceWebsite,
    });
  }

  const vendorRecord: ReferredVendorRecord = {
    id: docId,
    externalVendorId: sanitizeString(input.externalVendorId, 120),
    referralId: agent.referralId,
    agentId: agent.agentId,
    agentName: agent.agentName,
    vendorName: pickNonEmpty(input.vendorName, existing?.vendorName || '', 150),
    shopName: pickNonEmpty(input.shopName, existing?.shopName || '', 200),
    mobile: pickNonEmpty(input.mobile, existing?.mobile || '', 30),
    email: pickNonEmpty(input.email, existing?.email || '', 160),
    category: pickNonEmpty(input.category, existing?.category || '', 120),
    address: pickNonEmpty(input.address, existing?.address || '', 400),
    city: pickNonEmpty(input.city, existing?.city || '', 100),
    state: pickNonEmpty(input.state, existing?.state || '', 100),
    pincode: pickNonEmpty(input.pincode, existing?.pincode || '', 20),
    gst: pickNonEmpty(input.gst, existing?.gst || '', 40),
    pan: pickNonEmpty(input.pan, existing?.pan || '', 40),
    website: pickNonEmpty(input.website, existing?.website || sourceWebsite, 200),
    logo: pickNonEmpty(input.logo, existing?.logo || '', 2048),
    banner: pickNonEmpty(input.banner, existing?.banner || '', 2048),
    tagline: pickNonEmpty(input.tagline, existing?.tagline || '', 200),
    description: pickNonEmpty(input.description, existing?.description || '', 1500),
    whatsapp: pickNonEmpty(input.whatsapp, existing?.whatsapp || '', 32),
    latitude:
      typeof input.latitude === 'number' && Number.isFinite(input.latitude)
        ? input.latitude
        : existing?.latitude ?? null,
    longitude:
      typeof input.longitude === 'number' && Number.isFinite(input.longitude)
        ? input.longitude
        : existing?.longitude ?? null,
    googleRating:
      typeof input.googleRating === 'number' && Number.isFinite(input.googleRating)
        ? input.googleRating
        : existing?.googleRating ?? null,
    googleReviewCount:
      typeof input.googleReviewCount === 'number' && Number.isFinite(input.googleReviewCount)
        ? input.googleReviewCount
        : existing?.googleReviewCount ?? null,
    googleMapsUri: pickNonEmpty(input.googleMapsUri, existing?.googleMapsUri || '', 500),
    googlePlaceId: pickNonEmpty(input.googlePlaceId, existing?.googlePlaceId || '', 200),
    policies: input.policies
      ? {
          termsAndConditions: pickNonEmpty(
            input.policies.termsAndConditions,
            existing?.policies?.termsAndConditions || '',
            4000
          ),
          privacyPolicy: pickNonEmpty(
            input.policies.privacyPolicy,
            existing?.policies?.privacyPolicy || '',
            4000
          ),
          returnPolicy: pickNonEmpty(
            input.policies.returnPolicy,
            existing?.policies?.returnPolicy || '',
            4000
          ),
        }
      : existing?.policies,
    hasSubscription: finalHasSubscription,
    subscriptionStatus: finalSubStatus,
    subscriptionPlan: finalSubPlan,
    subscriptionAmount: finalSubAmount,
    paymentStatus: pickNonEmpty(input.paymentStatus, existing?.paymentStatus || '', 60),
    subscriptionStartDate: pickNonEmpty(
      input.subscriptionStartDate,
      existing?.subscriptionStartDate || '',
      60
    ),
    subscriptionExpiryDate: pickNonEmpty(
      input.subscriptionExpiryDate,
      existing?.subscriptionExpiryDate || '',
      60
    ),
    commission: finalCommission,
    vendorJoinedStatus: input.vendorJoinedStatus || existing?.vendorJoinedStatus || 'Joined',
    verificationStatus: finalVerification,
    sourceWebsite,
    registrationDate: pickNonEmpty(input.registrationDate, existing?.registrationDate || now, 60),
    lastSyncDate: now,
    joinedCounted: true,
    verifiedCounted: finalVerification === 'Verified' || Boolean(existing?.verifiedCounted),
    subscriptionHistory: subscriptionHistory.slice(-50),
    verificationHistory: verificationHistory.slice(-50),
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  await patchFirestoreDoc('referred_vendors', docId, vendorRecord as any, true);
  const stats = await syncAgentCountersFromVendors(agent.agentId, agent.sourceCollection);

  return { vendor: vendorRecord, created: !existing, stats };
}

/**
 * Outbound HTTPS dispatch with exponential backoff retry and audit logging.
 */
export async function dispatchExternalPostWithRetry(params: {
  endpointPath: '/api/referrals/vendor-sync' | '/api/track-referral';
  headerName: 'x-webhook-secret' | 'x-api-key';
  secretValue: string;
  payload: Record<string, unknown>;
  eventType: string;
  referralId?: string;
  agentId?: string;
  externalVendorId?: string;
  sourceWebsite: string;
  apiBaseUrl: string;
  maxAttempts?: number;
}): Promise<{ ok: boolean; status: number; bodyText: string; attempts: number; log: ReferralSyncLog }> {
  const urlCheck = validateExternalHttpsUrl(params.apiBaseUrl);
  if (!urlCheck.ok) {
    const log = await recordSyncLog({
      direction: 'outbound',
      endpoint: params.endpointPath,
      eventType: params.eventType,
      sourceWebsite: params.sourceWebsite,
      targetUrl: params.apiBaseUrl,
      referralId: params.referralId,
      agentId: params.agentId,
      externalVendorId: params.externalVendorId,
      status: 'failed',
      httpStatus: 0,
      attempts: 0,
      errorMessage: urlCheck.error,
      payloadSnapshot: JSON.stringify(params.payload),
    });
    return { ok: false, status: 0, bodyText: urlCheck.error, attempts: 0, log };
  }

  const targetUrl = `${urlCheck.url.origin}${params.endpointPath}`;
  const maxAttempts = Math.min(Math.max(params.maxAttempts || 3, 1), 4);
  let lastStatus = 0;
  let lastBody = '';
  let lastError = '';

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(targetUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [params.headerName]: params.secretValue,
        },
        body: JSON.stringify(params.payload),
        redirect: 'manual',
        signal: AbortSignal.timeout(10000),
      });

      lastStatus = res.status;
      lastBody = (await res.text()).slice(0, 800);

      // Detect AI Studio preview cookie-redirect wall cleanly
      if (res.status >= 300 && res.status < 400) {
        lastError = `External endpoint redirected (HTTP ${res.status}). Use the deployed public HTTPS URL instead of an authenticated preview URL.`;
      } else if (res.ok) {
        const log = await recordSyncLog({
          direction: 'outbound',
          endpoint: params.endpointPath,
          eventType: params.eventType,
          sourceWebsite: params.sourceWebsite,
          targetUrl,
          referralId: params.referralId,
          agentId: params.agentId,
          externalVendorId: params.externalVendorId,
          status: 'success',
          httpStatus: res.status,
          attempts: attempt,
          responseSnippet: lastBody,
          payloadSnapshot: JSON.stringify(params.payload),
        });
        return { ok: true, status: res.status, bodyText: lastBody, attempts: attempt, log };
      } else {
        lastError = `HTTP ${res.status}: ${lastBody || res.statusText}`;
        // Do not retry 4xx client/auth errors
        if (res.status >= 400 && res.status < 500 && res.status !== 429) {
          break;
        }
      }
    } catch (err: any) {
      lastError = err?.message || 'Network request failed';
    }

    if (attempt < maxAttempts) {
      await new Promise((r) => setTimeout(r, 350 * Math.pow(2, attempt - 1)));
    }
  }

  const log = await recordSyncLog({
    direction: 'outbound',
    endpoint: params.endpointPath,
    eventType: params.eventType,
    sourceWebsite: params.sourceWebsite,
    targetUrl,
    referralId: params.referralId,
    agentId: params.agentId,
    externalVendorId: params.externalVendorId,
    status: 'failed',
    httpStatus: lastStatus,
    attempts: maxAttempts,
    errorMessage: lastError || 'External API sync failed',
    responseSnippet: lastBody,
    payloadSnapshot: JSON.stringify(params.payload),
  });

  return { ok: false, status: lastStatus, bodyText: lastBody || lastError, attempts: maxAttempts, log };
}
