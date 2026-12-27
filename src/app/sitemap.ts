import type { MetadataRoute } from 'next';
import { PRIMARY_SITE_URL } from '@/lib/site-config';
import { getFirestoreDoc } from '@/lib/server/firestore-rest';
import { getMergedExportVendors } from '@/lib/server/vendor-feed-store';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.APP_URL || PRIMARY_SITE_URL || 'https://proshahouse.com').replace(
    /\/+$/,
    ''
  );
  const now = new Date();

  const entries: MetadataRoute.Sitemap = [
    {
      url: `${base}/`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${base}/catalogue`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${base}/subscription`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.7,
    },
  ];

  const seenUrls = new Set(entries.map((e) => e.url));

  // Pull custom indexed pages configured in Admin -> SEO & Meta Control
  let includeCatalog = true;
  try {
    const seoDoc = await getFirestoreDoc('system_config', 'seo');
    if (seoDoc?.sitemap?.includeCatalog === false) {
      includeCatalog = false;
    }
    const pages = Array.isArray(seoDoc?.pages) ? seoDoc.pages : [];
    for (const p of pages) {
      if (String(p?.status || 'Indexed').toLowerCase() === 'noindex') continue;
      const rawPath = String(p?.url || '').trim();
      if (!rawPath || !rawPath.startsWith('/')) continue;
      const fullUrl = `${base}${rawPath}`;
      if (seenUrls.has(fullUrl)) continue;
      seenUrls.add(fullUrl);
      entries.push({
        url: fullUrl,
        lastModified: now,
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }
  } catch {
    // Graceful fallback when Firestore REST read is unavailable
  }

  // Include live published vendor storefronts
  if (includeCatalog) {
    try {
      const vendors = getMergedExportVendors().slice(0, 500);
      for (const v of vendors) {
        const slug = String(v?.slug || '').trim();
        const id = String(v?.vendorId || '').trim();
        const path = slug
          ? `/shop/${encodeURIComponent(slug)}`
          : id
            ? `/b/${encodeURIComponent(id)}`
            : '';
        if (!path) continue;
        const fullUrl = `${base}${path}`;
        if (seenUrls.has(fullUrl)) continue;
        seenUrls.add(fullUrl);
        entries.push({
          url: fullUrl,
          lastModified: now,
          changeFrequency: 'weekly',
          priority: 0.7,
        });
      }
    } catch {
      // Graceful fallback
    }
  }

  return entries;
}
