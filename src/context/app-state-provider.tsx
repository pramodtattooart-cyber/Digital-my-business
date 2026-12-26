
'use client';

import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { useUser, useFirebase } from '@/firebase';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { OFFICIAL_BRAND_LOGO, resolveBrandLogo } from '@/lib/brand-logo';
import type { FeatureVisibilityConfig } from '@/lib/feature-visibility';
import { applyCatalogueThemeCssVariables } from '@/lib/catalogue-themes';

// --- 🔱 SUPREME UNIVERSAL TRANSLATION MATRIX 🔱 ---
const TRANSLATIONS: Record<string, any> = {
  EN: {
    home: "Home",
    'business hub': "Business Hub",
    'my catalogue': "My Catalogue",
    'bill book': "Bill Book",
    chat: "Chat",
    appointments: "Appointments",
    'supreme ai assistant': "AI Assistant",
    'purchase register': "Purchase Register",
    catalog: "Catalog",
    'promotion hub': "Promotion Hub",
    'client book': "Client Book",
    'daily report': "Daily Report",
    finance: "Finance",
    'ai design studio': "Design Studio",
    'digital album': "Digital Album",
    'multi social media post': "Social Hub",
    consultation: "Consultation",
    booking: "Booking",
    'service book': "Service Book",
    'diary / notes': "Diary",
    tasks: "Tasks",
    calculator: "Calculator",
    watch: "Watch",
    'my vault': "My Vault",
    'staff management': "Staff",
    settings: "Settings",
    'ai visual counter': "Counter",
    logout: "Logout",
    profile: "Profile"
  },
  HI: {
    home: "होम",
    'business hub': "व्यापार केंद्र",
    'my catalogue': "मेरा कैटलॉग",
    'bill book': "बिल बुक",
    chat: "चैट",
    appointments: "अपॉइंटमेंट",
    'supreme ai assistant': "एआई सहायक",
    'purchase register': "खरीद रजिस्टर",
    catalog: "कैटलॉग",
    'promotion hub': "प्रचार केंद्र",
    'client book': "ग्राहक डायरी",
    'daily report': "दैनिक रिपोर्ट",
    finance: "वित्त",
    'ai design studio': "डिजाइन स्टूडियो",
    'digital album': "डिजिटल एल्बम",
    'multi social media post': "सोशल मीडिया",
    consultation: "परामर्श",
    booking: "बुकिंग",
    'service book': "सर्विस बुक",
    'diary / notes': "डायरी / नोट्स",
    tasks: "कार्य",
    calculator: "कैलकुलेटर",
    watch: "घड़ी",
    'my vault': "मेरा वॉल्ट",
    'staff management': "स्टाफ प्रबंधन",
    settings: "सेटिंग्स",
    'ai visual counter': "विजुअल काउंटर",
    logout: "लॉगआउट",
    profile: "प्रोफ़ाइल"
  }
};

