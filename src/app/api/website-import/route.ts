import dns from 'dns/promises';
import net from 'net';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const requestSchema = z.object({
  url: z.string().trim().min(3, 'Please enter a valid website URL.').max(500),
  scanSubpages: z.boolean().optional().default(true),
});

const MAX_RESPONSE_BYTES = 1_600_000; // 1.6 MB per fetched document
const MAX_REDIRECTS = 4;
const USER_AGENT =
  'Mozilla/5.0 (compatible; LiveShopWebsiteImporter/1.0; +https://dukaango.com)';

export interface ImportedWebsiteProduct {
  id: string;
  name: string;
  category: string;
  type: 'Product' | 'Service';
  price: number;
  mrp?: number;
  description: string;
  image: string;
  images: string[];
  sku?: string;
  stock?: string;
  sourceUrl?: string;
}

export interface ImportedWebsiteData {
  sourceUrl: string;
  finalUrl: string;
  origin: string;
  pageTitle: string;
  sourcesDetected: string[];
  warnings: string[];
  business: {
    name: string;
    tagline: string;
    category: string;
    description: string;
    phone: string;
    whatsapp: string;
    email: string;
    website: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    latitude?: number;
    longitude?: number;
    openingHoursText: string[];
    rating?: number;
    reviewCount?: number;
  };
  logos: string[];
  banners: string[];
  galleryPhotos: Array<{ id: string; uri: string; title: string }>;
  products: ImportedWebsiteProduct[];
  socialLinks: Record<string, string>;
  seo: {
    title: string;
    description: string;
    keywords: string[];
  };
}

// ---------- SSRF & URL SAFETY HELPERS ----------

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a === 192 && b === 0 && parts[2] === 2) return true; // TEST-NET-1
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmark
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isPrivateOrReservedIpv6(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (lower === '::' || lower === '::1') return true;
  // IPv4-mapped IPv6 ::ffff:a.b.c.d
  if (lower.startsWith('::ffff:')) {
    const v4 = lower.slice(7);
    if (net.isIPv4(v4)) return isPrivateOrReservedIpv4(v4);
    return true;
  }
  if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // ULA fc00::/7
  if (/^fe[89ab]/.test(lower)) return true; // link-local fe80::/10
  if (lower.startsWith('ff')) return true; // multicast
  return false;
}

function isBlockedIp(ip: string): boolean {
  const family = net.isIP(ip);
  if (family === 4) return isPrivateOrReservedIpv4(ip);
  if (family === 6) return isPrivateOrReservedIpv6(ip);
  return true;
}

function normalizeInputUrl(raw: string): string {
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

async function assertPublicSafeUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid website URL format.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only public http:// or https:// websites can be imported.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs with embedded credentials are not allowed.');
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal' ||
    host === 'metadata'
  ) {
    throw new Error('Private or internal network URLs are not allowed.');
  }

  if (net.isIP(host)) {
    if (isBlockedIp(host)) {
      throw new Error('Private or loopback IP addresses are not allowed.');
    }
    return parsed;
  }

  const records = await dns.lookup(host, { all: true, verbatim: true }).catch(() => []);
  if (!records.length) {
    throw new Error(`Could not find website "${host}". Please check the URL and try again.`);
  }
  for (const rec of records) {
    if (isBlockedIp(rec.address)) {
      throw new Error('This website resolves to a restricted network address.');
    }
  }
  return parsed;
}

async function readBodyWithLimit(res: Response, maxBytes: number): Promise<string> {
  const contentLength = Number(res.headers.get('content-length') || 0);
  if (contentLength > maxBytes) {
    // Still read safely up to maxBytes so large HTML pages still parse head/main
  }
  if (!res.body) {
    const txt = await res.text();
    return txt.slice(0, maxBytes);
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          const allowed = value.byteLength - (total - maxBytes);
          if (allowed > 0) chunks.push(value.slice(0, allowed));
          break;
        }
        chunks.push(value);
      }
    }
  } finally {
    reader.cancel().catch(() => {});
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf8');
}

async function safeFetchPublic(
  initialUrl: string,
  options: { timeoutMs?: number; accept?: string; allowedTypes?: string[] } = {}
): Promise<{ ok: boolean; status: number; finalUrl: string; contentType: string; body: string }> {
  const timeoutMs = options.timeoutMs ?? 8000;
  const accept =
    options.accept ?? 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8';
  const allowedTypes = options.allowedTypes ?? ['text/html', 'application/xhtml+xml'];

  let currentUrl = initialUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const safeUrl = await assertPublicSafeUrl(currentUrl);
    const res = await fetch(safeUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      headers: {
        Accept: accept,
        'User-Agent': USER_AGENT,
        'Accept-Language': 'en-IN,en;q=0.9,hi;q=0.8',
      },
      signal: AbortSignal.timeout(timeoutMs),
      cache: 'no-store',
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) {
        return { ok: false, status: res.status, finalUrl: safeUrl.toString(), contentType: '', body: '' };
      }
      currentUrl = new URL(location, safeUrl).toString();
      continue;
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!res.ok) {
      return { ok: false, status: res.status, finalUrl: safeUrl.toString(), contentType, body: '' };
    }
    if (allowedTypes.length > 0 && !allowedTypes.some((t) => contentType.includes(t))) {
      return { ok: false, status: res.status, finalUrl: safeUrl.toString(), contentType, body: '' };
    }

    const body = await readBodyWithLimit(res, MAX_RESPONSE_BYTES);
    return { ok: true, status: res.status, finalUrl: safeUrl.toString(), contentType, body };
  }

  throw new Error('Too many redirects while loading the website.');
}

