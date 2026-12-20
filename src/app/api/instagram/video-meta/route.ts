import { NextRequest, NextResponse } from 'next/server';
import { parseInstagramVideoUrl } from '@/lib/instagram-utils';

export const dynamic = 'force-dynamic';

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\\u0026/g, '&')
    .replace(/\\\//g, '/');
}

function extractMetaFromHtml(html: string): {
  thumbnailUrl?: string;
  title?: string;
  viewsCount?: number;
  likesCount?: number;
} {
  let thumbnailUrl: string | undefined;
  let title: string | undefined;
  let viewsCount: number | undefined;
  let likesCount: number | undefined;

  // 1. og:image meta tag
  const ogImg =
    html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
  if (ogImg?.[1]) {
    thumbnailUrl = decodeHtmlEntities(ogImg[1]);
  }

  // 2. Embed image inside Instagram embed HTML (<img class="EmbeddedMediaImage" src="...">)
  if (!thumbnailUrl) {
    const embedImg = html.match(/class=["'][^"']*EmbeddedMediaImage[^"']*["'][^>]+src=["']([^"']+)["']/i) ||
      html.match(/src=["']([^"']+)["'][^>]+class=["'][^"']*EmbeddedMediaImage[^"']*["']/i);
    if (embedImg?.[1]) {
      thumbnailUrl = decodeHtmlEntities(embedImg[1]);
    }
  }

  // 3. JSON display_url / thumbnail_src inside embedded script
  if (!thumbnailUrl) {
    const jsonImg =
      html.match(/"thumbnail_src"\s*:\s*"([^"]+)"/i) ||
      html.match(/"display_url"\s*:\s*"([^"]+)"/i);
    if (jsonImg?.[1]) {
      thumbnailUrl = decodeHtmlEntities(jsonImg[1]);
    }
  }

  // Title / Caption
  const ogTitle =
    html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i);
  if (ogTitle?.[1]) {
    const cleaned = decodeHtmlEntities(ogTitle[1])
      .replace(/^Instagram\s*[:|-]?\s*/i, '')
      .replace(/\s+on\s+Instagram.*$/i, '')
      .trim();
    if (cleaned && cleaned.toLowerCase() !== 'instagram') {
      title = cleaned.slice(0, 100);
    }
  }

  // Views / Plays count if exposed in embedded JSON
  const viewsMatch =
    html.match(/"video_play_count"\s*:\s*(\d+)/i) ||
    html.match(/"video_view_count"\s*:\s*(\d+)/i) ||
    html.match(/"play_count"\s*:\s*(\d+)/i);
  if (viewsMatch?.[1]) {
    const parsedViews = Number(viewsMatch[1]);
    if (Number.isFinite(parsedViews) && parsedViews > 0) viewsCount = parsedViews;
  }

  const likesMatch =
    html.match(/"edge_media_preview_like"\s*:\s*\{\s*"count"\s*:\s*(\d+)/i) ||
    html.match(/"like_count"\s*:\s*(\d+)/i);
  if (likesMatch?.[1]) {
    const parsedLikes = Number(likesMatch[1]);
    if (Number.isFinite(parsedLikes) && parsedLikes > 0) likesCount = parsedLikes;
  }

  return { thumbnailUrl, title, viewsCount, likesCount };
}

/**
 * GET /api/instagram/video-meta?url=<instagram_reel_url>
 *
 * Resolves real thumbnail URL, caption/title, and public view count for a strictly validated
 * Instagram Reel/Video URL.
 */
export async function GET(req: NextRequest) {
  const rawUrl = req.nextUrl.searchParams.get('url') || '';
  const parsed = parseInstagramVideoUrl(rawUrl);

  if (!parsed) {
    return NextResponse.json(
      { ok: false, error: 'Please provide a valid Instagram Reel or Video URL.' },
      { status: 400 }
    );
  }

  const headers = {
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9',
  };

  let meta: {
    thumbnailUrl?: string;
    title?: string;
    viewsCount?: number;
    likesCount?: number;
  } = {};

  // Try official embed captioned endpoint first (most reliable for public Reel thumbnails)
  const candidates = [
    `${parsed.embedUrl}captioned/`,
    parsed.embedUrl,
    parsed.url,
  ];

  for (const candidate of candidates) {
    try {
      const res = await fetch(candidate, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(5500),
        cache: 'no-store',
      });
      if (!res.ok) continue;
      const html = await res.text();
      const extracted = extractMetaFromHtml(html);
      meta = {
        thumbnailUrl: meta.thumbnailUrl || extracted.thumbnailUrl,
        title: meta.title || extracted.title,
        viewsCount: meta.viewsCount ?? extracted.viewsCount,
        likesCount: meta.likesCount ?? extracted.likesCount,
      };
      if (meta.thumbnailUrl) break;
    } catch {
      // Try next candidate
    }
  }

  // Fallback to official Instagram media redirect endpoint for thumbnail
  const fallbackThumb = `https://www.instagram.com/p/${parsed.shortcode}/media/?size=l`;

  return NextResponse.json({
    ok: true,
    video: {
      ...parsed,
      title: meta.title || parsed.title,
      thumbnailUrl: meta.thumbnailUrl || fallbackThumb,
      viewsCount: meta.viewsCount,
      likesCount: meta.likesCount,
    },
  });
}
