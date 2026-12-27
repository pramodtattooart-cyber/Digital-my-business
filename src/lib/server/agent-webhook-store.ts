import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { getFirestoreDoc, patchFirestoreDoc } from '@/lib/server/firestore-rest';

export const AGENT_WEBHOOK_EVENTS = [
  'vendor.profile_updated',
  'vendor.created',
  'vendor.verified',
  'vendor.subscription_updated',
] as const;

export type AgentWebhookEvent = (typeof AGENT_WEBHOOK_EVENTS)[number];

export interface AgentWebhookConfig {
  enabled: boolean;
  targetUrl: string;
  headerName: string;
  storedSecret: string;
  secretPrefix: string | null;
  secretUpdatedAt: string | null;
  events: AgentWebhookEvent[];
  updatedAt: string | null;
  lastDeliveryAt: string | null;
  lastDeliveryStatus: number | null;
  lastDeliveryOk: boolean | null;
}

export interface AgentWebhookPublicConfig {
  enabled: boolean;
  targetUrl: string;
  headerName: string;
  hasSecret: boolean;
  secretSource: 'env' | 'stored' | 'none';
  secretPrefix: string | null;
  secretUpdatedAt: string | null;
  events: AgentWebhookEvent[];
  updatedAt: string | null;
  lastDeliveryAt: string | null;
  lastDeliveryStatus: number | null;
  lastDeliveryOk: boolean | null;
}

export interface AgentWebhookDeliveryLog {
  id: string;
  eventId: string;
  event: string;
  targetUrl: string;
  vendorId: string;
  vendorName: string;
  referralId: string;
  ok: boolean;
  status: number;
  latencyMs: number;
  attempts: number;
  responseSnippet: string;
  error: string | null;
  createdAt: string;
}

export interface AgentWebhookVendorPayload {
  vendorId: string;
  referralId: string;
  agentName: string;
  vendorName: string;
  ownerName: string;
  shopName: string;
  mobile: string;
  whatsapp: string;
  email: string;
  category: string;
  tagline: string;
  description: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  website: string;
  sourceWebsite: string;
  photoUrl: string;
  logo: string;
  banner: string;
  slug: string;
  hasSubscription: boolean;
  subscriptionStatus: string;
  subscriptionPlan: string;
  subscriptionAmount: number;
  paymentStatus: string;
  verificationStatus: string;
  kycStatus: string;
  status: string;
  googleRating: number | null;
  googleReviewCount: number | null;
  googleMapsUri: string;
  socialLinks: {
    whatsapp: string;
    instagram: string;
    facebook: string;
    youtube: string;
  };
  updatedAt: string;
}

export interface AgentWebhookEnvelope {
  eventId: string;
  event: AgentWebhookEvent | 'webhook.test';
  sentAt: string;
  source: string;
  vendor: AgentWebhookVendorPayload;
}

export interface AgentWebhookDispatchResult {
  ok: boolean;
  status: number;
  latencyMs: number;
  attempts: number;
  responseSnippet: string;
  error: string | null;
  log?: AgentWebhookDeliveryLog;
}

const FIRESTORE_CONFIG_COLLECTION = 'referral_bridge_config';
const FIRESTORE_CONFIG_DOC_ID = 'agent_webhook_settings';
const TMP_DIR = '/tmp/dmb-agent-webhooks';
const TMP_CONFIG_FILE = path.join(TMP_DIR, 'config.json');
const TMP_LOGS_FILE = path.join(TMP_DIR, 'logs.json');
const MAX_LOGS = 100;
const REQUEST_TIMEOUT_MS = 10_000;
const MAX_ATTEMPTS = 2;

const DEFAULT_CONFIG: AgentWebhookConfig = {
  enabled: false,
  targetUrl: '',
  headerName: 'x-webhook-secret',
  storedSecret: '',
  secretPrefix: null,
  secretUpdatedAt: null,
  events: [...AGENT_WEBHOOK_EVENTS],
  updatedAt: null,
  lastDeliveryAt: null,
  lastDeliveryStatus: null,
  lastDeliveryOk: null,
};