// ---------- SAFE TEXT & URL EXTRACTION HELPERS ----------

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;|&#x27;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#8377;|&#x20b9;/gi, '₹')
    .replace(/&ndash;|&mdash;/gi, '-')
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) && code >= 32 && code <= 126 ? String.fromCharCode(code) : ' ';
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function stripTags(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<[^>]+>/g, ' ')
  );
}

function resolveSafeHttpUrl(raw: unknown, baseUrl: string): string {
  if (typeof raw !== 'string') return '';
  let candidate = decodeHtmlEntities(raw).trim();
  if (!candidate) return '';
  if (
    candidate.startsWith('data:') ||
    candidate.startsWith('javascript:') ||
    candidate.startsWith('vbscript:') ||
    candidate.startsWith('blob:') ||
    candidate.startsWith('#')
  ) {
    return '';
  }
  if (candidate.startsWith('//')) candidate = `https:${candidate}`;
  try {
    const resolved = new URL(candidate, baseUrl);
    if (resolved.protocol !== 'https:' && resolved.protocol !== 'http:') return '';
    return resolved.toString().slice(0, 1200);
  } catch {
    return '';
  }
}

function extractAttr(tag: string, attrName: string): string {
  const re = new RegExp(
    `\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>` + '`' + `]+))`,
    'i'
  );
  const m = tag.match(re);
  return (m?.[1] ?? m?.[2] ?? m?.[3] ?? '').trim();
}

function pickBestSrcFromSrcset(srcset: string): string {
  if (!srcset) return '';
  const candidates = srcset
    .split(',')
    .map((part) => {
      const tokens = part.trim().split(/\s+/);
      const url = tokens[0] || '';
      const descriptor = tokens[1] || '';
      const num = parseFloat(descriptor) || 1;
      return { url, score: descriptor.endsWith('w') ? num : num * 1000 };
    })
    .filter((c) => c.url && !c.url.startsWith('data:'));
  if (!candidates.length) return '';
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0].url;
}

function isJunkImageUrl(url: string): boolean {
  const lower = url.toLowerCase();
  if (!url) return true;
  if (lower.startsWith('data:')) return true;
  if (/\.(svg|ico)(\?|$)/i.test(lower) && !lower.includes('logo')) return true;
  const junkTokens = [
    'pixel',
    'tracker',
    'analytics',
    'doubleclick',
    'facebook.com/tr',
    'googletagmanager',
    '1x1',
    'blank.gif',
    'spacer.gif',
    'loading.gif',
    'spinner',
    'emoji',
    'gravatar',
    'badge',
    'payment-icon',
    'visa',
    'mastercard',
    'rupay',
    'upi-icon',
    'whatsapp-icon',
  ];
  return junkTokens.some((tok) => lower.includes(tok));
}

function parsePriceNumber(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val) && val > 0) return Math.round(val * 100) / 100;
  if (typeof val !== 'string') return 0;
  const cleaned = val.replace(/[, ]+/g, '').match(/(\d+(?:\.\d{1,2})?)/);
  if (!cleaned) return 0;
  const num = Number(cleaned[1]);
  return Number.isFinite(num) && num > 0 && num < 10_000_000 ? Math.round(num * 100) / 100 : 0;
}

function slugId(prefix: string, seed: string, idx: number): string {
  const clean = seed
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);
  return `${prefix}-${clean || idx}-${idx}`;
}

function dedupeStrings(arr: string[], max = 25): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of arr) {
    const clean = raw.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= max) break;
  }
  return out;
}

function cleanPhoneNumber(raw: string): string {
  const digits = raw.replace(/[^\d+]/g, '');
  const onlyDigits = digits.replace(/\D/g, '');
  if (onlyDigits.length < 10 || onlyDigits.length > 15) return '';
  return digits.startsWith('+') ? digits : onlyDigits.length === 10 ? `+91${onlyDigits}` : digits;
}

