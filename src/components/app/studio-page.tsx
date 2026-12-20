
'use client';

import React, { useState, useMemo, useEffect } from 'react';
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
    Youtube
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
import { collection, query, orderBy, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { Checkbox } from '@/components/ui/checkbox';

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
    const [dhamakaIndex, setDhamakaIndex] = useState(0);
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

    const itemsQuery = useMemoFirebase(() => {
        if (!firestore || !areServicesAvailable || !vendorId) return null;
        return query(
            collection(firestore, 'users', vendorId, 'items'), 
            orderBy('updatedAt', 'desc')
        );
    }, [firestore, areServicesAvailable, vendorId]);

    const { data: allItems, isLoading } = useCollection(itemsQuery);

    // Enrich imported Google photos with any saved price, MRP, category & description from Catalog Manage
    const importedGooglePhotos = useMemo(() => {
        return rawImportedGooglePhotos.map((photo: any, idx: number) => {
            const linkedDoc = (allItems || []).find(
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
    }, [rawImportedGooglePhotos, allItems, businessDetails.name, businessDetails.category]);

    // Owner vs customer view (real Firestore items + configured Google items for Guest preview)
    const publishedItems = useMemo(() => {
        const firestoreList = (() => {
            if (!allItems || !vendorId) return [];
            const isOwner = currentUser?.uid === vendorId;
            if (isOwner) return allItems;
            return allItems.filter(i => i.status === 'PUBLISHED');
        })();

        // Include configured Google items that aren't already represented in Firestore items (e.g. Guest Mode)
        const extraGoogleCatalogItems = importedGooglePhotos
            .filter((gp: any) => {
                if (!gp.price && !gp.description) return false;
                return !firestoreList.some(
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
                images: [gp.uri],
                status: 'PUBLISHED',
                isDhamakaOffer: gp.isDhamakaOffer,
                googlePhotoId: gp.id,
            }));

        return [...firestoreList, ...extraGoogleCatalogItems];
    }, [allItems, currentUser, vendorId, importedGooglePhotos]);

    const dhamakaItems = useMemo(() => {
        return publishedItems.filter(i => i.isDhamakaOffer === true);
    }, [publishedItems]);

    useEffect(() => {
        if (dhamakaItems.length > 1) {
            const interval = setInterval(() => {
                setDhamakaIndex((prev) => (prev + 1) % dhamakaItems.length);
            }, 5000);
            return () => clearInterval(interval);
        }
    }, [dhamakaItems.length]);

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

    const handleBulkAddToCart = () => {
        selectedItems.forEach(item => addToCart(item));
        toast({ title: `${selectedItems.length} Nodes Synchronized with Cart ✓` });
        setSelectedItems([]);
        setIsCartOpen(true);
    };

    return (
        <div className="min-h-full bg-[#f3f4f6] dark:bg-[#0b0e14] text-foreground font-sans transition-all duration-500 overflow-x-hidden text-left relative flex flex-col">
            
            {/* TOP CATALOGUE BAR */}
            <header className="bg-[#161b22] text-white border-b-2 border-black sticky top-0 z-[500] shadow-2xl shrink-0">
                <div className="max-w-[1400px] mx-auto flex h-14 sm:h-20 items-center justify-between px-4 sm:px-10 gap-4">
                    <div className="flex items-center gap-3 shrink-0 min-w-0">
                        <div className="w-8 h-8 sm:w-11 sm:h-11 relative rounded-full overflow-hidden bg-white border-2 border-white/20 shrink-0">
                            <img src={businessDetails.logo || dukaangoLogo} alt="Logo" className="w-full h-full object-cover" />
                        </div>
                        <div className="flex flex-col text-left leading-none min-w-0">
                            <span className="text-sm sm:text-xl font-black tracking-tight uppercase leading-none truncate">
                                {businessDetails.name || 'My Business'}
                            </span>
                            {businessDetails.category && (
                                <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-sky-400 mt-1 truncate">
                                    {businessDetails.category}
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="hidden lg:flex flex-1 max-w-md mx-6 relative">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                        <Input 
                            placeholder="Search products, services, catalogue..." 
                            className="h-10 bg-white/10 border-none rounded-full pl-12 text-xs font-semibold text-white placeholder:text-gray-400" 
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>

                    <div className="flex items-center gap-4 sm:gap-10">
                        <Button variant="ghost" size="icon" className="relative h-12 w-12 rounded-xl bg-white/5 border-2 border-white/10" onClick={() => setIsCartOpen(true)}>
                            <ShoppingCart className="w-6 h-6 text-[#FF8C00]" />
                            {cart.length > 0 && <span className="absolute -top-1 -right-1 h-5 w-5 bg-red-600 rounded-full text-[9px] font-black flex items-center justify-center border-2 border-[#161b22]">{cart.length}</span>}
                        </Button>
                        <div className="hidden sm:flex items-center gap-4">
                            <div className="h-10 w-10 rounded-full border-2 border-white/20 bg-white/5 flex items-center justify-center cursor-pointer overflow-hidden">
                                {user?.photoURL ? <Image src={user.photoURL} alt="U" width={40} height={40} className="object-cover" /> : <User className="w-5 h-5 text-gray-400" />}
                            </div>
                        </div>
                    </div>
                </div>
            </header>

            <div className="flex-1 w-full flex flex-col">
                <div className="w-full flex-1">
                    
                    {/* 🔱 YOUTUBE-STYLE CHANNEL POSTER & FOOTER HEADER 🔱 */}
                    <section className="w-full bg-white dark:bg-[#161b22] border-b-2 border-black/10 shadow-sm">
                        {/* CLEAN COVER POSTER BANNER (REAL BANNER OR BRANDED GRADIENT — NO FAKE STOCK PHOTO) */}
                        <div className="relative w-full h-[200px] sm:h-[300px] md:h-[360px] overflow-hidden bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#0d1117] group">
                            {businessDetails.banner ? (
                                <img
                                    src={businessDetails.banner}
                                    alt={businessDetails.name || "Business Cover Poster"}
                                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-700"
                                />
                            ) : (
                                <div className="w-full h-full flex flex-col items-center justify-center text-center px-6 gap-3">
                                    <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 text-sky-400">
                                        <ImageIcon className="w-8 h-8" />
                                    </div>
                                    <p className="text-xs sm:text-sm font-bold text-gray-300 max-w-md">
                                        No cover poster added yet — import your Google Business cover photo from Settings.
                                    </p>
                                    <Button
                                        type="button"
                                        size="sm"
                                        onClick={() => setHomeScreen('Settings')}
                                        className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-full px-5"
                                    >
                                        Import Poster from Google
                                    </Button>
                                </div>
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/10 pointer-events-none" />
                        </div>

                        {/* POSTER FOOTER: CORNER LOGO + BUSINESS NAME (YOUTUBE CHANNEL STYLE) */}
                        <div className="max-w-[1400px] mx-auto px-4 sm:px-10 pt-3 sm:pt-4 pb-6 sm:pb-8">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
                                {/* LEFT: CORNER CIRCULAR LOGO + BUSINESS NAME & DETAILS */}
                                <div className="flex flex-col sm:flex-row sm:items-start gap-4 sm:gap-6 text-left">
                                    {/* CORNER CIRCULAR LOGO OVERLAPPING POSTER CORNER */}
                                    <div className="relative shrink-0 -mt-14 sm:-mt-20 z-10 w-24 h-24 sm:w-32 sm:h-32 md:w-36 md:h-36">
                                        <div className="w-full h-full rounded-full border-4 border-white dark:border-[#161b22] bg-white shadow-2xl overflow-hidden ring-2 ring-black/10">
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
                                    <div className="space-y-1.5">
                                        <div className="flex flex-wrap items-center gap-2.5">
                                            <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-gray-900 dark:text-white leading-tight">
                                                {businessDetails.name || 'MY CATALOGUE'}
                                            </h1>
                                            {businessDetails.category && (
                                                <Badge className="bg-blue-600 text-white font-bold uppercase text-[10px] px-2.5 py-0.5 rounded-md">
                                                    {businessDetails.category}
                                                </Badge>
                                            )}
                                        </div>

                                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-gray-600 dark:text-gray-300 font-medium">
                                            {typeof businessDetails.googleRating === 'number' && (
                                                <span className="inline-flex items-center gap-1 font-bold text-amber-600 dark:text-amber-400">
                                                    <Star className="w-4 h-4 fill-current" />
                                                    {businessDetails.googleRating}
                                                    <span className="font-normal text-gray-500 dark:text-gray-400">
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
                                            <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 max-w-2xl line-clamp-2 leading-relaxed pt-0.5">
                                                {businessDetails.description}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                {/* RIGHT ACTION BUTTONS */}
                                <div className="flex flex-wrap items-center gap-3 shrink-0">
                                    <Button
                                        onClick={() => setHomeScreen('Appointments')}
                                        className="h-11 px-6 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-xs rounded-full shadow-md transition-all"
                                    >
                                        Book Appointment
                                    </Button>
                                    {businessDetails.googleMapsUri && (
                                        <a
                                            href={businessDetails.googleMapsUri}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-2 h-11 px-5 bg-gray-100 hover:bg-gray-200 dark:bg-white/10 dark:hover:bg-white/20 text-gray-900 dark:text-white font-bold text-xs rounded-full border border-gray-300 dark:border-white/15 transition-all"
                                        >
                                            <MapPin className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> View on Google Maps
                                        </a>
                                    )}
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* 🔱 VENDOR YOUTUBE VIDEO AD SHOWCASE (IF ADDED FROM PROFILE SETTINGS) 🔱 */}
                    {(() => {
                        const rawUrl = businessDetails.youtubeVideoUrl || '';
                        const getEmbedUrl = (url: string) => {
                            if (!url) return '';
                            const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
                            if (match && match[1]) {
                                return `https://www.youtube.com/embed/${match[1]}?autoplay=0&rel=0`;
                            }
                            if (url.includes('youtube.com/embed/')) return url;
                            return '';
                        };
                        const embedUrl = getEmbedUrl(rawUrl);
                        if (!embedUrl) return null;

                        return (
                            <section className="max-w-[1400px] mx-auto px-4 sm:px-8 pt-10 pb-4">
                                <Card className="bg-[#161b22] border-2 border-black rounded-[2rem] overflow-hidden shadow-2xl">
                                    <div className="p-5 sm:p-6 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-xl bg-red-600 text-white flex items-center justify-center shadow-lg">
                                                <Youtube className="w-5 h-5" />
                                            </div>
                                            <div>
                                                <h3 className="text-base sm:text-lg font-black text-white uppercase">
                                                    {businessDetails.youtubeVideoTitle || 'Featured Video Advertisement'}
                                                </h3>
                                                <p className="text-xs text-gray-400">
                                                    Added by vendor from Profile Settings
                                                </p>
                                            </div>
                                        </div>
                                        <span className="px-3 py-1 rounded-full bg-red-500/20 text-red-400 text-xs font-bold border border-red-500/30 flex items-center gap-1.5">
                                            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" /> Live on My Catalogue
                                        </span>
                                    </div>
                                    <div className="relative aspect-video w-full bg-black">
                                        <iframe
                                            src={embedUrl}
                                            title={businessDetails.youtubeVideoTitle || 'Vendor YouTube Ad'}
                                            className="w-full h-full border-0"
                                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                            allowFullScreen
                                        />
                                    </div>
                                </Card>
                            </section>
                        );
                    })()}

                    {/* 🔱 IMPORTED GOOGLE MY BUSINESS ITEMS SHOWCASE (SYNCED WITH CATALOG MANAGE) 🔱 */}
                    {importedGooglePhotos.length > 0 && (
                        <section className="max-w-[1400px] mx-auto px-4 sm:px-8 pt-12 pb-4 space-y-6">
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

                    {/* 🔱 DHAMAKA AUTO-SLIDER GRID - UPDATED V180.8 🔱 */}
                    {dhamakaItems.length > 0 && (
                        <section className="bg-[#050505] py-16 sm:py-24 border-b-[15px] border-black overflow-hidden relative">
                            <div className="max-w-[1400px] mx-auto px-4 space-y-12">
                                <div className="relative w-full overflow-hidden px-4">
                                    <div 
                                        className="flex gap-6 sm:gap-10 transition-transform duration-1000 ease-in-out"
                                        style={{ transform: `translateX(-${dhamakaIndex * 280}px)` }}
                                    >
                                        {dhamakaItems.map((item) => (
                                            <Card key={item.id} className="min-w-[260px] sm:min-w-[350px] bg-[#161b22] border-[4px] border-orange-500 rounded-[2.5rem] overflow-hidden shadow-[0_0_60px_rgba(255,140,0,0.25)] group hover:scale-[1.05] transition-all cursor-pointer border-b-[15px] shrink-0">
                                                <div className="relative aspect-square bg-slate-900 flex items-center justify-center">
                                                    {(item.images?.[0] || item.image) ? (
                                                        <img src={item.images?.[0] || item.image} alt={item.name} className="object-cover w-full h-full group-hover:scale-110 transition-transform duration-[3s]" />
                                                    ) : (
                                                        <Package className="w-16 h-16 text-gray-600" />
                                                    )}
                                                    <div className="absolute top-5 left-5">
                                                        <Badge className="bg-orange-600 text-white border-none font-black text-[10px] sm:text-xs px-5 h-8 rounded-full shadow-2xl animate-pulse">SPECIAL OFFER</Badge>
                                                    </div>
                                                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
                                                </div>
                                                <CardContent className="p-6 sm:p-10 text-left space-y-5 relative">
                                                    <h4 className="text-sm sm:text-2xl font-black uppercase italic text-white truncate drop-shadow-md">{item.name}</h4>
                                                    <div className="flex items-center justify-between gap-4">
                                                        <div className="flex flex-col">
                                                            <span className="text-xs font-bold text-gray-500 uppercase tracking-widest">MAGNITUDE</span>
                                                            <span className="text-xl sm:text-4xl font-black text-orange-500 italic">₹{item.price}</span>
                                                        </div>
                                                        <Button onClick={() => addToCart(item)} className="bg-white text-black font-black uppercase text-[9px] sm:text-sm h-10 sm:h-14 px-6 sm:px-10 rounded-2xl hover:bg-orange-500 hover:text-white transition-all shadow-xl border-b-6 border-gray-300 active:border-b-0">Add to Cart</Button>
                                                    </div>
                                                </CardContent>
                                            </Card>
                                        ))}
                                    </div>
                                </div>

                                <div className="flex flex-col items-center justify-center gap-4 px-4 relative z-10 pt-10">
                                    <div className="p-4 bg-orange-600 rounded-[2rem] shadow-[0_0_40px_rgba(234,88,12,0.6)] animate-pulse border-4 border-white/10">
                                        <Flame className="w-10 h-10 text-white fill-current" />
                                    </div>
                                    <h2 className="text-4xl sm:text-7xl font-black italic uppercase tracking-tighter text-white drop-shadow-2xl">DHAMAKA OFFERS</h2>
                                    <div className="flex gap-2">
                                        {dhamakaItems.map((_, i) => (
                                            <div key={i} className={cn("h-2 rounded-full transition-all duration-500", dhamakaIndex === i ? "w-12 bg-orange-500" : "w-2 bg-white/10")}></div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </section>
                    )}

                    {/* 🔱 MAIN CATALOGUE AREA 🔱 */}
                    <section className="max-w-[1400px] mx-auto px-4 py-16 grid grid-cols-1 lg:grid-cols-12 gap-10">
                        
                        {/* Sidebar Categories */}
                        <div className="hidden lg:block lg:col-span-3 space-y-8">
                            <Card className="bg-white dark:bg-[#161b22] border-4 border-black rounded-[2.5rem] overflow-hidden shadow-xl border-b-[15px] border-black text-left h-fit sticky top-32">
                                <div className="p-6 border-b-2 border-black/5 bg-black/[0.02] flex items-center gap-3">
                                    <h3 className="text-xl font-black italic uppercase tracking-tighter flex items-center gap-3"><ShoppingBag className="w-5 h-5 text-blue-600" /> Categories</h3>
                                </div>
                                <ScrollArea className="max-h-[600px]">
                                    <div className="p-3 space-y-1">
                                        {categories.map((cat, i) => (
                                            <div key={i} onClick={() => setActiveCategory(cat.name)} className={cn(
                                                "flex items-center justify-between p-3.5 rounded-xl cursor-pointer transition-all border-2 group",
                                                activeCategory === cat.name ? "bg-blue-600 border-black text-white shadow-xl scale-[1.03]" : "border-transparent hover:bg-black/5 text-gray-500"
                                            )}>
                                                <span className="text-[11px] font-black uppercase italic tracking-tight truncate">{cat.name}</span>
                                                <span className={cn("text-[9px] font-bold px-2 py-0.5 rounded-full border shrink-0", activeCategory === cat.name ? 'bg-white/20 border-white/30 text-white' : 'bg-black/5 border-black/5')}>{cat.count}</span>
                                            </div>
                                        ))}
                                    </div>
                                </ScrollArea>
                            </Card>
                        </div>

                        {/* Items Grid */}
                        <div className="lg:col-span-9 space-y-10 text-left">
                            
                            <div className="flex items-center justify-between mb-4 px-2">
                                <div className="space-y-1">
                                    <h3 className="text-2xl sm:text-4xl font-black italic uppercase tracking-tighter text-foreground">{activeCategory}</h3>
                                    <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">{filteredItems.length} Items Synchronized</p>
                                </div>
                                {selectedItems.length > 0 && (
                                    <Button onClick={handleBulkAddToCart} className="h-12 px-6 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-xs rounded-xl shadow-xl border-b-4 border-blue-950 transition-all">
                                        Add {selectedItems.length} to Hub
                                    </Button>
                                )}
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-6 sm:gap-10">
                                {isLoading ? (
                                    Array(8).fill(0).map((_, i) => <div key={i} className="aspect-square bg-black/5 rounded-[2rem] animate-pulse"></div>)
                                ) : filteredItems.length > 0 ? (
                                    filteredItems.map((item) => (
                                        <Card key={item.id} className="bg-white dark:bg-[#161b22] border-[3px] border-black rounded-[2rem] overflow-hidden group hover:border-blue-600 transition-all border-b-[12px] shadow-lg flex flex-col h-full active:translate-y-1 active:shadow-none relative">
                                            <div className="absolute top-4 left-4 z-20">
                                                <Checkbox 
                                                    checked={!!selectedItems.find(i => i.id === item.id)} 
                                                    onCheckedChange={() => toggleSelection(item)} 
                                                    className="w-6 h-6 border-2 border-white data-[state=checked]:bg-blue-600 shadow-xl" 
                                                />
                                            </div>
                                            <div className="relative aspect-square overflow-hidden bg-slate-100 dark:bg-slate-900 cursor-pointer flex items-center justify-center" onClick={() => toggleSelection(item)}>
                                                {(item.images?.[0] || item.image) ? (
                                                    <img src={item.images?.[0] || item.image} alt={item.name} className="object-cover w-full h-full group-hover:scale-110 transition-transform duration-700" />
                                                ) : (
                                                    <Package className="w-12 h-12 text-gray-400" />
                                                )}
                                                {item.isDhamakaOffer && (
                                                    <div className="absolute top-3 right-3 flex items-center justify-center w-8 h-8 bg-[#FFCC33] rounded-full border-2 border-black shadow-lg animate-bounce">
                                                        <Flame className="w-4 h-4 text-black fill-current" />
                                                    </div>
                                                )}
                                                {item.status !== 'PUBLISHED' && (
                                                    <div className="absolute bottom-2 left-2"><Badge className="bg-yellow-500 text-black border-none text-[8px] font-black px-2">{item.status}</Badge></div>
                                                )}
                                            </div>
                                            <CardContent className="p-5 flex-1 flex flex-col justify-between gap-4">
                                                <div className="space-y-1 text-left overflow-hidden">
                                                    <h4 className="text-xs sm:text-base font-black uppercase text-foreground leading-tight truncate">{item.name}</h4>
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-xl font-black text-blue-600">₹{item.price}</span>
                                                        {item.mrp && Number(item.mrp) > Number(item.price) && (
                                                            <span className="text-[10px] text-gray-400 line-through">₹{item.mrp}</span>
                                                        )}
                                                    </div>
                                                </div>
                                                <Button onClick={() => addToCart(item)} className="w-full h-10 bg-black text-white hover:bg-blue-600 font-black uppercase text-[9px] rounded-xl shadow-lg border-b-4 border-gray-700 active:border-b-0 active:translate-y-1 transition-all">Add to Cart</Button>
                                            </CardContent>
                                        </Card>
                                    ))
                                ) : (
                                    <div className="col-span-full py-16 px-6 text-center bg-white dark:bg-[#161b22] border-2 border-dashed border-black/15 rounded-3xl flex flex-col items-center gap-4">
                                        <div className="p-5 bg-blue-500/10 rounded-full text-blue-600">
                                            <Package className="w-10 h-10" />
                                        </div>
                                        <div className="space-y-1">
                                            <h4 className="text-lg sm:text-xl font-black uppercase text-foreground">
                                                No Products Added Yet
                                            </h4>
                                            <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto">
                                                Add your real products or services in the Catalog manager, or import your Google Business photos from Settings.
                                            </p>
                                        </div>
                                        <div className="flex flex-wrap justify-center gap-3 pt-1">
                                            <Button
                                                type="button"
                                                onClick={() => setHomeScreen('Catalog')}
                                                className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl px-5 h-10"
                                            >
                                                <PlusCircle className="w-4 h-4 mr-2" /> Add Products / Services
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                onClick={() => setHomeScreen('Settings')}
                                                className="border-2 border-black/20 font-bold text-xs rounded-xl px-5 h-10"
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

            <ShoppingCartDialog isOpen={isCartOpen} onOpenChange={setIsCartOpen} />
        </div>
    );
}
