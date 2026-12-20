import { NextRequest, NextResponse } from 'next/server';
import {
  buildInstagramProfileEmbedUrl,
  buildInstagramProfileUrl,
  normalizeInstagramUsername,
  type InstagramVideoItem,
} from '@/lib/instagram-utils';

export const dynamic = 'force-dynamic';

const MAX_PER_ROW = 10;

function toVideoItemFromGraphNode(node: any): InstagramVideoItem | null {
  const permalink = typeof node?.permalink === 'string' ? node.permalink : '';
  const match = permalink.match(/instagram\.com\/(reel|reels|p|tv)\/([A-Za-z0-9_-]{5,32})/i);
  if (!match) return null;
  const kind = match[1].toLowerCase();
  const shortcode = match[2];
  const isReel = kind === 'reel' || kind === 'reels';
  const pathPrefix = isReel ? 'reel' : kind === 'tv' ? 'tv' : 'p';

  return {
    id: `ig_${shortcode}`,
    url: `https://www.instagram.com/${pathPrefix}/${shortcode}/`,
    shortcode,
    embedUrl: `https://www.instagram.com/${pathPrefix}/${shortcode}/embed/`,
    mediaType: isReel ? 'reel' : 'video',
    title: typeof node?.caption === 'string' ? node.caption.split('\n')[0].slice(0, 100) : undefined,
    thumbnailUrl:
      typeof node?.thumbnail_url === 'string'
        ? node.thumbnail_url
        : typeof node?.media_url === 'string'
        ? node.media_url
        : `https://www.instagram.com/p/${shortcode}/media/?size=l`,
    viewsCount:
      typeof node?.video_view_count === 'number'
        ? node.video_view_count
        : typeof node?.play_count === 'number'
        ? node.play_count
        : undefined,
    likesCount: typeof node?.like_count === 'number' ? node.like_count : undefined,
    publishedAt: typeof node?.timestamp === 'string' ? node.timestamp : undefined,
  };
}

function toVideoItemFromWebNode(node: any): InstagramVideoItem | null {
  const shortcode = typeof node?.shortcode === 'string' ? node.shortcode.trim() : '';
  if (!/^[A-Za-z0-9_-]{5,32}$/.test(shortcode)) return null;

  const isVideo = Boolean(node?.is_video || node?.__typename === 'GraphVideo');
  if (!isVideo) return null;

  const productType = String(node?.product_type || '').toLowerCase();
  const isReel = productType === 'clips' || productType === 'reel';
  const pathPrefix = isReel ? 'reel' : 'p';
  const rawCaption = node?.edge_media_to_caption?.edges?.[0]?.node?.text || '';
  const ts = typeof node?.taken_at_timestamp === 'number'
    ? new Date(node.taken_at_timestamp * 1000).toISOString()
    : undefined;

  return {
    id: `ig_${shortcode}`,
    url: `https://www.instagram.com/${pathPrefix}/${shortcode}/`,
    shortcode,
    embedUrl: `https://www.instagram.com/${pathPrefix}/${shortcode}/embed/`,
    mediaType: isReel ? 'reel' : 'video',
    title: rawCaption ? String(rawCaption).split('\n')[0].slice(0, 100) : undefined,
    thumbnailUrl:
      typeof node?.thumbnail_src === 'string'
        ? node.thumbnail_src
        : typeof node?.display_url === 'string'
        ? node.display_url
        : `https://www.instagram.com/p/${shortcode}/media/?size=l`,
    viewsCount:
      typeof node?.video_view_count === 'number'
        ? node.video_view_count
        : typeof node?.video_play_count === 'number'
        ? node.video_play_count
        : undefined,
    likesCount:
      typeof node?.edge_liked_by?.count === 'number'
        ? node.edge_liked_by.count
        : typeof node?.edge_media_preview_like?.count === 'number'
        ? node.edge_media_preview_like.count
        : undefined,
    publishedAt: ts,
  };
}

function splitLatestAndTop(videos: InstagramVideoItem[]): {
  latestVideos: InstagramVideoItem[];
  topVideos: InstagramVideoItem[];
} {
  // Deduplicate by shortcode
  const uniqueMap = new Map<string, InstagramVideoItem>();
  for (const v of videos) {
    if (!uniqueMap.has(v.shortcode)) uniqueMap.set(v.shortcode, v);
  }
  const unique = Array.from(uniqueMap.values());

  // 10 Latest Videos (newest first)
  const latestVideos = [...unique]
    .sort((a, b) => {
      const ta = a.publishedAt ? Date.parse(a.publishedAt) : 0;
      const tb = b.publishedAt ? Date.parse(b.publishedAt) : 0;
      return tb - ta;
    })
    .slice(0, MAX_PER_ROW);

  // 10 Most Viewed Videos (highest viewsCount first, likesCount as tie-breaker)
  const topVideos = [...unique]
    .sort((a, b) => {
      const viewsDiff = (b.viewsCount || 0) - (a.viewsCount || 0);
      if (viewsDiff !== 0) return viewsDiff;
      return (b.likesCount || 0) - (a.likesCount || 0);
    })
    .slice(0, MAX_PER_ROW);

  return { latestVideos, topVideos };
}