declare global {
  // eslint-disable-next-line no-var
  var __dmbAgentWebhookConfig: AgentWebhookConfig | undefined;
  // eslint-disable-next-line no-var
  var __dmbAgentWebhookLogs: AgentWebhookDeliveryLog[] | undefined;
}

function ensureTmpDir(): void {
  try {
    fs.mkdirSync(TMP_DIR, { recursive: true });
  } catch {
    // Non-fatal in read-only runtimes
  }
}

function cleanText(value: unknown, maxLen: number = 300): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function cleanSafeUrl(value: unknown, maxLen: number = 500): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim().slice(0, maxLen);
  if (!trimmed) return '';
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return '';
}

export function sanitizeHeaderName(raw: unknown): string {
  const cleaned = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '');
  if (!cleaned || cleaned.length < 3 || cleaned.length > 64) {
    return 'x-webhook-secret';
  }
  // Never allow overriding transport or auth headers dangerously
  if (
    cleaned === 'host' ||
    cleaned === 'content-length' ||
    cleaned === 'content-type' ||
    cleaned === 'connection' ||
    cleaned === 'transfer-encoding'
  ) {
    return 'x-webhook-secret';
  }
  return cleaned;
}

function sanitizeEvents(raw: unknown): AgentWebhookEvent[] {
  if (!Array.isArray(raw)) return [...AGENT_WEBHOOK_EVENTS];
  const allowed = new Set<string>(AGENT_WEBHOOK_EVENTS);
  const filtered = raw
    .map((item) => String(item || '').trim())
    .filter((item): item is AgentWebhookEvent => allowed.has(item));
  return filtered.length > 0 ? Array.from(new Set(filtered)) : [];
}

function isPrivateOrBlockedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function isPrivateOrBlockedIpv6(rawHost: string): boolean {
  const host = rawHost.replace(/^\[|\]$/g, '').toLowerCase();
  if (host === '::' || host === '::1' || host === '0:0:0:0:0:0:0:1') return true;
  if (host.startsWith('fc') || host.startsWith('fd')) return true; // unique local
  if (
    host.startsWith('fe8') ||
    host.startsWith('fe9') ||
    host.startsWith('fea') ||
    host.startsWith('feb')
  ) {
    return true; // link-local
  }
  if (host.startsWith('::ffff:')) {
    const mapped = host.slice('::ffff:'.length);
    if (net.isIPv4(mapped)) {
      return isPrivateOrBlockedIpv4(mapped);
    }
    const hexMatch = mapped.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hexMatch) {
      const hi = parseInt(hexMatch[1], 16);
      const lo = parseInt(hexMatch[2], 16);
      const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
      return isPrivateOrBlockedIpv4(ipv4);
    }
    return true;
  }
  return false;
}

/**
 * Validates outbound webhook URL:
 * - Must use HTTPS
 * - Rejects embedded credentials
 * - Blocks localhost, internal domains, loopback, link-local, metadata, and private IPs
 */
export function validateWebhookHttpsUrl(
  rawUrl: string
): { valid: true; normalizedUrl: string } | { valid: false; error: string } {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return { valid: false, error: 'Webhook URL is required.' };
  }
  if (trimmed.length > 500) {
    return { valid: false, error: 'Webhook URL is too long (max 500 characters).' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Enter a valid HTTPS webhook URL.' };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, error: 'Webhook URL must use HTTPS (https://...).' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, error: 'Webhook URL must not include embedded credentials.' };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!hostname) {
    return { valid: false, error: 'Webhook URL hostname is missing.' };
  }

  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname === 'metadata.google.internal'
  ) {
    return { valid: false, error: 'Local or internal hostnames are not allowed.' };
  }

  const ipVersion = net.isIP(hostname.replace(/^\[|\]$/g, ''));
  if (ipVersion === 4 && isPrivateOrBlockedIpv4(hostname)) {
    return { valid: false, error: 'Private or loopback IP addresses are not allowed.' };
  }
  if (ipVersion === 6 && isPrivateOrBlockedIpv6(hostname)) {
    return { valid: false, error: 'Private or loopback IPv6 addresses are not allowed.' };
  }

  return { valid: true, normalizedUrl: parsed.toString() };
}

export function generateWebhookSecret(): string {
  return `whsec_${crypto.randomBytes(24).toString('hex')}`;
}

