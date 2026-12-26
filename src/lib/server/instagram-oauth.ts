import crypto from 'node:crypto';
import type { InstagramVideoItem } from '@/lib/instagram-utils';
import { buildInstagramProfileUrl } from '@/lib/instagram-utils';
import { AUTHORIZED_CUSTOM_DOMAINS } from '@/lib/site-config';

export const IG_STATE_COOKIE_NAME = 'oauth_ig_state_nonce';
export const IG_SESSION_COOKIE_NAME = 'ig_oauth_session';
export const IG_CALLBACK_PATH = '/auth/instagram/callback';
export const MAX_VIDEOS_PER_COLLECTION = 10;

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = 60 * 24 * 60 * 60 * 1000; // 60 days (matches IG long-lived token)
const MAX_SESSIONS = 3000;
const MAX_SYNC_LOGS = 150;

export interface PendingInstagramState {
  nonceHash: string;
  vendorUid?: string;
  expiresAt: number;
}

export interface InstagramTokenSession {
  sessionId: string;
  vendorUid?: string;
  instagramUserId: string;
  username: string;
  name?: string;
  accountType: string;
  profileUrl: string;
  profilePictureUrl?: string;
  accessToken: string; // STRICTLY SERVER-SIDE ONLY — NEVER EXPOSED TO FRONTEND
  tokenExpiresAt: number; // epoch ms
  connectedAt: string;
  lastSyncedAt?: string;
  lastSyncError?: string | null;
  status: 'connected' | 'expired' | 'error';
  cachedSync?: {
    fetchedAt: number;
    latestVideos: InstagramVideoItem[];
    topVideos: InstagramVideoItem[];
    metricsAvailable: boolean;
    metricsMessage?: string;
  };
}

export interface InstagramAdminSettings {
  enabled: boolean;
  apiVersion: string;
  cacheTtlMinutes: number;
  defaultAutoSyncMinutes: number;
  maxInsightsPerSync: number;
  updatedAt: string;
  updatedBy?: string;
}

export interface InstagramSyncLogEntry {
  id: string;
  timestamp: string;
  vendorUid?: string;
  username?: string;
  action: 'oauth_connect' | 'sync_manual' | 'sync_auto' | 'token_refresh' | 'disconnect';
  status: 'success' | 'error' | 'cached';
  apiCalls: number;
  latestCount?: number;
  topCount?: number;
  durationMs?: number;
  errorMessage?: string;
}

interface InstagramUsageStats {
  totalApiCalls: number;
  successfulSyncs: number;
  failedSyncs: number;
  cachedHits: number;
  lastApiCallAt?: string;
}

const globalStore = globalThis as typeof globalThis & {
  __igOAuthPendingStates?: Map<string, PendingInstagramState>;
  __igOAuthSessions?: Map<string, InstagramTokenSession>;
  __igVendorSessionIndex?: Map<string, string>; // vendorUid -> sessionId
  __igAdminSettings?: InstagramAdminSettings;
  __igSyncLogs?: InstagramSyncLogEntry[];
  __igUsageStats?: InstagramUsageStats;
};

const pendingStates = (globalStore.__igOAuthPendingStates ??= new Map());
const sessions = (globalStore.__igOAuthSessions ??= new Map());
const vendorSessionIndex = (globalStore.__igVendorSessionIndex ??= new Map());
const syncLogs = (globalStore.__igSyncLogs ??= []);
const usageStats: InstagramUsageStats = (globalStore.__igUsageStats ??= {
  totalApiCalls: 0,
  successfulSyncs: 0,
  failedSyncs: 0,
  cachedHits: 0,
});

function getDefaultAdminSettings(): InstagramAdminSettings {
  return {
    enabled: true,
    apiVersion: process.env['INSTAGRAM_API_VERSION']?.trim() || 'v21.0',
    cacheTtlMinutes: 10,
    defaultAutoSyncMinutes: 30,
    maxInsightsPerSync: 20,
    updatedAt: new Date().toISOString(),
  };
}

export function getInstagramAdminSettings(): InstagramAdminSettings {
  if (!globalStore.__igAdminSettings) {
    globalStore.__igAdminSettings = getDefaultAdminSettings();
  }
  return globalStore.__igAdminSettings;
}