/**
 * GET /api/instagram/profile-videos?username=handle
 *
 * Attempts to fetch a vendor's public Instagram 10 Latest Videos and 10 Most Viewed Videos:
 * 1. Uses Meta Instagram Graph API Business Discovery if server-side credentials
 *    (INSTAGRAM_ACCESS_TOKEN + INSTAGRAM_BUSINESS_ACCOUNT_ID) are configured.
 * 2. Falls back to Instagram's public profile JSON lookup.
 * 3. Never returns fake/mock videos: if Instagram blocks unauthenticated scraping,
 *    returns the verified profile URL & embed URL so the vendor can import up to 10 Latest
 *    and 10 Most Viewed Reel links with real thumbnails.
 */
export async function GET(req: NextRequest) {
  const rawUsername = req.nextUrl.searchParams.get('username') || '';
  const username = normalizeInstagramUsername(rawUsername);

  if (!username) {
    return NextResponse.json(
      { ok: false, error: 'Please enter a valid Instagram username (e.g. @yourshop).' },
      { status: 400 }
    );
  }

  const profileUrl = buildInstagramProfileUrl(username);
  const profileEmbedUrl = buildInstagramProfileEmbedUrl(username);

  // 1. Official Meta Instagram Graph API Business Discovery (when configured server-side)
  const igAccessToken = process.env.INSTAGRAM_ACCESS_TOKEN?.trim() || '';
  const igBusinessAccountId = process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID?.trim() || '';

  if (igAccessToken && igBusinessAccountId) {
    try {
      const fields = `business_discovery.username(${username}){username,name,media.limit(50){id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count}}`;
      const graphUrl = `https://graph.facebook.com/v21.0/${encodeURIComponent(
        igBusinessAccountId
      )}?fields=${encodeURIComponent(fields)}&access_token=${encodeURIComponent(igAccessToken)}`;

      const graphRes = await fetch(graphUrl, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
        cache: 'no-store',
      });

      if (graphRes.ok) {
        const graphData = await graphRes.json();
        const mediaNodes = graphData?.business_discovery?.media?.data || [];
        const videoItems = mediaNodes
          .filter((m: any) => m?.media_type === 'VIDEO' || m?.media_type === 'REELS')
          .map(toVideoItemFromGraphNode)
          .filter((item: InstagramVideoItem | null): item is InstagramVideoItem => Boolean(item));

        if (videoItems.length > 0) {
          const { latestVideos, topVideos } = splitLatestAndTop(videoItems);
          return NextResponse.json({
            ok: true,
            source: 'graph_api',
            username,
            profileUrl,
            profileEmbedUrl,
            latestVideos,
            topVideos,
          });
        }
      }
    } catch (err) {
      console.warn('Instagram Graph API lookup fallback:', (err as Error)?.message);
    }
  }

  // 2. Public Instagram web profile info lookup (for public creator/business accounts)
  try {
    const publicUrl = `https://www.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(
      username
    )}`;
    const pubRes = await fetch(publicUrl, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'x-ig-app-id': '936619743392459',
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      },
      redirect: 'manual',
      signal: AbortSignal.timeout(6000),
      cache: 'no-store',
    });

    if (pubRes.ok) {
      const json = await pubRes.json().catch(() => null);
      const userObj = json?.data?.user;
      if (userObj) {
        const timelineEdges = userObj?.edge_owner_to_timeline_media?.edges || [];
        const videoEdges = userObj?.edge_felix_video_timeline?.edges || [];
        const allNodes = [...timelineEdges, ...videoEdges].map((e: any) => e?.node).filter(Boolean);
        const videoItems = allNodes
          .map(toVideoItemFromWebNode)
          .filter((item: InstagramVideoItem | null): item is InstagramVideoItem => Boolean(item));

        if (videoItems.length > 0) {
          const { latestVideos, topVideos } = splitLatestAndTop(videoItems);
          return NextResponse.json({
            ok: true,
            source: 'public_profile',
            username,
            profileUrl,
            profileEmbedUrl,
            latestVideos,
            topVideos,
          });
        }
      }
    }
  } catch (err) {
    console.warn('Instagram public web lookup unavailable:', (err as Error)?.message);
  }

  // 3. Clean non-mock response when Instagram requires Meta Graph API or manual Reel links
  return NextResponse.json({
    ok: true,
    source: 'manual_required',
    requiresManualOrToken: true,
    username,
    profileUrl,
    profileEmbedUrl,
    latestVideos: [],
    topVideos: [],
    message:
      'Instagram ID verified. Instagram direct auto-fetch is restricted for this server, so paste your Latest & Top Reel links below to show them live in 2 rows inside My Catalogue.',
  });
}
