import type { Metadata } from 'next';
import Link from 'next/link';
import { getFirestoreDoc } from '@/lib/server/firestore-rest';
import { PRIMARY_SITE_URL } from '@/lib/site-config';

export const dynamic = 'force-dynamic';

interface PublicVendorSeoRecord {
  vendorId?: string;
  businessName?: string;
  tagline?: string;
  category?: string;
  description?: string;
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords?: string[];
  nearbyAreas?: string[];
  city?: string;
  state?: string;
  pincode?: string;
  address?: string;
  publicPhone?: string;
  whatsapp?: string;
  website?: string;
  logo?: string;
  banner?: string;
  latitude?: number | null;
  longitude?: number | null;
  googleMapsUri?: string;
  googleRating?: number | null;
  googleReviewCount?: number;
  openingHoursText?: string[];
  updatedAt?: string;
}

function sanitizeSafeHref(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

async function fetchPublicVendorSeo(vendorId: string): Promise<PublicVendorSeoRecord | null> {
  if (!vendorId || !/^[a-zA-Z0-9_.\-]{2,128}$/.test(vendorId)) {
    return null;
  }
  try {
    const doc = await getFirestoreDoc('public_vendor_seo', vendorId);
    return (doc as PublicVendorSeoRecord | null) || null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ vendorId: string }>;
}): Promise<Metadata> {
  const { vendorId } = await params;
  const vendor = await fetchPublicVendorSeo(vendorId);
  const baseUrl = (process.env.APP_URL || PRIMARY_SITE_URL || 'https://proshahouse.com').replace(/\/+$/, '');
  const canonicalUrl = `${baseUrl}/b/${encodeURIComponent(vendorId)}`;

  if (!vendor) {
    return {
      title: 'Verified Local Business — Digital My Business',
      description: 'Discover verified local businesses, contact details, directions, and services near you.',
      alternates: { canonical: canonicalUrl },
    };
  }

  const businessName = vendor.businessName || 'Verified Local Business';
  const title =
    vendor.seoTitle ||
    `${businessName}${vendor.category ? ` — Best ${vendor.category}` : ''}${vendor.city ? ` in ${vendor.city}` : ' Near Me'}`;
  const description =
    vendor.seoDescription ||
    vendor.description ||
    `${businessName} offers trusted ${vendor.category || 'services'}${vendor.city ? ` in ${vendor.city}` : ' near you'}. Call or visit today.`;
  const keywords = Array.isArray(vendor.seoKeywords) ? vendor.seoKeywords : [];
  const ogImage = vendor.banner || vendor.logo || '/assets/aistudio/cb3a2cc1-cd65-4950-9309-63d3d9e758ed_38aaf656.png';

  return {
    title,
    description,
    keywords,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: 'website',
      url: canonicalUrl,
      siteName: businessName,
      title,
      description,
      images: [ogImage],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage],
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

export default async function PublicVendorSeoPage({
  params,
}: {
  params: Promise<{ vendorId: string }>;
}) {
  const { vendorId } = await params;
  const vendor = await fetchPublicVendorSeo(vendorId);
  const baseUrl = (process.env.APP_URL || PRIMARY_SITE_URL || 'https://proshahouse.com').replace(/\/+$/, '');
  const pageUrl = `${baseUrl}/b/${encodeURIComponent(vendorId)}`;

  if (!vendor) {
    return (
      <main className="min-h-screen bg-[#E5ECF4] text-slate-950 flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white border-[3px] border-slate-400 border-b-[8px] border-b-slate-700 rounded-[28px] p-8 text-center space-y-4 shadow-xl">
          <h1 className="text-2xl font-black uppercase text-slate-950">Business SEO Page Not Published Yet</h1>
          <p className="text-sm font-bold text-slate-600">
            Vendor apne Business Profile me jaakar <strong>Save &amp; Publish Google SEO</strong> button dabayein — turant yeh Google-ready page live ho jayega.
          </p>
          <Link
            href="/workspace"
            className="inline-flex items-center justify-center px-6 py-3 rounded-2xl bg-emerald-600 text-white font-black uppercase text-sm border-2 border-emerald-900 border-b-[4px]"
          >
            Go To Workspace
          </Link>
        </div>
      </main>
    );
  }

  const businessName = vendor.businessName || 'Verified Business';
  const keywords = Array.isArray(vendor.seoKeywords) ? vendor.seoKeywords : [];
  const nearbyAreas = Array.isArray(vendor.nearbyAreas) ? vendor.nearbyAreas : [];
  const hours = Array.isArray(vendor.openingHoursText) ? vendor.openingHoursText : [];
  const safeWebsite = sanitizeSafeHref(vendor.website);
  const safeMapsUrl =
    sanitizeSafeHref(vendor.googleMapsUri) ||
    (typeof vendor.latitude === 'number' && typeof vendor.longitude === 'number'
      ? `https://www.google.com/maps/dir/?api=1&destination=${vendor.latitude},${vendor.longitude}`
      : vendor.address
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${businessName} ${vendor.address}`)}`
      : '');
  const cleanPhone = (vendor.publicPhone || '').replace(/[^0-9+]/g, '');
  const cleanWhatsapp = (vendor.whatsapp || vendor.publicPhone || '').replace(/[^0-9]/g, '');

  const localBusinessJsonLd: Record<string, any> = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: businessName,
    description: vendor.seoDescription || vendor.description || '',
    url: pageUrl,
    telephone: vendor.publicPhone || undefined,
    image: vendor.banner || vendor.logo || undefined,
    keywords: keywords.join(', '),
    address: {
      '@type': 'PostalAddress',
      streetAddress: vendor.address || '',
      addressLocality: vendor.city || '',
      addressRegion: vendor.state || '',
      postalCode: vendor.pincode || '',
      addressCountry: 'IN',
    },
  };

  if (typeof vendor.latitude === 'number' && typeof vendor.longitude === 'number') {
    localBusinessJsonLd.geo = {
      '@type': 'GeoCoordinates',
      latitude: vendor.latitude,
      longitude: vendor.longitude,
    };
  }
  if (nearbyAreas.length > 0) {
    localBusinessJsonLd.areaServed = nearbyAreas;
  }
  if (typeof vendor.googleRating === 'number' && vendor.googleRating > 0) {
    localBusinessJsonLd.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: vendor.googleRating,
      reviewCount: Math.max(1, Number(vendor.googleReviewCount || 1)),
    };
  }
  if (safeMapsUrl) {
    localBusinessJsonLd.hasMap = safeMapsUrl;
  }
  if (hours.length > 0) {
    localBusinessJsonLd.openingHours = hours;
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-[#E5ECF4] via-[#DCE5F0] to-[#D4DFEC] text-slate-950 py-8 px-4">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusinessJsonLd) }}
      />

      <article className="max-w-4xl mx-auto space-y-6">
        {/* Hero Card */}
        <div className="bg-white border-[3px] border-slate-400 border-b-[8px] border-b-slate-700 rounded-[28px] overflow-hidden shadow-xl">
          <div className="relative h-52 sm:h-64 w-full bg-gradient-to-r from-emerald-700 via-teal-700 to-blue-700">
            {vendor.banner && (
              <img
                src={vendor.banner}
                alt={`${businessName} storefront banner`}
                className="w-full h-full object-cover"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 flex items-end gap-4">
              {vendor.logo && (
                <div className="w-20 h-20 rounded-2xl bg-white border-[3px] border-white shadow-xl overflow-hidden shrink-0">
                  <img
                    src={vendor.logo}
                    alt={`${businessName} logo`}
                    className="w-full h-full object-contain p-1"
                  />
                </div>
              )}
              <div className="text-white min-w-0">
                <span className="inline-block px-3 py-0.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-black uppercase mb-1.5">
                  {vendor.category || 'Verified Local Business'}
                </span>
                <h1 className="text-2xl sm:text-4xl font-black uppercase tracking-tight leading-tight">
                  {businessName}
                </h1>
                {vendor.tagline && (
                  <p className="text-sm font-bold text-slate-100 mt-1">{vendor.tagline}</p>
                )}
              </div>
            </div>
          </div>

          <div className="p-6 space-y-5">
            <p className="text-base font-extrabold text-slate-800 leading-relaxed">
              {vendor.seoDescription || vendor.description}
            </p>

            {/* Primary Action Buttons */}
            <div className="flex flex-wrap gap-3">
              {cleanPhone && (
                <a
                  href={`tel:${cleanPhone}`}
                  className="px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase text-sm border-2 border-emerald-900 border-b-[5px]"
                >
                  📞 Call {vendor.publicPhone}
                </a>
              )}
              {cleanWhatsapp && (
                <a
                  href={`https://wa.me/${cleanWhatsapp}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-5 py-3 rounded-2xl bg-green-600 hover:bg-green-700 text-white font-black uppercase text-sm border-2 border-green-900 border-b-[5px]"
                >
                  💬 WhatsApp Now
                </a>
              )}
              {safeMapsUrl && (
                <a
                  href={safeMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-5 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-sm border-2 border-blue-900 border-b-[5px]"
                >
                  📍 Google Maps Directions
                </a>
              )}
              {safeWebsite && (
                <a
                  href={safeWebsite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-5 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-950 font-black uppercase text-sm border-2 border-slate-400 border-b-[5px]"
                >
                  🌐 Visit Website
                </a>
              )}
            </div>

            {/* Address, Rating & Hours Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t-2 border-slate-200">
              <div className="p-4 rounded-2xl bg-slate-50 border-2 border-slate-200 space-y-1.5">
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-500">
                  Location &amp; Address
                </h2>
                <p className="text-sm font-black text-slate-900">
                  {[vendor.address, vendor.city, vendor.state, vendor.pincode]
                    .filter(Boolean)
                    .join(', ') || 'Location available on contact'}
                </p>
                {typeof vendor.googleRating === 'number' && vendor.googleRating > 0 && (
                  <p className="text-sm font-black text-amber-700 pt-1">
                    ★ {vendor.googleRating.toFixed(1)} Google Rating ({vendor.googleReviewCount || 1} reviews)
                  </p>
                )}
              </div>

              {hours.length > 0 && (
                <div className="p-4 rounded-2xl bg-slate-50 border-2 border-slate-200 space-y-1">
                  <h2 className="text-xs font-black uppercase tracking-wider text-slate-500">
                    Opening Hours
                  </h2>
                  <ul className="text-xs font-extrabold text-slate-800 space-y-0.5">
                    {hours.map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Nearby Areas & Google Search Tags */}
        {(keywords.length > 0 || nearbyAreas.length > 0) && (
          <section className="bg-white border-[3px] border-slate-400 border-b-[8px] border-b-slate-700 rounded-[28px] p-6 space-y-5 shadow-lg">
            {nearbyAreas.length > 0 && (
              <div className="space-y-2.5">
                <h2 className="text-sm font-black uppercase tracking-wider text-slate-900">
                  Areas Served Near {vendor.city || businessName}
                </h2>
                <div className="flex flex-wrap gap-2">
                  {nearbyAreas.map((area) => (
                    <span
                      key={area}
                      className="px-3 py-1 rounded-xl bg-amber-50 border-2 border-amber-400 text-amber-950 text-xs font-black"
                    >
                      📍 {area}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {keywords.length > 0 && (
              <div className="space-y-2.5">
                <h2 className="text-sm font-black uppercase tracking-wider text-slate-900">
                  Popular Searches &amp; Services ({businessName})
                </h2>
                <div className="flex flex-wrap gap-2">
                  {keywords.map((tag) => (
                    <span
                      key={tag}
                      className="px-3 py-1 rounded-xl bg-emerald-50 border-2 border-emerald-400 text-emerald-950 text-xs font-black"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}
      </article>
    </main>
  );
}
