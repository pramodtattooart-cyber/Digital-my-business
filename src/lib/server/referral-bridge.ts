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
export const AGENT_DASHBOARD_PORTAL_URL = 'https://jobconnect-pro.ai.studio';
export const JOB_PORTAL_API_BASE_URL =
  'https://ais-pre-6tw4f3thasmq275huwygg6-251363069032.asia-southeast1.run.app';
export const DEFAULT_EXTERNAL_API_BASE_URL = JOB_PORTAL_API_BASE_URL;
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

export function sanitizePhotoUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, 2048);
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Reject non-URLs and unsafe schemes like javascript: or data:
  }
  return '';
}

export function generateUniqueEventId(prefix: string = 'evt'): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
}

export function hashApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey.trim(), 'utf8').digest('hex');
}

export function generateVendorApiKey(): { rawKey: string; hash: string; prefix: string } {
  const rawKey = `dkg_live_${crypto.randomBytes(24).toString('hex')}`;
  return {
    rawKey,
    hash: hashApiKey(rawKey),
    prefix: `${rawKey.slice(0, 14)}...${rawKey.slice(-4)}`,
  };
}

interface RuntimeBridgeState {
  config: ExternalWebsiteConnection & { apiKeyHash?: string | null };
  processedEventIds: string[];
  inboundVendors: Map<string, ReferredVendorRecord>;
  syncLogs: ReferralSyncLog[];
  knownAgents: Map<string, VerifiedAgentIdentity>;
}

const GLOBAL_BRIDGE_KEY = '__DMB_REFERRAL_BRIDGE_RUNTIME_V2__';

export function getRuntimeBridgeState(): RuntimeBridgeState {
  const g = globalThis as Record<string, any>;
  if (!g[GLOBAL_BRIDGE_KEY]) {
    const envApiBase = process.env.EXTERNAL_AGENT_API_BASE_URL?.trim() || DEFAULT_EXTERNAL_API_BASE_URL;
    const envSourceSite = process.env.EXTERNAL_SOURCE_WEBSITE?.trim() || DEFAULT_EXTERNAL_WEBSITE_URL;
    const envCommission = Number(process.env.REFERRAL_DEFAULT_COMMISSION || 250);
    g[GLOBAL_BRIDGE_KEY] = {
      config: {
        id: EXTERNAL_CONNECTION_DOC_ID,
        websiteName: 'JobConnect Pro (Agent Portal)',
        websiteUrl: envSourceSite,
        apiBaseUrl: envApiBase,
        enabled: true,
        referralIdRequired: false,
        apiKeyHash: null,
        apiKeyPrefix: null,
        apiKeyUpdatedAt: null,
        hasGeneratedApiKey: false,
        connectionStatus: 'untested',
        apiConnectionStatus: 'untested',
        webhookAuthStatus:
          process.env.REFERRAL_WEBHOOK_SECRET ||
          process.env.REFERRAL_API_KEY ||
          process.env.EXTERNAL_AGENT_WEBHOOK_SECRET
            ? 'verified'
            : 'unconfigured',
        lastSuccessfulSyncAt: null,
        lastFailedSyncAt: null,
        lastErrorMessage: null,
        defaultCommission: Number.isFinite(envCommission) ? envCommission : 250,
      },
      processedEventIds: [],
      inboundVendors: new Map<string, ReferredVendorRecord>(),
      syncLogs: [],
      knownAgents: new Map<string, VerifiedAgentIdentity>(),
    } satisfies RuntimeBridgeState;
  }
  return g[GLOBAL_BRIDGE_KEY] as RuntimeBridgeState;
}

export function registerKnownAgentIdentity(agent: VerifiedAgentIdentity): void {
  const code = normalizeReferralCode(agent.referralId);
  if (!code) return;
  getRuntimeBridgeState().knownAgents.set(code, { ...agent, referralId: code });
}

export function hasProcessedEventId(eventId: string | undefined): boolean {
  if (!eventId) return false;
  return getRuntimeBridgeState().processedEventIds.includes(eventId);
}