export function buildSecretPrefix(secret: string): string | null {
  const trimmed = secret.trim();
  if (!trimmed) return null;
  if (trimmed.length <= 10) return `${trimmed.slice(0, 4)}••••`;
  return `${trimmed.slice(0, 10)}••••`;
}

function normalizeConfig(raw: any): AgentWebhookConfig {
  const storedSecret = cleanText(raw?.storedSecret, 256);
  const events = Array.isArray(raw?.events) ? sanitizeEvents(raw.events) : [...AGENT_WEBHOOK_EVENTS];
  return {
    enabled: Boolean(raw?.enabled),
    targetUrl: cleanText(raw?.targetUrl, 500),
    headerName: sanitizeHeaderName(raw?.headerName),
    storedSecret,
    secretPrefix: storedSecret ? buildSecretPrefix(storedSecret) : cleanText(raw?.secretPrefix, 40) || null,
    secretUpdatedAt: cleanText(raw?.secretUpdatedAt, 64) || null,
    events,
    updatedAt: cleanText(raw?.updatedAt, 64) || null,
    lastDeliveryAt: cleanText(raw?.lastDeliveryAt, 64) || null,
    lastDeliveryStatus:
      typeof raw?.lastDeliveryStatus === 'number' && Number.isFinite(raw.lastDeliveryStatus)
        ? raw.lastDeliveryStatus
        : null,
    lastDeliveryOk: typeof raw?.lastDeliveryOk === 'boolean' ? raw.lastDeliveryOk : null,
  };
}

function readTmpConfig(): AgentWebhookConfig | null {
  try {
    if (!fs.existsSync(TMP_CONFIG_FILE)) return null;
    const raw = JSON.parse(fs.readFileSync(TMP_CONFIG_FILE, 'utf8'));
    return normalizeConfig(raw);
  } catch {
    return null;
  }
}

function writeTmpConfig(cfg: AgentWebhookConfig): void {
  try {
    ensureTmpDir();
    fs.writeFileSync(TMP_CONFIG_FILE, JSON.stringify(cfg, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    });
  } catch {
    // Non-fatal in read-only runtimes
  }
}

function readLogsFromStorage(): AgentWebhookDeliveryLog[] {
  if (Array.isArray(globalThis.__dmbAgentWebhookLogs)) {
    return globalThis.__dmbAgentWebhookLogs;
  }
  try {
    if (fs.existsSync(TMP_LOGS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(TMP_LOGS_FILE, 'utf8'));
      if (Array.isArray(parsed)) {
        globalThis.__dmbAgentWebhookLogs = parsed.slice(0, MAX_LOGS);
        return globalThis.__dmbAgentWebhookLogs;
      }
    }
  } catch {
    // Non-fatal
  }
  globalThis.__dmbAgentWebhookLogs = [];
  return globalThis.__dmbAgentWebhookLogs;
}

function persistLogs(logs: AgentWebhookDeliveryLog[]): void {
  const capped = logs.slice(0, MAX_LOGS);
  globalThis.__dmbAgentWebhookLogs = capped;
  try {
    ensureTmpDir();
    fs.writeFileSync(TMP_LOGS_FILE, JSON.stringify(capped, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    });
  } catch {
    // Non-fatal
  }
}

function appendLog(entry: AgentWebhookDeliveryLog): void {
  const current = readLogsFromStorage();
  persistLogs([entry, ...current]);
}

export function getAgentWebhookLogs(): AgentWebhookDeliveryLog[] {
  return [...readLogsFromStorage()];
}

export function clearAgentWebhookLogs(): void {
  persistLogs([]);
}

function getEnvWebhookSecret(): string {
  return (process.env.AGENT_WEBHOOK_SECRET || '').trim();
}

