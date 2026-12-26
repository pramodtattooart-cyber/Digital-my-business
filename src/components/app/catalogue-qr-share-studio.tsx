'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Facebook,
  FileText,
  Globe,
  Image as ImageIcon,
  Instagram,
  Link2,
  Loader2,
  MessageCircle,
  QrCode,
  RefreshCw,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Twitter,
  Upload,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAppState } from '@/context/app-state-provider';
import { useFirebase, useUser } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { PRIMARY_DOMAIN } from '@/lib/site-config';
import {
  buildSocialShareUrls,
  normalizeCustomDomain,
  normalizeShareAnalytics,
  resolveVendorCatalogueUrls,
  type CatalogueShareAnalytics,
} from '@/lib/catalogue-sharing';
import { getCombinedPromoVideos } from '@/components/app/promo-video-slider';
import { normalizeCatalogueTheme } from '@/lib/catalogue-themes';

function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function compressThumbnailFile(file: File, maxDim = 1000, quality = 0.76): Promise<string> {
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
          canvas.width = Math.max(1, width);
          canvas.height = Math.max(1, height);
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(dataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', quality));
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
 * Generates a high-resolution QR code data URL with the client's logo centered cleanly.
 */
export async function generateBrandedQrDataUrl(targetUrl: string, logoSrc?: string): Promise<string> {
  const size = 640;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;

  await QRCode.toCanvas(canvas, targetUrl, {
    width: size,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#0B1120',
      light: '#FFFFFF',
    },
  });

  if (logoSrc) {
    const logoImg = await loadImageElement(logoSrc);
    if (logoImg) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const badgeSize = Math.round(size * 0.22);
        const cx = size / 2;
        const cy = size / 2;
        const rx = cx - badgeSize / 2;
        const ry = cy - badgeSize / 2;

        ctx.save();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.roundRect(rx - 10, ry - 10, badgeSize + 20, badgeSize + 20, 22);
        ctx.fill();
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#D97706';
        ctx.stroke();

        ctx.beginPath();
        ctx.roundRect(rx, ry, badgeSize, badgeSize, 16);
        ctx.clip();
        ctx.drawImage(logoImg, rx, ry, badgeSize, badgeSize);
        ctx.restore();
      }
    }
  }

  return canvas.toDataURL('image/png');
}

/**
 * Generates a print-ready 1200x1520 Branded QR Standee PNG (Client Logo + Business Name + QR + Custom Domain).
 */
export async function buildBrandedQrPosterDataUrl(params: {
  businessName: string;
  catalogueUrl: string;
  displayHost: string;
  logoSrc?: string;
  category?: string;
}): Promise<string> {
  const width = 1200;
  const height = 1520;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  // Dark luxury background
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#090D16');
  bg.addColorStop(0.55, '#111827');
  bg.addColorStop(1, '#1E1608');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Outer Golden Frame
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 20;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  // Top Golden Ribbon
  const ribbon = ctx.createLinearGradient(0, 0, width, 0);
  ribbon.addColorStop(0, '#92400E');
  ribbon.addColorStop(0.5, '#FACC15');
  ribbon.addColorStop(1, '#D97706');
  ctx.fillStyle = ribbon;
  ctx.fillRect(34, 34, width - 68, 22);

  // Client Logo
  const logoImg = params.logoSrc ? await loadImageElement(params.logoSrc) : null;
  const logoSize = 156;
  const logoX = (width - logoSize) / 2;
  const logoY = 94;
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(logoX - 8, logoY - 8, logoSize + 16, logoSize + 16, 36);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#F59E0B';
  ctx.stroke();

  ctx.beginPath();
  ctx.roundRect(logoX, logoY, logoSize, logoSize, 28);
  ctx.clip();
  if (logoImg) {
    ctx.drawImage(logoImg, logoX, logoY, logoSize, logoSize);
  } else {
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(logoX, logoY, logoSize, logoSize);
    ctx.fillStyle = '#090D16';
    ctx.font = '900 58px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((params.businessName || 'LC').slice(0, 2).toUpperCase(), width / 2, logoY + logoSize / 2);
  }
  ctx.restore();

  // Business Name & Subtitle
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 54px sans-serif';
  ctx.fillText((params.businessName || 'Live Catalogue').slice(0, 28), width / 2, 326);

  ctx.fillStyle = '#FDE047';
  ctx.font = '800 26px sans-serif';
  ctx.fillText((params.category || 'OFFICIAL LIVE DIGITAL CATALOGUE').toUpperCase().slice(0, 44), width / 2, 374);

  // White 3D QR Card
  const cardW = 740;
  const cardH = 740;
  const cardX = (width - cardW) / 2;
  const cardY = 425;

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 38;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 42);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 42);
  ctx.stroke();

  const qrDataUrl = await generateBrandedQrDataUrl(params.catalogueUrl, params.logoSrc);
  const qrImg = await loadImageElement(qrDataUrl);
  if (qrImg) {
    ctx.drawImage(qrImg, cardX + 42, cardY + 42, cardW - 84, cardH - 84);
  }

  // Scan Call-to-Action Pill
  const pillW = 760;
  const pillH = 88;
  const pillX = (width - pillW) / 2;
  const pillY = 1220;
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, pillH, 24);
  ctx.fill();

  ctx.fillStyle = '#090D16';
  ctx.font = '900 34px sans-serif';
  ctx.fillText('SCAN QR — OPEN LIVE CATALOGUE', width / 2, pillY + 56);

  // Verified Live Catalogue URL Footer
  const footerUrlText = params.displayHost.includes('/')
    ? params.displayHost
    : `${params.displayHost}/catalogue`;
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '800 28px monospace';
  ctx.fillText(footerUrlText.slice(0, 56), width / 2, 1380);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '700 22px sans-serif';
  ctx.fillText('Browse Live Products, Prices, Offers & Instant WhatsApp Booking', width / 2, 1432);

  return canvas.toDataURL('image/png');
}

