'use client';

export const LOCAL_CONTACTS_KEY = 'dmb_local_contacts_v1';
export const LOCAL_BILLS_KEY = 'dmb_billbook_pro_bills_v1';
export const LOCAL_WALLET_TOPUPS_KEY = 'dmb_wallet_topups_v1';
export const LOCAL_WALLET_WITHDRAWALS_KEY = 'dmb_wallet_withdrawals_v1';

export type LocalClientContact = {
  id: string;
  name: string;
  title?: string;
  phone1: string;
  email?: string;
  dob?: string;
  city?: string;
  address?: string;
  photo?: string | null;
  whatsappStatus?: string;
  status?: string;
  tags?: string[];
  lifetimeValue?: number;
  healthScore?: number;
  lastVisit?: string;
  lastBillNo?: string;
  lastBillAmount?: number;
  notes?: string;
  source?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type WalletTopupMethod = 'UPI' | 'Bank Transfer' | 'Cash Deposit' | 'Card';

export type WalletTopupRecord = {
  id: string;
  recordType: 'WALLET_TOPUP';
  name: string;
  title: string;
  status: 'CREDITED';
  amount: number;
  method: WalletTopupMethod;
  referenceId: string;
  notes: string;
  date: string;
  createdAt: string;
};

export type WalletWithdrawalRecord = {
  id: string;
  amount: number;
  method: 'UPI' | 'Bank Transfer';
  destination: string;
  note?: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
};

function safeParseArray<T>(key: string): T[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function safeWriteArray<T>(key: string, items: T[], eventName?: string) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
    if (eventName) {
      window.dispatchEvent(new CustomEvent(eventName));
    }
  } catch {
    // ignore storage quota errors
  }
}

export function buildClientContactId(phone: string, name: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (digits.length >= 4) {
    return digits.slice(0, 20);
  }
  const slug = (name || 'client')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  return `client_${slug || Date.now().toString()}`;
}

export function readLocalContacts(): LocalClientContact[] {
  return safeParseArray<LocalClientContact>(LOCAL_CONTACTS_KEY);
}

export function upsertLocalContact(
  incoming: LocalClientContact,
  options?: { accumulateLtv?: boolean; billDelta?: number }
): LocalClientContact[] {
  const list = readLocalContacts();
  const idx = list.findIndex((c) => c.id === incoming.id);
  const nowIso = new Date().toISOString();

  let updated: LocalClientContact[];
  if (idx >= 0) {
    const existing = list[idx];
    const mergedTags = Array.from(
      new Set([...(existing.tags || []), ...(incoming.tags || [])].filter(Boolean))
    );
    const nextLtv = options?.accumulateLtv
      ? (Number(existing.lifetimeValue) || 0) + (Number(options.billDelta) || 0)
      : incoming.lifetimeValue ?? existing.lifetimeValue ?? 0;

    const merged: LocalClientContact = {
      ...existing,
      ...incoming,
      email: incoming.email || existing.email || '',
      dob: incoming.dob || existing.dob || '',
      city: incoming.city || existing.city || '',
      address: incoming.address || existing.address || '',
      photo: incoming.photo !== undefined ? incoming.photo : existing.photo ?? null,
      tags: mergedTags,
      lifetimeValue: nextLtv,
      createdAt: existing.createdAt || incoming.createdAt || nowIso,
      updatedAt: nowIso,
    };
    updated = [merged, ...list.filter((_, i) => i !== idx)];
  } else {
    updated = [
      {
        ...incoming,
        createdAt: incoming.createdAt || nowIso,
        updatedAt: nowIso,
      },
      ...list,
    ];
  }

  safeWriteArray(LOCAL_CONTACTS_KEY, updated, 'dmb:contacts-updated');
  return updated;
}

export function readLocalBillsRaw(): any[] {
  return safeParseArray<any>(LOCAL_BILLS_KEY);
}

export function readLocalTopups(): WalletTopupRecord[] {
  return safeParseArray<WalletTopupRecord>(LOCAL_WALLET_TOPUPS_KEY);
}

export function saveLocalTopups(items: WalletTopupRecord[]): void {
  safeWriteArray(LOCAL_WALLET_TOPUPS_KEY, items, 'dmb:wallet-updated');
}

export function readLocalWithdrawals(): WalletWithdrawalRecord[] {
  return safeParseArray<WalletWithdrawalRecord>(LOCAL_WALLET_WITHDRAWALS_KEY);
}

export function saveLocalWithdrawals(items: WalletWithdrawalRecord[]): void {
  safeWriteArray(LOCAL_WALLET_WITHDRAWALS_KEY, items, 'dmb:wallet-updated');
}