export function markProcessedEventId(eventId: string | undefined): void {
  if (!eventId) return;
  const state = getRuntimeBridgeState();
  if (!state.processedEventIds.includes(eventId)) {
    state.processedEventIds.push(eventId);
    if (state.processedEventIds.length > 2000) {
      state.processedEventIds.splice(0, state.processedEventIds.length - 2000);
    }
  }
}

export function getRuntimeInboundVendorsByReferral(referralId: string): ReferredVendorRecord[] {
  const code = normalizeReferralCode(referralId);
  if (!code) return [];
  const list: ReferredVendorRecord[] = [];
  for (const v of getRuntimeBridgeState().inboundVendors.values()) {
    if (normalizeReferralCode(v.referralId) === code) {
      list.push(v);
    }
  }
  return list;
}

export function getRuntimeAllInboundVendors(): ReferredVendorRecord[] {
  return Array.from(getRuntimeBridgeState().inboundVendors.values());
}

export function getRuntimeSyncLogs(): ReferralSyncLog[] {
  return [...getRuntimeBridgeState().syncLogs];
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

/**
 * Unified constant-time API authentication for inbound server-to-server requests.
 * Accepts `x-api-key`, `x-webhook-secret`, or `Authorization: Bearer <apiKey>`
 * verified against REFERRAL_API_KEY, REFERRAL_WEBHOOK_SECRET, or the Admin-generated hashed API key.
 */
export function verifyInboundApiAuth(
  req: Request
): { ok: true; authMode: 'env_api_key' | 'env_webhook_secret' | 'managed_api_key' } | { ok: false; status: number; error: string } {
  const envApiKeys = [
    process.env.DUKAANGO_API_KEY?.trim() || '',
    process.env.VENDOR_SOURCE_API_KEY?.trim() || '',
    process.env.VENDOR_FEED_API_KEY?.trim() || '',
    process.env.REFERRAL_API_KEY?.trim() || '',
  ].filter(Boolean);
  const envWebhookSecret = process.env.REFERRAL_WEBHOOK_SECRET?.trim() || '';
  const managedHash = getRuntimeBridgeState().config.apiKeyHash || '';

  if (envApiKeys.length === 0 && !envWebhookSecret && !managedHash) {
    return {
      ok: false,
      status: 503,
      error:
        'Vendor API authentication is not configured yet. Generate an API Key in Admin Panel → Vendor API Integration Settings or set DUKAANGO_API_KEY / REFERRAL_API_KEY / REFERRAL_WEBHOOK_SECRET.',
    };
  }

  const headerApiKey = (req.headers.get('x-api-key') || '').trim();
  const headerWebhook = (req.headers.get('x-webhook-secret') || '').trim();
  const headerDukaango = (req.headers.get('x-dukaango-secret') || '').trim();
  const authHeader = (req.headers.get('authorization') || '').trim();
  const bearerApiKey =
    authHeader.startsWith('Bearer ') && !authHeader.slice(7).trim().includes('.')
      ? authHeader.slice(7).trim()
      : '';

  const candidates = [headerApiKey, headerWebhook, headerDukaango, bearerApiKey].filter(Boolean);
  if (candidates.length === 0) {
    return {
      ok: false,
      status: 401,
      error: 'Unauthorized: missing x-api-key or x-webhook-secret header.',
    };
  }

  for (const provided of candidates) {
    for (const secret of envApiKeys) {
      if (constantTimeEqual(provided, secret)) {
        return { ok: true, authMode: 'env_api_key' };
      }
    }
    if (envWebhookSecret && constantTimeEqual(provided, envWebhookSecret)) {
      return { ok: true, authMode: 'env_webhook_secret' };
    }
    if (managedHash && constantTimeEqual(hashApiKey(provided), managedHash)) {
      return { ok: true, authMode: 'managed_api_key' };
    }
  }

  return { ok: false, status: 401, error: 'Unauthorized: invalid API key or webhook secret.' };
}

export function verifyInboundApiKey(req: Request): { ok: true } | { ok: false; status: number; error: string } {
  const res = verifyInboundApiAuth(req);
  return res.ok ? { ok: true } : res;
}

export function verifyInboundWebhookSecret(
  req: Request
): { ok: true } | { ok: false; status: number; error: string } {
  const res = verifyInboundApiAuth(req);
  return res.ok ? { ok: true } : res;
}

export interface VerifiedAgentIdentity {
  agentId: string;
  agentName: string;
  referralId: string;
  role: string;
  status: string;
  sourceCollection: 'sena_members' | 'users' | 'external';
}

function isFirestorePermissionError(err: unknown): boolean {
  const msg = String((err as Error)?.message || err || '');
  return (
    msg.includes('(403)') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('Missing or insufficient permissions')
  );
}

/**
 * Authoritatively maps a referral code to its exact agent account.
 * NEVER falls back to a default agent or another agent.
 *
 * Security note: `sena_members` and `users` collections are PII-protected in
 * firestore.rules (admin/owner only). Skip direct Firestore queries when no
 * bearerToken is present so unauthenticated requests never trigger 403 errors.
 */
export async function findAgentByReferralCode(
  rawCode: string,
  bearerToken?: string
): Promise<VerifiedAgentIdentity | null> {
  const code = normalizeReferralCode(rawCode);
  if (!code) return null;

  if (bearerToken) {
    try {
      const senaMatches = await runEqualityQuery('sena_members', 'referralCode', code, 5, bearerToken);
      if (senaMatches.length > 0) {
        const agent = senaMatches[0];
        const resolved: VerifiedAgentIdentity = {
          agentId: String(agent.uid || agent.id),
          agentName: String(agent.name || agent.displayName || 'Verified Agent'),
          referralId: String(agent.referralCode || code).toUpperCase(),
          role: String(agent.role || 'Agent'),
          status: String(agent.status || 'Active'),
          sourceCollection: 'sena_members',
        };
        registerKnownAgentIdentity(resolved);
        return resolved;
      }
    } catch (err) {
      if (!isFirestorePermissionError(err)) {
        console.warn('Local sena_members lookup unavailable; falling back to external agent API.');
      }
    }

    try {
      const userMatches = await runEqualityQuery('users', 'referralCode', code, 5, bearerToken);
      if (userMatches.length > 0) {
        const u = userMatches[0];
        const resolved: VerifiedAgentIdentity = {
          agentId: String(u.uid || u.id),
          agentName: String(u.displayName || u.businessDetails?.ownerName || u.businessDetails?.name || 'Verified Agent'),
          referralId: String(u.referralCode || code).toUpperCase(),
          role: String(u.role || 'Agent'),
          status: String(u.businessDetails?.accountStatus || 'active'),
          sourceCollection: 'users',
        };
        registerKnownAgentIdentity(resolved);
        return resolved;
      }
    } catch (err) {
      if (!isFirestorePermissionError(err)) {
        console.warn('Local users referral lookup unavailable; falling back to external agent API.');
      }
    }
  }

  // Fallback to verified in-memory agent registry populated from authenticated lookups
  const cached = getRuntimeBridgeState().knownAgents.get(code);
  if (cached) return cached;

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

export async function getExternalConnectionConfig(
  bearerToken?: string
): Promise<ExternalWebsiteConnection> {
  const runtimeState = getRuntimeBridgeState();
  const doc = bearerToken
    ? await getFirestoreDoc('referral_bridge_config', EXTERNAL_CONNECTION_DOC_ID, bearerToken).catch(() => null)
    : null;
  const envApiBase = process.env.EXTERNAL_AGENT_API_BASE_URL?.trim() || DEFAULT_EXTERNAL_API_BASE_URL;
  const envSourceSite = process.env.EXTERNAL_SOURCE_WEBSITE?.trim() || DEFAULT_EXTERNAL_WEBSITE_URL;
  const envCommission = Number(process.env.REFERRAL_DEFAULT_COMMISSION || 250);

  if (!doc) {
    const { apiKeyHash: _omit, ...publicRuntime } = runtimeState.config;
    return {
      ...publicRuntime,
      hasGeneratedApiKey: Boolean(runtimeState.config.apiKeyHash),
    };
  }

  const persistedHash = typeof doc.apiKeyHash === 'string' && doc.apiKeyHash.trim() ? doc.apiKeyHash.trim() : null;
  if (persistedHash) {
    runtimeState.config.apiKeyHash = persistedHash;
  }

  const merged: ExternalWebsiteConnection = {
    id: EXTERNAL_CONNECTION_DOC_ID,
    websiteName: String(doc.websiteName || 'JobConnect Pro (Agent Portal)'),
    websiteUrl: String(doc.websiteUrl || envSourceSite),
    apiBaseUrl: String(doc.apiBaseUrl || envApiBase),
    enabled: doc.enabled !== false,
    referralIdRequired: Boolean(doc.referralIdRequired),
    apiKeyPrefix: typeof doc.apiKeyPrefix === 'string' ? doc.apiKeyPrefix : runtimeState.config.apiKeyPrefix || null,
    apiKeyUpdatedAt: typeof doc.apiKeyUpdatedAt === 'string' ? doc.apiKeyUpdatedAt : runtimeState.config.apiKeyUpdatedAt || null,
    hasGeneratedApiKey: Boolean(persistedHash || runtimeState.config.apiKeyHash),
    connectionStatus: doc.connectionStatus || 'untested',
    apiConnectionStatus: doc.apiConnectionStatus || 'untested',
    webhookAuthStatus:
      doc.webhookAuthStatus ||
      (persistedHash || process.env.REFERRAL_WEBHOOK_SECRET || process.env.REFERRAL_API_KEY
        ? 'verified'
        : 'unconfigured'),
    lastSuccessfulSyncAt: doc.lastSuccessfulSyncAt || null,
    lastFailedSyncAt: doc.lastFailedSyncAt || null,
    lastErrorMessage: doc.lastErrorMessage || null,
    defaultCommission:
      typeof doc.defaultCommission === 'number'
        ? doc.defaultCommission
        : Number.isFinite(envCommission)
        ? envCommission
        : 250,
    updatedAt: doc.updatedAt || undefined,
  };

  runtimeState.config = {
    ...merged,
    apiKeyHash: persistedHash || runtimeState.config.apiKeyHash || null,
  };

  return merged;
}

export async function updateExternalConnectionConfig(
  patch: Partial<ExternalWebsiteConnection> & { apiKeyHash?: string | null },
  bearerToken?: string
): Promise<ExternalWebsiteConnection> {
  const runtimeState = getRuntimeBridgeState();
  const current = await getExternalConnectionConfig(bearerToken);
  const nextApiKeyHash =
    patch.apiKeyHash !== undefined ? patch.apiKeyHash : runtimeState.config.apiKeyHash || null;

  const fullDoc = {
    ...current,
    ...patch,
    id: EXTERNAL_CONNECTION_DOC_ID,
    apiKeyHash: nextApiKeyHash,
    hasGeneratedApiKey: Boolean(nextApiKeyHash),
    updatedAt: new Date().toISOString(),
  };

  runtimeState.config = fullDoc;

  if (bearerToken) {
    await patchFirestoreDoc('referral_bridge_config', EXTERNAL_CONNECTION_DOC_ID, fullDoc as any, true, bearerToken).catch(
      (err) => {
        if (!isFirestorePermissionError(err)) {
          console.error('updateExternalConnectionConfig Firestore write error:', err);
        }
      }
    );
  }

  const { apiKeyHash: _omit, ...publicView } = fullDoc;
  return publicView;
}

/**
 * Resolves commission dynamically from existing subscription_plans config or bridge config.
 * Never invents a random hardcoded number.
 */
export async function resolveConfiguredCommission(
  subscriptionPlan?: string,
  subscriptionAmount?: number,
  bearerToken?: string
): Promise<number> {
  try {
    if (bearerToken && subscriptionPlan && subscriptionPlan.toLowerCase() !== 'free') {
      const plans = await runEqualityQuery('subscription_plans', 'isActive', true, 50, bearerToken);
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
    const cfg = await getExternalConnectionConfig(bearerToken);
    if (typeof cfg.defaultCommission === 'number' && cfg.defaultCommission >= 0) {
      return cfg.defaultCommission;
    }
  } catch (err) {
    if (!isFirestorePermissionError(err)) {
      console.error('resolveConfiguredCommission error:', (err as Error)?.message || err);
    }
  }
  const envDefault = Number(process.env.REFERRAL_DEFAULT_COMMISSION || 0);
  return Number.isFinite(envDefault) && envDefault >= 0 ? envDefault : 0;
}

export async function recordSyncLog(
  entry: Omit<ReferralSyncLog, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
  bearerToken?: string
): Promise<ReferralSyncLog> {
  const now = new Date().toISOString();
  const id = entry.id || `sync_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const fullLog: ReferralSyncLog = {
    ...entry,
    id,
    createdAt: now,
    updatedAt: now,
  };

  // Always retain in server runtime log buffer so Admin sees both inbound webhooks & outbound dispatches
  const runtimeState = getRuntimeBridgeState();
  const existingIdx = runtimeState.syncLogs.findIndex((l) => l.id === id);
  if (existingIdx >= 0) {
    runtimeState.syncLogs[existingIdx] = fullLog;
  } else {
    runtimeState.syncLogs.unshift(fullLog);
    if (runtimeState.syncLogs.length > 200) {
      runtimeState.syncLogs.length = 200;
    }
  }

  if (entry.status === 'success') {
    runtimeState.config.connectionStatus = 'connected';
    runtimeState.config.apiConnectionStatus = 'ok';
    runtimeState.config.lastSuccessfulSyncAt = now;
    runtimeState.config.lastErrorMessage = null;
  } else if (entry.status === 'failed') {
    runtimeState.config.lastFailedSyncAt = now;
    runtimeState.config.lastErrorMessage = entry.errorMessage || 'Sync request failed';
  }

  if (!bearerToken) {
    return fullLog;
  }
  try {
    await patchFirestoreDoc('referral_sync_logs', id, fullLog as any, true, bearerToken);
    if (entry.status === 'success') {
      await updateExternalConnectionConfig(
        {
          connectionStatus: 'connected',
          apiConnectionStatus: 'ok',
          lastSuccessfulSyncAt: now,
          lastErrorMessage: null,
        },
        bearerToken
      );
    } else if (entry.status === 'failed') {
      await updateExternalConnectionConfig(
        {
          lastFailedSyncAt: now,
          lastErrorMessage: entry.errorMessage || 'Sync request failed',
        },
        bearerToken
      );
    }
  } catch (err) {
    if (!isFirestorePermissionError(err)) {
      console.error('recordSyncLog error:', (err as Error)?.message || err);
    }
  }
  return fullLog;
}

/**
 * Recomputes live, non-duplicated referral counters for an agent from `referred_vendors`.
 */
export async function syncAgentCountersFromVendors(
  agentId: string,
  sourceCollection: 'sena_members' | 'users' = 'sena_members',
  bearerToken?: string
) {
  const agentVendors = (await runEqualityQuery(
    'referred_vendors',
    'agentId',
    agentId,
    300,
    bearerToken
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
    true,
    bearerToken
  ).catch((err) => {
    if (!isFirestorePermissionError(err)) {
      console.error(`Failed updating counters on ${sourceCollection}/${agentId}:`, (err as Error)?.message || err);
    }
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
  photoUrl?: string;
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
  lastUpdatedDate?: string;
  eventId?: string;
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
  agent: VerifiedAgentIdentity,
  options?: { bearerToken?: string; allowReassign?: boolean }
): Promise<{
  vendor: ReferredVendorRecord;
  created: boolean;
  deduplicated: boolean;
  eventId: string;
  stats: ReturnType<typeof computeAgentReferralStats>;
}> {
  const bearerToken = options?.bearerToken;
  const runtimeState = getRuntimeBridgeState();
  const sourceWebsite =
    sanitizeString(input.sourceWebsite || input.website, 200) || DEFAULT_EXTERNAL_WEBSITE_URL;
  const docId = buildVendorDocId(sourceWebsite, input.externalVendorId);
  const incomingEventId = sanitizeString(input.eventId, 120) || generateUniqueEventId();

  const firestoreExisting = bearerToken
    ? ((await getFirestoreDoc('referred_vendors', docId, bearerToken).catch(() => null)) as ReferredVendorRecord | null)
    : null;
  const existing = firestoreExisting || runtimeState.inboundVendors.get(docId) || null;
  const now = new Date().toISOString();

  // Event-level idempotency: if this exact eventId was already applied to this vendor, return immediately
  const existingEvents = Array.isArray(existing?.processedEventIds) ? existing.processedEventIds : [];
  if (
    existing &&
    input.eventId &&
    (existing.lastEventId === incomingEventId ||
      existingEvents.includes(incomingEventId) ||
      hasProcessedEventId(incomingEventId))
  ) {
    const existingList = getRuntimeInboundVendorsByReferral(agent.referralId);
    return {
      vendor: existing,
      created: false,
      deduplicated: true,
      eventId: incomingEventId,
      stats: computeAgentReferralStats(existingList.length > 0 ? existingList : [existing]),
    };
  }

  // Prevent re-assigning an existing vendor to a different agent silently on external webhooks
  if (!options?.allowReassign && existing && existing.agentId && existing.agentId !== agent.agentId) {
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
      : await resolveConfiguredCommission(finalSubPlan, finalSubAmount, bearerToken);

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

  const resolvedPhotoUrl =
    sanitizePhotoUrl(input.photoUrl) ||
    sanitizePhotoUrl(input.logo) ||
    sanitizePhotoUrl(existing?.photoUrl) ||
    sanitizePhotoUrl(existing?.logo);

  const nextProcessedEvents = [...existingEvents, incomingEventId].slice(-50);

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
    photoUrl: resolvedPhotoUrl,
    logo: resolvedPhotoUrl || pickNonEmpty(input.logo, existing?.logo || '', 2048),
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
    lastUpdatedDate: pickNonEmpty(input.lastUpdatedDate, now, 60),
    lastSyncDate: now,
    lastEventId: incomingEventId,
    processedEventIds: nextProcessedEvents,
    joinedCounted: true,
    verifiedCounted: finalVerification === 'Verified' || Boolean(existing?.verifiedCounted),
    subscriptionHistory: subscriptionHistory.slice(-50),
    verificationHistory: verificationHistory.slice(-50),
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  // Always update server runtime mirror (strictly keyed by docId -> prevents duplicate externalVendorId)
  runtimeState.inboundVendors.set(docId, vendorRecord);
  markProcessedEventId(incomingEventId);

  if (bearerToken) {
    await patchFirestoreDoc('referred_vendors', docId, vendorRecord as any, true, bearerToken);
  }

  const stats =
    !bearerToken || agent.sourceCollection === 'external'
      ? computeAgentReferralStats(getRuntimeInboundVendorsByReferral(agent.referralId))
      : await syncAgentCountersFromVendors(agent.agentId, agent.sourceCollection, bearerToken);

  return {
    vendor: vendorRecord,
    created: !existing,
    deduplicated: false,
    eventId: incomingEventId,
    stats,
  };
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
  eventId?: string;
  referralId?: string;
  agentId?: string;
  externalVendorId?: string;
  sourceWebsite: string;
  apiBaseUrl: string;
  maxAttempts?: number;
  bearerToken?: string;
}): Promise<{ ok: boolean; status: number; bodyText: string; attempts: number; log: ReferralSyncLog }> {
  const eventId = params.eventId || String(params.payload.eventId || generateUniqueEventId());
  const urlCheck = validateExternalHttpsUrl(params.apiBaseUrl);
  if (!urlCheck.ok) {
    const log = await recordSyncLog(
      {
        eventId,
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
      },
      params.bearerToken
    );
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
          'x-event-id': eventId,
        },
        body: JSON.stringify({ ...params.payload, eventId }),
        redirect: 'manual',
        signal: AbortSignal.timeout(10000),
      });

      lastStatus = res.status;
      lastBody = (await res.text()).slice(0, 800);

      // Detect AI Studio preview cookie-redirect wall cleanly — break immediately so direct fallback runs fast
      if (res.status >= 300 && res.status < 400) {
        lastError = `External endpoint redirected (HTTP ${res.status}). Use the deployed public HTTPS URL or direct Job Portal bridge.`;
        break;
      } else if (res.ok) {
        const log = await recordSyncLog(
          {
            eventId,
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
          },
          params.bearerToken
        );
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

  const log = await recordSyncLog(
    {
      eventId,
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
    },
    params.bearerToken
  );

  return { ok: false, status: lastStatus, bodyText: lastBody || lastError, attempts: maxAttempts, log };
}