function getHostnameLabel(urlStr: string): string {
  try {
    const host = new URL(urlStr).hostname.replace(/^www\./i, '');
    const base = host.split('.')[0] || host;
    return base
      .replace(/[-_]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
  } catch {
    return 'Imported Business';
  }
}

// ---------- STRUCTURED DATA PARSERS ----------

function flattenJsonLd(raw: any): any[] {
  const out: any[] = [];
  const visit = (node: any) => {
    if (!node) return;
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (typeof node === 'object') {
      out.push(node);
      if (Array.isArray(node['@graph'])) node['@graph'].forEach(visit);
      if (Array.isArray(node.hasOfferCatalog?.itemListElement)) {
        node.hasOfferCatalog.itemListElement.forEach(visit);
      }
      if (Array.isArray(node.itemListElement)) {
        node.itemListElement.forEach((el: any) => {
          visit(el);
          if (el?.item) visit(el.item);
        });
      }
      if (Array.isArray(node.makesOffer)) {
        node.makesOffer.forEach((o: any) => {
          visit(o);
          if (o?.itemOffered) visit(o.itemOffered);
        });
      }
    }
  };
  visit(raw);
  return out;
}

function getSchemaTypes(node: any): string[] {
  const t = node?.['@type'];
  if (typeof t === 'string') return [t.toLowerCase()];
  if (Array.isArray(t)) return t.map((x) => String(x || '').toLowerCase());
  return [];
}

function extractImageUrlsFromSchema(img: any, baseUrl: string): string[] {
  const out: string[] = [];
  const push = (v: any) => {
    if (typeof v === 'string') {
      const r = resolveSafeHttpUrl(v, baseUrl);
      if (r && !isJunkImageUrl(r)) out.push(r);
    } else if (v && typeof v === 'object') {
      if (typeof v.url === 'string') push(v.url);
      if (typeof v.contentUrl === 'string') push(v.contentUrl);
    }
  };
  if (Array.isArray(img)) img.forEach(push);
  else push(img);
  return dedupeStrings(out, 8);
}

function classifySocialLink(url: string, target: Record<string, string>) {
  const lower = url.toLowerCase();
  if (lower.includes('instagram.com/') && !lower.includes('/p/') && !lower.includes('/reel/')) {
    if (!target.instagram) target.instagram = url;
  } else if (lower.includes('facebook.com/') && !lower.includes('/sharer') && !lower.includes('/tr')) {
    if (!target.facebook) target.facebook = url;
  } else if (lower.includes('youtube.com/') || lower.includes('youtu.be/')) {
    if (!target.youtube) target.youtube = url;
  } else if (lower.includes('twitter.com/') || lower.includes('x.com/')) {
    if (!target.twitter) target.twitter = url;
  } else if (lower.includes('linkedin.com/')) {
    if (!target.linkedin) target.linkedin = url;
  } else if (lower.includes('t.me/') || lower.includes('telegram.me/')) {
    if (!target.telegram) target.telegram = url;
  } else if (lower.includes('pinterest.com/')) {
    if (!target.pinterest) target.pinterest = url;
  }
}

function parseMetaTags(html: string): {
  title: string;
  meta: Record<string, string>;
  icons: string[];
  canonical: string;
} {
  const titleMatch = html.match(/<title[^>]*>([\s\S]{1,300}?)<\/title>/i);
  const title = titleMatch ? decodeHtmlEntities(titleMatch[1]) : '';
  const meta: Record<string, string> = {};
  const metaTags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of metaTags) {
    const key = (extractAttr(tag, 'property') || extractAttr(tag, 'name')).toLowerCase();
    const content = decodeHtmlEntities(extractAttr(tag, 'content'));
    if (key && content && !meta[key]) {
      meta[key] = content;
    }
  }
  const icons: string[] = [];
  let canonical = '';
  const linkTags = html.match(/<link\b[^>]*>/gi) || [];
  for (const tag of linkTags) {
    const rel = extractAttr(tag, 'rel').toLowerCase();
    const href = extractAttr(tag, 'href');
    if (!href) continue;
    if (rel === 'canonical' && !canonical) canonical = href;
    if (rel.includes('apple-touch-icon') || rel.includes('icon')) {
      icons.push(href);
    }
  }
  return { title, meta, icons, canonical };
}

