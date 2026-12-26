import crypto from 'crypto';
import {
  DEFAULT_EXTERNAL_API_BASE_URL,
  DEFAULT_EXTERNAL_WEBSITE_URL,
  normalizeReferralCode,
  normalizeSubscriptionStatus,
  normalizeVerificationStatus,
  sanitizePhotoUrl,
  sanitizeString,
} from './referral-bridge';

/**
 * Direct server-to-server bridge to the connected Job Portal Firebase project
 * (JobConnect Pro — github.com/pramodtattooart-cyber/Pramodtattoostudio-).
 *
 * Strictly aligned with `Pramodtattoostudio-/firestore.rules`,
 * `/api/referrals/verify`, `/api/referrals/vendor-sync`, and `/api/track-referral`:
 * 1. `referral_codes/{matchedCode}` — public referral registry (uppercase first, then exact case)
 * 2. `vendors/EXT_<vendorId>` — full vendor profile (`referredByCode`, `candidateUid`, `syncSignature`)
 * 3. `workers/<workerId>/referred_vendors/<vendorId>` + `workers/<workerId>` — exact strict-schema
 *    subcollection & atomic counters (`total_joined`, `total_verified`) with 3-step create/upgrade/refresh.
 */
export const JOB_PORTAL_PROJECT_ID =
  process.env.JOB_PORTAL_FIREBASE_PROJECT_ID?.trim() || 'dukaango-ogv4x';
export const JOB_PORTAL_DATABASE_ID =
  process.env.JOB_PORTAL_FIRESTORE_DATABASE_ID?.trim() ||
  'ai-studio-c0019750-8e27-493c-9b8f-15b61f241ef3';
export const JOB_PORTAL_ORIGIN =
  process.env.EXTERNAL_AGENT_API_BASE_URL?.trim() || DEFAULT_EXTERNAL_API_BASE_URL;

