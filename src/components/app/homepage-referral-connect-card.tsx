'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Briefcase,
  CheckCircle2,
  Link2,
  Loader2,
  Phone,
  ShieldCheck,
  Store,
  User,
  UserPlus,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';
import { useUser } from '@/firebase';
import { useAppState } from '@/context/app-state-provider';
import {
  captureReferralFromUrl,
  connectHomepageReferralClient,
  sanitizeClientReferralCode,
  setStoredReferralCode,
  verifyReferralCodeClient,
  type HomepageReferralConnectResult,
  type ReferralVerifyResponse,
} from '@/lib/referral-client';
import { upsertLocalReferredVendor } from '@/lib/local-referred-vendors-store';

export function HomepageReferralConnectCard() {
  const router = useRouter();
  const { user } = useUser();
  const { businessDetails, guestProfile } = useAppState();

  const [referralId, setReferralId] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [shopName, setShopName] = useState('');
  const [mobile, setMobile] = useState('');

  const [verifying, setVerifying] = useState(false);
  const [verifiedAgent, setVerifiedAgent] = useState<ReferralVerifyResponse | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [connectResult, setConnectResult] = useState<HomepageReferralConnectResult | null>(null);

  // Auto-capture ?ref=CODE from URL or stored session and prefill vendor details when logged in
  useEffect(() => {
    const captured = captureReferralFromUrl();
    if (captured) {
      setReferralId(captured);
      void handleVerify(captured);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const defaultOwner =
      businessDetails?.ownerName?.trim() ||
      user?.displayName?.trim() ||
      guestProfile?.name?.trim() ||
      '';
    const defaultShop =
      businessDetails?.name?.trim() || guestProfile?.businessName?.trim() || '';
    const defaultMobile =
      businessDetails?.phone?.trim() || user?.phoneNumber?.trim() || guestProfile?.phone?.trim() || '';

    if (defaultOwner && !vendorName) setVendorName(defaultOwner);
    if (defaultShop && !shopName && defaultShop.toLowerCase() !== 'my digital shop') {
      setShopName(defaultShop);
    }
    if (defaultMobile && !mobile) setMobile(defaultMobile);
  }, [businessDetails, guestProfile, user, vendorName, shopName, mobile]);

  const handleVerify = async (overrideCode?: string) => {
    const cleaned = sanitizeClientReferralCode(overrideCode ?? referralId);
    setReferralId(cleaned);
    setVerifyError(null);
    setConnectResult(null);

    if (!cleaned || cleaned.length < 3) {
      setVerifiedAgent(null);
      setVerifyError('सही Agent Refer ID डालें (जैसे REF-SUP884)।');
      return null;
    }

    setVerifying(true);
    try {
      const res = await verifyReferralCodeClient(cleaned);
      if (res.valid) {
        setVerifiedAgent(res);
        setVerifyError(null);
        setStoredReferralCode(res.referralId || cleaned);
        return res;
      }
      setVerifiedAgent(null);
      setVerifyError(res.error || 'यह Refer ID Job Portal पर नहीं मिला।');
      return null;
    } finally {
      setVerifying(false);
    }
  };

  const handleConnectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setConnectResult(null);
    setVerifyError(null);

    const cleanedRef = sanitizeClientReferralCode(referralId);
    if (!cleanedRef || cleanedRef.length < 3) {
      setVerifyError('कृपया पहले Agent Refer ID दर्ज करें।');
      return;
    }
    if (vendorName.trim().length < 2) {
      setVerifyError('कृपया Vendor / Owner का नाम दर्ज करें।');
      return;
    }
    const digits = mobile.replace(/\D/g, '');
    if (digits.length < 10) {
      setVerifyError('कृपया सही 10-digit मोबाइल नंबर दर्ज करें।');
      return;
    }

    setSubmitting(true);
    try {
      const res = await connectHomepageReferralClient(
        {
          referralId: cleanedRef,
          vendorName: vendorName.trim(),
          shopName: shopName.trim() || vendorName.trim(),
          mobile: mobile.trim(),
          email: user?.email || businessDetails?.email || guestProfile?.email || '',
          category: businessDetails?.category || 'Retail / Local Business',
          city: businessDetails?.city || '',
          externalVendorId: user?.uid || undefined,
        },
        user
      );

      if (!res.success) {
        setVerifyError(res.error || 'Refer ID कनेक्ट नहीं हो सका।');
        return;
      }

      const finalRef = res.referralId || cleanedRef;
      setStoredReferralCode(finalRef);
      setVerifiedAgent({
        valid: true,
        referralId: finalRef,
        agentId: res.agentId,
        agentName: res.agentName,
      });

      // Mirror immediately in local Job Portal bridge store so Job Portal iframe + Admin stay in sync
      const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
      upsertLocalReferredVendor({
        externalVendorId: res.externalVendorId || user?.uid || `HP_${digits.slice(-10)}`,
        referralId: finalRef,
        agentId: res.agentId,
        agentName: res.agentName || `Agent (${finalRef})`,
        vendorName: vendorName.trim(),
        shopName: shopName.trim() || vendorName.trim(),
        mobile: mobile.trim(),
        email: user?.email || businessDetails?.email || guestProfile?.email || '',
        category: businessDetails?.category || 'Retail / Local Business',
        city: businessDetails?.city || '',
        website: currentOrigin,
        sourceWebsite: currentOrigin,
        verificationStatus: 'Pending',
        hasSubscription: false,
        subscriptionStatus: 'without_subscription',
        subscriptionPlan: 'Free',
        subscriptionAmount: 0,
      });

      setConnectResult(res);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-label="Job Portal Agent Refer ID Connect"
      className="mt-8 w-full max-w-[920px] rounded-[2rem] theme-card-3d px-5 sm:px-7 py-6 text-left backdrop-blur-md"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border/70">
        <div className="flex items-center gap-3">
          <div
            className="w-11 h-11 rounded-2xl text-white flex items-center justify-center shadow-md shrink-0"
            style={{ background: 'var(--brand-gradient)' }}
          >
            <Link2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-black uppercase tracking-tight text-foreground">
              Job Portal Agent Refer ID Connect
            </h2>
            <p className="text-xs font-semibold text-muted-foreground">
              एजेंट का Refer ID डालें — Vendor नाम सीधे Job Portal Agent Dashboard पर लाइव दिखेगा
            </p>
          </div>
        </div>
        <a
          href="https://jobconnect-pro.ai.studio"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl theme-btn-3d-soft font-extrabold text-[11px] uppercase tracking-wider shrink-0"
        >
          <Briefcase className="w-3.5 h-3.5 text-primary" />
          <span>Job Portal</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>

      <form onSubmit={handleConnectSubmit} className="mt-4 space-y-4">
        {/* Row 1: Agent Refer ID + Live Verify */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5">
            <label className="block text-[11px] font-black uppercase tracking-wider text-muted-foreground mb-1">
              Agent Refer ID *
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={referralId}
                onChange={(e) => {
                  const next = e.target.value.toUpperCase();
                  setReferralId(next);
                  setVerifiedAgent(null);
                  setVerifyError(null);
                }}
                placeholder="e.g. REF-SUP884"
                className="flex-1 h-11 px-3.5 rounded-xl bg-secondary/70 border-2 border-border font-mono font-extrabold text-sm text-foreground uppercase placeholder:text-muted-foreground focus:outline-none focus:bg-card focus:border-primary"
              />
              <button
                type="button"
                onClick={() => void handleVerify()}
                disabled={verifying || referralId.trim().length < 3}
                className="h-11 px-4 rounded-xl bg-foreground hover:opacity-90 disabled:opacity-50 text-background font-extrabold text-xs uppercase tracking-wider shrink-0 inline-flex items-center gap-1.5 transition-opacity"
              >
                {verifying ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                )}
                <span>Verify</span>
              </button>
            </div>
          </div>

          <div className="md:col-span-4">
            <label className="block text-[11px] font-black uppercase tracking-wider text-muted-foreground mb-1">
              Vendor / Owner Name *
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-primary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                placeholder="Vendor Name"
                className="w-full h-11 pl-9 pr-3 rounded-xl bg-secondary/60 border border-border text-sm font-bold text-foreground placeholder:text-muted-foreground focus:outline-none focus:bg-card focus:border-primary"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <label className="block text-[11px] font-black uppercase tracking-wider text-muted-foreground mb-1">
              Mobile Number *
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-primary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="tel"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="10-digit Mobile"
                className="w-full h-11 pl-9 pr-3 rounded-xl bg-secondary/60 border border-border text-sm font-bold text-foreground placeholder:text-muted-foreground focus:outline-none focus:bg-card focus:border-primary"
              />
            </div>
          </div>
        </div>

        {/* Row 2: Shop Name + Connect CTA */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-6">
            <label className="block text-[11px] font-black uppercase tracking-wider text-muted-foreground mb-1">
              Shop / Business Name
            </label>
            <div className="relative">
              <Store className="w-4 h-4 text-primary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder="Shop / Business Name (optional)"
                className="w-full h-11 pl-9 pr-3 rounded-xl bg-secondary/60 border border-border text-sm font-bold text-foreground placeholder:text-muted-foreground focus:outline-none focus:bg-card focus:border-primary"
              />
            </div>
          </div>

          <div className="md:col-span-6 flex flex-wrap gap-2.5">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 min-w-[180px] h-11 px-5 rounded-xl theme-btn-3d disabled:opacity-60 font-black text-xs uppercase tracking-wider inline-flex items-center justify-center gap-2"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>Connect &amp; Sync to Job Portal</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const ref = sanitizeClientReferralCode(referralId);
                if (ref) setStoredReferralCode(ref);
                router.push(
                  ref ? `/login?tab=register&ref=${encodeURIComponent(ref)}` : '/login?tab=register'
                );
              }}
              className="h-11 px-4 rounded-xl theme-btn-3d-soft font-extrabold text-xs uppercase tracking-wider inline-flex items-center justify-center gap-1.5"
            >
              <UserPlus className="w-4 h-4 text-primary" />
              <span>Full Signup</span>
            </button>
          </div>
        </div>

        {/* Live Agent Verification Feedback */}
        {verifiedAgent?.valid && !connectResult && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              Verified Job Portal Agent:{' '}
              <strong className="text-emerald-950">{verifiedAgent.agentName}</strong> (
              <span className="font-mono">{verifiedAgent.referralId}</span>)
            </span>
          </div>
        )}

        {verifyError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{verifyError}</span>
          </div>
        )}

        {connectResult?.success && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border-2 border-emerald-300 text-emerald-900 text-xs font-bold flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{connectResult.message}</span>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-mono text-[11px] font-black shrink-0 self-start sm:self-center">
              {connectResult.referralId} • {connectResult.jobPortalSynced ? 'LIVE SYNCED' : 'LINKED'}
            </span>
          </div>
        )}
      </form>
    </section>
  );
}
