import type { MetadataRoute } from 'next';
import { PRIMARY_SITE_URL } from '@/lib/site-config';
import { getFirestoreDoc } from '@/lib/server/firestore-rest';

export const dynamic = 'force-dynamic';

export default async function robots(): Promise<MetadataRoute.Robots> {
  const base = (process.env.APP_URL || PRIMARY_SITE_URL || 'https://proshahouse.com').replace(
    /\/+$/,
    ''
  );

  let noindexGlobal = false;
  let extraDisallow: string[] = [];

  try {
    const seoDoc = await getFirestoreDoc('system_config', 'seo');
    if (seoDoc?.robots?.noindex === true || seoDoc?.robots?.index === false) {
      noindexGlobal = true;
    }
    const rawText = typeof seoDoc?.robotsText === 'string' ? seoDoc.robotsText : '';
    if (rawText) {
      extraDisallow = rawText
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.toLowerCase().startsWith('disallow:'))
        .map((line) => line.slice('disallow:'.length).trim())
        .filter((path) => path.startsWith('/'));
    }
  } catch {
    // Use safe default directives if config is unreachable
  }

  const disallowList = Array.from(
    new Set(['/admin', '/api/', '/workspace', ...extraDisallow])
  );

  return {
    rules: [
      noindexGlobal
        ? {
            userAgent: '*',
            disallow: ['/'],
          }
        : {
            userAgent: '*',
            allow: ['/', '/catalogue', '/shop/', '/b/'],
            disallow: disallowList,
          },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