export function updateInstagramAdminSettings(
  patch: Partial<InstagramAdminSettings>,
  updatedBy?: string
): InstagramAdminSettings {
  const current = getInstagramAdminSettings();
  const next: InstagramAdminSettings = {
    enabled: typeof patch.enabled === 'boolean' ? patch.enabled : current.enabled,
    apiVersion:
      typeof patch.apiVersion === 'string' && /^v\d+\.\d+$/.test(patch.apiVersion.trim())
        ? patch.apiVersion.trim()
        : current.apiVersion,
    cacheTtlMinutes:
      typeof patch.cacheTtlMinutes === 'number' &&
      Number.isFinite(patch.cacheTtlMinutes) &&
      patch.cacheTtlMinutes >= 1 &&
      patch.cacheTtlMinutes <= 1440
        ? Math.round(patch.cacheTtlMinutes)
        : current.cacheTtlMinutes,
    defaultAutoSyncMinutes:
      typeof patch.defaultAutoSyncMinutes === 'number' &&
      Number.isFinite(patch.defaultAutoSyncMinutes) &&
      patch.defaultAutoSyncMinutes >= 5 &&
      patch.defaultAutoSyncMinutes <= 1440
        ? Math.round(patch.defaultAutoSyncMinutes)
        : current.defaultAutoSyncMinutes,
    maxInsightsPerSync:
      typeof patch.maxInsightsPerSync === 'number' &&
      Number.isFinite(patch.maxInsightsPerSync) &&
      patch.maxInsightsPerSync >= 5 &&
      patch.maxInsightsPerSync <= 30
        ? Math.round(patch.maxInsightsPerSync)
        : current.maxInsightsPerSync,
    updatedAt: new Date().toISOString(),
    updatedBy: updatedBy || current.updatedBy,
  };
  globalStore.__igAdminSettings = next;
  return next;
}

export function getInstagramAppCredentials(): {
  appId: string;
  appSecret: string;
  isConfigured: boolean;
} {
  const appId =
    process.env['INSTAGRAM_APP_ID']?.trim() ||
    process.env['INSTAGRAM_CLIENT_ID']?.trim() ||
    process.env['META_APP_ID']?.trim() ||
    '';
  const appSecret =
    process.env['INSTAGRAM_APP_SECRET']?.trim() ||
    process.env['INSTAGRAM_CLIENT_SECRET']?.trim() ||
    process.env['META_APP_SECRET']?.trim() ||
    '';
  return {
    appId,
    appSecret,
    isConfigured: Boolean(appId && appSecret),
  };
}

