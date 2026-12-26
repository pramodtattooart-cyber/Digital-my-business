'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CreditCard,
  ExternalLink,
  Eye,
  EyeOff,
  FileSignature,
  FileText,
  Globe,
  ImageIcon,
  Landmark,
  Layers,
  Link2,
  Loader2,
  MapPin,
  MessageCircle,
  Palette,
  Pencil,
  Phone,
  Plus,
  Receipt,
  RefreshCw,
  Save,
  Scale,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Stamp,
  Store,
  Trash2,
  Truck,
  Upload,
  Users,
  Wallet,
  X,
  Youtube,
  Zap,
  Instagram,
  Facebook,
  Mail,
  AlertTriangle,
  BadgeCheck,
  Radio,
  Film,
  ScrollText,
} from 'lucide-react';
import { useAppState } from '@/context/app-state-provider';
import { useToast } from '@/hooks/use-toast';
import { useFirebase, useUser } from '@/firebase';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  connectHomepageReferralClient,
  getStoredReferralCode,
  syncVendorProfileClient,
} from '@/lib/referral-client';
import { upsertLocalReferredVendor } from '@/lib/local-referred-vendors-store';
import { OFFICIAL_BRAND_LOGO, resolveBrandLogo, resolveVendorPresentation } from '@/lib/brand-logo';
import { VendorLogoMark } from '@/components/app/vendor-logo-mark';
import { PRIMARY_SITE_URL } from '@/lib/site-config';
import { GoogleBusinessSettings } from '@/components/app/google-business-settings';
import { VendorReferralSyncCard, buildFullVendorSyncPayload } from '@/components/app/vendor-referral-sync-card';
import { VendorSeoManager } from '@/components/app/vendor-seo-manager';
import { InstagramProfileSettings } from '@/components/app/instagram-profile-settings';
import { InstagramVideosShowcase } from '@/components/app/instagram-videos-showcase';
import { extractYouTubeEmbedUrl } from '@/components/app/promo-video-slider';
import SettingsAiAgentCard from '@/components/app/settings-ai-agent-card';
import YouTubeImportCard, { type YouTubePromoItem } from '@/components/app/youtube-import-card';
import SettingsArtistsCard, { type ArtistProfile, type ArtistStripPosition } from '@/components/app/settings-artists-card';
import type { ArtistStripThemeConfig } from '@/lib/artist-strip-themes';
import { SettingsFeatureVisibilityCard } from '@/components/app/settings-feature-visibility-card';
import type { FeatureVisibilityConfig } from '@/lib/feature-visibility';
import { cn } from '@/lib/utils';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const BUSINESS_CATEGORIES = [
  'Retail & General Store',
  'Beauty, Salon & Spa',
  'Tattoo & Piercing Studio',
  'Electronics & Mobile',
  'Fashion & Apparel',
  'Food, Cafe & Restaurant',
  'Healthcare & Clinic',
  'Fitness & Gym',
  'Home Services & Repair',
  'Photography & Media',
  'Education & Coaching',
  'Jewellery & Accessories',
  'Automobile & Garage',
  'Real Estate & Interiors',
  'Other Business',
];

const KYC_DOCUMENT_TYPES = [
  'Aadhaar Card',
  'PAN Card',
  'GST Registration Certificate',
  'Udyam / MSME Certificate',
  'Shop & Establishment License',
];

interface BranchItem {
  id: string;
  name: string;
  phone: string;
  address: string;
  mapUrl?: string;
  status?: string;
}

type PromoVideoItem = YouTubePromoItem;

/**
 * Safely updates a nested path immutably without mutating sibling references.
 */
function setByPath(obj: Record<string, any>, path: string, value: any): Record<string, any> {
  const keys = path.split('.');
  const clone = { ...obj };
  let cursor: Record<string, any> = clone;
  for (let i = 0; i < keys.length - 1; i++) {
    const k = keys[i];
    const existing = cursor[k];
    cursor[k] = existing && typeof existing === 'object' && !Array.isArray(existing) ? { ...existing } : {};
    cursor = cursor[k];
  }
  cursor[keys[keys.length - 1]] = value;
  return clone;
}

/**
 * Compresses an uploaded image file onto an offscreen canvas so base64 strings
 * remain compact and safely well below Firestore's 1MB document limit.
 */
function compressUploadedImage(file: File, maxDim = 960, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const img = new window.Image();
      img.onerror = () => resolve(dataUrl);
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(dataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
          const out = canvas.toDataURL(mime, mime === 'image/png' ? undefined : quality);
          resolve(out.length < dataUrl.length ? out : dataUrl);
        } catch {
          resolve(dataUrl);
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}



/**
 * Extracts a safe Google Maps embed URL from a pasted iframe string, share link,
 * or falls back to a query-based Google Maps embed URL from address text.
 */
function extractSafeGoogleMapsEmbedSrc(rawInput?: string, fallbackQuery?: string): string | null {
  const value = (rawInput || '').trim();
  if (value) {
    const iframeSrcMatch = value.match(/src=["'](https:\/\/[^"']+)["']/i);
    const candidate = iframeSrcMatch?.[1] || value;
    try {
      const parsed = new URL(candidate);
      const host = parsed.hostname.toLowerCase();
      if (
        (host === 'www.google.com' || host === 'maps.google.com' || host === 'google.com') &&
        parsed.protocol === 'https:'
      ) {
        if (parsed.pathname.includes('/maps/embed')) {
          return parsed.toString();
        }
        const q = parsed.searchParams.get('q') || fallbackQuery;
        if (q) {
          return `https://www.google.com/maps?q=${encodeURIComponent(q)}&output=embed`;
        }
      }
    } catch {
      // Not a valid URL — fall back to query embed below
    }
  }
  const cleanFallback = (fallbackQuery || '').trim();
  if (cleanFallback) {
    return `https://www.google.com/maps?q=${encodeURIComponent(cleanFallback)}&output=embed`;
  }
  return null;
}

function formatInr(amount: number): string {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(Number.isFinite(amount) ? amount : 0);
  } catch {
    return `₹${Math.round(amount || 0)}`;
  }
}

