import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { getFirestoreDoc } from '@/lib/server/firestore-rest';
import { readServerCatalogueSnapshot } from '@/lib/server/live-catalogue-cache';
import {
  resolvePublicAppOrigin,
  resolveVendorCatalogueUrls,
} from '@/lib/catalogue-sharing';
import {
  PublicCatalogueView,
  type PublicVendorCatalogueRecord,
} from '@/components/public/public-catalogue-view';

export const dynamic = 'force-dynamic';

async function fetchPublicCatalogue(vendorId: string): Promise<PublicVendorCatalogueRecord | null> {
  if (!vendorId || !/^[a-zA-Z0-9_.\-]{2,128}$/.test(vendorId)) return null;
  try {
    const doc = await getFirestoreDoc('public_vendor_seo', vendorId);
    if (doc) return doc as PublicVendorCatalogueRecord;
  } catch {
    // fall through to live snapshot cache
  }
  const cached = readServerCatalogueSnapshot(vendorId);
  return (cached as PublicVendorCatalogueRecord | null) || null;
}

async function getRequestOrigin(): Promise<string> {
  try {
    const h = await headers();
    const proto = h.get('x-forwarded-proto') || 'https';
    const host = h.get('x-forwarded-host') || h.get('host');
    if (host) return resolvePublicAppOrigin(`${proto}://${host}`);
  } catch {
    // ignore
  }
  return resolvePublicAppOrigin();
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ vendorId: string }>;
}): Promise<Metadata> {
  const { vendorId } = await params;
  const vendor = await fetchPublicCatalogue(vendorId);
  const origin = await getRequestOrigin();

  const businessName = vendor?.businessName?.trim() || 'Live Digital Catalogue';
  const urls = resolveVendorCatalogueUrls(
    {
      ...vendor,
      name: vendor?.businessName || undefined,
    },
    vendorId,
    origin
  );

  const itemCount = Array.isArray(vendor?.catalogItems) ? vendor.catalogItems.length : 0;
  const title =
    vendor?.seoTitle ||
    (vendor?.businessName
      ? `${businessName} — Live Digital Catalogue${vendor?.city ? ` (${vendor.city})` : ''}`
      : 'Live Digital Catalogue');
  const description =
    vendor?.seoDescription ||
    vendor?.description ||
    `Explore ${businessName}'s official Live Digital Catalogue${itemCount > 0 ? ` featuring ${itemCount}+ live products & services` : ''}. View latest prices, offers & book instantly on WhatsApp.`;

  const cacheBust = encodeURIComponent(String(vendor?.updatedAt || 'live'));
  const ogImageUrl = `${origin}${urls.ogImagePath}?v=${cacheBust}`;

  return {
    title,
    description,
    alternates: {
      canonical: urls.catalogueUrl,
    },
    openGraph: {
      type: 'website',
      url: urls.catalogueUrl,
      siteName: businessName,
      title,
      description,
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${businessName} — Live Digital Catalogue`,
          type: 'image/png',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImageUrl],
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

export default async function PublicVendorCataloguePage({
  params,
}: {
  params: Promise<{ vendorId: string }>;
}) {
  const { vendorId } = await params;
  const vendor = await fetchPublicCatalogue(vendorId);
  return <PublicCatalogueView vendor={vendor} vendorId={vendorId} />;
}
