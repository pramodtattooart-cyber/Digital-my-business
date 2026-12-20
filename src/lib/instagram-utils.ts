export interface InstagramVideoItem {
  id: string;
  url: string;
  shortcode: string;
  embedUrl: string;
  mediaType: 'reel' | 'video' | 'post';
  title?: string;
  caption?: string;
  mediaUrl?: string;
  thumbnailUrl?: string;
  viewsCount?: number;
  likesCount?: number;
  commentsCount?: number;
  publishedAt?: string;
}

export interface InstagramDisplayLocations {
  businessProfile?: boolean;
  catalogue?: boolean;
  liveShop?: boolean;
}

export interface InstagramShowcase {
  username: string;
  profileUrl?: string;
  latestVideos: InstagramVideoItem[];
  topVideos: InstagramVideoItem[];
  lastSyncedAt?: string;
  syncSource?: 'oauth' | 'auto' | 'manual' | 'hybrid';
  connectionStatus?: 'connected' | 'disconnected' | 'expired' | 'error';
  accountType?: string;
  instagramUserId?: string;
  connectedAt?: string;
  tokenExpiresAt?: string;
  autoSyncEnabled?: boolean;
  autoSyncIntervalMinutes?: number;
  lastSyncError?: string | null;
  metricsAvailable?: boolean;
  metricsMessage?: string;
  enableLatestSlider?: boolean;
  enableTopSlider?: boolean;
  displayLocations?: InstagramDisplayLocations;
}

const USERNAME_REGEX = /^[A-Za-z0-9._]{1,30}$/;
const SHORTCODE_REGEX = /^[A-Za-z0-9_-]{5,32}$/;

/**
 * Normalizes an Instagram handle or profile URL into a clean, safe username.
 * Accepts: "@pramodmehandi", "pramodmehandi", "https://instagram.com/pramodmehandi/"
 */
export function normalizeInstagramUsername(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') return '';
  let value = raw.trim();
  if (!value) return '';

  // Strip full URL if pasted
  if (/^https?:\/\//i.test(value) || value.toLowerCase().includes('instagram.com/')) {
    try {
      const withProto = /^https?:\/\//i.test(value) ? value : `https://${value}`;
      const parsed = new URL(withProto);
      const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
      if (host === 'instagram.com' || host === 'instagr.am') {
        const segments = parsed.pathname.split('/').filter(Boolean);
        // Ignore post/reel/stories URLs when extracting username
        if (
          segments.length > 0 &&
          !['p', 'reel', 'reels', 'tv', 'stories', 'explore', 'accounts'].includes(
            segments[0].toLowerCase()
          )
        ) {
          value = segments[0];
        } else {
          return '';
        }
      }
    } catch {
      return '';
    }
  }

  value = value.replace(/^@+/, '').replace(/\/.*$/, '').trim();
  if (!USERNAME_REGEX.test(value)) return '';
  return value;
}

export function buildInstagramProfileUrl(username: string): string {
  const clean = normalizeInstagramUsername(username);
  return clean ? `https://www.instagram.com/${clean}/` : '';
}

export function buildInstagramProfileEmbedUrl(username: string): string {
  const clean = normalizeInstagramUsername(username);
  return clean ? `https://www.instagram.com/${clean}/embed` : '';
}

/**
 * Strictly validates and parses an Instagram Reel / Video / Post URL.
 * Rejects non-Instagram hosts and unsafe URLs to prevent iframe injection.
 */
export function parseInstagramVideoUrl(
  rawUrl: string,
  title?: string,
  options?: { thumbnailUrl?: string; viewsCount?: number }
): InstagramVideoItem | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    parsed = new URL(withProto);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  if (host !== 'instagram.com' && host !== 'instagr.am' && host !== 'm.instagram.com') {
    return null;
  }

  // Supported paths:
  // /reel/<CODE>/
  // /reels/<CODE>/
  // /p/<CODE>/
  // /tv/<CODE>/
  // /<username>/reel/<CODE>/
  // /<username>/p/<CODE>/
  const segments = parsed.pathname.split('/').filter(Boolean);
  let mediaKind = '';
  let shortcode = '';

  for (let i = 0; i < segments.length - 1; i++) {
    const seg = segments[i].toLowerCase();
    if (seg === 'reel' || seg === 'reels' || seg === 'p' || seg === 'tv') {
      mediaKind = seg;
      shortcode = segments[i + 1];
      break;
    }
  }

  if (!shortcode || !SHORTCODE_REGEX.test(shortcode)) {
    return null;
  }

  const isReel = mediaKind === 'reel' || mediaKind === 'reels';
  const pathPrefix = isReel ? 'reel' : mediaKind === 'tv' ? 'tv' : 'p';
  const canonicalUrl = `https://www.instagram.com/${pathPrefix}/${shortcode}/`;
  const embedUrl = `https://www.instagram.com/${pathPrefix}/${shortcode}/embed/`;
  const cleanViews =
    typeof options?.viewsCount === 'number' &&
    Number.isFinite(options.viewsCount) &&
    options.viewsCount > 0
      ? Math.round(options.viewsCount)
      : undefined;

  return {
    id: `ig_${shortcode}`,
    url: canonicalUrl,
    shortcode,
    embedUrl,
    mediaType: isReel ? 'reel' : mediaKind === 'tv' ? 'video' : 'post',
    title: title ? title.trim().slice(0, 120) : undefined,
    thumbnailUrl:
      options?.thumbnailUrl?.trim() ||
      `https://www.instagram.com/p/${shortcode}/media/?size=l`,
    viewsCount: cleanViews,
    publishedAt: new Date().toISOString(),
  };
}

/**
 * Routes Instagram/Facebook CDN thumbnail URLs through our same-origin proxy
 * so browsers render thumbnails reliably without CORP blocks.
 * Preserves local data: URLs or non-Instagram custom uploaded image URLs as-is.
 */
export function resolveVideoThumbnailSrc(video: InstagramVideoItem): string {
  const raw =
    video.thumbnailUrl?.trim() ||
    `https://www.instagram.com/p/${video.shortcode}/media/?size=l`;

  if (raw.startsWith('data:image/') || raw.startsWith('/')) {
    return raw;
  }

  try {
    const u = new URL(raw);
    const host = u.hostname.toLowerCase();
    if (
      host === 'instagram.com' ||
      host.endsWith('.instagram.com') ||
      host.endsWith('.cdninstagram.com') ||
      host.endsWith('.fbcdn.net')
    ) {
      return `/api/instagram/thumb?url=${encodeURIComponent(raw)}`;
    }
    return raw;
  } catch {
    return `/api/instagram/thumb?url=${encodeURIComponent(
      `https://www.instagram.com/p/${video.shortcode}/media/?size=l`
    )}`;
  }
}

export function parseBulkInstagramVideoUrls(rawText: string, maxCount = 10): InstagramVideoItem[] {
  if (!rawText || typeof rawText !== 'string') return [];
  const lines = rawText
    .split(/[\n,\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const seen = new Set<string>();
  const results: InstagramVideoItem[] = [];
  for (const line of lines) {
    if (results.length >= maxCount) break;
    const item = parseInstagramVideoUrl(line);
    if (item && !seen.has(item.shortcode)) {
      seen.add(item.shortcode);
      results.push(item);
    }
  }
  return results;
}

export function formatCompactCount(value?: number): string {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return '';
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(Math.round(value));
}
