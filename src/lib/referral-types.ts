export type VendorVerificationStatus = 'Pending' | 'Verified' | 'Rejected';

export type VendorSubscriptionStatus =
  | 'subscribed'
  | 'without_subscription'
  | 'active'
  | 'trial'
  | 'expired'
  | 'cancelled';

export interface SubscriptionHistoryEntry {
  status: string;
  plan: string;
  amount: number;
  paymentStatus?: string;
  startDate?: string;
  expiryDate?: string;
  recordedAt: string;
  source?: string;
}

export interface VerificationHistoryEntry {
  status: VendorVerificationStatus;
  previousStatus?: string;
  recordedAt: string;
  source?: string;
  note?: string;
}

export interface ReferredVendorRecord {
  id: string; // Deterministic idempotency ID: <normalizedSource>__<externalVendorId>
  externalVendorId: string;
  referralId: string;
  agentId: string;
  agentName: string;
  vendorName: string;
  shopName: string;
  mobile: string;
  email: string;
  category: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  gst: string;
  pan: string;
  website: string;
  photoUrl?: string;
  logo?: string;
  banner?: string;
  tagline?: string;
  description?: string;
  whatsapp?: string;
  latitude?: number | null;
  longitude?: number | null;
  googleRating?: number | null;
  googleReviewCount?: number | null;
  googleMapsUri?: string;
  googlePlaceId?: string;
  policies?: {
    termsAndConditions?: string;
    privacyPolicy?: string;
    returnPolicy?: string;
  };
  hasSubscription: boolean;
  subscriptionStatus: string;
  subscriptionPlan: string;
  subscriptionAmount: number;
  paymentStatus?: string;
  subscriptionStartDate?: string;
  subscriptionExpiryDate?: string;
  commission: number;
  vendorJoinedStatus: 'Joined' | 'Pending' | 'Inactive';
  verificationStatus: VendorVerificationStatus;
  sourceWebsite: string;
  registrationDate: string;
  lastUpdatedDate?: string;
  lastSyncDate: string;
  lastEventId?: string;
  processedEventIds?: string[];
  joinedCounted?: boolean;
  verifiedCounted?: boolean;
  subscriptionHistory?: SubscriptionHistoryEntry[];
  verificationHistory?: VerificationHistoryEntry[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ExternalWebsiteConnection {
  id: string;
  websiteName: string;
  websiteUrl: string;
  apiBaseUrl: string;
  enabled: boolean;
  referralIdRequired?: boolean;
  apiKeyPrefix?: string | null;
  apiKeyUpdatedAt?: string | null;
  hasGeneratedApiKey?: boolean;
  connectionStatus: 'connected' | 'disconnected' | 'error' | 'untested';
  apiConnectionStatus: 'ok' | 'failed' | 'untested';
  webhookAuthStatus: 'verified' | 'unconfigured' | 'failed' | 'untested';
  lastSuccessfulSyncAt?: string | null;
  lastFailedSyncAt?: string | null;
  lastErrorMessage?: string | null;
  defaultCommission?: number;
  updatedAt?: string;
}

export interface ReferralSyncLog {
  id: string;
  eventId?: string;
  direction: 'inbound' | 'outbound';
  endpoint: string;
  eventType: string;
  sourceWebsite: string;
  targetUrl?: string;
  referralId?: string;
  agentId?: string;
  externalVendorId?: string;
  status: 'success' | 'failed' | 'pending' | 'retrying';
  httpStatus?: number;
  attempts: number;
  errorMessage?: string;
  payloadSnapshot?: string; // JSON string for safe retry
  responseSnippet?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AgentReferralStats {
  totalReferred: number;
  totalJoined: number;
  totalVerified: number;
  totalPendingVerification: number;
  totalWithSubscription: number;
  totalWithoutSubscription: number;
  totalSubscriptionRevenue: number;
  totalCommission: number;
}

export function isVendorSubscribed(v: Partial<ReferredVendorRecord>): boolean {
  if (v.hasSubscription === true) {
    const s = (v.subscriptionStatus || '').toLowerCase();
    if (s === 'expired' || s === 'cancelled' || s === 'without_subscription') {
      return false;
    }
    return true;
  }
  const status = (v.subscriptionStatus || '').toLowerCase();
  return status === 'subscribed' || status === 'active';
}

export function computeAgentReferralStats(vendors: ReferredVendorRecord[]): AgentReferralStats {
  let totalJoined = 0;
  let totalVerified = 0;
  let totalPendingVerification = 0;
  let totalWithSubscription = 0;
  let totalWithoutSubscription = 0;
  let totalSubscriptionRevenue = 0;
  let totalCommission = 0;

  for (const v of vendors) {
    if ((v.vendorJoinedStatus || 'Joined').toLowerCase() === 'joined') {
      totalJoined += 1;
    }
    const ver = (v.verificationStatus || 'Pending').toLowerCase();
    if (ver === 'verified' || ver === 'approved') {
      totalVerified += 1;
    } else if (ver === 'pending') {
      totalPendingVerification += 1;
    }

    if (isVendorSubscribed(v)) {
      totalWithSubscription += 1;
    } else {
      totalWithoutSubscription += 1;
    }

    const amount = Number(v.subscriptionAmount || 0);
    if (Number.isFinite(amount) && amount > 0) {
      totalSubscriptionRevenue += amount;
    }
    const comm = Number(v.commission || 0);
    if (Number.isFinite(comm) && comm > 0) {
      totalCommission += comm;
    }
  }

  return {
    totalReferred: vendors.length,
    totalJoined,
    totalVerified,
    totalPendingVerification,
    totalWithSubscription,
    totalWithoutSubscription,
    totalSubscriptionRevenue,
    totalCommission,
  };
}