const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${JOB_PORTAL_PROJECT_ID}/databases/${JOB_PORTAL_DATABASE_ID}/documents`;
const FIRESTORE_COMMIT_URL = `${FIRESTORE_BASE}:commit`;

export interface JobPortalAgentLookup {
  found: boolean;
  referralId: string;
  /** Exact document ID matched inside `referral_codes/{matchedCode}` (required for `referredByCode` rule check) */
  matchedCode: string;
  agentId: string;
  candidateUid: string;
  candidateId?: string;
  agentName: string;
  role: string;
  workerDocId: string;
  source: 'job_portal_firestore';
  error?: string;
}

export interface JobPortalVendorInput {
  referralId: string;
  externalVendorId: string;
  vendorName?: string;
  ownerName?: string;
  shopName?: string;
  mobile?: string;
  whatsapp?: string;
  email?: string;
  category?: string;
  tagline?: string;
  description?: string;
  address?: string;
  landmark?: string;
  city?: string;
  district?: string;
  state?: string;
  pincode?: string;
  gps?: string;
  gst?: string;
  gstNumber?: string;
  pan?: string;
  panNumber?: string;
  website?: string;
  sourceWebsite?: string;
  logo?: string;
  photoUrl?: string;
  banner?: string;
  hasSubscription?: boolean;
  subscriptionStatus?: string;
  subscriptionPlan?: string;
  subscriptionAmount?: number;
  paymentStatus?: string;
  subscriptionStartDate?: string;
  subscriptionExpiryDate?: string;
  verificationStatus?: string;
  status?: string;
  commission?: number;
  notes?: string;
  registrationDate?: string;
  lastUpdatedDate?: string;
  eventId?: string;
}

function decodeFirestoreValue(val: any): any {
  if (!val || typeof val !== 'object') return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('nullValue' in val) return null;
  if ('timestampValue' in val) return val.timestampValue;
  if ('arrayValue' in val) {
    return (val.arrayValue?.values || []).map(decodeFirestoreValue);
  }
  if ('mapValue' in val) {
    const out: Record<string, any> = {};
    const fields = val.mapValue?.fields || {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

function decodeFirestoreFields(doc: any): Record<string, any> {
  const out: Record<string, any> = {};
  const fields = doc?.fields || {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeFirestoreValue(v);
  }
  return out;
}

function encodeFirestoreValue(val: any): any {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { integerValue: '0' };
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map(encodeFirestoreValue) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, any> = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) fields[k] = encodeFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function encodeFirestoreFields(obj: Record<string, any>): Record<string, any> {
  const fields: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) fields[k] = encodeFirestoreValue(v);
  }
  return fields;
}

function computeUppercaseSha256(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex').toUpperCase();
}

function sanitizeDocKey(raw: string, fallbackPrefix: string, maxLen: number = 100): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, maxLen);
  return cleaned || `${fallbackPrefix}_${Date.now()}`;
}

function resolveJobPortalSubStatus(
  rawStatus?: string,
  hasSub?: boolean
): 'subscribed' | 'without_subscription' | 'expired' | 'trial' {
  const norm = normalizeSubscriptionStatus(rawStatus, hasSub);
  if (norm === 'subscribed') return 'subscribed';
  if (norm === 'expired') return 'expired';
  if (norm === 'trial') return 'trial';
  return hasSub ? 'subscribed' : 'without_subscription';
}

function resolveJobPortalVendorStatus(
  rawStatus?: string
): 'Pending' | 'Verified' | 'Active' | 'Rejected' {
  const s = String(rawStatus || '').trim().toLowerCase();
  if (s === 'verified' || s === 'approved') return 'Verified';
  if (s === 'active') return 'Active';
  if (s === 'rejected' || s === 'declined' || s === 'suspended') return 'Rejected';
  if (s === 'pending' || s === 'joined') return 'Pending';
  return 'Verified';
}

async function fetchReferralCodeDoc(codeKey: string): Promise<Record<string, any> | null> {
  if (!/^[A-Za-z0-9_-]{3,64}$/.test(codeKey)) return null;
  const url = `${FIRESTORE_BASE}/referral_codes/${encodeURIComponent(codeKey)}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(7000),
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    const text = (await res.text()).slice(0, 240);
    console.warn(`Job Portal referral_codes/${codeKey} lookup returned HTTP ${res.status}: ${text}`);
    return null;
  }
  const docJson = await res.json();
  return decodeFirestoreFields(docJson);
}

/**
 * Looks up a Referral ID directly in the Job Portal's public `referral_codes/{CODE}`
 * registry (uppercase first, then exact case — identical to Pramodtattoostudio- `/api/referrals/verify`).
 * Never fabricates an agent when the code does not exist or is inactive.
 */
export async function lookupJobPortalReferralCode(
  rawCode: string
): Promise<JobPortalAgentLookup | null> {
  const trimmed = String(rawCode || '').trim();
  const upper = normalizeReferralCode(trimmed);
  if (!upper) return null;

  try {
    let matchedCode = upper;
    let data = await fetchReferralCodeDoc(upper);
    if (!data && trimmed !== upper && /^[A-Za-z0-9_-]{3,64}$/.test(trimmed)) {
      matchedCode = trimmed;
      data = await fetchReferralCodeDoc(trimmed);
    }

    if (!data || data.active === false) {
      return null;
    }

    const candidateUid = String(data.candidateUid || data.workerId || data.uid || '').trim();
    const candidateId = String(data.candidateId || data.agentId || matchedCode).trim();
    const agentName = String(
      data.candidateName || data.agentName || data.workerName || data.name || ''
    ).trim();

    if (!candidateUid) {
      return null;
    }

    return {
      found: true,
      referralId: String(data.referralId || data.referralCode || matchedCode).toUpperCase(),
      matchedCode,
      agentId: candidateUid,
      candidateUid,
      candidateId: candidateId || undefined,
      agentName: agentName || `Partner (${matchedCode})`,
      role: String(data.role || 'Job Portal Agent'),
      workerDocId: candidateUid.replace(/[^a-zA-Z0-9_-]/g, ''),
      source: 'job_portal_firestore',
    };
  } catch (err: any) {
    console.warn('lookupJobPortalReferralCode failed:', err?.message || err);
    return null;
  }
}

