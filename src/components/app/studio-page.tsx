
'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import Image from 'next/image';
import { 
    Search, 
    MapPin, 
    Smartphone, 
    Bell, 
    User, 
    Home, 
    LayoutGrid, 
    ChevronDown, 
    Calendar,
    Scissors,
    ShieldCheck,
    Star,
    ChevronLeft,
    ChevronRight,
    Zap,
    Target,
    Sparkles,
    Cpu,
    Award,
    ShoppingBag,
    List,
    Crown,
    Users,
    BadgeCheck,
    CheckCircle2,
    Briefcase,
    Loader2,
    X,
    MoreVertical,
    Eye,
    MessageCircle,
    Ticket,
    Map as MapIcon,
    ShoppingCart,
    ArrowRight,
    Flame,
    Package,
    PlusCircle,
    Clock,
    Globe,
    ExternalLink,
    Phone,
    Image as ImageIcon,
    MessageSquare,
    FileText,
    Shield,
    RotateCcw,
    Edit3,
    Save,
    Play,
    Youtube,
    Facebook,
    Instagram,
    Twitter,
    QrCode,
    Download,
    Share2,
    Palette,
    Copy,
    Check
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { useAppState } from '@/context/app-state-provider';
import { Badge } from '@/components/ui/badge';
import { ShoppingCartDialog } from '@/components/app/shopping-cart';
import { GoogleBusinessMap } from '@/components/app/google-business-map';
import { InstagramVideosShowcase } from '@/components/app/instagram-videos-showcase';
import { PromoVideoSlider, getCombinedPromoVideos } from '@/components/app/promo-video-slider';
import { MultiPosterBanner } from '@/components/app/multi-poster-banner';
import {
    CatalogueQrShareStudio,
    downloadBrandedQrPdf,
    downloadBrandedQrPng,
    syncPublicLiveCatalogue,
    type ShareStudioTab,
} from '@/components/app/catalogue-qr-share-studio';
import { CatalogueThemeStudio } from '@/components/app/catalogue-theme-studio';
import { resolveCatalogueThemeStyles } from '@/lib/catalogue-themes';
import { resolveVendorCatalogueUrls } from '@/lib/catalogue-sharing';
import { useToast } from '@/hooks/use-toast';
import { 
    Dialog, 
    DialogContent, 
    DialogHeader, 
    DialogTitle, 
    DialogDescription as UIDialogDescription,
    DialogFooter,
} from '@/components/ui/dialog';
import placeholderImages from '@/lib/placeholder-images.json';
import { useFirebase, useUser, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, limit, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { Checkbox } from '@/components/ui/checkbox';
import {
    LOCAL_CATALOG_EVENT,
    LocalCatalogItem,
    readLocalCatalogItems,
    sortItemsNewestFirst,
} from '@/lib/local-catalog-store';

type PolicyKey = 'termsAndConditions' | 'privacyPolicy' | 'returnPolicy';

const POLICY_META: Record<PolicyKey, { title: string; placeholder: string }> = {
    termsAndConditions: {
        title: 'Terms & Conditions',
        placeholder: 'Write your business terms & conditions (booking rules, payment terms, service conditions)...',
    },
    privacyPolicy: {
        title: 'Privacy Policy',
        placeholder: 'Write your privacy policy (how customer phone numbers, addresses, and order details are protected)...',
    },
    returnPolicy: {
        title: 'Return & Refund Policy',
        placeholder: 'Write your return, exchange, cancellation, or refund policy...',
    },
};

export default function StudioPage() {
    const { businessDetails, setBusinessDetails, setHomeScreen, addToCart, cart, currentUser } = useAppState();
    const { firestore, areServicesAvailable } = useFirebase();
    const { user } = useUser();
    const { toast } = useToast();
    
    const [searchQuery, setSearchQuery] = useState('');
    const [activeCategory, setActiveCategory] = useState('All Items');
    const [selectedItems, setSelectedItems] = useState<any[]>([]);
    const [isCartOpen, setIsCartOpen] = useState(false);
    const [isShareStudioOpen, setIsShareStudioOpen] = useState(false);
    const [shareStudioTab, setShareStudioTab] = useState<ShareStudioTab>('qr');
    const [isQrDownloadMenuOpen, setIsQrDownloadMenuOpen] = useState(false);
    const [isQuickDownloadingQr, setIsQuickDownloadingQr] = useState<'png' | 'pdf' | null>(null);
    const [dhamakaIndex, setDhamakaIndex] = useState(0);
    const [isDhamakaPaused, setIsDhamakaPaused] = useState(false);
    const dhamakaSliderRef = useRef<HTMLDivElement | null>(null);
    const promoVideos = useMemo(() => getCombinedPromoVideos(businessDetails), [businessDetails]);
    const theme = useMemo(
        () => resolveCatalogueThemeStyles(businessDetails?.catalogueTheme),
        [businessDetails?.catalogueTheme]
    );
    const [isThemeStudioOpen, setIsThemeStudioOpen] = useState(false);
    const [copiedHeaderLink, setCopiedHeaderLink] = useState(false);
    const [activeDetailItem, setActiveDetailItem] = useState<any | null>(null);
    const [selectedDetailImageIdx, setSelectedDetailImageIdx] = useState(0);
    const [selectedVariantIdx, setSelectedVariantIdx] = useState<number | null>(null);
    const [localItems, setLocalItems] = useState<LocalCatalogItem[]>([]);

    useEffect(() => {
        const refreshLocal = () => setLocalItems(readLocalCatalogItems());
        refreshLocal();
        window.addEventListener(LOCAL_CATALOG_EVENT, refreshLocal);
        window.addEventListener('storage', refreshLocal);
        return () => {
            window.removeEventListener(LOCAL_CATALOG_EVENT, refreshLocal);
            window.removeEventListener('storage', refreshLocal);
        };
    }, []);

    const [lightboxPhoto, setLightboxPhoto] = useState<{
        uri: string;
        title?: string;
        attribution?: { displayName?: string; uri?: string };
    } | null>(null);
    const [activePolicyModal, setActivePolicyModal] = useState<PolicyKey | null>(null);
    const [isEditingPolicies, setIsEditingPolicies] = useState(false);
    const [isSavingPolicies, setIsSavingPolicies] = useState(false);
    const [policyDraft, setPolicyDraft] = useState({
        termsAndConditions: '',
        privacyPolicy: '',
        returnPolicy: '',
    });

    const openPolicyEditor = () => {
        setPolicyDraft({
            termsAndConditions: businessDetails.policies?.termsAndConditions || '',
            privacyPolicy: businessDetails.policies?.privacyPolicy || '',
            returnPolicy: businessDetails.policies?.returnPolicy || '',
        });
        setIsEditingPolicies(true);
    };

    const handleSavePolicies = async () => {
        setIsSavingPolicies(true);
        try {
            const cleanedPolicies = {
                termsAndConditions: policyDraft.termsAndConditions.trim(),
                privacyPolicy: policyDraft.privacyPolicy.trim(),
                returnPolicy: policyDraft.returnPolicy.trim(),
            };
            const updatedDetails = {
                ...businessDetails,
                policies: cleanedPolicies,
            };
            setBusinessDetails(updatedDetails);

            if (firestore && currentUser && !currentUser.isGuest) {
                await setDoc(
                    doc(firestore, 'users', currentUser.uid),
                    {
                        businessDetails: updatedDetails,
                        updatedAt: serverTimestamp(),
                    },
                    { merge: true }
                );
            } else if (typeof window !== 'undefined') {
                try {
                    window.sessionStorage.setItem(
                        'dmb_guest_business_details',
                        JSON.stringify(updatedDetails)
                    );
                } catch {
                    // ignore storage quota errors
                }
            }

            toast({
                title: 'Policies Saved ✓',
                description: 'Terms & Conditions, Privacy Policy, and Return Policy updated in My Catalogue footer.',
            });
            setIsEditingPolicies(false);
        } catch (err) {
            console.error('Save policies error:', err);
            toast({
                variant: 'destructive',
                title: 'Save Failed',
                description: 'Could not save policies right now. Please try again.',
            });
        } finally {
            setIsSavingPolicies(false);
        }
    };

    const rawImportedGooglePhotos = useMemo(() => {
        if (Array.isArray(businessDetails.googleCataloguePhotos) && businessDetails.googleCataloguePhotos.length > 0) {
            return businessDetails.googleCataloguePhotos;
        }
        if (Array.isArray(businessDetails.googlePhotos) && businessDetails.googlePhotos.length > 0) {
            return businessDetails.googlePhotos.map((p, idx) => ({
                id: `gp-${idx}`,
                uri: p.uri,
                title: `${businessDetails.name || 'Business'} — Photo ${idx + 1}`,
                attribution: p.attribution,
            }));
        }
        return [];
    }, [businessDetails.googleCataloguePhotos, businessDetails.googlePhotos, businessDetails.name]);

    const hasGoogleLocation =
        typeof businessDetails.latitude === 'number' &&
        typeof businessDetails.longitude === 'number';

    const dukaangoLogo = placeholderImages.logos[0].src;
    
    // Only query real authenticated vendor items (never load legacy GLOBAL or GUEST_NODE fake items)
    const vendorId = useMemo(
        () => (currentUser && !currentUser.isGuest ? currentUser.uid : null),
        [currentUser]
    );

    // Bounded query without orderBy('updatedAt') so docs missing updatedAt are never silently hidden
    const itemsQuery = useMemoFirebase(() => {
        if (!firestore || !areServicesAvailable || !vendorId) return null;
        return query(
            collection(firestore, 'users', vendorId, 'items'),
            limit(200)
        );
    }, [firestore, areServicesAvailable, vendorId]);

    const { data: rawAllItems, isLoading } = useCollection(itemsQuery);
    const allItems = useMemo(
        () => sortItemsNewestFirst(Array.isArray(rawAllItems) ? rawAllItems : []),
        [rawAllItems]
    );

    // Enrich imported Google photos with any saved price, MRP, category & description from Catalog Manage
    const importedGooglePhotos = useMemo(() => {
        const knownRows = [...allItems, ...localItems];
        return rawImportedGooglePhotos.map((photo: any, idx: number) => {
            const linkedDoc = knownRows.find(
                (it: any) =>
                    (it.googlePhotoId && it.googlePhotoId === photo.id) ||
                    (photo.catalogItemId && it.id === photo.catalogItemId) ||
                    (Array.isArray(it.images) && it.images[0] === photo.uri)
            );
            const rawPrice = linkedDoc?.price ?? photo.price;
            const rawMrp = linkedDoc?.mrp ?? photo.mrp;
            const numPrice = rawPrice !== undefined && rawPrice !== null && String(rawPrice).trim() !== '' ? Number(rawPrice) : null;
            const numMrp = rawMrp !== undefined && rawMrp !== null && String(rawMrp).trim() !== '' ? Number(rawMrp) : null;

            return {
                ...photo,
                id: photo.id || `gp-${idx}`,
                catalogItemId: linkedDoc?.id || photo.catalogItemId || '',
                title: linkedDoc?.name || photo.title || `${businessDetails.name || 'Business'} #${idx + 1}`,
                price: numPrice !== null && Number.isFinite(numPrice) && numPrice > 0 ? numPrice : null,
                mrp: numMrp !== null && Number.isFinite(numMrp) && numMrp > 0 ? numMrp : null,
                category: linkedDoc?.category || photo.category || businessDetails.category || '',
                type: linkedDoc?.type || photo.type || 'Product',
                stock: linkedDoc?.stock ?? photo.stock ?? '',
                sku: linkedDoc?.sku || photo.sku || '',
                description: linkedDoc?.description || photo.description || '',
                isDhamakaOffer: Boolean(linkedDoc?.isDhamakaOffer ?? photo.isDhamakaOffer ?? false),
            };
        });
    }, [rawImportedGooglePhotos, allItems, localItems, businessDetails.name, businessDetails.category]);

    // Owner vs customer view (Firestore items + local catalog items + configured Google items)
    const publishedItems = useMemo(() => {
        const firestoreList = (() => {
            if (!allItems || !vendorId) return [];
            const isOwner = currentUser?.uid === vendorId;
            if (isOwner) return allItems;
            return allItems.filter(i => i.status === 'PUBLISHED');
        })();

        const localOnlyList = localItems.filter(
            (loc) => !firestoreList.some((it: any) => it.id === loc.id)
        );

        const mergedPrimary = sortItemsNewestFirst([...localOnlyList, ...firestoreList]);

        // Include configured Google items that aren't already represented in Firestore or local items
        const extraGoogleCatalogItems = importedGooglePhotos
            .filter((gp: any) => {
                if (!gp.price && !gp.description) return false;
                return !mergedPrimary.some(
                    (it: any) =>
                        (it.googlePhotoId && it.googlePhotoId === gp.id) ||
                        (gp.catalogItemId && it.id === gp.catalogItemId) ||
                        (Array.isArray(it.images) && it.images[0] === gp.uri)
                );
            })
            .map((gp: any) => ({
                id: gp.catalogItemId || gp.id,
                name: gp.title,
                price: gp.price || 0,
                mrp: gp.mrp || undefined,
                category: gp.category || 'General',
                type: gp.type || 'Product',
                description: gp.description || '',
                stock: gp.stock || 'In Stock',
                sku: gp.sku || '',
                images: [gp.uri],
                status: 'PUBLISHED',
                isDhamakaOffer: gp.isDhamakaOffer,
                googlePhotoId: gp.id,
            }));

        return [...mergedPrimary, ...extraGoogleCatalogItems];
    }, [allItems, localItems, currentUser, vendorId, importedGooglePhotos]);

    const dhamakaItems = useMemo(() => {
        return publishedItems.filter(i => i.isDhamakaOffer === true);
    }, [publishedItems]);

    const scrollDhamakaTo = (targetIdx: number) => {
        const el = dhamakaSliderRef.current;
        if (!el || dhamakaItems.length === 0) return;
        const safeIdx = ((targetIdx % dhamakaItems.length) + dhamakaItems.length) % dhamakaItems.length;
        setDhamakaIndex(safeIdx);
        const cardStep = 204;
        const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
        const nextLeft = safeIdx === 0 ? 0 : Math.min(safeIdx * cardStep, maxScroll);
        el.scrollTo({ left: nextLeft, behavior: 'smooth' });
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
                const nextLeft = Math.min(maxScroll, el.scrollLeft + step);
                el.scrollTo({ left: nextLeft, behavior: 'smooth' });
                setDhamakaIndex((prev) => (prev + 1) % dhamakaItems.length);
            }
        } else {
            if (el.scrollLeft <= 8) {
                el.scrollTo({ left: maxScroll, behavior: 'smooth' });
                setDhamakaIndex(dhamakaItems.length - 1);
            } else {
                const nextLeft = Math.max(0, el.scrollLeft - step);
                el.scrollTo({ left: nextLeft, behavior: 'smooth' });
                setDhamakaIndex((prev) => (prev - 1 + dhamakaItems.length) % dhamakaItems.length);
            }
        }
    };

    useEffect(() => {
        if (dhamakaItems.length <= 1 || isDhamakaPaused) return;
        const interval = setInterval(() => {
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
        return () => clearInterval(interval);
    }, [dhamakaItems.length, isDhamakaPaused]);

    const categories = useMemo(() => {
        const cats: Record<string, number> = { 'All Items': publishedItems?.length || 0 };
        publishedItems.forEach(i => {
            const c = i.category || 'General';
            cats[c] = (cats[c] || 0) + 1;
        });
        return Object.entries(cats).map(([name, count]) => ({ name, count: count.toString() }));
    }, [publishedItems]);

    const filteredItems = useMemo(() => {
        return publishedItems.filter(i => {
            const matchesSearch = (i.name || '').toLowerCase().includes(searchQuery.toLowerCase());
            const matchesCat = activeCategory === 'All Items' || i.category === activeCategory;
            return matchesSearch && matchesCat;
        });
    }, [publishedItems, searchQuery, activeCategory]);

    const toggleSelection = (item: any) => {
        setSelectedItems(prev => {
            const exists = prev.find(i => i.id === item.id);
            if (exists) return prev.filter(i => i.id !== item.id);
            return [...prev, item];
        });
    };

    const buildCartPayload = (item: any, options?: { asBooking?: boolean; variant?: any }) => {
        const rawPrice = options?.variant?.price && Number(options.variant.price) > 0
            ? Number(options.variant.price)
            : Number(item?.price);
        const safePrice = Number.isFinite(rawPrice) ? rawPrice : 0;
        const primaryImage = (Array.isArray(item?.images) && item.images[0]) || item?.image || '';
        const variantSuffix = options?.variant?.value ? ` (${options.variant.label || 'Option'}: ${options.variant.value})` : '';
        const shouldBook = Boolean(
            options?.asBooking ||
            item?.bookingEnabled ||
            item?.type === 'Booking' ||
            item?.type === 'Appointment'
        );

        return {
            ...item,
            id: options?.variant?.id ? `${item.id}::${options.variant.id}` : item.id,
            name: `${item.name}${variantSuffix}`,
            price: safePrice,
            image: primaryImage,
            type: shouldBook ? 'Booking' : (item.type || 'Product'),
            vendorId: item.vendorId || vendorId || undefined,
            description: item.description || '',
            gstRate: item.gstRate || '0',
        };
    };

    const handlePurchaseOrBook = (item: any, options?: { asBooking?: boolean; openCart?: boolean; variant?: any }) => {
        const cartItem = buildCartPayload(item, { asBooking: options?.asBooking, variant: options?.variant });
        addToCart(cartItem);
        toast({
            title: options?.asBooking ? 'Ready to Book ✓' : 'Added to Cart ✓',
            description: `${cartItem.name}${cartItem.price > 0 ? ` — ₹${cartItem.price.toLocaleString('en-IN')}` : ''}`,
        });
        if (options?.openCart !== false) {
            setIsCartOpen(true);
        }
    };

    const openItemDetails = (item: any) => {
        setSelectedDetailImageIdx(0);
        setSelectedVariantIdx(null);
        setActiveDetailItem(item);
    };

    const handleBulkAddToCart = () => {
        selectedItems.forEach(item => addToCart(buildCartPayload(item)));
        toast({ title: `${selectedItems.length} Nodes Synchronized with Cart ✓` });
        setSelectedItems([]);
        setIsCartOpen(true);
    };

    const [runtimeOrigin, setRuntimeOrigin] = useState<string>('');
    useEffect(() => {
        if (typeof window !== 'undefined') {
            setRuntimeOrigin(window.location.origin);
        }
    }, []);

    const effectiveCatalogueVendorId = user?.uid || currentUser?.uid || 'demo-vendor';

    const resolvedCatalogueUrls = useMemo(
        () => resolveVendorCatalogueUrls(businessDetails, effectiveCatalogueVendorId, runtimeOrigin),
        [businessDetails, effectiveCatalogueVendorId, runtimeOrigin]
    );

    // Automatically sync full live website (banners, promo videos, products, Google gallery, map & policies)
    // for BOTH authenticated vendors (Firestore + live snapshot) AND guest/demo stores (live snapshot)
    useEffect(() => {
        if (!effectiveCatalogueVendorId) return;
        const timer = window.setTimeout(() => {
            syncPublicLiveCatalogue({
                firestore: user?.uid ? firestore : undefined,
                uid: effectiveCatalogueVendorId,
                businessDetails,
                publishedItems,
                importedGooglePhotos,
            }).catch(() => {
                // silent background sync
            });
        }, 450);
        return () => window.clearTimeout(timer);
    }, [firestore, user?.uid, effectiveCatalogueVendorId, businessDetails, publishedItems, importedGooglePhotos]);

    const handleQuickQrDownload = async (format: 'png' | 'pdf') => {
        setIsQrDownloadMenuOpen(false);
        setIsQuickDownloadingQr(format);
        try {
            await syncPublicLiveCatalogue({
                firestore: user?.uid ? firestore : undefined,
                uid: effectiveCatalogueVendorId,
                businessDetails,
                publishedItems,
                importedGooglePhotos,
            }).catch(() => {});
            const payload = {
                businessName: businessDetails.name || 'My Business',
                catalogueUrl: resolvedCatalogueUrls.catalogueUrl,
                displayHost: resolvedCatalogueUrls.displayUrlLabel,
                logoSrc: businessDetails.logo || dukaangoLogo,
                category: businessDetails.category,
            };
            if (format === 'png') {
                await downloadBrandedQrPng(payload);
            } else {
                await downloadBrandedQrPdf(payload);
            }
            toast({
                title: `QR Code ${format.toUpperCase()} Downloaded`,
                description: `Permanent QR linked to ${resolvedCatalogueUrls.catalogueUrl}`,
            });
        } catch {
            toast({
                variant: 'destructive',
                title: 'QR Download Failed',
                description: 'Could not generate QR file. Try again.',
            });
        } finally {
            setIsQuickDownloadingQr(null);
        }
    };

    const handleQuickCopyLink = async () => {
        const url = resolvedCatalogueUrls.catalogueUrl;
        // Copy immediately (preserves user gesture for clipboard API) & simultaneously sync live snapshot
        const syncPromise = syncPublicLiveCatalogue({
            firestore: user?.uid ? firestore : undefined,
            uid: effectiveCatalogueVendorId,
            businessDetails,
            publishedItems,
            importedGooglePhotos,
        }).catch(() => {});
        try {
            await navigator.clipboard.writeText(url);
        } catch {
            const ta = document.createElement('textarea');
            ta.value = url;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
        }
        await syncPromise;
        setCopiedHeaderLink(true);
        window.setTimeout(() => setCopiedHeaderLink(false), 2200);
        toast({
            title: 'Live Catalogue Link Copied!',
            description: url,
        });
    };

    const openShareStudio = (tab: ShareStudioTab) => {
        setIsQrDownloadMenuOpen(false);
        syncPublicLiveCatalogue({
            firestore: user?.uid ? firestore : undefined,
            uid: effectiveCatalogueVendorId,
            businessDetails,
            publishedItems,
            importedGooglePhotos,
        }).catch(() => {});
        setShareStudioTab(tab);
        setIsShareStudioOpen(true);
    };

    return (
        <div
            className="min-h-full font-sans transition-colors duration-500 overflow-x-hidden text-left relative flex flex-col"
            style={{ backgroundColor: theme.pageBg, color: theme.textPrimary }}
        >
            
            {/* TOP CATALOGUE BAR — CLIENT LOGO ON LEFT + 2 QR CODE ACTIONS BELOW LOGO + DESIGN STUDIO + 3D SHARE BUTTON */}
            <header
                className="text-white border-b-[3px] sticky top-0 z-[500] shadow-[0_10px_30px_rgba(0,0,0,0.45)] shrink-0"
                style={{ background: theme.headerBg, borderBottomColor: theme.accent }}
            >
                <div className="max-w-[1400px] mx-auto flex flex-wrap lg:flex-nowrap items-center justify-between px-3 sm:px-8 py-2.5 sm:py-3 gap-3">
                    {/* LEFT SIDE: CLIENT UPLOADED LOGO + TWO QR CODE OPTIONS BELOW LOGO */}
                    <div className="flex flex-col items-start gap-2 min-w-0 shrink-0">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div
                                title={businessDetails.name || 'Client Logo'}
                                className="h-11 sm:h-12 min-w-[44px] max-w-[170px] px-1.5 rounded-xl bg-white border-2 flex items-center justify-center overflow-hidden shrink-0"
                                style={{ borderColor: theme.accentLight, boxShadow: `0 4px 0 ${theme.accentDark}` }}
                            >
                                <img
                                    src={businessDetails.logo || dukaangoLogo}
                                    alt={businessDetails.name || 'Client Logo'}
                                    className="h-9 sm:h-10 w-auto max-w-[155px] object-contain"
                                />
                            </div>
                            <div className="hidden sm:flex flex-col text-left leading-tight min-w-0">
                                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                    Live Catalogue
                                </span>
                                <span className="text-[11px] font-mono font-bold text-amber-300 truncate max-w-[230px]">
                                    {resolvedCatalogueUrls.displayUrlLabel}
                                </span>
                            </div>
                        </div>

                        {/* TWO 3D QR CODE OPTIONS DIRECTLY BELOW CLIENT LOGO */}
                        <div className="flex flex-wrap items-center gap-1.5 relative">
                            <button
                                type="button"
                                onClick={() => openShareStudio('qr')}
                                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-gradient-to-b from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-[10px] sm:text-[11px] uppercase tracking-wide border border-amber-200 shadow-[0_3px_0_#92400E] active:translate-y-0.5 transition-all"
                            >
                                <QrCode className="w-3.5 h-3.5 shrink-0" />
                                <span>Scan QR – Open Catalogue</span>
                            </button>

                            <div className="relative">
                                <button
                                    type="button"
                                    disabled={Boolean(isQuickDownloadingQr)}
                                    onClick={() => setIsQrDownloadMenuOpen((prev) => !prev)}
                                    className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-gradient-to-b from-emerald-400 to-emerald-600 hover:from-emerald-300 hover:to-emerald-500 text-slate-950 font-black text-[10px] sm:text-[11px] uppercase tracking-wide border border-emerald-200 shadow-[0_3px_0_#065F46] active:translate-y-0.5 transition-all"
                                >
                                    {isQuickDownloadingQr ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                                    ) : (
                                        <Download className="w-3.5 h-3.5 shrink-0" />
                                    )}
                                    <span>Download QR Code</span>
                                    <ChevronDown className="w-3 h-3 shrink-0" />
                                </button>

                                {isQrDownloadMenuOpen && (
                                    <div className="absolute left-0 top-full mt-2 w-52 rounded-xl bg-[#0f172a] border-2 border-amber-500/80 shadow-2xl p-1.5 z-[600] space-y-1">
                                        <button
                                            type="button"
                                            onClick={() => void handleQuickQrDownload('png')}
                                            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-xs font-bold text-white hover:bg-emerald-500/20 hover:text-emerald-300 transition-colors"
                                        >
                                            <Download className="w-3.5 h-3.5 text-emerald-400" />
                                            Download QR (PNG)
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => void handleQuickQrDownload('pdf')}
                                            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-xs font-bold text-white hover:bg-amber-500/20 hover:text-amber-300 transition-colors"
                                        >
                                            <FileText className="w-3.5 h-3.5 text-amber-400" />
                                            Download QR Standee (PDF)
                                        </button>
                                        <div className="border-t border-white/10 my-1" />
                                        <button
                                            type="button"
                                            onClick={() => openShareStudio('domain')}
                                            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-xs font-bold text-sky-300 hover:bg-sky-500/20 transition-colors"
                                        >
                                            <Globe className="w-3.5 h-3.5 text-sky-400" />
                                            Custom Domain &amp; Thumbnail
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* CENTER SEARCH BAR */}
                    <div className="hidden lg:flex flex-1 max-w-md mx-4 relative">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                        <Input 
                            placeholder="Search products, services, catalogue..." 
                            className="h-10 bg-white/10 border border-white/15 rounded-full pl-11 text-xs font-semibold text-white placeholder:text-gray-400" 
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>

                    {/* RIGHT ACTIONS: DESIGN & THEME STUDIO + 3D SHARE CATALOGUE + CART + AVATAR */}
                    <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                        <button
                            type="button"
                            onClick={() => setIsThemeStudioOpen(true)}
                            title="Change Catalogue Design, Color Tone & Theme"
                            className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3 sm:px-4 rounded-xl font-black uppercase text-[10px] sm:text-xs border transition-all active:translate-y-0.5"
                            style={{
                                backgroundColor: theme.accent,
                                color: theme.onAccentText,
                                borderColor: theme.accentLight,
                                boxShadow: `0 4px 0 ${theme.accentDark}`,
                            }}
                        >
                            <Palette className="w-4 h-4 shrink-0" />
                            <span className="hidden sm:inline">Design &amp; Theme</span>
                            <span className="sm:hidden">Theme</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => void handleQuickCopyLink()}
                            title="Copy Live Catalogue Link"
                            className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3 sm:px-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-black uppercase text-[10px] sm:text-xs border border-white/25 transition-all active:translate-y-0.5"
                        >
                            {copiedHeaderLink ? (
                                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                            ) : (
                                <Copy className="w-4 h-4 text-amber-300 shrink-0" />
                            )}
                            <span className="hidden md:inline">{copiedHeaderLink ? 'Copied!' : 'Copy Link'}</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => openShareStudio('share')}
                            className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 sm:px-5 rounded-xl bg-gradient-to-b from-blue-500 to-blue-700 hover:from-blue-400 hover:to-blue-600 text-white font-black uppercase text-[11px] sm:text-xs border border-blue-300/60 shadow-[0_4px_0_#1E3A8A] active:translate-y-0.5 transition-all"
                        >
                            <Share2 className="w-4 h-4 shrink-0" />
                            <span>Share Catalogue</span>
                        </button>

                        <Button variant="ghost" size="icon" className="relative h-10 w-10 sm:h-11 sm:w-11 rounded-xl bg-white/5 border-2 border-white/15 hover:bg-white/10" onClick={() => setIsCartOpen(true)}>
                            <ShoppingCart className="w-5 h-5 sm:w-6 sm:h-6 text-[#FF8C00]" />
                            {cart.length > 0 && <span className="absolute -top-1 -right-1 h-5 w-5 bg-red-600 rounded-full text-[9px] font-black flex items-center justify-center border-2 border-[#161b22]">{cart.length}</span>}
                        </Button>
                        <div className="hidden sm:flex items-center">
                            <div className="h-10 w-10 rounded-full border-2 border-amber-400/50 bg-white/5 flex items-center justify-center overflow-hidden">
                                {user?.photoURL ? <Image src={user.photoURL} alt="U" width={40} height={40} className="object-cover" /> : <User className="w-5 h-5 text-gray-400" />}
                            </div>
                        </div>
                    </div>
                </div>
            </header>

            <div className="flex-1 w-full flex flex-col">
                <div className="w-full flex-1">
                    {/* 🔱 YOUTUBE-STYLE CHANNEL POSTER & DYNAMIC THEME IDENTITY STRIP 🔱 */}
                    <section
                        className="w-full border-b shadow-sm transition-colors duration-300"
                        style={{ backgroundColor: theme.surfaceBg, borderColor: theme.cardBorder }}
                    >
                        {/* SLIDING MULTI-POSTER COVER BANNER WITH DIRECT UPLOAD & MANAGER */}
                        <MultiPosterBanner onOpenSettings={() => setHomeScreen('Settings')} />

                        {/* POSTER FOOTER: ADAPTS TO SELECTED DESIGN TEMPLATE & COLOR TONE */}
                        <div
                            className="w-full px-3 sm:px-6 py-3 sm:py-4"
                            style={{ backgroundColor: theme.pageBg }}
                        >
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
                                {/* TOP RIBBON ACCENT BAR */}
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
                                        {/* LEFT / CENTER: CORNER CIRCULAR LOGO + BUSINESS NAME & DETAILS */}
                                        <div
                                            className={cn(
                                                'flex gap-4 sm:gap-6 min-w-0',
                                                theme.templateMeta.identityVariant === 'centered-editorial'
                                                    ? 'flex-col items-center text-center'
                                                    : 'flex-col sm:flex-row sm:items-start text-left'
                                            )}
                                        >
                                            {/* CORNER CIRCULAR LOGO OVERLAPPING POSTER CORNER */}
                                            <div
                                                className={cn(
                                                    'relative shrink-0 z-10 w-24 h-24 sm:w-32 sm:h-32 md:w-36 md:h-36',
                                                    theme.templateMeta.identityVariant === 'centered-editorial'
                                                        ? '-mt-16 sm:-mt-20'
                                                        : '-mt-14 sm:-mt-20'
                                                )}
                                            >
                                                <div
                                                    className="w-full h-full rounded-full border-4 bg-white shadow-2xl overflow-hidden"
                                                    style={{ borderColor: theme.accent }}
                                                >
                                                    <img
                                                        src={businessDetails.logo || dukaangoLogo}
                                                        alt={businessDetails.name || "Business Logo"}
                                                        className="w-full h-full object-cover"
                                                    />
                                                </div>
                                                {businessDetails.googlePlaceId && (
                                                    <span
                                                        title="Google Verified Business"
                                                        className="absolute bottom-1 right-1 w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-blue-600 text-white flex items-center justify-center border-2 border-white shadow-md"
                                                    >
                                                        <BadgeCheck className="w-4 h-4" />
                                                    </span>
                                                )}
                                            </div>

                                            {/* BUSINESS NAME & INFO IN POSTER FOOTER */}
                                            <div className="space-y-1.5 min-w-0">
                                                <div
                                                    className={cn(
                                                        'flex flex-wrap items-center gap-2.5',
                                                        theme.templateMeta.identityVariant === 'centered-editorial' && 'justify-center'
                                                    )}
                                                >
                                                    <h1
                                                        className={cn(
                                                            'text-2xl sm:text-4xl leading-tight',
                                                            theme.headingClass
                                                        )}
                                                        style={{ color: theme.textPrimary }}
                                                    >
                                                        {businessDetails.name || 'MY CATALOGUE'}
                                                    </h1>
                                                    {businessDetails.category && (
                                                        <span
                                                            className="font-bold uppercase text-[10px] px-2.5 py-1 rounded-md"
                                                            style={{
                                                                backgroundColor: theme.accent,
                                                                color: theme.onAccentText,
                                                            }}
                                                        >
                                                            {businessDetails.category}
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
                                                    {typeof businessDetails.googleRating === 'number' && (
                                                        <span className="inline-flex items-center gap-1 font-bold" style={{ color: theme.accent }}>
                                                            <Star className="w-4 h-4 fill-current" />
                                                            {businessDetails.googleRating}
                                                            <span className="font-normal opacity-80">
                                                                ({businessDetails.googleReviewCount || 0} Google Reviews)
                                                            </span>
                                                        </span>
                                                    )}
                                                    {businessDetails.address && (
                                                        <span className="inline-flex items-center gap-1.5 max-w-xl">
                                                            <MapPin className="w-3.5 h-3.5 text-red-500 shrink-0" />
                                                            <span className="truncate">{businessDetails.address}</span>
                                                        </span>
                                                    )}
                                                </div>

                                                {businessDetails.description && (
                                                    <p
                                                        className={cn(
                                                            'text-xs sm:text-sm max-w-2xl line-clamp-2 leading-relaxed pt-0.5 font-medium',
                                                            theme.templateMeta.identityVariant === 'centered-editorial' && 'mx-auto'
                                                        )}
                                                        style={{ color: theme.textSecondary }}
                                                    >
                                                        {businessDetails.description}
                                                    </p>
                                                )}
                                            </div>
                                        </div>

                                        {/* RIGHT COLUMN: BOLD WHATSAPP NUMBER ABOVE, BOOK APPOINTMENT MIDDLE, SOCIAL MEDIA ICONS BELOW */}
                                        {(() => {
                                            const rawWhatsapp = String(
                                                businessDetails.onlineRadar?.whatsappNumber ||
                                                businessDetails.socialLinks?.whatsapp ||
                                                businessDetails.phone ||
                                                ''
                                            ).trim();
                                            const whatsappDigits = rawWhatsapp.replace(/[^0-9]/g, '');
                                            const whatsappHref = whatsappDigits
                                                ? `https://wa.me/${whatsappDigits.length === 10 ? `91${whatsappDigits}` : whatsappDigits}`
                                                : '';

                                            const normalizeSafeUrl = (raw?: string) => {
                                                if (!raw || typeof raw !== 'string') return '';
                                                const trimmed = raw.trim();
                                                if (!trimmed) return '';
                                                try {
                                                    const parsed = new URL(
                                                        /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
                                                    );
                                                    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
                                                        return parsed.toString();
                                                    }
                                                } catch {
                                                    return '';
                                                }
                                                return '';
                                            };

                                            const fbUrl = normalizeSafeUrl(businessDetails.socialLinks?.facebook);
                                            const igUrl = normalizeSafeUrl(
                                                businessDetails.socialLinks?.instagram ||
                                                businessDetails.instagramShowcase?.profileUrl ||
                                                (businessDetails.instagramShowcase?.username
                                                    ? `https://instagram.com/${businessDetails.instagramShowcase.username.replace(/^@/, '')}`
                                                    : '')
                                            );
                                            const ytUrl = normalizeSafeUrl(
                                                businessDetails.socialLinks?.youtube ||
                                                businessDetails.cinematicPromos?.[0]?.youtubeUrl ||
                                                businessDetails.youtubeVideoUrl
                                            );
                                            const twUrl = normalizeSafeUrl(businessDetails.socialLinks?.twitter);
                                            const webUrl = normalizeSafeUrl(
                                                businessDetails.onlineRadar?.websiteUrl || businessDetails.website
                                            );

                                            const socialItems: Array<{
                                                key: string;
                                                label: string;
                                                href: string;
                                                bgClass: string;
                                                icon: React.ReactNode;
                                                alwaysShow?: boolean;
                                            }> = [
                                                {
                                                    key: 'facebook',
                                                    label: 'Facebook',
                                                    href: fbUrl,
                                                    bgClass: 'bg-[#1877F2] hover:bg-[#166FE5] text-white border-[#1155B5]',
                                                    icon: <Facebook className="w-4 h-4" />,
                                                    alwaysShow: true,
                                                },
                                                {
                                                    key: 'instagram',
                                                    label: 'Instagram',
                                                    href: igUrl,
                                                    bgClass: 'bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] hover:opacity-90 text-white border-[#B41E65]',
                                                    icon: <Instagram className="w-4 h-4" />,
                                                    alwaysShow: true,
                                                },
                                                {
                                                    key: 'youtube',
                                                    label: 'YouTube',
                                                    href: ytUrl,
                                                    bgClass: 'bg-[#FF0000] hover:bg-[#DC0000] text-white border-[#B30000]',
                                                    icon: <Youtube className="w-4 h-4" />,
                                                    alwaysShow: true,
                                                },
                                                {
                                                    key: 'whatsapp',
                                                    label: 'WhatsApp',
                                                    href: whatsappHref,
                                                    bgClass: 'bg-[#25D366] hover:bg-[#1EBE5D] text-white border-[#168A41]',
                                                    icon: <MessageCircle className="w-4 h-4" />,
                                                    alwaysShow: true,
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
                                                    href: webUrl,
                                                    bgClass: 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-800',
                                                    icon: <Globe className="w-4 h-4" />,
                                                },
                                            ].filter((item) => item.alwaysShow || Boolean(item.href));

                                            return (
                                                <div
                                                    className={cn(
                                                        'flex flex-col gap-2.5 shrink-0',
                                                        theme.templateMeta.identityVariant === 'centered-editorial'
                                                            ? 'items-center'
                                                            : 'items-start md:items-end'
                                                    )}
                                                >
                                                    {/* 1. BOLD WHATSAPP NUMBER ABOVE BOOK APPOINTMENT */}
                                                    {rawWhatsapp ? (
                                                        <a
                                                            href={whatsappHref || `tel:${rawWhatsapp}`}
                                                            target={whatsappHref ? '_blank' : undefined}
                                                            rel={whatsappHref ? 'noopener noreferrer' : undefined}
                                                            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-emerald-600/15 border-2 border-emerald-500/60 hover:bg-emerald-600/25 transition-colors"
                                                        >
                                                            <MessageCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                                                            <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-300">
                                                                WhatsApp:
                                                            </span>
                                                            <span
                                                                className="text-sm sm:text-base font-black tracking-wide"
                                                                style={{ color: theme.textPrimary }}
                                                            >
                                                                {rawWhatsapp}
                                                            </span>
                                                        </a>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            onClick={() => setHomeScreen('Settings')}
                                                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border text-xs font-black transition-colors"
                                                            style={{
                                                                borderColor: theme.accent,
                                                                color: theme.textPrimary,
                                                            }}
                                                        >
                                                            <MessageCircle className="w-3.5 h-3.5 text-emerald-500" />
                                                            Add WhatsApp Number
                                                        </button>
                                                    )}

                                                    {/* 2. BOOK APPOINTMENT & GOOGLE MAPS BUTTONS */}
                                                    <div
                                                        className={cn(
                                                            'flex flex-wrap items-center gap-2.5',
                                                            theme.templateMeta.identityVariant === 'centered-editorial' && 'justify-center'
                                                        )}
                                                    >
                                                        <Button
                                                            onClick={() => setHomeScreen('Appointments')}
                                                            className="h-11 px-6 font-black uppercase text-xs rounded-full shadow-md border-2 transition-all"
                                                            style={{
                                                                backgroundColor: theme.accent,
                                                                color: theme.onAccentText,
                                                                borderColor: theme.accentDark,
                                                            }}
                                                        >
                                                            Book Appointment
                                                        </Button>
                                                        {businessDetails.googleMapsUri && (
                                                            <a
                                                                href={businessDetails.googleMapsUri}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="inline-flex items-center gap-2 h-11 px-5 font-bold text-xs rounded-full border-2 transition-all shadow-sm"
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

                                                    {/* 3. SOCIAL MEDIA ICONS BELOW BOOK APPOINTMENT */}
                                                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                                        {socialItems.map((item) =>
                                                            item.href ? (
                                                                <a
                                                                    key={item.key}
                                                                    href={item.href}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    title={item.label}
                                                                    aria-label={item.label}
                                                                    className={cn(
                                                                        'h-9 w-9 rounded-xl border-2 flex items-center justify-center shadow-sm transition-transform hover:scale-110',
                                                                        item.bgClass
                                                                    )}
                                                                >
                                                                    {item.icon}
                                                                </a>
                                                            ) : (
                                                                <button
                                                                    key={item.key}
                                                                    type="button"
                                                                    onClick={() => setHomeScreen('Settings')}
                                                                    title={`Add ${item.label} link in Settings`}
                                                                    aria-label={`Add ${item.label} link`}
                                                                    className={cn(
                                                                        'h-9 w-9 rounded-xl border-2 flex items-center justify-center shadow-sm opacity-75 hover:opacity-100 transition-all hover:scale-105',
                                                                        item.bgClass
                                                                    )}
                                                                >
                                                                    {item.icon}
                                                                </button>
                                                            )
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })()}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* 🔱 COMPACT FRAMED DHAMAKA OFFER SLIDER BOX 🔱 */}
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
                                {/* TOP PATTI / RIBBON HEADER */}
                                <div
                                    className="px-3.5 sm:px-5 py-2.5 flex items-center justify-between gap-3 border-b"
                                    style={{
                                        background: theme.ribbonGradient,
                                        borderBottomColor: theme.accentDark,
                                    }}
                                >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <span className="w-7 h-7 rounded-lg bg-black/20 border border-white/30 flex items-center justify-center shrink-0 shadow-sm">
                                            <Flame className="w-4 h-4 text-[#FEF08A] fill-current" />
                                        </span>
                                        <div className="flex items-center gap-2 flex-wrap min-w-0">
                                            <h2 className="text-xs sm:text-base font-black italic uppercase tracking-wide text-white leading-none drop-shadow-sm truncate">
                                                धमाका ऑफर · DHAMAKA OFFERS
                                            </h2>
                                            <span className="px-2 py-0.5 rounded-md bg-black/30 border border-white/20 text-[#FEF08A] text-[10px] font-black uppercase tracking-wider shrink-0">
                                                {dhamakaItems.length} {dhamakaItems.length === 1 ? 'ITEM' : 'ITEMS'}
                                            </span>
                                        </div>
                                    </div>

                                    {dhamakaItems.length > 1 && (
                                        <div className="flex items-center gap-1.5 shrink-0">
                                            <button
                                                type="button"
                                                onClick={() => scrollDhamakaBy('left')}
                                                aria-label="Previous dhamaka offer"
                                                className="w-7 h-7 rounded-lg bg-white/20 hover:bg-white/30 border border-white/30 text-white flex items-center justify-center transition-colors"
                                            >
                                                <ChevronLeft className="w-4 h-4" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => scrollDhamakaBy('right')}
                                                aria-label="Next dhamaka offer"
                                                className="w-7 h-7 rounded-lg bg-white/20 hover:bg-white/30 border border-white/30 text-white flex items-center justify-center transition-colors"
                                            >
                                                <ChevronRight className="w-4 h-4" />
                                            </button>
                                        </div>
                                    )}
                                </div>

                                {/* COMPACT HORIZONTAL SLIDER INSIDE BOX */}
                                <div className="p-3 sm:p-4">
                                    <div
                                        ref={dhamakaSliderRef}
                                        className="flex items-stretch gap-3 overflow-x-auto scroll-smooth pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                                    >
                                        {dhamakaItems.map((item) => {
                                            const mrpNum = Number(item.mrp) || 0;
                                            const priceNum = Number(item.price) || 0;
                                            const discountPct =
                                                mrpNum > priceNum && priceNum > 0
                                                    ? Math.round(((mrpNum - priceNum) / mrpNum) * 100)
                                                    : 0;

                                            return (
                                                <div
                                                    key={item.id}
                                                    onClick={() => {
                                                        setActiveDetailItem(item);
                                                        setSelectedDetailImageIdx(0);
                                                        setSelectedVariantIdx(null);
                                                    }}
                                                    className="w-[168px] sm:w-[192px] shrink-0 rounded-xl border border-orange-300/90 dark:border-orange-500/40 bg-white dark:bg-[#161b22] overflow-hidden shadow-sm hover:shadow-md hover:border-orange-500 transition-all cursor-pointer group flex flex-col"
                                                >
                                                    <div className="relative h-[112px] sm:h-[126px] bg-slate-100 dark:bg-slate-900 flex items-center justify-center overflow-hidden">
                                                        {(item.images?.[0] || item.image) ? (
                                                            <img
                                                                src={item.images?.[0] || item.image}
                                                                alt={item.name}
                                                                className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-300"
                                                            />
                                                        ) : (
                                                            <Package className="w-9 h-9 text-slate-400" />
                                                        )}
                                                        <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-gradient-to-r from-orange-600 to-red-600 text-white text-[9px] font-black uppercase tracking-wider shadow">
                                                            {discountPct > 0 ? `${discountPct}% OFF` : 'DHAMAKA'}
                                                        </span>
                                                    </div>

                                                    <div className="p-2.5 flex-1 flex flex-col justify-between gap-2 text-left">
                                                        <h4 className="text-xs sm:text-[13px] font-extrabold text-slate-900 dark:text-white leading-tight line-clamp-1">
                                                            {item.name}
                                                        </h4>
                                                        <div className="flex items-center justify-between gap-1.5">
                                                            <div className="flex items-baseline gap-1 min-w-0">
                                                                <span className="text-sm sm:text-base font-black text-orange-600 dark:text-orange-400">
                                                                    ₹{item.price}
                                                                </span>
                                                                {mrpNum > priceNum && (
                                                                    <span className="text-[10px] font-semibold text-slate-400 line-through">
                                                                        ₹{mrpNum}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    addToCart(item);
                                                                }}
                                                                className="h-7 px-2.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-black uppercase text-[10px] shrink-0 shadow-sm"
                                                            >
                                                                + Add
                                                            </Button>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>

                                    {dhamakaItems.length > 1 && (
                                        <div className="flex items-center justify-center gap-1.5 pt-2">
                                            {dhamakaItems.map((_, i) => (
                                                <button
                                                    key={i}
                                                    type="button"
                                                    onClick={() => scrollDhamakaTo(i)}
                                                    aria-label={`Show dhamaka offer ${i + 1}`}
                                                    className={cn(
                                                        'h-1.5 rounded-full transition-all duration-300',
                                                        dhamakaIndex === i
                                                            ? 'w-6 bg-orange-600'
                                                            : 'w-1.5 bg-orange-200 dark:bg-white/20 hover:bg-orange-400'
                                                    )}
                                                />
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </section>
                    )}

                    {/* YOUTUBE PROMO VIDEO SLIDER (RIGHT BELOW DHAMAKA OFFERS) */}
                    {promoVideos.length > 0 && (
                        <PromoVideoSlider
                            videos={promoVideos}
                            businessName={businessDetails.name}
                            onManageVideos={() => setHomeScreen('Settings')}
                        />
                    )}

                    {/* 🔱 MAIN CATALOGUE AREA — DYNAMIC 6-DESIGN LAYOUT ENGINE 🔱 */}
                    <section className="max-w-[1400px] mx-auto px-4 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">

                        {/* TOP SEGMENTED CATEGORY BAR (FOR EDITORIAL, SMART RETAIL, MINIMAL LOOKBOOK — PLUS MOBILE ON ALL STYLES) */}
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
                                {categories.map((cat, i) => {
                                    const isActive = activeCategory === cat.name;
                                    return (
                                        <button
                                            key={i}
                                            type="button"
                                            onClick={() => setActiveCategory(cat.name)}
                                            className="px-4 py-2 rounded-full text-xs font-black uppercase whitespace-nowrap border-2 transition-all shrink-0 flex items-center gap-2"
                                            style={{
                                                backgroundColor: isActive ? theme.accent : theme.cardBg,
                                                color: isActive ? theme.onAccentText : theme.textPrimary,
                                                borderColor: isActive ? theme.accentDark : theme.cardBorder,
                                            }}
                                        >
                                            <span>{cat.name}</span>
                                            <span className="text-[10px] opacity-80">({cat.count})</span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}

                        {/* STICKY SIDEBAR CATEGORIES (FOR ROYAL SHOWROOM, NOIR STUDIO & PRO MENU LIST) */}
                        {theme.templateMeta.layoutMode !== 'top-tabs-grid' && (
                            <div className="hidden lg:block lg:col-span-3 space-y-8">
                                <Card
                                    className={cn(
                                        'overflow-hidden text-left h-fit sticky top-32',
                                        theme.cardRadiusClass,
                                        theme.cardFrameClass
                                    )}
                                    style={{
                                        backgroundColor: theme.surfaceBg,
                                        borderColor: theme.cardBorder,
                                    }}
                                >
                                    <div
                                        className="p-5 border-b flex items-center gap-3"
                                        style={{ borderColor: theme.cardBorder }}
                                    >
                                        <h3
                                            className={cn('text-lg flex items-center gap-2.5', theme.headingClass)}
                                            style={{ color: theme.textPrimary }}
                                        >
                                            <ShoppingBag className="w-5 h-5" style={{ color: theme.accent }} /> Categories
                                        </h3>
                                    </div>
                                    <ScrollArea className="max-h-[600px]">
                                        <div className="p-3 space-y-1">
                                            {categories.map((cat, i) => {
                                                const isActive = activeCategory === cat.name;
                                                return (
                                                    <div
                                                        key={i}
                                                        onClick={() => setActiveCategory(cat.name)}
                                                        className={cn(
                                                            'flex items-center justify-between p-3.5 rounded-xl cursor-pointer transition-all border-2',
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
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </ScrollArea>
                                </Card>
                            </div>
                        )}

                        {/* ITEMS SHOWCASE (ADAPTS TO 4-COL RETAIL, 3-COL PORTRAIT EDITORIAL, OR HORIZONTAL MENU LIST) */}
                        <div
                            className={cn(
                                'space-y-8 text-left',
                                theme.templateMeta.layoutMode === 'top-tabs-grid' ? 'lg:col-span-12' : 'lg:col-span-9'
                            )}
                        >
                            <div className="flex flex-wrap items-center justify-between gap-3 px-1">
                                <div className="space-y-1">
                                    <h3
                                        className={cn('text-2xl sm:text-4xl', theme.headingClass)}
                                        style={{ color: theme.textPrimary }}
                                    >
                                        {activeCategory}
                                    </h3>
                                    <p
                                        className="text-[10px] font-bold uppercase tracking-widest flex items-center gap-2"
                                        style={{ color: theme.textSecondary }}
                                    >
                                        <span>{filteredItems.length} Items Synchronized</span>
                                        <span>•</span>
                                        <span style={{ color: theme.accent }}>{theme.templateMeta.name}</span>
                                    </p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setIsThemeStudioOpen(true)}
                                        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border text-[11px] font-bold transition-opacity hover:opacity-85"
                                        style={{
                                            backgroundColor: theme.cardBg,
                                            borderColor: theme.cardBorder,
                                            color: theme.textPrimary,
                                        }}
                                    >
                                        <Palette className="w-3.5 h-3.5" style={{ color: theme.accent }} />
                                        Switch Style
                                    </button>
                                    {selectedItems.length > 0 && (
                                        <Button
                                            onClick={handleBulkAddToCart}
                                            className="h-10 px-5 font-black uppercase text-xs rounded-xl shadow-lg"
                                            style={{
                                                backgroundColor: theme.accent,
                                                color: theme.onAccentText,
                                            }}
                                        >
                                            Add {selectedItems.length} to Cart
                                        </Button>
                                    )}
                                </div>
                            </div>

                            <div className={cn('grid', theme.gridColsClass)}>
                                {isLoading ? (
                                    Array(8).fill(0).map((_, i) => (
                                        <div key={i} className="aspect-square bg-black/10 rounded-2xl animate-pulse" />
                                    ))
                                ) : filteredItems.length > 0 ? (
                                    filteredItems.map((item) => {
                                        const numericPrice = Number(item.price) || 0;
                                        const numericMrp = Number(item.mrp) || 0;
                                        const discountPct =
                                            numericMrp > numericPrice && numericPrice > 0
                                                ? Math.round(((numericMrp - numericPrice) / numericMrp) * 100)
                                                : 0;
                                        const isBookable = Boolean(
                                            item.bookingEnabled ||
                                            item.type === 'Service' ||
                                            item.type === 'Appointment' ||
                                            item.type === 'Product + Service' ||
                                            item.type === 'Booking'
                                        );
                                        const isListLayout = theme.templateMeta.layoutMode === 'sidebar-list';
                                        const isPortrait = theme.templateMeta.imageAspect === 'portrait';

                                        if (isListLayout) {
                                            return (
                                                <Card
                                                    key={item.id}
                                                    className={cn(
                                                        'overflow-hidden group transition-all flex flex-row relative',
                                                        theme.cardRadiusClass,
                                                        theme.cardFrameClass
                                                    )}
                                                    style={{
                                                        backgroundColor: theme.cardBg,
                                                        borderColor: theme.cardBorder,
                                                    }}
                                                >
                                                    <div
                                                        className="relative w-28 sm:w-36 shrink-0 bg-slate-100 dark:bg-slate-900 cursor-pointer flex items-center justify-center overflow-hidden"
                                                        onClick={() => openItemDetails(item)}
                                                    >
                                                        {(item.images?.[0] || item.image) ? (
                                                            <img
                                                                src={item.images?.[0] || item.image}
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
                                                            onClick={() => openItemDetails(item)}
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
                                                            <h4
                                                                className="text-sm sm:text-base font-black leading-snug line-clamp-1"
                                                                style={{ color: theme.textPrimary }}
                                                            >
                                                                {item.name}
                                                            </h4>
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
                                                                    onClick={() => handlePurchaseOrBook(item, { asBooking: false, openCart: true })}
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
                                                                    onClick={() => handlePurchaseOrBook(item, { asBooking: true, openCart: true })}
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
                                                    'overflow-hidden group transition-all flex flex-col h-full relative',
                                                    theme.cardRadiusClass,
                                                    theme.cardFrameClass
                                                )}
                                                style={{
                                                    backgroundColor: theme.cardBg,
                                                    borderColor: theme.cardBorder,
                                                }}
                                            >
                                                <div className="absolute top-3 left-3 z-20" onClick={(e) => e.stopPropagation()}>
                                                    <Checkbox
                                                        checked={!!selectedItems.find(i => i.id === item.id)}
                                                        onCheckedChange={() => toggleSelection(item)}
                                                        className="w-5 h-5 border-2 border-white bg-black/30 data-[state=checked]:bg-blue-600 shadow-xl"
                                                    />
                                                </div>
                                                <div
                                                    className={cn(
                                                        'relative overflow-hidden bg-slate-100 dark:bg-slate-900 cursor-pointer flex items-center justify-center',
                                                        isPortrait ? 'aspect-[4/5]' : 'aspect-square'
                                                    )}
                                                    onClick={() => openItemDetails(item)}
                                                >
                                                    {(item.images?.[0] || item.image) ? (
                                                        <img src={item.images?.[0] || item.image} alt={item.name} className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-500" />
                                                    ) : (
                                                        <Package className="w-12 h-12 text-gray-400" />
                                                    )}
                                                    {discountPct > 0 && (
                                                        <Badge className="absolute top-3 right-3 bg-emerald-600 text-white border border-white/60 text-[9px] font-black px-2 py-0.5 shadow-md">
                                                            {discountPct}% OFF
                                                        </Badge>
                                                    )}
                                                    {!discountPct && item.isDhamakaOffer && (
                                                        <div className="absolute top-3 right-3 flex items-center justify-center w-8 h-8 bg-[#FFCC33] rounded-full border-2 border-black shadow-lg">
                                                            <Flame className="w-4 h-4 text-black fill-current" />
                                                        </div>
                                                    )}
                                                    <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-1">
                                                        <Badge className="bg-black/75 text-white border-none text-[8px] font-black uppercase px-2 py-0.5 backdrop-blur-sm">
                                                            {item.type || 'Product'}
                                                        </Badge>
                                                        {item.status && item.status !== 'PUBLISHED' && (
                                                            <Badge className="bg-yellow-500 text-black border-none text-[8px] font-black px-2 py-0.5">
                                                                {item.status}
                                                            </Badge>
                                                        )}
                                                    </div>
                                                </div>
                                                <CardContent className="p-4 flex-1 flex flex-col justify-between gap-3">
                                                    <div
                                                        className="space-y-1.5 text-left overflow-hidden cursor-pointer"
                                                        onClick={() => openItemDetails(item)}
                                                    >
                                                        <p
                                                            className="text-[9px] font-extrabold uppercase tracking-wider truncate"
                                                            style={{ color: theme.accent }}
                                                        >
                                                            {item.category || 'General'}
                                                        </p>
                                                        <h4
                                                            className={cn(
                                                                'text-xs sm:text-sm leading-snug line-clamp-2',
                                                                theme.templateMeta.id === 'editorial-luxury' || theme.templateMeta.id === 'minimal-gallery'
                                                                    ? 'font-serif font-bold text-sm sm:text-base'
                                                                    : 'font-black uppercase'
                                                            )}
                                                            style={{ color: theme.textPrimary }}
                                                        >
                                                            {item.name}
                                                        </h4>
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
                                                                className="text-lg sm:text-xl font-black"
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
                                                                <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                                                    {item.stock}
                                                                </span>
                                                            )}
                                                            {item.duration && isBookable && (
                                                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-600 dark:text-sky-400">
                                                                    <Clock className="w-2.5 h-2.5" /> {item.duration}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <div className="space-y-1.5 pt-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => openItemDetails(item)}
                                                            className="w-full text-[10px] font-extrabold hover:underline flex items-center justify-center gap-1"
                                                            style={{ color: theme.accent }}
                                                        >
                                                            <Eye className="w-3 h-3" /> View Full Details
                                                        </button>
                                                        <div className="grid grid-cols-2 gap-1.5">
                                                            <Button
                                                                type="button"
                                                                onClick={() => handlePurchaseOrBook(item, { asBooking: false, openCart: true })}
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
                                                                onClick={() => handlePurchaseOrBook(item, { asBooking: true, openCart: true })}
                                                                className="h-9 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase text-[9px] rounded-xl shadow-md px-2"
                                                            >
                                                                <Calendar className="w-3 h-3 mr-1 shrink-0" /> Book
                                                            </Button>
                                                        </div>
                                                    </div>
                                                </CardContent>
                                            </Card>
                                        );
                                    })
                                ) : (
                                    <div
                                        className="col-span-full py-16 px-6 text-center border-2 border-dashed rounded-3xl flex flex-col items-center gap-4"
                                        style={{
                                            backgroundColor: theme.surfaceBg,
                                            borderColor: theme.cardBorder,
                                        }}
                                    >
                                        <div
                                            className="p-5 rounded-full"
                                            style={{ backgroundColor: `${theme.accent}20`, color: theme.accent }}
                                        >
                                            <Package className="w-10 h-10" />
                                        </div>
                                        <div className="space-y-1">
                                            <h4
                                                className="text-lg sm:text-xl font-black uppercase"
                                                style={{ color: theme.textPrimary }}
                                            >
                                                No Products Added Yet
                                            </h4>
                                            <p
                                                className="text-xs sm:text-sm max-w-md mx-auto"
                                                style={{ color: theme.textSecondary }}
                                            >
                                                Add your real products or services in the Catalog manager, or import your Google Business photos from Settings.
                                            </p>
                                        </div>
                                        <div className="flex flex-wrap justify-center gap-3 pt-1">
                                            <Button
                                                type="button"
                                                onClick={() => setHomeScreen('Catalog')}
                                                className="font-bold text-xs rounded-xl px-5 h-10"
                                                style={{
                                                    backgroundColor: theme.accent,
                                                    color: theme.onAccentText,
                                                }}
                                            >
                                                <PlusCircle className="w-4 h-4 mr-2" /> Add Products / Services
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                onClick={() => setHomeScreen('Settings')}
                                                className="border-2 font-bold text-xs rounded-xl px-5 h-10"
                                                style={{
                                                    borderColor: theme.cardBorder,
                                                    color: theme.textPrimary,
                                                }}
                                            >
                                                Import from Google Business
                                            </Button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </section>

                    {/* INSTAGRAM REELS & VIDEOS SHOWCASE (2 LINES: LATEST 10 + TOP 10 MOST VIEWED) */}
                    <InstagramVideosShowcase location="liveShop" />

                    {/* 🔱 IMPORTED GOOGLE MY BUSINESS ITEMS SHOWCASE (RIGHT ABOVE GOOGLE MAP) 🔱 */}
                    {importedGooglePhotos.length > 0 && (
                        <section className="max-w-[1400px] mx-auto px-4 sm:px-8 pt-10 pb-4 space-y-6">
                            <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-black/10 pb-4">
                                <div className="space-y-1 text-left">
                                    <div className="flex items-center gap-2">
                                        <Badge className="bg-emerald-600 text-white font-black uppercase text-[10px] px-3 py-0.5 rounded-md">
                                            Google My Business Verified
                                        </Badge>
                                        <span className="text-xs font-bold text-gray-500">
                                            {importedGooglePhotos.length} Imported Item{importedGooglePhotos.length > 1 ? 's' : ''}
                                        </span>
                                    </div>
                                    <h2 className="text-2xl sm:text-4xl font-black italic uppercase tracking-tight text-foreground flex items-center gap-2.5">
                                        <ImageIcon className="w-7 h-7 text-blue-600" /> Google Imported Items &amp; Gallery
                                    </h2>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <Button
                                        type="button"
                                        onClick={() => setHomeScreen('Catalog')}
                                        className="h-10 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-black uppercase text-[11px]"
                                    >
                                        Edit Price &amp; Details in Catalog Manage
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setHomeScreen('Settings')}
                                        className="h-10 px-4 border-2 border-black rounded-xl font-black uppercase text-[11px]"
                                    >
                                        Manage Google Photos
                                    </Button>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                                {importedGooglePhotos.map((photo: any, idx: number) => {
                                    const discountPct =
                                        photo.price && photo.mrp && photo.mrp > photo.price
                                            ? Math.round(((photo.mrp - photo.price) / photo.mrp) * 100)
                                            : 0;

                                    return (
                                        <Card
                                            key={photo.id || idx}
                                            className="bg-white dark:bg-[#161b22] border-2 border-black rounded-2xl overflow-hidden shadow-lg group hover:border-blue-600 transition-all flex flex-col justify-between"
                                        >
                                            <div>
                                                <div
                                                    onClick={() => setLightboxPhoto(photo)}
                                                    className="relative aspect-[4/3] w-full bg-slate-900 overflow-hidden cursor-pointer"
                                                >
                                                    <img
                                                        src={photo.uri}
                                                        alt={photo.title || `${businessDetails.name} photo ${idx + 1}`}
                                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                                    />
                                                    {discountPct > 0 && (
                                                        <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold font-mono">
                                                            {discountPct}% OFF
                                                        </span>
                                                    )}
                                                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors flex items-center justify-center">
                                                        <span className="opacity-0 group-hover:opacity-100 transition-opacity px-3 py-1.5 rounded-full bg-black/75 text-white text-[10px] font-black uppercase flex items-center gap-1.5">
                                                            <Eye className="w-3.5 h-3.5" /> View Full
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="p-3.5 space-y-1.5 text-left">
                                                    {photo.category && (
                                                        <p className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 truncate">
                                                            {photo.category}{photo.type ? ` · ${photo.type}` : ''}
                                                        </p>
                                                    )}
                                                    <p className="text-sm font-black text-foreground line-clamp-1">
                                                        {photo.title || `${businessDetails.name} #${idx + 1}`}
                                                    </p>
                                                    {photo.description && (
                                                        <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2 leading-snug">
                                                            {photo.description}
                                                        </p>
                                                    )}

                                                    {photo.price ? (
                                                        <div className="flex items-baseline gap-2 pt-1">
                                                            <span className="text-lg font-black text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
                                                                ₹{photo.price.toLocaleString()}
                                                            </span>
                                                            {photo.mrp && photo.mrp > photo.price && (
                                                                <span className="text-xs text-gray-400 line-through font-mono tabular-nums">
                                                                    ₹{photo.mrp.toLocaleString()}
                                                                </span>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        photo.attribution?.displayName && (
                                                            <p className="text-[10px] text-gray-500 truncate">
                                                                Photo:{' '}
                                                                {photo.attribution.uri ? (
                                                                    <a
                                                                        href={photo.attribution.uri}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        className="underline hover:text-blue-600"
                                                                    >
                                                                        {photo.attribution.displayName}
                                                                    </a>
                                                                ) : (
                                                                    photo.attribution.displayName
                                                                )}
                                                            </p>
                                                        )
                                                    )}
                                                </div>
                                            </div>

                                            <div className="px-3.5 pb-3.5 pt-1">
                                                {photo.price ? (
                                                    <Button
                                                        type="button"
                                                        onClick={() =>
                                                            addToCart({
                                                                id: photo.catalogItemId || photo.id,
                                                                name: photo.title,
                                                                price: photo.price,
                                                                images: [photo.uri],
                                                                category: photo.category || 'General',
                                                            })
                                                        }
                                                        className="w-full h-9 rounded-xl bg-slate-900 hover:bg-blue-600 dark:bg-white dark:text-slate-950 dark:hover:bg-blue-600 dark:hover:text-white text-white font-bold text-xs transition-colors"
                                                    >
                                                        Add to Cart
                                                    </Button>
                                                ) : (
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        onClick={() => setHomeScreen('Catalog')}
                                                        className="w-full h-9 rounded-xl border-slate-300 dark:border-white/15 text-xs font-semibold"
                                                    >
                                                        Set Price in Catalog Manage
                                                    </Button>
                                                )}
                                            </div>
                                        </Card>
                                    );
                                })}
                            </div>
                        </section>
                    )}

                    {/* 🔱 MY CATALOGUE FOOTER — LARGE FULL-WIDTH GOOGLE MAP ON TOP, ADDRESS & RATING BELOW, LEGAL POLICY STRIP AT BOTTOM 🔱 */}
                    <footer className="bg-[#0d1117] text-white border-t-[6px] border-black mt-10">
                        <div className="max-w-[1400px] mx-auto px-4 sm:px-10 pt-10 sm:pt-14 pb-10 space-y-10">
                            {/* 1. LARGE FULL-WIDTH GOOGLE BUSINESS MAP */}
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
                                                {businessDetails.name || 'Our Business Location'}
                                                {businessDetails.city ? ` • ${businessDetails.city}` : ''}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {businessDetails.googlePlaceId && (
                                            <Badge className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 text-[10px] font-black uppercase px-3 py-1">
                                                Google Verified Location ✓
                                            </Badge>
                                        )}
                                    </div>
                                </div>

                                {hasGoogleLocation ? (
                                    <GoogleBusinessMap
                                        lat={businessDetails.latitude as number}
                                        lng={businessDetails.longitude as number}
                                        businessName={businessDetails.name || 'Business Location'}
                                        address={businessDetails.address}
                                        googleMapsUri={businessDetails.googleMapsUri}
                                        directionsUri={businessDetails.googleDirectionsUri}
                                        mapHeightClassName="h-[340px] sm:h-[420px] lg:h-[480px]"
                                        darkFooter
                                    />
                                ) : (
                                    <div className="p-10 sm:p-14 rounded-2xl bg-white/5 border-2 border-dashed border-white/15 text-center space-y-4">
                                        <MapPin className="w-12 h-12 text-blue-400 mx-auto" />
                                        <div className="space-y-1.5">
                                            <h4 className="text-base sm:text-lg font-black uppercase text-white">
                                                Google Business Map Not Linked Yet
                                            </h4>
                                            <p className="text-xs sm:text-sm text-gray-400 max-w-md mx-auto">
                                                Import your Google My Business profile from Settings to display your large live Google Map, verified address, photos, and star ratings right here.
                                            </p>
                                        </div>
                                        <Button
                                            type="button"
                                            onClick={() => setHomeScreen('Settings')}
                                            className="bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-xs rounded-xl h-11 px-6"
                                        >
                                            Import From Google Now
                                        </Button>
                                    </div>
                                )}
                            </div>

                            {/* 2. BELOW THE MAP: ADDRESS, RATING, CONTACT, HOURS & REVIEWS */}
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start pt-2 border-t border-white/10">
                                {/* LEFT CARD: BUSINESS IDENTITY, FULL ADDRESS, PHONE & WEBSITE */}
                                <div className="lg:col-span-5 p-6 rounded-2xl bg-white/[0.04] border border-white/10 space-y-6 text-left">
                                    <div className="flex items-center gap-4">
                                        <div className="w-16 h-16 rounded-full bg-white p-1 border-2 border-white/25 shadow-xl overflow-hidden shrink-0">
                                            <img
                                                src={businessDetails.logo || dukaangoLogo}
                                                alt={businessDetails.name || 'Business Logo'}
                                                className="w-full h-full object-cover rounded-full"
                                            />
                                        </div>
                                        <div className="min-w-0">
                                            <h3 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-white truncate">
                                                {businessDetails.name || 'My Business'}
                                            </h3>
                                            {businessDetails.category && (
                                                <p className="text-xs font-bold uppercase tracking-widest text-sky-400 mt-1 truncate">
                                                    {businessDetails.category}
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    {/* FULL ADDRESS */}
                                    <div className="flex items-start gap-3 p-4 rounded-xl bg-black/30 border border-white/10">
                                        <MapPin className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                                        <div className="min-w-0">
                                            <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                                                Business Address
                                            </p>
                                            <p className="text-sm font-semibold text-white leading-relaxed mt-1">
                                                {businessDetails.address || 'Address not imported yet'}
                                            </p>
                                            {(businessDetails.city || businessDetails.state || businessDetails.pincode) && (
                                                <div className="flex flex-wrap gap-1.5 mt-2.5">
                                                    {businessDetails.city && (
                                                        <span className="px-2.5 py-0.5 rounded-md bg-white/10 text-[11px] font-bold text-gray-200">
                                                            {businessDetails.city}
                                                        </span>
                                                    )}
                                                    {businessDetails.state && (
                                                        <span className="px-2.5 py-0.5 rounded-md bg-white/10 text-[11px] font-bold text-gray-200">
                                                            {businessDetails.state}
                                                        </span>
                                                    )}
                                                    {businessDetails.pincode && (
                                                        <span className="px-2.5 py-0.5 rounded-md bg-white/10 text-[11px] font-bold text-gray-200">
                                                            PIN: {businessDetails.pincode}
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* PHONE & WEBSITE */}
                                    {(businessDetails.phone || businessDetails.website) && (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            {businessDetails.phone && (
                                                <a
                                                    href={`tel:${businessDetails.phone}`}
                                                    className="flex items-center gap-2.5 p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-colors"
                                                >
                                                    <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
                                                    <span className="text-xs font-bold text-white truncate">{businessDetails.phone}</span>
                                                </a>
                                            )}
                                            {businessDetails.website && (
                                                <a
                                                    href={businessDetails.website}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="flex items-center gap-2.5 p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-colors"
                                                >
                                                    <Globe className="w-4 h-4 text-sky-400 shrink-0" />
                                                    <span className="text-xs font-bold text-sky-300 truncate">{businessDetails.website}</span>
                                                </a>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* RIGHT CARD: GOOGLE STAR RATING, CUSTOMER REVIEWS & OPENING HOURS */}
                                <div className="lg:col-span-7 space-y-5 text-left">
                                    {/* GOOGLE RATING SUMMARY */}
                                    <div className="p-5 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-wrap items-center justify-between gap-4">
                                        <div className="flex items-center gap-4">
                                            <div className="px-4 py-2.5 rounded-2xl bg-yellow-500/15 border border-yellow-500/30 flex items-center gap-2">
                                                <Star className="w-6 h-6 text-yellow-400 fill-current" />
                                                <span className="text-2xl sm:text-3xl font-black text-yellow-400">
                                                    {typeof businessDetails.googleRating === 'number'
                                                        ? businessDetails.googleRating.toFixed(1)
                                                        : '—'}
                                                </span>
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                                                    Google Customer Rating
                                                </p>
                                                <div className="flex items-center gap-1 text-yellow-400 mt-1">
                                                    {[1, 2, 3, 4, 5].map((starIdx) => (
                                                        <Star
                                                            key={starIdx}
                                                            className={cn(
                                                                'w-4 h-4',
                                                                typeof businessDetails.googleRating === 'number' &&
                                                                    starIdx <= Math.round(businessDetails.googleRating)
                                                                    ? 'fill-current text-yellow-400'
                                                                    : 'text-gray-600'
                                                            )}
                                                        />
                                                    ))}
                                                </div>
                                                <p className="text-xs font-semibold text-gray-300 mt-1">
                                                    {typeof businessDetails.googleRating === 'number'
                                                        ? `${businessDetails.googleReviewCount || 0} Verified Google Reviews`
                                                        : 'Import Google Business Profile to show live rating'}
                                                </p>
                                            </div>
                                        </div>
                                        {businessDetails.googleMapsUri && (
                                            <a
                                                href={businessDetails.googleMapsUri}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black uppercase tracking-wider transition-colors shadow"
                                            >
                                                <ExternalLink className="w-3.5 h-3.5" /> View on Google
                                            </a>
                                        )}
                                    </div>

                                    {/* RECENT GOOGLE REVIEWS */}
                                    {Array.isArray(businessDetails.googleReviews) &&
                                        businessDetails.googleReviews.length > 0 && (
                                            <div className="p-5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-3">
                                                <p className="text-[10px] font-black uppercase tracking-widest text-yellow-400 flex items-center gap-1.5">
                                                    <MessageSquare className="w-3.5 h-3.5" /> Customer Reviews from Google
                                                </p>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                    {businessDetails.googleReviews.slice(0, 2).map((rev, idx) => (
                                                        <div
                                                            key={idx}
                                                            className="p-3.5 rounded-xl bg-black/30 border border-white/10 space-y-1.5"
                                                        >
                                                            <div className="flex items-center justify-between gap-2 text-xs">
                                                                <span className="font-bold text-white truncate">{rev.author}</span>
                                                                <span className="text-yellow-400 font-black shrink-0">{rev.rating} ★</span>
                                                            </div>
                                                            {rev.text && (
                                                                <p className="text-xs text-gray-300 line-clamp-3 leading-relaxed">
                                                                    {rev.text}
                                                                </p>
                                                            )}
                                                            {rev.relativeTime && (
                                                                <p className="text-[10px] text-gray-500">{rev.relativeTime}</p>
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                    {/* OPENING HOURS */}
                                    {Array.isArray(businessDetails.googleOpeningHoursText) &&
                                        businessDetails.googleOpeningHoursText.length > 0 && (
                                            <div className="p-5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2.5">
                                                <p className="text-[10px] font-black uppercase tracking-widest text-orange-400 flex items-center gap-1.5">
                                                    <Clock className="w-3.5 h-3.5" /> Business Hours
                                                </p>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-gray-300">
                                                    {businessDetails.googleOpeningHoursText.map((line, i) => (
                                                        <p key={i}>{line}</p>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                </div>
                            </div>
                        </div>

                        {/* 3. VERY BOTTOM LEGAL POLICY STRIP (TERMS & CONDITIONS | PRIVACY POLICY | RETURN POLICY) */}
                        <div className="bg-black/70 border-t border-white/15">
                            <div className="max-w-[1400px] mx-auto px-4 sm:px-10 py-5 flex flex-col md:flex-row items-center justify-between gap-4">
                                <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 sm:gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setActivePolicyModal('termsAndConditions')}
                                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-xs font-bold text-gray-200 hover:text-white transition-colors"
                                    >
                                        <FileText className="w-3.5 h-3.5 text-sky-400" />
                                        Terms &amp; Conditions
                                        <span
                                            className={cn(
                                                'w-2 h-2 rounded-full',
                                                businessDetails.policies?.termsAndConditions
                                                    ? 'bg-emerald-400'
                                                    : 'bg-gray-600'
                                            )}
                                        />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setActivePolicyModal('privacyPolicy')}
                                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-xs font-bold text-gray-200 hover:text-white transition-colors"
                                    >
                                        <Shield className="w-3.5 h-3.5 text-emerald-400" />
                                        Privacy Policy
                                        <span
                                            className={cn(
                                                'w-2 h-2 rounded-full',
                                                businessDetails.policies?.privacyPolicy
                                                    ? 'bg-emerald-400'
                                                    : 'bg-gray-600'
                                            )}
                                        />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setActivePolicyModal('returnPolicy')}
                                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-xs font-bold text-gray-200 hover:text-white transition-colors"
                                    >
                                        <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                                        Return Policy
                                        <span
                                            className={cn(
                                                'w-2 h-2 rounded-full',
                                                businessDetails.policies?.returnPolicy
                                                    ? 'bg-emerald-400'
                                                    : 'bg-gray-600'
                                            )}
                                        />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={openPolicyEditor}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs font-black uppercase tracking-wider text-white transition-colors shadow"
                                    >
                                        <Edit3 className="w-3.5 h-3.5" /> Add / Edit Policies
                                    </button>
                                </div>

                                <div className="text-center md:text-right text-[11px] text-gray-400 space-y-0.5">
                                    <p className="font-semibold text-gray-300">
                                        © {new Date().getFullYear()} {businessDetails.name || 'Digital My Business'}
                                    </p>
                                    <p className="text-[10px] font-bold text-sky-400">
                                        Powered by Digital My Business
                                    </p>
                                    <p className="text-[10px] text-gray-500">
                                        Location &amp; Ratings Powered by Google Maps Platform
                                    </p>
                                </div>
                            </div>
                        </div>
                    </footer>
                </div>
            </div>

            {/* POLICY READER MODAL (DISPLAYS VENDOR'S TERMS, PRIVACY, OR RETURN POLICY) */}
            <Dialog open={!!activePolicyModal} onOpenChange={(open) => !open && setActivePolicyModal(null)}>
                <DialogContent className="max-w-2xl bg-[#0d1117] border-2 border-white/15 text-white rounded-3xl p-6">
                    <DialogHeader>
                        <DialogTitle className="text-xl font-black uppercase flex items-center gap-2">
                            {activePolicyModal === 'termsAndConditions' && <FileText className="w-5 h-5 text-sky-400" />}
                            {activePolicyModal === 'privacyPolicy' && <Shield className="w-5 h-5 text-emerald-400" />}
                            {activePolicyModal === 'returnPolicy' && <RotateCcw className="w-5 h-5 text-amber-400" />}
                            {activePolicyModal ? POLICY_META[activePolicyModal].title : ''}
                        </DialogTitle>
                        <UIDialogDescription className="text-xs text-gray-400">
                            {businessDetails.name || 'Business'} — Official Store Policy
                        </UIDialogDescription>
                    </DialogHeader>

                    <div className="max-h-[55vh] overflow-y-auto py-3">
                        {activePolicyModal && businessDetails.policies?.[activePolicyModal] ? (
                            <div className="p-4 rounded-2xl bg-white/5 border border-white/10 text-sm text-gray-200 whitespace-pre-wrap leading-relaxed">
                                {businessDetails.policies[activePolicyModal]}
                            </div>
                        ) : (
                            <div className="p-8 rounded-2xl bg-white/5 border border-dashed border-white/15 text-center space-y-3">
                                <p className="text-sm font-semibold text-gray-300">
                                    No {activePolicyModal ? POLICY_META[activePolicyModal].title : 'policy'} added yet.
                                </p>
                                <p className="text-xs text-gray-400">
                                    Click below to add your business policy so customers can read it from the footer strip.
                                </p>
                            </div>
                        )}
                    </div>

                    <DialogFooter className="flex flex-wrap items-center justify-between gap-2 pt-2">
                        <Button
                            type="button"
                            onClick={() => {
                                setActivePolicyModal(null);
                                openPolicyEditor();
                            }}
                            className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl"
                        >
                            <Edit3 className="w-3.5 h-3.5 mr-1.5" /> Add / Edit Policies
                        </Button>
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

            {/* VENDOR POLICY EDITOR MODAL */}
            <Dialog open={isEditingPolicies} onOpenChange={setIsEditingPolicies}>
                <DialogContent className="max-w-2xl bg-[#0d1117] border-2 border-white/15 text-white rounded-3xl p-6">
                    <DialogHeader>
                        <DialogTitle className="text-xl font-black uppercase flex items-center gap-2">
                            <Edit3 className="w-5 h-5 text-blue-400" /> Manage Footer Legal Policies
                        </DialogTitle>
                        <UIDialogDescription className="text-xs text-gray-400">
                            Add your Terms &amp; Conditions, Privacy Policy, and Return Policy. Customers can view them directly from the My Catalogue footer strip.
                        </UIDialogDescription>
                    </DialogHeader>

                    <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1 py-2">
                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                                <FileText className="w-3.5 h-3.5" /> Terms &amp; Conditions
                            </Label>
                            <Textarea
                                value={policyDraft.termsAndConditions}
                                onChange={(e) =>
                                    setPolicyDraft((prev) => ({ ...prev, termsAndConditions: e.target.value }))
                                }
                                placeholder={POLICY_META.termsAndConditions.placeholder}
                                className="min-h-[95px] bg-white/5 border-white/15 text-white placeholder:text-gray-500 rounded-xl text-sm"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                                <Shield className="w-3.5 h-3.5" /> Privacy Policy
                            </Label>
                            <Textarea
                                value={policyDraft.privacyPolicy}
                                onChange={(e) =>
                                    setPolicyDraft((prev) => ({ ...prev, privacyPolicy: e.target.value }))
                                }
                                placeholder={POLICY_META.privacyPolicy.placeholder}
                                className="min-h-[95px] bg-white/5 border-white/15 text-white placeholder:text-gray-500 rounded-xl text-sm"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                                <RotateCcw className="w-3.5 h-3.5" /> Return &amp; Refund Policy
                            </Label>
                            <Textarea
                                value={policyDraft.returnPolicy}
                                onChange={(e) =>
                                    setPolicyDraft((prev) => ({ ...prev, returnPolicy: e.target.value }))
                                }
                                placeholder={POLICY_META.returnPolicy.placeholder}
                                className="min-h-[95px] bg-white/5 border-white/15 text-white placeholder:text-gray-500 rounded-xl text-sm"
                            />
                        </div>
                    </div>

                    <DialogFooter className="flex flex-wrap items-center justify-end gap-2 pt-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setIsEditingPolicies(false)}
                            className="bg-white/10 hover:bg-white/20 text-white border-white/15 font-bold text-xs rounded-xl"
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            disabled={isSavingPolicies}
                            onClick={handleSavePolicies}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase text-xs rounded-xl px-5"
                        >
                            {isSavingPolicies ? (
                                <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                            ) : (
                                <Save className="w-4 h-4 mr-1.5" />
                            )}
                            Save Policies
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* LIGHTBOX MODAL FOR IMPORTED GOOGLE BUSINESS IMAGES */}
            <Dialog open={!!lightboxPhoto} onOpenChange={(open) => !open && setLightboxPhoto(null)}>
                <DialogContent className="max-w-4xl bg-[#0d1117] border-4 border-black text-white rounded-3xl p-4 sm:p-6">
                    <DialogHeader>
                        <DialogTitle className="text-base sm:text-xl font-black uppercase truncate">
                            {lightboxPhoto?.title || businessDetails.name}
                        </DialogTitle>
                        <UIDialogDescription className="text-xs text-gray-400">
                            {lightboxPhoto?.attribution?.displayName ? (
                                <>
                                    Google Business Photo by{' '}
                                    {lightboxPhoto.attribution.uri ? (
                                        <a
                                            href={lightboxPhoto.attribution.uri}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="underline text-sky-400"
                                        >
                                            {lightboxPhoto.attribution.displayName}
                                        </a>
                                    ) : (
                                        lightboxPhoto.attribution.displayName
                                    )}
                                </>
                            ) : (
                                'Imported from Google Business Profile'
                            )}
                        </UIDialogDescription>
                    </DialogHeader>
                    {lightboxPhoto && (
                        <div className="relative w-full max-h-[70vh] rounded-2xl overflow-hidden bg-black flex items-center justify-center">
                            <img
                                src={lightboxPhoto.uri}
                                alt={lightboxPhoto.title || 'Business Photo'}
                                className="max-h-[70vh] w-auto object-contain"
                            />
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            {/* 🔱 SELECTION STICKY BAR 🔱 */}
            {selectedItems.length > 0 && (
                <div className="fixed bottom-10 left-1/2 -translate-x-1/2 z-[600] animate-in slide-in-from-bottom-10 duration-700 w-full max-w-4xl px-4">
                    <Card className="bg-black/90 backdrop-blur-2xl border-4 border-blue-600 rounded-[2.5rem] p-4 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-6 shadow-[0_50px_100px_-20px_rgba(0,0,0,1)]">
                        <div className="flex items-center gap-6 text-left px-4">
                            <div className="p-4 bg-blue-600 rounded-2xl animate-bounce shadow-xl"><ShoppingCart className="w-6 h-6 text-white" /></div>
                            <div className="space-y-1">
                                <h4 className="text-lg font-black italic uppercase text-white leading-none">{selectedItems.length} Items Selected</h4>
                                <p className="text-[9px] font-bold text-gray-500 uppercase tracking-widest">Aggregate magnitude ready for checkout.</p>
                            </div>
                        </div>
                        <div className="flex gap-4 w-full sm:w-auto">
                            <Button variant="ghost" onClick={() => setSelectedItems([])} className="h-14 px-8 font-black uppercase text-gray-500 hover:text-white transition-all">CANCEL</Button>
                            <Button onClick={handleBulkAddToCart} className="h-16 px-10 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase rounded-2xl shadow-xl border-b-8 border-blue-950 active:border-b-0 active:translate-y-1">
                                <PlusCircle className="mr-2 w-5 h-5" /> ADD TO HUB CART
                            </Button>
                        </div>
                    </Card>
                </div>
            )}

            {/* PRODUCT / SERVICE FULL DETAILS & BOOKING DIALOG */}
            <Dialog open={!!activeDetailItem} onOpenChange={(open) => !open && setActiveDetailItem(null)}>
                <DialogContent className="max-w-2xl bg-white dark:bg-[#161b22] border-4 border-black rounded-3xl p-0 overflow-hidden max-h-[90vh] overflow-y-auto">
                    {activeDetailItem && (() => {
                        const gallery: string[] = Array.isArray(activeDetailItem.images) && activeDetailItem.images.length > 0
                            ? activeDetailItem.images
                            : activeDetailItem.image
                                ? [activeDetailItem.image]
                                : [];
                        const activeImg = gallery[selectedDetailImageIdx] || gallery[0] || '';
                        const variants: any[] = Array.isArray(activeDetailItem.variants) ? activeDetailItem.variants : [];
                        const pickedVariant = selectedVariantIdx !== null ? variants[selectedVariantIdx] : null;
                        const displayPrice = pickedVariant?.price && Number(pickedVariant.price) > 0
                            ? Number(pickedVariant.price)
                            : Number(activeDetailItem.price) || 0;
                        const displayMrp = Number(activeDetailItem.mrp) || 0;
                        const discountPct = displayMrp > displayPrice && displayPrice > 0
                            ? Math.round(((displayMrp - displayPrice) / displayMrp) * 100)
                            : 0;

                        return (
                            <div>
                                <div className="relative bg-slate-100 dark:bg-slate-900 aspect-[16/10] w-full flex items-center justify-center overflow-hidden">
                                    {activeImg ? (
                                        <img src={activeImg} alt={activeDetailItem.name} className="w-full h-full object-contain bg-black/5" />
                                    ) : (
                                        <Package className="w-16 h-16 text-gray-400" />
                                    )}
                                    <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                                        <Badge className="bg-black/80 text-white border-none text-[10px] font-black uppercase">
                                            {activeDetailItem.type || 'Product'}
                                        </Badge>
                                        {discountPct > 0 && (
                                            <Badge className="bg-emerald-600 text-white border-none text-[10px] font-black">
                                                {discountPct}% OFF
                                            </Badge>
                                        )}
                                    </div>
                                </div>

                                {gallery.length > 1 && (
                                    <div className="flex items-center gap-2 px-5 pt-3 overflow-x-auto">
                                        {gallery.map((uri, idx) => (
                                            <button
                                                key={`${uri}-${idx}`}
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
                                            {activeDetailItem.sku && activeDetailItem.sku !== 'GOOGLE-IMPORT' ? ` • SKU: ${activeDetailItem.sku}` : ''}
                                        </p>
                                        <DialogTitle className="text-xl sm:text-2xl font-black uppercase text-foreground leading-tight">
                                            {activeDetailItem.name}
                                        </DialogTitle>
                                        <UIDialogDescription className="text-xs font-semibold text-gray-500">
                                            {businessDetails.name || 'Digital My Business'} • Direct Purchase &amp; Booking Available
                                        </UIDialogDescription>
                                    </DialogHeader>

                                    <div className="flex flex-wrap items-baseline gap-3 p-3.5 rounded-2xl bg-sky-50 dark:bg-white/5 border border-sky-200 dark:border-white/10">
                                        <span className="text-3xl font-black text-blue-600">
                                            {displayPrice > 0 ? `₹${displayPrice.toLocaleString('en-IN')}` : 'Price on Ask'}
                                        </span>
                                        {displayMrp > displayPrice && (
                                            <span className="text-base font-bold text-gray-400 line-through">
                                                ₹{displayMrp.toLocaleString('en-IN')}
                                            </span>
                                        )}
                                        {activeDetailItem.unit && (
                                            <span className="text-xs font-bold text-gray-500">/ {activeDetailItem.unit}</span>
                                        )}
                                        {Number(activeDetailItem.gstRate) > 0 && (
                                            <Badge className="bg-slate-200 dark:bg-white/10 text-slate-800 dark:text-white border-none text-[10px] font-bold">
                                                GST {activeDetailItem.gstRate}%
                                            </Badge>
                                        )}
                                    </div>

                                    {activeDetailItem.description && (
                                        <div className="space-y-1">
                                            <p className="text-[10px] font-black uppercase tracking-wider text-gray-400">Details &amp; Description</p>
                                            <p className="text-sm text-foreground/90 leading-relaxed whitespace-pre-line">
                                                {activeDetailItem.description}
                                            </p>
                                        </div>
                                    )}

                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                                        {activeDetailItem.stock && (
                                            <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20">
                                                <p className="text-[9px] font-bold uppercase text-emerald-700 dark:text-emerald-400">Availability</p>
                                                <p className="font-black text-emerald-900 dark:text-emerald-200">{activeDetailItem.stock}</p>
                                            </div>
                                        )}
                                        {activeDetailItem.deliveryType && (
                                            <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20">
                                                <p className="text-[9px] font-bold uppercase text-blue-700 dark:text-blue-400">Delivery</p>
                                                <p className="font-black text-blue-900 dark:text-blue-200 truncate">{activeDetailItem.deliveryType}</p>
                                            </div>
                                        )}
                                        {activeDetailItem.duration && (
                                            <div className="p-2.5 rounded-xl bg-purple-50 dark:bg-purple-500/10 border border-purple-200 dark:border-purple-500/20">
                                                <p className="text-[9px] font-bold uppercase text-purple-700 dark:text-purple-400">Duration</p>
                                                <p className="font-black text-purple-900 dark:text-purple-200">{activeDetailItem.duration}</p>
                                            </div>
                                        )}
                                        {activeDetailItem.serviceMode && (
                                            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20">
                                                <p className="text-[9px] font-bold uppercase text-amber-700 dark:text-amber-400">Service Mode</p>
                                                <p className="font-black text-amber-900 dark:text-amber-200 truncate">{activeDetailItem.serviceMode}</p>
                                            </div>
                                        )}
                                    </div>

                                    {variants.length > 0 && (
                                        <div className="space-y-2">
                                            <p className="text-[10px] font-black uppercase tracking-wider text-gray-400">Select Option / Variant</p>
                                            <div className="flex flex-wrap gap-2">
                                                {variants.map((v, idx) => (
                                                    <button
                                                        key={v.id || idx}
                                                        type="button"
                                                        onClick={() => setSelectedVariantIdx(selectedVariantIdx === idx ? null : idx)}
                                                        className={cn(
                                                            'px-3 py-1.5 rounded-xl border-2 text-xs font-extrabold transition-all',
                                                            selectedVariantIdx === idx
                                                                ? 'border-blue-600 bg-blue-600 text-white'
                                                                : 'border-black/15 bg-white dark:bg-black/20 text-foreground hover:border-blue-400'
                                                        )}
                                                    >
                                                        {v.value || v.label}
                                                        {v.price ? ` • ₹${Number(v.price).toLocaleString('en-IN')}` : ''}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {activeDetailItem.bookingNotes && (
                                        <div className="p-3 rounded-xl bg-sky-50/70 dark:bg-white/5 border border-sky-200/80 text-xs text-slate-700 dark:text-gray-300">
                                            <strong className="uppercase text-[10px] tracking-wider block text-sky-700 dark:text-sky-400 mb-0.5">Booking Note</strong>
                                            {activeDetailItem.bookingNotes}
                                        </div>
                                    )}

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                                        <Button
                                            type="button"
                                            onClick={() => {
                                                const item = activeDetailItem;
                                                setActiveDetailItem(null);
                                                handlePurchaseOrBook(item, { asBooking: false, openCart: true, variant: pickedVariant });
                                            }}
                                            className="h-12 bg-black hover:bg-blue-600 text-white font-black uppercase text-xs rounded-xl shadow-lg"
                                        >
                                            <ShoppingCart className="w-4 h-4 mr-2" /> Buy / Add to Cart
                                        </Button>
                                        <Button
                                            type="button"
                                            onClick={() => {
                                                const item = activeDetailItem;
                                                setActiveDetailItem(null);
                                                handlePurchaseOrBook(item, { asBooking: true, openCart: true, variant: pickedVariant });
                                            }}
                                            className="h-12 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase text-xs rounded-xl shadow-lg"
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

            <ShoppingCartDialog isOpen={isCartOpen} onOpenChange={setIsCartOpen} />

            <CatalogueQrShareStudio
                open={isShareStudioOpen}
                onOpenChange={setIsShareStudioOpen}
                initialTab={shareStudioTab}
                publishedItems={publishedItems}
                importedGooglePhotos={importedGooglePhotos}
            />

            <CatalogueThemeStudio
                open={isThemeStudioOpen}
                onOpenChange={setIsThemeStudioOpen}
                publishedItems={publishedItems}
                importedGooglePhotos={importedGooglePhotos}
            />
        </div>
    );
}
