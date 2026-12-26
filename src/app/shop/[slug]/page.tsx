import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { getFirestoreDoc, runEqualityQuery } from '@/lib/server/firestore-rest';
import { findServerCatalogueSnapshotBySlug } from '@/lib/server/live-catalogue-cache';
import {
  resolvePublicAppOrigin,
  resolveVendorCatalogueUrls,
} from '@/lib/catalogue-sharing';
import {
  PublicCatalogueView,
  type PublicVendorCatalogueRecord,
} from '@/components/public/public-catalogue-view';

export const dynamic = 'force-dynamic';

function sanitizeSlug(raw: string): string {
  return decodeURIComponent(String(raw || ''))
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_.\-]/g, '')
    .slice(0, 128);
}

async function fetchVendorBySlug(
  rawSlug: string
): Promise<{ vendor: PublicVendorCatalogueRecord | null; vendorId: string }> {
  const slug = sanitizeSlug(rawSlug);
  if (!slug || slug.length < 2) return { vendor: null, vendorId: slug };

  // 1. Fast server snapshot lookup (matches vendorId, shopSlug, verifiedSubdomain, businessName slug)
  const cached = findServerCatalogueSnapshotBySlug(slug);
  if (cached?.vendor) {
    return {
      vendor: cached.vendor as PublicVendorCatalogueRecord,
      vendorId: cached.vendorId,
    };
  }

  // 2. Direct Firestore public_vendor_seo lookup if slug matches a vendorId
  try {
    const directDoc = await getFirestoreDoc('public_vendor_seo', slug);
    if (directDoc) {
      return {
        vendor: directDoc as PublicVendorCatalogueRecord,
        vendorId: String(directDoc.vendorId || slug),
      };
    }
  } catch {
    // proceed to slug query
  }

  // 3. Firestore query on verifiedSubdomain / shopSlug for permanent cross-instance resolution
  try {
    const matches = await runEqualityQuery('public_vendor_seo', 'verifiedSubdomain', slug, 1);
    if (matches.length > 0 && matches[0]) {
      const rec = matches[0] as PublicVendorCatalogueRecord;
      return {
        vendor: rec,
        vendorId: String(rec.vendorId || rec.id || slug),
      };
    }
  } catch {
    // fallback if unindexed or unavailable
  }

  return { vendor: null, vendorId: slug };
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
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { vendor, vendorId } = await fetchVendorBySlug(slug);
  const origin = await getRequestOrigin();

  const businessName = vendor?.businessName?.trim() || 'Live Shop Website';
  const urls = resolveVendorCatalogueUrls(
    {
      ...vendor,
      name: vendor?.businessName || undefined,
      verifiedSubdomain: vendor?.verifiedSubdomain || slug,
    },
    vendorId,
    origin
  );

  const itemCount = Array.isArray(vendor?.catalogItems) ? vendor.catalogItems.length : 0;
  const title =
    vendor?.seoTitle ||
    (vendor?.businessName
      ? `${businessName} — Official Live Shop Website${vendor?.city ? ` (${vendor.city})` : ''}`
      : 'Live Shop Website — Dukaango');
  const description =
    vendor?.seoDescription ||
    vendor?.description ||
    `Visit ${businessName}'s official Live Shop Website${itemCount > 0 ? ` with ${itemCount}+ products & services` : ''}. Order online, call, chat on WhatsApp, or book an appointment instantly.`;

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
          alt: `${businessName} — Official Live Shop Website`,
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

export default async function DynamicVendorShopPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { vendor, vendorId } = await fetchVendorBySlug(slug);
  return <PublicCatalogueView vendor={vendor} vendorId={vendorId} shopSlug={slug} />;
}