export default function SettingsPage() {
  const { toast } = useToast();
  const {
    setHomeScreen,
    businessDetails,
    setBusinessDetails,
    isDataLoaded,
    currentUser,
    isGuestMode,
    walletBalance,
  } = useAppState();
  const { firestore } = useFirebase();
  const { user } = useUser();

  const effectiveUid = user?.uid || currentUser?.uid || '';

  const [localDetails, setLocalDetails] = useState<any>({});
  const [originalDetails, setOriginalDetails] = useState<any>({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [showMasterControls, setShowMasterControls] = useState(false);
  const [showAutoPublishToken, setShowAutoPublishToken] = useState(false);

  // Live Firestore collections connected to existing modules
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [staffCount, setStaffCount] = useState<number>(0);
  const [pendingPayouts, setPendingPayouts] = useState<number>(0);
  const [recentTransactions, setRecentTransactions] = useState<Array<{ id: string; title: string; amount: number; status: string; date: string }>>([]);

  // Multi-Store Protocol form & delete confirmation state
  const [branchForm, setBranchForm] = useState<{ id?: string; name: string; phone: string; address: string; mapUrl: string }>({
    name: '',
    phone: '',
    address: '',
    mapUrl: '',
  });
  const [isSavingBranch, setIsSavingBranch] = useState(false);
  const [branchToDelete, setBranchToDelete] = useState<BranchItem | null>(null);

  // Cinematic Promos form state
  const [promoTitle, setPromoTitle] = useState('');
  const [promoUrl, setPromoUrl] = useState('');
  const [editingPromoId, setEditingPromoId] = useState<string | null>(null);
  const [isSavingPromo, setIsSavingPromo] = useState(false);
  const [showAllPromos, setShowAllPromos] = useState(false);
  const [isSavingArtists, setIsSavingArtists] = useState(false);
  const [isSavingVisibility, setIsSavingVisibility] = useState(false);

  // File input refs
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const kycInputRef = useRef<HTMLInputElement>(null);
  const bankProofInputRef = useRef<HTMLInputElement>(null);
  const signatureInputRef = useRef<HTMLInputElement>(null);
  const stampInputRef = useRef<HTMLInputElement>(null);

  // Initialize normalized profile state from existing businessDetails
  useEffect(() => {
    if (!isDataLoaded) return;
    const base = businessDetails ? JSON.parse(JSON.stringify(businessDetails)) : {};

    const defaultHours: Record<string, { isOpen: boolean; openTime: string; closeTime: string }> = {};
    DAYS.forEach((day) => {
      defaultHours[day] = base.businessHours?.[day] || {
        isOpen: true,
        openTime: '09:00',
        closeTime: '21:00',
      };
    });

    const normalized = {
      ...base,
      name: base.name || '',
      ownerName: base.ownerName || currentUser?.displayName || '',
      category: base.category || 'Retail & General Store',
      description: base.description || '',
      registrationNumber: base.registrationNumber || base.tax?.gstin || '',
      address: base.address || '',
      referralId: base.referralId || '',
      city: base.city || '',
      state: base.state || '',
      pincode: base.pincode || '',
      phone: base.phone || '',
      email: base.email || currentUser?.email || '',
      website: base.website || '',
      tagline: base.tagline || '',
      logo: base.logo || '',
      banner: base.banner || '',
      banners: Array.isArray(base.banners)
        ? base.banners
        : base.banner
        ? [base.banner]
        : [],
      bannerPosition: base.bannerPosition || 'center',
      customDomain: base.customDomain || '',
      verifiedSubdomain: base.verifiedSubdomain || '',
      domainStatus: base.domainStatus || '',
      thumbnailPoster: base.thumbnailPoster || '',
      catalogueShareAnalytics: base.catalogueShareAnalytics || undefined,
      catalogueTheme: base.catalogueTheme || undefined,
      upiId: base.upiId || base.payout?.upiId || '',
      googleMapsUri: base.googleMapsUri || '',
      googleMapsEmbed: base.googleMapsEmbed || '',
      googleBusinessSynced: Boolean(base.googleBusinessSynced || base.googlePlaceId),
      tax: {
        enabled: false,
        inclusive: false,
        cgst: 9,
        sgst: 9,
        igst: 18,
        gstin: '',
        ...(base.tax || {}),
      },
      deliverySettings: {
        enabled: false,
        charge: 0,
        freeThreshold: 500,
        ...(base.deliverySettings || {}),
      },
      businessHours: defaultHours,
      socialLinks: {
        facebook: '',
        instagram: '',
        youtube: '',
        twitter: '',
        whatsapp: '',
        ...(base.socialLinks || {}),
      },
      kyc: {
        enabled: true,
        documentType: 'Aadhaar Card',
        documentNumber: '',
        documentImage: '',
        status: 'REQUIRED',
        ...(base.kyc || {}),
      },
      payout: {
        bankName: '',
        accountHolderName: base.ownerName || '',
        accountNumber: '',
        ifscCode: '',
        upiId: base.upiId || '',
        bankProofImage: '',
        consultationFee: 0,
        commissionFee: 0,
        payoutStatus: 'UNVERIFIED',
        ...(base.payout || {}),
      },
      teamWorkMode: {
        enabled: false,
        allowStaffBilling: true,
        allowStaffCatalog: true,
        trackStaffRevenue: true,
        defaultRole: 'Staff',
        ...(base.teamWorkMode || {}),
      },
      onlineRadar: {
        isLive: true,
        whatsappNumber: base.socialLinks?.whatsapp || base.phone || '',
        websiteUrl: base.website || '',
        storeSlug: '',
        fbPageId: '',
        instagramAccountId: '',
        autoPublishApiKey: '',
        ...(base.onlineRadar || {}),
      },
      billSettings: {
        prefix: 'INV-',
        defaultNotes: 'Thank you for doing business with us!',
        defaultNotesEnabled: true,
        terms: '1. Goods once sold will not be taken back.\n2. Subject to local jurisdiction.',
        customerMessage: 'Visit again for exclusive offers.',
        footerNote: 'Computer generated invoice — no physical signature needed.',
        showAftercare: false,
        showTerms: true,
        showBanner: true,
        showSignature: true,
        showStamp: true,
        showArtist: true,
        showItemDescriptionBox: false,
        showGst: true,
        currency: 'INR',
        currencySymbol: '₹',
        signatureImage: '',
        stampImage: '',
        ...(base.billSettings || {}),
      },
      policies: {
        privacyPolicy: '',
        termsAndConditions: '',
        returnPolicy: '',
        ...(base.policies || {}),
      },
      cinematicPromos: Array.isArray(base.cinematicPromos) ? base.cinematicPromos : [],
      masterControls: {
        googleImport: true,
        autoCatalog: true,
        autoWebsite: true,
        manualOverride: true,
        autoPublish: false,
        ...(base.masterControls || {}),
      },
      branches: Array.isArray(base.branches) ? base.branches : [],
    };

    setLocalDetails(normalized);
    setOriginalDetails(JSON.parse(JSON.stringify(normalized)));
    if (isGuestMode && Array.isArray(normalized.branches)) {
      setBranches(normalized.branches);
    }
  }, [isDataLoaded, businessDetails, currentUser?.displayName, currentUser?.email, isGuestMode]);

  // Live Firestore subscriptions to existing stores (branches), staff, and invoices (for payout summary)
  useEffect(() => {
    if (!firestore || !effectiveUid || isGuestMode) return;

    const unsubStores = onSnapshot(
      query(collection(firestore, 'users', effectiveUid, 'stores'), limit(50)),
      (snap) => {
        const list: BranchItem[] = snap.docs.map((d) => {
          const data = d.data() || {};
          return {
            id: d.id,
            name: String(data.name || 'Branch'),
            phone: String(data.phone || ''),
            address: String(data.address || ''),
            mapUrl: String(data.mapUrl || ''),
            status: String(data.status || 'Active'),
          };
        });
        setBranches(list);
      },
      (err) => console.error('Branches listener error:', err)
    );

    const unsubStaff = onSnapshot(
      query(collection(firestore, 'users', effectiveUid, 'staff'), limit(50)),
      (snap) => {
        setStaffCount(snap.size);
      },
      (err) => console.error('Staff listener error:', err)
    );

    const unsubInvoices = onSnapshot(
      query(collection(firestore, 'users', effectiveUid, 'invoices'), limit(30)),
      (snap) => {
        let pending = 0;
        const txns: Array<{ id: string; title: string; amount: number; status: string; date: string }> = [];
        snap.docs.forEach((d) => {
          const data = d.data() || {};
          const amt = Number(data.totalAmount ?? data.grandTotal ?? data.total ?? 0);
          const status = String(data.paymentStatus || data.status || 'Paid');
          if (status.toLowerCase().includes('pending') || status.toLowerCase().includes('unpaid')) {
            pending += Number.isFinite(amt) ? amt : 0;
          }
          txns.push({
            id: d.id,
            title: String(data.customerName || data.invoiceNumber || 'Invoice'),
            amount: Number.isFinite(amt) ? amt : 0,
            status,
            date: String(data.date || ''),
          });
        });
        setPendingPayouts(pending);
        setRecentTransactions(txns.slice(0, 4));
      },
      (err) => console.error('Invoices payout summary listener error:', err)
    );

    return () => {
      unsubStores();
      unsubStaff();
      unsubInvoices();
    };
  }, [firestore, effectiveUid, isGuestMode]);

  const isDirty = useMemo(() => {
    return JSON.stringify(localDetails) !== JSON.stringify(originalDetails);
  }, [localDetails, originalDetails]);

  const profileCompletion = useMemo(() => {
    const checks = [
      Boolean(localDetails.name?.trim()),
      Boolean(localDetails.phone?.trim()),
      Boolean(localDetails.email?.trim()),
      Boolean(localDetails.address?.trim()),
      Boolean(localDetails.logo),
      Boolean(localDetails.banner),
      Boolean(localDetails.payout?.upiId || localDetails.payout?.accountNumber),
      Boolean(localDetails.kyc?.documentNumber),
    ];
    const done = checks.filter(Boolean).length;
    return Math.round((done / checks.length) * 100);
  }, [localDetails]);

  const updateField = (path: string, value: any) => {
    setLocalDetails((prev: any) => {
      let next = setByPath(prev, path, value);
      // Keep top-level upiId, website, phone, and GSTIN in sync with existing modules
      if (path === 'payout.upiId') {
        next = setByPath(next, 'upiId', value);
      } else if (path === 'onlineRadar.websiteUrl') {
        next = setByPath(next, 'website', value);
      } else if (path === 'website') {
        next = setByPath(next, 'onlineRadar.websiteUrl', value);
      } else if (path === 'onlineRadar.whatsappNumber') {
        next = setByPath(next, 'socialLinks.whatsapp', value);
      } else if (path === 'registrationNumber') {
        next = setByPath(next, 'tax.gstin', value);
      } else if (path === 'tax.gstin') {
        next = setByPath(next, 'registrationNumber', value);
      }
      return next;
    });
  };

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    fieldPath: string,
    label: string,
    maxDim = 960
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast({ variant: 'destructive', title: 'Invalid File', description: 'Please upload an image file (PNG, JPG, WebP).' });
      return;
    }
    try {
      const compressed = await compressUploadedImage(file, maxDim, 0.8);
      updateField(fieldPath, compressed);
      toast({ title: `${label} Ready`, description: 'Click Publish Changes below to save to your live profile.' });
    } catch {
      toast({ variant: 'destructive', title: 'Upload Failed', description: 'Unable to process the selected image.' });
    }
  };

  const persistBusinessDetails = async (payloadToSave: any, successTitle = 'Business Profile Published') => {
    setIsSaving(true);
    setSaveSuccess(false);

    const prepared = {
      ...payloadToSave,
      upiId: payloadToSave.payout?.upiId || payloadToSave.upiId || '',
      website: payloadToSave.onlineRadar?.websiteUrl || payloadToSave.website || '',
    };

    // Guest / domain-free local mode persistence
    if (isGuestMode || !firestore || !effectiveUid) {
      try {
        setBusinessDetails(prepared);
        if (typeof window !== 'undefined') {
          const serialized = JSON.stringify(prepared);
          window.sessionStorage.setItem('dmb_guest_business_details', serialized);
          window.localStorage.setItem('dmb_guest_business_details', serialized);
        }
        const storedRef = getStoredReferralCode();
        if (storedRef) {
          const nowIso = new Date().toISOString();
          const guestVendorId =
            effectiveUid ||
            `local_${String(prepared.phone || prepared.name || 'vendor')
              .replace(/[^a-zA-Z0-9_-]/g, '_')
              .slice(0, 48)}`;
          upsertLocalReferredVendor({
            id: `${guestVendorId}__${storedRef}`,
            externalVendorId: guestVendorId,
            referralId: storedRef,
            agentId: `EXT_${storedRef}`,
            agentName: `Agent (${storedRef})`,
            vendorName: prepared.ownerName || currentUser?.displayName || prepared.name || 'Vendor',
            shopName: prepared.name || '',
            mobile: prepared.phone || '',
            whatsapp: prepared.socialLinks?.whatsapp || prepared.onlineRadar?.whatsappNumber || prepared.phone || '',
            email: prepared.email || '',
            category: prepared.category || prepared.businessType || '',
            tagline: prepared.tagline || '',
            description: prepared.description || '',
            logo: prepared.logo || '',
            banner: prepared.banner || '',
            address: prepared.address || '',
            city: prepared.city || '',
            state: prepared.state || '',
            pincode: prepared.pincode || '',
            gst: prepared.registrationNumber || prepared.tax?.gstin || prepared.gstin || '',
            pan: prepared.tax?.pan || prepared.pan || '',
            website: prepared.onlineRadar?.websiteUrl || prepared.website || PRIMARY_SITE_URL,
            hasSubscription: false,
            subscriptionStatus: 'without_subscription',
            subscriptionPlan: 'Free',
            subscriptionAmount: 0,
            commission: 0,
            vendorJoinedStatus: 'Joined',
            verificationStatus: prepared.kyc?.status === 'APPROVED' ? 'Verified' : 'Pending',
            sourceWebsite: typeof window !== 'undefined' ? window.location.origin : PRIMARY_SITE_URL,
            registrationDate: nowIso,
            lastSyncDate: nowIso,
          });
          void connectHomepageReferralClient({
            referralId: storedRef,
            externalVendorId: guestVendorId,
            vendorName: prepared.ownerName || currentUser?.displayName || prepared.name || 'Vendor',
            shopName: prepared.name || 'Dukaango Store',
            mobile: prepared.phone || '',
            email: prepared.email || '',
            category: prepared.category || prepared.businessType || 'Retail / Local Business',
            address: prepared.address || '',
            city: prepared.city || '',
            state: prepared.state || '',
            pincode: prepared.pincode || '',
            photoUrl:
              typeof prepared.logo === 'string' && prepared.logo.startsWith('http')
                ? prepared.logo
                : '',
            gst: prepared.registrationNumber || prepared.tax?.gstin || prepared.gstin || '',
            pan: prepared.tax?.pan || prepared.pan || '',
          }).catch(() => {});
        }
        setOriginalDetails(JSON.parse(JSON.stringify(prepared)));
        setSaveSuccess(true);
        toast({ title: successTitle, description: 'Saved for your active session.' });
      } finally {
        setIsSaving(false);
      }
      return;
    }

    const userRef = doc(firestore, 'users', effectiveUid);
    try {
      const pendingRef = getStoredReferralCode();
      const effectiveRef = String(prepared.referralId || '').trim().toUpperCase() || pendingRef;
      await setDoc(
        userRef,
        {
          businessDetails: prepared,
          ...(effectiveRef ? { agentReferralId: effectiveRef } : {}),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setBusinessDetails(prepared);
      setOriginalDetails(JSON.parse(JSON.stringify(prepared)));
      setSaveSuccess(true);
      toast({ title: successTitle, description: 'All business settings, branding, and modules are synchronized.' });

      // Automatically sync updated vendor profile & vendor name to Agent Referral Bridge if linked
      try {
        const snap = await getDoc(userRef);
        const uData = snap.exists() ? snap.data() : null;
        const refId = uData?.agentReferralId || uData?.referralId || effectiveRef || '';
        if (refId) {
          const payload = buildFullVendorSyncPayload(effectiveUid, refId, prepared, uData, 'profile_updated');
          const nowIso = new Date().toISOString();
          upsertLocalReferredVendor({
            id: `${effectiveUid}__${refId}`,
            externalVendorId: effectiveUid,
            referralId: refId,
            agentId: uData?.agentId || `EXT_${refId}`,
            agentName: uData?.agentName || `Agent (${refId})`,
            vendorName: payload.vendorName || payload.ownerName || prepared.name || 'Vendor',
            shopName: payload.shopName || '',
            mobile: payload.mobile || '',
            whatsapp: payload.whatsapp || payload.mobile || '',
            email: payload.email || '',
            category: payload.category || '',
            tagline: payload.tagline || '',
            description: payload.description || '',
            logo: payload.logo || '',
            banner: payload.banner || '',
            address: payload.address || '',
            city: payload.city || '',
            state: payload.state || '',
            pincode: payload.pincode || '',
            gst: payload.gst || '',
            pan: payload.pan || '',
            website: payload.website || PRIMARY_SITE_URL,
            googleRating: payload.googleRating ?? null,
            googleReviewCount: payload.googleReviewCount ?? null,
            googleMapsUri: payload.googleMapsUri || '',
            hasSubscription: Boolean(payload.hasSubscription),
            subscriptionStatus: payload.subscriptionStatus || 'without_subscription',
            subscriptionPlan: payload.subscriptionPlan || 'Free',
            subscriptionAmount: Number(payload.subscriptionAmount || 0),
            commission: 0,
            vendorJoinedStatus: 'Joined',
            verificationStatus:
              payload.kycStatus === 'APPROVED' || payload.verificationStatus === 'Verified'
                ? 'Verified'
                : 'Pending',
            sourceWebsite: typeof window !== 'undefined' ? window.location.origin : PRIMARY_SITE_URL,
            registrationDate: payload.registrationDate || nowIso,
            lastSyncDate: nowIso,
          });
          if (user) {
            await syncVendorProfileClient(user, payload);
          }
        }
      } catch (syncErr) {
        console.error('Vendor profile referral sync deferred:', syncErr);
      }
    } catch (error) {
      console.error('Business profile save error:', error);
      toast({
        variant: 'destructive',
        title: 'Save Failed',
        description: 'Could not sync profile changes. Try reducing large uploaded images and save again.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handlePublishChanges = () => {
    const nextPayload = { ...localDetails };
    if (nextPayload.kyc?.enabled && nextPayload.kyc?.documentNumber?.trim() && nextPayload.kyc?.status === 'REQUIRED') {
      nextPayload.kyc = {
        ...nextPayload.kyc,
        status: 'PENDING',
        submittedAt: new Date().toISOString(),
      };
      setLocalDetails(nextPayload);
    }
    if (
      (nextPayload.payout?.accountNumber?.trim() || nextPayload.payout?.upiId?.trim()) &&
      nextPayload.payout?.payoutStatus === 'UNVERIFIED'
    ) {
      nextPayload.payout = {
        ...nextPayload.payout,
        payoutStatus: 'PENDING',
      };
      setLocalDetails(nextPayload);
    }
    void persistBusinessDetails(nextPayload, 'SYSTEM OVERRIDE: CHANGES PUBLISHED');
  };

  const handleSaveBillNotesOnly = () => {
    void persistBusinessDetails(localDetails, 'Default Bill Notes Saved');
  };

  // Multi-Store Protocol handlers (connected to users/{uid}/stores)
  const handleSaveBranch = async () => {
    const name = branchForm.name.trim();
    const phone = branchForm.phone.trim();
    const address = branchForm.address.trim();
    const mapUrl = branchForm.mapUrl.trim();

    if (!name || !address) {
      toast({ variant: 'destructive', title: 'Missing Details', description: 'Enter at least a branch name and full address.' });
      return;
    }

    setIsSavingBranch(true);
    try {
      if (isGuestMode || !firestore || !effectiveUid) {
        const nextBranches: BranchItem[] = branchForm.id
          ? branches.map((b) => (b.id === branchForm.id ? { ...b, name, phone, address, mapUrl } : b))
          : [...branches, { id: `branch-${Date.now()}`, name, phone, address, mapUrl, status: 'Active' }];
        setBranches(nextBranches);
        updateField('branches', nextBranches);
        setBranchForm({ name: '', phone: '', address: '', mapUrl: '' });
        toast({ title: branchForm.id ? 'Branch Updated' : 'Branch Added' });
        return;
      }

      if (branchForm.id) {
        await updateDoc(doc(firestore, 'users', effectiveUid, 'stores', branchForm.id), {
          name: name.slice(0, 200),
          phone,
          address,
          mapUrl,
          status: 'Active',
          updatedAt: serverTimestamp(),
        });
        toast({ title: 'Branch Updated', description: `${name} updated in Multi-Store Protocol.` });
      } else {
        await addDoc(collection(firestore, 'users', effectiveUid, 'stores'), {
          name: name.slice(0, 200),
          phone,
          address,
          mapUrl,
          status: 'Active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        toast({ title: 'New Branch Saved', description: `${name} is now active in your hub network.` });
      }
      setBranchForm({ name: '', phone: '', address: '', mapUrl: '' });
    } catch (err) {
      console.error('Branch save error:', err);
      toast({ variant: 'destructive', title: 'Branch Save Failed', description: 'Unable to save branch details.' });
    } finally {
      setIsSavingBranch(false);
    }
  };

  const handleConfirmDeleteBranch = async () => {
    if (!branchToDelete) return;
    const target = branchToDelete;
    setBranchToDelete(null);

    try {
      if (isGuestMode || !firestore || !effectiveUid) {
        const filtered = branches.filter((b) => b.id !== target.id);
        setBranches(filtered);
        updateField('branches', filtered);
        toast({ title: 'Branch Removed', description: `${target.name} removed.` });
        return;
      }
      await deleteDoc(doc(firestore, 'users', effectiveUid, 'stores', target.id));
      toast({ title: 'Branch Removed', description: `${target.name} deleted from Multi-Store Protocol.` });
    } catch (err) {
      console.error('Branch delete error:', err);
      toast({ variant: 'destructive', title: 'Delete Failed', description: 'Could not delete branch.' });
    }
  };

  // Cinematic Promos handlers — immediately persist to Firestore + AppState + localStorage
  const persistPromosImmediately = async (
    nextList: PromoVideoItem[],
    successTitle: string,
    successDesc: string
  ) => {
    setIsSavingPromo(true);
    const nextLocal = setByPath(localDetails, 'cinematicPromos', nextList);
    setLocalDetails(nextLocal);
    setOriginalDetails((prev: any) => setByPath(prev || {}, 'cinematicPromos', nextList));
    setBusinessDetails((prev: any) => ({
      ...(prev || {}),
      cinematicPromos: nextList,
    }));

    try {
      if (isGuestMode || !firestore || !user?.uid) {
        if (typeof window !== 'undefined') {
          const serialized = JSON.stringify({
            ...(businessDetails || {}),
            ...nextLocal,
            cinematicPromos: nextList,
          });
          window.sessionStorage.setItem('dmb_guest_business_details', serialized);
          window.localStorage.setItem('dmb_guest_business_details', serialized);
        }
        toast({ title: successTitle, description: successDesc });
        return;
      }

      await setDoc(
        doc(firestore, 'users', user.uid),
        {
          businessDetails: {
            cinematicPromos: nextList,
          },
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      toast({ title: successTitle, description: successDesc });
    } catch (error) {
      console.error('Promo video save error:', error);
      toast({
        variant: 'destructive',
        title: 'Video Save Failed',
        description: 'Could not save video to cloud. Please check your connection and try again.',
      });
    } finally {
      setIsSavingPromo(false);
    }
  };

  const persistFeatureVisibilityImmediately = async (
    nextVisibility: FeatureVisibilityConfig,
    successTitle: string,
    successDesc: string
  ) => {
    setIsSavingVisibility(true);
    const nextLocal = setByPath(localDetails, 'featureVisibility', nextVisibility);
    setLocalDetails(nextLocal);
    setOriginalDetails((prev: any) => setByPath(prev || {}, 'featureVisibility', nextVisibility));
    setBusinessDetails((prev: any) => ({
      ...(prev || {}),
      featureVisibility: nextVisibility,
    }));

    try {
      if (isGuestMode || !firestore || !user?.uid) {
        if (typeof window !== 'undefined') {
          const serialized = JSON.stringify({
            ...(businessDetails || {}),
            ...nextLocal,
            featureVisibility: nextVisibility,
          });
          window.sessionStorage.setItem('dmb_guest_business_details', serialized);
          window.localStorage.setItem('dmb_guest_business_details', serialized);
        }
        toast({ title: successTitle, description: successDesc });
        return;
      }

      await setDoc(
        doc(firestore, 'users', user.uid),
        {
          businessDetails: {
            featureVisibility: nextVisibility,
          },
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      toast({ title: successTitle, description: successDesc });
    } catch (error) {
      console.error('Feature visibility save error:', error);
      toast({
        variant: 'destructive',
        title: 'Save Failed',
        description: 'Could not save visibility settings right now. Please try again.',
      });
    } finally {
      setIsSavingVisibility(false);
    }
  };

  const persistArtistsImmediately = async (
    nextArtists: ArtistProfile[],
    nextPosition: ArtistStripPosition,
    nextTheme: ArtistStripThemeConfig,
    successTitle: string,
    successDesc: string
  ) => {
    setIsSavingArtists(true);
    const nextLocal = setByPath(
      setByPath(
        setByPath(localDetails, 'artists', nextArtists),
        'artistStripPosition',
        nextPosition
      ),
      'artistStripTheme',
      nextTheme
    );
    setLocalDetails(nextLocal);
    setOriginalDetails((prev: any) =>
      setByPath(
        setByPath(
          setByPath(prev || {}, 'artists', nextArtists),
          'artistStripPosition',
          nextPosition
        ),
        'artistStripTheme',
        nextTheme
      )
    );
    setBusinessDetails((prev: any) => ({
      ...(prev || {}),
      artists: nextArtists,
      artistStripPosition: nextPosition,
      artistStripTheme: nextTheme,
    }));

    try {
      if (isGuestMode || !firestore || !user?.uid) {
        if (typeof window !== 'undefined') {
          const serialized = JSON.stringify({
            ...(businessDetails || {}),
            ...nextLocal,
            artists: nextArtists,
            artistStripPosition: nextPosition,
            artistStripTheme: nextTheme,
          });
          window.sessionStorage.setItem('dmb_guest_business_details', serialized);
          window.localStorage.setItem('dmb_guest_business_details', serialized);
        }
        toast({ title: successTitle, description: successDesc });
        return;
      }

      await setDoc(
        doc(firestore, 'users', user.uid),
        {
          businessDetails: {
            artists: nextArtists,
            artistStripPosition: nextPosition,
            artistStripTheme: nextTheme,
          },
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      toast({ title: successTitle, description: successDesc });
    } catch (error) {
      console.error('Artist save error:', error);
      toast({
        variant: 'destructive',
        title: 'Save Failed',
        description: 'Could not save artist details right now. Please try again.',
      });
    } finally {
      setIsSavingArtists(false);
    }
  };

  const handleAddOrUpdatePromo = async () => {
    const cleanUrl = promoUrl.trim();
    const embed = extractYouTubeEmbedUrl(cleanUrl);
    if (!embed) {
      toast({
        variant: 'destructive',
        title: 'Invalid YouTube URL',
        description: 'Paste a valid YouTube watch, share (youtu.be), Live, or Shorts link.',
      });
      return;
    }

    const currentList: PromoVideoItem[] = Array.isArray(localDetails.cinematicPromos) ? localDetails.cinematicPromos : [];
    const cleanTitle = promoTitle.trim() || `Promo Video #${currentList.length + 1}`;

    if (editingPromoId) {
      const updated = currentList.map((v) =>
        v.id === editingPromoId ? { ...v, title: cleanTitle, youtubeUrl: cleanUrl } : v
      );
      setEditingPromoId(null);
      setPromoTitle('');
      setPromoUrl('');
      await persistPromosImmediately(
        updated,
        'Video Updated & Saved',
        'Updated video is live in the top slider on your Live Shop.'
      );
    } else {
      const next: PromoVideoItem[] = [
        ...currentList,
        { id: `yt-${Date.now()}`, title: cleanTitle, youtubeUrl: cleanUrl },
      ];
      setPromoTitle('');
      setPromoUrl('');
      await persistPromosImmediately(
        next,
        'Video Saved & Live',
        'Saved automatically — now visible in the top slider on Live Shop.'
      );
    }
  };

  const handleRemovePromo = async (id: string) => {
    const currentList: PromoVideoItem[] = Array.isArray(localDetails.cinematicPromos) ? localDetails.cinematicPromos : [];
    const filtered = currentList.filter((v) => v.id !== id);
    if (editingPromoId === id) {
      setEditingPromoId(null);
      setPromoTitle('');
      setPromoUrl('');
    }
    await persistPromosImmediately(
      filtered,
      'Video Removed',
      'Removed from saved videos and Live Shop top slider.'
    );
  };

  const resolvedLogo = resolveBrandLogo(localDetails.logo || OFFICIAL_BRAND_LOGO);
  const vendorBrand = resolveVendorPresentation({
    businessName: localDetails.name,
    ownerName: localDetails.ownerName,
    logo: localDetails.logo,
    displayName: currentUser?.displayName || user?.displayName,
    photoURL: currentUser?.photoURL || user?.photoURL,
    isGuest: isGuestMode || Boolean(currentUser?.isGuest),
    forceVendorMode: true,
  });
  const merchantIdShort = effectiveUid ? effectiveUid.slice(0, 8).toUpperCase() : 'GUEST-01';
  const mapPreviewSrc = useMemo(() => {
    const fallbackAddr = [localDetails.name, localDetails.address, localDetails.city, localDetails.state, localDetails.pincode]
      .filter(Boolean)
      .join(', ');
    return extractSafeGoogleMapsEmbedSrc(localDetails.googleMapsEmbed || localDetails.googleMapsUri, fallbackAddr);
  }, [localDetails.googleMapsEmbed, localDetails.googleMapsUri, localDetails.name, localDetails.address, localDetails.city, localDetails.state, localDetails.pincode]);

  const bannerObjectPos =
    localDetails.bannerPosition === 'top'
      ? 'object-top'
      : localDetails.bannerPosition === 'bottom'
      ? 'object-bottom'
      : 'object-center';

  const kycStatus: string = localDetails.kyc?.status || 'REQUIRED';
  const kycBadgeClasses =
    kycStatus === 'APPROVED'
      ? 'bg-emerald-100 text-emerald-800 border-emerald-600'
      : kycStatus === 'PENDING'
      ? 'bg-amber-100 text-amber-800 border-amber-600'
      : kycStatus === 'REJECTED'
      ? 'bg-red-100 text-red-800 border-red-600'
      : 'bg-slate-100 text-slate-800 border-slate-500';

  const promosList: PromoVideoItem[] = Array.isArray(localDetails.cinematicPromos) ? localDetails.cinematicPromos : [];

  return (
    <div
      className={cn(
        'min-h-full bg-gradient-to-b from-[#DDE7F3] via-[#D2DEEC] to-[#C8D6E6] text-[#0F172A] font-sans pb-28 overflow-x-hidden',
        // Bold, high-contrast 3D typing surfaces for every form field on this page
        '[&_input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file])]:min-h-[42px]',
        '[&_input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file])]:bg-white',
        '[&_input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file])]:text-[#0F172A]',
        '[&_input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file])]:font-extrabold',
        '[&_input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file])]:text-[13.5px]',
        '[&_input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file])]:border-2',
        '[&_input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file])]:border-[#64748B]',
        '[&_input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file])]:border-b-[4px]',
        '[&_input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file])]:border-b-[#1E293B]',
        '[&_input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file])]:rounded-xl',
        '[&_input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file])]:shadow-[inset_0_2px_4px_rgba(15,23,42,0.07),0_3px_0_rgba(15,23,42,0.08)]',
        '[&_input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file])]:placeholder:text-[#475569]',
        '[&_input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file])]:placeholder:font-bold',
        '[&_input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):focus]:border-[#2563EB]',
        '[&_input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):focus]:border-b-[#1E3A8A]',
        '[&_input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):focus]:ring-2',
        '[&_input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):focus]:ring-[#93C5FD]/60',
        // Bold 3D Textareas
        '[&_textarea]:bg-white [&_textarea]:text-[#0F172A] [&_textarea]:font-extrabold [&_textarea]:text-[13.5px]',
        '[&_textarea]:border-2 [&_textarea]:border-[#64748B] [&_textarea]:border-b-[4px] [&_textarea]:border-b-[#1E293B] [&_textarea]:rounded-xl',
        '[&_textarea]:shadow-[inset_0_2px_4px_rgba(15,23,42,0.07),0_3px_0_rgba(15,23,42,0.08)]',
        '[&_textarea]:placeholder:text-[#475569] [&_textarea]:placeholder:font-bold',
        '[&_textarea:focus]:border-[#2563EB] [&_textarea:focus]:border-b-[#1E3A8A] [&_textarea:focus]:ring-2 [&_textarea:focus]:ring-[#93C5FD]/60',
        // Bold 3D Select Dropdowns
        '[&_button[role=combobox]]:min-h-[42px] [&_button[role=combobox]]:bg-white [&_button[role=combobox]]:text-[#0F172A] [&_button[role=combobox]]:font-extrabold [&_button[role=combobox]]:text-[13.5px]',
        '[&_button[role=combobox]]:border-2 [&_button[role=combobox]]:border-[#64748B] [&_button[role=combobox]]:border-b-[4px] [&_button[role=combobox]]:border-b-[#1E293B] [&_button[role=combobox]]:rounded-xl',
        '[&_button[role=combobox]]:shadow-[0_3px_0_rgba(15,23,42,0.1)]',
        // Crisp Bold Typography Across Every Feature & Child Component
        '[&_label]:text-[#0F172A] [&_label]:font-black [&_label]:tracking-[0.03em]',
        '[&_h1]:font-black [&_h2]:font-black [&_h3]:font-black [&_h4]:font-black',
        '[&_p]:font-bold [&_span]:font-bold [&_a]:font-extrabold [&_li]:font-bold [&_button]:font-black',
        '[&_.text-slate-400]:text-slate-800 [&_.text-slate-400]:font-bold',
        '[&_.text-slate-500]:text-slate-900 [&_.text-slate-500]:font-bold',
        '[&_.text-slate-600]:text-slate-900 [&_.text-slate-600]:font-bold',
        // Elevated Bold 3D Box Look on Every Separate Feature Card
        '[&_section]:rounded-[26px] [&_section]:border-[3px] [&_section]:border-b-[10px] [&_section]:shadow-[0_10px_0_rgba(15,23,42,0.18),0_22px_38px_rgba(15,23,42,0.15),inset_0_2px_0_rgba(255,255,255,0.95)]'
      )}
    >
      <div className="max-w-6xl mx-auto px-3 sm:px-5 lg:px-6 py-4 sm:py-6 space-y-6 sm:space-y-8">
        {/* TOP PAGE HEADER BAR (3D HIT LOOK) */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-b from-white via-[#F4F8FF] to-[#E2EEFF] border-[3px] border-[#1E3A8A] border-b-[8px] border-b-[#0F172A] rounded-[26px] p-4 sm:p-5 shadow-[0_8px_0_#94A3B8,0_18px_32px_rgba(15,23,42,0.18),inset_0_2px_0_rgba(255,255,255,0.95)]">
          <div className="flex items-center gap-3.5 min-w-0">
            <button
              type="button"
              onClick={() => setHomeScreen('Home')}
              className="h-12 w-12 rounded-2xl border-[3px] border-[#1E293B] border-b-[6px] border-b-[#0F172A] bg-gradient-to-b from-white to-[#E2E8F0] hover:from-[#FEF9C3] hover:to-[#FDE047] flex items-center justify-center transition-all active:translate-y-0.5 active:border-b-2 shadow-[0_4px_10px_rgba(15,23,42,0.14)] shrink-0"
              title="Back to Overview"
            >
              <ArrowLeft className="h-5 w-5 text-slate-950 stroke-[3]" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl sm:text-3xl font-black tracking-tight uppercase text-[#0F172A] leading-none">
                  BUSINESS PROFILE
                </h1>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border-2 border-b-[4px] border-[#065F46] bg-gradient-to-b from-[#A7F3D0] to-[#34D399] text-xs font-black uppercase tracking-wider text-[#064E3B] shadow-sm">
                  <BadgeCheck className="h-4 w-4 stroke-[2.8]" /> {profileCompletion}% READY
                </span>
              </div>
              <p className="text-xs sm:text-sm font-extrabold text-[#1E293B] mt-1.5 leading-snug">
                Configure branding, Agent Refer ID sync, KYC, payouts, multi-store hubs, online radar &amp; invoice design.
              </p>
            </div>
          </div>

          {/* Verified Merchant 3D Pill Card */}
          <div className="flex items-center gap-3 bg-gradient-to-b from-white to-[#E8F0FE] border-[3px] border-[#1E3A8A] border-b-[6px] border-b-[#0F172A] rounded-2xl px-3.5 py-2.5 self-start md:self-auto shadow-[0_4px_12px_rgba(30,58,138,0.14)] max-w-full">
            <div
              className={cn(
                'h-14 w-16 sm:h-16 sm:w-20 rounded-xl border-2 border-[#1E3A8A] overflow-hidden bg-white shrink-0 flex items-center justify-center shadow-[0_2px_0_#1E3A8A]',
                vendorBrand.imageSrc ? 'p-1' : 'p-0'
              )}
            >
              <VendorLogoMark brand={vendorBrand} initialsClassName="text-lg sm:text-xl" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-black text-[#0F172A] uppercase truncate max-w-[175px]">
                {vendorBrand.name}
              </p>
              <p className="text-xs font-black text-[#1E3A8A] uppercase tracking-wider">
                ID: #{merchantIdShort}
              </p>
            </div>
            <span className="h-3.5 w-3.5 rounded-full bg-emerald-500 ring-4 ring-emerald-200 shrink-0" title="Merchant Active" />
          </div>
        </div>

        {/* ============================================================
            B. VISUAL BRANDING (BLUE 3D HIT LOOK)
        ============================================================ */}
        <section className="bg-gradient-to-b from-white via-[#F9FCFF] to-[#EFF6FF] border-[3px] border-[#60A5FA] border-b-[10px] border-b-[#1D4ED8] rounded-[26px] shadow-[0_10px_24px_rgba(37,99,235,0.12)] overflow-hidden">
          <div className="bg-[#2563eb] text-white px-4 sm:px-5 py-3 border-b-[3px] border-[#0F172A] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Palette className="h-5 w-5" />
              <div>
                <h2 className="text-base sm:text-lg font-black uppercase tracking-wide leading-tight">
                  Visual Branding
                </h2>
                <p className="text-xs sm:text-[13px] text-blue-100 font-bold">
                  Storefront cover banner, business logo, alignment & live brand header preview
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-white/15 border border-white/30 text-xs font-black uppercase">
              LIVE PREVIEW
            </span>
          </div>

          <div className="p-4 sm:p-5 space-y-5">
            {/* Hidden file inputs */}
            <input
              ref={bannerInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleImageUpload(e, 'banner', 'Cover Banner', 1200)}
            />
            <input
              ref={logoInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleImageUpload(e, 'logo', 'Business Logo', 512)}
            />

            {/* Live Storefront Banner + Avatar Preview */}
            <div className="border-2 border-black rounded-2xl overflow-hidden bg-slate-100">
              <div className="relative h-40 sm:h-52 w-full bg-gradient-to-r from-blue-700 via-indigo-700 to-slate-900">
                {localDetails.banner ? (
                  <img
                    src={localDetails.banner}
                    alt="Business Cover Banner"
                    className={cn('h-full w-full object-cover transition-all', bannerObjectPos)}
                  />
                ) : (
                  <div className="h-full w-full flex flex-col items-center justify-center text-white/80 p-4 text-center">
                    <ImageIcon className="h-8 w-8 mb-1.5 opacity-80" />
                    <p className="text-xs font-black uppercase tracking-wider">Upload Storefront Cover Banner</p>
                    <p className="text-xs sm:text-[13px] opacity-80">Recommended 1200 × 400 px</p>
                  </div>
                )}

                {/* Banner quick action buttons */}
                <div className="absolute top-3 right-3 flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => bannerInputRef.current?.click()}
                    className="h-8 px-3 rounded-lg border-2 border-black bg-white hover:bg-yellow-300 text-black font-black text-xs sm:text-[13px] uppercase shadow-[2px_2px_0px_#000]"
                  >
                    <Upload className="h-3.5 w-3.5 mr-1.5" />
                    {localDetails.banner ? 'Replace Banner' : 'Upload Banner'}
                  </Button>
                  {localDetails.banner && (
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      onClick={() => updateField('banner', '')}
                      className="h-8 w-8 p-0 rounded-lg border-2 border-black shadow-[2px_2px_0px_#000]"
                      title="Remove Banner"
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>

                {/* Banner Position Controls */}
                <div className="absolute bottom-3 right-3 flex items-center gap-1 bg-black/75 backdrop-blur-sm p-1 rounded-lg border border-white/25">
                  {(['top', 'center', 'bottom'] as const).map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => updateField('bannerPosition', pos)}
                      className={cn(
                        'px-2 py-0.5 rounded text-xs font-black uppercase transition-colors',
                        localDetails.bannerPosition === pos
                          ? 'bg-yellow-400 text-black'
                          : 'text-white/80 hover:text-white'
                      )}
                    >
                      {pos}
                    </button>
                  ))}
                </div>
              </div>

              {/* Brand Identity Strip */}
              <div className="bg-white px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t-2 border-black">
                <div className="flex items-center gap-3.5">
                  <div className="relative -mt-10 sm:-mt-12 h-20 w-20 sm:h-24 sm:w-24 rounded-2xl border-[3px] border-[#0F172A] border-b-[6px] bg-white overflow-hidden shadow-[0_6px_14px_rgba(15,23,42,0.2)] shrink-0">
                    <VendorLogoMark brand={vendorBrand} imgClassName="object-cover" initialsClassName="text-2xl sm:text-3xl" />
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      className="absolute bottom-1 right-1 h-7 w-7 rounded-lg bg-blue-600 hover:bg-blue-700 text-white border-2 border-white flex items-center justify-center shadow-md"
                      title="Change Logo"
                    >
                      <Camera className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base sm:text-lg font-black text-black truncate">
                      {localDetails.name || 'Your Business Display Name'}
                    </h3>
                    <p className="text-xs font-extrabold text-slate-500 truncate">
                      {localDetails.tagline || localDetails.category || 'Verified Business Storefront'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => logoInputRef.current?.click()}
                    className="h-9 px-3 rounded-xl border-2 border-black bg-blue-600 hover:bg-blue-700 text-white font-black text-xs uppercase"
                  >
                    <Upload className="h-3.5 w-3.5 mr-1.5" /> Upload Logo
                  </Button>
                  {localDetails.logo && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => updateField('logo', '')}
                      className="h-9 px-3 rounded-xl border-2 border-black font-black text-xs uppercase"
                    >
                      Reset
                    </Button>
                  )}
                </div>
              </div>
            </div>

            {/* Tagline quick input */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">Brand Tagline / Subtitle</Label>
                <Input
                  value={localDetails.tagline || ''}
                  onChange={(e) => updateField('tagline', e.target.value)}
                  placeholder="e.g. Premium Quality Products & Fast Service"
                  className="mt-1.5 h-11 border-2 border-[#CBD5E1] border-b-[4px] border-b-[#94A3B8] focus:border-blue-600 rounded-xl text-sm font-extrabold bg-white"
                />
              </div>
              <div>
                <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">Owner / Authorized Person Name</Label>
                <Input
                  value={localDetails.ownerName || ''}
                  onChange={(e) => updateField('ownerName', e.target.value)}
                  placeholder="Full Name"
                  className="mt-1.5 h-11 border-2 border-[#CBD5E1] border-b-[4px] border-b-[#94A3B8] focus:border-blue-600 rounded-xl text-sm font-extrabold bg-white"
                />
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================
            C. BUSINESS CORE (ORANGE) + D. IDENTITY & KYC (GREEN)
        ============================================================ */}
        <div className="space-y-6 sm:space-y-8">
          {/* C. BUSINESS CORE (ORANGE 3D BOX) */}
          <section className="bg-gradient-to-b from-white via-[#FFF9F2] to-[#FFEDD5] border-[3px] border-[#FB923C] border-b-[10px] border-b-[#C2410C] rounded-[26px] shadow-[0_10px_0_rgba(194,65,12,0.18),0_22px_36px_rgba(234,88,12,0.14)] overflow-hidden flex flex-col">
            <div className="bg-[#f97316] text-white px-4 sm:px-5 py-3 border-b-[3px] border-[#0F172A] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Building2 className="h-5 w-5" />
                <div>
                  <h2 className="text-base sm:text-lg font-black uppercase tracking-wide leading-tight">
                    Business Core
                  </h2>
                  <p className="text-xs sm:text-[13px] text-orange-100 font-bold">
                    Primary business identity, contact info, registration & agent referral sync
                  </p>
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-5 space-y-4 flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">Business Display Name *</Label>
                  <Input
                    value={localDetails.name || ''}
                    onChange={(e) => updateField('name', e.target.value)}
                    placeholder="Enter Business Name"
                    className="mt-1.5 h-11 border-2 border-[#CBD5E1] border-b-[4px] border-b-[#94A3B8] focus:border-blue-600 rounded-xl text-sm font-black bg-white"
                  />
                </div>
                <div>
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">Business Registration / GST No.</Label>
                  <Input
                    value={localDetails.registrationNumber || ''}
                    onChange={(e) => updateField('registrationNumber', e.target.value.toUpperCase())}
                    placeholder="GSTIN / CIN / Udyam No."
                    className="mt-1.5 h-11 border-2 border-[#CBD5E1] border-b-[4px] border-b-[#94A3B8] focus:border-blue-600 rounded-xl text-sm font-extrabold bg-white"
                  />
                </div>
                <div>
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">Contact Number *</Label>
                  <Input
                    value={localDetails.phone || ''}
                    onChange={(e) => updateField('phone', e.target.value)}
                    placeholder="+91 98765 43210"
                    className="mt-1.5 h-11 border-2 border-[#CBD5E1] border-b-[4px] border-b-[#94A3B8] focus:border-blue-600 rounded-xl text-sm font-extrabold bg-white"
                  />
                </div>
                <div>
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">Business Email</Label>
                  <Input
                    type="email"
                    value={localDetails.email || ''}
                    onChange={(e) => updateField('email', e.target.value)}
                    placeholder="business@domain.com"
                    className="mt-1.5 h-11 border-2 border-[#CBD5E1] border-b-[4px] border-b-[#94A3B8] focus:border-blue-600 rounded-xl text-sm font-extrabold bg-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">Business Category</Label>
                  <Select
                    value={localDetails.category || 'Retail & General Store'}
                    onValueChange={(v) => updateField('category', v)}
                  >
                    <SelectTrigger className="mt-1.5 h-11 border-2 border-[#CBD5E1] border-b-[4px] border-b-[#94A3B8] focus:border-blue-600 rounded-xl text-sm font-extrabold bg-white bg-white">
                      <SelectValue placeholder="Select Category" />
                    </SelectTrigger>
                    <SelectContent>
                      {BUSINESS_CATEGORIES.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {cat}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="sm:col-span-2">
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">Main Branch / Head Office Address</Label>
                  <Textarea
                    rows={2}
                    value={localDetails.address || ''}
                    onChange={(e) => updateField('address', e.target.value)}
                    placeholder="Shop/Building No., Road, Landmark, City, Pincode..."
                    className="mt-1 border-2 border-slate-300 focus:border-black rounded-xl text-sm font-bold bg-white"
                  />
                </div>
                <div className="sm:col-span-2 p-3 rounded-xl border-2 border-purple-300 bg-purple-50/70">
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-purple-800 flex items-center gap-1.5">
                    <Link2 className="h-3.5 w-3.5 text-purple-600" /> Referral ID (Who Invited You?)
                  </Label>
                  <Input
                    value={localDetails.referralId || ''}
                    onChange={(e) => updateField('referralId', e.target.value.toUpperCase())}
                    placeholder="ENTER AGENT/REFERRAL ID"
                    className="mt-1.5 h-10 border-2 border-purple-300 focus:border-purple-600 rounded-xl text-sm font-black uppercase tracking-wider bg-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">Business Description</Label>
                  <Textarea
                    rows={3}
                    value={localDetails.description || ''}
                    onChange={(e) => updateField('description', e.target.value)}
                    placeholder="Describe your products, services, specialties, and customer promise..."
                    className="mt-1 border-2 border-slate-300 focus:border-black rounded-xl text-sm font-bold"
                  />
                </div>
              </div>

              {/* Agent Refer ID Sync moved to dedicated top section above */}

              {/* YouTube Video Ad Integration */}
              <div className="pt-4 border-t border-slate-200 space-y-3">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-red-600 text-white flex items-center justify-center shrink-0">
                    <Youtube className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-black uppercase text-slate-800">YouTube Video Advertisement</h3>
                    <p className="text-xs text-slate-500">Showcase your promotional YouTube video on your My Live Shop / Catalogue</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs font-black uppercase text-slate-700">YouTube Video Title</Label>
                    <Input
                      value={localDetails.youtubeVideoTitle || ''}
                      onChange={(e) => updateField('youtubeVideoTitle', e.target.value)}
                      placeholder="e.g. Grand Festive Collection 2026"
                      className="mt-1 h-9 border-2 border-slate-300 rounded-xl text-xs font-extrabold bg-white"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-black uppercase text-slate-700">YouTube Video URL / Embed Link</Label>
                    <Input
                      value={localDetails.youtubeVideoUrl || ''}
                      onChange={(e) => updateField('youtubeVideoUrl', e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=..."
                      className="mt-1 h-9 border-2 border-slate-300 rounded-xl text-xs font-extrabold bg-white"
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* D. IDENTITY & KYC (EMERALD 3D BOX) */}
          <section className="bg-gradient-to-b from-white via-[#F4FDF9] to-[#D1FAE5] border-[3px] border-[#34D399] border-b-[10px] border-b-[#047857] rounded-[26px] shadow-[0_10px_0_rgba(4,120,87,0.18),0_22px_36px_rgba(5,150,105,0.14)] overflow-hidden flex flex-col">
            <div className="bg-[#059669] text-white px-4 sm:px-5 py-3 border-b-[3px] border-[#0F172A] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-5 w-5" />
                <div>
                  <h2 className="text-base sm:text-lg font-black uppercase tracking-wide leading-tight">
                    Identity & KYC
                  </h2>
                  <p className="text-xs sm:text-[13px] text-emerald-100 font-bold">
                    Merchant verification & compliance vault
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 bg-black/20 px-2.5 py-1 rounded-lg border border-white/25">
                <span className="text-xs font-black uppercase">ENABLE FORM</span>
                <Switch
                  checked={Boolean(localDetails.kyc?.enabled)}
                  onCheckedChange={(v) => updateField('kyc.enabled', v)}
                />
              </div>
            </div>

            <div className="p-4 sm:p-5 space-y-4 flex-1 flex flex-col justify-between">
              <div className="space-y-4">
                {/* Verification Status Banner */}
                <div className="flex items-center justify-between p-3 rounded-xl border-2 border-black bg-slate-50">
                  <div>
                    <p className="text-xs font-black uppercase text-slate-500">Verification Status</p>
                    <p className="text-xs font-bold text-slate-800 mt-0.5">
                      {kycStatus === 'APPROVED'
                        ? 'Your business identity is verified.'
                        : kycStatus === 'PENDING'
                        ? 'Submitted for admin review.'
                        : kycStatus === 'REJECTED'
                        ? localDetails.kyc?.remarks || 'Please re-upload valid documents.'
                        : 'Upload Aadhaar, PAN, or GST proof to verify.'}
                    </p>
                  </div>
                  <span className={cn('px-2.5 py-1 rounded-lg border font-black text-xs uppercase shrink-0', kycBadgeClasses)}>
                    {kycStatus}
                  </span>
                </div>

                {localDetails.kyc?.enabled ? (
                  <div className="space-y-3.5">
                    <div>
                      <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">Document Type</Label>
                      <Select
                        value={localDetails.kyc?.documentType || 'Aadhaar Card'}
                        onValueChange={(v) => updateField('kyc.documentType', v)}
                      >
                        <SelectTrigger className="mt-1.5 h-11 border-2 border-[#CBD5E1] border-b-[4px] border-b-[#94A3B8] focus:border-blue-600 rounded-xl text-sm font-extrabold bg-white bg-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {KYC_DOCUMENT_TYPES.map((dt) => (
                            <SelectItem key={dt} value={dt}>
                              {dt}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">
                        {localDetails.kyc?.documentType || 'Document'} Number
                      </Label>
                      <Input
                        value={localDetails.kyc?.documentNumber || ''}
                        onChange={(e) => updateField('kyc.documentNumber', e.target.value.toUpperCase())}
                        placeholder="Enter ID / Registration Number"
                        className="mt-1.5 h-11 border-2 border-[#CBD5E1] border-b-[4px] border-b-[#94A3B8] focus:border-blue-600 rounded-xl text-sm font-black bg-white tracking-wider"
                      />
                    </div>

                    <div>
                      <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">Document Photo Upload</Label>
                      <input
                        ref={kycInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleImageUpload(e, 'kyc.documentImage', 'KYC Document', 900)}
                      />

                      {localDetails.kyc?.documentImage ? (
                        <div className="mt-1.5 relative border-2 border-black rounded-xl overflow-hidden bg-slate-100">
                          <img
                            src={localDetails.kyc.documentImage}
                            alt="Uploaded KYC Document"
                            className="w-full h-36 object-cover"
                          />
                          <div className="absolute top-2 right-2 flex gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => kycInputRef.current?.click()}
                              className="h-7 px-2.5 rounded-lg border border-black bg-white text-black font-black text-xs uppercase"
                            >
                              Replace
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              onClick={() => updateField('kyc.documentImage', '')}
                              className="h-7 w-7 p-0 rounded-lg border border-black"
                            >
                              <X className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => kycInputRef.current?.click()}
                          className="mt-1.5 w-full h-28 border-2 border-dashed border-emerald-600 rounded-xl bg-emerald-50/60 hover:bg-emerald-50 flex flex-col items-center justify-center gap-1 text-emerald-900 transition-colors"
                        >
                          <Upload className="h-5 w-5" />
                          <span className="text-xs font-black uppercase">Upload ID Proof Image</span>
                          <span className="text-xs text-emerald-700 font-bold">PNG or JPG — securely encrypted in your account</span>
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl border border-dashed border-slate-300 text-center text-xs font-extrabold text-slate-500">
                    KYC form is disabled. Toggle &quot;ENABLE FORM&quot; above to submit merchant identity documents.
                  </div>
                )}
              </div>

              <p className="text-xs sm:text-[13px] text-slate-500 font-bold pt-3 border-t border-slate-200 flex items-start gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                Stored privately in your verified merchant record for admin verification and payout compliance.
              </p>
            </div>
          </section>
        </div>

        {/* ============================================================
            A2. AGENT REFER ID & EXTERNAL WEBSITE SYNC (DEDICATED 3D SECTION)
        ============================================================ */}
        <section className="bg-gradient-to-b from-white via-[#F9FAFF] to-[#EEF2FF] border-[3px] border-[#818CF8] border-b-[10px] border-b-[#3730A3] rounded-[26px] shadow-[0_10px_24px_rgba(79,70,229,0.14)] overflow-hidden">
          <div className="bg-gradient-to-r from-[#4F46E5] via-[#6366F1] to-[#4338CA] text-white px-5 py-4 border-b-[3px] border-[#3730A3] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-white/15 border-2 border-white/40 flex items-center justify-center shrink-0">
                <Link2 className="h-6 w-6 text-white stroke-[2.5]" />
              </div>
              <div>
                <h2 className="text-base sm:text-xl font-black uppercase tracking-wide leading-tight">
                  Agent Refer ID &amp; External Website Sync
                </h2>
                <p className="text-xs sm:text-sm text-indigo-100 font-extrabold mt-0.5">
                  Agent apna Refer ID add karein — is vendor ka full profile live dusre website par sync hoga
                </p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-xl bg-white/20 border-2 border-white/40 text-xs font-black uppercase tracking-wider">
              LIVE API BRIDGE
            </span>
          </div>
          <div className="p-5 sm:p-6">
            <VendorReferralSyncCard localDetails={localDetails} />
          </div>
        </section>

        {/* ============================================================
            A3. VENDOR GOOGLE SEO, NEAR-ME TAGS & SEARCH VISIBILITY (3D SECTION)
        ============================================================ */}
        <section className="bg-gradient-to-b from-white via-[#F6FEFA] to-[#ECFDF5] border-[3px] border-[#34D399] border-b-[10px] border-b-[#047857] rounded-[26px] shadow-[0_10px_24px_rgba(5,150,105,0.14)] overflow-hidden">
          <div className="bg-gradient-to-r from-[#059669] via-[#10B981] to-[#0284C7] text-white px-5 py-4 border-b-[3px] border-[#065F46] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-white/15 border-2 border-white/40 flex items-center justify-center shrink-0">
                <Globe className="h-6 w-6 text-white stroke-[2.5]" />
              </div>
              <div>
                <h2 className="text-base sm:text-xl font-black uppercase tracking-wide leading-tight">
                  Vendor Google SEO &amp; Near-Me Tags Booster
                </h2>
                <p className="text-xs sm:text-sm text-emerald-50 font-extrabold mt-0.5">
                  Google par Business Name &amp; Near-Me search me turant dikhe — Google ke SEO tags automatic import karein
                </p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-xl bg-white/20 border-2 border-white/40 text-xs font-black uppercase tracking-wider">
              GOOGLE LOCAL SEO
            </span>
          </div>
          <div className="p-5 sm:p-6">
            <VendorSeoManager
              localDetails={localDetails}
              onPatchDetails={(patch) =>
                setLocalDetails((prev: any) => ({
                  ...prev,
                  ...patch,
                }))
              }
            />
          </div>
        </section>

        {/* ============================================================
            E. PAYOUT & FEE ENGINE (PURPLE HEADER)
        ============================================================ */}
        <section className="bg-gradient-to-b from-white via-[#F7F6FF] to-[#E0E7FF] border-[3px] border-[#818CF8] border-b-[10px] border-b-[#3730A3] rounded-[26px] shadow-[0_10px_0_rgba(55,48,163,0.18),0_22px_36px_rgba(79,70,229,0.14)] overflow-hidden">
          <div className="bg-[#4f46e5] text-white px-4 sm:px-5 py-3.5 border-b-[3px] border-[#0F172A] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Landmark className="h-5 w-5" />
              <div>
                <h2 className="text-base sm:text-lg font-black uppercase tracking-wide leading-tight">
                  Payout & Fee Engine
                </h2>
                <p className="text-xs sm:text-[13px] text-indigo-100 font-bold">
                  Bank settlement account, UPI ID, payment proof & connected wallet overview
                </p>
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => setHomeScreen('My Wallet')}
              className="h-8 px-3 rounded-lg border-2 border-black bg-[#facc15] hover:bg-yellow-300 text-black font-black text-xs sm:text-[13px] uppercase shadow-[2px_2px_0px_#000]"
            >
              <Wallet className="h-3.5 w-3.5 mr-1.5" /> Open My Wallet
            </Button>
          </div>

          <div className="p-4 sm:p-5 space-y-5">
            {/* Connected Wallet & Settlement Summary Cards (NO duplicate wallet — wired to existing walletBalance & invoices) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-4 rounded-2xl border-[3px] border-[#A5B4FC] border-b-[6px] border-b-[#4F46E5] bg-gradient-to-b from-white to-[#EEF2FF] shadow-sm">
                <p className="text-xs font-black uppercase text-indigo-700">Available Wallet Balance</p>
                <p className="text-xl font-black text-black mt-0.5">{formatInr(walletBalance)}</p>
                <p className="text-xs sm:text-[13px] text-indigo-800/80 font-bold mt-0.5">Synced with My Wallet</p>
              </div>
              <div className="p-4 rounded-2xl border-[3px] border-[#FCD34D] border-b-[6px] border-b-[#D97706] bg-gradient-to-b from-white to-[#FFFBEB] shadow-sm">
                <p className="text-xs font-black uppercase text-amber-800">Pending Collections</p>
                <p className="text-xl font-black text-black mt-0.5">{formatInr(pendingPayouts)}</p>
                <p className="text-xs sm:text-[13px] text-amber-900/80 font-bold mt-0.5">From unpaid invoices</p>
              </div>
              <div className="p-4 rounded-2xl border-[3px] border-[#6EE7B7] border-b-[6px] border-b-[#059669] bg-gradient-to-b from-white to-[#ECFDF5] shadow-sm">
                <p className="text-xs font-black uppercase text-emerald-800">Payout Account Status</p>
                <p className="text-xl font-black text-black mt-0.5">
                  {localDetails.payout?.payoutStatus || 'UNVERIFIED'}
                </p>
                <p className="text-xs sm:text-[13px] text-emerald-900/80 font-bold mt-0.5">
                  {localDetails.payout?.upiId ? `UPI: ${localDetails.payout.upiId}` : 'Add bank or UPI below'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Bank & UPI Fields */}
              <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">Bank Name</Label>
                  <Input
                    value={localDetails.payout?.bankName || ''}
                    onChange={(e) => updateField('payout.bankName', e.target.value)}
                    placeholder="e.g. State Bank of India, HDFC"
                    className="mt-1.5 h-11 border-2 border-[#CBD5E1] border-b-[4px] border-b-[#94A3B8] focus:border-blue-600 rounded-xl text-sm font-extrabold bg-white"
                  />
                </div>
                <div>
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">Account Holder Name</Label>
                  <Input
                    value={localDetails.payout?.accountHolderName || ''}
                    onChange={(e) => updateField('payout.accountHolderName', e.target.value)}
                    placeholder="Name as on Bank Passbook"
                    className="mt-1.5 h-11 border-2 border-[#CBD5E1] border-b-[4px] border-b-[#94A3B8] focus:border-blue-600 rounded-xl text-sm font-extrabold bg-white"
                  />
                </div>
                <div>
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">Account Number</Label>
                  <Input
                    value={localDetails.payout?.accountNumber || ''}
                    onChange={(e) => updateField('payout.accountNumber', e.target.value)}
                    placeholder="Enter Bank Account Number"
                    className="mt-1.5 h-11 border-2 border-[#CBD5E1] border-b-[4px] border-b-[#94A3B8] focus:border-blue-600 rounded-xl text-sm font-black bg-white tracking-wide"
                  />
                </div>
                <div>
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">IFSC Code</Label>
                  <Input
                    value={localDetails.payout?.ifscCode || ''}
                    onChange={(e) => updateField('payout.ifscCode', e.target.value.toUpperCase())}
                    placeholder="e.g. SBIN0001234"
                    className="mt-1.5 h-11 border-2 border-[#CBD5E1] border-b-[4px] border-b-[#94A3B8] focus:border-blue-600 rounded-xl text-sm font-black bg-white uppercase tracking-wider"
                  />
                </div>
                <div>
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">UPI ID (Auto-syncs to Bills)</Label>
                  <Input
                    value={localDetails.payout?.upiId || ''}
                    onChange={(e) => updateField('payout.upiId', e.target.value)}
                    placeholder="merchant@okicici"
                    className="mt-1.5 h-11 border-2 border-[#CBD5E1] border-b-[4px] border-b-[#94A3B8] focus:border-blue-600 rounded-xl text-sm font-black bg-white"
                  />
                </div>
                <div>
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">Consultation / Booking Fee (₹)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={localDetails.payout?.consultationFee ?? 0}
                    onChange={(e) => updateField('payout.consultationFee', Number(e.target.value) || 0)}
                    placeholder="0"
                    className="mt-1.5 h-11 border-2 border-[#CBD5E1] border-b-[4px] border-b-[#94A3B8] focus:border-blue-600 rounded-xl text-sm font-black bg-white"
                  />
                </div>
                <div className="sm:col-span-2 p-3 rounded-xl border-2 border-emerald-300 bg-emerald-50/80">
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-emerald-800">Commission / Fee (₹)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={localDetails.payout?.commissionFee ?? 0}
                    onChange={(e) => updateField('payout.commissionFee', Number(e.target.value) || 0)}
                    placeholder="0"
                    className="mt-1.5 h-10 border-2 border-emerald-300 focus:border-emerald-600 rounded-xl text-sm font-black bg-white"
                  />
                </div>
              </div>

              {/* Bank Proof / Payment QR Upload */}
              <div className="lg:col-span-4 flex flex-col justify-between p-3.5 rounded-xl border-2 border-black bg-slate-50 space-y-3">
                <div>
                  <p className="text-xs font-black uppercase text-black flex items-center gap-1.5">
                    <CreditCard className="h-4 w-4 text-indigo-600" /> Bank Proof / Payment QR
                  </p>
                  <p className="text-xs sm:text-[13px] text-slate-600 mt-0.5">
                    Upload cancelled cheque, passbook photo, or merchant UPI QR code.
                  </p>
                </div>

                <input
                  ref={bankProofInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleImageUpload(e, 'payout.bankProofImage', 'Bank Proof / QR', 800)}
                />

                {localDetails.payout?.bankProofImage ? (
                  <div className="relative border-2 border-black rounded-xl overflow-hidden bg-white">
                    <img
                      src={localDetails.payout.bankProofImage}
                      alt="Bank Proof"
                      className="w-full h-32 object-contain bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => updateField('payout.bankProofImage', '')}
                      className="absolute top-1.5 right-1.5 h-6 w-6 rounded-md bg-red-600 text-white border border-black flex items-center justify-center"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="h-24 rounded-xl border-2 border-dashed border-slate-300 flex items-center justify-center text-xs sm:text-[13px] font-bold text-slate-400">
                    No bank proof uploaded yet
                  </div>
                )}

                <Button
                  type="button"
                  onClick={() => bankProofInputRef.current?.click()}
                  className="w-full h-10 rounded-xl border-2 border-black bg-[#facc15] hover:bg-yellow-300 text-black font-black text-xs uppercase shadow-[2px_2px_0px_#000]"
                >
                  <Upload className="h-4 w-4 mr-1.5" />
                  {localDetails.payout?.bankProofImage ? 'Replace Bank Proof' : 'Upload Bank Proof'}
                </Button>
              </div>
            </div>

            {/* Recent Transaction History Snapshot */}
            {recentTransactions.length > 0 && (
              <div className="border-t border-slate-200 pt-3">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs sm:text-[13px] font-black uppercase text-slate-600">Recent Billing Transactions</p>
                  <button
                    type="button"
                    onClick={() => setHomeScreen('Finance')}
                    className="text-xs sm:text-[13px] font-black text-indigo-700 hover:underline uppercase"
                  >
                    View Full Ledger →
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {recentTransactions.map((tx) => (
                    <div key={tx.id} className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-black truncate">{tx.title}</p>
                        <p className="text-xs font-extrabold text-slate-500">{tx.status}</p>
                      </div>
                      <span className="text-xs font-black text-emerald-700 shrink-0 ml-2">{formatInr(tx.amount)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* ============================================================
            F. TEAM WORK MODE + G. DEFAULT BILL NOTES  |  H. ONLINE RADAR
        ============================================================ */}
        <div className="space-y-6 sm:space-y-8">
          {/* Stacked Standalone Full-Width Feature Boxes */}
          <div className="space-y-6 sm:space-y-8">
            {/* F. TEAM WORK MODE (TEAL 3D BOX) */}
            <section className="bg-gradient-to-b from-white via-[#F2FDFA] to-[#CCFBF1] border-[3px] border-[#2DD4BF] border-b-[10px] border-b-[#0F766E] rounded-[26px] shadow-[0_10px_0_rgba(15,118,110,0.18),0_22px_36px_rgba(13,148,136,0.14)] overflow-hidden">
              <div className="bg-[#0d9488] text-white px-4 sm:px-5 py-3 border-b-[3px] border-[#0F172A] flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Users className="h-5 w-5" />
                  <div>
                    <h2 className="text-base sm:text-lg font-black uppercase tracking-wide leading-tight">
                      Team Work Mode
                    </h2>
                    <p className="text-xs sm:text-[13px] text-teal-100 font-bold">
                      Staff access & collaborative billing controls
                    </p>
                  </div>
                </div>
                <Switch
                  checked={Boolean(localDetails.teamWorkMode?.enabled)}
                  onCheckedChange={(v) => updateField('teamWorkMode.enabled', v)}
                />
              </div>

              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between p-3 rounded-xl bg-teal-50 border border-teal-300">
                  <div>
                    <p className="text-xs font-black uppercase text-teal-800">Active Team Roster</p>
                    <p className="text-sm font-black text-black">{staffCount} Staff Members Connected</p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setHomeScreen('Staff Management')}
                    className="h-8 px-3 rounded-lg border-2 border-black bg-white hover:bg-teal-100 text-black font-black text-xs sm:text-[13px] uppercase"
                  >
                    Manage Staff
                  </Button>
                </div>

                <div className="space-y-2">
                  {[
                    { key: 'allowStaffBilling', label: 'Allow Staff Billing & Invoices' },
                    { key: 'allowStaffCatalog', label: 'Allow Staff Catalog Updates' },
                    { key: 'trackStaffRevenue', label: 'Track Per-Staff Revenue Contribution' },
                  ].map((perm) => (
                    <div key={perm.key} className="flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 bg-slate-50">
                      <span className="text-xs font-bold text-slate-800">{perm.label}</span>
                      <Switch
                        checked={Boolean(localDetails.teamWorkMode?.[perm.key])}
                        onCheckedChange={(v) => updateField(`teamWorkMode.${perm.key}`, v)}
                        disabled={!localDetails.teamWorkMode?.enabled}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* G. DEFAULT BILL NOTES (CYAN 3D BOX) */}
            <section className="bg-gradient-to-b from-white via-[#F2FCFF] to-[#CFFAFE] border-[3px] border-[#22D3EE] border-b-[10px] border-b-[#0E7490] rounded-[26px] shadow-[0_10px_0_rgba(14,116,144,0.18),0_22px_36px_rgba(6,182,212,0.14)] overflow-hidden">
              <div className="bg-[#0d9488] text-white px-4 sm:px-5 py-3 border-b-[3px] border-[#0F172A] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <FileText className="h-5 w-5" />
                  <div>
                    <h2 className="text-base sm:text-lg font-black uppercase tracking-wide leading-tight">
                      Default Bill Notes
                    </h2>
                    <p className="text-xs sm:text-[13px] text-teal-100 font-bold">
                      Enable this to auto-load custom descriptions / T&amp;C into new bills
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 bg-black/20 px-2.5 py-1 rounded-lg border border-white/25 shrink-0">
                  <span className="text-[11px] font-black uppercase">
                    {localDetails.billSettings?.defaultNotesEnabled !== false ? 'ON' : 'OFF'}
                  </span>
                  <Switch
                    checked={localDetails.billSettings?.defaultNotesEnabled !== false}
                    onCheckedChange={(v) => updateField('billSettings.defaultNotesEnabled', v)}
                  />
                </div>
              </div>

              <div className="p-4 space-y-3">
                <div>
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">Default Invoice Notes</Label>
                  <Textarea
                    rows={2}
                    value={localDetails.billSettings?.defaultNotes || ''}
                    onChange={(e) => updateField('billSettings.defaultNotes', e.target.value)}
                    placeholder="Thank you for your business!"
                    className="mt-1 border-2 border-slate-300 focus:border-black rounded-xl text-xs font-bold"
                  />
                </div>
                <div>
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">Default Terms & Conditions</Label>
                  <Textarea
                    rows={3}
                    value={localDetails.billSettings?.terms || ''}
                    onChange={(e) => updateField('billSettings.terms', e.target.value)}
                    placeholder="1. Goods once sold will not be exchanged..."
                    className="mt-1 border-2 border-slate-300 focus:border-black rounded-xl text-xs font-bold"
                  />
                </div>
                <div>
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">Custom Customer Message</Label>
                  <Input
                    value={localDetails.billSettings?.customerMessage || ''}
                    onChange={(e) => updateField('billSettings.customerMessage', e.target.value)}
                    placeholder="Visit again for loyalty discounts!"
                    className="mt-1.5 h-11 border-2 border-[#CBD5E1] border-b-[4px] border-b-[#94A3B8] focus:border-blue-600 rounded-xl text-sm font-extrabold bg-white"
                  />
                </div>

                <Button
                  type="button"
                  onClick={handleSaveBillNotesOnly}
                  disabled={isSaving}
                  className="w-full h-10 rounded-xl border-2 border-black bg-teal-600 hover:bg-teal-700 text-white font-black text-xs uppercase shadow-[2px_2px_0px_#000]"
                >
                  {isSaving ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : <Save className="h-4 w-4 mr-1.5" />}
                  Save Bill Notes
                </Button>
              </div>
            </section>

            {/* G2. AI AGENT PROFILE, 19 FEATURES, LIVE ACCESS & TRAINING */}
            <SettingsAiAgentCard
              businessName={localDetails.name || ''}
              onOpenAiAgent={() => setHomeScreen('Special Design AI Agent')}
              onOpenAppPage={(page) => setHomeScreen(page)}
            />

            {/* G3. YOUTUBE CHANNEL & VIDEO DATA IMPORT -> LIVE SHOP / MY CATALOGUE */}
            <YouTubeImportCard
              savedPromos={promosList}
              defaultChannelHint={localDetails.socialLinks?.youtube || ''}
              isSaving={isSavingPromo}
              onSavePromos={persistPromosImmediately}
              onOpenLiveShop={() => setHomeScreen('My Catalogue')}
            />
          </div>

          {/* H. ONLINE RADAR (STANDALONE NAVY/BLUE 3D BOX) */}
          <section className="bg-gradient-to-b from-white via-[#F4F8FF] to-[#DBEAFE] border-[3px] border-[#334155] border-b-[10px] border-b-[#0F172A] rounded-[26px] shadow-[0_10px_0_rgba(15,23,42,0.22),0_22px_38px_rgba(15,23,42,0.16)] overflow-hidden flex flex-col">
            <div className="bg-[#0f172a] text-white px-4 sm:px-5 py-3 border-b-[3px] border-[#0F172A] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Radio className="h-5 w-5 text-emerald-400" />
                <div>
                  <h2 className="text-base sm:text-lg font-black uppercase tracking-wide leading-tight">
                    Online Radar
                  </h2>
                  <p className="text-xs sm:text-[13px] text-slate-300 font-bold">
                    Public storefront status, social presence & Instagram video showcase
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 bg-white/10 px-2.5 py-1 rounded-lg border border-white/20">
                <span className={cn('h-2 w-2 rounded-full', localDetails.onlineRadar?.isLive ? 'bg-emerald-400' : 'bg-slate-400')} />
                <span className="text-xs font-black uppercase">
                  {localDetails.onlineRadar?.isLive ? 'LIVE' : 'OFFLINE'}
                </span>
                <Switch
                  checked={Boolean(localDetails.onlineRadar?.isLive)}
                  onCheckedChange={(v) => updateField('onlineRadar.isLive', v)}
                />
              </div>
            </div>

            <div className="p-4 sm:p-5 space-y-4 flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700 flex items-center gap-1">
                    <MessageCircle className="h-3.5 w-3.5 text-emerald-600" /> WhatsApp Business
                  </Label>
                  <Input
                    value={localDetails.onlineRadar?.whatsappNumber || ''}
                    onChange={(e) => updateField('onlineRadar.whatsappNumber', e.target.value)}
                    placeholder="+91 98765 43210"
                    className="mt-1.5 h-11 border-2 border-[#CBD5E1] border-b-[4px] border-b-[#94A3B8] focus:border-blue-600 rounded-xl text-sm font-extrabold bg-white"
                  />
                </div>
                <div>
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700 flex items-center gap-1">
                    <Globe className="h-3.5 w-3.5 text-amber-600" /> Custom Catalogue Domain
                  </Label>
                  <Input
                    value={localDetails.customDomain || ''}
                    onChange={(e) => updateField('customDomain', e.target.value)}
                    placeholder="www.kingtattoo.com"
                    className="mt-1.5 h-11 border-2 border-amber-400 border-b-[4px] border-b-amber-600 focus:border-amber-600 rounded-xl text-sm font-mono font-extrabold bg-amber-50/40"
                  />
                </div>
                <div>
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700 flex items-center gap-1">
                    <Globe className="h-3.5 w-3.5 text-blue-600" /> Website URL
                  </Label>
                  <Input
                    value={localDetails.onlineRadar?.websiteUrl || localDetails.website || ''}
                    onChange={(e) => updateField('onlineRadar.websiteUrl', e.target.value)}
                    placeholder="https://yourstore.com"
                    className="mt-1.5 h-11 border-2 border-[#CBD5E1] border-b-[4px] border-b-[#94A3B8] focus:border-blue-600 rounded-xl text-sm font-extrabold bg-white"
                  />
                </div>
                <div>
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700 flex items-center gap-1">
                    <Facebook className="h-3.5 w-3.5 text-blue-700" /> Facebook Page
                  </Label>
                  <Input
                    value={localDetails.socialLinks?.facebook || ''}
                    onChange={(e) => updateField('socialLinks.facebook', e.target.value)}
                    placeholder="https://facebook.com/yourpage"
                    className="mt-1.5 h-11 border-2 border-[#CBD5E1] border-b-[4px] border-b-[#94A3B8] focus:border-blue-600 rounded-xl text-sm font-extrabold bg-white"
                  />
                </div>
                <div>
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700 flex items-center gap-1">
                    <Instagram className="h-3.5 w-3.5 text-pink-600" /> Instagram
                  </Label>
                  <Input
                    value={localDetails.socialLinks?.instagram || ''}
                    onChange={(e) => updateField('socialLinks.instagram', e.target.value)}
                    placeholder="https://www.instagram.com/yourhandle"
                    className="mt-1.5 h-11 border-2 border-[#CBD5E1] border-b-[4px] border-b-[#94A3B8] focus:border-blue-600 rounded-xl text-sm font-extrabold bg-white"
                  />
                </div>
                <div>
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700 flex items-center gap-1">
                    <Youtube className="h-3.5 w-3.5 text-red-600" /> YouTube Channel
                  </Label>
                  <Input
                    value={localDetails.socialLinks?.youtube || ''}
                    onChange={(e) => updateField('socialLinks.youtube', e.target.value)}
                    placeholder="https://youtube.com/@yourchannel"
                    className="mt-1.5 h-11 border-2 border-[#CBD5E1] border-b-[4px] border-b-[#94A3B8] focus:border-blue-600 rounded-xl text-sm font-extrabold bg-white"
                  />
                </div>
              </div>

              {/* Auto-Publish API Keys (Matching Vendor Profile Design) */}
              <div className="p-3.5 rounded-xl border-2 border-amber-300 bg-amber-50/70 space-y-2.5">
                <p className="text-xs font-black uppercase text-amber-800 flex items-center gap-1.5">
                  <Zap className="h-3.5 w-3.5 text-amber-600" /> Auto-Publish API Keys
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <Label className="text-[11px] font-black uppercase text-slate-600">FB Page ID</Label>
                    <Input
                      value={localDetails.onlineRadar?.fbPageId || ''}
                      onChange={(e) => updateField('onlineRadar.fbPageId', e.target.value)}
                      placeholder="FB Page ID"
                      className="mt-1 h-9 border-2 border-amber-200 focus:border-amber-500 rounded-xl text-xs font-bold bg-white"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] font-black uppercase text-slate-600">Instagram Business ID</Label>
                    <Input
                      value={localDetails.onlineRadar?.instagramAccountId || ''}
                      onChange={(e) => updateField('onlineRadar.instagramAccountId', e.target.value)}
                      placeholder="e.g. 17841400000000000"
                      className="mt-1 h-9 border-2 border-amber-200 focus:border-amber-500 rounded-xl text-xs font-bold bg-white"
                    />
                  </div>
                </div>
                <div>
                  <Label className="text-[11px] font-black uppercase text-slate-600">Auto-Publish Access Token</Label>
                  <div className="relative mt-1">
                    <Input
                      type={showAutoPublishToken ? 'text' : 'password'}
                      value={localDetails.onlineRadar?.autoPublishApiKey || ''}
                      onChange={(e) => updateField('onlineRadar.autoPublishApiKey', e.target.value)}
                      placeholder="Paste Meta / Auto-Publish API token"
                      className="h-9 pr-9 border-2 border-amber-200 focus:border-amber-500 rounded-xl text-xs font-mono font-bold bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAutoPublishToken((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-black"
                      aria-label={showAutoPublishToken ? 'Hide token' : 'Show token'}
                    >
                      {showAutoPublishToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Online Storefront Quick Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border-2 border-black bg-slate-900 text-white">
                <div className="min-w-0">
                  <p className="text-xs font-black uppercase text-emerald-400">Online Storefront Connectivity</p>
                  <p className="text-xs font-bold truncate">
                    {localDetails.name || 'Merchant Store'} • {localDetails.onlineRadar?.isLive ? 'Accepting Online Views & Orders' : 'Storefront Paused'}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setHomeScreen('My Catalogue')}
                  className="h-8 px-3 rounded-lg border border-white/30 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs sm:text-[13px] uppercase"
                >
                  Open My Catalogue <ExternalLink className="h-3 w-3 ml-1" />
                </Button>
              </div>

              {/* Integrated Existing Instagram Video Showcase Settings (10 Latest & 10 Top Videos) */}
              <div className="pt-2 border-t border-slate-200">
                <InstagramProfileSettings
                  localDetails={localDetails}
                  onUpdateField={updateField}
                  onPersisted={(next) => {
                    setLocalDetails(next);
                    setOriginalDetails(JSON.parse(JSON.stringify(next)));
                  }}
                />
              </div>
            </div>
          </section>
        </div>

        {/* LIVE INSTAGRAM VIDEO SLIDERS ON VENDOR BUSINESS PROFILE (RESPECTS VISIBILITY TOGGLE) */}
        <InstagramVideosShowcase location="businessProfile" />

        {/* ARTISTS & TEAM PORTFOLIO + LIVE SHOP PATTI POSITION SETTING */}
        <SettingsArtistsCard
          artists={Array.isArray(localDetails.artists) ? localDetails.artists : []}
          position={
            localDetails.artistStripPosition === 'top' ||
            localDetails.artistStripPosition === 'middle' ||
            localDetails.artistStripPosition === 'bottom'
              ? localDetails.artistStripPosition
              : 'bottom'
          }
          themeConfig={localDetails.artistStripTheme}
          isSaving={isSavingArtists}
          onSave={persistArtistsImmediately}
          onOpenLiveShop={() => setHomeScreen('My Catalogue')}
        />

        {/* SIDEBAR & HOME PAGE / LIVE SHOP WEBSITE FEATURE ON/OFF CONTROL */}
        <SettingsFeatureVisibilityCard
          value={localDetails.featureVisibility}
          isSaving={isSavingVisibility}
          onSave={persistFeatureVisibilityImmediately}
        />

        {/* ============================================================
            I. MULTI-STORE PROTOCOL (YELLOW HEADER)
        ============================================================ */}
        <section className="bg-gradient-to-b from-white via-[#FFFDF2] to-[#FEF3C7] border-[3px] border-[#F59E0B] border-b-[10px] border-b-[#B45309] rounded-[26px] shadow-[0_10px_0_rgba(180,83,9,0.18),0_22px_36px_rgba(245,158,11,0.14)] overflow-hidden">
          <div className="bg-[#facc15] text-black px-4 sm:px-5 py-3.5 border-b-[3px] border-[#0F172A] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Store className="h-5 w-5" />
              <div>
                <h2 className="text-base sm:text-lg font-black uppercase tracking-wide leading-tight">
                  Multi-Store Protocol
                </h2>
                <p className="text-xs sm:text-[13px] text-slate-900/80 font-extrabold">
                  Manage additional branches, regional outlets, and store addresses
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-black text-yellow-300 text-xs font-black uppercase">
              {branches.length} {branches.length === 1 ? 'BRANCH' : 'BRANCHES'}
            </span>
          </div>

          <div className="p-4 sm:p-5 space-y-5">
            {/* Add / Edit Branch Form */}
            <div className="p-4 rounded-xl border-2 border-black bg-yellow-50/60 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black uppercase text-black">
                  {branchForm.id ? 'Edit Branch Location' : 'Add New Branch'}
                </h3>
                {branchForm.id && (
                  <button
                    type="button"
                    onClick={() => setBranchForm({ name: '', phone: '', address: '', mapUrl: '' })}
                    className="text-xs sm:text-[13px] font-black text-red-600 uppercase hover:underline"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">Branch Name *</Label>
                  <Input
                    value={branchForm.name}
                    onChange={(e) => setBranchForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Andheri West Outlet"
                    className="mt-1 h-9 bg-white border-2 border-slate-300 focus:border-black rounded-xl text-xs font-bold"
                  />
                </div>
                <div>
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">Contact Number</Label>
                  <Input
                    value={branchForm.phone}
                    onChange={(e) => setBranchForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="+91 98765 00000"
                    className="mt-1 h-9 bg-white border-2 border-slate-300 focus:border-black rounded-xl text-xs font-extrabold"
                  />
                </div>
                <div>
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">Complete Address *</Label>
                  <Input
                    value={branchForm.address}
                    onChange={(e) => setBranchForm((p) => ({ ...p, address: e.target.value }))}
                    placeholder="Shop No., Street, City, Pin"
                    className="mt-1 h-9 bg-white border-2 border-slate-300 focus:border-black rounded-xl text-xs font-extrabold"
                  />
                </div>
                <div>
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">Google Maps Link</Label>
                  <Input
                    value={branchForm.mapUrl}
                    onChange={(e) => setBranchForm((p) => ({ ...p, mapUrl: e.target.value }))}
                    placeholder="https://maps.google.com/..."
                    className="mt-1 h-9 bg-white border-2 border-slate-300 focus:border-black rounded-xl text-xs font-extrabold"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <Button
                  type="button"
                  onClick={handleSaveBranch}
                  disabled={isSavingBranch}
                  className="h-9 px-4 rounded-xl border-2 border-black bg-black hover:bg-slate-800 text-yellow-300 font-black text-xs uppercase shadow-[2px_2px_0px_#facc15]"
                >
                  {isSavingBranch ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : <Plus className="h-4 w-4 mr-1.5" />}
                  {branchForm.id ? 'Update Branch' : 'Save Branch'}
                </Button>
              </div>
            </div>

            {/* Delete Confirmation Banner (Replaces window.confirm cleanly inside iframe) */}
            {branchToDelete && (
              <div className="p-3.5 rounded-xl border-2 border-red-600 bg-red-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-red-900">
                  <AlertTriangle className="h-5 w-5 text-red-600 shrink-0" />
                  <p className="text-xs font-bold">
                    Delete branch <span className="font-black">&quot;{branchToDelete.name}&quot;</span> permanently?
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setBranchToDelete(null)}
                    className="h-8 px-3 rounded-lg border-2 border-black font-black text-xs sm:text-[13px] uppercase bg-white"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    onClick={handleConfirmDeleteBranch}
                    className="h-8 px-3 rounded-lg border-2 border-black font-black text-xs sm:text-[13px] uppercase"
                  >
                    Confirm Delete
                  </Button>
                </div>
              </div>
            )}

            {/* Active Branches List */}
            {branches.length === 0 ? (
              <div className="p-6 rounded-xl border-2 border-dashed border-slate-300 text-center">
                <Store className="h-7 w-7 text-slate-400 mx-auto mb-1.5" />
                <p className="text-xs font-black uppercase text-slate-600">No Additional Branches Added Yet</p>
                <p className="text-xs sm:text-[13px] text-slate-500 mt-0.5">
                  Add multiple store locations above to sync with your Regional Hub Network.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {branches.map((branch) => (
                  <div
                    key={branch.id}
                    className="p-3.5 rounded-xl border-2 border-black bg-white flex flex-col justify-between gap-3 shadow-[2px_2px_0px_#0f172a]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-sm font-black text-black leading-tight">{branch.name}</h4>
                        <span className="px-2 py-0.5 rounded bg-emerald-100 border border-emerald-700 text-emerald-900 text-xs font-black uppercase shrink-0">
                          {branch.status || 'Active'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 font-bold mt-1.5 flex items-start gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-slate-500 shrink-0 mt-0.5" />
                        <span>{branch.address}</span>
                      </p>
                      {branch.phone && (
                        <p className="text-xs text-slate-700 font-bold mt-1 flex items-center gap-1.5">
                          <Phone className="h-3.5 w-3.5 text-slate-500" />
                          <span>{branch.phone}</span>
                        </p>
                      )}
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                      {branch.mapUrl && /^https?:\/\//i.test(branch.mapUrl.trim()) ? (
                        <a
                          href={branch.mapUrl.trim()}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-black text-blue-700 hover:underline inline-flex items-center gap-1"
                        >
                          Map Pin <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      ) : (
                        <span className="text-xs font-bold text-slate-500">No Map Link</span>
                      )}
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setBranchForm({
                              id: branch.id,
                              name: branch.name,
                              phone: branch.phone,
                              address: branch.address,
                              mapUrl: branch.mapUrl || '',
                            })
                          }
                          className="h-7 w-7 rounded-lg border border-black bg-slate-100 hover:bg-yellow-300 flex items-center justify-center"
                          title="Edit Branch"
                        >
                          <Pencil className="h-3.5 w-3.5 text-black" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setBranchToDelete(branch)}
                          className="h-7 w-7 rounded-lg border border-black bg-red-50 hover:bg-red-500 hover:text-white text-red-700 flex items-center justify-center transition-colors"
                          title="Delete Branch"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* ============================================================
            J. CINEMATIC PROMOS (RED HEADER)
        ============================================================ */}
        <section className="bg-gradient-to-b from-white via-[#FFF5F5] to-[#FEE2E2] border-[3px] border-[#F87171] border-b-[10px] border-b-[#B91C1C] rounded-[26px] shadow-[0_10px_0_rgba(185,28,28,0.18),0_22px_36px_rgba(239,68,68,0.14)] overflow-hidden">
          <div className="bg-[#ef4444] text-white px-4 sm:px-5 py-3.5 border-b-[3px] border-[#0F172A] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Film className="h-5 w-5" />
              <div>
                <h2 className="text-base sm:text-lg font-black uppercase tracking-wide leading-tight">
                  Cinematic Promos (YouTube)
                </h2>
                <p className="text-xs sm:text-[13px] text-red-100 font-bold">
                  Auto-saved &amp; shown in the top video slider on your Live Shop
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-lg bg-white/15 border border-white/30 text-xs font-black uppercase">
                {isSavingPromo ? 'SAVING...' : `${promosList.length} SAVED`}
              </span>
              <button
                type="button"
                onClick={() => setHomeScreen('My Catalogue')}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-black/80 hover:bg-black text-white border border-white/25 text-xs font-black uppercase transition-colors"
              >
                <Store className="h-3.5 w-3.5 text-amber-400" /> View Live Shop
              </button>
            </div>
          </div>

          <div className="p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-4">
                <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">Video Title</Label>
                <Input
                  value={promoTitle}
                  onChange={(e) => setPromoTitle(e.target.value)}
                  placeholder="e.g. Studio Tour / Festive Offer"
                  className="mt-1 h-10 border-2 border-slate-300 focus:border-black rounded-xl text-xs font-bold"
                />
              </div>
              <div className="sm:col-span-6">
                <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">YouTube Video URL *</Label>
                <Input
                  value={promoUrl}
                  onChange={(e) => setPromoUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleAddOrUpdatePromo();
                    }
                  }}
                  placeholder="https://www.youtube.com/watch?v=... or Shorts / youtu.be link"
                  className="mt-1 h-10 border-2 border-slate-300 focus:border-black rounded-xl text-xs font-extrabold"
                />
              </div>
              <div className="sm:col-span-2">
                <Button
                  type="button"
                  disabled={isSavingPromo}
                  onClick={() => void handleAddOrUpdatePromo()}
                  className="w-full h-10 rounded-xl border-2 border-black bg-[#ef4444] hover:bg-red-600 text-white font-black text-xs uppercase shadow-[2px_2px_0px_#000]"
                >
                  {isSavingPromo ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <Plus className="h-4 w-4 mr-1" /> {editingPromoId ? 'Update' : 'Add & Save'}
                    </>
                  )}
                </Button>
              </div>
            </div>

            {promosList.length === 0 ? (
              <div className="p-6 rounded-xl border-2 border-dashed border-slate-300 text-center">
                <Youtube className="h-8 w-8 text-red-500 mx-auto mb-1.5" />
                <p className="text-xs font-black uppercase text-slate-600">No Promotional Videos Linked</p>
                <p className="text-xs sm:text-[13px] text-slate-500 mt-0.5">
                  Paste any YouTube video or Shorts URL above — it auto-saves and appears in the top slider on Live Shop.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setShowAllPromos((prev) => !prev)}
                  className="w-full h-12 px-4 rounded-xl border-2 border-[#0F172A] border-b-[5px] bg-gradient-to-b from-[#FEF2F2] via-white to-[#FEE2E2] hover:brightness-95 active:translate-y-0.5 active:border-b-2 transition-all flex items-center justify-between gap-3 text-left shadow-[0_3px_10px_rgba(220,38,38,0.12)]"
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-[#EF4444] text-white border border-[#7F1D1D] flex items-center justify-center shrink-0">
                      <Youtube className="h-4 w-4" />
                    </span>
                    <span className="text-xs sm:text-sm font-black uppercase tracking-wide text-[#0F172A] truncate">
                      {showAllPromos
                        ? `Hide YouTube Videos (${promosList.length})`
                        : `More View — All YouTube Videos (${promosList.length})`}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EF4444] text-white text-[11px] font-black uppercase shrink-0">
                    {showAllPromos ? (
                      <>
                        Hide <ChevronUp className="h-4 w-4 stroke-[3]" />
                      </>
                    ) : (
                      <>
                        More View <ChevronDown className="h-4 w-4 stroke-[3]" />
                      </>
                    )}
                  </span>
                </button>

                {showAllPromos && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                    {promosList.map((video) => {
                      const embedSrc = extractYouTubeEmbedUrl(video.youtubeUrl);
                      return (
                        <div key={video.id} className="border-2 border-black rounded-xl overflow-hidden bg-slate-950">
                          {embedSrc ? (
                            <div className="aspect-video w-full">
                              <iframe
                                src={embedSrc}
                                title={video.title}
                                className="w-full h-full border-0"
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                allowFullScreen
                              />
                            </div>
                          ) : (
                            <div className="aspect-video flex items-center justify-center text-xs text-slate-400">
                              Invalid YouTube preview URL
                            </div>
                          )}
                          <div className="bg-white px-3 py-2.5 flex items-center justify-between gap-2 border-t-2 border-black">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="text-xs font-black text-black truncate">{video.title}</p>
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-black uppercase shrink-0">
                                  <CheckCircle2 className="h-2.5 w-2.5" /> Saved Live
                                </span>
                              </div>
                              {video.channelName && (
                                <p className="text-[11px] font-extrabold text-red-700 truncate">
                                  Channel: {video.channelName}
                                </p>
                              )}
                              <p className="text-xs text-slate-500 truncate">{video.youtubeUrl}</p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={isSavingPromo}
                                onClick={() => {
                                  setEditingPromoId(video.id);
                                  setPromoTitle(video.title);
                                  setPromoUrl(video.youtubeUrl);
                                }}
                                className="h-7 w-7 rounded-lg border border-black bg-slate-100 hover:bg-yellow-300 flex items-center justify-center"
                                title="Edit Video"
                              >
                                <Pencil className="h-3.5 w-3.5 text-black" />
                              </button>
                              <button
                                type="button"
                                disabled={isSavingPromo}
                                onClick={() => void handleRemovePromo(video.id)}
                                className="h-7 w-7 rounded-lg border border-black bg-red-50 hover:bg-red-500 hover:text-white text-red-700 flex items-center justify-center"
                                title="Remove Video"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* ============================================================
            K. LOCATION PROTOCOL (GREEN BORDERED SECTION)
        ============================================================ */}
        <section className="bg-gradient-to-b from-white via-[#FAFEFC] to-[#ECFDF5] border-[3px] border-[#34D399] border-b-[10px] border-b-[#047857] rounded-[26px] shadow-[0_10px_24px_rgba(5,150,105,0.14)] overflow-hidden">
          <div className="bg-[#22c55e] text-black px-4 sm:px-5 py-3 border-b-[3px] border-[#0F172A] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <MapPin className="h-5 w-5" />
              <div>
                <h2 className="text-base sm:text-lg font-black uppercase tracking-wide leading-tight">
                  Location Protocol
                </h2>
                <p className="text-xs sm:text-[13px] text-green-950 font-extrabold">
                  Head office address, pincode & live Google Maps storefront pin
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 bg-white/80 px-2.5 py-1 rounded-lg border border-black">
              <span className="text-xs font-black uppercase text-black">Google Sync</span>
              <Switch
                checked={Boolean(localDetails.googleBusinessSynced)}
                onCheckedChange={(v) => updateField('googleBusinessSynced', v)}
              />
            </div>
          </div>

          <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 space-y-3">
              <div>
                <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">Complete Head Office Address *</Label>
                <Textarea
                  rows={2}
                  value={localDetails.address || ''}
                  onChange={(e) => updateField('address', e.target.value)}
                  placeholder="Shop/Building No., Road, Landmark..."
                  className="mt-1 border-2 border-slate-300 focus:border-black rounded-xl text-xs font-extrabold"
                />
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">City</Label>
                  <Input
                    value={localDetails.city || ''}
                    onChange={(e) => updateField('city', e.target.value)}
                    placeholder="Mumbai"
                    className="mt-1.5 h-11 border-2 border-[#CBD5E1] border-b-[4px] border-b-[#94A3B8] focus:border-blue-600 rounded-xl text-sm font-extrabold bg-white"
                  />
                </div>
                <div>
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">State</Label>
                  <Input
                    value={localDetails.state || ''}
                    onChange={(e) => updateField('state', e.target.value)}
                    placeholder="Maharashtra"
                    className="mt-1.5 h-11 border-2 border-[#CBD5E1] border-b-[4px] border-b-[#94A3B8] focus:border-blue-600 rounded-xl text-sm font-extrabold bg-white"
                  />
                </div>
                <div>
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">Pincode</Label>
                  <Input
                    value={localDetails.pincode || ''}
                    onChange={(e) => updateField('pincode', e.target.value)}
                    placeholder="400001"
                    className="mt-1.5 h-11 border-2 border-[#CBD5E1] border-b-[4px] border-b-[#94A3B8] focus:border-blue-600 rounded-xl text-sm font-black bg-white"
                  />
                </div>
              </div>
              <div>
                <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">
                  Google Maps Share Link or Embed Code
                </Label>
                <Input
                  value={localDetails.googleMapsEmbed || localDetails.googleMapsUri || ''}
                  onChange={(e) => updateField('googleMapsEmbed', e.target.value)}
                  placeholder="Paste Google Maps share URL or <iframe src=...> link"
                  className="mt-1.5 h-11 border-2 border-[#CBD5E1] border-b-[4px] border-b-[#94A3B8] focus:border-blue-600 rounded-xl text-sm font-extrabold bg-white"
                />
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[210px] border-2 border-black rounded-xl overflow-hidden bg-slate-100">
                {mapPreviewSrc ? (
                  <iframe
                    src={mapPreviewSrc}
                    title="Business Location Map"
                    className="w-full h-full min-h-[210px] border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                ) : (
                  <div className="h-full min-h-[210px] flex flex-col items-center justify-center p-4 text-center text-slate-500">
                    <MapPin className="h-7 w-7 text-green-600 mb-1.5" />
                    <p className="text-xs font-black uppercase">Live Map Preview</p>
                    <p className="text-xs sm:text-[13px] mt-0.5">Enter your address or Google Maps link to preview the pin.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================
            L. LEGAL TERMINAL (DARK NAVY HEADER)
        ============================================================ */}
        <section className="bg-gradient-to-b from-white via-[#F4F8FF] to-[#E2E8F0] border-[3px] border-[#475569] border-b-[10px] border-b-[#0F172A] rounded-[26px] shadow-[0_10px_0_rgba(15,23,42,0.2),0_22px_36px_rgba(30,41,59,0.15)] overflow-hidden">
          <div className="bg-[#0f172a] text-white px-4 sm:px-5 py-3.5 border-b-[3px] border-[#0F172A] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Scale className="h-5 w-5 text-sky-400" />
              <div>
                <h2 className="text-base sm:text-lg font-black uppercase tracking-wide leading-tight">
                  Legal Terminal
                </h2>
                <p className="text-xs sm:text-[13px] text-slate-300 font-bold">
                  Storefront privacy policy, terms of service & return/refund rules
                </p>
              </div>
            </div>
          </div>

          <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700 flex items-center gap-1.5">
                <ScrollText className="h-3.5 w-3.5 text-slate-600" /> Privacy Policy
              </Label>
              <Textarea
                rows={4}
                value={localDetails.policies?.privacyPolicy || ''}
                onChange={(e) => updateField('policies.privacyPolicy', e.target.value)}
                placeholder="Explain how customer data and order records are safeguarded..."
                className="mt-1 border-2 border-slate-300 focus:border-black rounded-xl text-xs font-bold"
              />
            </div>
            <div>
              <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700 flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 text-slate-600" /> Terms & Conditions
              </Label>
              <Textarea
                rows={4}
                value={localDetails.policies?.termsAndConditions || ''}
                onChange={(e) => updateField('policies.termsAndConditions', e.target.value)}
                placeholder="Define payment terms, booking policies, and service conditions..."
                className="mt-1 border-2 border-slate-300 focus:border-black rounded-xl text-xs font-bold"
              />
            </div>
            <div>
              <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700 flex items-center gap-1.5">
                <RefreshCw className="h-3.5 w-3.5 text-slate-600" /> Return & Refund Policy
              </Label>
              <Textarea
                rows={4}
                value={localDetails.policies?.returnPolicy || ''}
                onChange={(e) => updateField('policies.returnPolicy', e.target.value)}
                placeholder="Specify return window, cancellation rules, and refund timeline..."
                className="mt-1 border-2 border-slate-300 focus:border-black rounded-xl text-xs font-bold"
              />
            </div>
          </div>
        </section>

        {/* ============================================================
            M. INVOICING DESIGNER (GREEN BORDER + ORANGE HEADER)
        ============================================================ */}
        <section className="bg-gradient-to-b from-white via-[#FAFEFC] to-[#ECFDF5] border-[3px] border-[#34D399] border-b-[10px] border-b-[#047857] rounded-[26px] shadow-[0_10px_24px_rgba(5,150,105,0.14)] overflow-hidden">
          <div className="bg-[#f97316] text-white px-4 sm:px-5 py-3 border-b-[3px] border-[#0F172A] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <FileSignature className="h-5 w-5" />
              <div>
                <h2 className="text-base sm:text-lg font-black uppercase tracking-wide leading-tight">
                  Invoicing Designer
                </h2>
                <p className="text-xs sm:text-[13px] text-orange-100 font-bold">
                  Bill prefix, authorized signature, business stamp & live invoice footer preview
                </p>
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => setHomeScreen('Bill Book')}
              className="h-8 px-3 rounded-lg border-2 border-black bg-white hover:bg-yellow-300 text-black font-black text-xs sm:text-[13px] uppercase shadow-[2px_2px_0px_#000]"
            >
              <Receipt className="h-3.5 w-3.5 mr-1.5" /> Open Bill Book
            </Button>
          </div>

          <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Hidden signature & stamp inputs */}
            <input
              ref={signatureInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleImageUpload(e, 'billSettings.signatureImage', 'Authorized Signature', 500)}
            />
            <input
              ref={stampInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleImageUpload(e, 'billSettings.stampImage', 'Business Stamp', 500)}
            />

            {/* Controls */}
            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">Invoice Prefix</Label>
                  <Input
                    value={localDetails.billSettings?.prefix || 'BILL-'}
                    onChange={(e) => updateField('billSettings.prefix', e.target.value.toUpperCase())}
                    placeholder="BILL-"
                    className="mt-1 h-10 border-2 border-slate-300 focus:border-black rounded-xl text-sm font-black uppercase"
                  />
                </div>
                <div>
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-slate-700">Official Bill Footer Text</Label>
                  <Input
                    value={localDetails.billSettings?.footerNote || ''}
                    onChange={(e) => updateField('billSettings.footerNote', e.target.value)}
                    placeholder="Thank you for shopping with us!"
                    className="mt-1 h-10 border-2 border-slate-300 focus:border-black rounded-xl text-xs font-extrabold"
                  />
                </div>
              </div>

              {/* All Invoice On/Off Switches */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="flex items-center justify-between border-2 border-slate-200 rounded-xl px-3 py-2.5 bg-sky-50/70">
                  <div className="pr-2">
                    <p className="text-xs font-black text-black">Top Shop Poster</p>
                    <p className="text-[11px] text-slate-600 font-bold">My Live Shop poster bill ke top pe dikhao</p>
                  </div>
                  <Switch
                    checked={localDetails.billSettings?.showBanner !== false}
                    onCheckedChange={(v) => updateField('billSettings.showBanner', v)}
                  />
                </div>

                <div className="flex items-center justify-between border-2 border-amber-300 rounded-xl px-3 py-2.5 bg-amber-50">
                  <div className="pr-2">
                    <p className="text-xs font-black text-black">Terms &amp; Conditions On Bill</p>
                    <p className="text-[11px] text-amber-800 font-bold">Bill pe Terms / Aftercare box ON/OFF</p>
                  </div>
                  <Switch
                    checked={localDetails.billSettings?.showTerms !== false}
                    onCheckedChange={(v) => updateField('billSettings.showTerms', v)}
                  />
                </div>

                <div className="flex items-center justify-between border-2 border-pink-300 rounded-xl px-3 py-2.5 bg-pink-50/70">
                  <div className="pr-2">
                    <p className="text-xs font-black text-black">Extra Item Description Box</p>
                    <p className="text-[11px] text-pink-800 font-bold">Bill me item ke niche extra note box</p>
                  </div>
                  <Switch
                    checked={Boolean(localDetails.billSettings?.showItemDescriptionBox)}
                    onCheckedChange={(v) => updateField('billSettings.showItemDescriptionBox', v)}
                  />
                </div>

                <div className="flex items-center justify-between border-2 border-slate-200 rounded-xl px-3 py-2.5 bg-slate-50">
                  <div className="pr-2">
                    <p className="text-xs font-black text-black">Artist / Operator Name</p>
                    <p className="text-[11px] text-slate-600 font-bold">Yellow box me staff/artist naam dikhao</p>
                  </div>
                  <Switch
                    checked={localDetails.billSettings?.showArtist !== false}
                    onCheckedChange={(v) => updateField('billSettings.showArtist', v)}
                  />
                </div>

                <div className="flex items-center justify-between border-2 border-slate-200 rounded-xl px-3 py-2.5 bg-slate-50">
                  <div className="pr-2">
                    <p className="text-xs font-black text-black">Authorized Signature</p>
                    <p className="text-[11px] text-slate-600 font-bold">Print uploaded signature on bill</p>
                  </div>
                  <Switch
                    checked={localDetails.billSettings?.showSignature !== false}
                    onCheckedChange={(v) => updateField('billSettings.showSignature', v)}
                  />
                </div>

                <div className="flex items-center justify-between border-2 border-slate-200 rounded-xl px-3 py-2.5 bg-slate-50">
                  <div className="pr-2">
                    <p className="text-xs font-black text-black">Official Business Stamp</p>
                    <p className="text-[11px] text-slate-600 font-bold">Print business stamp on bill</p>
                  </div>
                  <Switch
                    checked={localDetails.billSettings?.showStamp !== false}
                    onCheckedChange={(v) => updateField('billSettings.showStamp', v)}
                  />
                </div>
              </div>

              {/* Terms & Conditions / Aftercare Notes Editor */}
              <div className="p-3.5 rounded-xl border-2 border-black bg-[#fef9c3]/70 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-xs sm:text-[13px] font-black uppercase text-black">
                    Terms &amp; Conditions / Aftercare Notes
                  </Label>
                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-white border border-black text-slate-700">
                    {localDetails.billSettings?.showTerms !== false ? 'SHOWN ON BILL' : 'HIDDEN'}
                  </span>
                </div>
                <Textarea
                  rows={5}
                  value={localDetails.billSettings?.terms || ''}
                  onChange={(e) => updateField('billSettings.terms', e.target.value)}
                  placeholder={'### Terms & Conditions\n* Point one...\n* Point two...\n\n### Aftercare / Notes\n* Important instruction...'}
                  className="border-2 border-black/30 focus:border-black rounded-xl text-xs font-bold bg-white"
                />
                <p className="text-[11px] font-bold text-slate-600">
                  Tip: Heading ke liye <span className="font-mono bg-white px-1 rounded border">### Title</span> aur bullet ke liye <span className="font-mono bg-white px-1 rounded border">* line</span> likhein.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Signature Upload */}
                <div className="p-3 rounded-xl border-2 border-black bg-slate-50 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs sm:text-[13px] font-black uppercase text-black">Authorized Signature</span>
                    {localDetails.billSettings?.signatureImage && (
                      <button
                        type="button"
                        onClick={() => updateField('billSettings.signatureImage', '')}
                        className="text-xs font-black text-red-600 uppercase"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <div className="h-20 rounded-lg border border-slate-300 bg-white flex items-center justify-center overflow-hidden p-2">
                    {localDetails.billSettings?.signatureImage ? (
                      <img
                        src={localDetails.billSettings.signatureImage}
                        alt="Authorized Signature"
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <span className="text-xs sm:text-[13px] text-slate-400 font-extrabold">No signature uploaded</span>
                    )}
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => signatureInputRef.current?.click()}
                    className="w-full h-8 rounded-lg border border-black bg-white hover:bg-orange-100 text-black font-black text-xs sm:text-[13px] uppercase"
                  >
                    <Upload className="h-3.5 w-3.5 mr-1.5" /> Upload Signature
                  </Button>
                </div>

                {/* Official Stamp Upload */}
                <div className="p-3 rounded-xl border-2 border-black bg-slate-50 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs sm:text-[13px] font-black uppercase text-black">Official Business Stamp</span>
                    {localDetails.billSettings?.stampImage && (
                      <button
                        type="button"
                        onClick={() => updateField('billSettings.stampImage', '')}
                        className="text-xs font-black text-red-600 uppercase"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <div className="h-20 rounded-lg border border-slate-300 bg-white flex items-center justify-center overflow-hidden p-2">
                    {localDetails.billSettings?.stampImage ? (
                      <img
                        src={localDetails.billSettings.stampImage}
                        alt="Business Stamp"
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <span className="text-xs sm:text-[13px] text-slate-400 font-extrabold">No stamp uploaded</span>
                    )}
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => stampInputRef.current?.click()}
                    className="w-full h-8 rounded-lg border border-black bg-white hover:bg-orange-100 text-black font-black text-xs sm:text-[13px] uppercase"
                  >
                    <Stamp className="h-3.5 w-3.5 mr-1.5" /> Upload Stamp
                  </Button>
                </div>
              </div>

              <Button
                type="button"
                onClick={handleSaveBillNotesOnly}
                disabled={isSaving}
                className="w-full h-11 rounded-xl border-2 border-black bg-[#f97316] hover:bg-orange-600 text-white font-black text-xs sm:text-sm uppercase shadow-[3px_3px_0px_#000]"
              >
                {isSaving ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : <Save className="h-4 w-4 mr-1.5" />}
                Save Invoice Design, Terms &amp; Signature
              </Button>
            </div>

            {/* Live Neo-Brutalist Invoice Preview matching Screenshot */}
            <div className="lg:col-span-5">
              <div className="h-full border-[3px] border-black rounded-2xl bg-white overflow-hidden flex flex-col justify-between shadow-[6px_6px_0px_#000]">
                <div>
                  {/* Top Poster Preview */}
                  {localDetails.billSettings?.showBanner !== false && (
                    <div className="h-24 w-full bg-slate-100 border-b-[3px] border-black overflow-hidden relative">
                      {(localDetails.banners?.[0] || localDetails.banner || localDetails.thumbnailPoster) ? (
                        <img
                          src={localDetails.banners?.[0] || localDetails.banner || localDetails.thumbnailPoster}
                          alt="Store Cover Poster"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-gradient-to-r from-sky-100 via-white to-pink-100 text-[11px] font-black uppercase text-slate-500">
                          My Live Shop Poster Preview
                        </div>
                      )}
                    </div>
                  )}

                  <div className="p-4 space-y-3">
                    {/* Shop + Invoice No */}
                    <div className="flex items-start justify-between gap-2 pb-2.5 border-b-2 border-dashed border-slate-300">
                      <div className="min-w-0">
                        <p className="text-sm font-black italic text-black uppercase tracking-tight truncate">
                          {localDetails.name || 'YOUR BUSINESS NAME'}
                        </p>
                        <p className="text-[10px] font-bold text-slate-500 truncate mt-0.5">
                          {localDetails.city || localDetails.address || 'Your Shop Address'}
                        </p>
                        <p className="text-[10px] font-bold text-slate-500 truncate">
                          {localDetails.phone || '+91 00000 00000'}
                        </p>
                      </div>
                      <div className="text-right shrink-0 rounded-xl border-2 border-black bg-[#fef9c3] px-2.5 py-1.5 shadow-[2px_2px_0px_#000]">
                        <p className="text-[8px] font-black text-slate-600 uppercase">INVOICE NO.</p>
                        <p className="text-xs font-black text-black leading-tight">
                          #{localDetails.billSettings?.prefix || 'BILL-'}1024
                        </p>
                        <span className="inline-block mt-1 px-1.5 py-0.5 rounded-full bg-[#00c46c] border border-black text-[8px] font-black text-black uppercase">
                          PAID
                        </span>
                      </div>
                    </div>

                    {/* Items Table Preview */}
                    <div className="rounded-xl border-2 border-black overflow-hidden shadow-[2px_2px_0px_#000]">
                      <div className="bg-[#ff5ca8] px-2.5 py-1 flex justify-between text-[9px] font-black uppercase text-black border-b-[3px] border-[#0F172A]">
                        <span>DESCRIPTION</span>
                        <span>TOTAL</span>
                      </div>
                      <div className="px-2.5 py-2 bg-white flex justify-between items-start gap-2">
                        <div>
                          <p className="text-[10px] font-black uppercase text-black">Sample Service / Item</p>
                          {localDetails.billSettings?.showItemDescriptionBox && (
                            <p className="text-[9px] font-bold text-slate-500">Extra description note preview</p>
                          )}
                        </div>
                        <span className="text-[10px] font-black text-black">₹1,500.00</span>
                      </div>
                    </div>

                    {/* Yellow Terms + Mint Totals */}
                    <div className="grid grid-cols-2 gap-2">
                      {localDetails.billSettings?.showTerms !== false ? (
                        <div className="rounded-xl border-2 border-black bg-[#fef9c3] p-2 shadow-[2px_2px_0px_#000] space-y-1">
                          <p className="text-[8px] font-black uppercase underline text-black">Terms &amp; Conditions</p>
                          <p className="text-[8.5px] font-bold text-slate-800 whitespace-pre-line line-clamp-4">
                            {localDetails.billSettings?.terms || 'Terms appear here'}
                          </p>
                          {localDetails.billSettings?.showArtist !== false && (
                            <p className="text-[8px] font-black uppercase text-slate-700 pt-1 border-t border-dashed border-black/30">
                              Artist: {localDetails.ownerName || 'OPERATOR'}
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="rounded-xl border-2 border-dashed border-slate-300 p-2 flex items-center justify-center text-[9px] font-bold text-slate-400 text-center">
                          Terms Hidden
                        </div>
                      )}

                      <div className="rounded-xl border-2 border-black bg-[#d1fae5] p-2 shadow-[2px_2px_0px_#000] flex flex-col justify-between text-[9px] font-extrabold text-black">
                        <div className="space-y-0.5">
                          <div className="flex justify-between">
                            <span>Subtotal</span>
                            <span>₹1,500</span>
                          </div>
                          <div className="flex justify-between text-rose-600">
                            <span>Travelling</span>
                            <span>+₹0</span>
                          </div>
                          <div className="flex justify-between text-slate-700">
                            <span>Packing</span>
                            <span>+₹0</span>
                          </div>
                        </div>
                        <div className="pt-1 border-t border-black flex justify-between font-black text-[#059669]">
                          <span>TOTAL</span>
                          <span>₹1,500</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Signatory & Stamp Preview */}
                <div className="px-4 py-3 border-t-2 border-dashed border-slate-300 bg-slate-50/40 space-y-2">
                  <div className="flex items-end justify-between gap-3">
                    {localDetails.billSettings?.showSignature !== false && (
                      <div className="text-center">
                        <div className="h-8 flex items-end justify-center mb-1">
                          {localDetails.billSettings?.signatureImage ? (
                            <img
                              src={localDetails.billSettings.signatureImage}
                              alt="Signature"
                              className="max-h-8 max-w-[90px] object-contain"
                            />
                          ) : (
                            <span className="text-[8px] font-bold text-slate-400">No Sign</span>
                          )}
                        </div>
                        <div className="border-t border-black pt-1">
                          <span className="inline-block px-2 py-0.5 rounded-full bg-[#ffda2b] border border-black text-[7px] font-black uppercase text-black">
                            Authorised Signatory
                          </span>
                        </div>
                      </div>
                    )}
                    {localDetails.billSettings?.showStamp !== false && (
                      <div className="text-center ml-auto">
                        <div className="h-8 flex items-end justify-center mb-1">
                          {localDetails.billSettings?.stampImage ? (
                            <img
                              src={localDetails.billSettings.stampImage}
                              alt="Stamp"
                              className="max-h-8 max-w-[90px] object-contain"
                            />
                          ) : (
                            <span className="text-[8px] font-bold text-slate-400">No Stamp</span>
                          )}
                        </div>
                        <div className="border-t border-black pt-1">
                          <span className="inline-block px-2 py-0.5 rounded-full bg-[#ffda2b] border border-black text-[7px] font-black uppercase text-black">
                            Authorised Stamp
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                  <p className="text-[9px] text-center font-extrabold text-slate-500">
                    {localDetails.billSettings?.footerNote || 'Thank you for your business!'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================
            A. MASTER CONTROL CENTER
        ============================================================ */}
        <section className="bg-gradient-to-b from-white via-[#F6FEF9] to-[#DCFCE7] border-[3px] border-[#059669] border-b-[10px] border-b-[#064E3B] rounded-[26px] shadow-[0_10px_24px_rgba(5,150,105,0.16)] overflow-hidden">
          <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="h-12 w-12 rounded-2xl bg-gradient-to-b from-[#34D399] to-[#059669] border-2 border-b-[5px] border-[#064E3B] flex items-center justify-center shrink-0 shadow-[0_4px_10px_rgba(5,150,105,0.28)]">
                <SlidersHorizontal className="h-6 w-6 text-white stroke-[2.6]" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base sm:text-lg font-black uppercase tracking-tight text-[#0F172A]">
                    Master Control Center
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-lg bg-emerald-200 border-2 border-[#065F46] text-[#064E3B] text-xs font-black uppercase">
                    {localDetails.onlineRadar?.isLive ? 'SYSTEM LIVE' : 'MAINTENANCE'}
                  </span>
                </div>
                <p className="text-xs sm:text-[13px] text-[#0F172A] font-bold mt-0.5">
                  Control GST tax engine, delivery rules, store operating hours, Google Business sync &amp; automation protocols.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Button
                type="button"
                onClick={() => setShowMasterControls((v) => !v)}
                className="h-11 px-5 rounded-xl border-2 border-b-[5px] border-[#0F172A] bg-gradient-to-b from-[#FEF08A] to-[#FACC15] hover:brightness-105 text-[#0F172A] font-black text-xs uppercase tracking-wider shadow-[0_4px_10px_rgba(15,23,42,0.16)] active:translate-y-0.5 active:border-b-2 transition-all"
              >
                {showMasterControls ? 'CLOSE SETTINGS' : 'OPEN SETTINGS'}
                <ArrowRight className={cn('h-4 w-4 ml-1.5 stroke-[2.8] transition-transform', showMasterControls && 'rotate-90')} />
              </Button>
            </div>
          </div>

          {/* 3D Color-Coded Quick Status Strip */}
          <div className="px-4 sm:px-5 pb-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => setHomeScreen('My Catalogue')}
              className="flex items-center justify-between px-3.5 py-3 rounded-2xl border-2 border-[#2563EB] border-b-[6px] border-b-[#1E3A8A] bg-gradient-to-b from-white to-[#DBEAFE] hover:-translate-y-0.5 active:translate-y-0.5 active:border-b-2 transition-all shadow-[0_4px_10px_rgba(37,99,235,0.14)] text-left"
            >
              <div>
                <p className="text-[11px] font-black uppercase text-[#1E3A8A]">Online Store</p>
                <p className="text-sm font-black text-[#0F172A]">{localDetails.onlineRadar?.isLive ? 'Active' : 'Paused'}</p>
              </div>
              <Globe className="h-5 w-5 text-[#1D4ED8] stroke-[2.6]" />
            </button>
            <button
              type="button"
              onClick={() => setHomeScreen('My Wallet')}
              className="flex items-center justify-between px-3.5 py-3 rounded-2xl border-2 border-[#059669] border-b-[6px] border-b-[#064E3B] bg-gradient-to-b from-white to-[#D1FAE5] hover:-translate-y-0.5 active:translate-y-0.5 active:border-b-2 transition-all shadow-[0_4px_10px_rgba(5,150,105,0.14)] text-left"
            >
              <div>
                <p className="text-[11px] font-black uppercase text-[#065F46]">Wallet Balance</p>
                <p className="text-sm font-black text-[#064E3B]">{formatInr(walletBalance)}</p>
              </div>
              <Wallet className="h-5 w-5 text-[#059669] stroke-[2.6]" />
            </button>
            <button
              type="button"
              onClick={() => setHomeScreen('Staff Management')}
              className="flex items-center justify-between px-3.5 py-3 rounded-2xl border-2 border-[#0D9488] border-b-[6px] border-b-[#115E59] bg-gradient-to-b from-white to-[#CCFBF1] hover:-translate-y-0.5 active:translate-y-0.5 active:border-b-2 transition-all shadow-[0_4px_10px_rgba(13,148,136,0.14)] text-left"
            >
              <div>
                <p className="text-[11px] font-black uppercase text-[#115E59]">Team Members</p>
                <p className="text-sm font-black text-[#0F172A]">{staffCount} Active</p>
              </div>
              <Users className="h-5 w-5 text-[#0D9488] stroke-[2.6]" />
            </button>
            <button
              type="button"
              onClick={() => setHomeScreen('Bill Book')}
              className="flex items-center justify-between px-3.5 py-3 rounded-2xl border-2 border-[#EA580C] border-b-[6px] border-b-[#9A3412] bg-gradient-to-b from-white to-[#FFEDD5] hover:-translate-y-0.5 active:translate-y-0.5 active:border-b-2 transition-all shadow-[0_4px_10px_rgba(234,88,12,0.14)] text-left"
            >
              <div>
                <p className="text-[11px] font-black uppercase text-[#9A3412]">GST / Tax Engine</p>
                <p className="text-sm font-black text-[#0F172A]">{localDetails.tax?.enabled ? 'GST Active' : 'Standard'}</p>
              </div>
              <Receipt className="h-5 w-5 text-[#EA580C] stroke-[2.6]" />
            </button>
          </div>

          {/* Collapsible Advanced Settings Matrix (Preserves ALL existing Tax, Delivery, Hours, Master Toggles & Google Sync) */}
          {showMasterControls && (
            <div className="border-t-2 border-black bg-slate-50 p-4 sm:p-5 space-y-5">
              {/* Automation Switches */}
              <div className="bg-white border-2 border-black rounded-xl p-4">
                <h3 className="text-xs font-black uppercase tracking-wider text-black mb-3 flex items-center gap-2">
                  <Zap className="h-4 w-4 text-amber-500" /> Master Automation Matrix
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {[
                    { key: 'googleImport', label: 'Google Business Import', desc: 'Sync photos, address & reviews' },
                    { key: 'autoCatalog', label: 'Auto Catalog Sync', desc: 'Push imported items to catalog' },
                    { key: 'autoWebsite', label: 'Live Public Catalogue', desc: 'Expose storefront automatically' },
                    { key: 'manualOverride', label: 'Manual Price Override', desc: 'Allow custom edits on bills' },
                    { key: 'autoPublish', label: 'Instant Auto-Publish', desc: 'Broadcast updates to channels' },
                  ].map((item) => (
                    <div key={item.key} className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50">
                      <div>
                        <p className="text-xs font-bold text-black">{item.label}</p>
                        <p className="text-xs sm:text-[13px] text-slate-500">{item.desc}</p>
                      </div>
                      <Switch
                        checked={Boolean(localDetails.masterControls?.[item.key])}
                        onCheckedChange={(v) => updateField(`masterControls.${item.key}`, v)}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Tax/GST + Delivery Row */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white border-2 border-black rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase tracking-wider text-black flex items-center gap-2">
                      <Receipt className="h-4 w-4 text-orange-600" /> Tax & GST Configuration
                    </h3>
                    <Switch
                      checked={Boolean(localDetails.tax?.enabled)}
                      onCheckedChange={(v) => updateField('tax.enabled', v)}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs sm:text-[13px] font-bold uppercase text-slate-600">GSTIN Number</Label>
                      <Input
                        value={localDetails.tax?.gstin || ''}
                        onChange={(e) => updateField('tax.gstin', e.target.value.toUpperCase())}
                        placeholder="27ABCDE1234F1Z5"
                        className="mt-1 h-9 border-slate-300 font-extrabold text-xs"
                      />
                    </div>
                    <div className="flex items-end justify-between border border-slate-200 rounded-lg px-3 py-2 bg-slate-50">
                      <span className="text-xs font-bold text-slate-700">Tax Inclusive</span>
                      <Switch
                        checked={Boolean(localDetails.tax?.inclusive)}
                        onCheckedChange={(v) => updateField('tax.inclusive', v)}
                      />
                    </div>
                    <div>
                      <Label className="text-xs sm:text-[13px] font-bold uppercase text-slate-600">CGST (%)</Label>
                      <Input
                        type="number"
                        value={localDetails.tax?.cgst ?? 9}
                        onChange={(e) => updateField('tax.cgst', Number(e.target.value) || 0)}
                        className="mt-1 h-9 border-slate-300 font-extrabold text-xs"
                      />
                    </div>
                    <div>
                      <Label className="text-xs sm:text-[13px] font-bold uppercase text-slate-600">SGST (%)</Label>
                      <Input
                        type="number"
                        value={localDetails.tax?.sgst ?? 9}
                        onChange={(e) => updateField('tax.sgst', Number(e.target.value) || 0)}
                        className="mt-1 h-9 border-slate-300 font-extrabold text-xs"
                      />
                    </div>
                  </div>
                </div>

                <div className="bg-white border-2 border-black rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase tracking-wider text-black flex items-center gap-2">
                      <Truck className="h-4 w-4 text-blue-600" /> Delivery & Dispatch Rules
                    </h3>
                    <Switch
                      checked={Boolean(localDetails.deliverySettings?.enabled)}
                      onCheckedChange={(v) => updateField('deliverySettings.enabled', v)}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs sm:text-[13px] font-bold uppercase text-slate-600">Delivery Charge (₹)</Label>
                      <Input
                        type="number"
                        value={localDetails.deliverySettings?.charge ?? 0}
                        onChange={(e) => updateField('deliverySettings.charge', Number(e.target.value) || 0)}
                        className="mt-1 h-9 border-slate-300 font-extrabold text-xs"
                      />
                    </div>
                    <div>
                      <Label className="text-xs sm:text-[13px] font-bold uppercase text-slate-600">Free Delivery Above (₹)</Label>
                      <Input
                        type="number"
                        value={localDetails.deliverySettings?.freeThreshold ?? 500}
                        onChange={(e) => updateField('deliverySettings.freeThreshold', Number(e.target.value) || 0)}
                        className="mt-1 h-9 border-slate-300 font-extrabold text-xs"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Operating Hours */}
              <div className="bg-white border-2 border-black rounded-xl p-4">
                <h3 className="text-xs font-black uppercase tracking-wider text-black mb-3 flex items-center gap-2">
                  <Clock className="h-4 w-4 text-emerald-600" /> Weekly Operating Hours
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {DAYS.map((day) => {
                    const slot = localDetails.businessHours?.[day] || { isOpen: true, openTime: '09:00', closeTime: '21:00' };
                    return (
                      <div key={day} className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-black">{day.slice(0, 3)}</span>
                          <Switch
                            checked={Boolean(slot.isOpen)}
                            onCheckedChange={(v) => updateField(`businessHours.${day}.isOpen`, v)}
                          />
                        </div>
                        {slot.isOpen ? (
                          <div className="flex items-center gap-1.5">
                            <Input
                              type="time"
                              value={slot.openTime || '09:00'}
                              onChange={(e) => updateField(`businessHours.${day}.openTime`, e.target.value)}
                              className="h-7 px-1.5 text-xs sm:text-[13px] bg-white"
                            />
                            <span className="text-xs font-bold text-slate-400">to</span>
                            <Input
                              type="time"
                              value={slot.closeTime || '21:00'}
                              onChange={(e) => updateField(`businessHours.${day}.closeTime`, e.target.value)}
                              className="h-7 px-1.5 text-xs sm:text-[13px] bg-white"
                            />
                          </div>
                        ) : (
                          <p className="text-xs sm:text-[13px] font-bold text-red-500">Closed</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Existing Google Business Sync Module */}
              <div className="bg-white border-2 border-black rounded-xl p-4">
                <h3 className="text-xs font-black uppercase tracking-wider text-black mb-3 flex items-center gap-2">
                  <Globe className="h-4 w-4 text-blue-600" /> Google Business Profile & Catalogue Import
                </h3>
                <GoogleBusinessSettings />
              </div>
            </div>
          )}
        </section>

        {/* ============================================================
            N. FINAL FULL-WIDTH PURPLE CTA BUTTON
        ============================================================ */}
        <div className="pt-2">
          <Button
            type="button"
            onClick={handlePublishChanges}
            disabled={isSaving}
            className="w-full h-16 rounded-[22px] border-[3px] border-[#C4B5FD] border-b-[7px] border-b-[#3B0764] bg-gradient-to-b from-[#7C3AED] to-[#6D28D9] hover:from-[#6D28D9] hover:to-[#5B21B6] text-white font-black text-base sm:text-lg uppercase tracking-wider shadow-[0_10px_24px_rgba(109,40,217,0.3)] active:translate-y-0.5 active:border-b-2 transition-all"
          >
            {isSaving ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin mr-2" />
                SYNCHRONIZING BUSINESS PROFILE...
              </>
            ) : saveSuccess && !isDirty ? (
              <>
                <CheckCircle2 className="h-5 w-5 mr-2 text-emerald-300" />
                ALL CHANGES PUBLISHED LIVE
              </>
            ) : (
              <>
                <Sparkles className="h-5 w-5 mr-2 text-yellow-300" />
                SYSTEM OVERRIDE: PUBLISH CHANGES
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Floating Unsaved Changes Action Bar */}
      {isDirty && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-xl bg-[#0f172a] text-white border-2 border-black rounded-2xl px-4 py-3 shadow-[4px_4px_0px_#6d28d9] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-2.5 w-2.5 rounded-full bg-yellow-400 animate-pulse shrink-0" />
            <p className="text-xs font-black uppercase tracking-wide truncate">Unsaved Profile Changes</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setLocalDetails(JSON.parse(JSON.stringify(originalDetails)))}
              className="h-8 px-3 rounded-lg border border-white/30 bg-transparent hover:bg-white/10 text-white font-bold text-xs sm:text-[13px] uppercase"
            >
              Discard
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handlePublishChanges}
              disabled={isSaving}
              className="h-8 px-4 rounded-lg border border-black bg-[#facc15] hover:bg-yellow-300 text-black font-black text-xs sm:text-[13px] uppercase"
            >
              {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <Save className="h-3.5 w-3.5 mr-1" />}
              Publish Now
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
