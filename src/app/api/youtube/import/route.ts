import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export interface ImportedYouTubeVideo {
  id: string;
  videoId: string;
  title: string;
  youtubeUrl: string;
  thumbnailUrl: string;
  channelName: string;
  channelId?: string;
  channelUrl?: string;
  channelAvatar?: string;
  publishedAt?: string;
  viewCount?: number;
  importedFrom: 'youtube-api' | 'youtube-public';
}

export interface ImportedYouTubeChannel {
  channelId: string;
  title: string;
  handle?: string;
  channelUrl: string;
  avatarUrl?: string;
  subscriberText?: string;
}

const FETCH_TIMEOUT_MS = 9000;
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

function getServerYouTubeApiKey(): string {
  const candidates = [
    process.env.YOUTUBE_API_KEY,
    process.env.YOUTUBE_DATA_API_KEY,
    process.env.GOOGLE_API_KEY,
  ];
  for (const raw of candidates) {
    const k = String(raw || '').trim();
    if (k.length >= 16) return k;
  }
  return '';
}

function isSafeHttpsUrl(raw?: string | null): boolean {
  if (!raw || typeof raw !== 'string') return false;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:';
  } catch {
    return false;
  }
}

function safeImageUrl(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  let candidate = raw.trim();
  if (candidate.startsWith('//')) candidate = `https:${candidate}`;
  if (!isSafeHttpsUrl(candidate)) return '';
  try {
    const host = new URL(candidate).hostname.toLowerCase();
    if (
      host.endsWith('ytimg.com') ||
      host.endsWith('ggpht.com') ||
      host.endsWith('googleusercontent.com') ||
      host.endsWith('youtube.com')
    ) {
      return candidate;
    }
    return '';
  } catch {
    return '';
  }
}

function extractVideoId(raw: string): string | null {
  const trimmed = raw.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;
  const patterns = [
    /(?:youtube\.com\/watch\?(?:[^#&]*&)*v=)([A-Za-z0-9_-]{11})/i,
    /(?:youtu\.be\/)([A-Za-z0-9_-]{11})/i,
    /(?:youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/i,
    /(?:youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/i,
    /(?:youtube\.com\/live\/)([A-Za-z0-9_-]{11})/i,
    /(?:youtube\.com\/v\/)([A-Za-z0-9_-]{11})/i,
  ];
  for (const re of patterns) {
    const m = trimmed.match(re);
    if (m?.[1]) return m[1];
  }
  return null;
}

function extractChannelIdFromInput(raw: string): string | null {
  const trimmed = raw.trim();
  if (/^UC[A-Za-z0-9_-]{22}$/.test(trimmed)) return trimmed;
  const m = trimmed.match(/youtube\.com\/channel\/(UC[A-Za-z0-9_-]{22})/i);
  return m?.[1] || null;
}

function extractChannelHandleOrPath(raw: string): string | null {
  const trimmed = raw.trim();
  if (/^@[A-Za-z0-9._-]{2,60}$/.test(trimmed)) return trimmed;
  const m = trimmed.match(
    /youtube\.com\/(@[A-Za-z0-9._-]+|c\/[A-Za-z0-9._-]+|user\/[A-Za-z0-9._-]+)/i
  );
  return m?.[1] || null;
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, num) => {
      const n = Number(num);
      return Number.isFinite(n) ? String.fromCharCode(n) : '';
    });
}

async function fetchWithTimeout(url: string, init?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      cache: 'no-store',
    });
  } finally {
    clearTimeout(timer);
  }
}

