import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const ALLOWED_IMAGE_HOSTS = [
  /^(?:[a-z0-9-]+\.)*cdninstagram\.com$/i,
  /^(?:[a-z0-9-]+\.)*fbcdn\.net$/i,
  /^(?:www\.)?instagram\.com$/i,
];

function isAllowedInstagramImageUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_IMAGE_HOSTS.some((re) => re.test(host))) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * GET /api/instagram/thumb?url=<encoded_cdn_url>
 *
 * Strictly allowlisted image proxy for Instagram CDN thumbnails so browsers can
 * render thumbnails cleanly inside My Catalogue sliders without Cross-Origin-Resource-Policy blocks.
 */
export async function GET(req: NextRequest) {
  const rawUrl = req.nextUrl.searchParams.get('url') || '';
  const target = isAllowedInstagramImageUrl(rawUrl);

  if (!target) {
    return NextResponse.json({ ok: false, error: 'Invalid thumbnail URL' }, { status: 400 });
  }

  try {
    let currentUrl = target.toString();
    let res: Response | null = null;

    // Follow at most 2 redirects, re-checking host allowlist on every hop to prevent SSRF
    for (let hop = 0; hop < 3; hop++) {
      res = await fetch(currentUrl, {
        method: 'GET',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
          Referer: 'https://www.instagram.com/',
        },
        redirect: 'manual',
        signal: AbortSignal.timeout(7000),
      });

      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get('location');
        if (!loc) break;
        const resolved = new URL(loc, currentUrl).toString();
        const checked = isAllowedInstagramImageUrl(resolved);
        if (!checked) {
          return NextResponse.json({ ok: false, error: 'Blocked redirect host' }, { status: 403 });
        }
        currentUrl = checked.toString();
        continue;
      }
      break;
    }

    if (!res || !res.ok) {
      return NextResponse.json({ ok: false, error: 'Thumbnail unavailable' }, { status: 404 });
    }

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.toLowerCase().startsWith('image/')) {
      return NextResponse.json({ ok: false, error: 'Non-image response' }, { status: 415 });
    }

    const arrayBuffer = await res.arrayBuffer();
    if (arrayBuffer.byteLength === 0 || arrayBuffer.byteLength > 8 * 1024 * 1024) {
      return NextResponse.json({ ok: false, error: 'Invalid image payload' }, { status: 422 });
    }

    return new NextResponse(arrayBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=3600, s-maxage=3600',
        'Cross-Origin-Resource-Policy': 'same-origin',
      },
    });
  } catch {
    return NextResponse.json({ ok: false, error: 'Thumbnail fetch failed' }, { status: 502 });
  }
}