export type BusinessDetails = {
    name: string;
    ownerName?: string;
    category?: string;
    description?: string;
    address: string;
    city?: string;
    state?: string;
    pincode?: string;
    phone?: string;
    email?: string;
    website?: string;
    logo?: string;
    banner?: string;
    banners?: string[];
    tagline?: string;
    themeColor?: string;
    upiId?: string;
    latitude?: number;
    longitude?: number;
    googlePlaceId?: string;
    googleMapsUri?: string;
    googleDirectionsUri?: string;
    googleRating?: number;
    googleReviewCount?: number;
    googlePhotos?: Array<{
        uri: string;
        widthPx?: number;
        heightPx?: number;
        attribution?: {
            displayName?: string;
            uri?: string;
        };
    }>;
    googleCataloguePhotos?: Array<{
        id: string;
        uri: string;
        title?: string;
        widthPx?: number;
        heightPx?: number;
        price?: string | number;
        mrp?: string | number;
        category?: string;
        type?: string;
        sku?: string;
        stock?: string;
        description?: string;
        status?: string;
        isDhamakaOffer?: boolean;
        catalogItemId?: string;
        attribution?: {
            displayName?: string;
            uri?: string;
        };
    }>;
    googleReviews?: Array<{
        author: string;
        rating: number;
        text: string;
        relativeTime: string;
    }>;
    googleOpeningHoursText?: string[];
    tax?: {
        enabled: boolean;
        inclusive: boolean;
        cgst: number;
        sgst: number;
        igst: number;
        gstin: string;
    };
    deliverySettings?: {
        enabled: boolean;
        charge: number;
        freeThreshold: number;
    };
    businessHours?: Record<string, { isOpen: boolean, openTime: string, closeTime: string }>;
    socialLinks?: Record<string, string>;
    instagramShowcase?: {
        username: string;
        profileUrl?: string;
        latestVideos: Array<{
            id: string;
            url: string;
            shortcode: string;
            embedUrl: string;
            mediaType: 'reel' | 'video' | 'post';
            title?: string;
            caption?: string;
            mediaUrl?: string;
            thumbnailUrl?: string;
            viewsCount?: number;
            likesCount?: number;
            commentsCount?: number;
            publishedAt?: string;
        }>;
        topVideos: Array<{
            id: string;
            url: string;
            shortcode: string;
            embedUrl: string;
            mediaType: 'reel' | 'video' | 'post';
            title?: string;
            caption?: string;
            mediaUrl?: string;
            thumbnailUrl?: string;
            viewsCount?: number;
            likesCount?: number;
            commentsCount?: number;
            publishedAt?: string;
        }>;
        lastSyncedAt?: string;
        syncSource?: 'oauth' | 'auto' | 'manual' | 'hybrid';
        connectionStatus?: 'connected' | 'disconnected' | 'expired' | 'error';
        accountType?: string;
        instagramUserId?: string;
        connectedAt?: string;
        tokenExpiresAt?: string;
        autoSyncEnabled?: boolean;
        autoSyncIntervalMinutes?: number;
        lastSyncError?: string | null;
        metricsAvailable?: boolean;
        metricsMessage?: string;
        enableLatestSlider?: boolean;
        enableTopSlider?: boolean;
        displayLocations?: {
            businessProfile?: boolean;
            catalogue?: boolean;
            liveShop?: boolean;
        };
    };
    policies?: {
        termsAndConditions?: string;
        privacyPolicy?: string;
        returnPolicy?: string;
    };
    bannerPosition?: 'top' | 'center' | 'bottom';
    registrationNumber?: string;
    legalName?: string;
    supportEmail?: string;
    googleMapsEmbed?: string;
    googleBusinessSynced?: boolean;
    seoTitle?: string;
    seoDescription?: string;
    seoKeywords?: string[];
    seoNearbyAreas?: string[];
    seoGoogleTags?: string[];
    seoSlug?: string;
    seoLastSyncedAt?: string;
    seoPublished?: boolean;
    customDomain?: string;
    verifiedSubdomain?: string;
    domainStatus?: 'VERIFIED' | 'PENDING_DNS' | 'SUBDOMAIN_ACTIVE' | 'SUSPENDED';
    thumbnailPoster?: string;
    catalogueShareAnalytics?: {
        totalShares?: number;
        whatsapp?: number;
        facebook?: number;
        instagram?: number;
        telegram?: number;
        twitter?: number;
        copy?: number;
        native?: number;
        qrDownloads?: number;
        qrScans?: number;
        lastSharedAt?: string;
    };
    catalogueTheme?: {
        template?: 'royal-gold' | 'editorial-luxury' | 'modern-bazaar' | 'noir-studio' | 'minimal-gallery' | 'catalog-list';
        colorTone?: 'amber-gold' | 'royal-blue' | 'emerald-jade' | 'crimson-rose' | 'plum-indigo' | 'terracotta-spice' | 'teal-ocean' | 'obsidian-slate';
        surfaceMode?: 'auto' | 'light' | 'warm' | 'dark';
        cardStyle?: 'bold' | 'soft' | 'sharp';
        customAccentHex?: string;
    };
    kyc?: {
        enabled: boolean;
        documentType: string;
        documentNumber: string;
        documentImage?: string;
        status: 'REQUIRED' | 'PENDING' | 'APPROVED' | 'REJECTED';
        submittedAt?: string;
        remarks?: string;
    };
    payout?: {
        bankName: string;
        accountHolderName: string;
        accountNumber: string;
        ifscCode: string;
        upiId: string;
        bankProofImage?: string;
        consultationFee?: number;
        commissionFee?: number;
        payoutStatus?: 'VERIFIED' | 'PENDING' | 'UNVERIFIED';
    };
    referralId?: string;
    teamWorkMode?: {
        enabled: boolean;
        allowStaffBilling?: boolean;
        allowStaffCatalog?: boolean;
        trackStaffRevenue?: boolean;
        defaultRole?: string;
    };
    onlineRadar?: {
        isLive: boolean;
        whatsappNumber?: string;
        websiteUrl?: string;
        storeSlug?: string;
        fbPageId?: string;
        instagramAccountId?: string;
        autoPublishApiKey?: string;
    };
    billSettings?: {
        prefix?: string;
        terms?: string;
        defaultNotes?: string;
        defaultNotesEnabled?: boolean;
        customerMessage?: string;
        showAftercare?: boolean;
        showTerms?: boolean;
        showBanner?: boolean;
        showSignature?: boolean;
        showStamp?: boolean;
        showArtist?: boolean;
        showItemDescriptionBox?: boolean;
        footerNote?: string;
        showGst?: boolean;
        currency?: string;
        currencySymbol?: string;
        signatureImage?: string;
        stampImage?: string;
        proDesigner?: Record<string, any>;
    };
    cinematicPromos?: Array<{
        id: string;
        title: string;
        youtubeUrl: string;
        channelName?: string;
        channelUrl?: string;
        channelAvatar?: string;
        thumbnailUrl?: string;
        publishedAt?: string;
        viewCount?: number;
        importedFrom?: 'youtube-api' | 'youtube-public' | 'manual';
    }>;
    masterControls?: {
        googleImport?: boolean;
        autoCatalog?: boolean;
        autoWebsite?: boolean;
        manualOverride?: boolean;
        autoPublish?: boolean;
    };
    branches?: Array<{
        id: string;
        name: string;
        phone: string;
        address: string;
        mapUrl?: string;
        status?: string;
    }>;
    artists?: Array<{
        id: string;
        name: string;
        role?: string;
        photo?: string;
    }>;
    artistStripPosition?: 'top' | 'middle' | 'bottom';
    artistStripTheme?: {
        preset?: string;
        bgColor?: string;
        headerBg?: string;
        borderColor?: string;
        bevelColor?: string;
        textColor?: string;
    };
    featureVisibility?: FeatureVisibilityConfig;
};

