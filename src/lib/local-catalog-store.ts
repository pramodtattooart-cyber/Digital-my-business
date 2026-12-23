// Shared local catalog sync store so items added in Catalog ALWAYS appear
// immediately in both Catalog and My Live Shop (even in Guest Mode or before auth sync).

export const LOCAL_CATALOG_STORAGE_KEY = 'dmb_local_catalog_items';
export const LOCAL_CATALOG_EVENT = 'dmb_catalog_updated';

export type LocalCatalogItem = Record<string, any> & {
  id: string;
  name: string;
  type: string;
  price: string | number;
  mrp?: string | number;
  category: string;
  description?: string;
  images?: string[];
  stock?: string;
  sku?: string;
  status: string;
  isDhamakaOffer?: boolean;
  bookingEnabled?: boolean;
  duration?: string;
  serviceMode?: string;
  bookingNotes?: string;
  unit?: string;
  gstRate?: string;
  minOrderQty?: string;
  deliveryType?: string;
  variants?: Array<{ id?: string; label?: string; value?: string; price?: string }>;
  createdAtMs: number;
  updatedAtMs: number;
  isLocalOnly?: boolean;
};

export function readLocalCatalogItems(): LocalCatalogItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_CATALOG_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeLocalCatalogItems(items: LocalCatalogItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_CATALOG_STORAGE_KEY, JSON.stringify(items));
  } catch (err) {
    console.warn('Could not persist local catalog items:', err);
  }
  try {
    window.dispatchEvent(new CustomEvent(LOCAL_CATALOG_EVENT));
  } catch {
    // ignore
  }
}

export function upsertLocalCatalogItem(item: LocalCatalogItem): LocalCatalogItem[] {
  const existing = readLocalCatalogItems();
  const idx = existing.findIndex((x) => x.id === item.id);
  const next =
    idx >= 0
      ? existing.map((x, i) => (i === idx ? { ...x, ...item } : x))
      : [item, ...existing];
  writeLocalCatalogItems(next);
  return next;
}

export function removeLocalCatalogItem(id: string): LocalCatalogItem[] {
  const existing = readLocalCatalogItems();
  const next = existing.filter((x) => x.id !== id);
  writeLocalCatalogItems(next);
  return next;
}

export function getItemSortTime(item: any): number {
  const ts = item?.updatedAt ?? item?.createdAt;
  if (!ts) return Number(item?.updatedAtMs || item?.createdAtMs || 0);
  if (typeof ts === 'number') return ts;
  if (typeof ts?.toMillis === 'function') {
    try {
      return ts.toMillis();
    } catch {
      return 0;
    }
  }
  if (typeof ts?.seconds === 'number') return ts.seconds * 1000;
  const parsed = Date.parse(String(ts));
  return Number.isFinite(parsed) ? parsed : 0;
}

export function sortItemsNewestFirst<T extends Record<string, any>>(items: T[]): T[] {
  return [...items].sort((a, b) => getItemSortTime(b) - getItemSortTime(a));
}
