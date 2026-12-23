import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  GMP_SOLUTION_ID,
  getGoogleMapsServerApiKey,
  parseAddressComponents,
} from '@/lib/google-places-server';
import { validateExternalHttpsUrl } from '@/lib/server/referral-bridge';

export const dynamic = 'force-dynamic';

const seoExtractSchema = z.object({
  businessName: z.string().max(180).optional().default(''),
  category: z.string().max(120).optional().default(''),
  city: z.string().max(100).optional().default(''),
  state: z.string().max(100).optional().default(''),
  pincode: z.string().max(20).optional().default(''),
  address: z.string().max(300).optional().default(''),
  placeId: z.string().max(200).optional().default(''),
  website: z.string().max(300).optional().default(''),
});

const GENERIC_PLACE_TYPES = new Set([
  'point_of_interest',
  'establishment',
  'premise',
  'street_address',
  'political',
  'locality',
  'sublocality',
  'store',
]);

function dedupeTags(items: string[], maxCount = 30): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const cleaned = raw
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80);
    if (cleaned.length < 2) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= maxCount) break;
  }
  return out;
}

function buildNearMeTags(params: {
  businessName: string;
  category: string;
  city: string;
  state: string;
  pincode: string;
  googleTypes: string[];
}): string[] {
  const name = params.businessName.trim();
  const cat = params.category.trim();
  const city = params.city.trim();
  const state = params.state.trim();
  const pin = params.pincode.trim();

  const tags: string[] = [];

  if (name) {
    tags.push(name);
    if (city) tags.push(`${name} ${city}`);
    if (cat) tags.push(`${name} ${cat}`);
    tags.push(`${name} near me`);
    tags.push(`${name} contact number`);
    if (pin) tags.push(`${name} ${pin}`);
  }

  if (cat) {
    tags.push(`${cat} near me`);
    tags.push(`best ${cat} near me`);
    tags.push(`top ${cat} nearby`);
    if (city) {
      tags.push(`${cat} in ${city}`);
      tags.push(`best ${cat} in ${city}`);
    }
    if (pin) {
      tags.push(`${cat} ${pin}`);
    }
    if (state && state.toLowerCase() !== city.toLowerCase()) {
      tags.push(`${cat} in ${state}`);
    }
  }

  for (const rawType of params.googleTypes) {
    const lower = rawType.toLowerCase();
    if (GENERIC_PLACE_TYPES.has(lower)) continue;
    const readable = rawType.replace(/_/g, ' ').trim();
    if (!readable || readable.length < 3) continue;
    tags.push(readable);
    tags.push(`${readable} near me`);
    if (city) tags.push(`${readable} in ${city}`);
  }

  return dedupeTags(tags, 28);
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractMetaFromHtml(html: string): {
  title: string;
  description: string;
  keywords: string[];
} {
  const headSlice = html.slice(0, 65000);
  const titleMatch = headSlice.match(/<title[^>]*>([^<]{2,200})<\/title>/i);
  const ogTitleMatch = headSlice.match(
    /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']{2,200})["']/i
  );
  const descMatch =
    headSlice.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']{5,400})["']/i) ||
    headSlice.match(/<meta[^>]+content=["']([^"']{5,400})["'][^>]+name=["']description["']/i) ||
    headSlice.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']{5,400})["']/i);
  const kwMatch =
    headSlice.match(/<meta[^>]+name=["']keywords["'][^>]+content=["']([^"']{2,800})["']/i) ||
    headSlice.match(/<meta[^>]+content=["']([^"']{2,800})["'][^>]+name=["']keywords["']/i);

  const extractedKeywords: string[] = [];
  if (kwMatch?.[1]) {
    for (const part of decodeHtmlEntities(kwMatch[1]).split(',')) {
      if (part.trim()) extractedKeywords.push(part.trim());
    }
  }

  // Also inspect JSON-LD LocalBusiness / Organization blocks if present
  const ldMatches = headSlice.matchAll(
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  );
  for (const m of ldMatches) {
    try {
      const parsed = JSON.parse(m[1].trim());
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of items) {
        if (typeof item?.keywords === 'string') {
          for (const k of item.keywords.split(',')) {
            if (k.trim()) extractedKeywords.push(k.trim());
          }
        } else if (Array.isArray(item?.keywords)) {
          for (const k of item.keywords) {
            if (typeof k === 'string' && k.trim()) extractedKeywords.push(k.trim());
          }
        }
        if (typeof item?.name === 'string' && item.name.trim()) {
          extractedKeywords.push(item.name.trim());
        }
      }
    } catch {
      // ignore malformed third-party JSON-LD
    }
  }

  return {
    title: decodeHtmlEntities(titleMatch?.[1] || ogTitleMatch?.[1] || ''),
    description: decodeHtmlEntities(descMatch?.[1] || ''),
    keywords: dedupeTags(extractedKeywords, 20),
  };
}

/**
 * POST /api/google-business/seo-extract
 * Automatically pulls existing Google Business Profile categories/locality/summary (via Places API New)
 * AND existing website meta/JSON-LD SEO tags (SSRF-safe public HTTPS only), then merges them into
 * Google-ready Title, Meta Description, Near-Me Tags, and Nearby Areas.
 */
export async function POST(req: NextRequest) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid JSON request.' }, { status: 400 });
  }

  const parsed = seoExtractSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: 'Invalid SEO extract parameters.' }, { status: 400 });
  }

  const input = parsed.data;
  const apiKey = getGoogleMapsServerApiKey();

  let resolvedName = input.businessName.trim();
  let resolvedCategory = input.category.trim();
  let resolvedCity = input.city.trim();
  let resolvedState = input.state.trim();
  let resolvedPincode = input.pincode.trim();
  let resolvedWebsite = input.website.trim();
  let googleSummary = '';
  let googleTypes: string[] = [];
  let googleNearbyAreas: string[] = [];
  let googlePlaceMatched = false;
  let websiteTags: string[] = [];
  let websiteTitle = '';
  let websiteDescription = '';

  // 1. Query Google Places API (New) for live Google Business Profile categories, address components & summary
  if (apiKey && (input.placeId || resolvedName)) {
    const fieldMask =
      'id,displayName,primaryTypeDisplayName,types,editorialSummary,formattedAddress,addressComponents,websiteUri,rating,userRatingCount';
    try {
      let placeData: any = null;

      if (input.placeId && /^ChIJ[A-Za-z0-9_-]{8,}$/.test(input.placeId.trim())) {
        const res = await fetch(
          `https://places.googleapis.com/v1/places/${encodeURIComponent(input.placeId.trim())}?languageCode=en&regionCode=IN`,
          {
            method: 'GET',
            headers: {
              'X-Goog-Api-Key': apiKey,
              'X-Goog-FieldMask': fieldMask,
              'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
            },
            signal: AbortSignal.timeout(7000),
            cache: 'no-store',
          }
        );
        if (res.ok) {
          placeData = await res.json().catch(() => null);
        }
      } else if (resolvedName.length >= 2) {
        const textQuery = [resolvedName, resolvedCity, resolvedState].filter(Boolean).join(' ');
        const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': apiKey,
            'X-Goog-FieldMask': `places.${fieldMask.split(',').join(',places.')}`,
            'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
          },
          body: JSON.stringify({
            textQuery,
            regionCode: 'IN',
            languageCode: 'en',
            maxResultCount: 1,
          }),
          signal: AbortSignal.timeout(7000),
          cache: 'no-store',
        });
        if (res.ok) {
          const json = await res.json().catch(() => null);
          if (Array.isArray(json?.places) && json.places[0]) {
            placeData = json.places[0];
          }
        }
      }

      if (placeData) {
        googlePlaceMatched = true;
        if (placeData.displayName?.text) resolvedName = String(placeData.displayName.text);
        if (placeData.primaryTypeDisplayName?.text) {
          resolvedCategory = String(placeData.primaryTypeDisplayName.text);
        }
        if (Array.isArray(placeData.types)) {
          googleTypes = placeData.types.map((t: any) => String(t));
        }
        if (placeData.editorialSummary?.text) {
          googleSummary = String(placeData.editorialSummary.text);
        }
        if (!resolvedWebsite && placeData.websiteUri) {
          resolvedWebsite = String(placeData.websiteUri);
        }

        const addrParts = parseAddressComponents(placeData.addressComponents);
        if (!resolvedCity && addrParts.city) resolvedCity = addrParts.city;
        if (!resolvedState && addrParts.state) resolvedState = addrParts.state;
        if (!resolvedPincode && addrParts.pincode) resolvedPincode = addrParts.pincode;

        // Extract sublocality / neighborhood / locality names for Nearby Areas
        if (Array.isArray(placeData.addressComponents)) {
          for (const comp of placeData.addressComponents) {
            const types: string[] = Array.isArray(comp?.types) ? comp.types : [];
            if (
              types.includes('sublocality_level_1') ||
              types.includes('sublocality_level_2') ||
              types.includes('neighborhood') ||
              types.includes('locality') ||
              types.includes('postal_code')
            ) {
              const txt = String(comp?.longText || comp?.shortText || '').trim();
              if (txt) googleNearbyAreas.push(txt);
            }
          }
        }
      }
    } catch (err) {
      console.warn('Google Places SEO extract skipped:', (err as Error)?.message);
    }
  }

  // 2. If a public HTTPS vendor website exists, safely extract its existing Google SEO meta/JSON-LD tags
  if (resolvedWebsite) {
    const normalizedWeb = resolvedWebsite.startsWith('http')
      ? resolvedWebsite
      : `https://${resolvedWebsite}`;
    const urlCheck = validateExternalHttpsUrl(normalizedWeb);
    if (urlCheck.ok) {
      try {
        const res = await fetch(urlCheck.url.toString(), {
          method: 'GET',
          headers: {
            Accept: 'text/html,application/xhtml+xml',
            'User-Agent': 'DigitalMyBusiness-SEO-Inspector/1.0',
          },
          redirect: 'follow',
          signal: AbortSignal.timeout(6000),
        });
        const contentType = (res.headers.get('content-type') || '').toLowerCase();
        if (res.ok && contentType.includes('text/html')) {
          const html = await res.text();
          const extracted = extractMetaFromHtml(html);
          websiteTitle = extracted.title;
          websiteDescription = extracted.description;
          websiteTags = extracted.keywords;
        }
      } catch (err) {
        console.warn('Vendor website SEO meta fetch skipped:', (err as Error)?.message);
      }
    }
  }

  // 3. Build optimized Google-ready Title, Description, Near-Me Tags, and Nearby Areas
  const nearMeTags = buildNearMeTags({
    businessName: resolvedName,
    category: resolvedCategory,
    city: resolvedCity,
    state: resolvedState,
    pincode: resolvedPincode,
    googleTypes,
  });

  const googleImportedTags = dedupeTags(
    [
      ...websiteTags,
      ...googleTypes
        .filter((t) => !GENERIC_PLACE_TYPES.has(t.toLowerCase()))
        .map((t) => t.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())),
      ...googleNearbyAreas.map((a) => (resolvedCategory ? `${resolvedCategory} in ${a}` : a)),
    ],
    18
  );

  const mergedKeywords = dedupeTags([...nearMeTags, ...googleImportedTags], 30);

  const nearbyAreas = dedupeTags(
    [
      ...googleNearbyAreas,
      resolvedCity,
      resolvedPincode ? `${resolvedCity ? `${resolvedCity} ` : ''}${resolvedPincode}` : '',
      resolvedState,
    ].filter(Boolean),
    12
  );

  const defaultSeoTitle = [
    resolvedName || 'My Business',
    resolvedCategory ? `— Best ${resolvedCategory}` : '',
    resolvedCity ? `in ${resolvedCity}` : 'Near Me',
  ]
    .filter(Boolean)
    .join(' ')
    .slice(0, 68);

  const seoTitle =
    websiteTitle && resolvedName && websiteTitle.toLowerCase().includes(resolvedName.toLowerCase())
      ? websiteTitle.slice(0, 68)
      : defaultSeoTitle;

  const defaultSeoDescription = googleSummary
    ? `${resolvedName ? `${resolvedName}: ` : ''}${googleSummary}${resolvedCity ? ` Visit us in ${resolvedCity} or search near me.` : ''}`.slice(0, 160)
    : `${resolvedName || 'Verified Business'} offers trusted ${resolvedCategory || 'services'}${resolvedCity ? ` in ${resolvedCity}` : ' near you'}${resolvedPincode ? ` (${resolvedPincode})` : ''}. Call, visit, or get directions on Google Maps today.`.slice(0, 160);

  const seoDescription =
    websiteDescription && websiteDescription.length >= 40
      ? websiteDescription.slice(0, 160)
      : defaultSeoDescription;

  return NextResponse.json(
    {
      success: true,
      sources: {
        googlePlacesMatched: googlePlaceMatched,
        websiteMetaExtracted: Boolean(websiteTitle || websiteDescription || websiteTags.length > 0),
      },
      seoTitle,
      seoDescription,
      seoKeywords: mergedKeywords,
      seoGoogleTags: googleImportedTags,
      seoNearbyAreas: nearbyAreas,
    },
    { status: 200 }
  );
}