export async function getAgentWebhookConfig(bearerToken?: string): Promise<AgentWebhookConfig> {
  if (bearerToken && !bearerToken.startsWith('dkg_')) {
    try {
      const remote = await getFirestoreDoc(
        FIRESTORE_CONFIG_COLLECTION,
        FIRESTORE_CONFIG_DOC_ID,
        bearerToken
      );
      if (remote) {
        const merged = normalizeConfig(remote);
        globalThis.__dmbAgentWebhookConfig = merged;
        writeTmpConfig(merged);
        return merged;
      }
    } catch {
      // Fall back to local cache
    }
  }

  if (globalThis.__dmbAgentWebhookConfig) {
    return globalThis.__dmbAgentWebhookConfig;
  }

  const fromTmp = readTmpConfig();
  if (fromTmp) {
    globalThis.__dmbAgentWebhookConfig = fromTmp;
    return fromTmp;
  }

  globalThis.__dmbAgentWebhookConfig = { ...DEFAULT_CONFIG };
  return globalThis.__dmbAgentWebhookConfig;
}

export function toPublicAgentWebhookConfig(cfg: AgentWebhookConfig): AgentWebhookPublicConfig {
  const envSecret = getEnvWebhookSecret();
  const hasEnv = Boolean(envSecret);
  const hasStored = Boolean(cfg.storedSecret);
  const activeSource: 'env' | 'stored' | 'none' = hasEnv ? 'env' : hasStored ? 'stored' : 'none';
  const activePrefix = hasEnv
    ? buildSecretPrefix(envSecret)
    : hasStored
      ? buildSecretPrefix(cfg.storedSecret)
      : null;

  return {
    enabled: cfg.enabled,
    targetUrl: cfg.targetUrl,
    headerName: cfg.headerName,
    hasSecret: hasEnv || hasStored,
    secretSource: activeSource,
    secretPrefix: activePrefix,
    secretUpdatedAt: cfg.secretUpdatedAt,
    events: cfg.events,
    updatedAt: cfg.updatedAt,
    lastDeliveryAt: cfg.lastDeliveryAt,
    lastDeliveryStatus: cfg.lastDeliveryStatus,
    lastDeliveryOk: cfg.lastDeliveryOk,
  };
}

export async function getPublicAgentWebhookConfig(
  bearerToken?: string
): Promise<AgentWebhookPublicConfig> {
  const cfg = await getAgentWebhookConfig(bearerToken);
  return toPublicAgentWebhookConfig(cfg);
}

export async function updateAgentWebhookConfig(
  patch: Partial<{
    enabled: boolean;
    targetUrl: string;
    headerName: string;
    storedSecret: string;
    secretUpdatedAt: string | null;
    events: AgentWebhookEvent[];
    lastDeliveryAt: string | null;
    lastDeliveryStatus: number | null;
    lastDeliveryOk: boolean | null;
  }>,
  bearerToken?: string
): Promise<AgentWebhookConfig> {
  const current = await getAgentWebhookConfig(bearerToken);
  const nextSecret =
    patch.storedSecret !== undefined ? cleanText(patch.storedSecret, 256) : current.storedSecret;

  const updated: AgentWebhookConfig = normalizeConfig({
    ...current,
    ...patch,
    headerName: patch.headerName !== undefined ? sanitizeHeaderName(patch.headerName) : current.headerName,
    events: patch.events !== undefined ? sanitizeEvents(patch.events) : current.events,
    storedSecret: nextSecret,
    secretPrefix: nextSecret ? buildSecretPrefix(nextSecret) : null,
    updatedAt: new Date().toISOString(),
  });

  globalThis.__dmbAgentWebhookConfig = updated;
  writeTmpConfig(updated);

  if (bearerToken && !bearerToken.startsWith('dkg_')) {
    try {
      await patchFirestoreDoc(
        FIRESTORE_CONFIG_COLLECTION,
        FIRESTORE_CONFIG_DOC_ID,
        {
          enabled: updated.enabled,
          targetUrl: updated.targetUrl,
          headerName: updated.headerName,
          storedSecret: updated.storedSecret,
          secretPrefix: updated.secretPrefix,
          secretUpdatedAt: updated.secretUpdatedAt,
          events: updated.events,
          updatedAt: updated.updatedAt,
          lastDeliveryAt: updated.lastDeliveryAt,
          lastDeliveryStatus: updated.lastDeliveryStatus,
          lastDeliveryOk: updated.lastDeliveryOk,
        },
        true,
        bearerToken
      );
    } catch {
      // Cache still holds updated config
    }
  }

  return updated;
}

function getEffectiveSecret(cfg: AgentWebhookConfig): string {
  return getEnvWebhookSecret() || cfg.storedSecret || '';
}

