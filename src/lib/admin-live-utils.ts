'use client';

export type VendorApprovalState = 'Approved' | 'Pending' | 'Rejected' | 'Suspended';

/**
 * Unified vendor approval status resolver shared across:
 * - Command Center
 * - Vendor Approvals
 * - All Vendors
 * - Master Reports
 * - Admin Sidebar live badges
 */
export function resolveVendorApprovalStatus(
  vendor: any,
  matchingRequest?: any
): VendorApprovalState {
  const accountStatus = String(vendor?.businessDetails?.accountStatus || '').toLowerCase();
  const verificationStatus = String(
    vendor?.verificationStatus || matchingRequest?.status || ''
  ).toLowerCase();

  if (accountStatus === 'suspended') return 'Suspended';
  if (verificationStatus === 'rejected' || accountStatus === 'rejected') return 'Rejected';
  if (
    verificationStatus === 'approved' ||
    verificationStatus === 'verified' ||
    vendor?.isVerified === true ||
    accountStatus === 'active'
  ) {
    return 'Approved';
  }
  return 'Pending';
}

export interface ActiveGatewaySummary {
  id: 'razorpay' | 'cashfree' | 'paytm' | 'upi';
  label: string;
  enabled: boolean;
  configured: boolean;
  mode: string;
}

export function summarizePaymentGateways(gatewaysCfg: any): {
  items: ActiveGatewaySummary[];
  enabledCount: number;
  configuredCount: number;
  liveNames: string[];
} {
  const rzp = gatewaysCfg?.razorpay || {};
  const cf = gatewaysCfg?.cashfree || {};
  const paytm = gatewaysCfg?.paytm || {};
  const upi = gatewaysCfg?.upi || {};

  const items: ActiveGatewaySummary[] = [
    {
      id: 'razorpay',
      label: 'Razorpay',
      enabled: Boolean(rzp.enabled),
      configured: Boolean(rzp.keyId && String(rzp.keyId).trim().length > 0),
      mode: String(rzp.mode || 'test').toUpperCase(),
    },
    {
      id: 'cashfree',
      label: 'Cashfree',
      enabled: Boolean(cf.enabled),
      configured: Boolean(cf.appId && String(cf.appId).trim().length > 0),
      mode: String(cf.mode || 'sandbox').toUpperCase(),
    },
    {
      id: 'paytm',
      label: 'Paytm',
      enabled: Boolean(paytm.enabled),
      configured: Boolean(paytm.merchantId && String(paytm.merchantId).trim().length > 0),
      mode: String(paytm.website || 'WEBSTAGING').toUpperCase(),
    },
    {
      id: 'upi',
      label: 'Direct UPI / QR',
      enabled: Boolean(upi.enabled),
      configured: Boolean(upi.upiId && String(upi.upiId).trim().length > 0),
      mode: 'LIVE',
    },
  ];

  const liveItems = items.filter((g) => g.enabled);
  return {
    items,
    enabledCount: liveItems.length,
    configuredCount: items.filter((g) => g.enabled && g.configured).length,
    liveNames: liveItems.map((g) => g.label),
  };
}

export function downloadCsvFile(filename: string, headers: string[], rows: (string | number)[][]) {
  if (typeof window === 'undefined') return;
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const ADMIN_VIEW_LABELS: Record<string, { title: string; group: string }> = {
  dashboard: { title: 'Command Center', group: 'Core Operations' },
  approvals: { title: 'Vendor Approvals', group: 'Core Operations' },
  vendors: { title: 'All Vendors', group: 'Core Operations' },
  features: { title: 'Live Feature Control', group: 'Core Operations' },
  reports: { title: 'Master Reports', group: 'Core Operations' },
  plans: { title: 'Subscription Master', group: 'Plans & Payments' },
  subscribers: { title: 'Active Subscribers', group: 'Plans & Payments' },
  gateways: { title: 'Payment Gateways', group: 'Plans & Payments' },
  payments: { title: 'Payment Records', group: 'Plans & Payments' },
  finance: { title: 'Finance & Payouts', group: 'Plans & Payments' },
  products: { title: 'Products Catalog', group: 'Marketplace & Web' },
  categories: { title: 'Categories', group: 'Marketplace & Web' },
  services: { title: 'Services Directory', group: 'Marketplace & Web' },
  orders: { title: 'Live Orders', group: 'Marketplace & Web' },
  bookings: { title: 'Live Bookings', group: 'Marketplace & Web' },
  website: { title: 'Website Public UI', group: 'Marketplace & Web' },
  seo: { title: 'SEO & Meta Control', group: 'Marketplace & Web' },
  ads: { title: 'Ads Manager', group: 'Marketplace & Web' },
  coupons: { title: 'Promotion Hub', group: 'Marketplace & Web' },
  notifications: { title: 'Broadcast Alerts', group: 'Marketplace & Web' },
  social: { title: 'Social Hub Control', group: 'Marketplace & Web' },
  'google-hub': { title: 'Google Business Hub', group: 'Integrations & Team' },
  'instagram-sync': { title: 'Instagram Auto Sync', group: 'Integrations & Team' },
  'dukaango-hub': { title: 'Cloud Store Sync', group: 'Integrations & Team' },
  referrals: { title: 'External Websites', group: 'Integrations & Team' },
  recruitment: { title: 'Job & Training', group: 'Integrations & Team' },
  applicants: { title: 'Job Applicants', group: 'Integrations & Team' },
  'applicant-detail': { title: 'Applicant Dossier', group: 'Integrations & Team' },
  onboarding: { title: 'Onboarding Flow', group: 'Integrations & Team' },
  apis: { title: 'API Control Vault', group: 'System Controls' },
  health: { title: 'System Health', group: 'System Controls' },
  security: { title: 'Security Hub', group: 'System Controls' },
  logs: { title: 'Audit Logs', group: 'System Controls' },
  settings: { title: 'Emergency Controls', group: 'System Controls' },
};