/**
 * Probes reachability of the Job Portal's Firestore `referral_codes` registry.
 * Both 200 (found) and 404 (not found) prove live low-latency connectivity.
 */
export async function probeJobPortalFirestoreBridge(testCode: string = 'REF-PING'): Promise<{
  ok: boolean;
  httpStatus: number;
  latencyMs: number;
  foundAgent?: JobPortalAgentLookup | null;
  error?: string;
}> {
  const code = normalizeReferralCode(testCode) || 'REF-PING';
  const url = `${FIRESTORE_BASE}/referral_codes/${encodeURIComponent(code)}`;
  const startedAt = Date.now();
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(7000),
    });
    const latencyMs = Date.now() - startedAt;
    if (res.status === 200) {
      const docJson = await res.json().catch(() => null);
      const data = docJson ? decodeFirestoreFields(docJson) : {};
      const candidateUid = String(data.candidateUid || data.workerId || '');
      return {
        ok: true,
        httpStatus: 200,
        latencyMs,
        foundAgent: candidateUid
          ? {
              found: true,
              referralId: String(data.referralId || code).toUpperCase(),
              matchedCode: code,
              agentId: candidateUid,
              candidateUid,
              candidateId: data.candidateId ? String(data.candidateId) : undefined,
              agentName: String(data.candidateName || data.agentName || `Partner (${code})`),
              role: String(data.role || 'Job Portal Agent'),
              workerDocId: candidateUid.replace(/[^a-zA-Z0-9_-]/g, ''),
              source: 'job_portal_firestore',
            }
          : null,
      };
    }
    if (res.status === 404) {
      return {
        ok: true,
        httpStatus: 404,
        latencyMs,
        foundAgent: null,
      };
    }
    const text = (await res.text()).slice(0, 240);
    return {
      ok: false,
      httpStatus: res.status,
      latencyMs,
      error: `Job Portal bridge returned HTTP ${res.status}: ${text}`,
    };
  } catch (err: any) {
    return {
      ok: false,
      httpStatus: 0,
      latencyMs: Date.now() - startedAt,
      error: err?.message || 'Unable to reach Job Portal Firestore bridge.',
    };
  }
}

/**
 * Builds the exact `POST /api/referrals/vendor-sync` JSON payload accepted by
 * `Pramodtattoostudio-/src/app/api/referrals/vendor-sync/route.ts`.
 */
