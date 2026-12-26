'use client';

import React, { useMemo, useState } from 'react';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { useFirebase, useUser } from '@/firebase';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useAppState } from '@/context/app-state-provider';
import {
  readLocalCatalogItems,
  upsertLocalCatalogItem,
  type LocalCatalogItem,
} from '@/lib/local-catalog-store';
import { syncPublicLiveCatalogue } from '@/components/app/catalogue-qr-share-studio';
import { cn } from '@/lib/utils';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Layers,
  Link2,
  Loader2,
  MapPin,
  Package,
  Phone,
  Search,
  Share2,
  Sparkles,
  Store,
  Wand2,
  X,
} from 'lucide-react';
import type { ImportedWebsiteData } from '@/app/api/website-import/route';

interface WebsiteImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultUrl?: string;
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function WebsiteImportDialog({
  open,
  onOpenChange,
  defaultUrl = '',
}: WebsiteImportDialogProps) {
  const { firestore } = useFirebase();
  const { user } = useUser();
  const { toast } = useToast();
  const { businessDetails, setBusinessDetails, setHomeScreen, isGuestMode } = useAppState();

  const [step, setStep] = useState<'input' | 'scanning' | 'preview' | 'importing' | 'done'>('input');
  const [urlInput, setUrlInput] = useState(defaultUrl);
  const [scanSubpages, setScanSubpages] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);

  const [fetched, setFetched] = useState<ImportedWebsiteData | null>(null);

  // Editable business fields in preview step
  const [editBiz, setEditBiz] = useState({
    name: '',
    tagline: '',
    category: '',
    description: '',
    phone: '',
    whatsapp: '',
    email: '',
    website: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
  });

  // Selection states
  const [selectedLogo, setSelectedLogo] = useState('');
  const [selectedBanners, setSelectedBanners] = useState<string[]>([]);
  const [selectedGallery, setSelectedGallery] = useState<string[]>([]);
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);

  // Section import toggles
  const [prefs, setPrefs] = useState({
    identity: true,
    media: true,
    products: true,
    gallery: true,
    socialAndHours: true,
    seo: true,
  });

  const [importSummary, setImportSummary] = useState({
    name: '',
    banners: 0,
    gallery: 0,
    products: 0,
    socials: 0,
  });

  const resetDialog = (nextUrl?: string) => {
    setStep('input');
    setErrorMsg(null);
    setProgress(0);
    setLogs([]);
    setFetched(null);
    if (nextUrl !== undefined) setUrlInput(nextUrl);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && (step === 'scanning' || step === 'importing')) return;
    if (nextOpen && !urlInput && defaultUrl) setUrlInput(defaultUrl);
    onOpenChange(nextOpen);
  };

  const appendLog = (line: string) => setLogs((prev) => [...prev, line]);

  const handleScanWebsite = async () => {
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setErrorMsg('Please paste a website URL (e.g. yourshop.com or https://example.com).');
      return;
    }

    setErrorMsg(null);
    setLogs([]);
    setProgress(15);
    setStep('scanning');
    appendLog(`Connecting securely to ${trimmed}...`);

    const pTimer = window.setInterval(() => {
      setProgress((prev) => (prev < 82 ? prev + 9 : prev));
    }, 650);

    try {
      const res = await fetch('/api/website-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmed, scanSubpages }),
      });
      const json = await res.json().catch(() => null);
      window.clearInterval(pTimer);

      if (!res.ok || !json?.ok || !json?.data) {
        setErrorMsg(json?.error || 'Could not import data from this website. Please verify the URL.');
        setStep('input');
        return;
      }

      const data: ImportedWebsiteData = json.data;
      setProgress(100);
      appendLog(`✓ Loaded ${data.finalUrl}`);
      appendLog(`✓ Sources: ${data.sourcesDetected.join(', ')}`);
      appendLog(
        `✓ Found ${data.logos.length} logos, ${data.banners.length} banners, ${data.galleryPhotos.length} gallery photos, ${data.products.length} products/services`
      );

      setFetched(data);
      setEditBiz({
        name: data.business.name || '',
        tagline: data.business.tagline || '',
        category: data.business.category || '',
        description: data.business.description || '',
        phone: data.business.phone || '',
        whatsapp: data.business.whatsapp || '',
        email: data.business.email || '',
        website: data.business.website || data.finalUrl,
        address: data.business.address || '',
        city: data.business.city || '',
        state: data.business.state || '',
        pincode: data.business.pincode || '',
      });

      setSelectedLogo(data.logos[0] || '');
      setSelectedBanners(data.banners.slice(0, 6));
      setSelectedGallery(data.galleryPhotos.slice(0, 12).map((p) => p.uri));
      setSelectedProductIds(data.products.map((p) => p.id));
      setPrefs({
        identity: true,
        media: data.logos.length > 0 || data.banners.length > 0,
        products: data.products.length > 0,
        gallery: data.galleryPhotos.length > 0,
        socialAndHours: Object.keys(data.socialLinks).length > 0 || data.business.openingHoursText.length > 0,
        seo: true,
      });

      setStep('preview');
    } catch (err: any) {
      window.clearInterval(pTimer);
      setErrorMsg(err?.message || 'Network error while scanning website.');
      setStep('input');
    }
  };

  const toggleBanner = (url: string) => {
    setSelectedBanners((prev) =>
      prev.includes(url) ? prev.filter((x) => x !== url) : [...prev, url]
    );
  };

  const toggleGallery = (url: string) => {
    setSelectedGallery((prev) =>
      prev.includes(url) ? prev.filter((x) => x !== url) : [...prev, url]
    );
  };

  const toggleProduct = (id: string) => {
    setSelectedProductIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const socialEntries = useMemo(
    () =>
      Object.entries(fetched?.socialLinks || {}).filter(([, url]) => isSafeHttpUrl(url)),
    [fetched?.socialLinks]
  );

  const handleConfirmImport = async () => {
    if (!fetched) return;
    setStep('importing');
    setLogs([]);
    setProgress(15);
    appendLog(`Preparing Live Shop data for ${editBiz.name || 'your store'}...`);

    try {
      const existingBanners = Array.isArray(businessDetails.banners)
        ? businessDetails.banners.filter((b: any) => typeof b === 'string' && b.trim())
        : businessDetails.banner
        ? [businessDetails.banner]
        : [];

      const safeChosenBanners = selectedBanners.filter(isSafeHttpUrl);
      const mergedBanners = Array.from(
        new Set([...safeChosenBanners, ...existingBanners])
      ).slice(0, 10);

      const safeLogo = selectedLogo && isSafeHttpUrl(selectedLogo) ? selectedLogo : '';

      const galleryEntries = prefs.gallery
        ? fetched.galleryPhotos
            .filter((p) => selectedGallery.includes(p.uri) && isSafeHttpUrl(p.uri))
            .map((p, idx) => ({
              id: `web-${Date.now()}-${idx + 1}`,
              uri: p.uri,
              title: p.title || `${editBiz.name || 'Business'} — Photo ${idx + 1}`,
            }))
        : [];

      const existingGallery = Array.isArray(businessDetails.googleCataloguePhotos)
        ? businessDetails.googleCataloguePhotos
        : [];
      const seenGalleryUris = new Set(existingGallery.map((g: any) => g?.uri));
      const mergedGallery = [
        ...galleryEntries.filter((g) => !seenGalleryUris.has(g.uri)),
        ...existingGallery,
      ].slice(0, 40);

      const mergedSocialLinks: Record<string, string> = {
        ...(businessDetails.socialLinks || {}),
      };
      if (prefs.socialAndHours) {
        for (const [key, val] of socialEntries) {
          mergedSocialLinks[key] = val;
        }
        if (editBiz.whatsapp && !mergedSocialLinks.whatsapp) {
          const digits = editBiz.whatsapp.replace(/\D/g, '');
          if (digits.length >= 10) {
            mergedSocialLinks.whatsapp = `https://wa.me/${digits}`;
          }
        }
      }

      const nextKeywords = prefs.seo
        ? Array.from(
            new Set([
              ...(Array.isArray(businessDetails.seoKeywords) ? businessDetails.seoKeywords : []),
              ...(fetched.seo.keywords || []),
            ])
          ).slice(0, 30)
        : businessDetails.seoKeywords;

      const nextBusinessDetails: Record<string, any> = {
        ...businessDetails,
        ...(prefs.identity
          ? {
              ...(editBiz.name.trim() ? { name: editBiz.name.trim() } : {}),
              ...(editBiz.tagline.trim() ? { tagline: editBiz.tagline.trim() } : {}),
              ...(editBiz.category.trim() ? { category: editBiz.category.trim() } : {}),
              ...(editBiz.description.trim() ? { description: editBiz.description.trim() } : {}),
              ...(editBiz.phone.trim() ? { phone: editBiz.phone.trim(), publicPhone: editBiz.phone.trim() } : {}),
              ...(editBiz.whatsapp.trim() ? { whatsapp: editBiz.whatsapp.trim() } : {}),
              ...(editBiz.email.trim() ? { email: editBiz.email.trim(), supportEmail: editBiz.email.trim() } : {}),
              ...(editBiz.website.trim() ? { website: editBiz.website.trim() } : {}),
              ...(editBiz.address.trim() ? { address: editBiz.address.trim() } : {}),
              ...(editBiz.city.trim() ? { city: editBiz.city.trim() } : {}),
              ...(editBiz.state.trim() ? { state: editBiz.state.trim() } : {}),
              ...(editBiz.pincode.trim() ? { pincode: editBiz.pincode.trim() } : {}),
              ...(fetched.business.latitude !== undefined ? { latitude: fetched.business.latitude } : {}),
              ...(fetched.business.longitude !== undefined ? { longitude: fetched.business.longitude } : {}),
            }
          : {}),
        ...(prefs.media
          ? {
              ...(safeLogo ? { logo: safeLogo } : {}),
              ...(safeChosenBanners.length > 0
                ? {
                    banner: safeChosenBanners[0],
                    banners: mergedBanners,
                    thumbnailPoster: safeChosenBanners[0],
                  }
                : {}),
            }
          : {}),
        ...(prefs.gallery && galleryEntries.length > 0
          ? { googleCataloguePhotos: mergedGallery }
          : {}),
        ...(prefs.socialAndHours
          ? {
              socialLinks: mergedSocialLinks,
              ...(fetched.business.openingHoursText.length > 0
                ? { googleOpeningHoursText: fetched.business.openingHoursText }
                : {}),
              ...(fetched.business.rating !== undefined && !businessDetails.googleRating
                ? { googleRating: fetched.business.rating }
                : {}),
              ...(fetched.business.reviewCount !== undefined && !businessDetails.googleReviewCount
                ? { googleReviewCount: fetched.business.reviewCount }
                : {}),
            }
          : {}),
        ...(prefs.seo
          ? {
              seoTitle: fetched.seo.title || businessDetails.seoTitle,
              seoDescription: fetched.seo.description || businessDetails.seoDescription,
              seoKeywords: nextKeywords,
              seoLastSyncedAt: new Date().toISOString(),
            }
          : {}),
        importedWebsiteUrl: fetched.finalUrl,
        importedWebsiteAt: new Date().toISOString(),
      };

      setProgress(45);
      setBusinessDetails(nextBusinessDetails as any);
      appendLog('✓ Business identity, logo, banners & contact updated');

      // Save selected products/services to Catalog + Live Shop
      const chosenProducts = prefs.products
        ? fetched.products.filter((p) => selectedProductIds.includes(p.id))
        : [];
      const nowMs = Date.now();
      const createdLocalItems: LocalCatalogItem[] = [];

      if (chosenProducts.length > 0) {
        appendLog(`Importing ${chosenProducts.length} products/services into Live Shop...`);
        for (let i = 0; i < chosenProducts.length; i++) {
          const p = chosenProducts[i];
          const safeImgs = (p.images || []).filter(isSafeHttpUrl).slice(0, 5);
          const safeId = p.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);

          const localRecord: LocalCatalogItem = {
            id: safeId,
            name: p.name.slice(0, 120),
            type: p.type === 'Service' ? 'Service' : 'Product',
            price: p.price > 0 ? p.price : '',
            ...(p.mrp && p.mrp > p.price ? { mrp: p.mrp } : {}),
            category: p.category || editBiz.category || 'Website Imports',
            description: p.description || '',
            images: safeImgs,
            stock: p.stock || 'In Stock',
            sku: p.sku || '',
            status: 'PUBLISHED',
            isDhamakaOffer: false,
            bookingEnabled: p.type === 'Service',
            createdAtMs: nowMs + i,
            updatedAtMs: nowMs + i,
            isLocalOnly: !user?.uid,
            importedFromWebsite: fetched.finalUrl,
          };

          upsertLocalCatalogItem(localRecord);
          createdLocalItems.push(localRecord);

          if (firestore && user?.uid) {
            await setDoc(
              doc(firestore, 'users', user.uid, 'items', safeId),
              {
                name: localRecord.name,
                type: localRecord.type,
                price: p.price > 0 ? p.price : 0,
                ...(p.mrp && p.mrp > p.price ? { mrp: p.mrp } : {}),
                category: localRecord.category,
                description: localRecord.description,
                images: safeImgs,
                stock: localRecord.stock,
                sku: localRecord.sku,
                status: 'PUBLISHED',
                isDhamakaOffer: false,
                bookingEnabled: localRecord.bookingEnabled,
                importedFromWebsite: fetched.finalUrl,
                updatedAt: serverTimestamp(),
                createdAt: serverTimestamp(),
              },
              { merge: true }
            );
          }
        }
        appendLog(`✓ ${chosenProducts.length} products/services saved to My Catalogue & Live Shop`);
      }

      setProgress(78);

      // Persist businessDetails to Firestore or Guest sessionStorage
      if (firestore && user?.uid) {
        await setDoc(
          doc(firestore, 'users', user.uid),
          {
            businessDetails: nextBusinessDetails,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        appendLog('✓ Saved to your cloud vendor profile');
      } else if (isGuestMode) {
        try {
          window.sessionStorage.setItem(
            'dmb_guest_business_details',
            JSON.stringify(nextBusinessDetails)
          );
        } catch {
          // ignore storage quota errors
        }
        appendLog('✓ Saved to your live Guest workspace');
      }

      // Immediately sync the public shared website snapshot (/shop/<slug>)
      const effectiveUid =
        user?.uid ||
        String((nextBusinessDetails as any)?.vendorId || '').trim() ||
        'guest-store';
      const allNowItems = readLocalCatalogItems();
      const mergedForSync = [
        ...createdLocalItems,
        ...allNowItems.filter((it) => !createdLocalItems.some((c) => c.id === it.id)),
      ];

      await syncPublicLiveCatalogue({
        firestore: user?.uid ? firestore : undefined,
        uid: effectiveUid,
        businessDetails: nextBusinessDetails,
        publishedItems: mergedForSync,
        importedGooglePhotos: mergedGallery,
      }).catch(() => {});

      appendLog('✓ Shared Live Shop website updated!');
      setProgress(100);

      setImportSummary({
        name: editBiz.name || fetched.business.name,
        banners: prefs.media ? safeChosenBanners.length : 0,
        gallery: galleryEntries.length,
        products: chosenProducts.length,
        socials: prefs.socialAndHours ? socialEntries.length : 0,
      });

      setStep('done');
      toast({
        title: 'Website Imported Successfully ✓',
        description: `${editBiz.name || 'Website'} ka data (${chosenProducts.length} items, ${safeChosenBanners.length} banners, ${galleryEntries.length} photos) Live Shop par live ho gaya hai.`,
      });
    } catch (err: any) {
      console.error('Website import save error:', err);
      toast({
        variant: 'destructive',
        title: 'Import Save Failed',
        description: err?.message || 'Unable to save imported website data.',
      });
      setStep('preview');
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-[96vw] lg:max-w-5xl h-[90vh] bg-white dark:bg-[#0b0e14] border-[6px] border-black rounded-[2.5rem] p-0 overflow-hidden shadow-2xl flex flex-col">
        <DialogHeader className="p-5 sm:p-7 bg-gradient-to-r from-emerald-700 via-teal-700 to-slate-950 text-white border-b-4 border-black flex flex-row items-center justify-between shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="p-3 bg-white text-emerald-700 rounded-2xl border-2 border-black shadow-lg shrink-0">
              <Link2 className="w-6 h-6 sm:w-7 sm:h-7" />
            </div>
            <div className="text-left min-w-0">
              <DialogTitle className="text-lg sm:text-2xl lg:text-3xl font-black italic uppercase tracking-tight text-white leading-none truncate">
                DIRECT WEBSITE IMPORT
              </DialogTitle>
              <DialogDescription className="text-emerald-100 font-semibold text-xs mt-1.5">
                Kisi bhi website ka link daalo — Logo, Banners, Products, Services, Photos, Contact &amp; SEO seedha Live Shop par import ho jayega
              </DialogDescription>
            </div>
          </div>
          <DialogClose asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={step === 'scanning' || step === 'importing'}
              className="text-white hover:bg-white/15 rounded-full h-10 w-10 shrink-0"
            >
              <X className="h-6 w-6" />
            </Button>
          </DialogClose>
        </DialogHeader>

        <div className="flex-1 flex flex-col overflow-hidden bg-[#f4f6f9] dark:bg-[#0d1117] text-left">
          <ScrollArea className="flex-1">
            {/* STEP 1: ENTER WEBSITE URL */}
            {step === 'input' && (
              <div className="p-5 sm:p-10 max-w-3xl mx-auto space-y-6">
                <div className="p-6 sm:p-8 bg-white dark:bg-[#161b22] border-4 border-black rounded-[2rem] shadow-xl space-y-6">
                  <div className="space-y-2">
                    <Badge className="bg-emerald-600 text-white border border-black px-3.5 py-1 font-black uppercase text-[10px]">
                      SMART LIVE WEBSITE EXTRACTOR
                    </Badge>
                    <h3 className="text-lg sm:text-2xl font-black uppercase text-foreground">
                      Paste Any Business Website URL
                    </h3>
                    <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 font-medium leading-relaxed">
                      Shopify, WooCommerce, business portfolio, salon, studio ya normal HTML website ka link dalein. Hum automatically <strong>Name, Logo, Banners, Products/Services, Prices, Gallery Photos, Phone, WhatsApp, Address, Social Links &amp; SEO</strong> nikaal kar preview dikhayenge.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      Website URL
                    </Label>
                    <div className="relative">
                      <Globe className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-emerald-600" />
                      <Input
                        placeholder="e.g. https://yourshop.com or mybusiness.in"
                        value={urlInput}
                        onChange={(e) => {
                          setUrlInput(e.target.value);
                          setErrorMsg(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleScanWebsite();
                          }
                        }}
                        className="h-14 pl-12 pr-4 bg-white dark:bg-black/40 border-[3px] border-black rounded-xl font-bold text-base focus-visible:ring-2 focus-visible:ring-emerald-600"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border-2 border-emerald-600/30">
                    <div>
                      <p className="text-xs sm:text-sm font-black text-emerald-950 dark:text-emerald-200 uppercase">
                        Deep Scan Subpages (Recommended)
                      </p>
                      <p className="text-[11px] font-medium text-emerald-800 dark:text-emerald-300/80">
                        Automatically checks /products, /shop, /services, /about &amp; /contact pages too
                      </p>
                    </div>
                    <Switch checked={scanSubpages} onCheckedChange={setScanSubpages} />
                  </div>

                  {errorMsg && (
                    <div className="p-4 rounded-xl bg-red-500/10 border-2 border-red-500/40 flex items-start gap-3 text-red-600 dark:text-red-400">
                      <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                      <p className="text-xs font-bold leading-relaxed">{errorMsg}</p>
                    </div>
                  )}

                  <Button
                    type="button"
                    onClick={handleScanWebsite}
                    className="w-full h-14 bg-emerald-600 hover:bg-emerald-700 text-white border-4 border-black rounded-2xl font-black uppercase text-sm sm:text-base tracking-wider shadow-[0_6px_0_#000] active:translate-y-0.5"
                  >
                    <Search className="w-5 h-5 mr-2" /> Scan &amp; Fetch Full Website Data
                  </Button>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
                    {[
                      { icon: Store, label: 'Name & Contact' },
                      { icon: ImageIcon, label: 'Logo & Banners' },
                      { icon: Package, label: 'Products & Price' },
                      { icon: Sparkles, label: 'SEO & Socials' },
                    ].map((feat) => (
                      <div
                        key={feat.label}
                        className="p-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-black/15 flex items-center gap-2 text-[11px] font-black text-slate-700 dark:text-slate-200"
                      >
                        <feat.icon className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span className="truncate">{feat.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2 & 4: SCANNING / IMPORTING PROGRESS */}
            {(step === 'scanning' || step === 'importing') && (
              <div className="p-8 sm:p-16 max-w-2xl mx-auto text-center space-y-6">
                <div className="w-20 h-20 mx-auto rounded-3xl bg-emerald-600 border-4 border-black shadow-2xl flex items-center justify-center">
                  <Loader2 className="w-10 h-10 text-white animate-spin" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-2xl font-black uppercase italic">
                    {step === 'scanning' ? 'Scanning Website Data...' : 'Importing to Live Shop...'}
                  </h3>
                  <p className="text-xs font-bold text-slate-500">
                    {step === 'scanning'
                      ? 'Reading homepage, structured data, store products, images & contact info'
                      : 'Updating your business profile, banners, products & shared Live Shop link'}
                  </p>
                </div>

                <div className="w-full h-5 rounded-full bg-slate-200 dark:bg-white/10 border-2 border-black overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>

                <div className="text-left p-4 rounded-2xl bg-black text-emerald-400 font-mono text-xs space-y-1.5 border-2 border-slate-700 max-h-56 overflow-y-auto">
                  {logs.map((line, i) => (
                    <p key={i}>{line}</p>
                  ))}
                </div>
              </div>
            )}

            {/* STEP 3: FULL PREVIEW & SELECTION */}
            {step === 'preview' && fetched && (
              <div className="p-4 sm:p-6 space-y-5">
                {/* Top Summary Bar */}
                <div className="p-4 bg-white dark:bg-[#161b22] border-4 border-black rounded-2xl shadow-md flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className="bg-emerald-600 text-white font-black uppercase text-[10px]">
                        Website Scanned ✓
                      </Badge>
                      {fetched.sourcesDetected.map((s) => (
                        <Badge
                          key={s}
                          variant="outline"
                          className="border-black/30 text-[10px] font-bold"
                        >
                          {s}
                        </Badge>
                      ))}
                    </div>
                    <a
                      href={fetched.finalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-bold text-blue-600 hover:underline inline-flex items-center gap-1 break-all"
                    >
                      {fetched.finalUrl} <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => resetDialog(urlInput)}
                    className="h-9 px-3 border-2 border-black rounded-xl font-black uppercase text-[11px]"
                  >
                    <ArrowLeft className="w-3.5 h-3.5 mr-1.5" /> Change URL
                  </Button>
                </div>

                {fetched.warnings.length > 0 && (
                  <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border-2 border-amber-500/50 space-y-1">
                    {fetched.warnings.map((w, idx) => (
                      <p key={idx} className="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /> {w}
                      </p>
                    ))}
                  </div>
                )}

                {/* Import Section Toggles */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {[
                    { key: 'identity', label: 'Business Info' },
                    { key: 'media', label: `Logo & Banners (${selectedBanners.length})` },
                    { key: 'products', label: `Products (${selectedProductIds.length})` },
                    { key: 'gallery', label: `Gallery (${selectedGallery.length})` },
                    { key: 'socialAndHours', label: `Socials (${socialEntries.length})` },
                    { key: 'seo', label: 'SEO Tags' },
                  ].map((item) => (
                    <label
                      key={item.key}
                      className={cn(
                        'p-3 rounded-xl border-2 cursor-pointer flex items-center justify-between gap-2 text-xs font-black transition-all',
                        prefs[item.key as keyof typeof prefs]
                          ? 'bg-emerald-50 border-emerald-600 text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-200'
                          : 'bg-white border-black/15 text-slate-500 dark:bg-[#161b22]'
                      )}
                    >
                      <span className="truncate">{item.label}</span>
                      <Switch
                        checked={prefs[item.key as keyof typeof prefs]}
                        onCheckedChange={(v) =>
                          setPrefs((prev) => ({ ...prev, [item.key]: v }))
                        }
                      />
                    </label>
                  ))}
                </div>

                {/* Editable Business Identity & Contact */}
                {prefs.identity && (
                  <div className="p-5 bg-white dark:bg-[#161b22] border-[3px] border-black rounded-2xl shadow-sm space-y-4">
                    <h4 className="text-sm font-black uppercase flex items-center gap-2">
                      <Store className="w-4 h-4 text-emerald-600" /> Business Identity &amp; Contact
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <Label className="text-[11px] font-black uppercase text-slate-500">Business Name</Label>
                        <Input
                          value={editBiz.name}
                          onChange={(e) => setEditBiz((p) => ({ ...p, name: e.target.value }))}
                          className="border-2 border-black/20 rounded-xl font-bold"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] font-black uppercase text-slate-500">Category</Label>
                        <Input
                          value={editBiz.category}
                          onChange={(e) => setEditBiz((p) => ({ ...p, category: e.target.value }))}
                          placeholder="e.g. Salon, Boutique, Studio"
                          className="border-2 border-black/20 rounded-xl font-bold"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] font-black uppercase text-slate-500">Tagline</Label>
                        <Input
                          value={editBiz.tagline}
                          onChange={(e) => setEditBiz((p) => ({ ...p, tagline: e.target.value }))}
                          className="border-2 border-black/20 rounded-xl font-bold"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] font-black uppercase text-slate-500 flex items-center gap-1">
                          <Phone className="w-3 h-3" /> Phone
                        </Label>
                        <Input
                          value={editBiz.phone}
                          onChange={(e) => setEditBiz((p) => ({ ...p, phone: e.target.value }))}
                          className="border-2 border-black/20 rounded-xl font-bold"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] font-black uppercase text-slate-500">WhatsApp</Label>
                        <Input
                          value={editBiz.whatsapp}
                          onChange={(e) => setEditBiz((p) => ({ ...p, whatsapp: e.target.value }))}
                          className="border-2 border-black/20 rounded-xl font-bold"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] font-black uppercase text-slate-500">Email</Label>
                        <Input
                          value={editBiz.email}
                          onChange={(e) => setEditBiz((p) => ({ ...p, email: e.target.value }))}
                          className="border-2 border-black/20 rounded-xl font-bold"
                        />
                      </div>
                      <div className="space-y-1 sm:col-span-2">
                        <Label className="text-[11px] font-black uppercase text-slate-500 flex items-center gap-1">
                          <MapPin className="w-3 h-3" /> Address
                        </Label>
                        <Input
                          value={editBiz.address}
                          onChange={(e) => setEditBiz((p) => ({ ...p, address: e.target.value }))}
                          className="border-2 border-black/20 rounded-xl font-bold"
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div className="space-y-1">
                          <Label className="text-[10px] font-black uppercase text-slate-500">City</Label>
                          <Input
                            value={editBiz.city}
                            onChange={(e) => setEditBiz((p) => ({ ...p, city: e.target.value }))}
                            className="border-2 border-black/20 rounded-xl font-bold text-xs px-2"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[10px] font-black uppercase text-slate-500">State</Label>
                          <Input
                            value={editBiz.state}
                            onChange={(e) => setEditBiz((p) => ({ ...p, state: e.target.value }))}
                            className="border-2 border-black/20 rounded-xl font-bold text-xs px-2"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[10px] font-black uppercase text-slate-500">PIN</Label>
                          <Input
                            value={editBiz.pincode}
                            onChange={(e) => setEditBiz((p) => ({ ...p, pincode: e.target.value }))}
                            className="border-2 border-black/20 rounded-xl font-bold text-xs px-2"
                          />
                        </div>
                      </div>
                      <div className="space-y-1 sm:col-span-2 lg:col-span-3">
                        <Label className="text-[11px] font-black uppercase text-slate-500">Description</Label>
                        <Textarea
                          value={editBiz.description}
                          onChange={(e) => setEditBiz((p) => ({ ...p, description: e.target.value }))}
                          rows={2}
                          className="border-2 border-black/20 rounded-xl font-medium"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Logo & Banner Selector */}
                {prefs.media && (fetched.logos.length > 0 || fetched.banners.length > 0) && (
                  <div className="p-5 bg-white dark:bg-[#161b22] border-[3px] border-black rounded-2xl shadow-sm space-y-5">
                    {fetched.logos.length > 0 && (
                      <div className="space-y-2.5">
                        <h4 className="text-sm font-black uppercase flex items-center gap-2">
                          <ImageIcon className="w-4 h-4 text-blue-600" /> Pick Store Logo
                        </h4>
                        <div className="flex flex-wrap gap-3">
                          {fetched.logos.map((logo) => {
                            const active = selectedLogo === logo;
                            return (
                              <button
                                key={logo}
                                type="button"
                                onClick={() => setSelectedLogo(active ? '' : logo)}
                                className={cn(
                                  'w-20 h-20 rounded-2xl bg-slate-100 border-[3px] overflow-hidden p-1.5 relative transition-all',
                                  active ? 'border-emerald-600 ring-2 ring-emerald-500' : 'border-black/20 hover:border-black'
                                )}
                              >
                                <img src={logo} alt="Logo candidate" className="w-full h-full object-contain" />
                                {active && (
                                  <span className="absolute top-1 right-1 bg-emerald-600 text-white rounded-full p-0.5">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {fetched.banners.length > 0 && (
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-sm font-black uppercase flex items-center gap-2">
                            <Layers className="w-4 h-4 text-amber-600" /> Select Banners / Posters ({selectedBanners.length})
                          </h4>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedBanners(fetched.banners.slice(0, 8))}
                              className="text-[11px] font-black text-emerald-700 hover:underline uppercase"
                            >
                              Select All
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedBanners([])}
                              className="text-[11px] font-black text-slate-500 hover:underline uppercase"
                            >
                              Clear
                            </button>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                          {fetched.banners.map((banner) => {
                            const active = selectedBanners.includes(banner);
                            return (
                              <button
                                key={banner}
                                type="button"
                                onClick={() => toggleBanner(banner)}
                                className={cn(
                                  'relative aspect-[16/9] rounded-xl overflow-hidden border-[3px] bg-slate-100 transition-all',
                                  active ? 'border-emerald-600 ring-2 ring-emerald-500' : 'border-black/20 opacity-65 hover:opacity-100'
                                )}
                              >
                                <img src={banner} alt="Banner candidate" className="w-full h-full object-cover" />
                                {active && (
                                  <span className="absolute top-1.5 right-1.5 bg-emerald-600 text-white rounded-full p-0.5 shadow">
                                    <CheckCircle2 className="w-4 h-4" />
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Products / Services Import Selector */}
                {prefs.products && fetched.products.length > 0 && (
                  <div className="p-5 bg-white dark:bg-[#161b22] border-[3px] border-black rounded-2xl shadow-sm space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-black uppercase flex items-center gap-2">
                        <Package className="w-4 h-4 text-purple-600" /> Products &amp; Services ({selectedProductIds.length}/{fetched.products.length})
                      </h4>
                      <div className="flex gap-3">
                        <button
                          type="button"
                          onClick={() => setSelectedProductIds(fetched.products.map((p) => p.id))}
                          className="text-[11px] font-black text-emerald-700 hover:underline uppercase"
                        >
                          Select All
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedProductIds([])}
                          className="text-[11px] font-black text-slate-500 hover:underline uppercase"
                        >
                          Clear
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
                      {fetched.products.map((prod) => {
                        const checked = selectedProductIds.includes(prod.id);
                        return (
                          <button
                            key={prod.id}
                            type="button"
                            onClick={() => toggleProduct(prod.id)}
                            className={cn(
                              'p-2.5 rounded-xl border-2 text-left flex items-center gap-3 transition-all',
                              checked
                                ? 'bg-purple-50/70 dark:bg-purple-950/30 border-purple-600'
                                : 'bg-slate-50 dark:bg-black/20 border-black/15 opacity-60 hover:opacity-100'
                            )}
                          >
                            <div className="w-14 h-14 rounded-lg bg-slate-200 overflow-hidden shrink-0 border border-black/15 flex items-center justify-center">
                              {prod.image ? (
                                <img src={prod.image} alt={prod.name} className="w-full h-full object-cover" />
                              ) : (
                                <Package className="w-5 h-5 text-slate-400" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-black text-slate-900 dark:text-white truncate">
                                {prod.name}
                              </p>
                              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-300">
                                  {prod.category}
                                </span>
                                <span className="text-[10px] font-black text-emerald-700 dark:text-emerald-400">
                                  {prod.price > 0 ? `₹${prod.price}` : prod.type}
                                </span>
                              </div>
                            </div>
                            {checked && <CheckCircle2 className="w-4 h-4 text-purple-600 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Gallery Selector */}
                {prefs.gallery && fetched.galleryPhotos.length > 0 && (
                  <div className="p-5 bg-white dark:bg-[#161b22] border-[3px] border-black rounded-2xl shadow-sm space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-sm font-black uppercase flex items-center gap-2">
                        <ImageIcon className="w-4 h-4 text-sky-600" /> Gallery Photos ({selectedGallery.length}/{fetched.galleryPhotos.length})
                      </h4>
                      <div className="flex gap-3">
                        <button
                          type="button"
                          onClick={() => setSelectedGallery(fetched.galleryPhotos.map((p) => p.uri))}
                          className="text-[11px] font-black text-emerald-700 hover:underline uppercase"
                        >
                          Select All
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedGallery([])}
                          className="text-[11px] font-black text-slate-500 hover:underline uppercase"
                        >
                          Clear
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 gap-2">
                      {fetched.galleryPhotos.map((p) => {
                        const active = selectedGallery.includes(p.uri);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => toggleGallery(p.uri)}
                            className={cn(
                              'relative aspect-square rounded-lg overflow-hidden border-2 bg-slate-100',
                              active ? 'border-sky-600 ring-1 ring-sky-500' : 'border-black/15 opacity-55 hover:opacity-100'
                            )}
                          >
                            <img src={p.uri} alt={p.title} className="w-full h-full object-cover" />
                            {active && (
                              <span className="absolute top-1 right-1 bg-sky-600 text-white rounded-full p-0.5">
                                <CheckCircle2 className="w-3 h-3" />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Social Links Preview */}
                {prefs.socialAndHours && socialEntries.length > 0 && (
                  <div className="p-4 bg-white dark:bg-[#161b22] border-[3px] border-black rounded-2xl flex flex-wrap items-center gap-2">
                    <span className="text-xs font-black uppercase flex items-center gap-1.5 mr-2">
                      <Share2 className="w-4 h-4 text-pink-600" /> Social Links Found:
                    </span>
                    {socialEntries.map(([platform, link]) => (
                      <a
                        key={platform}
                        href={link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1 rounded-full bg-slate-100 dark:bg-white/10 border border-black/15 text-[11px] font-black uppercase hover:bg-emerald-50"
                      >
                        {platform}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* STEP 5: DONE */}
            {step === 'done' && (
              <div className="p-8 sm:p-14 max-w-2xl mx-auto text-center space-y-6">
                <div className="w-20 h-20 mx-auto rounded-3xl bg-emerald-500 text-black border-4 border-black shadow-2xl flex items-center justify-center">
                  <CheckCircle2 className="w-11 h-11" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-2xl sm:text-3xl font-black uppercase italic">
                    Website Imported to Live Shop!
                  </h3>
                  <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                    <strong>{importSummary.name}</strong> ka data aapki Live Shop Website aur shared customer link par update ho chuka hai.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: 'Banners', value: importSummary.banners },
                    { label: 'Products / Services', value: importSummary.products },
                    { label: 'Gallery Photos', value: importSummary.gallery },
                    { label: 'Social Links', value: importSummary.socials },
                  ].map((s) => (
                    <div
                      key={s.label}
                      className="p-4 rounded-2xl bg-white dark:bg-[#161b22] border-[3px] border-black shadow"
                    >
                      <p className="text-2xl font-black text-emerald-600">{s.value}</p>
                      <p className="text-[11px] font-black uppercase text-slate-500 mt-0.5">
                        {s.label}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <Button
                    type="button"
                    onClick={() => {
                      onOpenChange(false);
                      setHomeScreen('My Catalogue');
                    }}
                    className="h-13 px-7 bg-emerald-600 hover:bg-emerald-700 text-white border-4 border-black rounded-2xl font-black uppercase text-sm shadow-[0_5px_0_#000]"
                  >
                    <Store className="w-4 h-4 mr-2" /> Open Live Shop Website
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      resetDialog('');
                      onOpenChange(false);
                    }}
                    className="h-13 px-6 border-4 border-black rounded-2xl font-black uppercase text-sm"
                  >
                    Done
                  </Button>
                </div>
              </div>
            )}
          </ScrollArea>

          {/* Sticky Action Footer for Preview Step */}
          {step === 'preview' && (
            <div className="p-4 sm:p-5 bg-white dark:bg-[#0b0e14] border-t-4 border-black flex flex-wrap items-center justify-between gap-3 shrink-0">
              <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Selected:{' '}
                <strong>{prefs.media ? selectedBanners.length : 0}</strong> banners •{' '}
                <strong>{prefs.products ? selectedProductIds.length : 0}</strong> items •{' '}
                <strong>{prefs.gallery ? selectedGallery.length : 0}</strong> gallery photos
              </p>
              <Button
                type="button"
                onClick={handleConfirmImport}
                className="h-12 px-7 bg-emerald-600 hover:bg-emerald-700 text-white border-4 border-black rounded-2xl font-black uppercase text-xs sm:text-sm tracking-wider shadow-[0_4px_0_#000]"
              >
                <Wand2 className="w-4 h-4 mr-2" /> Import Everything to Live Shop
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
