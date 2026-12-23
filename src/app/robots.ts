import type { MetadataRoute } from 'next';
import { PRIMARY_SITE_URL } from '@/lib/site-config';

export default function robots(): MetadataRoute.Robots {
  const base = (process.env.APP_URL || PRIMARY_SITE_URL || 'https://proshahouse.com').replace(/\/+$/, '');
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/b/'],
        disallow: ['/admin', '/api/', '/workspace'],
      },
    ],
    host: base,
  };
}