export function buildJobPortalVendorSyncPayload(input: JobPortalVendorInput): Record<string, unknown> {
  const referralId = normalizeReferralCode(input.referralId) || input.referralId.trim().toUpperCase();
  const status = resolveJobPortalVendorStatus(input.status ?? input.verificationStatus);
  const verificationStatus =
    normalizeVerificationStatus(input.verificationStatus ?? input.status) || 'Pending';
  const subscriptionStatus = resolveJobPortalSubStatus(input.subscriptionStatus, input.hasSubscription);
  const hasSubscription =
    typeof input.hasSubscription === 'boolean'
      ? input.hasSubscription
      : subscriptionStatus === 'subscribed' || subscriptionStatus === 'trial';
  const sourceWebsite =
    sanitizeString(input.sourceWebsite || input.website, 200) || DEFAULT_EXTERNAL_WEBSITE_URL;
  const vendorName = sanitizeString(input.vendorName || input.ownerName || input.shopName, 120) || 'Vendor';
  const shopName = sanitizeString(input.shopName || vendorName, 150) || vendorName;
  const rawCommission =
    typeof input.commission === 'number' && Number.isFinite(input.commission)
      ? Math.min(Math.max(input.commission, 0), 1000)
      : Number(process.env.REFERRAL_DEFAULT_COMMISSION || 250);
  const commission = Number.isFinite(rawCommission) ? Math.min(Math.max(rawCommission, 0), 1000) : 250;

  const nowIso = new Date().toISOString();
  const safePhotoUrl = sanitizePhotoUrl(input.photoUrl || input.logo).slice(0, 500);
  const safeWebsite = sanitizePhotoUrl(input.website || sourceWebsite).slice(0, 300) || sourceWebsite;
  const eventId =
    sanitizeString(input.eventId, 120) ||
    `evt_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
  const planLabel =
    sanitizeString(input.subscriptionPlan, 120) ||
    (hasSubscription ? 'Paid Subscription' : 'Free / No Subscription');
  const subscriptionAmount =
    typeof input.subscriptionAmount === 'number' && Number.isFinite(input.subscriptionAmount)
      ? Math.min(Math.max(0, input.subscriptionAmount), 1000000)
      : 0;
  const gstNumber = sanitizeString(input.gstNumber || input.gst, 40);
  const panNumber = sanitizeString(input.panNumber || input.pan, 25);

  return {
    eventId,
    referralId,
    externalVendorId: sanitizeString(input.externalVendorId, 100),
    vendorName,
    ownerName: vendorName,
    shopName,
    mobile: sanitizeString(input.mobile, 30),
    email: sanitizeString(input.email, 150),
    category: sanitizeString(input.category, 80) || 'External Vendor',
    address: sanitizeString(input.address, 300),
    landmark: sanitizeString(input.landmark, 150),
    city: sanitizeString(input.city, 100),
    district: sanitizeString(input.district, 100),
    state: sanitizeString(input.state, 100),
    pincode: sanitizeString(input.pincode, 20),
    gps: sanitizeString(input.gps, 120),
    website: safeWebsite,
    sourceWebsite,
    photoUrl: safePhotoUrl,
    gstNumber,
    gst: gstNumber,
    panNumber,
    pan: panNumber,
    planName: planLabel,
    hasSubscription,
    subscriptionStatus,
    subscriptionPlan: planLabel,
    subscriptionAmount,
    subscriptionExpiry: sanitizeString(input.subscriptionExpiryDate, 64),
    notes: sanitizeString(input.notes || input.tagline || input.description, 500),
    status,
    verificationStatus,
    commission,
    registrationDate: sanitizeString(input.registrationDate, 60) || nowIso,
    lastUpdatedDate: sanitizeString(input.lastUpdatedDate, 60) || nowIso,
  };
}

/**
 * Builds the exact `POST /api/track-referral` payload accepted by
 * `Pramodtattoostudio-/src/app/api/track-referral/route.ts`.
 */
export function buildJobPortalTrackPayload(
  input: JobPortalVendorInput,
  event: 'joined' | 'verified' | 'status_changed' = 'joined'
): Record<string, unknown> {
  const referralId = normalizeReferralCode(input.referralId) || input.referralId.trim().toUpperCase();
  const verificationStatus =
    normalizeVerificationStatus(input.verificationStatus ?? input.status) || 'Pending';
  const trackStatus: 'joined' | 'verified' =
    event === 'verified' || verificationStatus === 'Verified' ? 'verified' : 'joined';
  const subscriptionStatus = resolveJobPortalSubStatus(input.subscriptionStatus, input.hasSubscription);
  const hasSubscription =
    typeof input.hasSubscription === 'boolean'
      ? input.hasSubscription
      : subscriptionStatus === 'subscribed' || subscriptionStatus === 'trial';
  const planLabel =
    sanitizeString(input.subscriptionPlan, 120) ||
    (hasSubscription ? 'Paid Subscription' : 'Free / No Subscription');
  const subscriptionAmount =
    typeof input.subscriptionAmount === 'number' && Number.isFinite(input.subscriptionAmount)
      ? Math.min(Math.max(0, input.subscriptionAmount), 1000000)
      : 0;
  const vendorName = sanitizeString(input.vendorName || input.ownerName || input.shopName, 160) || 'Vendor';
  const shopName = sanitizeString(input.shopName || vendorName, 200) || vendorName;
  const phone = sanitizeString(input.mobile, 32) || 'N/A';

  return {
    referral_id: referralId,
    vendor_id: sanitizeDocKey(input.externalVendorId, 'VND', 120),
    vendor_name: vendorName,
    business_name: shopName,
    phone,
    status: trackStatus,
    hasSubscription,
    subscriptionStatus,
    subscriptionPlan: planLabel,
    subscriptionAmount,
    timestamp: new Date().toISOString(),
  };
}

async function commitFirestoreWrites(writes: any[]): Promise<{ ok: boolean; status: number; text: string }> {
  const res = await fetch(FIRESTORE_COMMIT_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ writes }),
    signal: AbortSignal.timeout(9000),
  });
  const text = res.ok ? '' : (await res.text()).slice(0, 400);
  return { ok: res.ok, status: res.status, text };
}

/**
 * Writes the referred vendor directly into the Job Portal's Firestore (`dukaango-ogv4x`)
 * strictly conforming to every single rule in `Pramodtattoostudio-/firestore.rules`:
 *
 * 1. `vendors/EXT_<externalVendorId>` — satisfies `isValidWebhookVendorCreate` / `isValidWebhookVendorUpdate`
 *    & `isValidVendorPayload` (`referredByCode`, `candidateUid`, `syncedFromExternal: true`, `syncSignature`).
 * 2. `workers/<candidateUid>/referred_vendors/<cleanVendorId>` + `workers/<candidateUid>` — satisfies
 *    strict `hasAll` & `hasOnly` (`isValidReferredVendorDoc` + `isValidWorkerDoc`) and atomic
 *    `total_joined` / `total_verified` counter rules using the exact 3-step create -> upgrade -> refresh flow.
 */
export async function syncVendorToJobPortalDirect(
  input: JobPortalVendorInput,
  webhookSecret: string,
  preloadedAgent?: JobPortalAgentLookup | null
): Promise<{
  ok: boolean;
  status: number;
  vendorDocId?: string;
  workerSynced?: boolean;
  agent?: JobPortalAgentLookup | null;
  error?: string;
}> {
  const secret = webhookSecret.trim();
  if (!secret || secret.length < 12) {
    return {
      ok: false,
      status: 0,
      error:
        'EXTERNAL_AGENT_WEBHOOK_SECRET must be configured on the server (minimum 12 characters, matching Job Portal Admin → Website Referral Bridge).',
    };
  }

  const rawCode = String(input.referralId || '').trim();
  if (!normalizeReferralCode(rawCode)) {
    return { ok: false, status: 400, error: 'Invalid referral ID format.' };
  }

  const agent = preloadedAgent || (await lookupJobPortalReferralCode(rawCode));
  if (!agent || !agent.candidateUid) {
    return {
      ok: false,
      status: 404,
      error: `Referral ID "${rawCode}" was not found in the Job Portal registry (ensure the agent has logged into JobConnect Pro and Admin saved Website Referral Bridge).`,
    };
  }

  const matchedCode = agent.matchedCode || agent.referralId;
  const candidateUid = agent.candidateUid;
  const candidateId = (agent.candidateId || matchedCode).slice(0, 64);
  const candidateName = (agent.agentName || 'Partner').slice(0, 160);

  const cleanExternalId = sanitizeDocKey(input.externalVendorId, 'VENDOR', 100);
  const vendorDocId = cleanExternalId.startsWith('EXT_') ? cleanExternalId : `EXT_${cleanExternalId}`;
  const nowIso = new Date().toISOString();

  const ownerName = sanitizeString(input.vendorName || input.ownerName || input.shopName, 120) || 'Vendor';
  const shopName = sanitizeString(input.shopName || ownerName, 150) || ownerName;
  const mobile = sanitizeString(input.mobile, 30);
  const email = sanitizeString(input.email, 150);
  const category = sanitizeString(input.category, 80) || 'External Vendor';
  const address = sanitizeString(input.address, 300);
  const landmark = sanitizeString(input.landmark, 150);
  const city = sanitizeString(input.city, 100);
  const district = sanitizeString(input.district, 100);
  const state = sanitizeString(input.state, 100);
  const pincode = sanitizeString(input.pincode, 20);
  const gps = sanitizeString(input.gps, 120);
  const fullFormattedAddress = [
    address,
    landmark ? `Near ${landmark}` : '',
    city,
    district,
    state,
    pincode ? `PIN - ${pincode}` : '',
  ]
    .filter(Boolean)
    .join(', ');
  const photoUrl = sanitizePhotoUrl(input.photoUrl || input.logo).slice(0, 500);
  const gstNumber = sanitizeString(input.gstNumber || input.gst, 40);
  const panNumber = sanitizeString(input.panNumber || input.pan, 25);
  const sourceWebsite =
    sanitizePhotoUrl(input.website || input.sourceWebsite).slice(0, 300) ||
    sanitizeString(input.sourceWebsite || input.website, 120) ||
    DEFAULT_EXTERNAL_WEBSITE_URL;

  const subscriptionStatus = resolveJobPortalSubStatus(input.subscriptionStatus, input.hasSubscription);
  const hasSubscription =
    typeof input.hasSubscription === 'boolean'
      ? input.hasSubscription
      : subscriptionStatus === 'subscribed' || subscriptionStatus === 'trial';
  const subscriptionPlan =
    sanitizeString(input.subscriptionPlan, 120) ||
    (hasSubscription ? 'Paid Subscription' : 'Free / No Subscription');
  const subscriptionAmount =
    typeof input.subscriptionAmount === 'number' && Number.isFinite(input.subscriptionAmount)
      ? Math.min(Math.max(0, input.subscriptionAmount), 1000000)
      : 0;
  const subscriptionExpiry = sanitizeString(input.subscriptionExpiryDate, 64);
  const notes = sanitizeString(input.notes || input.tagline || input.description, 500);
  const status = resolveJobPortalVendorStatus(input.status ?? input.verificationStatus);
  const rawCommission =
    typeof input.commission === 'number' && Number.isFinite(input.commission)
      ? input.commission
      : Number(process.env.REFERRAL_DEFAULT_COMMISSION || 250);
  const commission = Number.isFinite(rawCommission)
    ? Math.min(Math.max(rawCommission, 0), 1000)
    : 250;

  // Exact SHA-256 signature expected by `Pramodtattoostudio-/firestore.rules` `isValidWebhookVendorCreate`
  const vendorSyncSignature = computeUppercaseSha256(`${secret}:${vendorDocId}`);

  const docRoot = `projects/${JOB_PORTAL_PROJECT_ID}/databases/${JOB_PORTAL_DATABASE_ID}/documents`;
  const vendorDocPath = `${docRoot}/vendors/${vendorDocId}`;

  // Step 1: Write full vendor profile into `vendors/{vendorDocId}` (matching vendor-sync/route.ts exactly)
  const vendorPayload: Record<string, any> = {
    id: vendorDocId,
    name: shopName,
    shopName,
    ownerName,
    mobile,
    email,
    category,
    address,
    landmark,
    city,
    district,
    state,
    pincode,
    fullFormattedAddress,
    gps,
    photoUrl,
    gstNumber,
    panNumber,
    sourceWebsite,
    externalVendorId: sanitizeString(input.externalVendorId, 128) || vendorDocId,
    planName: subscriptionPlan,
    hasSubscription,
    subscriptionStatus,
    subscriptionPlan,
    subscriptionAmount,
    ...(subscriptionExpiry ? { subscriptionExpiry } : {}),
    notes,
    status,
    commission,
    candidateUid,
    referredByCode: matchedCode,
    referredByWorkerId: candidateId,
    referredByName: candidateName,
    syncedFromExternal: true,
    syncSignature: vendorSyncSignature,
    createdAt: sanitizeString(input.registrationDate, 64) || nowIso,
    updatedAt: nowIso,
  };

  try {
    const vendorCommit = await commitFirestoreWrites([
      {
        update: {
          name: vendorDocPath,
          fields: encodeFirestoreFields(vendorPayload),
        },
      },
    ]);

    if (!vendorCommit.ok) {
      return {
        ok: false,
        status: vendorCommit.status,
        vendorDocId,
        agent,
        error:
          vendorCommit.status === 403
            ? 'Job Portal rejected Webhook Secret (403). Verify EXTERNAL_AGENT_WEBHOOK_SECRET matches JobConnect Pro Admin → Website Referral Bridge and External Sync is enabled.'
            : `Job Portal vendor sync failed (HTTP ${vendorCommit.status}): ${vendorCommit.text}`,
      };
    }

    // Step 2: Mirror into `workers/{cleanWorkerId}/referred_vendors/{cleanVendorId}` + `workers/{cleanWorkerId}`
    // Strictly matching `isValidReferredVendorDoc` and `isValidWorkerDoc` in `Pramodtattoostudio-/firestore.rules`
    let workerSynced = false;
    const cleanWorkerId = candidateUid.replace(/[^a-zA-Z0-9_-]/g, '');
    const cleanVendorId = sanitizeDocKey(input.externalVendorId || vendorDocId, 'VND', 120);

    if (cleanWorkerId && cleanVendorId) {
      const trackSig = computeUppercaseSha256(`${secret}:${cleanWorkerId}:${cleanVendorId}`);
      const normalizedStatus: 'joined' | 'verified' =
        status === 'Verified' || status === 'Active' ? 'verified' : 'joined';
      const safeVendorName = (ownerName || shopName || 'Vendor').slice(0, 160);
      const safeBusinessName = (shopName || ownerName || 'Shop').slice(0, 200);
      const safePhone = (mobile || 'N/A').slice(0, 32);

      const workerDocPath = `${docRoot}/workers/${cleanWorkerId}`;
      const referredVendorDocPath = `${docRoot}/workers/${cleanWorkerId}/referred_vendors/${cleanVendorId}`;

      const createSubDocFields = encodeFirestoreFields({
        vendor_id: cleanVendorId,
        workerId: cleanWorkerId,
        referral_id: matchedCode,
        vendor_name: safeVendorName,
        business_name: safeBusinessName,
        phone: safePhone,
        status: normalizedStatus,
        hasSubscription,
        subscriptionStatus,
        subscriptionPlan,
        subscriptionAmount,
        timestamp: nowIso,
        joinedAt: nowIso,
        ...(normalizedStatus === 'verified' ? { verifiedAt: nowIso } : {}),
        updatedAt: nowIso,
        syncSignature: trackSig,
      });

      const workerMetaFields: Record<string, any> = {
        workerId: cleanWorkerId,
        uid: cleanWorkerId,
        referral_id: matchedCode,
        ...(candidateId ? { candidateId } : {}),
        ...(candidateName ? { name: candidateName } : {}),
        lastVendorId: cleanVendorId,
        syncSignature: trackSig,
        updatedAt: nowIso,
      };

      // Attempt A: New referred vendor + atomic increment on workers/{cleanWorkerId}
      const attemptA = await commitFirestoreWrites([
        {
          update: {
            name: referredVendorDocPath,
            fields: createSubDocFields,
          },
          currentDocument: { exists: false },
        },
        {
          update: {
            name: workerDocPath,
            fields: encodeFirestoreFields(workerMetaFields),
          },
          updateMask: { fieldPaths: Object.keys(workerMetaFields) },
          updateTransforms: [
            { fieldPath: 'total_joined', increment: { integerValue: '1' } },
            {
              fieldPath: 'total_verified',
              increment: { integerValue: normalizedStatus === 'verified' ? '1' : '0' },
            },
          ],
        },
      ]);

      if (attemptA.ok) {
        workerSynced = true;
      }

      let workerSyncError = !attemptA.ok ? `Create attempt HTTP ${attemptA.status}: ${attemptA.text}` : '';

      // Attempt B: Existing vendor transitioning joined -> verified (increment total_verified only)
      if (!workerSynced && normalizedStatus === 'verified') {
        const upgradeFields: Record<string, any> = {
          vendor_name: safeVendorName,
          business_name: safeBusinessName,
          phone: safePhone,
          status: 'verified',
          hasSubscription,
          subscriptionStatus,
          subscriptionPlan,
          subscriptionAmount,
          timestamp: nowIso,
          verifiedAt: nowIso,
          updatedAt: nowIso,
          syncSignature: trackSig,
        };
        const workerUpgradeMeta: Record<string, any> = {
          lastVendorId: cleanVendorId,
          syncSignature: trackSig,
          updatedAt: nowIso,
        };
        const attemptB = await commitFirestoreWrites([
          {
            update: {
              name: referredVendorDocPath,
              fields: encodeFirestoreFields(upgradeFields),
            },
            updateMask: { fieldPaths: Object.keys(upgradeFields) },
            currentDocument: { exists: true },
          },
          {
            update: {
              name: workerDocPath,
              fields: encodeFirestoreFields(workerUpgradeMeta),
            },
            updateMask: { fieldPaths: Object.keys(workerUpgradeMeta) },
            updateTransforms: [{ fieldPath: 'total_verified', increment: { integerValue: '1' } }],
            currentDocument: { exists: true },
          },
        ]);
        if (attemptB.ok) {
          workerSynced = true;
          workerSyncError = '';
        } else {
          workerSyncError = `Upgrade attempt HTTP ${attemptB.status}: ${attemptB.text}`;
        }
      }

      // Attempt C: Idempotent detail & subscription refresh (no status change, no counter increment)
      if (!workerSynced) {
        const refreshFields: Record<string, any> = {
          vendor_name: safeVendorName,
          business_name: safeBusinessName,
          phone: safePhone,
          hasSubscription,
          subscriptionStatus,
          subscriptionPlan,
          subscriptionAmount,
          timestamp: nowIso,
          updatedAt: nowIso,
          syncSignature: trackSig,
        };
        const attemptC = await commitFirestoreWrites([
          {
            update: {
              name: referredVendorDocPath,
              fields: encodeFirestoreFields(refreshFields),
            },
            updateMask: { fieldPaths: Object.keys(refreshFields) },
            currentDocument: { exists: true },
          },
        ]);
        if (attemptC.ok) {
          workerSynced = true;
          workerSyncError = '';
        } else {
          workerSyncError = `Refresh attempt HTTP ${attemptC.status}: ${attemptC.text}`;
        }
      }

      if (!workerSynced) {
        return {
          ok: false,
          status: 403,
          vendorDocId,
          workerSynced: false,
          agent,
          error: `Vendor saved in vendors/${vendorDocId}, but mirroring to Agent My Vendors (workers/${cleanWorkerId}/referred_vendors/${cleanVendorId}) failed: ${workerSyncError}`,
        };
      }
    }

    return {
      ok: true,
      status: 200,
      vendorDocId,
      workerSynced,
      agent,
    };
  } catch (err: any) {
    return {
      ok: false,
      status: 0,
      vendorDocId,
      agent,
      error: err?.message || 'Direct Job Portal sync network error.',
    };
  }
}
