import fs from 'node:fs';
import path from 'node:path';

const STORE_DIR = '/tmp/dmb-live-shop-events';
const SAFE_VENDOR_ID_RE = /^[a-zA-Z0-9_.\-]{2,128}$/;

export interface LiveShopBookingRecord {
  id: string;
  bookingCode: string;
  vendorId: string;
  serviceType: string;
  servicePrice: number;
  date: string;
  time: string;
  name: string;
  mobile: string;
  email: string;
  location: string;
  description: string;
  referenceImages: string[];
  status: 'Pending' | 'Confirmed' | 'Completed';
  source: 'live-shop';
  createdAt: string;
  updatedAt: string;
}

export interface LiveShopOrderRecord {
  id: string;
  orderId: string;
  vendorId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  customerNote: string;
  items: Array<{
    id: string;
    name: string;
    price: number;
    qty: number;
    image?: string;
  }>;
  totalAmount: number;
  itemCount: number;
  status: 'Pending' | 'Confirmed' | 'Completed';
  source: 'live-shop';
  createdAt: string;
}

export interface LiveShopContactRecord {
  id: string;
  vendorId: string;
  name: string;
  phone: string;
  message: string;
  source: 'live-shop';
  createdAt: string;
}

export interface LiveShopAnalyticsRecord {
  totalShares: number;
  whatsapp: number;
  facebook: number;
  instagram: number;
  telegram: number;
  twitter: number;
  copy: number;
  native: number;
  qrOpens: number;
  qrDownloads: number;
  qrScans: number;
  lastSharedAt?: string;
}

export interface VendorLiveShopBucket {
  vendorId: string;
  bookings: LiveShopBookingRecord[];
  orders: LiveShopOrderRecord[];
  contacts: LiveShopContactRecord[];
  analytics: LiveShopAnalyticsRecord;
  updatedAt: string;
}

declare global {
  // eslint-disable-next-line no-var
  var __dmbLiveShopBuckets: Map<string, VendorLiveShopBucket> | undefined;
}

function getMemoryStore(): Map<string, VendorLiveShopBucket> {
  if (!globalThis.__dmbLiveShopBuckets) {
    globalThis.__dmbLiveShopBuckets = new Map<string, VendorLiveShopBucket>();
  }
  return globalThis.__dmbLiveShopBuckets;
}

export function isValidShopVendorId(vendorId: unknown): vendorId is string {
  return typeof vendorId === 'string' && SAFE_VENDOR_ID_RE.test(vendorId.trim());
}

function cleanStr(val: unknown, maxLen: number): string {
  return typeof val === 'string' ? val.trim().slice(0, maxLen) : '';
}

function createEmptyAnalytics(): LiveShopAnalyticsRecord {
  return {
    totalShares: 0,
    whatsapp: 0,
    facebook: 0,
    instagram: 0,
    telegram: 0,
    twitter: 0,
    copy: 0,
    native: 0,
    qrOpens: 0,
    qrDownloads: 0,
    qrScans: 0,
  };
}

function getBucketPath(vendorId: string): string {
  const safe = vendorId.replace(/[^a-zA-Z0-9_.\-]/g, '_');
  return path.join(STORE_DIR, `${safe}.json`);
}

function ensureStoreDir() {
  try {
    if (!fs.existsSync(STORE_DIR)) {
      fs.mkdirSync(STORE_DIR, { recursive: true });
    }
  } catch {
    // ignore disk error
  }
}

export function readVendorLiveShopBucket(vendorId: string): VendorLiveShopBucket {
  const cleanId = String(vendorId || '').trim();
  const mem = getMemoryStore().get(cleanId);
  if (mem) return mem;

  try {
    const filePath = getBucketPath(cleanId);
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        const normalized: VendorLiveShopBucket = {
          vendorId: cleanId,
          bookings: Array.isArray(parsed.bookings) ? parsed.bookings : [],
          orders: Array.isArray(parsed.orders) ? parsed.orders : [],
          contacts: Array.isArray(parsed.contacts) ? parsed.contacts : [],
          analytics: {
            ...createEmptyAnalytics(),
            ...(parsed.analytics && typeof parsed.analytics === 'object' ? parsed.analytics : {}),
          },
          updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
        };
        getMemoryStore().set(cleanId, normalized);
        return normalized;
      }
    }
  } catch {
    // ignore corrupt cache
  }

  const empty: VendorLiveShopBucket = {
    vendorId: cleanId,
    bookings: [],
    orders: [],
    contacts: [],
    analytics: createEmptyAnalytics(),
    updatedAt: new Date().toISOString(),
  };
  getMemoryStore().set(cleanId, empty);
  return empty;
}

function saveVendorLiveShopBucket(bucket: VendorLiveShopBucket) {
  bucket.updatedAt = new Date().toISOString();
  getMemoryStore().set(bucket.vendorId, bucket);
  try {
    ensureStoreDir();
    fs.writeFileSync(getBucketPath(bucket.vendorId), JSON.stringify(bucket), 'utf8');
  } catch {
    // memory store already updated
  }
}

