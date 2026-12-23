import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { getFirestoreDoc, runEqualityQuery } from '@/lib/server/firestore-rest';
import {
  findServerCatalogueSnapshotByHost,
  readServerCatalogueSnapshot,
} from '@/lib/server/live-catalogue-cache';
import {
  normalizeCustomDomain,
  resolvePublicAppOrigin,
  resolveVendorCatalogueUrls,
} from '@/lib/catalogue-sharing';
import {
  PublicCatalogueView,
  type PublicVendorCatalogueRecord,
} from '@/components/public/public-catalogue-view';

export const dynamic = 'force-dynamic';

async function resolveVendorFromHostOrQuery(
  vendorQuery?: string
): Promise<{ vendor: PublicVendorCatalogueRecord | null; vendorId: string }> {
  if (vendorQuery && /^[a-zA-Z0-9_.\-]{2,128}$/.test(vendorQuery)) {
    try {
      const doc = await getFirestoreDoc('public_vendor_seo', vendorQuery);
      if (doc) return { vendor: doc as PublicVendorCatalogueRecord, vendorId: vendorQuery };
    } catch {
      // ignore
    }
    const cached = readServerCatalogueSnapshot(vendorQuery);
    if (cached) {
      return { vendor: cached as PublicVendorCatalogueRecord, vendorId: vendorQuery };
    }
  }

  try {
    const h = await headers();
    const rawHost = (h.get('x-forwarded-host') || h.get('host') || '').toLowerCase().split(':')[0];
    const normalizedCustom = normalizeCustomDomain(rawHost);

    if (normalizedCustom) {
      const byCustom = await runEqualityQuery('public_vendor_seo', 'customDomain', normalizedCustom, 1);
      if (byCustom[0]) {
        return {
          vendor: byCustom[0] as PublicVendorCatalogueRecord,
          vendorId: String(byCustom[0].vendorId || byCustom[0].id || ''),
        };
      }
      const altHost = normalizedCustom.startsWith('www.')
        ? normalizedCustom.slice(4)
        : `www.${normalizedCustom}`;
      const byAlt = await runEqualityQuery('public_vendor_seo', 'customDomain', altHost, 1);
      if (byAlt[0]) {
        return {
          vendor: byAlt[0] as PublicVendorCatalogueRecord,
          vendorId: String(byAlt[0].vendorId || byAlt[0].id || ''),
        };
      }
    }

    if (rawHost) {
      const bySub = await runEqualityQuery('public_vendor_seo', 'verifiedSubdomainHost', rawHost, 1);
      if (bySub[0]) {
        return {
          vendor: bySub[0] as PublicVendorCatalogueRecord,
          vendorId: String(bySub[0].vendorId || bySub[0].id || ''),
        };
      }

      const cachedByHost = findServerCatalogueSnapshotByHost(rawHost);
      if (cachedByHost) {
        return {
          vendor: cachedByHost.vendor as PublicVendorCatalogueRecord,
          vendorId: cachedByHost.vendorId,
        };
      }
    }
  } catch {
    // ignore host resolution errors
  }

  return { vendor: null, vendorId: vendorQuery || 'store' };
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ vendor?: string }>;
}): Promise<Metadata> {
  const sp = await searchParams;
  const { vendor, vendorId } = await resolveVendorFromHostOrQuery(sp?.vendor);
  const h = await headers();
  const proto = h.get('x-forwarded-proto') || 'https';
  const host = h.get('x-forwarded-host') || h.get('host');
  const origin = resolvePublicAppOrigin(host ? `${proto}://${host}` : undefined);

  const businessName = vendor?.businessName || 'Live Digital Catalogue';
  const urls = resolveVendorCatalogueUrls({ ...vendor, name: vendor?.businessName || undefined }, vendorId, origin);
  const title = vendor?.seoTitle || `${businessName} — Live Digital Catalogue`;
  const description =
    vendor?.seoDescription ||
    vendor?.description ||
    `Explore ${businessName}'s official Live Digital Catalogue, prices, offers & book online.`;
  const ogImageUrl = `${origin}${urls.ogImagePath}?v=${encodeURIComponent(String(vendor?.updatedAt || 'live'))}`;

  return {
    title,
    description,
    alternates: { canonical: urls.catalogueUrl },
    openGraph: {
      type: 'website',
      url: urls.catalogueUrl,
      siteName: businessName,
      title,
      description,
      images: [{ url: ogImageUrl, width: 1200, height: 630, alt: title, type: 'image/png' }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImageUrl],
    },
  };
}

export default async function CustomDomainCataloguePage({
  searchParams,
}: {
  searchParams: Promise<{ vendor?: string }>;
}) {
  const sp = await searchParams;
  const { vendor, vendorId } = await resolveVendorFromHostOrQuery(sp?.vendor);
  return <PublicCatalogueView vendor={vendor} vendorId={vendorId} />;
}