export function normalizeWebhookVendor(raw: any): AgentWebhookVendorPayload {
  const vendorId =
    cleanText(raw?.vendorId, 128) ||
    cleanText(raw?.externalVendorId, 128) ||
    cleanText(raw?.uid, 128) ||
    cleanText(raw?.id, 128) ||
    '';

  const shopName =
    cleanText(raw?.shopName, 180) ||
    cleanText(raw?.businessName, 180) ||
    cleanText(raw?.vendorName, 180) ||
    cleanText(raw?.displayName, 180) ||
    '';

  const vendorName = cleanText(raw?.vendorName, 160) || shopName || 'Business Vendor';
  const ownerName =
    cleanText(raw?.ownerName, 160) || cleanText(raw?.displayName, 160) || vendorName;

  const referralId =
    cleanText(raw?.referralId, 60) ||
    cleanText(raw?.referredByCode, 60) ||
    cleanText(raw?.referId, 60) ||
    cleanText(raw?.agentCode, 60) ||
    '';

  const plan =
    cleanText(raw?.subscriptionPlan, 120) ||
    cleanText(raw?.planName, 120) ||
    cleanText(raw?.plan, 120) ||
    '';

  const amountNum = Number(raw?.subscriptionAmount ?? raw?.planPrice ?? 0);
  const ratingRaw = raw?.googleRating ?? raw?.rating ?? null;
  const ratingNum =
    ratingRaw !== null && ratingRaw !== '' && Number.isFinite(Number(ratingRaw))
      ? Number(ratingRaw)
      : null;
  const reviewsRaw = raw?.googleReviewCount ?? raw?.reviewCount ?? null;
  const reviewsNum =
    reviewsRaw !== null && reviewsRaw !== '' && Number.isFinite(Number(reviewsRaw))
      ? Number(reviewsRaw)
      : null;

  const rawSocial = raw?.socialLinks && typeof raw.socialLinks === 'object' ? raw.socialLinks : {};

  return {
    vendorId,
    referralId: referralId.toUpperCase(),
    agentName: cleanText(raw?.agentName, 120),
    vendorName,
    ownerName,
    shopName: shopName || vendorName,
    mobile: cleanText(raw?.mobile || raw?.phone || raw?.phoneNumber, 32),
    whatsapp: cleanText(raw?.whatsapp || rawSocial?.whatsapp || raw?.mobile, 32),
    email: cleanText(raw?.email, 160),
    category: cleanText(raw?.category || raw?.businessCategory, 120) || 'General Business',
    tagline: cleanText(raw?.tagline, 200),
    description: cleanText(raw?.description || raw?.about, 1200),
    address: cleanText(raw?.address, 400),
    city: cleanText(raw?.city, 100),
    state: cleanText(raw?.state, 100),
    pincode: cleanText(raw?.pincode || raw?.zipCode, 20),
    website: cleanSafeUrl(raw?.website, 300),
    sourceWebsite: cleanSafeUrl(raw?.sourceWebsite || raw?.storeUrl, 300),
    photoUrl: cleanSafeUrl(raw?.photoUrl || raw?.logo || raw?.profileImage, 400),
    logo: cleanSafeUrl(raw?.logo || raw?.photoUrl, 400),
    banner: cleanSafeUrl(raw?.banner || raw?.coverImage, 400),
    slug: cleanText(raw?.slug || raw?.storeSlug, 120),
    hasSubscription: Boolean(
      raw?.hasSubscription ||
        (plan && !['free', 'none'].includes(plan.toLowerCase())) ||
        String(raw?.subscriptionStatus || '').toLowerCase() === 'active'
    ),
    subscriptionStatus: cleanText(raw?.subscriptionStatus, 40) || 'free',
    subscriptionPlan: plan,
    subscriptionAmount: Number.isFinite(amountNum) && amountNum >= 0 ? amountNum : 0,
    paymentStatus: cleanText(raw?.paymentStatus, 40) || 'pending',
    verificationStatus: cleanText(raw?.verificationStatus, 40) || 'pending',
    kycStatus: cleanText(raw?.kycStatus, 40) || 'pending',
    status: cleanText(raw?.status || raw?.approvalStatus, 40) || 'active',
    googleRating: ratingNum,
    googleReviewCount: reviewsNum,
    googleMapsUri: cleanSafeUrl(raw?.googleMapsUri, 400),
    socialLinks: {
      whatsapp: cleanText(rawSocial?.whatsapp || raw?.whatsapp, 120),
      instagram: cleanSafeUrl(rawSocial?.instagram, 300),
      facebook: cleanSafeUrl(rawSocial?.facebook, 300),
      youtube: cleanSafeUrl(rawSocial?.youtube, 300),
    },
    updatedAt: cleanText(raw?.updatedAt || raw?.lastUpdatedDate, 64) || new Date().toISOString(),
  };
}