export async function downloadBrandedQrPng(params: {
  businessName: string;
  catalogueUrl: string;
  displayHost: string;
  logoSrc?: string;
  category?: string;
}) {
  const posterUrl = await buildBrandedQrPosterDataUrl(params);
  const safeFile = (params.businessName || 'catalogue').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const a = document.createElement('a');
  a.href = posterUrl;
  a.download = `${safeFile}-live-shop-qr.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export async function downloadBrandedQrJpg(params: {
  businessName: string;
  catalogueUrl: string;
  displayHost: string;
  logoSrc?: string;
  category?: string;
}) {
  const posterPngUrl = await buildBrandedQrPosterDataUrl(params);
  const img = await loadImageElement(posterPngUrl);
  if (!img) throw new Error('Unable to render JPG QR poster');
  const canvas = document.createElement('canvas');
  canvas.width = img.width || 1200;
  canvas.height = img.height || 1520;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const jpgUrl = canvas.toDataURL('image/jpeg', 0.94);
  const safeFile = (params.businessName || 'catalogue').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const a = document.createElement('a');
  a.href = jpgUrl;
  a.download = `${safeFile}-live-shop-qr.jpg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export async function downloadBrandedQrPdf(params: {
  businessName: string;
  catalogueUrl: string;
  displayHost: string;
  logoSrc?: string;
  category?: string;
}) {
  const posterUrl = await buildBrandedQrPosterDataUrl(params);
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  // Fit 1200x1520 nicely onto A4 (210x297mm) with balanced margins
  const marginX = 15;
  const renderW = 180;
  const renderH = (renderW * 1520) / 1200; // ~228mm
  const marginY = (297 - renderH) / 2;
  pdf.addImage(posterUrl, 'PNG', marginX, marginY, renderW, renderH, undefined, 'FAST');
  const safeFile = (params.businessName || 'catalogue').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  pdf.save(`${safeFile}-live-catalogue-qr.pdf`);
}

/**
 * Recursively removes any `undefined` properties so Firestore setDoc never rejects
 * with "Unsupported field value: undefined".
 */
function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value as Record<string, any>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

/**
 * Syncs the vendor's full public Live Catalogue storefront to BOTH Firestore `public_vendor_seo/{uid}`
 * (for authenticated vendors) AND `/api/catalogue/publish` (instant cross-device / cross-tab snapshot
 * that works seamlessly for signed-in AND guest/demo stores), so shared links, QR scans, and SSR
 * OpenGraph thumbnails ALWAYS render the complete read-only website with products, cart & booking.
 */
export async function syncPublicLiveCatalogue(params: {
  firestore?: any;
  uid: string;
  businessDetails: Record<string, any>;
  publishedItems: any[];
  importedGooglePhotos?: any[];
}): Promise<{ synced: boolean; firestoreSynced: boolean; serverSynced: boolean }> {
  const { firestore, uid, businessDetails, publishedItems, importedGooglePhotos } = params;
  if (!uid || !/^[a-zA-Z0-9_.\-]{2,128}$/.test(uid)) {
    return { synced: false, firestoreSynced: false, serverSynced: false };
  }

  const businessName = (String(businessDetails?.name || '').trim() || 'Verified Business').slice(0, 180);
  const runtimeOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const urls = resolveVendorCatalogueUrls(businessDetails, uid, runtimeOrigin);

  // Conservative byte budget tracker so large base64 data URLs + Firestore Protobuf overhead never breach 1 MiB
  let remainingBase64Budget = 380_000;
  const pickBudgetedImage = (val: unknown, maxSingleChars = 95_000): string => {
    if (typeof val !== 'string') return '';
    const trimmed = val.trim();
    if (!trimmed) return '';
    if (/^https?:\/\//i.test(trimmed)) return trimmed.slice(0, 1200);
    if (trimmed.startsWith('data:image/')) {
      if (trimmed.length <= maxSingleChars && trimmed.length <= remainingBase64Budget) {
        remainingBase64Budget -= trimmed.length;
        return trimmed;
      }
    }
    return '';
  };

  const safeLogo = pickBudgetedImage(businessDetails?.logo, 110_000);
  const rawBanners: string[] = [];
  if (Array.isArray(businessDetails?.banners)) {
    businessDetails.banners.forEach((b: unknown) => {
      if (typeof b === 'string' && b.trim() && !rawBanners.includes(b.trim())) {
        rawBanners.push(b.trim());
      }
    });
  }
  if (typeof businessDetails?.banner === 'string' && businessDetails.banner.trim()) {
    if (!rawBanners.includes(businessDetails.banner.trim())) {
      rawBanners.push(businessDetails.banner.trim());
    }
  }
  const safeBanners = rawBanners
    .slice(0, 6)
    .map((b) => pickBudgetedImage(b, 140_000))
    .filter(Boolean);
  const safeCover = safeBanners[0] || '';
  const safeThumbnailPoster = pickBudgetedImage(businessDetails?.thumbnailPoster, 140_000);

  // Sync full published items (up to 60 items) with variants, stock, duration & images
  const safeCatalogItems = (Array.isArray(publishedItems) ? publishedItems : [])
    .slice(0, 60)
    .map((item) => {
      const rawImages: string[] = Array.isArray(item.images)
        ? item.images.filter((u: unknown) => typeof u === 'string' && u.trim())
        : item.image
        ? [String(item.image)]
        : item.uri
        ? [String(item.uri)]
        : [];
      const primaryImage = pickBudgetedImage(rawImages[0], 32_000);
      const extraImages = rawImages
        .slice(1, 4)
        .map((u) => pickBudgetedImage(u, 22_000))
        .filter(Boolean);
      const safeImages = primaryImage ? [primaryImage, ...extraImages] : extraImages;
      const safeVariants = Array.isArray(item.variants)
        ? item.variants.slice(0, 10).map((v: any) => ({
            id: String(v?.id || ''),
            label: String(v?.label || 'Option').slice(0, 40),
            value: String(v?.value || '').slice(0, 60),
            price: Number(v?.price || 0),
          }))
        : [];

      return {
        id: String(item.id || ''),
        name: String(item.name || 'Item').slice(0, 120),
        price: Number(item.price || 0),
        mrp: Number(item.mrp || 0),
        category: String(item.category || '').slice(0, 60),
        type: String(item.type || 'Product').slice(0, 40),
        sku: String(item.sku || '').slice(0, 40),
        stock: String(item.stock || '').slice(0, 40),
        duration: String(item.duration || '').slice(0, 40),
        bookingEnabled: Boolean(item.bookingEnabled),
        description: String(item.description || '').slice(0, 320),
        image: safeImages[0] || '',
        images: safeImages,
        variants: safeVariants,
        isDhamakaOffer: Boolean(item.isDhamakaOffer),
        artistId: String(item.artistId || '').slice(0, 80),
        artistName: String(item.artistName || '').slice(0, 80),
      };
    });

  // Sync YouTube promo videos (for PromoVideoSlider below Dhamaka Offers)
  const promoVideos = getCombinedPromoVideos(businessDetails)
    .slice(0, 12)
    .map((v) => ({
      id: v.id,
      title: v.title.slice(0, 120),
      youtubeUrl: v.youtubeUrl.slice(0, 300),
      videoId: v.videoId,
      embedUrl: v.embedUrl,
      thumbnailUrl: v.thumbnailUrl,
    }));

  // Sync Google Imported Items & Gallery (for section directly above Google Map)
  const rawGallery = Array.isArray(importedGooglePhotos) && importedGooglePhotos.length > 0
    ? importedGooglePhotos
    : Array.isArray(businessDetails?.googleCataloguePhotos) && businessDetails.googleCataloguePhotos.length > 0
    ? businessDetails.googleCataloguePhotos
    : Array.isArray(businessDetails?.googlePhotos)
    ? businessDetails.googlePhotos.map((p: any, idx: number) => ({
        id: `gp-${idx}`,
        uri: p?.uri || '',
        title: `${businessName} — Photo ${idx + 1}`,
        attribution: p?.attribution || null,
      }))
    : [];

  const safeGoogleGallery = rawGallery
    .slice(0, 16)
    .map((photo: any, idx: number) => ({
      id: String(photo?.id || `gp-${idx}`),
      uri: pickBudgetedImage(photo?.uri, 30_000),
      title: String(photo?.title || `${businessName} #${idx + 1}`).slice(0, 120),
      price: typeof photo?.price === 'number' && photo.price > 0 ? photo.price : null,
      mrp: typeof photo?.mrp === 'number' && photo.mrp > 0 ? photo.mrp : null,
      category: String(photo?.category || '').slice(0, 60),
      type: String(photo?.type || '').slice(0, 40),
      description: String(photo?.description || '').slice(0, 200),
      attribution: photo?.attribution?.displayName
        ? {
            displayName: String(photo.attribution.displayName).slice(0, 80),
            uri: String(photo.attribution.uri || '').slice(0, 300),
          }
        : null,
    }))
    .filter((p: any) => Boolean(p.uri));

  // Sync Google Reviews & Opening Hours (read-only footer)
  const safeGoogleReviews = Array.isArray(businessDetails?.googleReviews)
    ? businessDetails.googleReviews.slice(0, 4).map((rev: any) => ({
        author: String(rev?.author || 'Customer').slice(0, 80),
        rating: Number(rev?.rating || 5),
        text: String(rev?.text || '').slice(0, 350),
        relativeTime: String(rev?.relativeTime || '').slice(0, 60),
      }))
    : [];

  const safeOpeningHours = Array.isArray(businessDetails?.googleOpeningHoursText)
    ? businessDetails.googleOpeningHoursText.slice(0, 7).map((line: any) => String(line || '').slice(0, 100))
    : [];

  // Sync Instagram showcase (read-only)
  const safeInstagramShowcase = businessDetails?.instagramShowcase
    ? {
        username: String(businessDetails.instagramShowcase.username || '').slice(0, 80),
        profileUrl: String(businessDetails.instagramShowcase.profileUrl || '').slice(0, 260),
        videos: Array.isArray(businessDetails.instagramShowcase.videos)
          ? businessDetails.instagramShowcase.videos.slice(0, 8).map((v: any, i: number) => ({
              id: String(v?.id || `ig-${i}`),
              title: String(v?.title || `Reel #${i + 1}`).slice(0, 100),
              url: String(v?.url || v?.reelUrl || '').slice(0, 300),
              thumbnailUrl: pickBudgetedImage(v?.thumbnailUrl || v?.thumbnail, 20_000),
              views: Number(v?.views || 0),
            }))
          : [],
      }
    : null;

  // Sync Legal Policies (read-only modals in public footer)
  const safePolicies = {
    termsAndConditions: String(businessDetails?.policies?.termsAndConditions || '').slice(0, 4000),
    privacyPolicy: String(businessDetails?.policies?.privacyPolicy || '').slice(0, 4000),
    returnPolicy: String(businessDetails?.policies?.returnPolicy || '').slice(0, 4000),
  };

  const payload = {
    vendorId: uid,
    businessName,
    tagline: String(businessDetails?.tagline || '').slice(0, 160),
    category: String(businessDetails?.category || '').slice(0, 120),
    description: String(businessDetails?.description || '').slice(0, 400),
    seoTitle: String(
      businessDetails?.seoTitle || `${businessName} — Live Digital Catalogue`
    ).slice(0, 120),
    seoDescription: String(
      businessDetails?.seoDescription ||
        businessDetails?.description ||
        `Explore ${businessName} Live Digital Catalogue, prices, offers & book online.`
    ).slice(0, 300),
    city: String(businessDetails?.city || '').slice(0, 100),
    state: String(businessDetails?.state || '').slice(0, 100),
    pincode: String(businessDetails?.pincode || '').slice(0, 20),
    address: String(businessDetails?.address || '').slice(0, 350),
    publicPhone: String(businessDetails?.phone || '').slice(0, 32),
    whatsapp: String(
      businessDetails?.onlineRadar?.whatsappNumber ||
        businessDetails?.socialLinks?.whatsapp ||
        businessDetails?.phone ||
        ''
    ).slice(0, 32),
    website: String(businessDetails?.onlineRadar?.websiteUrl || businessDetails?.website || '').slice(0, 240),
    logo: safeLogo,
    banner: safeCover,
    banners: safeBanners,
    coverImage: safeCover,
    thumbnailPoster: safeThumbnailPoster,
    customDomain: urls.customDomain,
    verifiedSubdomain: urls.subdomainSlug,
    verifiedSubdomainHost: urls.verifiedSubdomainHost,
    shopSlug: urls.shopSlug,
    catalogueUrl: urls.catalogueUrl,
    domainStatus: urls.domainStatus,
    googlePlaceId: String(businessDetails?.googlePlaceId || '').slice(0, 120),
    googleMapsUri: String(businessDetails?.googleMapsUri || '').slice(0, 500),
    googleDirectionsUri: String(businessDetails?.googleDirectionsUri || '').slice(0, 500),
    latitude: typeof businessDetails?.latitude === 'number' ? businessDetails.latitude : null,
    longitude: typeof businessDetails?.longitude === 'number' ? businessDetails.longitude : null,
    googleRating: typeof businessDetails?.googleRating === 'number' ? businessDetails.googleRating : null,
    googleReviewCount: Number(businessDetails?.googleReviewCount || 0),
    googleReviews: safeGoogleReviews,
    googleOpeningHoursText: safeOpeningHours,
    googleGalleryPhotos: safeGoogleGallery,
    promoVideos,
    instagramShowcase: safeInstagramShowcase,
    policies: safePolicies,
    socialLinks: {
      facebook: String(businessDetails?.socialLinks?.facebook || '').slice(0, 240),
      instagram: String(
        businessDetails?.socialLinks?.instagram ||
          businessDetails?.instagramShowcase?.profileUrl ||
          ''
      ).slice(0, 240),
      youtube: String(businessDetails?.socialLinks?.youtube || '').slice(0, 240),
      twitter: String(businessDetails?.socialLinks?.twitter || '').slice(0, 240),
    },
    catalogItems: safeCatalogItems,
    catalogueTheme: normalizeCatalogueTheme(businessDetails?.catalogueTheme),
    artists: Array.isArray(businessDetails?.artists)
      ? businessDetails.artists.slice(0, 24).map((a: any, i: number) => ({
          id: String(a?.id || `artist-${i}`).slice(0, 80),
          name: String(a?.name || '').trim().slice(0, 80),
          role: String(a?.role || '').trim().slice(0, 80),
          photo: pickBudgetedImage(a?.photo, 35_000),
        })).filter((a: any) => Boolean(a.name))
      : [],
    artistStripPosition:
      businessDetails?.artistStripPosition === 'top' ||
      businessDetails?.artistStripPosition === 'middle' ||
      businessDetails?.artistStripPosition === 'bottom'
        ? businessDetails.artistStripPosition
        : 'bottom',
    artistStripTheme:
      businessDetails?.artistStripTheme && typeof businessDetails.artistStripTheme === 'object'
        ? businessDetails.artistStripTheme
        : null,
    featureVisibility:
      businessDetails?.featureVisibility && typeof businessDetails.featureVisibility === 'object'
        ? businessDetails.featureVisibility
        : null,
    shareAnalytics: normalizeShareAnalytics(businessDetails?.catalogueShareAnalytics),
    isPublished: true,
    updatedAt: new Date().toISOString(),
  };

  const cleanPayload = stripUndefinedDeep(payload);

  const keepHttpsOnly = (u: string) => (/^https?:\/\//i.test(u) ? u : '');
  const buildSlimPayload = () =>
    stripUndefinedDeep({
      ...cleanPayload,
      logo: keepHttpsOnly(safeLogo) || (safeLogo.length <= 45_000 ? safeLogo : ''),
      banner: safeBanners.map(keepHttpsOnly).filter(Boolean)[0] || (safeCover.length <= 90_000 ? safeCover : ''),
      banners:
        safeBanners.map(keepHttpsOnly).filter(Boolean).length > 0
          ? safeBanners.map(keepHttpsOnly).filter(Boolean)
          : safeCover.length <= 90_000 && safeCover
          ? [safeCover]
          : [],
      coverImage: safeBanners.map(keepHttpsOnly).filter(Boolean)[0] || (safeCover.length <= 90_000 ? safeCover : ''),
      thumbnailPoster: keepHttpsOnly(safeThumbnailPoster),
      catalogItems: safeCatalogItems.map((it) => ({
        ...it,
        image: keepHttpsOnly(it.image),
        images: it.images.map(keepHttpsOnly).filter(Boolean),
      })),
      googleGalleryPhotos: safeGoogleGallery
        .map((g: any) => ({ ...g, uri: keepHttpsOnly(g.uri) }))
        .filter((g: any) => Boolean(g.uri)),
      artists: Array.isArray(cleanPayload.artists)
        ? cleanPayload.artists.map((a: any) => ({
            ...a,
            photo: keepHttpsOnly(a.photo) || (String(a.photo || '').length <= 22_000 ? a.photo : ''),
          }))
        : [],
    });

  let serverSynced = false;
  let firestoreSynced = false;

  // 1. Publish instant cross-device snapshot to /api/catalogue/publish (works for BOTH signed-in & guest stores)
  if (typeof fetch === 'function') {
    try {
      const res = await fetch('/api/catalogue/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vendorId: uid, payload: cleanPayload }),
        keepalive: true,
      });
      if (res.ok) {
        serverSynced = true;
      } else if (res.status === 413) {
        const retryRes = await fetch('/api/catalogue/publish', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ vendorId: uid, payload: buildSlimPayload() }),
          keepalive: true,
        });
        serverSynced = retryRes.ok;
      }
    } catch (err) {
      console.warn('Live catalogue server snapshot publish failed:', err);
    }
  }

  // 2. Persist permanently to Firestore `public_vendor_seo/{uid}` for authenticated vendors
  if (firestore && uid !== 'GUEST_NODE' && uid !== 'demo-vendor') {
    try {
      await setDoc(doc(firestore, 'public_vendor_seo', uid), cleanPayload, { merge: true });
      firestoreSynced = true;
    } catch (err) {
      console.warn('Primary public_vendor_seo sync failed, retrying compact payload:', err);
      try {
        await setDoc(doc(firestore, 'public_vendor_seo', uid), buildSlimPayload(), { merge: true });
        firestoreSynced = true;
      } catch (retryErr) {
        console.warn('Compact public_vendor_seo sync also failed:', retryErr);
      }
    }
  }

  return {
    synced: firestoreSynced || serverSynced,
    firestoreSynced,
    serverSynced,
  };
}