function parseJsonObjectAfterMarker(html: string, marker: string): Record<string, any> | null {
  const idx = html.indexOf(marker);
  if (idx === -1) return null;
  const start = html.indexOf('{', idx + marker.length);
  if (start === -1) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < html.length; i++) {
    const ch = html[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(html.slice(start, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

function getRunsText(node: any): string {
  if (!node) return '';
  if (typeof node.simpleText === 'string') return node.simpleText;
  if (Array.isArray(node.runs)) return node.runs.map((r: any) => r?.text || '').join('');
  return '';
}

function parseCompactViews(text: string): number | undefined {
  if (!text) return undefined;
  const m = text.replace(/,/g, '').match(/([\d.]+)\s*([KMB])?/i);
  if (!m) return undefined;
  const num = Number(m[1]);
  if (!Number.isFinite(num)) return undefined;
  const mult =
    m[2]?.toUpperCase() === 'B'
      ? 1_000_000_000
      : m[2]?.toUpperCase() === 'M'
      ? 1_000_000
      : m[2]?.toUpperCase() === 'K'
      ? 1_000
      : 1;
  return Math.round(num * mult);
}

// =====================================================================
// YOUTUBE DATA API V3 PATH (when YOUTUBE_API_KEY / GOOGLE_API_KEY set)
// =====================================================================
async function importViaApiVideo(
  apiKey: string,
  videoId: string
): Promise<{ video: ImportedYouTubeVideo | null; channel: ImportedYouTubeChannel | null }> {
  const res = await fetchWithTimeout(
    `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&id=${encodeURIComponent(
      videoId
    )}&key=${encodeURIComponent(apiKey)}`
  );
  if (!res.ok) return { video: null, channel: null };
  const data = await res.json();
  const item = data?.items?.[0];
  if (!item?.snippet) return { video: null, channel: null };

  const snip = item.snippet;
  const channelId = String(snip.channelId || '').trim();
  const channelName = String(snip.channelTitle || 'YouTube Channel').trim();
  const thumb =
    safeImageUrl(snip.thumbnails?.maxres?.url) ||
    safeImageUrl(snip.thumbnails?.high?.url) ||
    safeImageUrl(snip.thumbnails?.medium?.url) ||
    `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

  let channel: ImportedYouTubeChannel | null = channelId
    ? {
        channelId,
        title: channelName,
        channelUrl: `https://www.youtube.com/channel/${channelId}`,
      }
    : null;

  if (channelId) {
    try {
      const cRes = await fetchWithTimeout(
        `https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&id=${encodeURIComponent(
          channelId
        )}&key=${encodeURIComponent(apiKey)}`
      );
      if (cRes.ok) {
        const cData = await cRes.json();
        const ch = cData?.items?.[0];
        if (ch?.snippet) {
          channel = {
            channelId,
            title: String(ch.snippet.title || channelName),
            handle: ch.snippet.customUrl ? String(ch.snippet.customUrl) : undefined,
            channelUrl: ch.snippet.customUrl
              ? `https://www.youtube.com/${ch.snippet.customUrl}`
              : `https://www.youtube.com/channel/${channelId}`,
            avatarUrl: safeImageUrl(
              ch.snippet.thumbnails?.medium?.url || ch.snippet.thumbnails?.default?.url
            ),
            subscriberText: ch.statistics?.subscriberCount
              ? `${Number(ch.statistics.subscriberCount).toLocaleString()} subscribers`
              : undefined,
          };
        }
      }
    } catch {
      // keep basic channel info
    }
  }

  return {
    video: {
      id: `yt-${videoId}`,
      videoId,
      title: String(snip.title || `YouTube Video ${videoId}`),
      youtubeUrl: `https://www.youtube.com/watch?v=${videoId}`,
      thumbnailUrl: thumb,
      channelName: channel?.title || channelName,
      channelId: channelId || undefined,
      channelUrl: channel?.channelUrl || (channelId ? `https://www.youtube.com/channel/${channelId}` : undefined),
      channelAvatar: channel?.avatarUrl || undefined,
      publishedAt: typeof snip.publishedAt === 'string' ? snip.publishedAt : undefined,
      viewCount: item.statistics?.viewCount ? Number(item.statistics.viewCount) : undefined,
      importedFrom: 'youtube-api',
    },
    channel,
  };
}

async function importViaApiChannelVideos(
  apiKey: string,
  channelId: string,
  maxResults: number
): Promise<{ channel: ImportedYouTubeChannel | null; videos: ImportedYouTubeVideo[] }> {
  const cRes = await fetchWithTimeout(
    `https://www.googleapis.com/youtube/v3/channels?part=snippet,contentDetails,statistics&id=${encodeURIComponent(
      channelId
    )}&key=${encodeURIComponent(apiKey)}`
  );
  if (!cRes.ok) return { channel: null, videos: [] };
  const cData = await cRes.json();
  const ch = cData?.items?.[0];
  if (!ch) return { channel: null, videos: [] };

  const channel: ImportedYouTubeChannel = {
    channelId: String(ch.id || channelId),
    title: String(ch.snippet?.title || 'YouTube Channel'),
    handle: ch.snippet?.customUrl ? String(ch.snippet.customUrl) : undefined,
    channelUrl: ch.snippet?.customUrl
      ? `https://www.youtube.com/${ch.snippet.customUrl}`
      : `https://www.youtube.com/channel/${ch.id || channelId}`,
    avatarUrl: safeImageUrl(
      ch.snippet?.thumbnails?.medium?.url || ch.snippet?.thumbnails?.default?.url
    ),
    subscriberText: ch.statistics?.subscriberCount
      ? `${Number(ch.statistics.subscriberCount).toLocaleString()} subscribers`
      : undefined,
  };

  const uploadsPlaylistId = ch.contentDetails?.relatedPlaylists?.uploads;
  if (!uploadsPlaylistId) return { channel, videos: [] };

  const pRes = await fetchWithTimeout(
    `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&playlistId=${encodeURIComponent(
      uploadsPlaylistId
    )}&maxResults=${maxResults}&key=${encodeURIComponent(apiKey)}`
  );
  if (!pRes.ok) return { channel, videos: [] };
  const pData = await pRes.json();
  const items: any[] = Array.isArray(pData?.items) ? pData.items : [];

  const videoIds: string[] = [];
  const videos: ImportedYouTubeVideo[] = [];
  for (const it of items) {
    const snip = it?.snippet;
    const vid = String(snip?.resourceId?.videoId || '').trim();
    if (!/^[A-Za-z0-9_-]{11}$/.test(vid)) continue;
    videoIds.push(vid);
    const thumb =
      safeImageUrl(snip?.thumbnails?.maxres?.url) ||
      safeImageUrl(snip?.thumbnails?.high?.url) ||
      safeImageUrl(snip?.thumbnails?.medium?.url) ||
      `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`;
    videos.push({
      id: `yt-${vid}`,
      videoId: vid,
      title: String(snip?.title || `YouTube Video ${vid}`),
      youtubeUrl: `https://www.youtube.com/watch?v=${vid}`,
      thumbnailUrl: thumb,
      channelName: channel.title,
      channelId: channel.channelId,
      channelUrl: channel.channelUrl,
      channelAvatar: channel.avatarUrl,
      publishedAt: typeof snip?.publishedAt === 'string' ? snip.publishedAt : undefined,
      importedFrom: 'youtube-api',
    });
  }

  // Enrich view counts in one batched call
  if (videoIds.length > 0) {
    try {
      const sRes = await fetchWithTimeout(
        `https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${encodeURIComponent(
          videoIds.join(',')
        )}&key=${encodeURIComponent(apiKey)}`
      );
      if (sRes.ok) {
        const sData = await sRes.json();
        const statsMap = new Map<string, number>();
        for (const sItem of sData?.items || []) {
          if (sItem?.id && sItem?.statistics?.viewCount) {
            statsMap.set(String(sItem.id), Number(sItem.statistics.viewCount));
          }
        }
        videos.forEach((v) => {
          const vc = statsMap.get(v.videoId);
          if (typeof vc === 'number' && Number.isFinite(vc)) v.viewCount = vc;
        });
      }
    } catch {
      // ignore stats enrichment failure
    }
  }

  return { channel, videos };
}

async function searchChannelsViaApi(
  apiKey: string,
  query: string
): Promise<ImportedYouTubeChannel[]> {
  const res = await fetchWithTimeout(
    `https://www.googleapis.com/youtube/v3/search?part=snippet&type=channel&maxResults=6&q=${encodeURIComponent(
      query
    )}&key=${encodeURIComponent(apiKey)}`
  );
  if (!res.ok) return [];
  const data = await res.json();
  const items: any[] = Array.isArray(data?.items) ? data.items : [];
  return items
    .map((it): ImportedYouTubeChannel | null => {
      const cid = String(it?.snippet?.channelId || it?.id?.channelId || '').trim();
      if (!/^UC[A-Za-z0-9_-]{22}$/.test(cid)) return null;
      return {
        channelId: cid,
        title: String(it.snippet?.title || 'YouTube Channel'),
        channelUrl: `https://www.youtube.com/channel/${cid}`,
        avatarUrl: safeImageUrl(
          it.snippet?.thumbnails?.medium?.url || it.snippet?.thumbnails?.default?.url
        ),
      };
    })
    .filter((c): c is ImportedYouTubeChannel => Boolean(c));
}

// =====================================================================
// ZERO-KEY REAL PUBLIC YOUTUBE FALLBACK (oEmbed + RSS + Public Search)
// =====================================================================
async function importPublicVideoOEmbed(
  videoId: string
): Promise<{ video: ImportedYouTubeVideo | null; channelId?: string }> {
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  try {
    const res = await fetchWithTimeout(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`,
      { headers: { 'User-Agent': USER_AGENT } }
    );
    if (!res.ok) return { video: null };
    const data = await res.json();
    const title = String(data?.title || `YouTube Video ${videoId}`).trim();
    const channelName = String(data?.author_name || 'YouTube Channel').trim();
    const authorUrl = isSafeHttpsUrl(data?.author_url) ? String(data.author_url) : undefined;
    const thumb =
      safeImageUrl(data?.thumbnail_url) || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

    let channelId: string | undefined;
    if (authorUrl) {
      const directId = extractChannelIdFromInput(authorUrl);
      if (directId) {
        channelId = directId;
      }
    }

    return {
      video: {
        id: `yt-${videoId}`,
        videoId,
        title,
        youtubeUrl: watchUrl,
        thumbnailUrl: thumb,
        channelName,
        channelId,
        channelUrl: authorUrl,
        importedFrom: 'youtube-public',
      },
      channelId,
    };
  } catch {
    return { video: null };
  }
}

async function resolvePublicChannelMeta(
  urlOrPath: string
): Promise<ImportedYouTubeChannel | null> {
  const targetUrl = urlOrPath.startsWith('http')
    ? urlOrPath
    : `https://www.youtube.com/${urlOrPath.replace(/^\/+/, '')}`;
  if (!isSafeHttpsUrl(targetUrl)) return null;
  try {
    const res = await fetchWithTimeout(targetUrl, {
      headers: {
        'User-Agent': USER_AGENT,
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    if (!res.ok) return null;
    const html = await res.text();
    const externalId =
      html.match(/"externalId":"(UC[A-Za-z0-9_-]{22})"/)?.[1] ||
      html.match(/<meta itemprop="channelId" content="(UC[A-Za-z0-9_-]{22})"/)?.[1] ||
      html.match(/youtube\.com\/channel\/(UC[A-Za-z0-9_-]{22})/)?.[1] ||
      '';
    if (!externalId) return null;

    const initialData = parseJsonObjectAfterMarker(html, 'var ytInitialData = ');
    const metaRenderer = initialData?.metadata?.channelMetadataRenderer;
    const title = decodeXmlEntities(
      metaRenderer?.title ||
        html.match(/<meta property="og:title" content="([^"]+)"/)?.[1] ||
        'YouTube Channel'
    ).trim();
    const avatarUrl = safeImageUrl(
      metaRenderer?.avatar?.thumbnails?.[0]?.url ||
        html.match(/<meta property="og:image" content="([^"]+)"/)?.[1] ||
        ''
    );
    const vanity =
      typeof metaRenderer?.vanityChannelUrl === 'string' ? metaRenderer.vanityChannelUrl : '';
    const handleMatch = vanity.match(/(@[A-Za-z0-9._-]+)/);

    return {
      channelId: externalId,
      title,
      handle: handleMatch?.[1],
      channelUrl: isSafeHttpsUrl(vanity)
        ? vanity
        : `https://www.youtube.com/channel/${externalId}`,
      avatarUrl: avatarUrl || undefined,
    };
  } catch {
    return null;
  }
}

async function fetchPublicChannelRss(
  channelId: string,
  maxResults: number,
  fallbackChannel?: ImportedYouTubeChannel | null
): Promise<{ channel: ImportedYouTubeChannel | null; videos: ImportedYouTubeVideo[] }> {
  const res = await fetchWithTimeout(
    `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`,
    { headers: { 'User-Agent': USER_AGENT } }
  );
  if (!res.ok) return { channel: fallbackChannel || null, videos: [] };
  const xml = await res.text();

  const feedTitleMatch = xml.match(/<feed[^>]*>[\s\S]*?<title>([\s\S]*?)<\/title>/);
  const feedAuthorName = xml.match(/<feed[^>]*>[\s\S]*?<author>\s*<name>([\s\S]*?)<\/name>/);
  const channelTitle = decodeXmlEntities(
    feedAuthorName?.[1] || feedTitleMatch?.[1] || fallbackChannel?.title || 'YouTube Channel'
  ).trim();

  const channel: ImportedYouTubeChannel = {
    channelId,
    title: channelTitle,
    handle: fallbackChannel?.handle,
    channelUrl: fallbackChannel?.channelUrl || `https://www.youtube.com/channel/${channelId}`,
    avatarUrl: fallbackChannel?.avatarUrl,
    subscriberText: fallbackChannel?.subscriberText,
  };

  const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
  const videos: ImportedYouTubeVideo[] = [];
  let match: RegExpExecArray | null;
  while ((match = entryRegex.exec(xml)) !== null && videos.length < maxResults) {
    const entry = match[1];
    const vid = entry.match(/<yt:videoId>([A-Za-z0-9_-]{11})<\/yt:videoId>/)?.[1];
    if (!vid) continue;
    const rawTitle = entry.match(/<title>([\s\S]*?)<\/title>/)?.[1] || `Video ${vid}`;
    const title = decodeXmlEntities(rawTitle).trim();
    const publishedAt = entry.match(/<published>([^<]+)<\/published>/)?.[1]?.trim();
    const rawThumb = entry.match(/<media:thumbnail[^>]*url="([^"]+)"/)?.[1];
    const thumb = safeImageUrl(rawThumb) || `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`;
    const viewRaw = entry.match(/<media:statistics[^>]*views="(\d+)"/)?.[1];
    const authorName = entry.match(/<author>\s*<name>([\s\S]*?)<\/name>/)?.[1];

    videos.push({
      id: `yt-${vid}`,
      videoId: vid,
      title,
      youtubeUrl: `https://www.youtube.com/watch?v=${vid}`,
      thumbnailUrl: thumb,
      channelName: decodeXmlEntities(authorName || channelTitle).trim(),
      channelId,
      channelUrl: channel.channelUrl,
      channelAvatar: channel.avatarUrl,
      publishedAt,
      viewCount: viewRaw ? Number(viewRaw) : undefined,
      importedFrom: 'youtube-public',
    });
  }

  return { channel, videos };
}

async function searchPublicYouTubeChannels(query: string): Promise<{
  channels: ImportedYouTubeChannel[];
  fallbackVideos: ImportedYouTubeVideo[];
}> {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    query
  )}&sp=EgIQAg%3D%3D`;
  const channels: ImportedYouTubeChannel[] = [];
  const fallbackVideos: ImportedYouTubeVideo[] = [];

  try {
    const res = await fetchWithTimeout(url, {
      headers: {
        'User-Agent': USER_AGENT,
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    if (!res.ok) return { channels, fallbackVideos };
    const html = await res.text();
    const data = parseJsonObjectAfterMarker(html, 'var ytInitialData = ');
    const sections: any[] =
      data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer
        ?.contents || [];

    for (const sec of sections) {
      const items: any[] = sec?.itemSectionRenderer?.contents || [];
      for (const item of items) {
        const cr = item?.channelRenderer;
        if (cr?.channelId && /^UC[A-Za-z0-9_-]{22}$/.test(cr.channelId)) {
          const thumbs: any[] = cr?.thumbnail?.thumbnails || [];
          const bestThumb = thumbs[thumbs.length - 1]?.url || thumbs[0]?.url || '';
          const navUrl =
            cr?.navigationEndpoint?.commandMetadata?.webCommandMetadata?.url ||
            `/channel/${cr.channelId}`;
          const handleText = getRunsText(cr?.subscriberCountText) || '';
          const altHandle = navUrl.startsWith('/@') ? navUrl.slice(1) : undefined;
          const subText = getRunsText(cr?.videoCountText) || handleText || undefined;
          if (!channels.some((c) => c.channelId === cr.channelId)) {
            channels.push({
              channelId: cr.channelId,
              title: getRunsText(cr?.title) || 'YouTube Channel',
              handle: altHandle,
              channelUrl: `https://www.youtube.com${navUrl.startsWith('/') ? navUrl : `/${navUrl}`}`,
              avatarUrl: safeImageUrl(bestThumb) || undefined,
              subscriberText: subText && /subscriber/i.test(subText) ? subText : undefined,
            });
          }
        }
        if (channels.length >= 6) break;
      }
      if (channels.length >= 6) break;
    }

    // If channel filter returned empty, also try general search for matching videos
    if (channels.length === 0) {
      const vRes = await fetchWithTimeout(
        `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
        {
          headers: {
            'User-Agent': USER_AGENT,
            'Accept-Language': 'en-US,en;q=0.9',
          },
        }
      );
      if (vRes.ok) {
        const vHtml = await vRes.text();
        const vData = parseJsonObjectAfterMarker(vHtml, 'var ytInitialData = ');
        const vSections: any[] =
          vData?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer
            ?.contents || [];
        for (const sec of vSections) {
          const items: any[] = sec?.itemSectionRenderer?.contents || [];
          for (const item of items) {
            const vr = item?.videoRenderer;
            const vid = String(vr?.videoId || '').trim();
            if (!/^[A-Za-z0-9_-]{11}$/.test(vid)) continue;
            const ownerName = getRunsText(vr?.ownerText) || getRunsText(vr?.shortBylineText) || 'YouTube Channel';
            const ownerBrowseId =
              vr?.ownerText?.runs?.[0]?.navigationEndpoint?.browseEndpoint?.browseId || '';
            const ownerUrlPath =
              vr?.ownerText?.runs?.[0]?.navigationEndpoint?.commandMetadata?.webCommandMetadata?.url || '';
            const thumbs: any[] = vr?.thumbnail?.thumbnails || [];
            const bestThumb = thumbs[thumbs.length - 1]?.url || '';
            fallbackVideos.push({
              id: `yt-${vid}`,
              videoId: vid,
              title: getRunsText(vr?.title) || `YouTube Video ${vid}`,
              youtubeUrl: `https://www.youtube.com/watch?v=${vid}`,
              thumbnailUrl: safeImageUrl(bestThumb) || `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
              channelName: ownerName,
              channelId: /^UC[A-Za-z0-9_-]{22}$/.test(ownerBrowseId) ? ownerBrowseId : undefined,
              channelUrl: ownerUrlPath ? `https://www.youtube.com${ownerUrlPath}` : undefined,
              viewCount: parseCompactViews(getRunsText(vr?.viewCountText)),
              importedFrom: 'youtube-public',
            });
            if (fallbackVideos.length >= 12) break;
          }
          if (fallbackVideos.length >= 12) break;
        }
      }
    }
  } catch {
    // ignore public search failure
  }

  return { channels, fallbackVideos };
}

