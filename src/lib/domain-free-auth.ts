'use client';

// Domain-free local vendor account store for dummy/temporary domains before custom
// domain authorization is finalized in Firebase Console.
// Uses Web Crypto SHA-256 with a random per-account salt — plaintext passwords are never stored.

import {
  formatPhoneToE164,
  resolveVendorLoginIdentifier,
} from '@/lib/vendor-auth-helpers';

const STORAGE_KEY = 'dmb_domain_free_accounts_v1';

export interface LocalVendorAccount {
  id: string;
  key: string; // normalized email or E.164 mobile
  displayId: string;
  kind: 'email' | 'mobile';
  fullName: string;
  businessName: string;
  businessType?: string;
  phone: string;
  email: string;
  passwordHash: string; // `${saltHex}:${sha256Hex}`
  referralId?: string;
  referralLocked?: boolean;
  provider?: 'gmail' | 'manual' | 'mobile';
  createdAtMs: number;
  updatedAtMs: number;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function hashPasswordWithSalt(password: string, saltHex: string): Promise<string> {
  const input = `${saltHex}::${password}`;
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await window.crypto.subtle.digest('SHA-256', encoded);
    return `${saltHex}:${bytesToHex(new Uint8Array(digest))}`;
  }
  // Fallback deterministic mixing only if Web Crypto is unavailable in an insecure context
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${saltHex}:${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

function generateSaltHex(): string {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const buf = new Uint8Array(16);
    window.crypto.getRandomValues(buf);
    return bytesToHex(buf);
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 10)}`;
}

async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const [saltHex] = String(storedHash || '').split(':');
  if (!saltHex) return false;
  const computed = await hashPasswordWithSalt(password, saltHex);
  return computed === storedHash;
}

function readAccounts(): LocalVendorAccount[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAccounts(accounts: LocalVendorAccount[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(accounts));
  } catch (err) {
    console.warn('Could not persist local account store:', err);
  }
}

export function listLocalAccounts(): LocalVendorAccount[] {
  return readAccounts();
}

function normalizeLookupKey(raw: string): {
  key: string;
  displayId: string;
  kind: 'email' | 'mobile';
  email: string;
  phone: string;
} | null {
  const resolved = resolveVendorLoginIdentifier(raw);
  if (!resolved.ok) return null;
  if (resolved.kind === 'mobile') {
    return {
      key: resolved.phoneNumber,
      displayId: resolved.displayId,
      kind: 'mobile',
      email: '',
      phone: resolved.phoneNumber,
    };
  }
  return {
    key: resolved.authEmail.toLowerCase(),
    displayId: resolved.displayId,
    kind: 'email',
    email: resolved.publicEmail,
    phone: '',
  };
}

export function findLocalAccount(identifier: string): LocalVendorAccount | null {
  const norm = normalizeLookupKey(identifier);
  if (!norm) return null;
  const accounts = readAccounts();
  return (
    accounts.find(
      (a) =>
        a.key === norm.key ||
        (norm.phone && a.phone === norm.phone) ||
        (norm.email && a.email && a.email.toLowerCase() === norm.email.toLowerCase())
    ) || null
  );
}

export async function registerLocalAccount(params: {
  identifier: string;
  password: string;
  fullName: string;
  businessName?: string;
  businessType?: string;
  phone?: string;
  email?: string;
  referralId?: string;
  provider?: 'gmail' | 'manual' | 'mobile';
}): Promise<{ ok: true; account: LocalVendorAccount } | { ok: false; error: string }> {
  const norm = normalizeLookupKey(params.identifier);
  if (!norm) {
    return { ok: false, error: 'Please enter a valid Email ID or 10-digit Mobile Number.' };
  }
  if (!params.password || params.password.length < 4) {
    return { ok: false, error: 'Password / PIN must be at least 4 characters.' };
  }

  const existing = findLocalAccount(params.identifier);
  const now = Date.now();
  const saltHex = generateSaltHex();
  const passwordHash = await hashPasswordWithSalt(params.password, saltHex);
  const cleanPhone = params.phone ? formatPhoneToE164(params.phone) || params.phone.trim() : norm.phone;
  const cleanEmail = (params.email || norm.email || '').trim().toLowerCase();
  const cleanRef = (params.referralId || '').trim().toUpperCase();

  if (existing) {
    const nextRef = existing.referralLocked ? existing.referralId : (cleanRef || existing.referralId || '');
    const nextLocked = Boolean(existing.referralLocked || nextRef);
    const updated: LocalVendorAccount = {
      ...existing,
      fullName: params.fullName.trim() || existing.fullName,
      businessName: (params.businessName || '').trim() || existing.businessName,
      businessType: (params.businessType || '').trim() || existing.businessType || 'Retail / Product Store',
      phone: cleanPhone || existing.phone,
      email: cleanEmail || existing.email,
      passwordHash,
      referralId: nextRef,
      referralLocked: nextLocked,
      provider: params.provider || existing.provider || 'manual',
      updatedAtMs: now,
    };
    const all = readAccounts().map((a) => (a.id === existing.id ? updated : a));
    writeAccounts(all);
    return { ok: true, account: updated };
  }

  const created: LocalVendorAccount = {
    id: `local-acct-${now}-${Math.random().toString(36).slice(2, 7)}`,
    key: norm.key,
    displayId: norm.displayId,
    kind: norm.kind,
    fullName: params.fullName.trim() || 'Vendor Owner',
    businessName: (params.businessName || '').trim() || params.fullName.trim() || 'Digital My Business',
    businessType: (params.businessType || '').trim() || 'Retail / Product Store',
    phone: cleanPhone,
    email: cleanEmail,
    passwordHash,
    referralId: cleanRef,
    referralLocked: Boolean(cleanRef),
    provider: params.provider || (norm.kind === 'mobile' ? 'mobile' : 'manual'),
    createdAtMs: now,
    updatedAtMs: now,
  };

  writeAccounts([created, ...readAccounts()]);
  return { ok: true, account: created };
}

export async function upsertGmailLocalAccount(params: {
  email: string;
  fullName: string;
  businessName?: string;
  businessType?: string;
  phone?: string;
  referralId?: string;
}): Promise<{ ok: true; account: LocalVendorAccount; isNew: boolean } | { ok: false; error: string }> {
  const cleanEmail = params.email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { ok: false, error: 'Please enter a valid Gmail address.' };
  }
  const existing = findLocalAccount(cleanEmail);
  const now = Date.now();
  const cleanRef = (params.referralId || '').trim().toUpperCase();
  const cleanPhone = params.phone ? formatPhoneToE164(params.phone) || params.phone.trim() : '';

  if (existing) {
    const nextRef = existing.referralLocked ? existing.referralId : (cleanRef || existing.referralId || '');
    const updated: LocalVendorAccount = {
      ...existing,
      fullName: params.fullName.trim() || existing.fullName,
      businessName: (params.businessName || '').trim() || existing.businessName,
      businessType: (params.businessType || '').trim() || existing.businessType || 'Retail / Product Store',
      phone: cleanPhone || existing.phone,
      email: cleanEmail,
      referralId: nextRef,
      referralLocked: Boolean(existing.referralLocked || nextRef),
      provider: 'gmail',
      updatedAtMs: now,
    };
    const all = readAccounts().map((a) => (a.id === existing.id ? updated : a));
    writeAccounts(all);
    return { ok: true, account: updated, isNew: false };
  }

  const saltHex = generateSaltHex();
  const passwordHash = await hashPasswordWithSalt(`gmail_${now}_${saltHex}`, saltHex);
  const created: LocalVendorAccount = {
    id: `gmail-acct-${now}-${Math.random().toString(36).slice(2, 7)}`,
    key: cleanEmail,
    displayId: cleanEmail,
    kind: 'email',
    fullName: params.fullName.trim() || cleanEmail.split('@')[0],
    businessName: (params.businessName || '').trim() || params.fullName.trim() || cleanEmail.split('@')[0],
    businessType: (params.businessType || '').trim() || 'Retail / Product Store',
    phone: cleanPhone,
    email: cleanEmail,
    passwordHash,
    referralId: cleanRef,
    referralLocked: Boolean(cleanRef),
    provider: 'gmail',
    createdAtMs: now,
    updatedAtMs: now,
  };
  writeAccounts([created, ...readAccounts()]);
  return { ok: true, account: created, isNew: true };
}

export function lockLocalAccountReferral(
  identifier: string,
  referralId: string
): LocalVendorAccount | null {
  const cleanRef = referralId.trim().toUpperCase();
  if (!cleanRef) return null;
  const existing = findLocalAccount(identifier);
  if (!existing) return null;
  if (existing.referralLocked && existing.referralId) {
    return existing;
  }
  const updated: LocalVendorAccount = {
    ...existing,
    referralId: cleanRef,
    referralLocked: true,
    updatedAtMs: Date.now(),
  };
  const all = readAccounts().map((a) => (a.id === existing.id ? updated : a));
  writeAccounts(all);
  return updated;
}

export async function loginLocalAccount(
  identifier: string,
  password: string
): Promise<{ ok: true; account: LocalVendorAccount } | { ok: false; error: string }> {
  const existing = findLocalAccount(identifier);
  if (!existing) {
    return { ok: false, error: 'No account found for this Email / Mobile ID.' };
  }
  const matches = await verifyPassword(password, existing.passwordHash);
  if (!matches) {
    return { ok: false, error: 'Incorrect Password / PIN. Please try again or reset password.' };
  }
  return { ok: true, account: existing };
}

export async function resetLocalAccountPassword(
  identifier: string,
  newPassword: string
): Promise<{ ok: true; account: LocalVendorAccount } | { ok: false; error: string }> {
  if (!newPassword || newPassword.length < 4) {
    return { ok: false, error: 'New Password / PIN must be at least 4 characters.' };
  }
  const existing = findLocalAccount(identifier);
  if (!existing) {
    return { ok: false, error: 'No local account found for this Email / Mobile ID.' };
  }
  const saltHex = generateSaltHex();
  const passwordHash = await hashPasswordWithSalt(newPassword, saltHex);
  const updated: LocalVendorAccount = {
    ...existing,
    passwordHash,
    updatedAtMs: Date.now(),
  };
  const all = readAccounts().map((a) => (a.id === existing.id ? updated : a));
  writeAccounts(all);
  return { ok: true, account: updated };
}

export function isDomainOrProviderAuthError(error: any): boolean {
  const code = String(error?.code || '');
  return (
    code === 'auth/unauthorized-domain' ||
    code === 'auth/operation-not-allowed' ||
    code === 'auth/internal-error' ||
    code === 'auth/captcha-check-failed' ||
    code === 'auth/configuration-not-found' ||
    code === 'auth/api-key-not-valid' ||
    code === 'auth/popup-blocked'
  );
}