export type ShareStudioTab = 'qr' | 'share' | 'thumbnail' | 'domain';

interface CatalogueQrShareStudioProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTab?: ShareStudioTab;
  publishedItems: any[];
  importedGooglePhotos?: any[];
}

export function CatalogueQrShareStudio({
  open,
  onOpenChange,
  initialTab = 'qr',
  publishedItems,
  importedGooglePhotos,
}: CatalogueQrShareStudioProps) {
  const { businessDetails, setBusinessDetails, currentUser, isGuestMode } = useAppState();
  const { firestore } = useFirebase();
  const { user } = useUser();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<ShareStudioTab>(initialTab);
  const [runtimeOrigin, setRuntimeOrigin] = useState<string>('');
  const [qrPreviewUrl, setQrPreviewUrl] = useState<string>('');
  const [isGeneratingQr, setIsGeneratingQr] = useState(false);
  const [isDownloading, setIsDownloading] = useState<'png' | 'jpg' | 'pdf' | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [customDomainInput, setCustomDomainInput] = useState('');
  const [subdomainInput, setSubdomainInput] = useState('');
  const [isSavingDomain, setIsSavingDomain] = useState(false);
  const [isUploadingThumb, setIsUploadingThumb] = useState(false);
  const [ogVersion, setOgVersion] = useState(1);

  const thumbInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setRuntimeOrigin(window.location.origin);
    }
  }, []);

  const vendorId = user?.uid || currentUser?.uid || 'demo-vendor';
  const businessName = businessDetails?.name || 'My Business';
  const resolved = useMemo(
    () => resolveVendorCatalogueUrls(businessDetails, vendorId, runtimeOrigin),
    [businessDetails, vendorId, runtimeOrigin]
  );
  const [liveEventsAnalytics, setLiveEventsAnalytics] = useState<Partial<CatalogueShareAnalytics> | null>(null);

  useEffect(() => {
    if (!open || !vendorId) return;
    let active = true;
    fetch(`/api/shop/events?vendorId=${encodeURIComponent(vendorId)}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.ok && data.analytics) {
          setLiveEventsAnalytics(data.analytics);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, vendorId]);

  const analytics = useMemo(() => {
    const base = normalizeShareAnalytics(businessDetails?.catalogueShareAnalytics);
    const live = liveEventsAnalytics ? normalizeShareAnalytics(liveEventsAnalytics) : null;
    if (!live) return base;
    return {
      totalShares: base.totalShares + live.totalShares,
      whatsapp: base.whatsapp + live.whatsapp,
      facebook: base.facebook + live.facebook,
      instagram: base.instagram + live.instagram,
      telegram: base.telegram + live.telegram,
      twitter: base.twitter + live.twitter,
      copy: base.copy + live.copy,
      native: base.native + live.native,
      qrOpens: (base.qrOpens || 0) + (live.qrOpens || 0),
      qrDownloads: base.qrDownloads + live.qrDownloads,
      lastSharedAt: live.lastSharedAt || base.lastSharedAt,
    };
  }, [businessDetails?.catalogueShareAnalytics, liveEventsAnalytics]);
  const shareLinks = useMemo(
    () =>
      buildSocialShareUrls({
        businessName,
        catalogueUrl: resolved.catalogueUrl,
        tagline: businessDetails?.tagline || businessDetails?.description,
      }),
    [businessName, resolved.catalogueUrl, businessDetails?.tagline, businessDetails?.description]
  );

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setCustomDomainInput(resolved.customDomain || '');
      setSubdomainInput(resolved.subdomainSlug || '');
    }
  }, [open, initialTab, resolved.customDomain, resolved.subdomainSlug]);

  // Generate live branded QR code whenever modal opens or URL/logo updates
  useEffect(() => {
    if (!open) return;
    let active = true;
    setIsGeneratingQr(true);
    generateBrandedQrDataUrl(resolved.catalogueUrl, businessDetails?.logo)
      .then((url) => {
        if (active) setQrPreviewUrl(url);
      })
      .catch(() => {
        if (active) setQrPreviewUrl('');
      })
      .finally(() => {
        if (active) setIsGeneratingQr(false);
      });
    return () => {
      active = false;
    };
  }, [open, resolved.catalogueUrl, businessDetails?.logo]);

  // Keep live public storefront snapshot fresh whenever studio opens (signed-in AND guest/demo)
  useEffect(() => {
    if (!open || !vendorId) return;
    syncPublicLiveCatalogue({
      firestore: isGuestMode ? undefined : firestore,
      uid: vendorId,
      businessDetails,
      publishedItems,
      importedGooglePhotos,
    }).catch(() => {
      // non-blocking background sync
    });
  }, [open, isGuestMode, firestore, vendorId, businessDetails, publishedItems, importedGooglePhotos]);

  const persistCataloguePatch = async (
    patch: Record<string, any>,
    successMsg?: string
  ) => {
    const updatedDetails = {
      ...(businessDetails || {}),
      ...patch,
    };
    setBusinessDetails(updatedDetails);

    if (isGuestMode || !firestore || !user?.uid) {
      try {
        if (typeof window !== 'undefined') {
          const serialized = JSON.stringify(updatedDetails);
          window.sessionStorage.setItem('dmb_guest_business_details', serialized);
          window.localStorage.setItem('dmb_guest_business_details', serialized);
        }
      } catch {
        // ignore storage quota
      }
      await syncPublicLiveCatalogue({
        firestore: undefined,
        uid: vendorId,
        businessDetails: updatedDetails,
        publishedItems,
        importedGooglePhotos,
      });
      if (successMsg) toast({ title: successMsg });
      return;
    }

    await setDoc(
      doc(firestore, 'users', user.uid),
      {
        businessDetails: patch,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    await syncPublicLiveCatalogue({
      firestore,
      uid: user.uid,
      businessDetails: updatedDetails,
      publishedItems,
      importedGooglePhotos,
    });
    if (successMsg) toast({ title: successMsg });
  };

  const recordShareEvent = async (
    channel: keyof Pick<
      CatalogueShareAnalytics,
      'whatsapp' | 'facebook' | 'instagram' | 'telegram' | 'twitter' | 'copy' | 'native' | 'qrDownloads'
    >
  ) => {
    const nextAnalytics: CatalogueShareAnalytics = {
      ...analytics,
      [channel]: (analytics[channel] || 0) + 1,
      totalShares:
        channel === 'qrDownloads'
          ? analytics.totalShares
          : analytics.totalShares + 1,
      lastSharedAt: new Date().toISOString(),
    };
    try {
      await persistCataloguePatch({ catalogueShareAnalytics: nextAnalytics });
    } catch {
      // non-blocking analytics update
    }
  };

  const handleCopyText = async (text: string, key: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 2200);
    toast({ title: `${label} Copied`, description: text });
    if (key === 'catalogue-url') {
      void recordShareEvent('copy');
    }
  };

  const handleInstagramShare = async () => {
    await handleCopyText(shareLinks.message, 'instagram', 'Instagram Bio / Story Link');
    void recordShareEvent('instagram');
    toast({
      title: 'Ready for Instagram',
      description: 'Catalogue link & caption copied — paste into your Instagram Story Link Sticker, Bio, or DM.',
    });
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${businessName} — Live Digital Catalogue`,
          text: shareLinks.message,
          url: resolved.catalogueUrl,
        });
        void recordShareEvent('native');
        return;
      } catch {
        // user cancelled or unsupported in iframe -> fall back to copy
      }
    }
    await handleCopyText(resolved.catalogueUrl, 'native-fallback', 'Catalogue URL');
    void recordShareEvent('native');
  };

  const handleDownload = async (format: 'png' | 'jpg' | 'pdf') => {
    setIsDownloading(format);
    try {
      const payload = {
        businessName,
        catalogueUrl: resolved.catalogueUrl,
        displayHost: resolved.displayUrlLabel,
        logoSrc: businessDetails?.logo,
        category: businessDetails?.category,
      };
      if (format === 'png') {
        await downloadBrandedQrPng(payload);
      } else if (format === 'jpg') {
        await downloadBrandedQrJpg(payload);
      } else {
        await downloadBrandedQrPdf(payload);
      }
      void recordShareEvent('qrDownloads');
      toast({
        title: `QR Code ${format.toUpperCase()} Downloaded`,
        description: `Encoded URL: ${resolved.catalogueUrl}`,
      });
    } catch {
      toast({
        variant: 'destructive',
        title: 'QR Download Failed',
        description: 'Please try again in a moment.',
      });
    } finally {
      setIsDownloading(null);
    }
  };

  const handleSaveDomain = async () => {
    const rawCustom = customDomainInput.trim();
    const cleanedCustom = rawCustom ? normalizeCustomDomain(rawCustom) : '';
    if (rawCustom && !cleanedCustom) {
      toast({
        variant: 'destructive',
        title: 'Invalid Custom Domain',
        description: 'Enter a valid domain like www.kingtattoo.com (do not use localhost or platform root domain).',
      });
      return;
    }

    const cleanedSub = subdomainInput
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 36);

    setIsSavingDomain(true);
    try {
      const nextStatus = cleanedCustom
        ? businessDetails?.domainStatus === 'VERIFIED' && cleanedCustom === resolved.customDomain
          ? 'VERIFIED'
          : 'PENDING_DNS'
        : 'SUBDOMAIN_ACTIVE';

      await persistCataloguePatch(
        {
          customDomain: cleanedCustom,
          verifiedSubdomain: cleanedSub || resolved.subdomainSlug,
          domainStatus: nextStatus,
        },
        cleanedCustom
          ? `Custom Domain Saved (${cleanedCustom}/catalogue)`
          : `Verified Subdomain Active (${cleanedSub || resolved.subdomainSlug}.${PRIMARY_DOMAIN}/catalogue)`
      );
      setOgVersion((v) => v + 1);
    } catch {
      toast({
        variant: 'destructive',
        title: 'Domain Save Failed',
        description: 'Could not save domain settings. Please try again.',
      });
    } finally {
      setIsSavingDomain(false);
    }
  };

  const handleThumbnailUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) {
      toast({
        variant: 'destructive',
        title: 'Invalid Image',
        description: 'Please select a PNG, JPG, or WebP poster image.',
      });
      return;
    }

    setIsUploadingThumb(true);
    try {
      const compressed = await compressThumbnailFile(file, 1000, 0.74);
      await persistCataloguePatch(
        { thumbnailPoster: compressed },
        'Custom Thumbnail Poster Saved'
      );
      setOgVersion((v) => v + 1);
    } catch {
      toast({
        variant: 'destructive',
        title: 'Upload Failed',
        description: 'Unable to save thumbnail poster.',
      });
    } finally {
      setIsUploadingThumb(false);
    }
  };

  const ogPreviewSrc = `${resolved.ogImagePath}?name=${encodeURIComponent(businessName)}&category=${encodeURIComponent(businessDetails?.category || '')}&domain=${encodeURIComponent(resolved.customDomain || '')}&sub=${encodeURIComponent(resolved.subdomainSlug || '')}&v=${ogVersion}`;

  const domainBadge =
    resolved.domainStatus === 'VERIFIED'
      ? { label: 'CUSTOM DOMAIN VERIFIED', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50' }
      : resolved.domainStatus === 'PENDING_DNS'
      ? { label: 'CUSTOM DOMAIN — DNS READY', cls: 'bg-amber-500/20 text-amber-300 border-amber-400/50' }
      : resolved.domainStatus === 'SUSPENDED'
      ? { label: 'DOMAIN SUSPENDED (FALLBACK)', cls: 'bg-rose-500/20 text-rose-300 border-rose-400/50' }
      : { label: 'VERIFIED SUBDOMAIN ACTIVE', cls: 'bg-sky-500/20 text-sky-300 border-sky-400/50' };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto bg-[#0b1018] text-white border-[3px] border-amber-500 rounded-3xl p-0 shadow-[0_24px_70px_rgba(0,0,0,0.85)]">
        {/* Top 3D Luxury Golden Accent Strip */}
        <div className="h-2 w-full bg-gradient-to-r from-[#92400E] via-[#FACC15] to-[#D97706]" />

        <div className="p-5 sm:p-7 space-y-5">
          <DialogHeader className="text-left space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 flex items-center justify-center shadow-[0_6px_0_#92400E] shrink-0">
                  <QrCode className="w-6 h-6" />
                </div>
                <div>
                  <DialogTitle className="text-lg sm:text-2xl font-black uppercase tracking-tight text-white">
                    Live Catalogue QR &amp; Share Studio
                  </DialogTitle>
                  <DialogDescription className="text-xs sm:text-sm text-slate-400 font-medium">
                    Custom Domain Link • Dynamic WhatsApp Thumbnail • Print-Ready QR Code
                  </DialogDescription>
                </div>
              </div>

              <span className={cn('px-3 py-1 rounded-xl border text-[11px] font-black uppercase tracking-wider', domainBadge.cls)}>
                {domainBadge.label}
              </span>
            </div>
          </DialogHeader>

          {/* Active Verified Catalogue URL Ribbon — One-Click Copy + Open Live Website */}
          <div className="rounded-2xl bg-[#131b2b] border-2 border-amber-500/60 p-3.5 space-y-2.5 shadow-inner">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-amber-400 shrink-0" />
                {resolved.mode === 'custom_domain'
                  ? 'Live Custom Domain Website Link'
                  : 'Live Website Catalogue Link (Share & Scan Ready)'}
              </p>
              <span className="text-[10px] font-bold text-emerald-300 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Read-Only Customer Website
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                readOnly
                value={resolved.catalogueUrl}
                onFocus={(e) => e.currentTarget.select()}
                aria-label="Live Catalogue Shareable Link"
                className="flex-1 h-10 px-3 rounded-xl bg-black/50 border border-white/15 text-xs sm:text-sm font-mono font-bold text-white select-all focus:outline-none focus:border-amber-400"
              />
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void handleCopyText(resolved.catalogueUrl, 'catalogue-url', 'Catalogue Link')}
                  className="flex-1 sm:flex-none h-10 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black uppercase text-xs shadow-[0_4px_0_#92400E] active:translate-y-0.5"
                >
                  {copiedKey === 'catalogue-url' ? <Check className="w-4 h-4 mr-1.5" /> : <Copy className="w-4 h-4 mr-1.5" />}
                  {copiedKey === 'catalogue-url' ? 'Link Copied!' : 'Copy Link'}
                </Button>
                <a
                  href={resolved.catalogueUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black uppercase text-xs shadow-[0_4px_0_#065F46]"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open Live
                </a>
              </div>
            </div>
          </div>

          {/* 3D Tab Navigation */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { id: 'qr' as ShareStudioTab, label: 'QR Code & Print', icon: QrCode },
              { id: 'share' as ShareStudioTab, label: 'Social Sharing', icon: Share2 },
              { id: 'thumbnail' as ShareStudioTab, label: 'OG Thumbnail', icon: ImageIcon },
              { id: 'domain' as ShareStudioTab, label: 'Domain & Stats', icon: BarChart3 },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'flex items-center justify-center gap-2 h-11 px-3 rounded-xl font-black uppercase text-[11px] border-2 transition-all',
                    isActive
                      ? 'bg-gradient-to-b from-amber-400 to-amber-500 text-slate-950 border-amber-300 shadow-[0_4px_0_#92400E]'
                      : 'bg-[#131b2b] hover:bg-[#1a2438] text-slate-300 border-white/10'
                  )}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* ==========================================================
              TAB 1: 3D QR CODE STUDIO (SCAN + PNG + PDF DOWNLOAD)
          ========================================================== */}
          {activeTab === 'qr' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
              {/* Left: 3D Standee QR Preview */}
              <div className="md:col-span-5 flex flex-col items-center justify-center p-5 rounded-3xl bg-gradient-to-b from-[#161f32] to-[#0f1624] border-2 border-amber-500/60 shadow-[0_14px_30px_rgba(0,0,0,0.5)] space-y-3">
                <div className="flex items-center gap-2">
                  {businessDetails?.logo && (
                    <img
                      src={businessDetails.logo}
                      alt={businessName}
                      className="w-8 h-8 rounded-lg border border-amber-400 object-cover bg-white"
                    />
                  )}
                  <span className="text-xs font-black uppercase text-amber-300 truncate max-w-[200px]">
                    {businessName}
                  </span>
                </div>

                <div className="w-56 h-56 rounded-2xl bg-white p-3 border-4 border-amber-400 shadow-[0_10px_25px_rgba(245,158,11,0.3)] flex items-center justify-center">
                  {isGeneratingQr || !qrPreviewUrl ? (
                    <Loader2 className="w-8 h-8 animate-spin text-amber-600" />
                  ) : (
                    <img
                      src={qrPreviewUrl}
                      alt="Live Catalogue QR Code"
                      className="w-full h-full object-contain"
                    />
                  )}
                </div>

                <div className="text-center space-y-0.5">
                  <p className="text-[11px] font-black uppercase tracking-wider text-emerald-400">
                    Scan QR — Open Live Catalogue
                  </p>
                  <p className="text-[11px] font-mono text-slate-300 truncate max-w-[230px]">
                    {resolved.displayUrlLabel}
                  </p>
                </div>
              </div>

              {/* Right: Download PNG, Download PDF & Dynamic Sync Benefits */}
              <div className="md:col-span-7 space-y-4">
                <div className="space-y-1.5">
                  <h3 className="text-base sm:text-lg font-black uppercase text-white">
                    Dynamic Permanent QR Code
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    Customers scan this QR code to open your Live Catalogue directly on your custom domain. Any new product, service, photo, or price update syncs automatically—you never need to reprint your QR code.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <Button
                    type="button"
                    disabled={Boolean(isDownloading)}
                    onClick={() => void handleDownload('png')}
                    className="h-12 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black uppercase text-xs shadow-[0_5px_0_#065F46] active:translate-y-0.5"
                  >
                    {isDownloading === 'png' ? (
                      <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                    ) : (
                      <Download className="w-4 h-4 mr-1.5" />
                    )}
                    QR (PNG)
                  </Button>

                  <Button
                    type="button"
                    disabled={Boolean(isDownloading)}
                    onClick={() => void handleDownload('jpg')}
                    className="h-12 rounded-2xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black uppercase text-xs shadow-[0_5px_0_#075985] active:translate-y-0.5"
                  >
                    {isDownloading === 'jpg' ? (
                      <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                    ) : (
                      <ImageIcon className="w-4 h-4 mr-1.5" />
                    )}
                    QR (JPG)
                  </Button>

                  <Button
                    type="button"
                    disabled={Boolean(isDownloading)}
                    onClick={() => void handleDownload('pdf')}
                    className="h-12 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black uppercase text-xs shadow-[0_5px_0_#92400E] active:translate-y-0.5"
                  >
                    {isDownloading === 'pdf' ? (
                      <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                    ) : (
                      <FileText className="w-4 h-4 mr-1.5" />
                    )}
                    Standee (PDF)
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <a
                    href={resolved.catalogueUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 h-11 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black uppercase text-xs shadow-[0_4px_0_#1E3A8A]"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Open Live Website
                  </a>
                  <button
                    type="button"
                    onClick={() => setActiveTab('share')}
                    className="inline-flex items-center justify-center gap-2 h-11 rounded-xl bg-white/10 hover:bg-white/15 text-white font-black uppercase text-xs border border-white/20"
                  >
                    <Share2 className="w-4 h-4 text-amber-400" />
                    Share on WhatsApp
                  </button>
                </div>

                <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-3 flex items-start gap-2.5 text-xs text-emerald-200">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    Includes high-resolution Client Logo in center, golden counter-standee branding, and permanent custom domain link ({publishedItems.length} live items synced).
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* ==========================================================
              TAB 2: 3D SOCIAL MEDIA SHARING HUB (ALL 7 CHANNELS)
          ========================================================== */}
          {activeTab === 'share' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {/* 1. WhatsApp */}
                <a
                  href={shareLinks.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => void recordShareEvent('whatsapp')}
                  className="flex flex-col items-center justify-center gap-2 p-4 rounded-2xl bg-[#25D366] hover:bg-[#1EBE5D] text-slate-950 font-black text-xs uppercase border-2 border-[#86EFAC] shadow-[0_6px_0_#15803D] active:translate-y-0.5 transition-all"
                >
                  <MessageCircle className="w-7 h-7" />
                  <span>WhatsApp</span>
                </a>

                {/* 2. Instagram */}
                <button
                  type="button"
                  onClick={() => void handleInstagramShare()}
                  className="flex flex-col items-center justify-center gap-2 p-4 rounded-2xl bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] hover:opacity-95 text-white font-black text-xs uppercase border-2 border-pink-300/60 shadow-[0_6px_0_#831843] active:translate-y-0.5 transition-all"
                >
                  <Instagram className="w-7 h-7" />
                  <span>Instagram</span>
                </button>

                {/* 3. Facebook */}
                <a
                  href={shareLinks.facebook}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => void recordShareEvent('facebook')}
                  className="flex flex-col items-center justify-center gap-2 p-4 rounded-2xl bg-[#1877F2] hover:bg-[#166FE5] text-white font-black text-xs uppercase border-2 border-blue-300/60 shadow-[0_6px_0_#1E3A8A] active:translate-y-0.5 transition-all"
                >
                  <Facebook className="w-7 h-7" />
                  <span>Facebook</span>
                </a>

                {/* 4. Telegram */}
                <a
                  href={shareLinks.telegram}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => void recordShareEvent('telegram')}
                  className="flex flex-col items-center justify-center gap-2 p-4 rounded-2xl bg-[#229ED9] hover:bg-[#1B8EC5] text-white font-black text-xs uppercase border-2 border-sky-300/60 shadow-[0_6px_0_#0369A1] active:translate-y-0.5 transition-all"
                >
                  <Send className="w-7 h-7" />
                  <span>Telegram</span>
                </a>

                {/* 5. X (Twitter) */}
                <a
                  href={shareLinks.twitter}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => void recordShareEvent('twitter')}
                  className="flex flex-col items-center justify-center gap-2 p-4 rounded-2xl bg-slate-900 hover:bg-black text-white font-black text-xs uppercase border-2 border-slate-500 shadow-[0_6px_0_#020617] active:translate-y-0.5 transition-all"
                >
                  <Twitter className="w-7 h-7" />
                  <span>X (Twitter)</span>
                </a>

                {/* 6. Copy Catalogue Link */}
                <button
                  type="button"
                  onClick={() => void handleCopyText(resolved.catalogueUrl, 'catalogue-url', 'Catalogue Link')}
                  className="flex flex-col items-center justify-center gap-2 p-4 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs uppercase border-2 border-amber-200 shadow-[0_6px_0_#92400E] active:translate-y-0.5 transition-all"
                >
                  {copiedKey === 'catalogue-url' ? <Check className="w-7 h-7" /> : <Link2 className="w-7 h-7" />}
                  <span>{copiedKey === 'catalogue-url' ? 'Link Copied!' : 'Copy Link'}</span>
                </button>

                {/* 7. More Sharing Options */}
                <button
                  type="button"
                  onClick={() => void handleNativeShare()}
                  className="col-span-2 sm:col-span-1 lg:col-span-2 flex flex-col items-center justify-center gap-2 p-4 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-black text-xs uppercase border-2 border-indigo-300/50 shadow-[0_6px_0_#3730A3] active:translate-y-0.5 transition-all"
                >
                  <Share2 className="w-7 h-7" />
                  <span>More Sharing Options</span>
                </button>
              </div>

              {/* Pre-Formatted Share Message Box */}
              <div className="rounded-2xl bg-[#131b2b] border border-white/15 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black uppercase text-amber-300">
                    Auto-Generated Share Message (With Custom Domain)
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyText(shareLinks.message, 'share-msg', 'Share Caption')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold"
                  >
                    <Copy className="w-3 h-3" /> Copy Message
                  </button>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-xs text-slate-200 bg-black/40 p-3 rounded-xl border border-white/10">
                  {shareLinks.message}
                </pre>
              </div>
            </div>
          )}

          {/* ==========================================================
              TAB 3: WHATSAPP & SOCIAL THUMBNAIL PREVIEW + CUSTOMIZER
          ========================================================== */}
          {activeTab === 'thumbnail' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* WhatsApp Rich Link Preview Simulation */}
              <div className="lg:col-span-7 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase text-emerald-400 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    Live WhatsApp &amp; Facebook Link Preview
                  </span>
                  <button
                    type="button"
                    onClick={() => setOgVersion((v) => v + 1)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-300 hover:text-white"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Refresh Preview
                  </button>
                </div>

                {/* Authentic WhatsApp Bubble Frame */}
                <div className="rounded-2xl bg-[#0b141a] p-4 border-2 border-emerald-500/40 shadow-2xl">
                  <div className="max-w-md ml-auto rounded-2xl rounded-tr-sm bg-[#005c4b] p-2 shadow-lg space-y-2">
                    <div className="rounded-xl overflow-hidden bg-[#025144] border border-white/10">
                      <div className="aspect-[1200/630] w-full bg-slate-900 overflow-hidden">
                        <img
                          src={ogPreviewSrc}
                          alt={`${businessName} Dynamic OpenGraph Thumbnail`}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-2.5 space-y-0.5 text-left">
                        <p className="text-xs font-black text-white line-clamp-1">
                          {businessName} — Live Digital Catalogue
                        </p>
                        <p className="text-[11px] text-emerald-100/80 line-clamp-2">
                          {businessDetails?.description ||
                            `Browse live products, services, offers & book online from ${businessName}.`}
                        </p>
                        <p className="text-[10px] font-mono text-emerald-300 pt-0.5">
                          {resolved.displayHost}
                        </p>
                      </div>
                    </div>
                    <p className="text-[11px] text-emerald-100 px-1 break-all">
                      {resolved.catalogueUrl}
                    </p>
                  </div>
                </div>
              </div>

              {/* Change Thumbnail Poster Controls */}
              <div className="lg:col-span-5 space-y-4 rounded-2xl bg-[#131b2b] border border-white/15 p-4">
                <input
                  ref={thumbInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleThumbnailUpload}
                  className="hidden"
                />

                <div className="space-y-1">
                  <h4 className="text-sm font-black uppercase text-white">
                    Custom Thumbnail Poster
                  </h4>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Dynamic OpenGraph tags (<code className="text-amber-300">og:title</code>,{' '}
                    <code className="text-amber-300">og:description</code>,{' '}
                    <code className="text-amber-300">og:image</code>,{' '}
                    <code className="text-amber-300">og:url</code>) are automatically served server-side for every client. Upload a custom poster image anytime to override the cover photo inside the shared card.
                  </p>
                </div>

                <Button
                  type="button"
                  disabled={isUploadingThumb}
                  onClick={() => thumbInputRef.current?.click()}
                  className="w-full h-11 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black uppercase text-xs shadow-[0_4px_0_#92400E]"
                >
                  {isUploadingThumb ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4 mr-2" />
                  )}
                  Change Thumbnail Poster
                </Button>

                {businessDetails?.thumbnailPoster && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isUploadingThumb}
                    onClick={async () => {
                      setIsUploadingThumb(true);
                      try {
                        await persistCataloguePatch(
                          { thumbnailPoster: '' },
                          'Reset to Main Cover Banner'
                        );
                        setOgVersion((v) => v + 1);
                      } finally {
                        setIsUploadingThumb(false);
                      }
                    }}
                    className="w-full h-10 rounded-xl border-white/20 bg-white/5 hover:bg-white/10 text-white text-xs font-bold"
                  >
                    Use Main Cover Banner Instead
                  </Button>
                )}

                <div className="pt-2 border-t border-white/10 space-y-1.5 text-[11px] text-slate-300">
                  <p className="font-black text-amber-300 uppercase">Verified OG Meta Tags Active:</p>
                  <p className="truncate">• og:type = website</p>
                  <p className="truncate">• og:url = {resolved.catalogueUrl}</p>
                  <p className="truncate">• og:image = 1200×630 Dynamic PNG</p>
                </div>
              </div>
            </div>
          )}

          {/* ==========================================================
              TAB 4: CUSTOM DOMAIN INTEGRATION & SHARE ANALYTICS
          ========================================================== */}
          {activeTab === 'domain' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Custom Domain Form */}
              <div className="lg:col-span-7 rounded-2xl bg-[#131b2b] border-2 border-amber-500/40 p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-black uppercase text-white flex items-center gap-2">
                    <Globe className="w-4 h-4 text-amber-400" />
                    Client Custom Domain Settings
                  </h4>
                  <span className={cn('px-2.5 py-0.5 rounded-lg border text-[10px] font-black uppercase', domainBadge.cls)}>
                    {resolved.domainStatus.replace('_', ' ')}
                  </span>
                </div>

                <div className="space-y-3">
                  <div>
                    <Label className="text-[11px] font-black uppercase text-slate-300">
                      Client Custom Domain (Example: www.kingtattoo.com)
                    </Label>
                    <Input
                      value={customDomainInput}
                      onChange={(e) => setCustomDomainInput(e.target.value)}
                      placeholder="www.kingtattoo.com"
                      className="mt-1.5 h-10 bg-black/40 border-2 border-white/15 focus:border-amber-400 text-white rounded-xl font-mono text-xs"
                    />
                    <p className="text-[11px] text-slate-400 mt-1">
                      QR Code, WhatsApp, Facebook &amp; Instagram links will always use{' '}
                      <span className="text-amber-300 font-mono">
                        https://{normalizeCustomDomain(customDomainInput) || resolved.verifiedSubdomainHost}/catalogue
                      </span>
                    </p>
                  </div>

                  <div>
                    <Label className="text-[11px] font-black uppercase text-slate-300">
                      Verified Default Subdomain (Fallback when no Custom Domain)
                    </Label>
                    <div className="mt-1.5 flex items-center rounded-xl border-2 border-white/15 bg-black/40 overflow-hidden">
                      <input
                        value={subdomainInput}
                        onChange={(e) => setSubdomainInput(e.target.value)}
                        placeholder="yourshop"
                        className="flex-1 h-10 px-3 bg-transparent text-white font-mono text-xs focus:outline-none"
                      />
                      <span className="px-3 text-xs font-mono text-amber-300 bg-white/5 h-10 flex items-center border-l border-white/10">
                        .{PRIMARY_DOMAIN}
                      </span>
                    </div>
                  </div>

                  <Button
                    type="button"
                    disabled={isSavingDomain}
                    onClick={() => void handleSaveDomain()}
                    className="w-full h-11 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black uppercase text-xs shadow-[0_4px_0_#92400E]"
                  >
                    {isSavingDomain ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <ShieldCheck className="w-4 h-4 mr-2" />
                    )}
                    Save Domain &amp; Update QR Code
                  </Button>
                </div>

                {/* DNS Record Instructions */}
                <div className="rounded-xl bg-black/40 border border-white/10 p-3 text-[11px] text-slate-300 space-y-1">
                  <p className="font-black text-amber-300 uppercase">DNS Setup for Custom Domain:</p>
                  <p>
                    Point a <span className="font-mono text-white">CNAME</span> record for{' '}
                    <span className="font-mono text-emerald-300">www</span> →{' '}
                    <span className="font-mono text-white">{PRIMARY_DOMAIN}</span>. Once DNS propagates, Admin can mark your domain as <span className="text-emerald-400 font-bold">VERIFIED</span>.
                  </p>
                </div>
              </div>

              {/* Catalogue Share Analytics */}
              <div className="lg:col-span-5 rounded-2xl bg-[#131b2b] border border-white/15 p-5 space-y-4">
                <h4 className="text-sm font-black uppercase text-white flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-emerald-400" />
                  Catalogue Share Analytics
                </h4>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30">
                    <p className="text-[9px] font-black uppercase text-emerald-300">Total Shares</p>
                    <p className="text-xl font-black font-mono text-white mt-0.5">
                      {analytics.totalShares}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-sky-500/15 border border-sky-500/30">
                    <p className="text-[9px] font-black uppercase text-sky-300">QR Opens</p>
                    <p className="text-xl font-black font-mono text-white mt-0.5">
                      {analytics.qrOpens || 0}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/30">
                    <p className="text-[9px] font-black uppercase text-amber-300">QR Downloads</p>
                    <p className="text-xl font-black font-mono text-white mt-0.5">
                      {analytics.qrDownloads}
                    </p>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  {[
                    { label: 'WhatsApp Shares', val: analytics.whatsapp, color: 'text-emerald-400' },
                    { label: 'Facebook Shares', val: analytics.facebook, color: 'text-blue-400' },
                    { label: 'Instagram Shares', val: analytics.instagram, color: 'text-pink-400' },
                    { label: 'Telegram Shares', val: analytics.telegram, color: 'text-sky-400' },
                    { label: 'X (Twitter) Shares', val: analytics.twitter, color: 'text-slate-200' },
                    { label: 'Link Copies & Other', val: analytics.copy + analytics.native, color: 'text-amber-300' },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="flex items-center justify-between py-1.5 px-3 rounded-lg bg-white/[0.04] border border-white/5"
                    >
                      <span className="text-slate-300 font-semibold">{row.label}</span>
                      <span className={cn('font-black font-mono', row.color)}>{row.val}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
