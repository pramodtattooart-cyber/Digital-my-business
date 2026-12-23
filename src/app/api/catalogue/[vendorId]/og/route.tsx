import { ImageResponse } from 'next/og';
import { getFirestoreDoc } from '@/lib/server/firestore-rest';
import { readServerCatalogueSnapshot } from '@/lib/server/live-catalogue-cache';
import { resolveVendorCatalogueUrls } from '@/lib/catalogue-sharing';
import { resolveCatalogueThemeStyles } from '@/lib/catalogue-themes';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function isSafeImageSrc(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  if (/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(trimmed) && trimmed.length < 350000) {
    return trimmed;
  }
  return '';
}

export async function GET(
  request: Request,
  context: { params: Promise<{ vendorId: string }> }
) {
  const { vendorId } = await context.params;
  const url = new URL(request.url);

  let vendor: Record<string, any> | null = null;
  if (vendorId && /^[a-zA-Z0-9_.\-]{2,128}$/.test(vendorId)) {
    try {
      vendor = await getFirestoreDoc('public_vendor_seo', vendorId);
    } catch {
      vendor = null;
    }
    if (!vendor) {
      vendor = readServerCatalogueSnapshot(vendorId);
    }
  }

  const businessName = (
    vendor?.businessName ||
    url.searchParams.get('name') ||
    'Verified Digital Catalogue'
  )
    .toString()
    .slice(0, 56);

  const category = (
    vendor?.category ||
    url.searchParams.get('category') ||
    'Live Digital Storefront'
  )
    .toString()
    .slice(0, 42);

  const tagline = (
    vendor?.tagline ||
    vendor?.seoDescription ||
    vendor?.description ||
    'Browse live products, services, offers & book instantly online.'
  )
    .toString()
    .slice(0, 110);

  const city = (vendor?.city || url.searchParams.get('city') || '').toString().slice(0, 32);
  const itemCount = Array.isArray(vendor?.catalogItems) ? vendor.catalogItems.length : 0;

  const resolvedUrls = resolveVendorCatalogueUrls(
    {
      ...vendor,
      name: businessName,
      customDomain: vendor?.customDomain || url.searchParams.get('domain') || '',
      verifiedSubdomain: vendor?.verifiedSubdomain || url.searchParams.get('sub') || '',
    },
    vendorId,
    url.origin
  );

  const displayCatalogueLink = resolvedUrls.displayUrlLabel;
  const logoSrc = isSafeImageSrc(vendor?.logo);
  const customThumbSrc = isSafeImageSrc(vendor?.thumbnailPoster);
  const coverSrc = customThumbSrc || isSafeImageSrc(vendor?.coverImage) || isSafeImageSrc(vendor?.banner);
  const initials = businessName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w: string) => w[0]?.toUpperCase() || '')
    .join('') || 'LC';

  const vendorTheme = resolveCatalogueThemeStyles(vendor?.catalogueTheme);
  const frameAccent = vendorTheme.accent || '#D97706';

  return new ImageResponse(
    (
      <div
        style={{
          width: '1200px',
          height: '630px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: 'linear-gradient(135deg, #090d16 0%, #111827 52%, #1a1408 100%)',
          padding: '38px 44px',
          position: 'relative',
          color: '#ffffff',
          fontFamily: 'sans-serif',
          border: `10px solid ${frameAccent}`,
        }}
      >
        {/* Top Golden Accent Strip */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: '10px',
            background: 'linear-gradient(90deg, #92400E 0%, #FACC15 50%, #D97706 100%)',
            display: 'flex',
          }}
        />

        {/* Top Row: Live Badge + Custom Domain Pill */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              background: 'rgba(16, 185, 129, 0.18)',
              border: '2px solid rgba(52, 211, 153, 0.6)',
              borderRadius: '999px',
              padding: '8px 20px',
              fontSize: '18px',
              fontWeight: 800,
              letterSpacing: '1.5px',
              color: '#6EE7B7',
              textTransform: 'uppercase',
            }}
          >
            <span>LIVE DIGITAL CATALOGUE</span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              background: 'rgba(250, 204, 21, 0.16)',
              border: '2px solid rgba(250, 204, 21, 0.65)',
              borderRadius: '14px',
              padding: '8px 20px',
              fontSize: '19px',
              fontWeight: 800,
              color: '#FDE047',
            }}
          >
            {displayCatalogueLink}
          </div>
        </div>

        {/* Center Main Content: Left Branding + Right Cover Poster Frame */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '34px',
            width: '100%',
            flex: 1,
            marginTop: '20px',
            marginBottom: '20px',
          }}
        >
          {/* Left Side: Client Logo + Business Identity */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              width: coverSrc ? '56%' : '100%',
              gap: '16px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
              <div
                style={{
                  width: '108px',
                  height: '108px',
                  borderRadius: '26px',
                  border: '4px solid #F59E0B',
                  background: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  flexShrink: 0,
                  boxShadow: '0 14px 30px rgba(0,0,0,0.45)',
                }}
              >
                {logoSrc ? (
                  <img
                    src={logoSrc}
                    alt={businessName}
                    style={{ width: '108px', height: '108px', objectFit: 'cover' }}
                  />
                ) : (
                  <div
                    style={{
                      width: '100%',
                      height: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: 'linear-gradient(135deg, #D97706, #F59E0B)',
                      color: '#090d16',
                      fontSize: '42px',
                      fontWeight: 900,
                    }}
                  >
                    {initials}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div
                  style={{
                    fontSize: '18px',
                    fontWeight: 800,
                    color: '#FBBF24',
                    textTransform: 'uppercase',
                    letterSpacing: '1.2px',
                    display: 'flex',
                  }}
                >
                  {category}
                  {city ? ` • ${city}` : ''}
                </div>
                <div
                  style={{
                    fontSize: businessName.length > 22 ? '40px' : '48px',
                    fontWeight: 900,
                    lineHeight: 1.08,
                    color: '#ffffff',
                    display: 'flex',
                  }}
                >
                  {businessName}
                </div>
              </div>
            </div>

            <div
              style={{
                fontSize: '23px',
                lineHeight: 1.4,
                color: '#CBD5E1',
                fontWeight: 600,
                display: 'flex',
              }}
            >
              {tagline}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginTop: '6px' }}>
              <div
                style={{
                  display: 'flex',
                  background: 'linear-gradient(90deg, #2563EB, #1D4ED8)',
                  color: '#ffffff',
                  padding: '12px 24px',
                  borderRadius: '14px',
                  fontSize: '20px',
                  fontWeight: 800,
                  border: '2px solid rgba(147, 197, 253, 0.5)',
                }}
              >
                Open Live Catalogue →
              </div>
              {itemCount > 0 && (
                <div
                  style={{
                    display: 'flex',
                    background: 'rgba(255,255,255,0.08)',
                    border: '2px solid rgba(255,255,255,0.18)',
                    color: '#F8FAFC',
                    padding: '12px 20px',
                    borderRadius: '14px',
                    fontSize: '19px',
                    fontWeight: 800,
                  }}
                >
                  {itemCount} Live Items
                </div>
              )}
            </div>
          </div>

          {/* Right Side: Main Cover / Custom Thumbnail Poster Preview Frame */}
          {coverSrc && (
            <div
              style={{
                width: '41%',
                height: '380px',
                borderRadius: '26px',
                border: '4px solid rgba(250, 204, 21, 0.75)',
                overflow: 'hidden',
                display: 'flex',
                position: 'relative',
                background: '#0f172a',
                boxShadow: '0 22px 45px rgba(0, 0, 0, 0.6)',
              }}
            >
              <img
                src={coverSrc}
                alt={`${businessName} Cover`}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                }}
              />
            </div>
          )}
        </div>

        {/* Bottom Branding Strip */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '2px solid rgba(255, 255, 255, 0.14)',
            paddingTop: '16px',
            fontSize: '18px',
            color: '#94A3B8',
            fontWeight: 700,
          }}
        >
          <div style={{ display: 'flex', gap: '16px' }}>
            <span style={{ color: '#FDE047' }}>★ Official Verified Storefront</span>
            <span>•</span>
            <span>Instant WhatsApp Order &amp; Booking</span>
          </div>
          <div style={{ display: 'flex', color: '#E2E8F0', fontWeight: 800 }}>
            Tap link to browse live prices
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        'Cache-Control': 'public, max-age=300, stale-while-revalidate=600',
      },
    }
  );
}