export type Product = {
  id: string | number;
  name: string;
  price: number;
  discountPrice?: number;
  qty: number;
  image?: string;
  category?: string;
  status: 'Active' | 'Inactive';
  type?: string;
};

export type CartItem = Product & {
    quantity: number;
};

export type GuestProfile = {
  name: string;
  businessName?: string;
  businessType?: string;
  phone?: string;
  email?: string;
  referralId?: string;
  referralLocked?: boolean;
};

export type SubscriptionPlanColor = 'blue' | 'purple' | 'gold';

export type SubscriptionPlan = {
  id: string;
  name: string;
  title: string;
  price: number;
  offerPrice?: number;
  priceLabel: string;
  durationDays: number;
  durationLabel: string;
  color: SubscriptionPlanColor;
  badge: string;
  badgeColor?: string;
  accessLabel: string;
  ctaLabel: string;
  summary: string;
  isTrial?: boolean;
  isRecurring?: boolean;
  features: string[];
  quotas: {
    aiChatMessages: number;
    socialPosts: number;
    aiContentGen: number;
    aiImageGen: number;
  };
};

export type VendorSubscription = {
  planId: string;
  planName: string;
  planTitle?: string;
  status: 'ACTIVE' | 'TRIAL' | 'EXPIRED' | 'CANCELLED' | 'NONE';
  startDate: string;
  expiryDate: string;
  nextBillingDate?: string;
  autoRenew?: boolean;
  amount: number;
  durationDays?: number;
  paymentMethod?: string;
  invoiceNumber?: string;
  updatedAt?: any;
};