export function getAppUrl(): string {
  const raw = process.env['APP_URL'] || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

export function getExpectedOrigin(): string {
  return new URL(getAppUrl()).origin;
}

export function isAllowedRequestOrigin(originHeader: string | null | undefined): boolean {
  if (!originHeader) return false;
  try {
    const parsedOrigin = new URL(originHeader).origin;
    if (parsedOrigin === getExpectedOrigin()) return true;
    const allowedCustom = new Set(
      AUTHORIZED_CUSTOM_DOMAINS.map((domain) => `https://${domain}`)
    );
    return allowedCustom.has(parsedOrigin);
  } catch {
    return false;
  }
}

export function getInstagramRedirectUri(): string {
  return `${getAppUrl()}${IG_CALLBACK_PATH}`;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function createInstagramOAuthState(vendorUid?: string): {
  state: string;
  nonce: string;
} {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }
  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    nonceHash: sha256Hex(nonce),
    vendorUid: vendorUid?.trim() || undefined,
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeInstagramOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined
): { valid: boolean; vendorUid?: string } {
  if (!incomingState || !cookieNonce) return { valid: false };
  const entry = pendingStates.get(incomingState);
  if (!entry) return { valid: false };
  pendingStates.delete(incomingState); // Single-use
  if (entry.expiresAt <= Date.now()) return { valid: false };

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  const match =
    expectedBuf.length === actualBuf.length &&
    crypto.timingSafeEqual(expectedBuf, actualBuf);

  return match ? { valid: true, vendorUid: entry.vendorUid } : { valid: false };
}

export function saveInstagramSession(session: InstagramTokenSession): void {
  const now = Date.now();
  for (const [key, entry] of sessions.entries()) {
    if (entry.tokenExpiresAt + 7 * 24 * 60 * 60 * 1000 < now) {
      sessions.delete(key);
    }
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }
  sessions.set(session.sessionId, session);
  if (session.vendorUid) {
    vendorSessionIndex.set(session.vendorUid, session.sessionId);
  }
}

export function getInstagramSession(
  sessionId?: string,
  vendorUid?: string
): InstagramTokenSession | null {
  if (sessionId) {
    const direct = sessions.get(sessionId);
    if (direct) return direct;
  }
  if (vendorUid) {
    const mappedId = vendorSessionIndex.get(vendorUid);
    if (mappedId) {
      return sessions.get(mappedId) || null;
    }
  }
  return null;
}

export function deleteInstagramSession(sessionId?: string, vendorUid?: string): void {
  if (sessionId) {
    const existing = sessions.get(sessionId);
    if (existing?.vendorUid) {
      vendorSessionIndex.delete(existing.vendorUid);
    }
    sessions.delete(sessionId);
  }
  if (vendorUid) {
    const mappedId = vendorSessionIndex.get(vendorUid);
    if (mappedId) {
      sessions.delete(mappedId);
    }
    vendorSessionIndex.delete(vendorUid);
  }
}

export function recordInstagramLog(entry: Omit<InstagramSyncLogEntry, 'id' | 'timestamp'>): void {
  const full: InstagramSyncLogEntry = {
    id: `iglog_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  syncLogs.unshift(full);
  if (syncLogs.length > MAX_SYNC_LOGS) {
    syncLogs.length = MAX_SYNC_LOGS;
  }

  usageStats.totalApiCalls += entry.apiCalls || 0;
  if (entry.apiCalls > 0) {
    usageStats.lastApiCallAt = full.timestamp;
  }
  if (entry.status === 'success' && (entry.action === 'sync_manual' || entry.action === 'sync_auto')) {
    usageStats.successfulSyncs += 1;
  } else if (entry.status === 'error') {
    usageStats.failedSyncs += 1;
  } else if (entry.status === 'cached') {
    usageStats.cachedHits += 1;
  }
}

export function getInstagramAdminSnapshot() {
  const connectedAccounts = Array.from(sessions.values()).map((s) => ({
    vendorUid: s.vendorUid || 'session-bound',
    username: s.username,
    accountType: s.accountType,
    profileUrl: s.profileUrl,
    status: s.tokenExpiresAt <= Date.now() ? 'expired' : s.status,
    connectedAt: s.connectedAt,
    lastSyncedAt: s.lastSyncedAt || null,
    tokenExpiresAt: new Date(s.tokenExpiresAt).toISOString(),
    lastSyncError: s.lastSyncError || null,
    latestCachedCount: s.cachedSync?.latestVideos.length ?? 0,
    topCachedCount: s.cachedSync?.topVideos.length ?? 0,
  }));

  return {
    settings: getInstagramAdminSettings(),
    credentialsConfigured: getInstagramAppCredentials().isConfigured,
    redirectUri: getInstagramRedirectUri(),
    usage: { ...usageStats },
    connectedAccounts,
    recentLogs: syncLogs.slice(0, 50),
    recentErrors: syncLogs.filter((l) => l.status === 'error').slice(0, 25),
  };
}

export function renderInstagramOAuthCallbackHtml(
  success: boolean,
  payloadData?: { username?: string; accountType?: string; error?: string }
): string {
  const payload = success
    ? {
        type: 'INSTAGRAM_OAUTH_SUCCESS',
        username: payloadData?.username || '',
        accountType: payloadData?.accountType || '',
      }
    : {
        type: 'INSTAGRAM_OAUTH_ERROR',
        error: payloadData?.error || 'Instagram authentication failed',
      };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'Instagram account connected successfully. This window will close automatically.'
    : 'Instagram connection did not complete. You can close this window and try again.';

  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>Instagram OAuth</title></head>
  <body style="font-family:system-ui,sans-serif;padding:24px;text-align:center;color:#0f172a;">
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/workspace';
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}

/**
 * Refreshes an eligible long-lived Instagram access token if expiring within 7 days.
 */
export async function maybeRefreshInstagramToken(
  session: InstagramTokenSession
): Promise<{ refreshed: boolean; expired: boolean; apiCalls: number }> {
  const now = Date.now();
  if (session.tokenExpiresAt <= now) {
    session.status = 'expired';
    session.lastSyncError = 'Instagram access token has expired. Please reconnect your Instagram account.';
    return { refreshed: false, expired: true, apiCalls: 0 };
  }

  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  if (session.tokenExpiresAt - now > sevenDaysMs) {
    return { refreshed: false, expired: false, apiCalls: 0 };
  }

  try {
    const refreshUrl = new URL('https://graph.instagram.com/refresh_access_token');
    refreshUrl.searchParams.set('grant_type', 'ig_refresh_token');
    refreshUrl.searchParams.set('access_token', session.accessToken);

    const res = await fetch(refreshUrl.toString(), { cache: 'no-store' });
    const data = (await res.json()) as {
      access_token?: string;
      expires_in?: number;
      error?: { message?: string; code?: number };
    };

    if (!res.ok || !data.access_token) {
      if (data?.error?.code === 190) {
        session.status = 'expired';
        session.lastSyncError = 'Instagram authorization expired. Please reconnect your account.';
        return { refreshed: false, expired: true, apiCalls: 1 };
      }
      return { refreshed: false, expired: false, apiCalls: 1 };
    }

    session.accessToken = data.access_token;
    session.tokenExpiresAt = Date.now() + (data.expires_in || 60 * 24 * 3600) * 1000;
    session.status = 'connected';
    session.lastSyncError = null;
    recordInstagramLog({
      vendorUid: session.vendorUid,
      username: session.username,
      action: 'token_refresh',
      status: 'success',
      apiCalls: 1,
    });
    return { refreshed: true, expired: false, apiCalls: 1 };
  } catch {
    return { refreshed: false, expired: false, apiCalls: 1 };
  }
}

function extractShortcodeFromPermalink(permalink?: string, fallbackId?: string): {
  shortcode: string;
  mediaKind: 'reel' | 'video';
  canonicalUrl: string;
  embedUrl: string;
} {
  const link = (permalink || '').trim();
  const m = link.match(/instagram\.com\/(reel|reels|p|tv)\/([A-Za-z0-9_-]{5,32})/i);
  if (m) {
    const isReel = m[1].toLowerCase() === 'reel' || m[1].toLowerCase() === 'reels';
    const prefix = isReel ? 'reel' : m[1].toLowerCase() === 'tv' ? 'tv' : 'p';
    const code = m[2];
    return {
      shortcode: code,
      mediaKind: isReel ? 'reel' : 'video',
      canonicalUrl: `https://www.instagram.com/${prefix}/${code}/`,
      embedUrl: `https://www.instagram.com/${prefix}/${code}/embed/`,
    };
  }
  const safeId = String(fallbackId || 'media').replace(/[^A-Za-z0-9_-]/g, '');
  return {
    shortcode: safeId,
    mediaKind: 'reel',
    canonicalUrl: link || buildInstagramProfileUrl('instagram'),
    embedUrl: link ? `${link.replace(/\/?$/, '/')}embed/` : '',
  };
}

