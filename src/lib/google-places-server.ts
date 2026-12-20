// Server-side helper for Google Maps Platform Places API (New)
// Docs: https://developers.google.com/maps/documentation/places/web-service/overview?utm_campaign=gmp_mcp_codeassist_v1_aistudio

export const GMP_SOLUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';

export interface GooglePhotoAsset {
  name: string;
  uri: string;
  widthPx?: number;
  heightPx?: number;
  attribution?: {
    displayName?: string;
    uri?: string;
  };
}

export interface GoogleReviewItem {
  author: string;
  authorUri?: string;
  rating: number;
  text: string;
  relativeTime: string;
}

export interface GoogleBusinessProfileData {
  placeId: string;
  name: string;
  category: string;
  types: string[];
  businessStatus: string;
  description: string;
  address: string;
  shortAddress: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  plusCode?: string;
  phone: string;
  internationalPhone: string;
  website: string;
  googleMapsUri: string;
  directionsUri: string;
  reviewsUri: string;
  writeAReviewUri: string;
  photosUri: string;
  location: { lat: number; lng: number } | null;
  rating: number | null;
  userRatingCount: number;
  isOpenNow: boolean | null;
  openingHoursText: string[];
  businessHours: Record<string, { isOpen: boolean; openTime: string; closeTime: string }>;
  logo: string;
  banner: string;
  photos: GooglePhotoAsset[];
  reviews: GoogleReviewItem[];
  iconMaskBaseUri?: string;
  iconBackgroundColor?: string;
}

export function getGoogleMapsServerApiKey(): string {
  return (
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    process.env.GOOGLE_MAPS_API_KEY ||
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
    ''
  ).trim();
}

export async function normalizeBusinessQueryInput(rawInput: string): Promise<{
  textQuery: string;
  extractedPlaceId?: string;
}> {
  let cleaned = rawInput.trim();
  if (!cleaned) return { textQuery: '' };

  // If user pasted a direct Place ID (e.g. ChIJ...)
  if (/^ChIJ[A-Za-z0-9_-]{10,}$/.test(cleaned)) {
    return { textQuery: cleaned, extractedPlaceId: cleaned };
  }

  // If user pasted a Google Maps short link or full Maps URL
  if (/^https?:\/\//i.test(cleaned)) {
    let finalUrl = cleaned;
    try {
      const parsedInitial = new URL(cleaned);
      const host = parsedInitial.hostname.toLowerCase();
      if (host === 'maps.app.goo.gl' || host === 'goo.gl' || host === 'g.page') {
        const res = await fetch(cleaned, {
          method: 'HEAD',
          redirect: 'follow',
          signal: AbortSignal.timeout(5000),
        });
        if (res.url) finalUrl = res.url;
      }
    } catch {
      // Fall back to parsing the original URL string
    }

    try {
      const parsed = new URL(finalUrl);
      const queryPlaceId = parsed.searchParams.get('query_place_id') || parsed.searchParams.get('place_id');
      if (queryPlaceId && /^ChIJ[A-Za-z0-9_-]{10,}$/.test(queryPlaceId)) {
        return { textQuery: queryPlaceId, extractedPlaceId: queryPlaceId };
      }

      const qParam = parsed.searchParams.get('q') || parsed.searchParams.get('query');
      if (qParam && qParam.trim().length > 2) {
        return { textQuery: qParam.trim() };
      }

      // Extract business name from /maps/place/<Business+Name>/@...
      const placeMatch = parsed.pathname.match(/\/maps\/place\/([^/]+)/i);
      if (placeMatch?.[1]) {
        const decoded = decodeURIComponent(placeMatch[1].replace(/\+/g, ' ')).trim();
        if (decoded) return { textQuery: decoded };
      }
    } catch {
      // Ignore malformed URL and fall back to text search
    }
  }

  return { textQuery: cleaned };
}

export async function resolvePlacePhotoUri(
  photoName: string,
  apiKey: string,
  maxWidthPx = 1000
): Promise<string | null> {
  if (!photoName || !apiKey) return null;
  try {
    const url = `https://places.googleapis.com/v1/${photoName}/media?maxWidthPx=${maxWidthPx}&skipHttpRedirect=true`;
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'X-Goog-Api-Key': apiKey,
        'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
      },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = await res.json();
    return typeof data?.photoUri === 'string' ? data.photoUri : null;
  } catch {
    return null;
  }
}

