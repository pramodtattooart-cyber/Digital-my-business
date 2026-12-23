'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Hash,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  Rocket,
  Search,
  Sparkles,
  Star,
  Tag,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useFirebase, useUser } from '@/firebase';
import { useAppState } from '@/context/app-state-provider';
import { useToast } from '@/hooks/use-toast';
import { resolveBrandLogo } from '@/lib/brand-logo';
import { PRIMARY_SITE_URL } from '@/lib/site-config';
import { cn } from '@/lib/utils';

interface VendorSeoManagerProps {
  localDetails: any;
  onPatchDetails: (patch: Record<string, any>) => void;
}

function dedupeStrings(items: string[], max = 30): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    const cleaned = String(item || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80);
    if (cleaned.length < 2) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
    if (result.length >= max) break;
  }
  return result;
}

export function buildLocalNearMeTags(details: any): string[] {
  const name = String(details?.name || '').trim();
  const cat = String(details?.category || details?.businessType || '').trim();
  const city = String(details?.city || '').trim();
  const state = String(details?.state || '').trim();
  const pin = String(details?.pincode || '').trim();
  const tags: string[] = [];

  if (name) {
    tags.push(name);
    if (city) tags.push(`${name} ${city}`);
    if (cat) tags.push(`${name} ${cat}`);
    tags.push(`${name} near me`);
    tags.push(`${name} contact number`);
    if (pin) tags.push(`${name} ${pin}`);
  }
  if (cat) {
    tags.push(`${cat} near me`);
    tags.push(`best ${cat} near me`);
    tags.push(`top ${cat} nearby`);
    if (city) {
      tags.push(`${cat} in ${city}`);
      tags.push(`best ${cat} in ${city}`);
    }
    if (pin) tags.push(`${cat} ${pin}`);
    if (state && state.toLowerCase() !== city.toLowerCase()) {
      tags.push(`${cat} in ${state}`);
    }
  }
  return dedupeStrings(tags, 25);
}

export function buildDefaultSeoTitle(details: any): string {
  const name = String(details?.name || '').trim() || 'My Business';
  const cat = String(details?.category || details?.businessType || '').trim();
  const city = String(details?.city || '').trim();
  return [name, cat ? `— Best ${cat}` : '', city ? `in ${city}` : 'Near Me']
    .filter(Boolean)
    .join(' ')
    .slice(0, 68);
}

export function buildDefaultSeoDescription(details: any): string {
  const name = String(details?.name || '').trim() || 'Our Business';
  const cat = String(details?.category || details?.businessType || 'services').trim();
  const city = String(details?.city || '').trim();
  const pin = String(details?.pincode || '').trim();
  const phone = String(details?.phone || '').trim();
  return `${name} — Trusted ${cat}${city ? ` in ${city}` : ' near you'}${pin ? ` (${pin})` : ''}.${phone ? ` Call ${phone}` : ' Contact us'} or get instant Google Maps directions today.`.slice(
    0,
    160
  );
}

