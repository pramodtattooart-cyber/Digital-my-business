'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BadgeCheck,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Eye,
  Facebook,
  FileText,
  Flame,
  Globe,
  Image as ImageIcon,
  Instagram,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  MessageSquare,
  Minus,
  Package,
  Phone,
  Play,
  Plus,
  RotateCcw,
  Search,
  Shield,
  ShoppingBag,
  ShoppingCart,
  Star,
  Trash2,
  Twitter,
  Youtube,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { resolveVendorCatalogueUrls } from '@/lib/catalogue-sharing';
import { resolveCatalogueThemeStyles, type CatalogueThemeConfig } from '@/lib/catalogue-themes';
import {
  PromoVideoSlider,
  getCombinedPromoVideos,
  type PromoVideoEntry,
} from '@/components/app/promo-video-slider';
import { GoogleBusinessMap } from '@/components/app/google-business-map';
import { useFirebase, useUser } from '@/firebase';
import { collection, doc, getDoc, getDocs, limit, query } from 'firebase/firestore';
import { readLocalCatalogItems } from '@/lib/local-catalog-store';
import { CatalogueLiveChatWidget } from '@/components/public/catalogue-live-chat-widget';

export interface PublicCatalogueVariant {
  id?: string;
  label?: string;
  value?: string;
  price?: number;
}

export interface PublicCatalogueItem {
  id: string;
  name: string;
  price?: number;
  mrp?: number;
  category?: string;
  type?: string;
  sku?: string;
  stock?: string;
  duration?: string;
  bookingEnabled?: boolean;
  description?: string;
  image?: string;
  images?: string[];
  variants?: PublicCatalogueVariant[];
  isDhamakaOffer?: boolean;
}

export interface PublicGoogleGalleryPhoto {
  id?: string;
  uri: string;
  title?: string;
  price?: number | null;
  mrp?: number | null;
  category?: string;
  type?: string;
  description?: string;
  attribution?: { displayName?: string; uri?: string } | null;
}

export interface PublicVendorCatalogueRecord {
  vendorId?: string;
  businessName?: string;
  tagline?: string;
  category?: string;
  description?: string;
  seoTitle?: string;
  seoDescription?: string;
  city?: string;
  state?: string;
  pincode?: string;
  address?: string;
  publicPhone?: string;
  whatsapp?: string;
  website?: string;
  logo?: string;
  banner?: string;
  banners?: string[];
  coverImage?: string;
  thumbnailPoster?: string;
  customDomain?: string;
  verifiedSubdomain?: string;
  verifiedSubdomainHost?: string;
  domainStatus?: string;
  googlePlaceId?: string;
  googleMapsUri?: string;
  googleDirectionsUri?: string;
  latitude?: number | null;
  longitude?: number | null;
  googleRating?: number | null;
  googleReviewCount?: number;
  googleReviews?: Array<{
    author?: string;
    rating?: number;
    text?: string;
    relativeTime?: string;
  }>;
  googleOpeningHoursText?: string[];
  googleGalleryPhotos?: PublicGoogleGalleryPhoto[];
  promoVideos?: PromoVideoEntry[];
  instagramShowcase?: {
    username?: string;
    profileUrl?: string;
    videos?: Array<{
      id?: string;
      title?: string;
      url?: string;
      thumbnailUrl?: string;
      views?: number;
    }>;
  } | null;
  policies?: {
    termsAndConditions?: string;
    privacyPolicy?: string;
    returnPolicy?: string;
  };
  socialLinks?: Record<string, string>;
  catalogItems?: PublicCatalogueItem[];
  catalogueTheme?: CatalogueThemeConfig;
  updatedAt?: string;
}

type PolicyKey = 'termsAndConditions' | 'privacyPolicy' | 'returnPolicy';

const POLICY_TITLES: Record<PolicyKey, string> = {
  termsAndConditions: 'Terms & Conditions',
  privacyPolicy: 'Privacy Policy',
  returnPolicy: 'Return & Refund Policy',
};

interface PublicCartEntry {
  key: string;
  id: string;
  name: string;
  price: number;
  image?: string;
  qty: number;
}

function sanitizeSafeUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

