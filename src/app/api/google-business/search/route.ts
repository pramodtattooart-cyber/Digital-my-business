import { NextRequest, NextResponse } from 'next/server';
import {
  formatPlaceToBusinessProfile,
  getGoogleMapsServerApiKey,
  GMP_SOLUTION_ID,
  normalizeBusinessQueryInput,
  resolvePhotosBatch,
} from '@/lib/google-places-server';

const SEARCH_FIELD_MASK = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.shortFormattedAddress',
  'places.addressComponents',
  'places.location',
  'places.rating',
  'places.userRatingCount',
  'places.primaryTypeDisplayName',
  'places.primaryType',
  'places.types',
  'places.nationalPhoneNumber',
  'places.internationalPhoneNumber',
  'places.websiteUri',
  'places.googleMapsUri',
  'places.googleMapsLinks',
  'places.businessStatus',
  'places.currentOpeningHours',
  'places.regularOpeningHours',
  'places.editorialSummary',
  'places.photos',
  'places.plusCode',
  'places.iconMaskBaseUri',
  'places.iconBackgroundColor',
].join(',');

export async function POST(req: NextRequest) {
  try {
    const apiKey = getGoogleMapsServerApiKey();
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Google Maps API key is not configured on the server.' },
        { status: 500 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const rawQuery = typeof body?.query === 'string' ? body.query.trim() : '';
    const regionCode = typeof body?.regionCode === 'string' && body.regionCode.trim() ? body.regionCode.trim().toUpperCase() : 'IN';
    const languageCode = typeof body?.languageCode === 'string' && body.languageCode.trim() ? body.languageCode.trim() : 'en';

    if (!rawQuery || rawQuery.length < 2) {
      return NextResponse.json(
        { error: 'Please enter a business name, city, phone number, or Google Maps link.' },
        { status: 400 }
      );
    }

    const { textQuery, extractedPlaceId } = await normalizeBusinessQueryInput(rawQuery);

    // If a direct Place ID was extracted from the user's input or Maps link, fetch that exact place directly
    if (extractedPlaceId) {
      const detailRes = await fetch(
        `https://places.googleapis.com/v1/places/${encodeURIComponent(extractedPlaceId)}?languageCode=${encodeURIComponent(languageCode)}&regionCode=${encodeURIComponent(regionCode)}`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': apiKey,
            'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
            'X-Goog-FieldMask': SEARCH_FIELD_MASK.replace(/places\./g, ''),
          },
          cache: 'no-store',
        }
      );

      if (detailRes.ok) {
        const place = await detailRes.json();
        const photos = await resolvePhotosBatch(place?.photos, apiKey, 2, 800);
        return NextResponse.json({
          results: [formatPlaceToBusinessProfile(place, photos)],
          queryUsed: extractedPlaceId,
        });
      }
    }

    const searchRes = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
        'X-Goog-FieldMask': SEARCH_FIELD_MASK,
      },
      body: JSON.stringify({
        textQuery,
        languageCode,
        regionCode,
        pageSize: 8,
      }),
      cache: 'no-store',
    });

    if (!searchRes.ok) {
      const errBody = await searchRes.json().catch(() => ({}));
      const upstreamMsg = errBody?.error?.message || `Google Places search failed (HTTP ${searchRes.status}).`;
      const status = searchRes.status === 429 || searchRes.status === 403 || searchRes.status === 400 ? searchRes.status : 502;
      return NextResponse.json({ error: upstreamMsg, statusCode: searchRes.status }, { status });
    }

    const data = await searchRes.json();
    const rawPlaces: any[] = Array.isArray(data?.places) ? data.places : [];

    // Resolve primary thumbnail & secondary photo for each candidate
    const results = await Promise.all(
      rawPlaces.map(async (place: any) => {
        const photos = await resolvePhotosBatch(place?.photos, apiKey, 2, 700);
        return formatPlaceToBusinessProfile(place, photos);
      })
    );

    return NextResponse.json({
      results,
      queryUsed: textQuery,
    });
  } catch (error: any) {
    console.error('[api/google-business/search] Error:', error);
    return NextResponse.json(
      { error: error?.message || 'Unable to reach Google Places API right now.' },
      { status: 500 }
    );
  }
}