function extractProductCardsFromHtml(
  html: string,
  baseUrl: string,
  defaultCategory: string
): ImportedWebsiteProduct[] {
  const products: ImportedWebsiteProduct[] = [];
  // Scan <article>, <li>, or <div class="...product/card/service/item..."> blocks (bounded non-greedy chunks)
  const blockRegex =
    /<(article|div|li)[^>]+class=["'][^"']*(?:product|service|catalog|menu-item|shop-item|card|collection-item)[^"']*["'][^>]*>([\s\S]{40,2600}?)<\/\1>/gi;

  let m: RegExpExecArray | null;
  let count = 0;
  while ((m = blockRegex.exec(html)) !== null && count < 40) {
    const chunk = m[2];
    const imgMatch = chunk.match(/<img\b[^>]*>/i);
    const headingMatch = chunk.match(/<(h[2-5]|a)[^>]*>([\s\S]{3,160}?)<\/\1>/i);
    if (!headingMatch) continue;

    const rawName = stripTags(headingMatch[2]);
    if (rawName.length < 3 || rawName.length > 95) continue;
    // Skip generic UI headings
    if (/^(read more|learn more|view all|shop now|buy now|add to cart|home|about|contact|menu|login|sign in|cart|search)$/i.test(rawName)) {
      continue;
    }

    const priceMatch = chunk.match(/(?:₹|Rs\.?|INR|\$)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i);
    const price = priceMatch ? parsePriceNumber(priceMatch[1]) : 0;

    let imgUrl = '';
    if (imgMatch) {
      const tag = imgMatch[0];
      const rawImg =
        extractAttr(tag, 'data-src') ||
        extractAttr(tag, 'data-lazy-src') ||
        pickBestSrcFromSrcset(extractAttr(tag, 'srcset')) ||
        extractAttr(tag, 'src');
      const resolved = resolveSafeHttpUrl(rawImg, baseUrl);
      if (resolved && !isJunkImageUrl(resolved)) imgUrl = resolved;
    }

    if (!imgUrl && !price) continue;

    const descMatch = chunk.match(/<p[^>]*>([\s\S]{10,280}?)<\/p>/i);
    const description = descMatch ? stripTags(descMatch[1]).slice(0, 220) : '';

    count++;
    products.push({
      id: slugId('web', rawName, count),
      name: rawName,
      category: defaultCategory || 'Website Imports',
      type: /service|booking|appointment|bridal|makeup|tattoo|mehndi|mehandi|salon|spa|repair|consult/i.test(
        `${rawName} ${description} ${defaultCategory}`
      )
        ? 'Service'
        : 'Product',
      price,
      description,
      image: imgUrl,
      images: imgUrl ? [imgUrl] : [],
      stock: 'In Stock',
      sourceUrl: baseUrl,
    });
  }
  return products;
}

function parseHtmlDocument(html: string, pageUrl: string) {
  const { title, meta, icons, canonical } = parseMetaTags(html);
  const logos: string[] = [];
  const banners: string[] = [];
  const gallery: string[] = [];
  const products: ImportedWebsiteProduct[] = [];
  const socialLinks: Record<string, string> = {};
  const phones: string[] = [];
  const whatsapps: string[] = [];
  const emails: string[] = [];
  const openingHours: string[] = [];
  const keywords: string[] = [];
  const discoveredLinks: Array<{ url: string; kind: 'catalog' | 'about' | 'contact' }> = [];
  let hasJsonLd = false;

  const businessHint: Partial<ImportedWebsiteData['business']> = {};

  // Favicons / Apple Touch Icons
  for (const ic of icons) {
    const resolved = resolveSafeHttpUrl(ic, pageUrl);
    if (resolved && !resolved.toLowerCase().endsWith('.ico')) logos.push(resolved);
  }

  // OG / Twitter Images
  const ogImg = resolveSafeHttpUrl(meta['og:image'] || meta['twitter:image'], pageUrl);
  if (ogImg && !isJunkImageUrl(ogImg)) banners.push(ogImg);

  // Meta keywords
  if (meta['keywords']) {
    meta['keywords'].split(',').forEach((k) => {
      if (k.trim().length >= 2) keywords.push(k.trim().slice(0, 60));
    });
  }

  // JSON-LD Structured Data
  const ldRegex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let ldMatch: RegExpExecArray | null;
  while ((ldMatch = ldRegex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(ldMatch[1].trim());
      const nodes = flattenJsonLd(parsed);
      for (const node of nodes) {
        const types = getSchemaTypes(node);
        const isBiz = types.some((t) =>
          /(localbusiness|organization|store|salon|restaurant|spa|shop|clinic|studio|bakery|cafe|business|website|brand)/i.test(t)
        );
        const isProd = types.some((t) => /(product|service|menuitem|individualproduct)/i.test(t));

        if (isBiz) {
          hasJsonLd = true;
          if (!businessHint.name && typeof node.name === 'string') {
            businessHint.name = decodeHtmlEntities(node.name).slice(0, 120);
          }
          if (!businessHint.description && typeof node.description === 'string') {
            businessHint.description = stripTags(node.description).slice(0, 500);
          }
          if (!businessHint.phone && typeof node.telephone === 'string') {
            const cleaned = cleanPhoneNumber(node.telephone);
            if (cleaned) phones.push(cleaned);
          }
          if (!businessHint.email && typeof node.email === 'string') {
            emails.push(node.email.replace(/^mailto:/i, '').trim());
          }
          if (node.logo) {
            extractImageUrlsFromSchema(node.logo, pageUrl).forEach((u) => logos.unshift(u));
          }
          if (node.image) {
            extractImageUrlsFromSchema(node.image, pageUrl).forEach((u) => banners.push(u));
          }
          if (Array.isArray(node.sameAs)) {
            node.sameAs.forEach((s: any) => {
              const u = resolveSafeHttpUrl(s, pageUrl);
              if (u) classifySocialLink(u, socialLinks);
            });
          } else if (typeof node.sameAs === 'string') {
            const u = resolveSafeHttpUrl(node.sameAs, pageUrl);
            if (u) classifySocialLink(u, socialLinks);
          }
          if (node.address && typeof node.address === 'object') {
            const a = node.address;
            if (!businessHint.address && typeof a.streetAddress === 'string') {
              businessHint.address = decodeHtmlEntities(a.streetAddress);
            }
            if (!businessHint.city && typeof a.addressLocality === 'string') {
              businessHint.city = decodeHtmlEntities(a.addressLocality);
            }
            if (!businessHint.state && typeof a.addressRegion === 'string') {
              businessHint.state = decodeHtmlEntities(a.addressRegion);
            }
            if (!businessHint.pincode && (a.postalCode || a.zip)) {
              businessHint.pincode = String(a.postalCode || a.zip).trim();
            }
          } else if (!businessHint.address && typeof node.address === 'string') {
            businessHint.address = decodeHtmlEntities(node.address);
          }
          if (node.geo && typeof node.geo === 'object') {
            const lat = Number(node.geo.latitude);
            const lng = Number(node.geo.longitude);
            if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
              businessHint.latitude = lat;
              businessHint.longitude = lng;
            }
          }
          if (node.aggregateRating && typeof node.aggregateRating === 'object') {
            const r = Number(node.aggregateRating.ratingValue);
            const rc = Number(node.aggregateRating.reviewCount || node.aggregateRating.ratingCount || 0);
            if (Number.isFinite(r) && r > 0 && r <= 5) businessHint.rating = r;
            if (Number.isFinite(rc) && rc >= 0) businessHint.reviewCount = Math.round(rc);
          }
          if (Array.isArray(node.openingHoursSpecification)) {
            for (const spec of node.openingHoursSpecification) {
              const days = Array.isArray(spec?.dayOfWeek)
                ? spec.dayOfWeek.map((d: any) => String(d).replace(/^https?:\/\/schema\.org\//i, '')).join(', ')
                : String(spec?.dayOfWeek || '').replace(/^https?:\/\/schema\.org\//i, '');
              if (days && (spec?.opens || spec?.closes)) {
                openingHours.push(`${days}: ${spec.opens || ''} - ${spec.closes || ''}`.trim());
              }
            }
          } else if (typeof node.openingHours === 'string') {
            openingHours.push(node.openingHours);
          } else if (Array.isArray(node.openingHours)) {
            node.openingHours.forEach((h: any) => typeof h === 'string' && openingHours.push(h));
          }
          if (typeof node.keywords === 'string') {
            node.keywords.split(',').forEach((k: string) => k.trim() && keywords.push(k.trim()));
          }
        }

        if (isProd && typeof node.name === 'string' && node.name.trim()) {
          hasJsonLd = true;
          const imgs = extractImageUrlsFromSchema(node.image, pageUrl);
          const offersRaw = Array.isArray(node.offers) ? node.offers[0] : node.offers;
          const price = parsePriceNumber(offersRaw?.price ?? offersRaw?.lowPrice ?? node.price);
          const cat =
            typeof node.category === 'string'
              ? decodeHtmlEntities(node.category)
              : types.some((t) => t.includes('service'))
              ? 'Services'
              : 'Products';
          products.push({
            id: slugId('web-ld', node.name, products.length + 1),
            name: decodeHtmlEntities(node.name).slice(0, 100),
            category: cat.slice(0, 60),
            type: types.some((t) => t.includes('service')) ? 'Service' : 'Product',
            price,
            description: typeof node.description === 'string' ? stripTags(node.description).slice(0, 300) : '',
            image: imgs[0] || '',
            images: imgs,
            sku: typeof node.sku === 'string' ? node.sku.slice(0, 50) : undefined,
            stock: String(offersRaw?.availability || '').toLowerCase().includes('outofstock')
              ? 'Out of Stock'
              : 'In Stock',
            sourceUrl: resolveSafeHttpUrl(node.url, pageUrl) || pageUrl,
          });
        }
      }
    } catch {
      // ignore invalid JSON-LD blocks
    }
  }

  // Extract links: phone, WhatsApp, email, social links, and same-origin subpages
  const origin = new URL(pageUrl).origin;
  const anchorRegex = /<a\b[^>]*href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))[^>]*>([\s\S]{0,180}?)<\/a>/gi;
  let aMatch: RegExpExecArray | null;
  while ((aMatch = anchorRegex.exec(html)) !== null) {
    const rawHref = decodeHtmlEntities(aMatch[1] || aMatch[2] || aMatch[3] || '');
    if (!rawHref) continue;

    if (/^tel:/i.test(rawHref)) {
      const cleaned = cleanPhoneNumber(rawHref.replace(/^tel:/i, ''));
      if (cleaned) phones.push(cleaned);
      continue;
    }
    if (/^mailto:/i.test(rawHref)) {
      const mail = rawHref.replace(/^mailto:/i, '').split('?')[0].trim();
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) emails.push(mail);
      continue;
    }

    const full = resolveSafeHttpUrl(rawHref, pageUrl);
    if (!full) continue;

    // WhatsApp link detection
    if (/wa\.me\/|api\.whatsapp\.com\/send/i.test(full)) {
      const waPhone =
        full.match(/wa\.me\/(\d{10,15})/i)?.[1] ||
        full.match(/[?&]phone=(\d{10,15})/i)?.[1] ||
        '';
      if (waPhone) whatsapps.push(waPhone.startsWith('+') ? waPhone : `+${waPhone}`);
      if (!socialLinks.whatsapp) socialLinks.whatsapp = full;
      continue;
    }

    classifySocialLink(full, socialLinks);

    // Same-origin subpages for deep scan
    try {
      const u = new URL(full);
      if (u.origin === origin && u.pathname !== new URL(pageUrl).pathname) {
        const pathLower = `${u.pathname} ${stripTags(aMatch[4])}`.toLowerCase();
        if (/(product|shop|store|service|menu|catalog|catalogue|collection|gallery|portfolio|design|bridal|package)/.test(pathLower)) {
          discoveredLinks.push({ url: u.origin + u.pathname, kind: 'catalog' });
        } else if (/(^|\/)(about|about-us|our-story)/.test(u.pathname.toLowerCase())) {
          discoveredLinks.push({ url: u.origin + u.pathname, kind: 'about' });
        } else if (/(^|\/)(contact|contact-us|reach-us|location)/.test(u.pathname.toLowerCase())) {
          discoveredLinks.push({ url: u.origin + u.pathname, kind: 'contact' });
        }
      }
    } catch {
      // ignore invalid anchor
    }
  }

  // Fallback regex for visible phone / email in page text
  const textSlice = stripTags(html).slice(0, 60000);
  if (phones.length === 0) {
    const phMatches = textSlice.match(/(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g) || [];
    for (const p of phMatches.slice(0, 3)) {
      const cleaned = cleanPhoneNumber(p);
      if (cleaned) phones.push(cleaned);
    }
  }
  if (emails.length === 0) {
    const emMatches = textSlice.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
    for (const e of emMatches.slice(0, 3)) {
      if (!/example\.com|sentry|wixpress|schema\.org|@2x/i.test(e)) emails.push(e);
    }
  }

  // Extract <img> tags and classify into logos, banners, gallery
  const imgRegex = /<img\b[^>]*>/gi;
  let imgMatch: RegExpExecArray | null;
  while ((imgMatch = imgRegex.exec(html)) !== null) {
    const tag = imgMatch[0];
    const alt = decodeHtmlEntities(extractAttr(tag, 'alt')).toLowerCase();
    const cls = `${extractAttr(tag, 'class')} ${extractAttr(tag, 'id')}`.toLowerCase();
    const rawSrc =
      extractAttr(tag, 'data-src') ||
      extractAttr(tag, 'data-lazy-src') ||
      extractAttr(tag, 'data-original') ||
      pickBestSrcFromSrcset(extractAttr(tag, 'srcset')) ||
      extractAttr(tag, 'src');
    const url = resolveSafeHttpUrl(rawSrc, pageUrl);
    if (!url || isJunkImageUrl(url)) continue;

    const wAttr = Number(extractAttr(tag, 'width') || 0);
    const hAttr = Number(extractAttr(tag, 'height') || 0);
    if ((wAttr > 0 && wAttr < 45) || (hAttr > 0 && hAttr < 45)) continue;

    const metaStr = `${url.toLowerCase()} ${alt} ${cls}`;
    if (/(^|[^a-z])(logo|brand|site-logo|navbar-brand)([^a-z]|$)/.test(metaStr)) {
      logos.push(url);
    } else if (/(banner|hero|slider|carousel|cover|poster|slide|jumbotron|promo|offer)/.test(metaStr) || wAttr >= 800) {
      banners.push(url);
    } else {
      gallery.push(url);
    }
  }

  // Extract heuristic product/service cards from HTML
  const heuristicProducts = extractProductCardsFromHtml(
    html,
    pageUrl,
    meta['og:site_name'] ? `${meta['og:site_name']} Offerings` : 'Featured'
  );

  // Extract H1/About description fallback
  const h1Match = html.match(/<h1[^>]*>([\s\S]{3,160}?)<\/h1>/i);
  const h1Text = h1Match ? stripTags(h1Match[1]) : '';

  return {
    title,
    meta,
    canonical: resolveSafeHttpUrl(canonical, pageUrl),
    hasJsonLd,
    businessHint,
    h1Text,
    logos: dedupeStrings(logos, 8),
    banners: dedupeStrings(banners, 12),
    gallery: dedupeStrings(gallery, 30),
    products: [...products, ...heuristicProducts],
    socialLinks,
    phones: dedupeStrings(phones, 5),
    whatsapps: dedupeStrings(whatsapps, 3),
    emails: dedupeStrings(emails, 3),
    openingHours: dedupeStrings(openingHours, 10),
    keywords: dedupeStrings(keywords, 25),
    discoveredLinks,
  };
}

// ---------- SHOPIFY & WOOCOMMERCE STORE AUTO-IMPORTERS ----------

async function tryShopifyProducts(origin: string): Promise<ImportedWebsiteProduct[]> {
  try {
    const res = await safeFetchPublic(`${origin}/products.json?limit=40`, {
      timeoutMs: 4500,
      accept: 'application/json',
      allowedTypes: ['application/json', 'text/javascript', 'text/plain'],
    });
    if (!res.ok || !res.body) return [];
    const data = JSON.parse(res.body);
    if (!Array.isArray(data?.products) || data.products.length === 0) return [];
    return data.products
      .map((p: any, idx: number): ImportedWebsiteProduct | null => {
        const name = String(p?.title || '').trim();
        if (!name) return null;
        const firstVariant = Array.isArray(p?.variants) ? p.variants[0] : null;
        const price = parsePriceNumber(firstVariant?.price);
        const mrp = parsePriceNumber(firstVariant?.compare_at_price);
        const imgs = Array.isArray(p?.images)
          ? p.images
              .map((im: any) => resolveSafeHttpUrl(im?.src || im, origin))
              .filter((u: string) => u && !isJunkImageUrl(u))
              .slice(0, 5)
          : [];
        const rawDesc = typeof p?.body_html === 'string' ? stripTags(p.body_html).slice(0, 350) : '';
        return {
          id: slugId('web-sh', p?.handle || name, idx + 1),
          name: name.slice(0, 120),
          category: String(p?.product_type || 'Store Products').trim().slice(0, 60) || 'Store Products',
          type: 'Product',
          price,
          ...(mrp > price ? { mrp } : {}),
          description: rawDesc,
          image: imgs[0] || '',
          images: imgs,
          sku: firstVariant?.sku ? String(firstVariant.sku).slice(0, 50) : undefined,
          stock: firstVariant?.available === false ? 'Out of Stock' : 'In Stock',
          sourceUrl: p?.handle ? `${origin}/products/${p.handle}` : origin,
        };
      })
      .filter(Boolean) as ImportedWebsiteProduct[];
  } catch {
    return [];
  }
}

async function tryWooCommerceProducts(origin: string): Promise<ImportedWebsiteProduct[]> {
  try {
    const res = await safeFetchPublic(`${origin}/wp-json/wc/store/v1/products?per_page=30`, {
      timeoutMs: 4500,
      accept: 'application/json',
      allowedTypes: ['application/json'],
    });
    if (!res.ok || !res.body) return [];
    const data = JSON.parse(res.body);
    if (!Array.isArray(data) || data.length === 0) return [];
    return data
      .map((p: any, idx: number): ImportedWebsiteProduct | null => {
        const name = stripTags(String(p?.name || '')).trim();
        if (!name) return null;
        const minorUnit = Number(p?.prices?.currency_minor_unit ?? 2);
        const divisor = Math.pow(10, Number.isFinite(minorUnit) ? minorUnit : 2);
        const price = p?.prices?.price ? Math.round((Number(p.prices.price) / divisor) * 100) / 100 : 0;
        const regPrice = p?.prices?.regular_price
          ? Math.round((Number(p.prices.regular_price) / divisor) * 100) / 100
          : 0;
        const imgs = Array.isArray(p?.images)
          ? p.images
              .map((im: any) => resolveSafeHttpUrl(im?.src || im?.thumbnail, origin))
              .filter((u: string) => u && !isJunkImageUrl(u))
              .slice(0, 5)
          : [];
        const cat = Array.isArray(p?.categories) && p.categories[0]?.name
          ? stripTags(String(p.categories[0].name))
          : 'Products';
        return {
          id: slugId('web-wc', p?.slug || name, idx + 1),
          name: name.slice(0, 120),
          category: cat.slice(0, 60) || 'Products',
          type: 'Product',
          price: Number.isFinite(price) && price > 0 ? price : 0,
          ...(Number.isFinite(regPrice) && regPrice > price ? { mrp: regPrice } : {}),
          description: stripTags(String(p?.short_description || p?.description || '')).slice(0, 350),
          image: imgs[0] || '',
          images: imgs,
          sku: p?.sku ? String(p.sku).slice(0, 50) : undefined,
          stock: p?.is_in_stock === false ? 'Out of Stock' : 'In Stock',
          sourceUrl: resolveSafeHttpUrl(p?.permalink, origin) || origin,
        };
      })
      .filter(Boolean) as ImportedWebsiteProduct[];
  } catch {
    return [];
  }
}

function dedupeProducts(items: ImportedWebsiteProduct[], max = 50): ImportedWebsiteProduct[] {
  const seen = new Set<string>();
  const out: ImportedWebsiteProduct[] = [];
  for (const it of items) {
    const cleanName = it.name.replace(/\s+/g, ' ').trim();
    if (cleanName.length < 2) continue;
    const key = cleanName.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ ...it, name: cleanName });
    if (out.length >= max) break;
  }
  return out;
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request body.' }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || 'Please enter a valid website URL.' },
      { status: 400 }
    );
  }

  const normalizedUrl = normalizeInputUrl(parsed.data.url);
  const warnings: string[] = [];
  const sourcesDetected: string[] = [];

  let homeRes: Awaited<ReturnType<typeof safeFetchPublic>>;
  try {
    homeRes = await safeFetchPublic(normalizedUrl, { timeoutMs: 9000 });
  } catch (err: any) {
    const msg = String(err?.message || 'Unable to connect to the website.');
    return NextResponse.json({ ok: false, error: msg }, { status: 400 });
  }

  if (!homeRes.ok || !homeRes.body) {
    const statusHint =
      homeRes.status === 403 || homeRes.status === 401
        ? 'This website blocks automated access (403/401). Try another public URL or import via Google Business.'
        : homeRes.status === 404
        ? 'Website page not found (404). Please check the URL.'
        : `Could not read website HTML (HTTP ${homeRes.status || 'ERR'}).`;
    return NextResponse.json({ ok: false, error: statusHint }, { status: 422 });
  }

  const finalUrl = homeRes.finalUrl;
  const origin = new URL(finalUrl).origin;
  sourcesDetected.push('Homepage HTML & Meta');

  const homeParsed = parseHtmlDocument(homeRes.body, finalUrl);
  if (homeParsed.hasJsonLd) sourcesDetected.push('JSON-LD Schema');

  let allLogos = [...homeParsed.logos];
  let allBanners = [...homeParsed.banners];
  let allGallery = [...homeParsed.gallery];
  let allProducts = [...homeParsed.products];
  const allSocials: Record<string, string> = { ...homeParsed.socialLinks };
  let allPhones = [...homeParsed.phones];
  let allWhatsapps = [...homeParsed.whatsapps];
  let allEmails = [...homeParsed.emails];
  let allHours = [...homeParsed.openingHours];
  let allKeywords = [...homeParsed.keywords];
  const mergedBiz: Partial<ImportedWebsiteData['business']> = { ...homeParsed.businessHint };

  // Parallel store API probes (Shopify & WooCommerce) + optional subpage scan
  const [shopifyProducts, wooProducts] = await Promise.all([
    tryShopifyProducts(origin),
    tryWooCommerceProducts(origin),
  ]);

  if (shopifyProducts.length > 0) {
    sourcesDetected.push(`Shopify Store (${shopifyProducts.length} items)`);
    allProducts = [...shopifyProducts, ...allProducts];
  }
  if (wooProducts.length > 0) {
    sourcesDetected.push(`WooCommerce Store (${wooProducts.length} items)`);
    allProducts = [...wooProducts, ...allProducts];
  }

  if (parsed.data.scanSubpages) {
    const seenSub = new Set<string>([finalUrl.replace(/\/$/, '')]);
    const pickByKind = (kind: 'catalog' | 'about' | 'contact', limitCount: number) =>
      homeParsed.discoveredLinks
        .filter((l) => l.kind === kind)
        .map((l) => l.url)
        .filter((u) => {
          const k = u.replace(/\/$/, '');
          if (seenSub.has(k)) return false;
          seenSub.add(k);
          return true;
        })
        .slice(0, limitCount);

    const subUrls = [
      ...pickByKind('catalog', 2),
      ...pickByKind('contact', 1),
      ...pickByKind('about', 1),
    ].slice(0, 4);

    if (subUrls.length > 0) {
      const subResults = await Promise.allSettled(
        subUrls.map((u) => safeFetchPublic(u, { timeoutMs: 5500 }))
      );
      let subOkCount = 0;
      for (const r of subResults) {
        if (r.status !== 'fulfilled' || !r.value.ok || !r.value.body) continue;
        subOkCount++;
        const sp = parseHtmlDocument(r.value.body, r.value.finalUrl);
        allLogos.push(...sp.logos);
        allBanners.push(...sp.banners);
        allGallery.push(...sp.gallery);
        allProducts.push(...sp.products);
        allPhones.push(...sp.phones);
        allWhatsapps.push(...sp.whatsapps);
        allEmails.push(...sp.emails);
        allHours.push(...sp.openingHours);
        allKeywords.push(...sp.keywords);
        for (const [k, v] of Object.entries(sp.socialLinks)) {
          if (!allSocials[k]) allSocials[k] = v;
        }
        if (!mergedBiz.description && sp.meta['description']) {
          mergedBiz.description = sp.meta['description'].slice(0, 500);
        }
        if (!mergedBiz.address && sp.businessHint.address) mergedBiz.address = sp.businessHint.address;
        if (!mergedBiz.city && sp.businessHint.city) mergedBiz.city = sp.businessHint.city;
        if (!mergedBiz.state && sp.businessHint.state) mergedBiz.state = sp.businessHint.state;
        if (!mergedBiz.pincode && sp.businessHint.pincode) mergedBiz.pincode = sp.businessHint.pincode;
      }
      if (subOkCount > 0) sourcesDetected.push(`Subpages (${subOkCount})`);
    }
  }

  // Dedupe everything cleanly
  const finalLogos = dedupeStrings(allLogos, 8);
  const finalBanners = dedupeStrings(allBanners, 10);
  const bannerSet = new Set(finalBanners);
  const logoSet = new Set(finalLogos);
  const finalGalleryRaw = dedupeStrings(allGallery, 40).filter(
    (u) => !bannerSet.has(u) && !logoSet.has(u)
  );
  // If gallery is empty, also allow banner images as gallery fallback
  const finalGallery = (finalGalleryRaw.length > 0 ? finalGalleryRaw : finalBanners).slice(0, 24);
  const finalProducts = dedupeProducts(allProducts, 45);

  // Pick clean Business Name
  const siteTitleParts = homeParsed.title.split(/\s*[|–—-]\s*/).map((s) => s.trim()).filter(Boolean);
  const resolvedName =
    mergedBiz.name ||
    homeParsed.meta['og:site_name'] ||
    (siteTitleParts[0] && siteTitleParts[0].length <= 65 ? siteTitleParts[0] : '') ||
    homeParsed.h1Text.slice(0, 65) ||
    getHostnameLabel(finalUrl);

  const resolvedDesc =
    mergedBiz.description ||
    homeParsed.meta['description'] ||
    homeParsed.meta['og:description'] ||
    homeParsed.meta['twitter:description'] ||
    '';

  const resolvedTagline =
    (siteTitleParts[1] && siteTitleParts[1].length <= 90 ? siteTitleParts[1] : '') ||
    homeParsed.h1Text.slice(0, 90) ||
    '';

  const resolvedCategory =
    mergedBiz.category ||
    (resolvedName + ' ' + resolvedDesc).match(
      /(bridal mehndi|mehandi|mehndi|tattoo studio|beauty salon|salon|spa|jeweller|jewellery|boutique|fashion|clothing|electronics|mobile|restaurant|cafe|bakery|gym|fitness|dental|clinic|photography|studio|interior|furniture|grocery|supermarket|decor|gift|flower|cake|travel|real estate|education|academy)/i
    )?.[0] ||
    '';

  const resolvedPhone = allPhones[0] || '';
  const resolvedWhatsapp = allWhatsapps[0] || resolvedPhone;
  const resolvedEmail = allEmails[0] || '';

  const finalKeywords = dedupeStrings(
    [
      ...allKeywords,
      resolvedName,
      resolvedCategory,
      mergedBiz.city ? `${resolvedName} ${mergedBiz.city}` : '',
      resolvedCategory && mergedBiz.city ? `${resolvedCategory} in ${mergedBiz.city}` : '',
      resolvedCategory ? `${resolvedCategory} near me` : '',
    ].filter(Boolean) as string[],
    25
  );

  if (finalProducts.length === 0) {
    warnings.push(
      'Is website par automatic products/prices nahi mile (JS-rendered ya custom layout ho sakta hai). Logo, banners, photos, contact aur SEO details import ke liye ready hain.'
    );
  }
  if (!finalLogos.length && !finalBanners.length && !finalGallery.length) {
    warnings.push('Images lazy-loaded ya JavaScript se load ho rahi hain — aap baad me manual upload kar sakte hain.');
  }

  const result: ImportedWebsiteData = {
    sourceUrl: normalizedUrl,
    finalUrl,
    origin,
    pageTitle: homeParsed.title || resolvedName,
    sourcesDetected,
    warnings,
    business: {
      name: resolvedName.slice(0, 120),
      tagline: resolvedTagline.slice(0, 120),
      category: resolvedCategory
        ? resolvedCategory.replace(/\b\w/g, (c) => c.toUpperCase()).slice(0, 60)
        : '',
      description: resolvedDesc.slice(0, 600),
      phone: resolvedPhone,
      whatsapp: resolvedWhatsapp,
      email: resolvedEmail,
      website: finalUrl,
      address: mergedBiz.address || '',
      city: mergedBiz.city || '',
      state: mergedBiz.state || '',
      pincode: mergedBiz.pincode || '',
      ...(mergedBiz.latitude !== undefined ? { latitude: mergedBiz.latitude } : {}),
      ...(mergedBiz.longitude !== undefined ? { longitude: mergedBiz.longitude } : {}),
      openingHoursText: dedupeStrings(allHours, 10),
      ...(mergedBiz.rating !== undefined ? { rating: mergedBiz.rating } : {}),
      ...(mergedBiz.reviewCount !== undefined ? { reviewCount: mergedBiz.reviewCount } : {}),
    },
    logos: finalLogos,
    banners: finalBanners,
    galleryPhotos: finalGallery.map((uri, i) => ({
      id: `web-img-${i + 1}`,
      uri,
      title: `${resolvedName} — Photo ${i + 1}`,
    })),
    products: finalProducts,
    socialLinks: allSocials,
    seo: {
      title: (homeParsed.title || resolvedName).slice(0, 68),
      description: (resolvedDesc || `${resolvedName} — Official Live Shop Website`).slice(0, 160),
      keywords: finalKeywords,
    },
  };

  return NextResponse.json({ ok: true, data: result }, { status: 200 });
}