export function VendorSeoManager({ localDetails, onPatchDetails }: VendorSeoManagerProps) {
  const { firestore } = useFirebase();
  const { user } = useUser();
  const { currentUser, setBusinessDetails } = useAppState();
  const { toast } = useToast();

  const effectiveUid = user?.uid || currentUser?.uid || '';
  const isAuthenticatedCloudUser = Boolean(user && !user.isAnonymous && firestore);

  const [tagInput, setTagInput] = useState('');
  const [areaInput, setAreaInput] = useState('');
  const [isAutoPulling, setIsAutoPulling] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);

  const seoTitle = localDetails?.seoTitle ?? '';
  const seoDescription = localDetails?.seoDescription ?? '';
  const seoKeywords: string[] = Array.isArray(localDetails?.seoKeywords)
    ? localDetails.seoKeywords
    : [];
  const seoGoogleTags: string[] = Array.isArray(localDetails?.seoGoogleTags)
    ? localDetails.seoGoogleTags
    : [];
  const seoNearbyAreas: string[] = Array.isArray(localDetails?.seoNearbyAreas)
    ? localDetails.seoNearbyAreas
    : [];

  const googleTagSet = useMemo(
    () => new Set(seoGoogleTags.map((t) => t.toLowerCase())),
    [seoGoogleTags]
  );

  const effectiveTitle = seoTitle.trim() || buildDefaultSeoTitle(localDetails);
  const effectiveDescription = seoDescription.trim() || buildDefaultSeoDescription(localDetails);

  const publicOrigin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : PRIMARY_SITE_URL;
  const publicStoreUrl = effectiveUid
    ? `${publicOrigin}/b/${encodeURIComponent(effectiveUid)}`
    : `${publicOrigin}/b/demo`;

  // Keep JSON-LD Schema.org LocalBusiness live in document head for SEO preview & inspection
  const localBusinessSchema = useMemo(() => {
    const schema: Record<string, any> = {
      '@context': 'https://schema.org',
      '@type': 'LocalBusiness',
      name: localDetails?.name || 'Business Name',
      description: effectiveDescription,
      url: publicStoreUrl,
      telephone: localDetails?.phone || undefined,
      image: localDetails?.banner || localDetails?.logo || undefined,
      keywords: seoKeywords.join(', '),
      address: {
        '@type': 'PostalAddress',
        streetAddress: localDetails?.address || '',
        addressLocality: localDetails?.city || '',
        addressRegion: localDetails?.state || '',
        postalCode: localDetails?.pincode || '',
        addressCountry: 'IN',
      },
    };
    if (typeof localDetails?.latitude === 'number' && typeof localDetails?.longitude === 'number') {
      schema.geo = {
        '@type': 'GeoCoordinates',
        latitude: localDetails.latitude,
        longitude: localDetails.longitude,
      };
    }
    if (seoNearbyAreas.length > 0) {
      schema.areaServed = seoNearbyAreas;
    }
    if (typeof localDetails?.googleRating === 'number' && localDetails.googleRating > 0) {
      schema.aggregateRating = {
        '@type': 'AggregateRating',
        ratingValue: localDetails.googleRating,
        reviewCount: Math.max(1, Number(localDetails?.googleReviewCount || 1)),
      };
    }
    if (localDetails?.googleMapsUri) {
      schema.hasMap = localDetails.googleMapsUri;
    }
    return schema;
  }, [localDetails, effectiveDescription, publicStoreUrl, seoKeywords, seoNearbyAreas]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const id = 'vendor-localbusiness-jsonld';
    let scriptEl = document.getElementById(id) as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = id;
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify(localBusinessSchema);
  }, [localBusinessSchema]);

  const seoScoreDetails = useMemo(() => {
    const bizName = String(localDetails?.name || '').trim().toLowerCase();
    const hasNameInTitle = Boolean(bizName && effectiveTitle.toLowerCase().includes(bizName));
    const hasGoodDesc = effectiveDescription.length >= 60 && effectiveDescription.length <= 165;
    const hasNearMeTags = seoKeywords.some((k) => /near me|nearby|in /i.test(k));
    const hasEnoughTags = seoKeywords.length >= 5;
    const hasLocation = Boolean(localDetails?.city || localDetails?.address || localDetails?.pincode);
    const hasGoogleSignal = Boolean(
      localDetails?.googlePlaceId || localDetails?.googleMapsUri || seoGoogleTags.length > 0
    );
    const hasVisuals = Boolean(localDetails?.logo || localDetails?.banner);

    const checks = [
      { label: 'Business Name in Title', ok: hasNameInTitle, weight: 20 },
      { label: 'Google Meta Description', ok: hasGoodDesc, weight: 15 },
      { label: 'Near-Me Search Tags', ok: hasNearMeTags && hasEnoughTags, weight: 25 },
      { label: 'City & Area Location', ok: hasLocation, weight: 15 },
      { label: 'Google Maps / Auto-Tags', ok: hasGoogleSignal, weight: 15 },
      { label: 'Brand Logo / Poster', ok: hasVisuals, weight: 10 },
    ];
    const score = checks.reduce((sum, c) => sum + (c.ok ? c.weight : 0), 0);
    return { score, checks };
  }, [localDetails, effectiveTitle, effectiveDescription, seoKeywords, seoGoogleTags]);

  const handleAddTag = () => {
    const parts = tagInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    const merged = dedupeStrings([...seoKeywords, ...parts], 30);
    onPatchDetails({ seoKeywords: merged });
    setTagInput('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    onPatchDetails({
      seoKeywords: seoKeywords.filter((t) => t !== tagToRemove),
      seoGoogleTags: seoGoogleTags.filter((t) => t !== tagToRemove),
    });
  };

  const handleAddArea = () => {
    const parts = areaInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    const merged = dedupeStrings([...seoNearbyAreas, ...parts], 15);
    const cat = String(localDetails?.category || localDetails?.businessType || '').trim();
    const extraAreaTags = parts.flatMap((a) =>
      cat ? [`${cat} in ${a}`, `${localDetails?.name || cat} ${a}`] : [`${localDetails?.name || ''} ${a}`.trim()]
    );
    onPatchDetails({
      seoNearbyAreas: merged,
      seoKeywords: dedupeStrings([...seoKeywords, ...extraAreaTags], 30),
    });
    setAreaInput('');
  };

  const handleRemoveArea = (areaToRemove: string) => {
    onPatchDetails({
      seoNearbyAreas: seoNearbyAreas.filter((a) => a !== areaToRemove),
    });
  };

  const handleGenerateNearMe = () => {
    const generated = buildLocalNearMeTags(localDetails);
    const merged = dedupeStrings([...seoKeywords, ...generated], 30);
    onPatchDetails({
      seoTitle: seoTitle.trim() || buildDefaultSeoTitle(localDetails),
      seoDescription: seoDescription.trim() || buildDefaultSeoDescription(localDetails),
      seoKeywords: merged,
      seoNearbyAreas:
        seoNearbyAreas.length > 0
          ? seoNearbyAreas
          : dedupeStrings(
              [
                localDetails?.city,
                localDetails?.pincode ? `${localDetails?.city || ''} ${localDetails.pincode}`.trim() : '',
                localDetails?.state,
              ].filter(Boolean),
              10
            ),
    });
    toast({
      title: 'Near-Me & Business SEO Tags Ready ✓',
      description: `${merged.length} Google Search & Nearby tags add ho gaye hain.`,
    });
  };

  const handleAutoPullFromGoogle = async () => {
    const name = String(localDetails?.name || '').trim();
    if (!name && !localDetails?.googlePlaceId) {
      toast({
        variant: 'destructive',
        title: 'Business Name Required',
        description: 'Pehle Business Name ya Google Business Profile add karein.',
      });
      return;
    }

    setIsAutoPulling(true);
    try {
      const res = await fetch('/api/google-business/seo-extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName: name,
          category: localDetails?.category || localDetails?.businessType || '',
          city: localDetails?.city || '',
          state: localDetails?.state || '',
          pincode: localDetails?.pincode || '',
          address: localDetails?.address || '',
          placeId: localDetails?.googlePlaceId || '',
          website: localDetails?.onlineRadar?.websiteUrl || localDetails?.website || '',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Could not extract Google SEO tags right now.');
      }

      const incomingGoogleTags: string[] = Array.isArray(data.seoGoogleTags) ? data.seoGoogleTags : [];
      const incomingKeywords: string[] = Array.isArray(data.seoKeywords) ? data.seoKeywords : [];
      const incomingAreas: string[] = Array.isArray(data.seoNearbyAreas) ? data.seoNearbyAreas : [];

      const mergedKeywords = dedupeStrings([...seoKeywords, ...incomingKeywords], 30);
      const mergedGoogleTags = dedupeStrings([...seoGoogleTags, ...incomingGoogleTags], 20);
      const mergedAreas = dedupeStrings([...seoNearbyAreas, ...incomingAreas], 15);

      onPatchDetails({
        seoTitle: data.seoTitle || seoTitle || buildDefaultSeoTitle(localDetails),
        seoDescription:
          data.seoDescription || seoDescription || buildDefaultSeoDescription(localDetails),
        seoKeywords: mergedKeywords,
        seoGoogleTags: mergedGoogleTags,
        seoNearbyAreas: mergedAreas,
        seoLastSyncedAt: new Date().toISOString(),
      });

      const sourceNote =
        data.sources?.googlePlacesMatched && data.sources?.websiteMetaExtracted
          ? 'Google Business Profile + Website SEO tags auto-imported!'
          : data.sources?.googlePlacesMatched
          ? 'Google Business Profile categories & local tags auto-imported!'
          : data.sources?.websiteMetaExtracted
          ? 'Website Google SEO meta tags auto-imported!'
          : 'Smart Business Name + Near-Me Google SEO tags auto-generated!';

      toast({
        title: 'Google SEO Tags Auto-Synced ✓',
        description: `${sourceNote} (${mergedKeywords.length} active tags)`,
      });
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Google SEO Pull Failed',
        description: err?.message || 'Google SEO tags fetch nahi ho paye.',
      });
    } finally {
      setIsAutoPulling(false);
    }
  };

  const handlePublishSeoLive = async () => {
    const finalTitle = seoTitle.trim() || buildDefaultSeoTitle(localDetails);
    const finalDescription = seoDescription.trim() || buildDefaultSeoDescription(localDetails);
    const finalKeywords =
      seoKeywords.length > 0 ? seoKeywords : buildLocalNearMeTags(localDetails);
    const finalAreas =
      seoNearbyAreas.length > 0
        ? seoNearbyAreas
        : dedupeStrings([localDetails?.city, localDetails?.state, localDetails?.pincode].filter(Boolean), 10);
    const nowIso = new Date().toISOString();

    const seoPatch = {
      seoTitle: finalTitle,
      seoDescription: finalDescription,
      seoKeywords: finalKeywords,
      seoGoogleTags,
      seoNearbyAreas: finalAreas,
      seoPublished: true,
      seoLastSyncedAt: nowIso,
    };

    onPatchDetails(seoPatch);
    const updatedDetails = { ...localDetails, ...seoPatch };
    setBusinessDetails(updatedDetails);

    if (!isAuthenticatedCloudUser || !firestore || !effectiveUid) {
      toast({
        title: 'SEO Saved Locally ✓',
        description: 'Live public Google SEO page publish karne ke liye apne account se login karein.',
      });
      return;
    }

    setIsPublishing(true);
    try {
      // 1. Persist SEO config on vendor's users/{uid}.businessDetails
      await setDoc(
        doc(firestore, 'users', effectiveUid),
        {
          businessDetails: updatedDetails,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      // 2. Publish clean public-only storefront SEO record (strictly zero private PII/bank/PAN)
      const publicSeoDoc = {
        vendorId: effectiveUid,
        businessName: String(updatedDetails.name || 'Verified Business').slice(0, 180),
        tagline: String(updatedDetails.tagline || '').slice(0, 200),
        category: String(updatedDetails.category || updatedDetails.businessType || 'Local Business').slice(0, 120),
        description: String(updatedDetails.description || finalDescription).slice(0, 1500),
        seoTitle: finalTitle.slice(0, 120),
        seoDescription: finalDescription.slice(0, 300),
        seoKeywords: finalKeywords.slice(0, 30),
        seoGoogleTags: seoGoogleTags.slice(0, 20),
        nearbyAreas: finalAreas.slice(0, 15),
        city: String(updatedDetails.city || '').slice(0, 100),
        state: String(updatedDetails.state || '').slice(0, 100),
        pincode: String(updatedDetails.pincode || '').slice(0, 20),
        address: String(updatedDetails.address || '').slice(0, 350),
        publicPhone: String(updatedDetails.phone || '').slice(0, 32),
        whatsapp: String(
          updatedDetails.socialLinks?.whatsapp || updatedDetails.onlineRadar?.whatsappNumber || ''
        ).slice(0, 32),
        website: String(updatedDetails.onlineRadar?.websiteUrl || updatedDetails.website || '').slice(0, 250),
        logo: String(updatedDetails.logo || '').startsWith('http') ? String(updatedDetails.logo).slice(0, 2048) : '',
        banner: String(updatedDetails.banner || '').startsWith('http') ? String(updatedDetails.banner).slice(0, 2048) : '',
        latitude: typeof updatedDetails.latitude === 'number' ? updatedDetails.latitude : null,
        longitude: typeof updatedDetails.longitude === 'number' ? updatedDetails.longitude : null,
        googleMapsUri: String(updatedDetails.googleMapsUri || '').slice(0, 500),
        googleRating: typeof updatedDetails.googleRating === 'number' ? updatedDetails.googleRating : null,
        googleReviewCount:
          typeof updatedDetails.googleReviewCount === 'number' ? updatedDetails.googleReviewCount : 0,
        openingHoursText: Array.isArray(updatedDetails.googleOpeningHoursText)
          ? updatedDetails.googleOpeningHoursText.slice(0, 7)
          : [],
        isPublished: true,
        updatedAt: nowIso,
      };

      await setDoc(doc(firestore, 'public_vendor_seo', effectiveUid), publicSeoDoc, { merge: true });

      toast({
        title: 'Vendor Google SEO Published Live ✓',
        description: `${updatedDetails.name || 'Business'} ab Google LocalBusiness Schema aur ${finalKeywords.length} Near-Me tags ke saath live hai.`,
      });
    } catch (err: any) {
      console.error('Publish Vendor SEO error:', err);
      toast({
        variant: 'destructive',
        title: 'SEO Publish Failed',
        description: err?.message || 'SEO save karte samay error aaya.',
      });
    } finally {
      setIsPublishing(false);
    }
  };

  const logoPreview = resolveBrandLogo(localDetails?.logo);
  const googleSearchTestUrl = `https://www.google.com/search?q=${encodeURIComponent(
    `${localDetails?.name || ''} ${localDetails?.city || 'near me'}`.trim()
  )}`;

  return (
    <div className="space-y-6 text-left">
      {/* Top 3D Control Strip: SEO Score + Auto-Pull from Google + Publish */}
      <div className="p-5 rounded-[22px] bg-gradient-to-b from-white via-[#F6FEFA] to-[#E6FBF1] border-[3px] border-[#6EE7B7] border-b-[6px] border-b-[#059669] shadow-[0_5px_0_#A7F3D0] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2 flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-600 text-white text-xs font-black uppercase tracking-wide border-2 border-emerald-900">
              <Search className="w-3.5 h-3.5 stroke-[2.5]" />
              Google SEO Score: {seoScoreDetails.score}%
            </span>
            {localDetails?.seoPublished ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-blue-100 text-blue-950 border-2 border-blue-500 text-xs font-black uppercase">
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-700" />
                PUBLIC GOOGLE SEO LIVE ✓
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-100 text-amber-950 border-2 border-amber-500 text-xs font-black uppercase">
                READY TO PUBLISH FOR GOOGLE
              </span>
            )}
          </div>
          <p className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
            Apne Business Name, Near-Me Tags aur Google LocalBusiness Schema ko publish karein taaki Google par koi bhi aapka business ya &ldquo;near me&rdquo; search kare toh aapka naam sabse upar dikhe.
          </p>
          <div className="w-full h-3 bg-emerald-100 rounded-full overflow-hidden border-2 border-emerald-400">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 via-teal-500 to-blue-600 transition-all duration-500"
              style={{ width: `${seoScoreDetails.score}%` }}
            />
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {seoScoreDetails.checks.map((c) => (
              <span
                key={c.label}
                className={cn(
                  'px-2.5 py-0.5 rounded-lg text-xs font-black border',
                  c.ok
                    ? 'bg-emerald-100 text-emerald-900 border-emerald-400'
                    : 'bg-slate-100 text-slate-600 border-slate-300'
                )}
              >
                {c.ok ? '✓ ' : '○ '}
                {c.label}
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap lg:flex-col gap-2.5 shrink-0">
          <Button
            type="button"
            onClick={handleAutoPullFromGoogle}
            disabled={isAutoPulling}
            className="h-12 px-5 rounded-2xl bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] hover:from-[#1D4ED8] hover:to-[#1E40AF] text-white font-black uppercase text-xs sm:text-sm tracking-wide border-2 border-[#93C5FD] border-b-[5px] border-b-[#1E3A8A] active:translate-y-0.5 active:border-b-2"
          >
            {isAutoPulling ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4 mr-2" />
            )}
            Auto-Pull Google SEO Tags
          </Button>
          <Button
            type="button"
            onClick={handlePublishSeoLive}
            disabled={isPublishing}
            className="h-12 px-5 rounded-2xl bg-gradient-to-b from-[#10B981] to-[#059669] hover:from-[#059669] hover:to-[#047857] text-white font-black uppercase text-xs sm:text-sm tracking-wide border-2 border-[#6EE7B7] border-b-[5px] border-b-[#065F46] active:translate-y-0.5 active:border-b-2"
          >
            {isPublishing ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Rocket className="w-4 h-4 mr-2" />
            )}
            Save &amp; Publish Google SEO
          </Button>
        </div>
      </div>

      {/* Live Google Search Result Preview Card */}
      <div className="p-5 rounded-[22px] bg-white border-[3px] border-[#CBD5E1] border-b-[6px] border-b-[#94A3B8] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-slate-200 pb-2.5">
          <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-black uppercase tracking-wide text-slate-900">
            <Globe className="w-4 h-4 text-blue-600" />
            Live Google Search Preview (Business Name + Near Me)
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={publicStoreUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 border-2 border-emerald-400 text-emerald-900 text-xs font-black uppercase"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open SEO Page
            </a>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard
                  .writeText(publicStoreUrl)
                  .then(() => toast({ title: 'Public Google SEO Link Copied ✓', description: publicStoreUrl }))
                  .catch(() => {});
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 border-2 border-slate-300 text-slate-900 text-xs font-black uppercase"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy Link
            </button>
            <a
              href={googleSearchTestUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-blue-50 hover:bg-blue-100 border-2 border-blue-400 text-blue-900 text-xs font-black uppercase"
            >
              <Search className="w-3.5 h-3.5" />
              Check on Google
            </a>
          </div>
        </div>

        {/* Authentic Google SERP Snippet */}
        <div className="p-4 rounded-2xl bg-[#F8FAFC] border-2 border-slate-200 space-y-1.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full border-2 border-slate-300 bg-white overflow-hidden flex items-center justify-center shrink-0">
              {logoPreview ? (
                <img src={logoPreview} alt="icon" className="w-full h-full object-contain p-0.5" />
              ) : (
                <Globe className="w-4 h-4 text-blue-600" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-black text-slate-900 truncate">
                {localDetails?.name || 'Your Business Name'}
              </p>
              <p className="text-xs font-bold text-slate-600 truncate">{publicStoreUrl}</p>
            </div>
          </div>
          <h4 className="text-lg sm:text-xl font-black text-[#1A0DAB] leading-snug pt-0.5">
            {effectiveTitle}
          </h4>
          {typeof localDetails?.googleRating === 'number' && localDetails.googleRating > 0 && (
            <div className="flex items-center gap-1.5 text-xs font-black text-amber-700">
              <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
              <span>Rating: {localDetails.googleRating.toFixed(1)}</span>
              <span>•</span>
              <span>{localDetails.googleReviewCount || 1} Google reviews</span>
              {localDetails?.city && (
                <>
                  <span>•</span>
                  <span>{localDetails.city}</span>
                </>
              )}
            </div>
          )}
          <p className="text-sm font-bold text-slate-700 leading-relaxed">{effectiveDescription}</p>
          {(localDetails?.address || localDetails?.phone) && (
            <p className="text-xs font-extrabold text-slate-600 pt-1">
              {localDetails?.address ? `📍 ${localDetails.address}` : ''}
              {localDetails?.phone ? `  •  📞 ${localDetails.phone}` : ''}
            </p>
          )}
        </div>
      </div>

      {/* SEO Title + Description Inputs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label className="text-xs sm:text-sm font-black uppercase text-slate-900">
              Google SEO Title (With Business Name) *
            </Label>
            <span
              className={cn(
                'text-xs font-black',
                effectiveTitle.length <= 68 ? 'text-emerald-700' : 'text-amber-700'
              )}
            >
              {seoTitle.length || effectiveTitle.length}/68 chars
            </span>
          </div>
          <Input
            value={seoTitle}
            onChange={(e) => onPatchDetails({ seoTitle: e.target.value.slice(0, 100) })}
            placeholder={buildDefaultSeoTitle(localDetails)}
            className="h-12 bg-white border-[3px] border-[#94A3B8] border-b-[5px] border-b-[#475569] rounded-2xl text-sm font-extrabold text-slate-950"
          />
          <button
            type="button"
            onClick={() => onPatchDetails({ seoTitle: buildDefaultSeoTitle(localDetails) })}
            className="text-xs font-black text-blue-700 hover:underline uppercase"
          >
            ⚡ Auto-Fill Business Name + City Title
          </button>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label className="text-xs sm:text-sm font-black uppercase text-slate-900">
              Google Meta Description (Near Me Summary) *
            </Label>
            <span
              className={cn(
                'text-xs font-black',
                effectiveDescription.length <= 165 ? 'text-emerald-700' : 'text-amber-700'
              )}
            >
              {seoDescription.length || effectiveDescription.length}/160 chars
            </span>
          </div>
          <Textarea
            value={seoDescription}
            onChange={(e) => onPatchDetails({ seoDescription: e.target.value.slice(0, 260) })}
            placeholder={buildDefaultSeoDescription(localDetails)}
            rows={2}
            className="bg-white border-[3px] border-[#94A3B8] border-b-[5px] border-b-[#475569] rounded-2xl text-sm font-extrabold text-slate-950"
          />
          <button
            type="button"
            onClick={() => onPatchDetails({ seoDescription: buildDefaultSeoDescription(localDetails) })}
            className="text-xs font-black text-blue-700 hover:underline uppercase"
          >
            ⚡ Auto-Fill Best Google Description
          </button>
        </div>
      </div>

      {/* SEO & Near-Me Tags Manager + Nearby Areas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Tags Manager */}
        <div className="lg:col-span-8 p-5 rounded-[22px] bg-white border-[3px] border-[#93C5FD] border-b-[6px] border-b-[#2563EB] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Tag className="w-5 h-5 text-blue-600 stroke-[2.5]" />
              <h4 className="text-sm sm:text-base font-black uppercase text-slate-950">
                Google SEO &amp; Near-Me Tags ({seoKeywords.length})
              </h4>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={handleGenerateNearMe}
              className="h-9 px-3.5 rounded-xl bg-gradient-to-b from-[#6366F1] to-[#4F46E5] hover:from-[#4F46E5] hover:to-[#4338CA] text-white font-black uppercase text-xs border-2 border-[#C7D2FE] border-b-[4px] border-b-[#312E81]"
            >
              <Sparkles className="w-3.5 h-3.5 mr-1.5" />
              Generate Near-Me Tags
            </Button>
          </div>

          <div className="flex gap-2">
            <div className="relative flex-1">
              <Hash className="w-4 h-4 text-blue-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <Input
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddTag();
                  }
                }}
                placeholder="Type SEO tag (e.g. mehandi artist near me, bridal mehandi mumbai) & press Enter"
                className="h-12 pl-9 bg-slate-50 border-2 border-slate-300 rounded-xl text-sm font-extrabold text-slate-950"
              />
            </div>
            <Button
              type="button"
              onClick={handleAddTag}
              className="h-12 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-xs border-2 border-blue-900 border-b-[4px]"
            >
              <Plus className="w-4 h-4 mr-1" /> Add Tag
            </Button>
          </div>

          {seoKeywords.length === 0 ? (
            <div className="p-4 rounded-xl bg-slate-50 border-2 border-dashed border-slate-300 text-center text-sm font-extrabold text-slate-600">
              Abhi koi SEO tag add nahi hai — upar <strong>Auto-Pull Google SEO Tags</strong> ya{' '}
              <strong>Generate Near-Me Tags</strong> par click karein!
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {seoKeywords.map((tag) => {
                const isFromGoogle = googleTagSet.has(tag.toLowerCase());
                return (
                  <span
                    key={tag}
                    className={cn(
                      'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-black border-2 shadow-sm',
                      isFromGoogle
                        ? 'bg-blue-50 text-blue-950 border-blue-400'
                        : 'bg-emerald-50 text-emerald-950 border-emerald-400'
                    )}
                  >
                    {isFromGoogle && (
                      <span className="px-1.5 py-0.5 rounded bg-blue-600 text-white text-[10px] font-black uppercase">
                        G
                      </span>
                    )}
                    <span>{tag}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(tag)}
                      className="ml-0.5 text-slate-500 hover:text-rose-600 transition-colors"
                      aria-label={`Remove ${tag}`}
                    >
                      <X className="w-3.5 h-3.5 stroke-[3]" />
                    </button>
                  </span>
                );
              })}
            </div>
          )}

          <p className="text-xs font-extrabold text-slate-600">
            <span className="inline-block px-1.5 py-0.5 rounded bg-blue-600 text-white text-[10px] font-black mr-1">
              G
            </span>
            Blue tags = Google Business / Website se automatically import kiye gaye SEO tags • Green tags = Near-Me &amp; Custom Search tags
          </p>
        </div>

        {/* Nearby Areas / Service Localities */}
        <div className="lg:col-span-4 p-5 rounded-[22px] bg-white border-[3px] border-[#FCD34D] border-b-[6px] border-b-[#D97706] space-y-4">
          <div className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-amber-600 stroke-[2.5]" />
            <h4 className="text-sm sm:text-base font-black uppercase text-slate-950">
              Nearby Areas ({seoNearbyAreas.length})
            </h4>
          </div>

          <div className="flex gap-2">
            <Input
              value={areaInput}
              onChange={(e) => setAreaInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddArea();
                }
              }}
              placeholder="Area / Landmark / Pin"
              className="h-11 bg-slate-50 border-2 border-slate-300 rounded-xl text-sm font-extrabold text-slate-950"
            />
            <Button
              type="button"
              onClick={handleAddArea}
              className="h-11 px-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black uppercase text-xs border-2 border-amber-800 border-b-[4px]"
            >
              <Plus className="w-4 h-4" />
            </Button>
          </div>

          <div className="flex flex-wrap gap-2">
            {seoNearbyAreas.length === 0 ? (
              <p className="text-xs font-extrabold text-slate-500">
                Nearby colony, market, city ya pincode add karein taaki aas-paas ke customers ko Google par turant dikhe.
              </p>
            ) : (
              seoNearbyAreas.map((area) => (
                <span
                  key={area}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-50 text-amber-950 border-2 border-amber-400 text-xs font-black"
                >
                  <MapPin className="w-3 h-3 text-amber-600" />
                  {area}
                  <button
                    type="button"
                    onClick={() => handleRemoveArea(area)}
                    className="text-amber-700 hover:text-rose-600"
                    aria-label={`Remove ${area}`}
                  >
                    <X className="w-3.5 h-3.5 stroke-[3]" />
                  </button>
                </span>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