/**
 * Fetches official Instagram videos/Reels and real view insights via the Instagram Graph API.
 * Strictly enforces:
 * - Maximum 10 Latest Videos (newest first)
 * - Maximum 10 Top Most Viewed Videos (highest real views first)
 * - Never invents view counts when Instagram does not expose view metrics.
 */
export async function syncInstagramVideosFromGraphApi(
  session: InstagramTokenSession,
  options: { force?: boolean; trigger: 'sync_manual' | 'sync_auto' }
): Promise<{
  ok: boolean;
  cached?: boolean;
  requiresReauth?: boolean;
  error?: string;
  latestVideos: InstagramVideoItem[];
  topVideos: InstagramVideoItem[];
  metricsAvailable: boolean;
  metricsMessage?: string;
  lastSyncedAt: string;
}> {
  const startedAt = Date.now();
  const adminSettings = getInstagramAdminSettings();

  if (!adminSettings.enabled) {
    return {
      ok: false,
      error: 'Instagram integration is currently disabled by the administrator.',
      latestVideos: session.cachedSync?.latestVideos || [],
      topVideos: session.cachedSync?.topVideos || [],
      metricsAvailable: session.cachedSync?.metricsAvailable ?? false,
      lastSyncedAt: session.lastSyncedAt || new Date().toISOString(),
    };
  }

  // Respect cache window to avoid unnecessary Graph API requests
  const cacheTtlMs = adminSettings.cacheTtlMinutes * 60 * 1000;
  const minManualCooldownMs = 20 * 1000;
  if (session.cachedSync) {
    const ageMs = Date.now() - session.cachedSync.fetchedAt;
    const withinWindow = options.force ? ageMs < minManualCooldownMs : ageMs < cacheTtlMs;
    if (withinWindow) {
      recordInstagramLog({
        vendorUid: session.vendorUid,
        username: session.username,
        action: options.trigger,
        status: 'cached',
        apiCalls: 0,
        latestCount: session.cachedSync.latestVideos.length,
        topCount: session.cachedSync.topVideos.length,
        durationMs: Date.now() - startedAt,
      });
      return {
        ok: true,
        cached: true,
        latestVideos: session.cachedSync.latestVideos.slice(0, MAX_VIDEOS_PER_COLLECTION),
        topVideos: session.cachedSync.topVideos.slice(0, MAX_VIDEOS_PER_COLLECTION),
        metricsAvailable: session.cachedSync.metricsAvailable,
        metricsMessage: session.cachedSync.metricsMessage,
        lastSyncedAt: session.lastSyncedAt || new Date(session.cachedSync.fetchedAt).toISOString(),
      };
    }
  }

  let apiCalls = 0;

  // Check / refresh token before syncing
  const refreshStatus = await maybeRefreshInstagramToken(session);
  apiCalls += refreshStatus.apiCalls;
  if (refreshStatus.expired) {
    recordInstagramLog({
      vendorUid: session.vendorUid,
      username: session.username,
      action: options.trigger,
      status: 'error',
      apiCalls,
      durationMs: Date.now() - startedAt,
      errorMessage: session.lastSyncError || 'Access token expired',
    });
    return {
      ok: false,
      requiresReauth: true,
      error: session.lastSyncError || 'Instagram session expired. Please reconnect your account.',
      latestVideos: session.cachedSync?.latestVideos || [],
      topVideos: session.cachedSync?.topVideos || [],
      metricsAvailable: false,
      lastSyncedAt: session.lastSyncedAt || new Date().toISOString(),
    };
  }

  const version = adminSettings.apiVersion || 'v21.0';
  const mediaUrl = new URL(`https://graph.instagram.com/${version}/me/media`);
  mediaUrl.searchParams.set(
    'fields',
    'id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count'
  );
  mediaUrl.searchParams.set('limit', '50');
  mediaUrl.searchParams.set('access_token', session.accessToken);

  try {
    apiCalls += 1;
    const mediaRes = await fetch(mediaUrl.toString(), { cache: 'no-store' });
    const mediaJson = (await mediaRes.json()) as {
      data?: Array<Record<string, any>>;
      error?: { message?: string; code?: number; type?: string };
    };

    if (!mediaRes.ok || mediaJson.error) {
      const code = mediaJson.error?.code;
      const errMsg = mediaJson.error?.message || `Instagram API returned HTTP ${mediaRes.status}`;
      const isAuthErr = code === 190 || mediaRes.status === 401;
      session.status = isAuthErr ? 'expired' : 'error';
      session.lastSyncError = errMsg;
      recordInstagramLog({
        vendorUid: session.vendorUid,
        username: session.username,
        action: options.trigger,
        status: 'error',
        apiCalls,
        durationMs: Date.now() - startedAt,
        errorMessage: errMsg,
      });
      return {
        ok: false,
        requiresReauth: isAuthErr,
        error: isAuthErr
          ? 'Your Instagram connection expired or was revoked. Please reconnect your Instagram account.'
          : errMsg,
        latestVideos: session.cachedSync?.latestVideos || [],
        topVideos: session.cachedSync?.topVideos || [],
        metricsAvailable: false,
        lastSyncedAt: session.lastSyncedAt || new Date().toISOString(),
      };
    }

    const rawItems = Array.isArray(mediaJson.data) ? mediaJson.data : [];

    // Strictly filter to VIDEO / REELS only
    const videoNodes = rawItems.filter((item) => {
      const mediaType = String(item.media_type || '').toUpperCase();
      const productType = String(item.media_product_type || '').toUpperCase();
      return mediaType === 'VIDEO' || productType === 'REELS';
    });

    // Sort newest first BEFORE fetching insights so we inspect the freshest videos within rate limits
    videoNodes.sort((a, b) => {
      const ta = a.timestamp ? new Date(a.timestamp).getTime() : 0;
      const tb = b.timestamp ? new Date(b.timestamp).getTime() : 0;
      return tb - ta;
    });

    const maxInsights = Math.min(videoNodes.length, adminSettings.maxInsightsPerSync || 20);
    const enrichedVideos: InstagramVideoItem[] = [];
    let anyRealViewMetric = false;

    for (let i = 0; i < videoNodes.length; i++) {
      const node = videoNodes[i];
      const { shortcode, mediaKind, canonicalUrl, embedUrl } = extractShortcodeFromPermalink(
        node.permalink,
        node.id
      );

      let viewsCount: number | undefined = undefined;

      // Query official Instagram Insights for real video views (bounded by maxInsightsPerSync)
      if (i < maxInsights && node.id) {
        const insightMetrics = ['views', 'plays'];
        for (const metric of insightMetrics) {
          try {
            apiCalls += 1;
            const insUrl = new URL(`https://graph.instagram.com/${version}/${encodeURIComponent(String(node.id))}/insights`);
            insUrl.searchParams.set('metric', metric);
            insUrl.searchParams.set('access_token', session.accessToken);
            const insRes = await fetch(insUrl.toString(), { cache: 'no-store' });
            if (insRes.ok) {
              const insJson = (await insRes.json()) as {
                data?: Array<{ name?: string; values?: Array<{ value?: number }> }>;
              };
              const val = insJson?.data?.[0]?.values?.[0]?.value;
              if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
                viewsCount = Math.round(val);
                anyRealViewMetric = true;
                break;
              }
            }
          } catch {
            // Gracefully continue if insights permission is unavailable for this item
          }
        }
      }

      const rawCaption = typeof node.caption === 'string' ? node.caption.trim() : '';
      const shortTitle = rawCaption
        ? rawCaption.split('\n')[0].trim().slice(0, 90)
        : undefined;

      enrichedVideos.push({
        id: String(node.id || `ig_${shortcode}`),
        url: canonicalUrl,
        shortcode,
        embedUrl,
        mediaType: String(node.media_product_type || '').toUpperCase() === 'REELS' ? 'reel' : mediaKind,
        title: shortTitle,
        caption: rawCaption ? rawCaption.slice(0, 400) : undefined,
        mediaUrl: typeof node.media_url === 'string' ? node.media_url : undefined,
        thumbnailUrl:
          typeof node.thumbnail_url === 'string' && node.thumbnail_url.trim()
            ? node.thumbnail_url.trim()
            : `https://www.instagram.com/p/${shortcode}/media/?size=l`,
        viewsCount,
        likesCount:
          typeof node.like_count === 'number' && Number.isFinite(node.like_count)
            ? Math.round(node.like_count)
            : undefined,
        commentsCount:
          typeof node.comments_count === 'number' && Number.isFinite(node.comments_count)
            ? Math.round(node.comments_count)
            : undefined,
        publishedAt: typeof node.timestamp === 'string' ? node.timestamp : undefined,
      });
    }

    // Collection 1: STRICTLY Latest 10 Videos (newest first)
    const latestVideos = enrichedVideos.slice(0, MAX_VIDEOS_PER_COLLECTION);

    // Collection 2: STRICTLY Top 10 Most Viewed Videos (real view counts ONLY — never invented!)
    const videosWithRealViews = enrichedVideos.filter(
      (v) => typeof v.viewsCount === 'number' && Number.isFinite(v.viewsCount)
    );
    const topVideos = [...videosWithRealViews]
      .sort((a, b) => (b.viewsCount ?? 0) - (a.viewsCount ?? 0))
      .slice(0, MAX_VIDEOS_PER_COLLECTION);

    const metricsMessage = anyRealViewMetric
      ? undefined
      : 'View count insights are not currently available from Instagram for this account. Ensure your Instagram account is a Professional Business or Creator account with Insights permission granted.';

    const syncedIso = new Date().toISOString();
    session.lastSyncedAt = syncedIso;
    session.lastSyncError = null;
    session.status = 'connected';
    session.cachedSync = {
      fetchedAt: Date.now(),
      latestVideos,
      topVideos,
      metricsAvailable: anyRealViewMetric,
      metricsMessage,
    };

    recordInstagramLog({
      vendorUid: session.vendorUid,
      username: session.username,
      action: options.trigger,
      status: 'success',
      apiCalls,
      latestCount: latestVideos.length,
      topCount: topVideos.length,
      durationMs: Date.now() - startedAt,
    });

    return {
      ok: true,
      cached: false,
      latestVideos,
      topVideos,
      metricsAvailable: anyRealViewMetric,
      metricsMessage,
      lastSyncedAt: syncedIso,
    };
  } catch (err: any) {
    const errMsg = err instanceof Error ? err.message : 'Instagram sync failed';
    session.status = 'error';
    session.lastSyncError = errMsg;
    recordInstagramLog({
      vendorUid: session.vendorUid,
      username: session.username,
      action: options.trigger,
      status: 'error',
      apiCalls,
      durationMs: Date.now() - startedAt,
      errorMessage: errMsg,
    });
    return {
      ok: false,
      error: errMsg,
      latestVideos: session.cachedSync?.latestVideos || [],
      topVideos: session.cachedSync?.topVideos || [],
      metricsAvailable: false,
      lastSyncedAt: session.lastSyncedAt || new Date().toISOString(),
    };
  }
}
