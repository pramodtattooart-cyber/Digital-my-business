
'use client';

import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { useUser, useFirebase } from '@/firebase';
import { doc, serverTimestamp, setDoc, onSnapshot } from 'firebase/firestore';
import { OFFICIAL_BRAND_LOGO, resolveBrandLogo } from '@/lib/brand-logo';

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
    'job house': "Job House",
    'ambassador dashboard': "Ambassador Hub",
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
    'job house': "रोजगार केंद्र",
    'ambassador dashboard': "राजदूत डैशबोर्ड",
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
        payoutStatus?: 'VERIFIED' | 'PENDING' | 'UNVERIFIED';
    };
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
        autoPublishApiKey?: string;
    };
    billSettings?: {
        prefix?: string;
        terms?: string;
        defaultNotes?: string;
        customerMessage?: string;
        showAftercare?: boolean;
        showSignature?: boolean;
        showArtist?: boolean;
        footerNote?: string;
        showGst?: boolean;
        currency?: string;
        currencySymbol?: string;
        signatureImage?: string;
        stampImage?: string;
    };
    cinematicPromos?: Array<{
        id: string;
        title: string;
        youtubeUrl: string;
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
  phone?: string;
};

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
            if (parsed.businessName) {
              setBusinessDetails((prev) => ({
                ...prev,
                name: parsed.businessName,
                phone: parsed.phone || prev.phone,
              }));
            }
          }
        }
        const rawGuestBiz = window.sessionStorage.getItem('dmb_guest_business_details');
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
          if (profile.businessName) {
            setBusinessDetails((prev) => ({
              ...prev,
              name: profile.businessName || prev.name,
              phone: profile.phone || prev.phone,
            }));
          }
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
  const [softwareLocks, setSoftwareLocks] = useState<Record<string, boolean>>({});
  const [pinnedTools, setPinnedTools] = useState<string[]>([]);
  const [walletBalance, setWalletBalance] = useState(0);
  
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
      if (firebaseUser) return { uid: firebaseUser.uid, displayName: firebaseUser.displayName || 'Vendor Node', isGuest: false };
      if (isGuestMode) {
        return {
          uid: 'GUEST_NODE',
          displayName: guestProfileState?.name || 'Guest Explorer',
          businessName: guestProfileState?.businessName || 'Demo Business Hub',
          phoneNumber: guestProfileState?.phone || '',
          isGuest: true,
        };
      }
      return null;
  }, [firebaseUser, isGuestMode, guestProfileState]);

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
            if (data.softwareLocks) setSoftwareLocks(data.softwareLocks);
            if (data.pinnedTools) setPinnedTools(data.pinnedTools);
            if (data.wallet !== undefined) setWalletBalance(data.wallet);
        }
        setIsDataLoaded(true);
    }, (error) => {
        console.error("User profile snapshot listener error:", error);
        setIsDataLoaded(true);
    });
    return () => unsub();
  }, [firestore, currentUser, isUserLoading, isGuestChecked]);

  const checkFeatureAccess = (label: string) => {
    if (isGuestMode) return true;
    if (currentUser && !currentUser.isGuest) return true;
    return softwareLocks[label] !== false;
  };

  const addToCart = (product: Product, quantity: number = 1) => {
    setOrderCart(prev => {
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
    addVoiceMemo, deleteVoiceMemo, pinnedTools, setPinnedTools
  };

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState() {
  const context = useContext(AppStateContext);
  if (context === undefined) throw new Error('useAppState must be used within an AppStateProvider');
  return context;
}