export async function resolvePhotosBatch(
  rawPhotos: any[] | undefined,
  apiKey: string,
  limit = 6,
  maxWidthPx = 1200
): Promise<GooglePhotoAsset[]> {
  if (!Array.isArray(rawPhotos) || rawPhotos.length === 0) return [];
  const slice = rawPhotos.slice(0, limit);
  const resolved = await Promise.all(
    slice.map(async (photo: any): Promise<GooglePhotoAsset | null> => {
      if (!photo?.name) return null;
      const uri = await resolvePlacePhotoUri(photo.name, apiKey, maxWidthPx);
      if (!uri) return null;
      const firstAttr = Array.isArray(photo.authorAttributions) ? photo.authorAttributions[0] : undefined;
      return {
        name: photo.name,
        uri,
        widthPx: typeof photo.widthPx === 'number' ? photo.widthPx : undefined,
        heightPx: typeof photo.heightPx === 'number' ? photo.heightPx : undefined,
        attribution: firstAttr
          ? {
              displayName: firstAttr.displayName || undefined,
              uri: firstAttr.uri
                ? firstAttr.uri.startsWith('//')
                  ? `https:${firstAttr.uri}`
                  : firstAttr.uri
                : undefined,
            }
          : undefined,
      };
    })
  );
  return resolved.filter((item): item is GooglePhotoAsset => item !== null);
}