export function PublicCatalogueView({
  vendor: initialVendor,
  vendorId,
}: {
  vendor: PublicVendorCatalogueRecord | null;
  vendorId: string;
}) {
  const { firestore } = useFirebase();
  const { user, isUserLoading } = useUser();

  const [resolvedVendor, setResolvedVendor] = useState<PublicVendorCatalogueRecord | null>(
    initialVendor
  );
  const [isHydrating, setIsHydrating] = useState<boolean>(!initialVendor);
  const [runtimeOrigin, setRuntimeOrigin] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All Items');
  const [posterIndex, setPosterIndex] = useState(0);
  const [isPosterPaused, setIsPosterPaused] = useState(false);
  const [dhamakaIndex, setDhamakaIndex] = useState(0);
  const [isDhamakaPaused, setIsDhamakaPaused] = useState(false);
  const [cart, setCart] = useState<PublicCartEntry[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerNote, setCustomerNote] = useState('');
  const [cartError, setCartError] = useState('');
  const [orderReceipt, setOrderReceipt] = useState<{
    orderId: string;
    total: number;
    count: number;
    customerName: string;
    whatsappHref: string;
  } | null>(null);

  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [bookingService, setBookingService] = useState('');
  const [bookingDate, setBookingDate] = useState('');
  const [bookingTime, setBookingTime] = useState('');
  const [bookingName, setBookingName] = useState('');
  const [bookingPhone, setBookingPhone] = useState('');
  const [bookingError, setBookingError] = useState('');
  const [bookingReceipt, setBookingReceipt] = useState<{
    bookingId: string;
    service: string;
    date: string;
    time: string;
    name: string;
    whatsappHref: string;
  } | null>(null);

  const [activeDetailItem, setActiveDetailItem] = useState<PublicCatalogueItem | null>(null);
  const [selectedDetailImageIdx, setSelectedDetailImageIdx] = useState(0);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState<number | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<PublicGoogleGalleryPhoto | null>(null);
  const [activePolicyModal, setActivePolicyModal] = useState<PolicyKey | null>(null);

  const dhamakaSliderRef = useRef<HTMLDivElement | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setRuntimeOrigin(window.location.origin);
    }
  }, []);

  useEffect(() => {
    if (initialVendor) {
      setResolvedVendor(initialVendor);
      setIsHydrating(false);
      return;
    }

    let active = true;
    const hydratePublicStorefront = async () => {
      setIsHydrating(true);
      try {
        // 1. Live client-side Firestore lookup on public_vendor_seo/{vendorId} (publicly readable)
        if (firestore && vendorId && /^[a-zA-Z0-9_.\-]{2,128}$/.test(vendorId)) {
          try {
            const publicSnap = await getDoc(doc(firestore, 'public_vendor_seo', vendorId));
            if (active && publicSnap.exists()) {
              setResolvedVendor({
                vendorId,
                ...(publicSnap.data() as PublicVendorCatalogueRecord),
              });
              setIsHydrating(false);
              return;
            }
          } catch {
            // proceed to fallback
          }
        }

        // 1b. Live server snapshot lookup (/api/catalogue/publish) for instant cross-device & guest sync
        if (vendorId && /^[a-zA-Z0-9_.\-]{2,128}$/.test(vendorId)) {
          try {
            const res = await fetch(`/api/catalogue/publish?vendorId=${encodeURIComponent(vendorId)}`, {
              cache: 'no-store',
            });
            if (res.ok) {
              const json = await res.json();
              if (active && json?.vendor) {
                setResolvedVendor({
                  vendorId,
                  ...(json.vendor as PublicVendorCatalogueRecord),
                });
                setIsHydrating(false);
                return;
              }
            }
          } catch {
            // proceed to fallback
          }
        }

        if (firestore && vendorId && /^[a-zA-Z0-9_.\-]{2,128}$/.test(vendorId)) {

          // 2. If signed-in owner is opening their own link before public sync finished, read private owner profile read-only
          if (user?.uid && user.uid === vendorId) {
            try {
              const [userSnap, itemsSnap] = await Promise.all([
                getDoc(doc(firestore, 'users', vendorId)),
                getDocs(query(collection(firestore, 'users', vendorId, 'items'), limit(60))),
              ]);
              if (active && userSnap.exists()) {
                const biz = (userSnap.data()?.businessDetails || {}) as Record<string, any>;
                const ownerItems: PublicCatalogueItem[] = itemsSnap.docs.map((d) => {
                  const data = d.data() as any;
                  return {
                    id: d.id,
                    name: String(data?.name || 'Item'),
                    price: Number(data?.price || 0),
                    mrp: Number(data?.mrp || 0),
                    category: String(data?.category || ''),
                    type: String(data?.type || 'Product'),
                    sku: String(data?.sku || ''),
                    stock: String(data?.stock || ''),
                    duration: String(data?.duration || ''),
                    bookingEnabled: Boolean(data?.bookingEnabled),
                    description: String(data?.description || ''),
                    image: String(data?.images?.[0] || data?.image || ''),
                    images: Array.isArray(data?.images) ? data.images : data?.image ? [data.image] : [],
                    variants: Array.isArray(data?.variants) ? data.variants : [],
                    isDhamakaOffer: Boolean(data?.isDhamakaOffer),
                  };
                });
                const banners: string[] = [];
                if (Array.isArray(biz.banners)) {
                  biz.banners.forEach((b: unknown) => {
                    if (typeof b === 'string' && b.trim() && !banners.includes(b.trim())) banners.push(b.trim());
                  });
                }
                if (typeof biz.banner === 'string' && biz.banner.trim() && !banners.includes(biz.banner.trim())) {
                  banners.push(biz.banner.trim());
                }
                setResolvedVendor({
                  vendorId,
                  businessName: biz.name || user.displayName || 'My Live Store',
                  tagline: biz.tagline || '',
                  category: biz.category || '',
                  description: biz.description || '',
                  city: biz.city || '',
                  state: biz.state || '',
                  pincode: biz.pincode || '',
                  address: biz.address || '',
                  publicPhone: biz.phone || '',
                  whatsapp: biz.onlineRadar?.whatsappNumber || biz.socialLinks?.whatsapp || biz.phone || '',
                  website: biz.onlineRadar?.websiteUrl || biz.website || '',
                  logo: biz.logo || '',
                  banner: banners[0] || '',
                  banners,
                  coverImage: banners[0] || '',
                  customDomain: biz.customDomain || '',
                  verifiedSubdomain: biz.verifiedSubdomain || '',
                  domainStatus: biz.domainStatus || 'SUBDOMAIN_ACTIVE',
                  googlePlaceId: biz.googlePlaceId || '',
                  googleMapsUri: biz.googleMapsUri || '',
                  googleDirectionsUri: biz.googleDirectionsUri || '',
                  latitude: typeof biz.latitude === 'number' ? biz.latitude : null,
                  longitude: typeof biz.longitude === 'number' ? biz.longitude : null,
                  googleRating: typeof biz.googleRating === 'number' ? biz.googleRating : null,
                  googleReviewCount: Number(biz.googleReviewCount || 0),
                  googleReviews: Array.isArray(biz.googleReviews) ? biz.googleReviews : [],
                  googleOpeningHoursText: Array.isArray(biz.googleOpeningHoursText) ? biz.googleOpeningHoursText : [],
                  googleGalleryPhotos: Array.isArray(biz.googleCataloguePhotos) ? biz.googleCataloguePhotos : [],
                  promoVideos: getCombinedPromoVideos(biz),
                  instagramShowcase: biz.instagramShowcase || null,
                  policies: biz.policies || {},
                  socialLinks: biz.socialLinks || {},
                  catalogItems: ownerItems,
                  catalogueTheme: biz.catalogueTheme,
                });
                setIsHydrating(false);
                return;
              }
            } catch {
              // ignore owner fallback error
            }
          }
        }

        // 3. Same-browser Guest / Demo read-only preview fallback
        if (typeof window !== 'undefined' && (vendorId === 'GUEST_NODE' || vendorId === 'demo-vendor')) {
          try {
            const rawGuest =
              window.localStorage.getItem('dmb_guest_business_details') ||
              window.sessionStorage.getItem('dmb_guest_business_details');
            const localItems = readLocalCatalogItems();
            if (rawGuest || localItems.length > 0) {
              const biz = rawGuest ? JSON.parse(rawGuest) : {};
              const banners: string[] = [];
              if (Array.isArray(biz.banners)) {
                biz.banners.forEach((b: unknown) => {
                  if (typeof b === 'string' && b.trim() && !banners.includes(b.trim())) banners.push(b.trim());
                });
              }
              if (typeof biz.banner === 'string' && biz.banner.trim() && !banners.includes(biz.banner.trim())) {
                banners.push(biz.banner.trim());
              }
              if (active) {
                setResolvedVendor({
                  vendorId,
                  businessName: biz.name || 'Live Digital Catalogue',
                  tagline: biz.tagline || '',
                  category: biz.category || '',
                  description: biz.description || '',
                  city: biz.city || '',
                  state: biz.state || '',
                  pincode: biz.pincode || '',
                  address: biz.address || '',
                  publicPhone: biz.phone || '',
                  whatsapp: biz.onlineRadar?.whatsappNumber || biz.socialLinks?.whatsapp || biz.phone || '',
                  website: biz.onlineRadar?.websiteUrl || biz.website || '',
                  logo: biz.logo || '',
                  banner: banners[0] || '',
                  banners,
                  coverImage: banners[0] || '',
                  googleMapsUri: biz.googleMapsUri || '',
                  latitude: typeof biz.latitude === 'number' ? biz.latitude : null,
                  longitude: typeof biz.longitude === 'number' ? biz.longitude : null,
                  googleRating: typeof biz.googleRating === 'number' ? biz.googleRating : null,
                  googleReviewCount: Number(biz.googleReviewCount || 0),
                  promoVideos: getCombinedPromoVideos(biz),
                  policies: biz.policies || {},
                  socialLinks: biz.socialLinks || {},
                  catalogItems: localItems.map((it: any) => ({
                    id: String(it.id),
                    name: String(it.name || 'Item'),
                    price: Number(it.price || 0),
                    mrp: Number(it.mrp || 0),
                    category: String(it.category || ''),
                    type: String(it.type || 'Product'),
                    description: String(it.description || ''),
                    image: String(it.images?.[0] || it.image || ''),
                    images: Array.isArray(it.images) ? it.images : it.image ? [it.image] : [],
                    isDhamakaOffer: Boolean(it.isDhamakaOffer),
                  })),
                  catalogueTheme: biz.catalogueTheme,
                });
              }
            }
          } catch {
            // ignore storage errors
          }
        }
      } finally {
        if (active) setIsHydrating(false);
      }
    };

    if (!isUserLoading) {
      void hydratePublicStorefront();
    }
    return () => {
      active = false;
    };
  }, [initialVendor, firestore, vendorId, user?.uid, user?.displayName, isUserLoading]);

  const vendor = resolvedVendor;

  const theme = useMemo(
    () => resolveCatalogueThemeStyles(vendor?.catalogueTheme),
    [vendor?.catalogueTheme]
  );

  const posters = useMemo(() => {
    if (!vendor) return [];
    const list: string[] = [];
    const seen = new Set<string>();
    const push = (val?: string) => {
      if (typeof val !== 'string') return;
      const t = val.trim();
      if (!t || seen.has(t)) return;
      seen.add(t);
      list.push(t);
    };
    if (Array.isArray(vendor.banners)) vendor.banners.forEach(push);
    push(vendor.coverImage);
    push(vendor.banner);
    return list;
  }, [vendor]);

  useEffect(() => {
    if (posters.length <= 1 || isPosterPaused) return;
    const timer = window.setInterval(() => {
      setPosterIndex((prev) => (prev + 1) % posters.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [posters.length, isPosterPaused]);

  const items = useMemo(
    () => (Array.isArray(vendor?.catalogItems) ? vendor!.catalogItems! : []),
    [vendor]
  );

  const dhamakaItems = useMemo(
    () => items.filter((item) => item.isDhamakaOffer === true),
    [items]
  );

  useEffect(() => {
    if (dhamakaItems.length <= 1 || isDhamakaPaused) return;
    const interval = window.setInterval(() => {
      const el = dhamakaSliderRef.current;
      if (!el) return;
      const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
      if (maxScroll <= 4 || el.scrollLeft >= maxScroll - 8) {
        el.scrollTo({ left: 0, behavior: 'smooth' });
        setDhamakaIndex(0);
      } else {
        el.scrollTo({ left: Math.min(maxScroll, el.scrollLeft + 204), behavior: 'smooth' });
        setDhamakaIndex((prev) => (prev + 1) % dhamakaItems.length);
      }
    }, 3500);
    return () => window.clearInterval(interval);
  }, [dhamakaItems.length, isDhamakaPaused]);

  const categories = useMemo(() => {
    const counts: Record<string, number> = { 'All Items': items.length };
    items.forEach((item) => {
      const cat = item.category || 'General';
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return Object.entries(counts).map(([name, count]) => ({ name, count }));
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const matchesCat = activeCategory === 'All Items' || (item.category || 'General') === activeCategory;
      const matchesSearch =
        !q ||
        (item.name || '').toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q) ||
        (item.category || '').toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [items, activeCategory, searchQuery]);

  // Customer-only loading / fallback state when catalogue hasn't been synced yet (ZERO workspace/admin links)
  if (!vendor) {
    if (isHydrating) {
      return (
        <main className="min-h-screen bg-[#0b1018] text-white flex items-center justify-center p-6">
          <div className="max-w-sm w-full rounded-3xl bg-[#131b29] border-2 border-amber-500/40 p-8 text-center space-y-4 shadow-2xl">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center">
              <ShoppingBag className="w-7 h-7 text-amber-400 animate-pulse" />
            </div>
            <h1 className="text-lg sm:text-xl font-black uppercase text-amber-300">
              Opening Live Catalogue...
            </h1>
            <p className="text-xs sm:text-sm text-slate-300">
              Loading store products, offers, photos &amp; booking details.
            </p>
          </div>
        </main>
      );
    }

    return (
      <main className="min-h-screen bg-[#0b1018] text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl bg-[#131b29] border-2 border-amber-500/60 p-8 text-center space-y-4 shadow-2xl">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center">
            <ShoppingBag className="w-7 h-7 text-amber-400" />
          </div>
          <h1 className="text-xl sm:text-2xl font-black uppercase text-amber-300">
            Live Catalogue Updating
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            This store&apos;s digital catalogue is being prepared. Please refresh this page in a few moments to view products, prices, and booking options.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black uppercase text-xs"
          >
            Refresh Catalogue
          </button>
        </div>
      </main>
    );
  }

  const businessName = vendor.businessName || 'Verified Store';
  const urls = resolveVendorCatalogueUrls({ ...vendor, name: businessName }, vendorId, runtimeOrigin);

  const rawWhatsapp = String(vendor.whatsapp || vendor.publicPhone || '').trim();
  const waDigits = rawWhatsapp.replace(/[^0-9]/g, '');
  const waBase = waDigits
    ? `https://wa.me/${waDigits.length === 10 ? `91${waDigits}` : waDigits}`
    : '';
  const cleanPhone = String(vendor.publicPhone || '').replace(/[^0-9+]/g, '');

  const safeMapsUrl = sanitizeSafeUrl(vendor.googleMapsUri);
  const safeWebsite = sanitizeSafeUrl(vendor.website);
  const fbUrl = sanitizeSafeUrl(vendor.socialLinks?.facebook);
  const igUrl = sanitizeSafeUrl(
    vendor.socialLinks?.instagram ||
      vendor.instagramShowcase?.profileUrl ||
      (vendor.instagramShowcase?.username
        ? `https://instagram.com/${vendor.instagramShowcase.username.replace(/^@/, '')}`
        : '')
  );
  const ytUrl = sanitizeSafeUrl(
    vendor.socialLinks?.youtube || vendor.promoVideos?.[0]?.youtubeUrl
  );
  const twUrl = sanitizeSafeUrl(vendor.socialLinks?.twitter);

  const socialItems = [
    {
      key: 'facebook',
      label: 'Facebook',
      href: fbUrl,
      bgClass: 'bg-[#1877F2] hover:bg-[#166FE5] text-white border-[#1155B5]',
      icon: <Facebook className="w-4 h-4" />,
    },
    {
      key: 'instagram',
      label: 'Instagram',
      href: igUrl,
      bgClass: 'bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] hover:opacity-90 text-white border-[#B41E65]',
      icon: <Instagram className="w-4 h-4" />,
    },
    {
      key: 'youtube',
      label: 'YouTube',
      href: ytUrl,
      bgClass: 'bg-[#FF0000] hover:bg-[#DC0000] text-white border-[#B30000]',
      icon: <Youtube className="w-4 h-4" />,
    },
    {
      key: 'whatsapp',
      label: 'WhatsApp',
      href: waBase,
      bgClass: 'bg-[#25D366] hover:bg-[#1EBE5D] text-white border-[#168A41]',
      icon: <MessageCircle className="w-4 h-4" />,
    },
    {
      key: 'twitter',
      label: 'Twitter / X',
      href: twUrl,
      bgClass: 'bg-slate-900 hover:bg-black text-white border-slate-700',
      icon: <Twitter className="w-4 h-4" />,
    },
    {
      key: 'website',
      label: 'Website',
      href: safeWebsite,
      bgClass: 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-800',
      icon: <Globe className="w-4 h-4" />,
    },
  ].filter((s) => Boolean(s.href));

  const promoVideos = Array.isArray(vendor.promoVideos) ? vendor.promoVideos : [];
  const googleGallery = Array.isArray(vendor.googleGalleryPhotos) ? vendor.googleGalleryPhotos : [];
  const igVideos = Array.isArray(vendor.instagramShowcase?.videos) ? vendor.instagramShowcase!.videos! : [];
  const hasGoogleLocation =
    typeof vendor.latitude === 'number' && typeof vendor.longitude === 'number';

  const addItemToCart = (entry: { id: string; name: string; price: number; image?: string }, openDrawer = false) => {
    const key = `${entry.id}::${entry.name}`;
    setCart((prev) => {
      const existing = prev.find((c) => c.key === key);
      if (existing) {
        return prev.map((c) => (c.key === key ? { ...c, qty: c.qty + 1 } : c));
      }
      return [...prev, { key, id: entry.id, name: entry.name, price: entry.price, image: entry.image, qty: 1 }];
    });
    if (openDrawer) setIsCartOpen(true);
  };

  const updateCartQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.key === key ? { ...c, qty: c.qty + delta } : c))
        .filter((c) => c.qty > 0)
    );
  };

  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);
  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  const buildCartWhatsAppHref = () => {
    if (!waBase) return '';
    const lines = [
      `Hello *${businessName}*, I would like to place an order from your Live Catalogue:`,
      '',
      ...cart.map(
        (c, i) =>
          `${i + 1}. ${c.name} × ${c.qty}${c.price > 0 ? ` = ₹${(c.price * c.qty).toLocaleString('en-IN')}` : ''}`
      ),
      '',
      cartTotal > 0 ? `*Total Amount:* ₹${cartTotal.toLocaleString('en-IN')}` : '',
      customerName.trim() ? `*Name:* ${customerName.trim()}` : '',
      customerPhone.trim() ? `*Phone:* ${customerPhone.trim()}` : '',
      customerNote.trim() ? `*Address / Note:* ${customerNote.trim()}` : '',
      '',
      `Catalogue: ${urls.catalogueUrl}`,
    ].filter(Boolean);
    return `${waBase}?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  const buildBookingWhatsAppHref = () => {
    if (!waBase) return '';
    const lines = [
      `Hello *${businessName}*, I would like to book an appointment:`,
      bookingService.trim() ? `*Service / Item:* ${bookingService.trim()}` : '',
      bookingDate.trim() ? `*Preferred Date:* ${bookingDate.trim()}` : '',
      bookingTime.trim() ? `*Preferred Time:* ${bookingTime.trim()}` : '',
      bookingName.trim() ? `*My Name:* ${bookingName.trim()}` : '',
      bookingPhone.trim() ? `*My Phone:* ${bookingPhone.trim()}` : '',
      `Catalogue: ${urls.catalogueUrl}`,
    ].filter(Boolean);
    return `${waBase}?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  const openBookingFor = (serviceLabel = '') => {
    setBookingService(serviceLabel);
    setBookingError('');
    setBookingReceipt(null);
    setIsBookingOpen(true);
  };

  const handleConfirmOrder = () => {
    if (cart.length === 0) return;
    if (!customerName.trim() || !customerPhone.trim()) {
      setCartError('Please enter your name and mobile number to confirm your order.');
      return;
    }
    setCartError('');
    const orderId = `ORD-${Math.floor(100000 + Math.random() * 900000)}`;
    const whatsappHref = buildCartWhatsAppHref();
    setOrderReceipt({
      orderId,
      total: cartTotal,
      count: cartCount,
      customerName: customerName.trim(),
      whatsappHref,
    });
    setCart([]);
  };

  const handleConfirmBooking = () => {
    if (!bookingName.trim() || !bookingPhone.trim()) {
      setBookingError('Please enter your name and mobile number to confirm your booking.');
      return;
    }
    setBookingError('');
    const bookingId = `BK-${Math.floor(100000 + Math.random() * 900000)}`;
    const whatsappHref = buildBookingWhatsAppHref();
    setBookingReceipt({
      bookingId,
      service: bookingService.trim() || `${businessName} Appointment`,
      date: bookingDate || 'Flexible Date',
      time: bookingTime || 'Flexible Time',
      name: bookingName.trim(),
      whatsappHref,
    });
  };

  const scrollDhamakaBy = (direction: 'left' | 'right') => {
    const el = dhamakaSliderRef.current;
    if (!el || dhamakaItems.length <= 1) return;
    const step = 204;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    if (direction === 'right') {
      if (el.scrollLeft >= maxScroll - 8) {
        el.scrollTo({ left: 0, behavior: 'smooth' });
        setDhamakaIndex(0);
      } else {
        el.scrollTo({ left: Math.min(maxScroll, el.scrollLeft + step), behavior: 'smooth' });
        setDhamakaIndex((prev) => (prev + 1) % dhamakaItems.length);
      }
    } else {
      if (el.scrollLeft <= 8) {
        el.scrollTo({ left: maxScroll, behavior: 'smooth' });
        setDhamakaIndex(dhamakaItems.length - 1);
      } else {
        el.scrollTo({ left: Math.max(0, el.scrollLeft - step), behavior: 'smooth' });
        setDhamakaIndex((prev) => (prev - 1 + dhamakaItems.length) % dhamakaItems.length);
      }
    }
  };

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Store',
    name: businessName,
    description: vendor.seoDescription || vendor.description || '',
    url: urls.catalogueUrl,
    image: posters[0] || vendor.logo || undefined,
    telephone: vendor.publicPhone || undefined,
    address: {
      '@type': 'PostalAddress',
      streetAddress: vendor.address || '',
      addressLocality: vendor.city || '',
      addressRegion: vendor.state || '',
      postalCode: vendor.pincode || '',
      addressCountry: 'IN',
    },
  };

  return (
    <div
      className="min-h-screen font-sans overflow-x-hidden flex flex-col transition-colors duration-300"
      style={{ backgroundColor: theme.pageBg, color: theme.textPrimary }}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* 1. TOP STICKY WEBSITE HEADER (CLIENT LOGO + SEARCH + CART + WHATSAPP — ZERO ADMIN/UPLOAD CONTROLS) */}
      <header
        className="text-white border-b-[3px] sticky top-0 z-50 shadow-[0_10px_30px_rgba(0,0,0,0.45)]"
        style={{ background: theme.headerBg, borderBottomColor: theme.accent }}
      >
        <div className="max-w-[1400px] mx-auto px-3 sm:px-8 py-2.5 sm:py-3 flex items-center justify-between gap-3">
          {/* Client Logo & Store Name */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="h-11 sm:h-12 min-w-[44px] max-w-[160px] px-1.5 rounded-xl bg-white border-2 flex items-center justify-center overflow-hidden shrink-0"
              style={{ borderColor: theme.accentLight, boxShadow: `0 4px 0 ${theme.accentDark}` }}
            >
              {vendor.logo ? (
                <img
                  src={vendor.logo}
                  alt={businessName}
                  className="h-9 sm:h-10 w-auto max-w-[145px] object-contain"
                />
              ) : (
                <span className="text-sm font-black text-slate-950 px-2">
                  {businessName.slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-base font-black uppercase tracking-tight text-white truncate">
                {businessName}
              </p>
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Official Live Catalogue
              </span>
            </div>
          </div>

          {/* Center Search Bar */}
          <div className="hidden md:flex flex-1 max-w-md mx-3 relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search products, services, offers..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-10 bg-white/10 border border-white/20 rounded-full pl-10 text-xs font-semibold text-white placeholder:text-gray-400"
            />
          </div>

          {/* Right Customer Actions (WhatsApp, Call, Cart) */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {waBase && (
              <a
                href={`${waBase}?text=${encodeURIComponent(`Hi ${businessName}, I am browsing your Live Catalogue (${urls.catalogueUrl}) and have an inquiry.`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 h-10 px-3 sm:px-4 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-slate-950 font-black uppercase text-[11px] shadow-[0_3px_0_#15803D]"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">WhatsApp</span>
              </a>
            )}

            {cleanPhone && (
              <a
                href={`tel:${cleanPhone}`}
                className="hidden sm:inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs border border-white/20"
              >
                <Phone className="w-3.5 h-3.5 text-amber-400" />
                Call
              </a>
            )}

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              aria-label="Open Cart"
              className="relative h-10 w-10 sm:h-11 sm:w-11 rounded-xl bg-white/10 hover:bg-white/20 border-2 border-amber-400/50 flex items-center justify-center transition-colors"
            >
              <ShoppingCart className="w-5 h-5 text-[#FF8C00]" />
              {cartCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 h-5 min-w-[20px] px-1 bg-red-600 text-white rounded-full text-[10px] font-black flex items-center justify-center border-2 border-[#0c111b]">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full">
        {/* 2. READ-ONLY SLIDING MULTI-POSTER COVER BANNER + GOLDEN RIBBON IDENTITY STRIP */}
        <section className="w-full bg-white border-b-2 border-black/10 shadow-sm">
          {/* Multi-Poster Sliding Cover (ZERO Upload/Manage buttons) */}
          <div
            className="relative w-full h-[210px] sm:h-[310px] md:h-[370px] overflow-hidden bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#0d1117] select-none"
            onMouseEnter={() => setIsPosterPaused(true)}
            onMouseLeave={() => setIsPosterPaused(false)}
            onTouchStart={(e) => {
              setIsPosterPaused(true);
              touchStartXRef.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              const startX = touchStartXRef.current;
              const endX = e.changedTouches[0]?.clientX ?? null;
              touchStartXRef.current = null;
              if (startX !== null && endX !== null && posters.length > 1) {
                const delta = startX - endX;
                if (Math.abs(delta) > 40) {
                  setPosterIndex((prev) =>
                    delta > 0 ? (prev + 1) % posters.length : (prev - 1 + posters.length) % posters.length
                  );
                }
              }
              setIsPosterPaused(false);
            }}
          >
            {posters.length > 0 ? (
              <>
                <div
                  className="flex w-full h-full transition-transform duration-700 ease-out"
                  style={{ transform: `translateX(-${posterIndex * 100}%)` }}
                >
                  {posters.map((src, idx) => (
                    <div key={`${idx}-${src.slice(0, 24)}`} className="w-full h-full shrink-0 relative">
                      <img
                        src={src}
                        alt={`${businessName} Banner ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/20 pointer-events-none" />

                {posters.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setPosterIndex((prev) => (prev - 1 + posters.length) % posters.length)}
                      aria-label="Previous banner"
                      className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-20 h-9 w-9 sm:h-11 sm:w-11 rounded-full bg-black/55 hover:bg-black/80 text-white border border-white/25 flex items-center justify-center backdrop-blur-sm shadow-lg"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPosterIndex((prev) => (prev + 1) % posters.length)}
                      aria-label="Next banner"
                      className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-20 h-9 w-9 sm:h-11 sm:w-11 rounded-full bg-black/55 hover:bg-black/80 text-white border border-white/25 flex items-center justify-center backdrop-blur-sm shadow-lg"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                    <div className="absolute bottom-3 sm:bottom-4 right-3 sm:right-6 z-20 flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/60 backdrop-blur-md border border-white/20">
                      <div className="flex items-center gap-1.5">
                        {posters.map((_, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setPosterIndex(idx)}
                            aria-label={`Slide ${idx + 1}`}
                            className={cn(
                              'h-2 rounded-full transition-all',
                              posterIndex === idx ? 'w-6 bg-amber-400' : 'w-2 bg-white/45 hover:bg-white/80'
                            )}
                          />
                        ))}
                      </div>
                      <span className="text-[10px] font-black text-white/90 pl-1 border-l border-white/20">
                        {posterIndex + 1}/{posters.length}
                      </span>
                    </div>
                  </>
                )}
              </>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-center px-6 gap-2 bg-gradient-to-br from-slate-900 via-slate-800 to-amber-950">
                <h2 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-amber-300">
                  {businessName}
                </h2>
                {vendor.category && (
                  <p className="text-xs sm:text-sm font-bold uppercase tracking-widest text-slate-300">
                    {vendor.category}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Dynamic Theme & Design Identity Strip (Synced with Vendor Selected Style & Color Tone) */}
          <div className="w-full px-3 sm:px-6 py-3 sm:py-4" style={{ backgroundColor: theme.pageBg }}>
            <div
              className={cn(
                'max-w-[1400px] mx-auto relative overflow-visible transition-all duration-300',
                theme.templateMeta.identityVariant === 'classic-ribbon'
                  ? 'rounded-2xl border-[3px] shadow-xl'
                  : theme.templateMeta.identityVariant === 'centered-editorial'
                  ? 'rounded-3xl border shadow-md'
                  : 'rounded-2xl border-2 shadow-md'
              )}
              style={{
                background: theme.identityBg,
                borderColor: theme.identityBorder,
              }}
            >
              <div
                className={cn(
                  'w-full',
                  theme.templateMeta.identityVariant === 'classic-ribbon'
                    ? 'h-2 rounded-t-[13px]'
                    : theme.templateMeta.identityVariant === 'centered-editorial'
                    ? 'h-1.5 rounded-t-[22px]'
                    : 'h-1.5 rounded-t-[14px]'
                )}
                style={{ background: theme.ribbonGradient }}
              />

              <div className="px-4 sm:px-8 pt-3 sm:pt-4 pb-5 sm:pb-6">
                <div
                  className={cn(
                    'flex gap-5',
                    theme.templateMeta.identityVariant === 'centered-editorial'
                      ? 'flex-col items-center text-center'
                      : 'flex-col md:flex-row md:items-center justify-between'
                  )}
                >
                  {/* Left / Center: Overlapping Circular Logo + Business Info */}
                  <div
                    className={cn(
                      'flex gap-4 sm:gap-6 min-w-0',
                      theme.templateMeta.identityVariant === 'centered-editorial'
                        ? 'flex-col items-center text-center'
                        : 'flex-col sm:flex-row sm:items-start text-left'
                    )}
                  >
                    <div
                      className={cn(
                        'relative shrink-0 z-10 w-24 h-24 sm:w-32 sm:h-32 md:w-36 md:h-36',
                        theme.templateMeta.identityVariant === 'centered-editorial'
                          ? '-mt-16 sm:-mt-20'
                          : '-mt-14 sm:-mt-20'
                      )}
                    >
                      <div
                        className="w-full h-full rounded-full border-4 bg-white shadow-2xl overflow-hidden flex items-center justify-center"
                        style={{ borderColor: theme.accent }}
                      >
                        {vendor.logo ? (
                          <img
                            src={vendor.logo}
                            alt={businessName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-3xl font-black text-slate-900">
                            {businessName.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                      </div>
                      {vendor.googlePlaceId && (
                        <span
                          title="Google Verified Business"
                          className="absolute bottom-1 right-1 w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-blue-600 text-white flex items-center justify-center border-2 border-white shadow-md"
                        >
                          <BadgeCheck className="w-4 h-4" />
                        </span>
                      )}
                    </div>

                    <div className="space-y-1.5 min-w-0">
                      <div
                        className={cn(
                          'flex flex-wrap items-center gap-2.5',
                          theme.templateMeta.identityVariant === 'centered-editorial' && 'justify-center'
                        )}
                      >
                        <h1
                          className={cn('text-2xl sm:text-4xl leading-tight', theme.headingClass)}
                          style={{ color: theme.textPrimary }}
                        >
                          {businessName}
                        </h1>
                        {vendor.category && (
                          <span
                            className="font-bold uppercase text-[10px] px-2.5 py-1 rounded-md"
                            style={{
                              backgroundColor: theme.accent,
                              color: theme.onAccentText,
                            }}
                          >
                            {vendor.category}
                          </span>
                        )}
                      </div>

                      <div
                        className={cn(
                          'flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm font-semibold',
                          theme.templateMeta.identityVariant === 'centered-editorial' && 'justify-center'
                        )}
                        style={{ color: theme.textSecondary }}
                      >
                        {typeof vendor.googleRating === 'number' && (
                          <span className="inline-flex items-center gap-1 font-bold" style={{ color: theme.accent }}>
                            <Star className="w-4 h-4 fill-current" />
                            {vendor.googleRating}
                            <span className="font-normal opacity-80">
                              ({vendor.googleReviewCount || 0} Google Reviews)
                            </span>
                          </span>
                        )}
                        {(vendor.address || vendor.city) && (
                          <span className="inline-flex items-center gap-1.5 max-w-xl">
                            <MapPin className="w-3.5 h-3.5 text-red-500 shrink-0" />
                            <span className="truncate">
                              {[vendor.address, vendor.city, vendor.state].filter(Boolean).join(', ')}
                            </span>
                          </span>
                        )}
                      </div>

                      {vendor.description && (
                        <p
                          className={cn(
                            'text-xs sm:text-sm max-w-2xl line-clamp-2 leading-relaxed pt-0.5 font-medium',
                            theme.templateMeta.identityVariant === 'centered-editorial' && 'mx-auto'
                          )}
                          style={{ color: theme.textSecondary }}
                        >
                          {vendor.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Right / Bottom Column: Bold WhatsApp Above, Book Appointment Middle, Social Icons Below */}
                  <div
                    className={cn(
                      'flex flex-col gap-2.5 shrink-0',
                      theme.templateMeta.identityVariant === 'centered-editorial'
                        ? 'items-center'
                        : 'items-start md:items-end'
                    )}
                  >
                    {rawWhatsapp && (
                      <a
                        href={waBase || `tel:${rawWhatsapp}`}
                        target={waBase ? '_blank' : undefined}
                        rel={waBase ? 'noopener noreferrer' : undefined}
                        className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-emerald-600/15 border-2 border-emerald-500/60 hover:bg-emerald-600/25 transition-colors"
                      >
                        <MessageCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-600">
                          WhatsApp:
                        </span>
                        <span
                          className="text-sm sm:text-base font-black tracking-wide"
                          style={{ color: theme.textPrimary }}
                        >
                          {rawWhatsapp}
                        </span>
                      </a>
                    )}

                    <div
                      className={cn(
                        'flex flex-wrap items-center gap-2.5',
                        theme.templateMeta.identityVariant === 'centered-editorial' && 'justify-center'
                      )}
                    >
                      <Button
                        type="button"
                        onClick={() => openBookingFor('General Appointment')}
                        className="h-11 px-6 font-black uppercase text-xs rounded-full shadow-md border-2"
                        style={{
                          backgroundColor: theme.accent,
                          color: theme.onAccentText,
                          borderColor: theme.accentDark,
                        }}
                      >
                        Book Appointment
                      </Button>
                      {safeMapsUrl && (
                        <a
                          href={safeMapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 h-11 px-5 font-bold text-xs rounded-full border-2 shadow-sm"
                          style={{
                            backgroundColor: theme.cardBg,
                            color: theme.textPrimary,
                            borderColor: theme.cardBorder,
                          }}
                        >
                          <MapPin className="w-4 h-4 text-emerald-500" /> View on Google Maps
                        </a>
                      )}
                    </div>

                    {socialItems.length > 0 && (
                      <div
                        className={cn(
                          'flex flex-wrap items-center gap-2 pt-0.5',
                          theme.templateMeta.identityVariant === 'centered-editorial' && 'justify-center'
                        )}
                      >
                        {socialItems.map((s) => (
                          <a
                            key={s.key}
                            href={s.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={s.label}
                            aria-label={s.label}
                            className={cn(
                              'h-9 w-9 rounded-xl border-2 flex items-center justify-center shadow-sm transition-transform hover:scale-110',
                              s.bgClass
                            )}
                          >
                            {s.icon}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Mobile Search Bar */}
        <div className="md:hidden max-w-[1400px] mx-auto px-4 pt-4">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search products, services, offers..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-10 bg-white border-2 border-slate-300 rounded-full pl-10 text-xs font-semibold text-slate-900"
            />
          </div>
        </div>

        {/* 3. COMPACT FRAMED DHAMAKA OFFER SLIDER BOX */}
        {dhamakaItems.length > 0 && (
          <section className="max-w-[1400px] mx-auto px-4 pt-5 pb-2">
            <div
              onMouseEnter={() => setIsDhamakaPaused(true)}
              onMouseLeave={() => setIsDhamakaPaused(false)}
              onTouchStart={() => setIsDhamakaPaused(true)}
              onTouchEnd={() => setIsDhamakaPaused(false)}
              className="rounded-2xl border-2 shadow-lg overflow-hidden"
              style={{
                borderColor: theme.accent,
                backgroundColor: theme.surfaceBg,
              }}
            >
              <div
                className="px-3.5 sm:px-5 py-2.5 flex items-center justify-between gap-3 border-b"
                style={{
                  background: theme.ribbonGradient,
                  borderBottomColor: theme.accentDark,
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-black/20 border border-white/30 flex items-center justify-center shrink-0">
                    <Flame className="w-4 h-4 text-[#FEF08A] fill-current" />
                  </span>
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <h2 className="text-xs sm:text-base font-black italic uppercase tracking-wide text-white leading-none truncate">
                      धमाका ऑफर · DHAMAKA OFFERS
                    </h2>
                    <span className="px-2 py-0.5 rounded-md bg-black/30 border border-white/20 text-[#FEF08A] text-[10px] font-black uppercase">
                      {dhamakaItems.length} {dhamakaItems.length === 1 ? 'ITEM' : 'ITEMS'}
                    </span>
                  </div>
                </div>

                {dhamakaItems.length > 1 && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => scrollDhamakaBy('left')}
                      aria-label="Previous offer"
                      className="w-7 h-7 rounded-lg bg-white/20 hover:bg-white/30 border border-white/30 text-white flex items-center justify-center"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollDhamakaBy('right')}
                      aria-label="Next offer"
                      className="w-7 h-7 rounded-lg bg-white/20 hover:bg-white/30 border border-white/30 text-white flex items-center justify-center"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <div className="p-3 sm:p-4">
                <div
                  ref={dhamakaSliderRef}
                  className="flex items-stretch gap-3 overflow-x-auto scroll-smooth pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                  {dhamakaItems.map((item) => {
                    const priceNum = Number(item.price) || 0;
                    const mrpNum = Number(item.mrp) || 0;
                    const discountPct =
                      mrpNum > priceNum && priceNum > 0
                        ? Math.round(((mrpNum - priceNum) / mrpNum) * 100)
                        : 0;
                    const thumb = item.images?.[0] || item.image || '';

                    return (
                      <div
                        key={item.id}
                        onClick={() => {
                          setActiveDetailItem(item);
                          setSelectedDetailImageIdx(0);
                          setSelectedVariantIdx(null);
                        }}
                        className="w-[168px] sm:w-[192px] shrink-0 rounded-xl border border-orange-300/90 bg-white overflow-hidden shadow-sm hover:shadow-md hover:border-orange-500 transition-all cursor-pointer group flex flex-col"
                      >
                        <div className="relative h-[112px] sm:h-[126px] bg-slate-100 flex items-center justify-center overflow-hidden">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={item.name}
                              className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-300"
                            />
                          ) : (
                            <Package className="w-9 h-9 text-slate-400" />
                          )}
                          <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-gradient-to-r from-orange-600 to-red-600 text-white text-[9px] font-black uppercase shadow">
                            {discountPct > 0 ? `${discountPct}% OFF` : 'DHAMAKA'}
                          </span>
                        </div>
                        <div className="p-2.5 flex-1 flex flex-col justify-between gap-2 text-left">
                          <h4 className="text-xs sm:text-[13px] font-extrabold text-slate-900 leading-tight line-clamp-1">
                            {item.name}
                          </h4>
                          <div className="flex items-center justify-between gap-1.5">
                            <div className="flex items-baseline gap-1 min-w-0">
                              <span className="text-sm sm:text-base font-black text-orange-600">
                                {priceNum > 0 ? `₹${priceNum.toLocaleString('en-IN')}` : 'Offer'}
                              </span>
                              {mrpNum > priceNum && (
                                <span className="text-[10px] font-semibold text-slate-400 line-through">
                                  ₹{mrpNum.toLocaleString('en-IN')}
                                </span>
                              )}
                            </div>
                            <Button
                              type="button"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                addItemToCart({ id: item.id, name: item.name, price: priceNum, image: thumb }, true);
                              }}
                              className="h-7 px-2.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-black uppercase text-[10px] shrink-0"
                            >
                              + Add
                            </Button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* 4. YOUTUBE PROMO VIDEO SLIDER RIGHT BELOW DHAMAKA OFFERS (READ-ONLY — NO ADD VIDEO BUTTON) */}
        {promoVideos.length > 0 && (
          <PromoVideoSlider videos={promoVideos} businessName={businessName} />
        )}

        {/* 5. MAIN CATALOGUE AREA (DYNAMIC 6-DESIGN LAYOUT — 100% READ-ONLY CUSTOMER STOREFRONT) */}
        <section className="max-w-[1400px] mx-auto px-4 py-10 sm:py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
          {/* Top Segmented Category Bar (Desktop for Editorial/Retail/Minimal + Mobile on all templates) */}
          {categories.length > 1 && (
            <div
              className={cn(
                'flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
                theme.templateMeta.layoutMode === 'top-tabs-grid'
                  ? 'lg:col-span-12 flex-wrap lg:overflow-visible pb-2 border-b'
                  : 'lg:hidden'
              )}
              style={{
                borderColor: theme.templateMeta.layoutMode === 'top-tabs-grid' ? theme.cardBorder : undefined,
              }}
            >
              {categories.map((cat) => {
                const isActive = activeCategory === cat.name;
                return (
                  <button
                    key={cat.name}
                    type="button"
                    onClick={() => setActiveCategory(cat.name)}
                    className="px-4 py-2 rounded-full text-xs font-black uppercase whitespace-nowrap border-2 transition-all shrink-0"
                    style={{
                      backgroundColor: isActive ? theme.accent : theme.cardBg,
                      color: isActive ? theme.onAccentText : theme.textPrimary,
                      borderColor: isActive ? theme.accentDark : theme.cardBorder,
                    }}
                  >
                    {cat.name} ({cat.count})
                  </button>
                );
              })}
            </div>
          )}

          {/* Desktop Sticky Sidebar Categories (For Royal Showroom, Noir Studio & Pro Menu List) */}
          {theme.templateMeta.layoutMode !== 'top-tabs-grid' && (
            <div className="hidden lg:block lg:col-span-3 space-y-8">
              <Card
                className={cn('overflow-hidden text-left h-fit sticky top-24', theme.cardRadiusClass, theme.cardFrameClass)}
                style={{
                  backgroundColor: theme.surfaceBg,
                  borderColor: theme.cardBorder,
                }}
              >
                <div className="p-5 border-b flex items-center gap-3" style={{ borderColor: theme.cardBorder }}>
                  <h3
                    className={cn('text-lg flex items-center gap-2.5', theme.headingClass)}
                    style={{ color: theme.textPrimary }}
                  >
                    <ShoppingBag className="w-5 h-5" style={{ color: theme.accent }} /> Categories
                  </h3>
                </div>
                <ScrollArea className="max-h-[600px]">
                  <div className="p-3 space-y-1">
                    {categories.map((cat) => {
                      const isActive = activeCategory === cat.name;
                      return (
                        <button
                          key={cat.name}
                          type="button"
                          onClick={() => setActiveCategory(cat.name)}
                          className={cn(
                            'w-full flex items-center justify-between p-3.5 rounded-xl cursor-pointer transition-all border-2 text-left',
                            isActive ? 'shadow-lg scale-[1.02]' : 'border-transparent hover:opacity-85'
                          )}
                          style={{
                            backgroundColor: isActive ? theme.accent : 'transparent',
                            borderColor: isActive ? theme.accentDark : 'transparent',
                            color: isActive ? theme.onAccentText : theme.textSecondary,
                          }}
                        >
                          <span className="text-[11px] font-black uppercase tracking-tight truncate">
                            {cat.name}
                          </span>
                          <span
                            className="text-[9px] font-bold px-2 py-0.5 rounded-full border shrink-0"
                            style={{
                              backgroundColor: isActive ? 'rgba(255,255,255,0.2)' : 'transparent',
                              borderColor: isActive ? 'rgba(255,255,255,0.35)' : theme.cardBorder,
                              color: isActive ? theme.onAccentText : theme.textSecondary,
                            }}
                          >
                            {cat.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </ScrollArea>
              </Card>
            </div>
          )}

          {/* Items Showcase */}
          <div
            className={cn(
              'space-y-8 text-left',
              theme.templateMeta.layoutMode === 'top-tabs-grid' ? 'lg:col-span-12' : 'lg:col-span-9'
            )}
          >
            <div className="flex items-center justify-between px-1">
              <div className="space-y-1">
                <h2
                  className={cn('text-2xl sm:text-4xl', theme.headingClass)}
                  style={{ color: theme.textPrimary }}
                >
                  {activeCategory}
                </h2>
                <p
                  className="text-[11px] font-bold uppercase tracking-widest"
                  style={{ color: theme.textSecondary }}
                >
                  {filteredItems.length} Live Products &amp; Services
                </p>
              </div>
            </div>

            {filteredItems.length === 0 ? (
              <div
                className="py-14 px-6 text-center border-2 border-dashed rounded-3xl space-y-3"
                style={{
                  backgroundColor: theme.surfaceBg,
                  borderColor: theme.cardBorder,
                }}
              >
                <Package className="w-10 h-10 mx-auto" style={{ color: theme.accent }} />
                <h3 className="text-lg font-black uppercase" style={{ color: theme.textPrimary }}>
                  {searchQuery ? 'No matching items found' : 'Catalogue Updating Soon'}
                </h3>
                <p className="text-xs sm:text-sm max-w-md mx-auto" style={{ color: theme.textSecondary }}>
                  {searchQuery
                    ? 'Try searching with a different keyword or browse All Items.'
                    : `Contact ${businessName} on WhatsApp for latest prices and service details.`}
                </p>
              </div>
            ) : (
              <div className={cn('grid', theme.gridColsClass)}>
                {filteredItems.map((item) => {
                  const numericPrice = Number(item.price) || 0;
                  const numericMrp = Number(item.mrp) || 0;
                  const discountPct =
                    numericMrp > numericPrice && numericPrice > 0
                      ? Math.round(((numericMrp - numericPrice) / numericMrp) * 100)
                      : 0;
                  const primaryImg = item.images?.[0] || item.image || '';
                  const isListLayout = theme.templateMeta.layoutMode === 'sidebar-list';
                  const isPortrait = theme.templateMeta.imageAspect === 'portrait';

                  if (isListLayout) {
                    return (
                      <Card
                        key={item.id}
                        className={cn('overflow-hidden group transition-all flex flex-row', theme.cardRadiusClass, theme.cardFrameClass)}
                        style={{
                          backgroundColor: theme.cardBg,
                          borderColor: theme.cardBorder,
                        }}
                      >
                        <div
                          className="relative w-28 sm:w-36 shrink-0 bg-slate-100 cursor-pointer flex items-center justify-center overflow-hidden"
                          onClick={() => {
                            setActiveDetailItem(item);
                            setSelectedDetailImageIdx(0);
                            setSelectedVariantIdx(null);
                          }}
                        >
                          {primaryImg ? (
                            <img
                              src={primaryImg}
                              alt={item.name}
                              className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-500"
                            />
                          ) : (
                            <Package className="w-10 h-10 text-gray-400" />
                          )}
                          {discountPct > 0 && (
                            <Badge className="absolute top-2 left-2 bg-emerald-600 text-white border-none text-[8px] font-black px-1.5 py-0.5">
                              {discountPct}% OFF
                            </Badge>
                          )}
                        </div>

                        <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-2 min-w-0">
                          <div
                            className="space-y-1 text-left cursor-pointer"
                            onClick={() => {
                              setActiveDetailItem(item);
                              setSelectedDetailImageIdx(0);
                              setSelectedVariantIdx(null);
                            }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <p
                                className="text-[9px] font-extrabold uppercase tracking-wider truncate"
                                style={{ color: theme.accent }}
                              >
                                {item.category || 'General'}
                              </p>
                              {item.duration && (
                                <span
                                  className="inline-flex items-center gap-0.5 text-[10px] font-bold shrink-0"
                                  style={{ color: theme.textSecondary }}
                                >
                                  <Clock className="w-3 h-3" /> {item.duration}
                                </span>
                              )}
                            </div>
                            <h3
                              className="text-sm sm:text-base font-black leading-snug line-clamp-1"
                              style={{ color: theme.textPrimary }}
                            >
                              {item.name}
                            </h3>
                            {item.description && (
                              <p
                                className="text-[11px] leading-snug line-clamp-2"
                                style={{ color: theme.textSecondary }}
                              >
                                {item.description}
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <div className="flex items-baseline gap-1.5">
                              <span
                                className="text-base sm:text-lg font-black"
                                style={{ color: theme.accent }}
                              >
                                {numericPrice > 0 ? `₹${numericPrice.toLocaleString('en-IN')}` : 'Price on Ask'}
                              </span>
                              {numericMrp > numericPrice && (
                                <span className="text-[10px] opacity-60 line-through" style={{ color: theme.textSecondary }}>
                                  ₹{numericMrp.toLocaleString('en-IN')}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Button
                                type="button"
                                size="sm"
                                onClick={() =>
                                  addItemToCart({ id: item.id, name: item.name, price: numericPrice, image: primaryImg }, true)
                                }
                                className="h-8 px-3 font-black uppercase text-[10px] rounded-lg"
                                style={{
                                  backgroundColor: theme.accent,
                                  color: theme.onAccentText,
                                }}
                              >
                                <ShoppingCart className="w-3 h-3 mr-1" /> Buy
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => openBookingFor(item.name)}
                                className="h-8 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase text-[10px] rounded-lg"
                              >
                                <Calendar className="w-3 h-3 mr-1" /> Book
                              </Button>
                            </div>
                          </div>
                        </div>
                      </Card>
                    );
                  }

                  return (
                    <Card
                      key={item.id}
                      className={cn(
                        'overflow-hidden group transition-all flex flex-col h-full',
                        theme.cardRadiusClass,
                        theme.cardFrameClass
                      )}
                      style={{
                        backgroundColor: theme.cardBg,
                        borderColor: theme.cardBorder,
                      }}
                    >
                      <div
                        className={cn(
                          'relative overflow-hidden bg-slate-100 cursor-pointer flex items-center justify-center',
                          isPortrait ? 'aspect-[4/5]' : 'aspect-square'
                        )}
                        onClick={() => {
                          setActiveDetailItem(item);
                          setSelectedDetailImageIdx(0);
                          setSelectedVariantIdx(null);
                        }}
                      >
                        {primaryImg ? (
                          <img
                            src={primaryImg}
                            alt={item.name}
                            className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-500"
                          />
                        ) : (
                          <Package className="w-12 h-12 text-gray-400" />
                        )}
                        {discountPct > 0 && (
                          <Badge className="absolute top-2.5 right-2.5 bg-emerald-600 text-white border border-white/60 text-[9px] font-black px-2 py-0.5 shadow-md">
                            {discountPct}% OFF
                          </Badge>
                        )}
                        {!discountPct && item.isDhamakaOffer && (
                          <div className="absolute top-2.5 right-2.5 flex items-center justify-center w-8 h-8 bg-[#FFCC33] rounded-full border-2 border-black shadow-lg">
                            <Flame className="w-4 h-4 text-black fill-current" />
                          </div>
                        )}
                        <div className="absolute bottom-2 left-2">
                          <Badge className="bg-black/75 text-white border-none text-[8px] font-black uppercase px-2 py-0.5">
                            {item.type || 'Product'}
                          </Badge>
                        </div>
                      </div>

                      <CardContent className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-3">
                        <div
                          className="space-y-1.5 text-left overflow-hidden cursor-pointer"
                          onClick={() => {
                            setActiveDetailItem(item);
                            setSelectedDetailImageIdx(0);
                            setSelectedVariantIdx(null);
                          }}
                        >
                          <p
                            className="text-[9px] font-extrabold uppercase tracking-wider truncate"
                            style={{ color: theme.accent }}
                          >
                            {item.category || 'General'}
                          </p>
                          <h3
                            className={cn(
                              'text-xs sm:text-sm leading-snug line-clamp-2',
                              theme.templateMeta.id === 'editorial-luxury' || theme.templateMeta.id === 'minimal-gallery'
                                ? 'font-serif font-bold text-sm sm:text-base'
                                : 'font-black uppercase'
                            )}
                            style={{ color: theme.textPrimary }}
                          >
                            {item.name}
                          </h3>
                          {item.description && (
                            <p
                              className="text-[11px] leading-snug line-clamp-2"
                              style={{ color: theme.textSecondary }}
                            >
                              {item.description}
                            </p>
                          )}
                          <div className="flex flex-wrap items-baseline gap-1.5 pt-0.5">
                            <span
                              className="text-base sm:text-xl font-black"
                              style={{ color: theme.accent }}
                            >
                              {numericPrice > 0 ? `₹${numericPrice.toLocaleString('en-IN')}` : 'Price on Ask'}
                            </span>
                            {numericMrp > numericPrice && (
                              <span className="text-[10px] opacity-60 line-through" style={{ color: theme.textSecondary }}>
                                ₹{numericMrp.toLocaleString('en-IN')}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[9px] font-bold">
                            {item.stock && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600">
                                {item.stock}
                              </span>
                            )}
                            {item.duration && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-600">
                                <Clock className="w-2.5 h-2.5" /> {item.duration}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="space-y-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveDetailItem(item);
                              setSelectedDetailImageIdx(0);
                              setSelectedVariantIdx(null);
                            }}
                            className="w-full text-[10px] font-extrabold hover:underline flex items-center justify-center gap-1"
                            style={{ color: theme.accent }}
                          >
                            <Eye className="w-3 h-3" /> View Full Details
                          </button>
                          <div className="grid grid-cols-2 gap-1.5">
                            <Button
                              type="button"
                              onClick={() =>
                                addItemToCart({ id: item.id, name: item.name, price: numericPrice, image: primaryImg }, true)
                              }
                              className="h-9 font-black uppercase text-[9px] rounded-xl shadow-md px-2"
                              style={{
                                backgroundColor: theme.accent,
                                color: theme.onAccentText,
                              }}
                            >
                              <ShoppingCart className="w-3 h-3 mr-1 shrink-0" /> Buy
                            </Button>
                            <Button
                              type="button"
                              onClick={() => openBookingFor(item.name)}
                              className="h-9 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase text-[9px] rounded-xl shadow-md px-2"
                            >
                              <Calendar className="w-3 h-3 mr-1 shrink-0" /> Book
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* 6. READ-ONLY INSTAGRAM REELS SHOWCASE (ONLY IF VENDOR ADDED REELS) */}
        {igVideos.length > 0 && (
          <section className="max-w-[1400px] mx-auto px-4 sm:px-8 py-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-black/10 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="h-9 w-9 rounded-xl bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white flex items-center justify-center shadow">
                  <Instagram className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="text-xl sm:text-2xl font-black italic uppercase tracking-tight text-slate-950">
                    Instagram Showcase
                  </h2>
                  {vendor.instagramShowcase?.username && (
                    <p className="text-xs font-bold text-pink-600">
                      @{vendor.instagramShowcase.username.replace(/^@/, '')}
                    </p>
                  )}
                </div>
              </div>
              {igUrl && (
                <a
                  href={igUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#DD2A7B] to-[#8134AF] text-white font-black uppercase text-xs shadow"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Follow on Instagram
                </a>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {igVideos.map((reel, idx) => {
                const reelHref = sanitizeSafeUrl(reel.url) || igUrl;
                return (
                  <a
                    key={reel.id || idx}
                    href={reelHref || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group rounded-2xl overflow-hidden bg-slate-950 border-2 border-black shadow-lg relative aspect-[9/14] flex flex-col justify-end"
                  >
                    {reel.thumbnailUrl && (
                      <img
                        src={reel.thumbnailUrl}
                        alt={reel.title || `Reel ${idx + 1}`}
                        className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="h-12 w-12 rounded-full bg-white/25 backdrop-blur-md border border-white/60 text-white flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      </span>
                    </div>
                    <div className="relative z-10 p-3 text-white">
                      <p className="text-xs font-black line-clamp-2">{reel.title || `Reel #${idx + 1}`}</p>
                    </div>
                  </a>
                );
              })}
            </div>
          </section>
        )}

        {/* 7. READ-ONLY GOOGLE IMPORTED ITEMS & GALLERY (RIGHT ABOVE GOOGLE MAP — ZERO EDIT/MANAGE BUTTONS) */}
        {googleGallery.length > 0 && (
          <section className="max-w-[1400px] mx-auto px-4 sm:px-8 pt-8 pb-4 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-black/10 pb-4">
              <div className="space-y-1 text-left">
                <div className="flex items-center gap-2">
                  <Badge className="bg-emerald-600 text-white font-black uppercase text-[10px] px-3 py-0.5 rounded-md">
                    Google My Business Verified
                  </Badge>
                  <span className="text-xs font-bold text-gray-500">
                    {googleGallery.length} Photo{googleGallery.length > 1 ? 's' : ''}
                  </span>
                </div>
                <h2 className="text-2xl sm:text-4xl font-black italic uppercase tracking-tight text-slate-950 flex items-center gap-2.5">
                  <ImageIcon className="w-7 h-7 text-blue-600" /> Store Gallery &amp; Highlights
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              {googleGallery.map((photo, idx) => {
                const priceNum = typeof photo.price === 'number' ? photo.price : 0;
                const mrpNum = typeof photo.mrp === 'number' ? photo.mrp : 0;
                const discountPct =
                  priceNum > 0 && mrpNum > priceNum
                    ? Math.round(((mrpNum - priceNum) / mrpNum) * 100)
                    : 0;

                return (
                  <Card
                    key={photo.id || idx}
                    className="bg-white border-2 border-black rounded-2xl overflow-hidden shadow-lg group hover:border-blue-600 transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div
                        onClick={() => setLightboxPhoto(photo)}
                        className="relative aspect-[4/3] w-full bg-slate-900 overflow-hidden cursor-pointer"
                      >
                        <img
                          src={photo.uri}
                          alt={photo.title || `${businessName} photo ${idx + 1}`}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        {discountPct > 0 && (
                          <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold font-mono">
                            {discountPct}% OFF
                          </span>
                        )}
                      </div>

                      <div className="p-3.5 space-y-1.5 text-left">
                        {photo.category && (
                          <p className="text-[10px] font-bold uppercase tracking-wider text-blue-600 truncate">
                            {photo.category}
                          </p>
                        )}
                        <p className="text-sm font-black text-slate-950 line-clamp-1">
                          {photo.title || `${businessName} #${idx + 1}`}
                        </p>
                        {photo.description && (
                          <p className="text-xs text-gray-500 line-clamp-2 leading-snug">
                            {photo.description}
                          </p>
                        )}
                        {priceNum > 0 && (
                          <div className="flex items-baseline gap-2 pt-1">
                            <span className="text-lg font-black text-emerald-600 font-mono">
                              ₹{priceNum.toLocaleString('en-IN')}
                            </span>
                            {mrpNum > priceNum && (
                              <span className="text-xs text-gray-400 line-through font-mono">
                                ₹{mrpNum.toLocaleString('en-IN')}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {priceNum > 0 && (
                      <div className="px-3.5 pb-3.5 pt-1">
                        <Button
                          type="button"
                          onClick={() =>
                            addItemToCart(
                              {
                                id: photo.id || `gallery-${idx}`,
                                name: photo.title || `${businessName} Item`,
                                price: priceNum,
                                image: photo.uri,
                              },
                              true
                            )
                          }
                          className="w-full h-9 rounded-xl bg-slate-900 hover:bg-blue-600 text-white font-bold text-xs"
                        >
                          Add to Cart
                        </Button>
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          </section>
        )}
      </main>

      {/* 8. DARK WEBSITE FOOTER: FULL-WIDTH GOOGLE MAP + ADDRESS + REVIEWS + OPENING HOURS + READ-ONLY LEGAL POLICIES */}
      <footer className="bg-[#0d1117] text-white border-t-[6px] border-black mt-10">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-10 pt-10 sm:pt-14 pb-10 space-y-10">
          {/* Interactive Google Map (Shown when coordinates exist — ZERO "Import From Google" settings button!) */}
          {hasGoogleLocation && (
            <div className="space-y-3.5 text-left">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-red-500/15 border border-red-500/30 text-red-400">
                    <MapIcon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-xl font-black uppercase tracking-tight text-white">
                      Find Us on Google Maps
                    </h3>
                    <p className="text-xs text-gray-400 font-medium">
                      {businessName}
                      {vendor.city ? ` • ${vendor.city}` : ''}
                    </p>
                  </div>
                </div>
                {vendor.googlePlaceId && (
                  <Badge className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 text-[10px] font-black uppercase px-3 py-1">
                    Google Verified Location ✓
                  </Badge>
                )}
              </div>

              <GoogleBusinessMap
                lat={vendor.latitude as number}
                lng={vendor.longitude as number}
                businessName={businessName}
                address={vendor.address}
                googleMapsUri={vendor.googleMapsUri}
                directionsUri={vendor.googleDirectionsUri}
                mapHeightClassName="h-[320px] sm:h-[400px] lg:h-[450px]"
                darkFooter
              />
            </div>
          )}

          {/* Address, Rating, Reviews & Hours */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start pt-2 border-t border-white/10">
            <div className="lg:col-span-5 p-6 rounded-2xl bg-white/[0.04] border border-white/10 space-y-5 text-left">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-white p-1 border-2 border-white/25 shadow-xl overflow-hidden shrink-0 flex items-center justify-center">
                  {vendor.logo ? (
                    <img src={vendor.logo} alt={businessName} className="w-full h-full object-cover rounded-full" />
                  ) : (
                    <span className="text-lg font-black text-slate-900">
                      {businessName.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-white truncate">
                    {businessName}
                  </h3>
                  {vendor.category && (
                    <p className="text-xs font-bold uppercase tracking-widest text-sky-400 mt-1 truncate">
                      {vendor.category}
                    </p>
                  )}
                </div>
              </div>

              {(vendor.address || vendor.city) && (
                <div className="flex items-start gap-3 p-4 rounded-xl bg-black/30 border border-white/10">
                  <MapPin className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                      Store Address
                    </p>
                    <p className="text-sm font-semibold text-white leading-relaxed mt-1">
                      {vendor.address || [vendor.city, vendor.state].filter(Boolean).join(', ')}
                    </p>
                    {(vendor.city || vendor.state || vendor.pincode) && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {vendor.city && (
                          <span className="px-2.5 py-0.5 rounded-md bg-white/10 text-[11px] font-bold text-gray-200">
                            {vendor.city}
                          </span>
                        )}
                        {vendor.state && (
                          <span className="px-2.5 py-0.5 rounded-md bg-white/10 text-[11px] font-bold text-gray-200">
                            {vendor.state}
                          </span>
                        )}
                        {vendor.pincode && (
                          <span className="px-2.5 py-0.5 rounded-md bg-white/10 text-[11px] font-bold text-gray-200">
                            PIN: {vendor.pincode}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {(cleanPhone || safeWebsite) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {cleanPhone && (
                    <a
                      href={`tel:${cleanPhone}`}
                      className="flex items-center gap-2.5 p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10"
                    >
                      <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span className="text-xs font-bold text-white truncate">{vendor.publicPhone}</span>
                    </a>
                  )}
                  {safeWebsite && (
                    <a
                      href={safeWebsite}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2.5 p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10"
                    >
                      <Globe className="w-4 h-4 text-sky-400 shrink-0" />
                      <span className="text-xs font-bold text-sky-300 truncate">{safeWebsite}</span>
                    </a>
                  )}
                </div>
              )}
            </div>

            <div className="lg:col-span-7 space-y-5 text-left">
              {typeof vendor.googleRating === 'number' && (
                <div className="p-5 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="px-4 py-2.5 rounded-2xl bg-yellow-500/15 border border-yellow-500/30 flex items-center gap-2">
                      <Star className="w-6 h-6 text-yellow-400 fill-current" />
                      <span className="text-2xl sm:text-3xl font-black text-yellow-400">
                        {vendor.googleRating.toFixed(1)}
                      </span>
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                        Google Customer Rating
                      </p>
                      <p className="text-xs font-semibold text-gray-300 mt-1">
                        {vendor.googleReviewCount || 0} Verified Google Reviews
                      </p>
                    </div>
                  </div>
                  {safeMapsUrl && (
                    <a
                      href={safeMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black uppercase tracking-wider"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> View on Google
                    </a>
                  )}
                </div>
              )}

              {Array.isArray(vendor.googleReviews) && vendor.googleReviews.length > 0 && (
                <div className="p-5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-3">
                  <p className="text-[10px] font-black uppercase tracking-widest text-yellow-400 flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5" /> Customer Reviews
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {vendor.googleReviews.slice(0, 2).map((rev, idx) => (
                      <div key={idx} className="p-3.5 rounded-xl bg-black/30 border border-white/10 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-white truncate">{rev.author || 'Customer'}</span>
                          <span className="text-yellow-400 font-black shrink-0">{rev.rating || 5} ★</span>
                        </div>
                        {rev.text && <p className="text-xs text-gray-300 line-clamp-3">{rev.text}</p>}
                        {rev.relativeTime && <p className="text-[10px] text-gray-500">{rev.relativeTime}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {Array.isArray(vendor.googleOpeningHoursText) && vendor.googleOpeningHoursText.length > 0 && (
                <div className="p-5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2.5">
                  <p className="text-[10px] font-black uppercase tracking-widest text-orange-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" /> Business Hours
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-gray-300">
                    {vendor.googleOpeningHoursText.map((line, i) => (
                      <p key={i}>{line}</p>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Read-Only Legal Policy Strip (ZERO Edit Policies button!) */}
        <div className="bg-black/70 border-t border-white/15">
          <div className="max-w-[1400px] mx-auto px-4 sm:px-10 py-5 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => setActivePolicyModal('termsAndConditions')}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-xs font-bold text-gray-200 hover:text-white"
              >
                <FileText className="w-3.5 h-3.5 text-sky-400" /> Terms &amp; Conditions
              </button>
              <button
                type="button"
                onClick={() => setActivePolicyModal('privacyPolicy')}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-xs font-bold text-gray-200 hover:text-white"
              >
                <Shield className="w-3.5 h-3.5 text-emerald-400" /> Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => setActivePolicyModal('returnPolicy')}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-xs font-bold text-gray-200 hover:text-white"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-400" /> Return Policy
              </button>
            </div>

            <div className="text-center md:text-right text-[11px] text-gray-400">
              <p className="font-semibold text-gray-300" suppressHydrationWarning>
                © {new Date().getFullYear()} {businessName} • All Rights Reserved
              </p>
            </div>
          </div>
        </div>
      </footer>

      {/* READ-ONLY ITEM FULL DETAILS DIALOG */}
      <Dialog open={!!activeDetailItem} onOpenChange={(open) => !open && setActiveDetailItem(null)}>
        <DialogContent className="max-w-2xl bg-white border-4 border-black rounded-3xl p-0 overflow-hidden max-h-[90vh] overflow-y-auto text-slate-950">
          {activeDetailItem && (() => {
            const gallery: string[] =
              Array.isArray(activeDetailItem.images) && activeDetailItem.images.length > 0
                ? activeDetailItem.images
                : activeDetailItem.image
                ? [activeDetailItem.image]
                : [];
            const activeImg = gallery[selectedDetailImageIdx] || gallery[0] || '';
            const variants = Array.isArray(activeDetailItem.variants) ? activeDetailItem.variants : [];
            const pickedVariant = selectedVariantIdx !== null ? variants[selectedVariantIdx] : null;
            const displayPrice =
              pickedVariant?.price && Number(pickedVariant.price) > 0
                ? Number(pickedVariant.price)
                : Number(activeDetailItem.price) || 0;
            const displayMrp = Number(activeDetailItem.mrp) || 0;
            const variantLabel = pickedVariant?.value
              ? ` (${pickedVariant.label || 'Option'}: ${pickedVariant.value})`
              : '';

            return (
              <div>
                <div className="relative bg-slate-100 aspect-[16/10] w-full flex items-center justify-center overflow-hidden">
                  {activeImg ? (
                    <img src={activeImg} alt={activeDetailItem.name} className="w-full h-full object-contain" />
                  ) : (
                    <Package className="w-16 h-16 text-gray-400" />
                  )}
                </div>

                {gallery.length > 1 && (
                  <div className="flex items-center gap-2 px-5 pt-3 overflow-x-auto">
                    {gallery.map((uri, idx) => (
                      <button
                        key={`${idx}-${uri.slice(0, 16)}`}
                        type="button"
                        onClick={() => setSelectedDetailImageIdx(idx)}
                        className={cn(
                          'w-14 h-14 rounded-xl overflow-hidden border-2 shrink-0',
                          idx === selectedDetailImageIdx ? 'border-blue-600' : 'border-black/15 opacity-75'
                        )}
                      >
                        <img src={uri} alt="" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}

                <div className="p-5 sm:p-6 space-y-4 text-left">
                  <DialogHeader className="text-left space-y-1">
                    <p className="text-[11px] font-black uppercase tracking-widest text-sky-600">
                      {activeDetailItem.category || 'General'}
                    </p>
                    <DialogTitle className="text-xl sm:text-2xl font-black uppercase text-slate-950">
                      {activeDetailItem.name}
                    </DialogTitle>
                  </DialogHeader>

                  <div className="flex items-baseline gap-2.5">
                    <span className="text-2xl sm:text-3xl font-black text-blue-600">
                      {displayPrice > 0 ? `₹${displayPrice.toLocaleString('en-IN')}` : 'Price on Ask'}
                    </span>
                    {displayMrp > displayPrice && (
                      <span className="text-sm text-gray-400 line-through">
                        ₹{displayMrp.toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>

                  {activeDetailItem.description && (
                    <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                      {activeDetailItem.description}
                    </p>
                  )}

                  {variants.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-black uppercase text-slate-700">Select Option:</p>
                      <div className="flex flex-wrap gap-2">
                        {variants.map((v, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setSelectedVariantIdx(idx)}
                            className={cn(
                              'px-3 py-1.5 rounded-xl border-2 text-xs font-bold',
                              selectedVariantIdx === idx
                                ? 'bg-blue-600 text-white border-black'
                                : 'bg-slate-50 text-slate-800 border-slate-300'
                            )}
                          >
                            {v.label ? `${v.label}: ` : ''}
                            {v.value}
                            {v.price ? ` (₹${v.price})` : ''}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <Button
                      type="button"
                      onClick={() => {
                        addItemToCart(
                          {
                            id: activeDetailItem.id,
                            name: `${activeDetailItem.name}${variantLabel}`,
                            price: displayPrice,
                            image: activeImg,
                          },
                          true
                        );
                        setActiveDetailItem(null);
                      }}
                      className="h-12 bg-black hover:bg-blue-600 text-white font-black uppercase text-xs rounded-xl"
                    >
                      <ShoppingCart className="w-4 h-4 mr-2" /> Buy / Add to Cart
                    </Button>
                    <Button
                      type="button"
                      onClick={() => {
                        const title = `${activeDetailItem.name}${variantLabel}`;
                        setActiveDetailItem(null);
                        openBookingFor(title);
                      }}
                      className="h-12 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase text-xs rounded-xl"
                    >
                      <Calendar className="w-4 h-4 mr-2" /> Book Now
                    </Button>
                  </div>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* CUSTOMER CART & ORDER CHECKOUT DIALOG */}
      <Dialog
        open={isCartOpen}
        onOpenChange={(open) => {
          setIsCartOpen(open);
          if (!open) {
            setCartError('');
            setOrderReceipt(null);
          }
        }}
      >
        <DialogContent className="max-w-lg bg-white border-4 border-black rounded-3xl p-5 sm:p-6 max-h-[90vh] overflow-y-auto text-slate-950">
          <DialogHeader>
            <DialogTitle className="text-xl font-black uppercase flex items-center gap-2">
              <ShoppingCart className="w-5 h-5 text-blue-600" /> Your Order Cart ({cartCount})
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Review selected items and place your order directly with {businessName}.
            </DialogDescription>
          </DialogHeader>

          {orderReceipt ? (
            <div className="py-5 px-4 rounded-2xl bg-emerald-50 border-2 border-emerald-400 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white mx-auto flex items-center justify-center">
                <BadgeCheck className="w-7 h-7" />
              </div>
              <h3 className="text-lg font-black uppercase text-emerald-950">Order Confirmed!</h3>
              <p className="text-xs font-bold text-emerald-800">
                Order ID: <span className="font-mono">{orderReceipt.orderId}</span> • {orderReceipt.count} item(s)
                {orderReceipt.total > 0 ? ` • ₹${orderReceipt.total.toLocaleString('en-IN')}` : ''}
              </p>
              <p className="text-xs text-slate-600">
                Thank you, <strong>{orderReceipt.customerName}</strong>. Your order request for {businessName} is ready.
              </p>
              <div className="flex flex-col gap-2 pt-2">
                {orderReceipt.whatsappHref && (
                  <a
                    href={orderReceipt.whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full h-11 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-slate-950 font-black uppercase text-xs flex items-center justify-center gap-2 shadow-md"
                  >
                    <MessageCircle className="w-4 h-4" /> Send Receipt on WhatsApp
                  </a>
                )}
                {cleanPhone && (
                  <a
                    href={`tel:${cleanPhone}`}
                    className="w-full h-10 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-xs flex items-center justify-center gap-2"
                  >
                    <Phone className="w-4 h-4" /> Call {vendor.publicPhone}
                  </a>
                )}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setOrderReceipt(null);
                    setIsCartOpen(false);
                  }}
                  className="h-10 rounded-xl font-bold text-xs"
                >
                  Continue Shopping
                </Button>
              </div>
            </div>
          ) : cart.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-600">Your cart is empty</p>
              <p className="text-xs text-slate-400">Tap Buy or + Add on any product to start your order.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                {cart.map((entry) => (
                  <div
                    key={entry.key}
                    className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {entry.image && (
                        <img
                          src={entry.image}
                          alt={entry.name}
                          className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-black text-slate-900 truncate">{entry.name}</p>
                        <p className="text-xs font-bold text-emerald-700">
                          {entry.price > 0 ? `₹${entry.price.toLocaleString('en-IN')}` : 'Price on Ask'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateCartQty(entry.key, -1)}
                        className="h-7 w-7 rounded-lg bg-white border border-slate-300 flex items-center justify-center"
                      >
                        {entry.qty === 1 ? <Trash2 className="w-3.5 h-3.5 text-red-500" /> : <Minus className="w-3.5 h-3.5" />}
                      </button>
                      <span className="w-6 text-center text-xs font-black">{entry.qty}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(entry.key, 1)}
                        className="h-7 w-7 rounded-lg bg-white border border-slate-300 flex items-center justify-center"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {cartTotal > 0 && (
                <div className="flex items-center justify-between px-4 py-3 rounded-2xl bg-amber-50 border-2 border-amber-300">
                  <span className="text-xs font-black uppercase text-amber-900">Estimated Total</span>
                  <span className="text-lg font-black text-slate-950 font-mono">
                    ₹{cartTotal.toLocaleString('en-IN')}
                  </span>
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                <Input
                  placeholder="Your Name *"
                  value={customerName}
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                    if (cartError) setCartError('');
                  }}
                  className="h-10 rounded-xl border-slate-300 text-xs"
                />
                <Input
                  placeholder="Your Mobile Number *"
                  value={customerPhone}
                  onChange={(e) => {
                    setCustomerPhone(e.target.value);
                    if (cartError) setCartError('');
                  }}
                  className="h-10 rounded-xl border-slate-300 text-xs"
                />
                <Input
                  placeholder="Delivery Address or Special Note (optional)"
                  value={customerNote}
                  onChange={(e) => setCustomerNote(e.target.value)}
                  className="h-10 rounded-xl border-slate-300 text-xs"
                />
                {cartError && <p className="text-xs font-bold text-rose-600">{cartError}</p>}
              </div>

              <div className="space-y-2">
                <Button
                  type="button"
                  onClick={handleConfirmOrder}
                  className="w-full h-12 rounded-xl bg-black hover:bg-blue-700 text-white font-black uppercase text-xs shadow-lg"
                >
                  <ShoppingBag className="w-4 h-4 mr-2" /> Confirm &amp; Place Order
                </Button>

                {waBase ? (
                  <a
                    href={buildCartWhatsAppHref()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full h-11 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-slate-950 font-black uppercase text-xs flex items-center justify-center gap-2 shadow-md"
                  >
                    <MessageCircle className="w-4 h-4" /> Send Order on WhatsApp
                  </a>
                ) : cleanPhone ? (
                  <a
                    href={`tel:${cleanPhone}`}
                    className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-xs flex items-center justify-center gap-2 shadow-md"
                  >
                    <Phone className="w-4 h-4" /> Call {vendor.publicPhone} to Order
                  </a>
                ) : null}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* CUSTOMER APPOINTMENT BOOKING DIALOG */}
      <Dialog
        open={isBookingOpen}
        onOpenChange={(open) => {
          setIsBookingOpen(open);
          if (!open) {
            setBookingError('');
            setBookingReceipt(null);
          }
        }}
      >
        <DialogContent className="max-w-md bg-white border-4 border-black rounded-3xl p-5 sm:p-6 text-slate-950">
          <DialogHeader>
            <DialogTitle className="text-xl font-black uppercase flex items-center gap-2">
              <Calendar className="w-5 h-5 text-blue-600" /> Book Appointment
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Reserve your preferred date &amp; time directly with {businessName}.
            </DialogDescription>
          </DialogHeader>

          {bookingReceipt ? (
            <div className="py-5 px-4 rounded-2xl bg-emerald-50 border-2 border-emerald-400 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white mx-auto flex items-center justify-center">
                <BadgeCheck className="w-7 h-7" />
              </div>
              <h3 className="text-lg font-black uppercase text-emerald-950">Booking Confirmed!</h3>
              <p className="text-xs font-bold text-emerald-800">
                Ref: <span className="font-mono">{bookingReceipt.bookingId}</span>
              </p>
              <div className="text-xs text-slate-700 bg-white rounded-xl p-3 border border-emerald-200 space-y-1 text-left">
                <p><strong>Service:</strong> {bookingReceipt.service}</p>
                <p><strong>Date &amp; Time:</strong> {bookingReceipt.date} • {bookingReceipt.time}</p>
                <p><strong>Customer:</strong> {bookingReceipt.name}</p>
              </div>
              <div className="flex flex-col gap-2 pt-1">
                {bookingReceipt.whatsappHref && (
                  <a
                    href={bookingReceipt.whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full h-11 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-slate-950 font-black uppercase text-xs flex items-center justify-center gap-2 shadow-md"
                  >
                    <MessageCircle className="w-4 h-4" /> Share Booking on WhatsApp
                  </a>
                )}
                {cleanPhone && (
                  <a
                    href={`tel:${cleanPhone}`}
                    className="w-full h-10 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-xs flex items-center justify-center gap-2"
                  >
                    <Phone className="w-4 h-4" /> Call {vendor.publicPhone}
                  </a>
                )}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setBookingReceipt(null);
                    setIsBookingOpen(false);
                  }}
                  className="h-10 rounded-xl font-bold text-xs"
                >
                  Done
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-3 pt-1">
              <Input
                placeholder="Service / Product Name"
                value={bookingService}
                onChange={(e) => setBookingService(e.target.value)}
                className="h-10 rounded-xl border-slate-300 text-xs font-semibold"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <Input
                  type="date"
                  value={bookingDate}
                  onChange={(e) => setBookingDate(e.target.value)}
                  className="h-10 rounded-xl border-slate-300 text-xs"
                />
                <Input
                  type="time"
                  value={bookingTime}
                  onChange={(e) => setBookingTime(e.target.value)}
                  className="h-10 rounded-xl border-slate-300 text-xs"
                />
              </div>
              <Input
                placeholder="Your Name *"
                value={bookingName}
                onChange={(e) => {
                  setBookingName(e.target.value);
                  if (bookingError) setBookingError('');
                }}
                className="h-10 rounded-xl border-slate-300 text-xs"
              />
              <Input
                placeholder="Your Mobile Number *"
                value={bookingPhone}
                onChange={(e) => {
                  setBookingPhone(e.target.value);
                  if (bookingError) setBookingError('');
                }}
                className="h-10 rounded-xl border-slate-300 text-xs"
              />
              {bookingError && <p className="text-xs font-bold text-rose-600">{bookingError}</p>}

              <Button
                type="button"
                onClick={handleConfirmBooking}
                className="w-full h-11 rounded-xl bg-black hover:bg-emerald-700 text-white font-black uppercase text-xs shadow-md"
              >
                <Calendar className="w-4 h-4 mr-2" /> Confirm Appointment Booking
              </Button>

              {waBase ? (
                <a
                  href={buildBookingWhatsAppHref()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-11 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-slate-950 font-black uppercase text-xs flex items-center justify-center gap-2 shadow-md"
                >
                  <MessageCircle className="w-4 h-4" /> Instant Book on WhatsApp
                </a>
              ) : cleanPhone ? (
                <a
                  href={`tel:${cleanPhone}`}
                  className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-xs flex items-center justify-center gap-2 shadow-md"
                >
                  <Phone className="w-4 h-4" /> Call to Book ({vendor.publicPhone})
                </a>
              ) : null}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* READ-ONLY GALLERY LIGHTBOX */}
      <Dialog open={!!lightboxPhoto} onOpenChange={(open) => !open && setLightboxPhoto(null)}>
        <DialogContent className="max-w-4xl bg-[#0d1117] border-4 border-black text-white rounded-3xl p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle className="text-base sm:text-xl font-black uppercase truncate">
              {lightboxPhoto?.title || businessName}
            </DialogTitle>
          </DialogHeader>
          {lightboxPhoto && (
            <div className="relative w-full max-h-[70vh] rounded-2xl overflow-hidden bg-black flex items-center justify-center">
              <img
                src={lightboxPhoto.uri}
                alt={lightboxPhoto.title || businessName}
                className="max-h-[70vh] w-auto object-contain"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* READ-ONLY POLICY READER MODAL (ZERO EDIT BUTTONS) */}
      <Dialog open={!!activePolicyModal} onOpenChange={(open) => !open && setActivePolicyModal(null)}>
        <DialogContent className="max-w-2xl bg-[#0d1117] border-2 border-white/15 text-white rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="text-xl font-black uppercase flex items-center gap-2">
              {activePolicyModal === 'termsAndConditions' && <FileText className="w-5 h-5 text-sky-400" />}
              {activePolicyModal === 'privacyPolicy' && <Shield className="w-5 h-5 text-emerald-400" />}
              {activePolicyModal === 'returnPolicy' && <RotateCcw className="w-5 h-5 text-amber-400" />}
              {activePolicyModal ? POLICY_TITLES[activePolicyModal] : ''}
            </DialogTitle>
            <DialogDescription className="text-xs text-gray-400">
              {businessName} — Official Store Policy
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-[55vh] overflow-y-auto py-3">
            {activePolicyModal && vendor.policies?.[activePolicyModal] ? (
              <div className="p-4 rounded-2xl bg-white/5 border border-white/10 text-sm text-gray-200 whitespace-pre-wrap leading-relaxed">
                {vendor.policies[activePolicyModal]}
              </div>
            ) : (
              <div className="p-8 rounded-2xl bg-white/5 border border-dashed border-white/15 text-center">
                <p className="text-sm font-semibold text-gray-300">
                  Please contact {businessName} directly for detailed policy terms.
                </p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setActivePolicyModal(null)}
              className="bg-white/10 hover:bg-white/20 text-white border-white/15 font-bold text-xs rounded-xl"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <CatalogueLiveChatWidget
        vendorId={String(vendor.vendorId || vendorId || 'demo-vendor').trim()}
        profile={{
          vendorId: String(vendor.vendorId || vendorId || 'demo-vendor').trim(),
          businessName,
          tagline: vendor.tagline || undefined,
          category: vendor.category || undefined,
          logo: vendor.logo || undefined,
          banner: vendor.banner || vendor.coverImage || vendor.banners?.[0] || undefined,
          phone: vendor.publicPhone || undefined,
          whatsapp: vendor.whatsapp || vendor.publicPhone || undefined,
          city: vendor.city || undefined,
          address: vendor.address || undefined,
          rating: typeof vendor.googleRating === 'number' ? vendor.googleRating : null,
          reviewCount: vendor.googleReviewCount || undefined,
          catalogueUrl: urls.catalogueUrl || undefined,
          openingHours: vendor.googleOpeningHoursText?.[0] || undefined,
        }}
      />
    </div>
  );
}