async function handleImport(rawQuery: string, maxResultsRaw: number) {
  const query = rawQuery.trim();
  if (!query || query.length < 2) {
    return NextResponse.json(
      { ok: false, error: 'Please enter a YouTube channel name, @handle, channel URL, or video link.' },
      { status: 400 }
    );
  }
  const maxResults = Math.min(25, Math.max(1, Math.round(maxResultsRaw || 12)));
  const apiKey = getServerYouTubeApiKey();
  const hasApiKey = Boolean(apiKey);

  // 1. Direct Video Link / Video ID
  const videoId = extractVideoId(query);
  if (videoId) {
    if (hasApiKey) {
      const apiResult = await importViaApiVideo(apiKey, videoId);
      if (apiResult.video) {
        return NextResponse.json({
          ok: true,
          source: 'youtube-api',
          mode: 'video',
          channel: apiResult.channel,
          channels: apiResult.channel ? [apiResult.channel] : [],
          videos: [apiResult.video],
        });
      }
    }

    const pub = await importPublicVideoOEmbed(videoId);
    if (pub.video) {
      const channel: ImportedYouTubeChannel | null = pub.video.channelUrl
        ? {
            channelId: pub.channelId || '',
            title: pub.video.channelName,
            channelUrl: pub.video.channelUrl,
          }
        : null;
      return NextResponse.json({
        ok: true,
        source: 'youtube-public',
        mode: 'video',
        channel,
        channels: channel ? [channel] : [],
        videos: [pub.video],
      });
    }

    // Even if oEmbed fails for an unlisted/restricted video, provide valid thumbnail + ID preview
    return NextResponse.json({
      ok: true,
      source: 'youtube-public',
      mode: 'video',
      channel: null,
      channels: [],
      videos: [
        {
          id: `yt-${videoId}`,
          videoId,
          title: `YouTube Video (${videoId})`,
          youtubeUrl: `https://www.youtube.com/watch?v=${videoId}`,
          thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          channelName: 'YouTube Video',
          importedFrom: 'youtube-public',
        } satisfies ImportedYouTubeVideo,
      ],
    });
  }

  // 2. Direct Channel ID (UC...)
  const directChannelId = extractChannelIdFromInput(query);
  if (directChannelId) {
    if (hasApiKey) {
      const apiRes = await importViaApiChannelVideos(apiKey, directChannelId, maxResults);
      if (apiRes.videos.length > 0 || apiRes.channel) {
        return NextResponse.json({
          ok: true,
          source: 'youtube-api',
          mode: 'channel',
          channel: apiRes.channel,
          channels: apiRes.channel ? [apiRes.channel] : [],
          videos: apiRes.videos,
        });
      }
    }
    const rssRes = await fetchPublicChannelRss(directChannelId, maxResults);
    if (rssRes.videos.length > 0 || rssRes.channel) {
      return NextResponse.json({
        ok: true,
        source: 'youtube-public',
        mode: 'channel',
        channel: rssRes.channel,
        channels: rssRes.channel ? [rssRes.channel] : [],
        videos: rssRes.videos,
      });
    }
  }

  // 3. Channel URL / @handle
  const handleOrPath = extractChannelHandleOrPath(query);
  if (handleOrPath) {
    if (hasApiKey && handleOrPath.startsWith('@')) {
      try {
        const hRes = await fetchWithTimeout(
          `https://www.googleapis.com/youtube/v3/channels?part=snippet,contentDetails,statistics&forHandle=${encodeURIComponent(
            handleOrPath
          )}&key=${encodeURIComponent(apiKey)}`
        );
        if (hRes.ok) {
          const hData = await hRes.json();
          const cid = hData?.items?.[0]?.id;
          if (cid) {
            const apiRes = await importViaApiChannelVideos(apiKey, String(cid), maxResults);
            if (apiRes.videos.length > 0 || apiRes.channel) {
              return NextResponse.json({
                ok: true,
                source: 'youtube-api',
                mode: 'channel',
                channel: apiRes.channel,
                channels: apiRes.channel ? [apiRes.channel] : [],
                videos: apiRes.videos,
              });
            }
          }
        }
      } catch {
        // fallback below
      }
    }

    const meta = await resolvePublicChannelMeta(handleOrPath);
    if (meta?.channelId) {
      if (hasApiKey) {
        const apiRes = await importViaApiChannelVideos(apiKey, meta.channelId, maxResults);
        if (apiRes.videos.length > 0) {
          return NextResponse.json({
            ok: true,
            source: 'youtube-api',
            mode: 'channel',
            channel: apiRes.channel || meta,
            channels: [apiRes.channel || meta],
            videos: apiRes.videos,
          });
        }
      }
      const rssRes = await fetchPublicChannelRss(meta.channelId, maxResults, meta);
      if (rssRes.videos.length > 0 || rssRes.channel) {
        return NextResponse.json({
          ok: true,
          source: 'youtube-public',
          mode: 'channel',
          channel: rssRes.channel || meta,
          channels: [rssRes.channel || meta],
          videos: rssRes.videos,
        });
      }
    }
  }

  // 4. Channel Name Search
  if (hasApiKey) {
    const apiChannels = await searchChannelsViaApi(apiKey, query);
    if (apiChannels.length > 0) {
      const top = apiChannels[0];
      const apiRes = await importViaApiChannelVideos(apiKey, top.channelId, maxResults);
      return NextResponse.json({
        ok: true,
        source: 'youtube-api',
        mode: 'search',
        channel: apiRes.channel || top,
        channels: apiChannels,
        videos: apiRes.videos,
      });
    }
  }

  const pubSearch = await searchPublicYouTubeChannels(query);
  if (pubSearch.channels.length > 0) {
    const top = pubSearch.channels[0];
    const rssRes = await fetchPublicChannelRss(top.channelId, maxResults, top);
    return NextResponse.json({
      ok: true,
      source: 'youtube-public',
      mode: 'search',
      channel: rssRes.channel || top,
      channels: pubSearch.channels,
      videos: rssRes.videos,
    });
  }

  if (pubSearch.fallbackVideos.length > 0) {
    return NextResponse.json({
      ok: true,
      source: 'youtube-public',
      mode: 'search',
      channel: null,
      channels: [],
      videos: pubSearch.fallbackVideos.slice(0, maxResults),
    });
  }

  return NextResponse.json(
    {
      ok: false,
      error:
        'Is naam ya link se koi YouTube channel/video nahi mila. Sahi channel name, @handle, ya YouTube video link daalein.',
      hasApiKey,
    },
    { status: 404 }
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const query = String(body?.query || '');
    const maxResults = Number(body?.maxResults || 12);
    return await handleImport(query, maxResults);
  } catch {
    return NextResponse.json(
      { ok: false, error: 'YouTube data import karte waqt error aaya. Dobara try karein.' },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const query = String(searchParams.get('query') || '');
  const maxResults = Number(searchParams.get('maxResults') || 12);
  return await handleImport(query, maxResults);
}
