'use client';

import type { ReferredVendorRecord } from './referral-types';

const LOCAL_REFERRED_KEY = 'dmb_referred_vendors_local';
export const LOCAL_REFERRED_EVENT = 'dmb:referred-vendors-updated';

function normalizeRef(raw: string | undefined | null): string {
  return String(raw || '').trim().toUpperCase();
}

export function getLocalReferredVendors(referralId?: string): ReferredVendorRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_REFERRED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const filterRef = normalizeRef(referralId);
    return parsed
      .filter((item): item is ReferredVendorRecord => Boolean(item && typeof item === 'object' && item.referralId))
      .filter((item) => (!filterRef ? true : normalizeRef(item.referralId) === filterRef))
      .sort((a, b) => {
        const da = new Date(a.lastSyncDate || a.registrationDate || a.updatedAt || 0).getTime();
        const db = new Date(b.lastSyncDate || b.registrationDate || b.updatedAt || 0).getTime();
        return db - da;
      });
  } catch (err) {
    console.warn('Could not read local referred vendors:', err);
    return [];
  }
}

export type LocalReferredVendorInput = Partial<ReferredVendorRecord> & {
  externalVendorId: string;
  referralId: string;
};

export function upsertLocalReferredVendor(record: LocalReferredVendorInput): void {
  if (typeof window === 'undefined') return;
  try {
    const normalizedRef = normalizeRef(record.referralId);
    if (!normalizedRef || !record.externalVendorId) return;

    const existing = getLocalReferredVendors();
    const matchKey = `${record.externalVendorId}__${normalizedRef}`;
    const now = new Date().toISOString();
    const fallbackOrigin = typeof window !== 'undefined' ? window.location.origin : '';
    const nextRecord: ReferredVendorRecord = {
      id: record.id || matchKey,
      externalVendorId: record.externalVendorId,
      referralId: normalizedRef,
      agentId: record.agentId || `EXT_${normalizedRef}`,
      agentName: record.agentName || `Agent (${normalizedRef})`,
      vendorName: record.vendorName || record.shopName || 'Vendor',
      shopName: record.shopName || record.vendorName || 'Vendor Shop',
      mobile: record.mobile || '',
      email: record.email || '',
      category: record.category || 'Retail / Local Business',
      address: record.address || '',
      city: record.city || '',
      state: record.state || '',
      pincode: record.pincode || '',
      gst: record.gst || '',
      pan: record.pan || '',
      website: record.website || fallbackOrigin,
      logo: record.logo,
      banner: record.banner,
      tagline: record.tagline,
      description: record.description,
      whatsapp: record.whatsapp,
      hasSubscription: Boolean(record.hasSubscription),
      subscriptionStatus:
        record.subscriptionStatus ||
        (record.hasSubscription ? 'subscribed' : 'without_subscription'),
      subscriptionPlan: record.subscriptionPlan || (record.hasSubscription ? 'Pro' : 'Free'),
      subscriptionAmount: Number(record.subscriptionAmount || 0),
      paymentStatus: record.paymentStatus,
      subscriptionStartDate: record.subscriptionStartDate,
      subscriptionExpiryDate: record.subscriptionExpiryDate,
      commission: Number(record.commission ?? 250),
      vendorJoinedStatus: record.vendorJoinedStatus || 'Joined',
      verificationStatus: record.verificationStatus || 'Pending',
      sourceWebsite: record.sourceWebsite || record.website || fallbackOrigin,
      registrationDate: record.registrationDate || now,
      lastSyncDate: record.lastSyncDate || now,
      createdAt: record.createdAt || now,
      updatedAt: now,
    };

    const idx = existing.findIndex(
      (item) =>
        item.id === nextRecord.id ||
        (item.externalVendorId === nextRecord.externalVendorId &&
          normalizeRef(item.referralId) === normalizedRef)
    );

    if (idx >= 0) {
      existing[idx] = { ...existing[idx], ...nextRecord };
    } else {
      existing.unshift(nextRecord);
    }

    // Keep storage compact
    const trimmed = existing.slice(0, 100);
    window.localStorage.setItem(LOCAL_REFERRED_KEY, JSON.stringify(trimmed));
    window.dispatchEvent(new CustomEvent(LOCAL_REFERRED_EVENT, { detail: { referralId: normalizedRef } }));
  } catch (err) {
    console.warn('Could not save local referred vendor:', err);
  }
}