export function appendLiveShopBooking(
  vendorId: string,
  payload: Record<string, any>
): LiveShopBookingRecord {
  const bucket = readVendorLiveShopBucket(vendorId);
  const now = new Date().toISOString();
  const safeCode =
    cleanStr(payload.bookingCode, 40) ||
    `BK-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const id = cleanStr(payload.id, 80) || `bk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const rawImgs = Array.isArray(payload.referenceImages) ? payload.referenceImages : [];
  const safeImages = rawImgs
    .filter(
      (img: unknown): img is string =>
        typeof img === 'string' &&
        (img.startsWith('https://') || img.startsWith('data:image/')) &&
        img.length <= 280_000
    )
    .slice(0, 4);

  const record: LiveShopBookingRecord = {
    id,
    bookingCode: safeCode,
    vendorId,
    serviceType: cleanStr(payload.serviceType || payload.service, 160) || 'Appointment',
    servicePrice: Math.max(0, Number(payload.servicePrice || 0) || 0),
    date: cleanStr(payload.date, 20) || now.slice(0, 10),
    time: cleanStr(payload.time, 20) || '10:00',
    name: cleanStr(payload.name, 120),
    mobile: cleanStr(payload.mobile || payload.phone, 32),
    email: cleanStr(payload.email, 180),
    location: cleanStr(payload.location, 260),
    description: cleanStr(payload.description || payload.notes, 1500),
    referenceImages: safeImages,
    status: 'Pending',
    source: 'live-shop',
    createdAt: now,
    updatedAt: now,
  };

  bucket.bookings = [record, ...bucket.bookings.filter((b) => b.id !== record.id)].slice(0, 200);
  saveVendorLiveShopBucket(bucket);
  return record;
}

export function appendLiveShopOrder(
  vendorId: string,
  payload: Record<string, any>
): LiveShopOrderRecord {
  const bucket = readVendorLiveShopBucket(vendorId);
  const now = new Date().toISOString();
  const orderId =
    cleanStr(payload.orderId, 40) ||
    `ORD-${Math.floor(100000 + Math.random() * 900000)}`;
  const id = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const rawItems = Array.isArray(payload.items) ? payload.items : [];
  const items = rawItems.slice(0, 50).map((it: any, idx: number) => ({
    id: cleanStr(it?.id || `item-${idx}`, 80),
    name: cleanStr(it?.name || 'Item', 160),
    price: Math.max(0, Number(it?.price || 0) || 0),
    qty: Math.max(1, Math.min(999, Math.round(Number(it?.qty || 1) || 1))),
    image:
      typeof it?.image === 'string' &&
      (it.image.startsWith('https://') || it.image.startsWith('data:image/')) &&
      it.image.length <= 160_000
        ? it.image
        : undefined,
  }));

  const computedTotal = items.reduce((sum, it) => sum + it.price * it.qty, 0);
  const itemCount = items.reduce((sum, it) => sum + it.qty, 0);

  const record: LiveShopOrderRecord = {
    id,
    orderId,
    vendorId,
    customerName: cleanStr(payload.customerName || payload.name, 120),
    customerPhone: cleanStr(payload.customerPhone || payload.phone, 32),
    customerEmail: cleanStr(payload.customerEmail || payload.email, 180),
    customerNote: cleanStr(payload.customerNote || payload.note, 600),
    items,
    totalAmount: computedTotal,
    itemCount,
    status: 'Pending',
    source: 'live-shop',
    createdAt: now,
  };

  bucket.orders = [record, ...bucket.orders].slice(0, 200);
  saveVendorLiveShopBucket(bucket);
  return record;
}

export function appendLiveShopContact(
  vendorId: string,
  payload: Record<string, any>
): LiveShopContactRecord {
  const bucket = readVendorLiveShopBucket(vendorId);
  const record: LiveShopContactRecord = {
    id: `cnt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    vendorId,
    name: cleanStr(payload.name, 120),
    phone: cleanStr(payload.phone || payload.mobile, 32),
    message: cleanStr(payload.message, 1000),
    source: 'live-shop',
    createdAt: new Date().toISOString(),
  };
  bucket.contacts = [record, ...bucket.contacts].slice(0, 200);
  saveVendorLiveShopBucket(bucket);
  return record;
}

export function incrementLiveShopAnalytics(
  vendorId: string,
  channel: keyof Omit<LiveShopAnalyticsRecord, 'totalShares' | 'lastSharedAt'>
): LiveShopAnalyticsRecord {
  const bucket = readVendorLiveShopBucket(vendorId);
  bucket.analytics[channel] = (bucket.analytics[channel] || 0) + 1;
  if (channel !== 'qrDownloads' && channel !== 'qrOpens' && channel !== 'qrScans') {
    bucket.analytics.totalShares = (bucket.analytics.totalShares || 0) + 1;
  }
  bucket.analytics.lastSharedAt = new Date().toISOString();
  saveVendorLiveShopBucket(bucket);
  return bucket.analytics;
}

export function updateLiveShopBookingStatus(
  vendorId: string,
  bookingId: string,
  status: 'Pending' | 'Confirmed' | 'Completed'
): boolean {
  const bucket = readVendorLiveShopBucket(vendorId);
  let changed = false;
  bucket.bookings = bucket.bookings.map((b) => {
    if (b.id === bookingId || b.bookingCode === bookingId) {
      changed = true;
      return { ...b, status, updatedAt: new Date().toISOString() };
    }
    return b;
  });
  if (changed) saveVendorLiveShopBucket(bucket);
  return changed;
}
