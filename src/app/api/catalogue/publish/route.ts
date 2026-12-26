import { NextResponse } from 'next/server';
import {
  findServerCatalogueSnapshotBySlug,
  isValidSnapshotVendorId,
  readServerCatalogueSnapshot,
  writeServerCatalogueSnapshot,
} from '@/lib/server/live-catalogue-cache';
import { upsertExportVendors } from '@/lib/server/vendor-feed-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ALLOWED_KEYS = new Set([
  'vendorId',
  'businessName',
  'tagline',
  'category',
  'description',
  'seoTitle',
  'seoDescription',
  'city',
  'state',
  'pincode',
  'address',
  'publicPhone',
  'whatsapp',
  'website',
  'logo',
  'banner',
  'banners',
  'coverImage',
  'thumbnailPoster',
  'customDomain',
  'verifiedSubdomain',
  'verifiedSubdomainHost',
  'shopSlug',
  'catalogueUrl',
  'domainStatus',
  'googlePlaceId',
  'googleMapsUri',
  'googleDirectionsUri',
  'latitude',
  'longitude',
  'googleRating',
  'googleReviewCount',
  'googleReviews',
  'googleOpeningHoursText',
  'googleGalleryPhotos',
  'promoVideos',
  'instagramShowcase',
  'policies',
  'socialLinks',
  'catalogItems',
  'catalogueTheme',
  'artists',
  'artistStripPosition',
  'artistStripTheme',
  'featureVisibility',
  'shareAnalytics',
  'isPublished',
  'updatedAt',
]);

function pickPublicPayload(raw: Record<string, any>): Record<string, any> {
  const clean: Record<string, any> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (ALLOWED_KEYS.has(k) && v !== undefined) {
      clean[k] = v;
    }
  }
  return clean;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const vendorId = String(searchParams.get('vendorId') || '').trim();
  const slug = String(searchParams.get('slug') || '').trim();

  if (slug) {
    const matched = findServerCatalogueSnapshotBySlug(slug);
    if (!matched) {
      return NextResponse.json({ ok: false, vendor: null }, { status: 404 });
    }
    return NextResponse.json(
      { ok: true, vendorId: matched.vendorId, vendor: matched.vendor },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  if (!isValidSnapshotVendorId(vendorId)) {
    return NextResponse.json({ ok: false, error: 'Invalid vendorId' }, { status: 400 });
  }

  const snapshot = readServerCatalogueSnapshot(vendorId);
  if (!snapshot) {
    return NextResponse.json({ ok: false, vendor: null }, { status: 404 });
  }

  return NextResponse.json(
    { ok: true, vendor: snapshot },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const vendorId = String(body?.vendorId || '').trim();
    if (!isValidSnapshotVendorId(vendorId)) {
      return NextResponse.json({ ok: false, error: 'Invalid vendorId' }, { status: 400 });
    }

    const rawSnapshot = body?.payload && typeof body.payload === 'object' ? body.payload : body;
    const cleanPayload = pickPublicPayload(rawSnapshot);
    if (!cleanPayload.businessName || typeof cleanPayload.businessName !== 'string') {
      cleanPayload.businessName = 'Live Digital Catalogue';
    }
    cleanPayload.vendorId = vendorId;
    cleanPayload.isPublished = true;
    cleanPayload.updatedAt = new Date().toISOString();

    const saved = writeServerCatalogueSnapshot(vendorId, cleanPayload);
    if (!saved) {
      return NextResponse.json(
        { ok: false, error: 'Snapshot payload exceeds limit or is invalid' },
        { status: 413 }
      );
    }

    // Keep the External Vendor Export API store updated automatically
    upsertExportVendors([cleanPayload]);

    return NextResponse.json({
      ok: true,
      vendorId,
      itemCount: Array.isArray(cleanPayload.catalogItems) ? cleanPayload.catalogItems.length : 0,
      updatedAt: cleanPayload.updatedAt,
    });
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON payload' }, { status: 400 });
  }
}