export const DEFAULT_SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'testing-plan-99',
    name: 'ALL ACCESS TESTING',
    title: 'Testing Plan',
    price: 99,
    offerPrice: 99,
    priceLabel: '₹99',
    durationDays: 7,
    durationLabel: '7 Days',
    color: 'blue',
    badge: 'FULL ACCESS TRIAL',
    badgeColor: '#3b82f6',
    accessLabel: 'A TO Z UNLOCKED',
    ctaLabel: 'START FULL ACCESS',
    summary: 'All modules including AI and Social features with usage limits.',
    isTrial: true,
    isRecurring: false,
    features: [
      'All 24+ Dashboard Modules',
      'AI Chat Model – Limited',
      'Social Media Auto Post – Limited',
      'AI Design & AI Agent',
      'All Booking Features',
      'Catalog & Live Shop',
      'Bill Book & Finance',
      'Reports & Analytics',
      'Staff & Client Management',
      'All Premium Modules',
    ],
    quotas: {
      aiChatMessages: 40,
      socialPosts: 10,
      aiContentGen: 20,
      aiImageGen: 10,
    },
  },
  {
    id: 'business-premium-2999',
    name: 'BUSINESS PREMIUM',
    title: 'Premium Annual',
    price: 2999,
    offerPrice: 2999,
    priceLabel: '₹2,999',
    durationDays: 365,
    durationLabel: '365 Days',
    color: 'purple',
    badge: 'MOST POPULAR',
    badgeColor: '#8b5cf6',
    accessLabel: 'ALL STANDARD FEATURES',
    ctaLabel: 'CHOOSE PREMIUM',
    summary: 'All standard modules. AI and Social features are separate add-ons.',
    isTrial: false,
    isRecurring: true,
    features: [
      'All Standard Modules',
      'Complete Business Dashboard',
      'Booking Management',
      'Catalog & Live Shop',
      'Bill Book & Finance',
      'Reports & Analytics',
      'Staff & Client Management',
      'AI Design & AI Agent',
      'Client Chat',
      'Ads & Promotions',
      'AI Chat – Separate Add-on',
      'Social Posting – Separate Add-on',
    ],
    quotas: {
      aiChatMessages: 0,
      socialPosts: 0,
      aiContentGen: 25,
      aiImageGen: 15,
    },
  },
  {
    id: 'ultimate-ai-9999',
    name: 'ULTIMATE AI MEMBERSHIP',
    title: 'Ultimate AI Annual',
    price: 9999,
    offerPrice: 9999,
    priceLabel: '₹9,999',
    durationDays: 365,
    durationLabel: '365 Days',
    color: 'gold',
    badge: 'ULTIMATE BUSINESS',
    badgeColor: '#f59e0b',
    accessLabel: 'ALL FEATURES + AI POWER',
    ctaLabel: 'GET ULTIMATE',
    summary: 'All modules with included AI and Social quotas.',
    isTrial: false,
    isRecurring: true,
    features: [
      'All Standard Modules',
      'AI Chat Model – Limited',
      'Social Auto Posting – Limited',
      'AI Design & AI Agent',
      'All Booking Features',
      'Catalog & Live Shop',
      'Bill Book & Finance',
      'Advanced Reports',
      'Staff & Client Management',
      'AI Usage Dashboard',
      'Social Usage Dashboard',
      'Priority Support',
    ],
    quotas: {
      aiChatMessages: 100,
      socialPosts: 30,
      aiContentGen: 50,
      aiImageGen: 30,
    },
  },
];

type AppState = {
  homeScreen: string;
  setHomeScreen: (screen: string) => void;
  businessDetails: BusinessDetails;
  setBusinessDetails: (details: BusinessDetails) => void;
  cart: CartItem[];
  addToCart: (product: Product, quantity?: number) => void;
  removeFromCart: (productId: string | number) => void;
  updateCartQuantity: (id: string | number, qty: number) => void;
  clearCart: () => void;
  currentUser: any;
  isDataLoaded: boolean;
  softwareLocks: Record<string, boolean>;
  isGuestMode: boolean;
  setIsGuestMode: (v: boolean) => void;
  guestProfile: GuestProfile | null;
  setGuestProfile: (profile: GuestProfile | null) => void;
  appointments: any[];
  setAppointments: (apps: any[]) => void;
  contacts: any[];
  notes: any[];
  tasks: any[];
  passwords: any[];
  reminders: any[];
  drawings: any[];
  voiceMemos: any[];
  expenses: any[];
  setExpenses: (exps: any[]) => void;
  walletBalance: number;
  activeOperator: any;
  setActiveOperator: (op: any) => void;
  language: string;
  setLanguage: (l: string) => void;
  t: (key: string) => string;
  checkFeatureAccess: (featureLabel: string) => boolean;
  addVoiceMemo: (memo: any) => void;
  deleteVoiceMemo: (id: string) => void;
  pinnedTools: string[];
  setPinnedTools: (pins: string[]) => void;
  subscriptionPlans: SubscriptionPlan[];
  vendorSubscription: VendorSubscription | null;
  setVendorSubscription: (sub: VendorSubscription | null) => void;
  globalSystemConfig: Record<string, any> | null;
  websiteConfig: Record<string, any> | null;
  activeAdminAds: any[];
  globalCategories: any[];
};