export function buildWebhookEnvelope(
  event: AgentWebhookEvent | 'webhook.test',
  rawVendor: any,
  eventId?: string
): AgentWebhookEnvelope {
  const vendor = normalizeWebhookVendor(rawVendor);
  return {
    eventId: eventId || `evt_${crypto.randomBytes(10).toString('hex')}`,
    event,
    sentAt: new Date().toISOString(),
    source: 'digital-my-business',
    vendor,
  };
}

async function sendSignedWebhook(
  cfg: AgentWebhookConfig,
  envelope: AgentWebhookEnvelope
): Promise<AgentWebhookDispatchResult> {
  const urlCheck = validateWebhookHttpsUrl(cfg.targetUrl);
  if (!urlCheck.valid) {
    return {
      ok: false,
      status: 0,
      latencyMs: 0,
      attempts: 0,
      responseSnippet: '',
      error: urlCheck.error,
    };
  }

  const secret = getEffectiveSecret(cfg);
  const bodyJson = JSON.stringify(envelope);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signaturePayload = `${timestamp}.${bodyJson}`;
  const signature = secret
    ? `sha256=${crypto.createHmac('sha256', secret).update(signaturePayload).digest('hex')}`
    : '';

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'User-Agent': 'DigitalMyBusiness-Webhook/1.0',
    'x-webhook-event': envelope.event,
    'x-webhook-id': envelope.eventId,
    'x-webhook-timestamp': timestamp,
  };

  if (secret) {
    headers['x-webhook-signature'] = signature;
    headers[sanitizeHeaderName(cfg.headerName)] = secret;
  }

  const startedAt = Date.now();
  let lastStatus = 0;
  let lastSnippet = '';
  let lastError: string | null = null;
  let attempts = 0;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    attempts = attempt;
    try {
      const res = await fetch(urlCheck.normalizedUrl, {
        method: 'POST',
        headers,
        body: bodyJson,
        redirect: 'manual',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        cache: 'no-store',
      });

      lastStatus = res.status;
      const text = await res.text().catch(() => '');
      lastSnippet = text.replace(/\s+/g, ' ').trim().slice(0, 320);

      if (res.status >= 200 && res.status < 300) {
        const latencyMs = Date.now() - startedAt;
        const log: AgentWebhookDeliveryLog = {
          id: `log_${crypto.randomBytes(6).toString('hex')}`,
          eventId: envelope.eventId,
          event: envelope.event,
          targetUrl: urlCheck.normalizedUrl,
          vendorId: envelope.vendor.vendorId,
          vendorName: envelope.vendor.shopName || envelope.vendor.vendorName,
          referralId: envelope.vendor.referralId,
          ok: true,
          status: lastStatus,
          latencyMs,
          attempts,
          responseSnippet: lastSnippet || 'OK',
          error: null,
          createdAt: new Date().toISOString(),
        };
        appendLog(log);
        void updateAgentWebhookConfig({
          lastDeliveryAt: log.createdAt,
          lastDeliveryStatus: lastStatus,
          lastDeliveryOk: true,
        });
        return {
          ok: true,
          status: lastStatus,
          latencyMs,
          attempts,
          responseSnippet: lastSnippet,
          error: null,
          log,
        };
      }

      if (res.status >= 300 && res.status < 400) {
        lastError = `Receiver responded with redirect (${res.status}); redirects are disabled for webhook safety.`;
        break;
      }

      lastError = `Receiver returned HTTP ${res.status}`;
      if (res.status < 500 || attempt === MAX_ATTEMPTS) {
        break;
      }
    } catch (err: any) {
      const msg = String(err?.name === 'TimeoutError' ? 'Request timed out (10s).' : err?.message || 'Network error');
      lastError = msg.slice(0, 200);
      if (attempt === MAX_ATTEMPTS) break;
    }

    await new Promise((resolve) => setTimeout(resolve, 400));
  }

  const latencyMs = Date.now() - startedAt;
  const log: AgentWebhookDeliveryLog = {
    id: `log_${crypto.randomBytes(6).toString('hex')}`,
    eventId: envelope.eventId,
    event: envelope.event,
    targetUrl: urlCheck.normalizedUrl,
    vendorId: envelope.vendor.vendorId,
    vendorName: envelope.vendor.shopName || envelope.vendor.vendorName,
    referralId: envelope.vendor.referralId,
    ok: false,
    status: lastStatus,
    latencyMs,
    attempts,
    responseSnippet: lastSnippet,
    error: lastError,
    createdAt: new Date().toISOString(),
  };
  appendLog(log);
  void updateAgentWebhookConfig({
    lastDeliveryAt: log.createdAt,
    lastDeliveryStatus: lastStatus || null,
    lastDeliveryOk: false,
  });

  return {
    ok: false,
    status: lastStatus,
    latencyMs,
    attempts,
    responseSnippet: lastSnippet,
    error: lastError,
    log,
  };
}

