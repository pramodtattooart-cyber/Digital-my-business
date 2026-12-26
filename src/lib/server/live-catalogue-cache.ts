import fs from 'node:fs';
import path from 'node:path';

const CACHE_DIR = '/tmp/dmb-live-catalogues';
const SAFE_VENDOR_ID_RE = /^[a-zA-Z0-9_.\-]{2,128}$/;
const MAX_SNAPSHOT_BYTES = 2_500_000;

function normalizeSlugCandidate(raw: unknown): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

declare global {
  // eslint-disable-next-line no-var
  var __dmbLiveCatalogueSnapshots: Map<string, Record<string, any>> | undefined;
}

function getMemoryStore(): Map<string, Record<string, any>> {
  if (!globalThis.__dmbLiveCatalogueSnapshots) {
    globalThis.__dmbLiveCatalogueSnapshots = new Map<string, Record<string, any>>();
  }
  return globalThis.__dmbLiveCatalogueSnapshots;
}

export function isValidSnapshotVendorId(vendorId: unknown): vendorId is string {
  return typeof vendorId === 'string' && SAFE_VENDOR_ID_RE.test(vendorId);
}

function getSnapshotFilePath(vendorId: string): string {
  const safeName = vendorId.replace(/[^a-zA-Z0-9_.\-]/g, '_');
  return path.join(CACHE_DIR, `${safeName}.json`);
}

function ensureCacheDir() {
  try {
    if (!fs.existsSync(CACHE_DIR)) {
      fs.mkdirSync(CACHE_DIR, { recursive: true });
    }
  } catch {
    // ignore disk errors, memory store still works
  }
}

export function writeServerCatalogueSnapshot(
  vendorId: string,
  snapshot: Record<string, any>
): boolean {
  if (!isValidSnapshotVendorId(vendorId) || !snapshot || typeof snapshot !== 'object') {
    return false;
  }

  const record: Record<string, any> = {
    ...snapshot,
    vendorId,
    isPublished: true,
    updatedAt: typeof snapshot.updatedAt === 'string' ? snapshot.updatedAt : new Date().toISOString(),
  };

  let serialized = '';
  try {
    serialized = JSON.stringify(record);
  } catch {
    return false;
  }

  if (Buffer.byteLength(serialized, 'utf8') > MAX_SNAPSHOT_BYTES) {
    return false;
  }

  getMemoryStore().set(vendorId, record);

  try {
    ensureCacheDir();
    fs.writeFileSync(getSnapshotFilePath(vendorId), serialized, 'utf8');
  } catch {
    // memory store already updated
  }

  return true;
}

export function readServerCatalogueSnapshot(vendorId: string): Record<string, any> | null {
  if (!isValidSnapshotVendorId(vendorId)) return null;

  const mem = getMemoryStore().get(vendorId);
  if (mem) return mem;

  try {
    const filePath = getSnapshotFilePath(vendorId);
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      getMemoryStore().set(vendorId, parsed);
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

export function findServerCatalogueSnapshotByHost(
  host: string
): { vendor: Record<string, any>; vendorId: string } | null {
  const cleanHost = String(host || '').trim().toLowerCase().split(':')[0];
  if (!cleanHost) return null;
  const altHost = cleanHost.startsWith('www.') ? cleanHost.slice(4) : `www.${cleanHost}`;

  const matches = (rec: Record<string, any>) => {
    const cd = String(rec?.customDomain || '').trim().toLowerCase();
    const sub = String(rec?.verifiedSubdomainHost || '').trim().toLowerCase();
    return (cd && (cd === cleanHost || cd === altHost)) || (sub && sub === cleanHost);
  };

  for (const [id, rec] of getMemoryStore().entries()) {
    if (matches(rec)) return { vendor: rec, vendorId: String(rec.vendorId || id) };
  }

  try {
    if (!fs.existsSync(CACHE_DIR)) return null;
    const files = fs.readdirSync(CACHE_DIR).filter((f) => f.endsWith('.json')).slice(0, 200);
    for (const file of files) {
      try {
        const raw = fs.readFileSync(path.join(CACHE_DIR, file), 'utf8');
        const rec = JSON.parse(raw);
        if (rec && typeof rec === 'object' && matches(rec)) {
          const id = String(rec.vendorId || file.replace(/\.json$/, ''));
          getMemoryStore().set(id, rec);
          return { vendor: rec, vendorId: id };
        }
      } catch {
        // skip corrupt file
      }
    }
  } catch {
    // ignore
  }

  return null;
}

export function findServerCatalogueSnapshotBySlug(
  rawSlug: string
): { vendor: Record<string, any>; vendorId: string } | null {
  const cleanRaw = String(rawSlug || '').trim();
  if (!cleanRaw) return null;

  // 1. Direct vendorId match first
  if (isValidSnapshotVendorId(cleanRaw)) {
    const direct = readServerCatalogueSnapshot(cleanRaw);
    if (direct) return { vendor: direct, vendorId: String(direct.vendorId || cleanRaw) };
  }

  const targetSlug = normalizeSlugCandidate(cleanRaw);
  if (!targetSlug) return null;

  const matches = (rec: Record<string, any>, fallbackId: string) => {
    const candidates = [
      rec?.shopSlug,
      rec?.verifiedSubdomain,
      rec?.seoSlug,
      rec?.storeSlug,
      rec?.businessName,
      rec?.name,
      fallbackId,
    ]
      .map((val) => normalizeSlugCandidate(val))
      .filter(Boolean);
    return candidates.includes(targetSlug);
  };

  // 2. Check in-memory snapshots
  for (const [id, rec] of getMemoryStore().entries()) {
    if (matches(rec, id)) {
      return { vendor: rec, vendorId: String(rec.vendorId || id) };
    }
  }

  // 3. Check persisted disk snapshots
  try {
    if (!fs.existsSync(CACHE_DIR)) return null;
    const files = fs.readdirSync(CACHE_DIR).filter((f) => f.endsWith('.json')).slice(0, 300);
    for (const file of files) {
      try {
        const raw = fs.readFileSync(path.join(CACHE_DIR, file), 'utf8');
        const rec = JSON.parse(raw);
        if (rec && typeof rec === 'object') {
          const id = String(rec.vendorId || file.replace(/\.json$/, ''));
          if (matches(rec, id)) {
            getMemoryStore().set(id, rec);
            return { vendor: rec, vendorId: id };
          }
        }
      } catch {
        // skip corrupt file
      }
    }
  } catch {
    // ignore disk errors
  }

  return null;
}