const AppStateContext = createContext<AppState | undefined>(undefined);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const { user: firebaseUser, isUserLoading } = useUser();
  const { firestore } = useFirebase();
  
  const [homeScreen, setHomeScreen] = useState('Home');
  const [isDataLoaded, setIsDataLoaded] = useState(false);
  const [isGuestModeState, setIsGuestModeState] = useState(false);
  const [guestProfileState, setGuestProfileState] = useState<GuestProfile | null>(null);
  const [isGuestChecked, setIsGuestChecked] = useState(false);
  const [activeOperator, setActiveOperator] = useState<any>(null);
  const [language, setLanguage] = useState('EN');

  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        const hasGuestSession =
          window.sessionStorage.getItem('dmb_guest_mode') === '1' ||
          window.localStorage.getItem('dmb_guest_mode') === '1';
        if (hasGuestSession) {
          setIsGuestModeState(true);
          window.sessionStorage.setItem('dmb_guest_mode', '1');
        }
        const rawProfile =
          window.sessionStorage.getItem('dmb_guest_profile') ||
          window.localStorage.getItem('dmb_guest_profile');
        if (rawProfile) {
          const parsed = JSON.parse(rawProfile);
          if (parsed && typeof parsed.name === 'string') {
            setGuestProfileState(parsed);
            setBusinessDetails((prev) => ({
              ...prev,
              name: parsed.businessName || prev.name,
              ownerName: parsed.name || prev.ownerName,
              category: parsed.businessType || prev.category,
              phone: parsed.phone || prev.phone,
              email: parsed.email || prev.email,
            }));
          }
        }
        const rawGuestBiz =
          window.localStorage.getItem('dmb_guest_business_details') ||
          window.sessionStorage.getItem('dmb_guest_business_details');
        if (rawGuestBiz) {
          const parsedBiz = JSON.parse(rawGuestBiz);
          if (parsedBiz && typeof parsedBiz === 'object') {
            setBusinessDetails((prev) => ({
              ...prev,
              ...parsedBiz,
              logo: resolveBrandLogo(parsedBiz.logo || prev.logo),
            }));
          }
        }
      }
    } catch {
      // ignore storage errors
    } finally {
      setIsGuestChecked(true);
    }
  }, []);

  const setGuestProfile = (profile: GuestProfile | null) => {
    setGuestProfileState(profile);
    try {
      if (typeof window !== 'undefined') {
        if (profile) {
          const encoded = JSON.stringify(profile);
          window.sessionStorage.setItem('dmb_guest_profile', encoded);
          window.localStorage.setItem('dmb_guest_profile', encoded);
          setBusinessDetails((prev) => ({
            ...prev,
            name: profile.businessName || prev.name,
            ownerName: profile.name || prev.ownerName,
            category: profile.businessType || prev.category,
            phone: profile.phone || prev.phone,
            email: profile.email || prev.email,
          }));
        } else {
          window.sessionStorage.removeItem('dmb_guest_profile');
          window.localStorage.removeItem('dmb_guest_profile');
        }
      }
    } catch {
      // ignore storage errors
    }
  };

  const setIsGuestMode = (val: boolean) => {
    setIsGuestModeState(val);
    try {
      if (typeof window !== 'undefined') {
        if (val) {
          window.sessionStorage.setItem('dmb_guest_mode', '1');
          window.localStorage.setItem('dmb_guest_mode', '1');
        } else {
          window.sessionStorage.removeItem('dmb_guest_mode');
          window.localStorage.removeItem('dmb_guest_mode');
          window.sessionStorage.removeItem('dmb_guest_profile');
          window.localStorage.removeItem('dmb_guest_profile');
          window.sessionStorage.removeItem('dmb_guest_business_details');
          window.localStorage.removeItem('dmb_guest_business_details');
          setGuestProfileState(null);
        }
      }
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    if (firebaseUser && isGuestModeState) {
      setIsGuestMode(false);
    }
  }, [firebaseUser, isGuestModeState]);

  const isGuestMode = isGuestModeState;
  
  const [businessDetails, setBusinessDetails] = useState<BusinessDetails>({
    name: 'Digital My Business',
    address: '',
    phone: '',
    logo: OFFICIAL_BRAND_LOGO,
    banner: '',
    themeColor: '#FF8C00'
  });

  const [cart, setOrderCart] = useState<CartItem[]>([]);
  const [vendorSoftwareLocks, setVendorSoftwareLocks] = useState<Record<string, boolean>>({});
  const [globalFeatureLocks, setGlobalFeatureLocks] = useState<Record<string, boolean>>({});
  const [pinnedTools, setPinnedTools] = useState<string[]>([]);
  const [walletBalance, setWalletBalance] = useState(0);
  const [vendorSubscriptionState, setVendorSubscriptionState] = useState<VendorSubscription | null>(null);
  const [subscriptionPlans, setSubscriptionPlans] = useState<SubscriptionPlan[]>(DEFAULT_SUBSCRIPTION_PLANS);
  const [globalSystemConfig, setGlobalSystemConfig] = useState<Record<string, any> | null>(null);
  const [websiteConfig, setWebsiteConfig] = useState<Record<string, any> | null>(null);
  const [activeAdminAds, setActiveAdminAds] = useState<any[]>([]);
  const [globalCategories, setGlobalCategories] = useState<any[]>([]);

  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        const rawSub = window.localStorage.getItem('dmb_local_subscription_v1');
        if (rawSub) {
          const parsedSub = JSON.parse(rawSub);
          if (parsedSub && typeof parsedSub.planId === 'string') {
            setVendorSubscriptionState(parsedSub);
          }
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const setVendorSubscription = (sub: VendorSubscription | null) => {
    setVendorSubscriptionState(sub);
    try {
      if (typeof window !== 'undefined') {
        if (sub) {
          window.localStorage.setItem('dmb_local_subscription_v1', JSON.stringify(sub));
        } else {
          window.localStorage.removeItem('dmb_local_subscription_v1');
        }
      }
    } catch {
      // ignore storage errors
    }
  };
  
  const [appointments, setAppointments] = useState<any[]>([]);
  const [contacts, setContacts] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [passwords, setPasswords] = useState<any[]>([]);
  const [reminders, setReminders] = useState<any[]>([]);
  const [drawings, setDrawings] = useState<any[]>([]);
  const [voiceMemos, setVoiceMemos] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);

  const t = (key: string) => {
    if (!key) return '';
    const k = key.toLowerCase().trim();
    return TRANSLATIONS[language]?.[k] || TRANSLATIONS['EN']?.[k] || key;
  };

  const currentUser = useMemo(() => {
      if (firebaseUser) return { uid: firebaseUser.uid, displayName: firebaseUser.displayName || 'Vendor Node', email: firebaseUser.email || '', isGuest: false };
      if (isGuestMode) {
        return {
          uid: 'GUEST_NODE',
          displayName: guestProfileState?.name || 'Guest Explorer',
          businessName: guestProfileState?.businessName || 'Demo Business Hub',
          businessType: guestProfileState?.businessType || 'Retail / Product Store',
          email: guestProfileState?.email || '',
          phoneNumber: guestProfileState?.phone || '',
          referralId: guestProfileState?.referralId || '',
          referralLocked: Boolean(guestProfileState?.referralLocked),
          isGuest: true,
        };
      }
      return null;
  }, [firebaseUser, isGuestMode, guestProfileState]);

  // Live subscription to Admin global controls & broadcasts (system_config/global)
  useEffect(() => {
    if (!firestore) return;
    const unsub = onSnapshot(
      doc(firestore, 'system_config', 'global'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setGlobalSystemConfig(data);
          setGlobalFeatureLocks(data.globalLocks || {});
        }
      },
      (error) => {
        console.warn('Global system config listener warning:', error?.code || error?.message);
      }
    );
    return () => unsub();
  }, [firestore]);

  // Live subscription to Admin public website config (system_config/website)
  useEffect(() => {
    if (!firestore) return;
    const unsub = onSnapshot(
      doc(firestore, 'system_config', 'website'),
      (snap) => {
        if (snap.exists()) {
          setWebsiteConfig(snap.data());
        }
      },
      (error) => {
        console.warn('Website config listener warning:', error?.code || error?.message);
      }
    );
    return () => unsub();
  }, [firestore]);

  // Live sync of Admin-managed Subscription Plans, Ads, and Global Categories for authenticated vendors
  useEffect(() => {
    if (!firestore || !firebaseUser) {
      setSubscriptionPlans(DEFAULT_SUBSCRIPTION_PLANS);
      setActiveAdminAds([]);
      setGlobalCategories([]);
      return;
    }

    const unsubPlans = onSnapshot(
      query(collection(firestore, 'subscription_plans'), where('isActive', '==', true), limit(20)),
      (snap) => {
        if (snap.empty) {
          setSubscriptionPlans(DEFAULT_SUBSCRIPTION_PLANS);
          return;
        }
        const livePlans: SubscriptionPlan[] = snap.docs
          .map((d, idx) => {
            const raw = d.data() as any;
            const palette: Array<'blue' | 'purple' | 'gold'> = ['blue', 'purple', 'gold'];
            const accentColor =
              raw.accentColor === 'blue' || raw.accentColor === 'purple' || raw.accentColor === 'gold'
                ? raw.accentColor
                : palette[idx % palette.length];
            const featuresList = Array.isArray(raw.features)
              ? raw.features.map((f: any) =>
                  typeof f === 'string'
                    ? { label: f, included: true }
                    : { label: String(f?.label || f?.name || ''), included: f?.included !== false }
                )
              : [];
            return {
              id: d.id,
              title: String(raw.title || raw.name || 'Subscription Plan'),
              badge: String(raw.badge || (raw.isPopular ? 'MOST POPULAR' : 'ADMIN LIVE PLAN')),
              price: Number(raw.price) || 0,
              durationDays: Number(raw.durationDays ?? raw.duration) || 30,
              durationLabel:
                raw.durationLabel ||
                (Number(raw.durationDays ?? raw.duration) === 365
                  ? '365 Days / Year'
                  : `${Number(raw.durationDays ?? raw.duration) || 30} Days`),
              subtitle: String(raw.subtitle || raw.description || 'Managed live from Admin Console'),
              accentColor,
              popular: Boolean(raw.popular || raw.isPopular),
              features:
                featuresList.length > 0
                  ? featuresList
                  : [
                      { label: 'All Standard Business Modules', included: true },
                      { label: 'Live Catalogue & Bill Book', included: true },
                    ],
            };
          })
          .sort((a, b) => a.price - b.price);
        setSubscriptionPlans(livePlans);
      },
      () => {
        setSubscriptionPlans(DEFAULT_SUBSCRIPTION_PLANS);
      }
    );

    const unsubAds = onSnapshot(
      query(collection(firestore, 'ads'), where('status', '==', 'active'), limit(10)),
      (snap) => {
        const adsList = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((a: any) => a.isActive !== false)
          .sort((a: any, b: any) => (Number(b.priority) || 0) - (Number(a.priority) || 0));
        setActiveAdminAds(adsList);
      },
      () => {}
    );

    const unsubCats = onSnapshot(
      query(collection(firestore, 'categories'), where('status', '==', 'active'), limit(50)),
      (snap) => {
        setGlobalCategories(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      () => {}
    );

    return () => {
      unsubPlans();
      unsubAds();
      unsubCats();
    };
  }, [firestore, firebaseUser?.uid]);

  useEffect(() => {
    if (!isGuestChecked) return;
    if (!firestore || !currentUser || currentUser.isGuest) {
        if (!isUserLoading) setIsDataLoaded(true);
        return;
    }
    const unsub = onSnapshot(doc(firestore, 'users', currentUser.uid), (snap) => {
        if (snap.exists()) {
            const data = snap.data();
            if (data.businessDetails) {
              setBusinessDetails({
                ...data.businessDetails,
                logo: resolveBrandLogo(data.businessDetails.logo),
              });
            }
            if (data.softwareLocks) setVendorSoftwareLocks(data.softwareLocks);
            if (data.pinnedTools) setPinnedTools(data.pinnedTools);
            if (data.wallet !== undefined) setWalletBalance(data.wallet);
            if (data.subscription && typeof data.subscription === 'object') {
              setVendorSubscriptionState(data.subscription as VendorSubscription);
            }
        }
        setIsDataLoaded(true);
    }, (error) => {
        console.error("User profile snapshot listener error:", error);
        setIsDataLoaded(true);
    });
    return () => unsub();
  }, [firestore, currentUser, isUserLoading, isGuestChecked]);

  // Global Admin locks override vendor-level settings in real time
  const softwareLocks = useMemo(() => {
    const merged: Record<string, boolean> = { ...vendorSoftwareLocks };
    Object.entries(globalFeatureLocks).forEach(([key, val]) => {
      if (val === false) {
        merged[key] = false;
      } else if (!(key in merged)) {
        merged[key] = true;
      }
    });
    return merged;
  }, [vendorSoftwareLocks, globalFeatureLocks]);

  const checkFeatureAccess = (label: string) => {
    if (globalFeatureLocks[label] === false) return false;
    if (isGuestMode) return true;
    return softwareLocks[label] !== false;
  };

  // Sync vendor's saved 24-theme choice globally via CSS custom properties (instant, no reload)
  useEffect(() => {
    if (businessDetails?.catalogueTheme) {
      applyCatalogueThemeCssVariables(businessDetails.catalogueTheme);
    }
  }, [
    businessDetails?.catalogueTheme?.colorTone,
    businessDetails?.catalogueTheme?.customAccentHex,
    businessDetails?.catalogueTheme?.surfaceMode,
    businessDetails?.catalogueTheme?.template,
  ]);

  const addToCart = (product: Product, quantity: number = 1) => {
    setOrderCart(prev => {
      // Strict vendor isolation: never mix products from two different vendors
      if (
        prev.length > 0 &&
        product.vendorId &&
        prev[0]?.vendorId &&
        prev[0].vendorId !== product.vendorId
      ) {
        return [{ ...product, quantity }];
      }
      const existing = prev.find(item => item.id === product.id);
      if (existing) return prev.map(item => item.id === product.id ? { ...item, quantity: item.quantity + quantity } : item);
      return [...prev, { ...product, quantity }];
    });
  };

  const updateCartQuantity = (id: string | number, qty: number) => {
    if (qty < 1) return removeFromCart(id);
    setOrderCart(prev => prev.map(item => item.id === id ? { ...item, quantity: qty } : item));
  };

  const removeFromCart = (productId: string | number) => setOrderCart(prev => prev.filter(item => item.id !== productId));
  const clearCart = () => setOrderCart([]);

  const addVoiceMemo = (memo: any) => setVoiceMemos(prev => [memo, ...prev]);
  const deleteVoiceMemo = (id: string) => setVoiceMemos(prev => prev.filter(m => m.id !== id));

  const value = {
    homeScreen, setHomeScreen, businessDetails, setBusinessDetails,
    cart, addToCart, removeFromCart, updateCartQuantity, clearCart, currentUser, isDataLoaded,
    softwareLocks, isGuestMode, setIsGuestMode, guestProfile: guestProfileState, setGuestProfile, appointments, setAppointments,
    contacts, notes, tasks, passwords, reminders, drawings, voiceMemos, walletBalance,
    expenses, setExpenses,
    activeOperator, setActiveOperator, language, setLanguage, t, checkFeatureAccess,
    addVoiceMemo, deleteVoiceMemo, pinnedTools, setPinnedTools,
    subscriptionPlans, vendorSubscription: vendorSubscriptionState, setVendorSubscription,
    globalSystemConfig, websiteConfig, activeAdminAds, globalCategories
  };

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState() {
  const context = useContext(AppStateContext);
  if (context === undefined) throw new Error('useAppState must be used within an AppStateProvider');
  return context;
}