export async function dispatchAgentWebhookEvent(params: {
  event: AgentWebhookEvent;
  vendor: any;
  eventId?: string;
  force?: boolean;
  bearerToken?: string;
}): Promise<AgentWebhookDispatchResult> {
  const cfg = await getAgentWebhookConfig(params.bearerToken);

  if (!params.force) {
    if (!cfg.enabled || !cfg.targetUrl) {
      return {
        ok: false,
        status: 0,
        latencyMs: 0,
        attempts: 0,
        responseSnippet: '',
        error: 'Webhook is disabled or target URL is not configured.',
      };
    }
    if (!cfg.events.includes(params.event)) {
      return {
        ok: false,
        status: 0,
        latencyMs: 0,
        attempts: 0,
        responseSnippet: '',
        error: `Event ${params.event} is disabled.`,
      };
    }
  }

  const envelope = buildWebhookEnvelope(params.event, params.vendor, params.eventId);
  return sendSignedWebhook(cfg, envelope);
}

export async function dispatchAgentWebhookTest(
  bearerToken?: string
): Promise<AgentWebhookDispatchResult> {
  const cfg = await getAgentWebhookConfig(bearerToken);
  if (!cfg.targetUrl) {
    return {
      ok: false,
      status: 0,
      latencyMs: 0,
      attempts: 0,
      responseSnippet: '',
      error: 'Save a valid HTTPS webhook URL first.',
    };
  }

  const sampleVendor = {
    vendorId: 'test_vendor_001',
    referralId: 'REF-DEMO',
    agentName: 'Demo Agent',
    vendorName: 'Royal Mehandi Studio',
    ownerName: 'Pramod Kumar',
    shopName: 'Royal Mehandi Studio',
    mobile: '9876543210',
    whatsapp: '9876543210',
    email: 'demo@example.com',
    category: 'Bridal & Mehandi Artist',
    tagline: 'Trusted Bridal & Event Specialist',
    description: 'Sample webhook test payload to verify Agent My Vendors integration.',
    address: 'Main Market Road, Near City Mall',
    city: 'Jaipur',
    state: 'Rajasthan',
    pincode: '302001',
    website: 'https://example.com/shop/demo',
    sourceWebsite: 'https://example.com',
    photoUrl: '',
    logo: '',
    banner: '',
    slug: 'royal-mehandi-demo',
    hasSubscription: true,
    subscriptionStatus: 'active',
    subscriptionPlan: 'Pro Business',
    subscriptionAmount: 999,
    paymentStatus: 'paid',
    verificationStatus: 'verified',
    kycStatus: 'verified',
    status: 'active',
    googleRating: 4.9,
    googleReviewCount: 128,
    updatedAt: new Date().toISOString(),
  };

  const envelope = buildWebhookEnvelope('webhook.test', sampleVendor);
  return sendSignedWebhook(cfg, envelope);
}