export function parseAddressComponents(components: any[] | undefined): {
  city: string;
  state: string;
  pincode: string;
  country: string;
} {
  if (!Array.isArray(components)) {
    return { city: '', state: '', pincode: '', country: '' };
  }

  const findByTypes = (types: string[]) => {
    for (const target of types) {
      const found = components.find(
        (c: any) => Array.isArray(c?.types) && c.types.includes(target)
      );
      if (found?.longText || found?.shortText) {
        return String(found.longText || found.shortText);
      }
    }
    return '';
  };

  return {
    city: findByTypes(['locality', 'administrative_area_level_2', 'sublocality_level_1']),
    state: findByTypes(['administrative_area_level_1']),
    pincode: findByTypes(['postal_code']),
    country: findByTypes(['country']),
  };
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function parseOpeningHours(regularOpeningHours: any): {
  openingHoursText: string[];
  businessHours: Record<string, { isOpen: boolean; openTime: string; closeTime: string }>;
} {
  const defaultHours: Record<string, { isOpen: boolean; openTime: string; closeTime: string }> = {
    Monday: { isOpen: true, openTime: '09:00', closeTime: '21:00' },
    Tuesday: { isOpen: true, openTime: '09:00', closeTime: '21:00' },
    Wednesday: { isOpen: true, openTime: '09:00', closeTime: '21:00' },
    Thursday: { isOpen: true, openTime: '09:00', closeTime: '21:00' },
    Friday: { isOpen: true, openTime: '09:00', closeTime: '21:00' },
    Saturday: { isOpen: true, openTime: '09:00', closeTime: '21:00' },
    Sunday: { isOpen: false, openTime: '10:00', closeTime: '19:00' },
  };

  const weekdayDescriptions: string[] = Array.isArray(regularOpeningHours?.weekdayDescriptions)
    ? regularOpeningHours.weekdayDescriptions.map((line: any) => String(line))
    : [];

  const periods = regularOpeningHours?.periods;
  if (!Array.isArray(periods) || periods.length === 0) {
    return { openingHoursText: weekdayDescriptions, businessHours: defaultHours };
  }

  // Start with all days closed when Google provides explicit periods
  const mapped: Record<string, { isOpen: boolean; openTime: string; closeTime: string }> = {};
  for (const day of DAY_NAMES) {
    mapped[day] = { isOpen: false, openTime: '09:00', closeTime: '21:00' };
  }

  // Handle "Open 24 hours" single period (day 0, hour 0, minute 0, no close)
  if (periods.length === 1 && periods[0]?.open?.day === 0 && !periods[0]?.close) {
    for (const day of DAY_NAMES) {
      mapped[day] = { isOpen: true, openTime: '00:00', closeTime: '23:59' };
    }
    return { openingHoursText: weekdayDescriptions, businessHours: mapped };
  }

  for (const period of periods) {
    const openDayIdx = typeof period?.open?.day === 'number' ? period.open.day : -1;
    if (openDayIdx < 0 || openDayIdx > 6) continue;
    const dayName = DAY_NAMES[openDayIdx];
    const openHour = typeof period?.open?.hour === 'number' ? period.open.hour : 9;
    const openMinute = typeof period?.open?.minute === 'number' ? period.open.minute : 0;
    const closeHour = typeof period?.close?.hour === 'number' ? period.close.hour : 21;
    const closeMinute = typeof period?.close?.minute === 'number' ? period.close.minute : 0;

    mapped[dayName] = {
      isOpen: true,
      openTime: `${pad2(openHour)}:${pad2(openMinute)}`,
      closeTime: `${pad2(closeHour)}:${pad2(closeMinute)}`,
    };
  }

  return { openingHoursText: weekdayDescriptions, businessHours: mapped };
}

export function formatPlaceToBusinessProfile(
  place: any,
  photos: GooglePhotoAsset[]
): GoogleBusinessProfileData {
  const addrParts = parseAddressComponents(place?.addressComponents);
  const { openingHoursText, businessHours } = parseOpeningHours(place?.regularOpeningHours);

  const landscapePhoto = photos.find((p) => (p.widthPx || 0) >= (p.heightPx || 0)) || photos[0];
  const squareOrAlternatePhoto =
    photos.find((p) => p.uri !== landscapePhoto?.uri && Math.abs((p.widthPx || 1) - (p.heightPx || 1)) < 300) ||
    photos[1] ||
    photos[0];

  const reviews: GoogleReviewItem[] = Array.isArray(place?.reviews)
    ? place.reviews.slice(0, 6).map((rev: any) => ({
        author: rev?.authorAttribution?.displayName || 'Google Reviewer',
        authorUri: rev?.authorAttribution?.uri || undefined,
        rating: typeof rev?.rating === 'number' ? rev.rating : 5,
        text: rev?.text?.text || rev?.originalText?.text || '',
        relativeTime: rev?.relativePublishTimeDescription || '',
      }))
    : [];

  const category =
    place?.primaryTypeDisplayName?.text ||
    (Array.isArray(place?.types) && place.types[0]
      ? String(place.types[0]).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
      : 'Local Business');

  const description =
    place?.editorialSummary?.text ||
    `${place?.displayName?.text || 'Verified Business'} — ${category}${addrParts.city ? ` in ${addrParts.city}` : ''}.`;

  const lat = typeof place?.location?.latitude === 'number' ? place.location.latitude : null;
  const lng = typeof place?.location?.longitude === 'number' ? place.location.longitude : null;

  const placeId = String(place?.id || '').trim();
  const googleMapsUri =
    place?.googleMapsLinks?.placeUri ||
    place?.googleMapsUri ||
    (placeId ? `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(placeId)}` : '');

  const directionsUri =
    place?.googleMapsLinks?.directionsUri ||
    (lat !== null && lng !== null
      ? `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`
      : googleMapsUri);

  return {
    placeId,
    name: place?.displayName?.text || 'Google Business',
    category,
    types: Array.isArray(place?.types) ? place.types : [],
    businessStatus: place?.businessStatus || 'OPERATIONAL',
    description,
    address: place?.formattedAddress || place?.shortFormattedAddress || '',
    shortAddress: place?.shortFormattedAddress || place?.formattedAddress || '',
    city: addrParts.city,
    state: addrParts.state,
    pincode: addrParts.pincode,
    country: addrParts.country,
    plusCode: place?.plusCode?.compoundCode || place?.plusCode?.globalCode || undefined,
    phone: place?.nationalPhoneNumber || place?.internationalPhoneNumber || '',
    internationalPhone: place?.internationalPhoneNumber || place?.nationalPhoneNumber || '',
    website: place?.websiteUri || '',
    googleMapsUri,
    directionsUri,
    reviewsUri: place?.googleMapsLinks?.reviewsUri || googleMapsUri,
    writeAReviewUri: place?.googleMapsLinks?.writeAReviewUri || googleMapsUri,
    photosUri: place?.googleMapsLinks?.photosUri || googleMapsUri,
    location: lat !== null && lng !== null ? { lat, lng } : null,
    rating: typeof place?.rating === 'number' ? place.rating : null,
    userRatingCount: typeof place?.userRatingCount === 'number' ? place.userRatingCount : 0,
    isOpenNow:
      typeof place?.currentOpeningHours?.openNow === 'boolean'
        ? place.currentOpeningHours.openNow
        : null,
    openingHoursText,
    businessHours,
    logo: squareOrAlternatePhoto?.uri || '',
    banner: landscapePhoto?.uri || '',
    photos,
    reviews,
    iconMaskBaseUri: place?.iconMaskBaseUri || undefined,
    iconBackgroundColor: place?.iconBackgroundColor || undefined,
  };
}
