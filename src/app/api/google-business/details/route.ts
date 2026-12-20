import { NextRequest, NextResponse } from 'next/server';
import {
  formatPlaceToBusinessProfile,
  getGoogleMapsServerApiKey,
  GMP_SOLUTION_ID,
  resolvePhotosBatch,
} from '@/lib/google-places-server';

const DETAILS_FIELD_MASK = [
  'id',
  'displayName',
  'formattedAddress',
  'shortFormattedAddress',
  'addressComponents',
  'location',
  'rating',
  'userRatingCount',
  'primaryTypeDisplayName',
  'primaryType',
  'types',
  'nationalPhoneNumber',
  'internationalPhoneNumber',
  'websiteUri',
  'googleMapsUri',
  'googleMapsLinks',
  'businessStatus',
  'currentOpeningHours',
  'regularOpeningHours',
  'editorialSummary',
  'photos',
  'reviews',
  'plusCode',
  'iconMaskBaseUri',
  'iconBackgroundColor',
].join(',');

export async function GET(req: NextRequest) {
  try {
    const apiKey = getGoogleMapsServerApiKey();
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Google Maps API key is not configured on the server.' },
        { status: 500 }
      );
    }

    const { searchParams } = new URL(req.url);
    const placeId = (searchParams.get('placeId') || '').trim();
    const languageCode = (searchParams.get('languageCode') || 'en').trim();
    const regionCode = (searchParams.get('regionCode') || 'IN').trim().toUpperCase();

    if (!placeId) {
      return NextResponse.json({ error: 'placeId query parameter is required.' }, { status: 400 });
    }

    const detailRes = await fetch(
      `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?languageCode=${encodeURIComponent(languageCode)}&regionCode=${encodeURIComponent(regionCode)}`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
          'X-Goog-FieldMask': DETAILS_FIELD_MASK,
        },
        cache: 'no-store',
      }
    );

    if (!detailRes.ok) {
      const errBody = await detailRes.json().catch(() => ({}));
      const upstreamMsg = errBody?.error?.message || `Google Place Details failed (HTTP ${detailRes.status}).`;
      const status = detailRes.status === 429 || detailRes.status === 403 || detailRes.status === 400 ? detailRes.status : 502;
      return NextResponse.json({ error: upstreamMsg, statusCode: detailRes.status }, { status });
    }

    const place = await detailRes.json();
    // Resolve up to 8 high-resolution photos so vendor can pick exact Logo & Poster/Banner
    const photos = await resolvePhotosBatch(place?.photos, apiKey, 8, 1200);
    const business = formatPlaceToBusinessProfile(place, photos);

    return NextResponse.json({ business });
  } catch (error: any) {
    console.error('[api/google-business/details] Error:', error);
    return NextResponse.json(
      { error: error?.message || 'Unable to fetch full Google Business details.' },
      { status: 500 }
    );
  }
}
