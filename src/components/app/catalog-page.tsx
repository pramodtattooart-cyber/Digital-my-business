
'use client';

import React, { useState, useRef, useMemo, useEffect } from 'react';
import { 
    Plus, 
    Trash2, 
    Upload, 
    X, 
    ImageIcon, 
    History,
    Download,
    Share2,
    Loader2,
    Zap,
    LayoutGrid,
    ChevronRight,
    Palette,
    IndianRupee,
    Book as BookIcon,
    ArrowLeft,
    ArrowRight,
    Sparkles,
    Package,
    CheckCircle2,
    ShieldCheck,
    RefreshCw,
    Edit,
    PlusCircle,
    Flame,
    Video,
    MoreVertical,
    Star,
    Search,
    Check,
    Binary,
    Layers,
    ShoppingCart,
    Filter,
    AlertCircle,
    Eye,
    Tag,
    Clock,
    UserCheck,
    BarChart3,
    Warehouse,
    Briefcase,
    Calendar,
    Settings,
    Copy,
    ChevronDown,
    FileText,
    Cpu,
    Move,
    Scaling,
    Home,
    Monitor,
    FileSearch,
    BadgeCheck,
    Archive,
    RotateCcw,
    Circle,
    FilePlus,
    FileUp,
    Ban,
    Gift,
    Link2,
    Frame,
    Play,
    Maximize2,
    Scissors,
    ScanLine,
    Save,
    Layout,
    ShieldAlert
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { 
    Select, 
    SelectContent, 
    SelectItem, 
    SelectTrigger, 
    SelectValue 
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { 
    Card, 
    CardContent, 
    CardHeader, 
    CardTitle, 
    CardDescription, 
    CardFooter 
} from '@/components/ui/card';
import { useFirebase, useUser, useCollection, useMemoFirebase } from '@/firebase';
import { 
    collection, 
    query, 
    orderBy, 
    limit,
    doc, 
    serverTimestamp, 
    addDoc, 
    updateDoc, 
    setDoc,
    deleteDoc, 
    where 
} from 'firebase/firestore';
import { useAppState } from '@/context/app-state-provider';
import {
    LOCAL_CATALOG_EVENT,
    LocalCatalogItem,
    readLocalCatalogItems,
    removeLocalCatalogItem,
    sortItemsNewestFirst,
    upsertLocalCatalogItem,
} from '@/lib/local-catalog-store';
import { InstagramVideosShowcase } from '@/components/app/instagram-videos-showcase';
import { CategoryPicker } from '@/components/app/category-picker';
import { 
    Dialog, 
    DialogContent, 
    DialogHeader, 
    DialogTitle, 
    DialogDescription, 
    DialogFooter, 
    DialogClose 
} from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import { Slider } from '@/components/ui/slider';
import { 
    Table, 
    TableBody, 
    TableCell, 
    TableHead, 
    TableHeader, 
    TableRow 
} from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import Image from 'next/image';

const PRODUCT_TYPES = [
    { id: 'Product', label: 'Product', icon: Package, color: 'text-blue-500' },
    { id: 'Service', label: 'Service', icon: Zap, color: 'text-purple-500' },
    { id: 'Product + Service', label: 'Product + Service', icon: Link2, color: 'text-indigo-500' },
    { id: 'Combo', label: 'Combo / Package', icon: Gift, color: 'text-pink-500' },
    { id: 'Subscription', label: 'Plan', icon: RefreshCw, color: 'text-orange-500' },
    { id: 'Digital', label: 'Digital', icon: Download, color: 'text-emerald-500' },
    { id: 'Appointment', label: 'Time-Based', icon: Calendar, color: 'text-amber-500' },
];

const WIZARD_STEPS = [
    { id: 1, label: 'Identity', icon: FileText },
    { id: 2, label: 'Media Hub', icon: ImageIcon },
    { id: 3, label: 'Pricing', icon: IndianRupee },
    { id: 4, label: 'Variants', icon: Palette },
    { id: 5, label: 'Inventory', icon: Warehouse },
    { id: 6, label: 'Booking', icon: Clock },
    { id: 7, label: 'Preview', icon: Eye },
];

type ProductVariant = {
    id: string;
    label: string;
    value: string;
    price: string;
};

type CatalogFormData = {
    id?: string;
    createdAt?: any;
    googlePhotoId?: string;
    googlePhotoUri?: string;
    source?: string;
    type: string;
    name: string;
    sku: string;
    category: string;
    artistId?: string;
    artistName?: string;
    description: string;
    images: string[];
    mrp: string;
    price: string;
    gstRate: string;
    stock: string;
    unit: string;
    minOrderQty: string;
    deliveryType: string;
    variants: ProductVariant[];
    bookingEnabled: boolean;
    duration: string;
    serviceMode: string;
    bookingNotes: string;
    status: string;
    isDhamakaOffer: boolean;
};

function compressImageFile(file: File, maxDim = 1024, quality = 0.82): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Failed to read image'));
        reader.onload = () => {
            const dataUrl = reader.result as string;
            const img = new window.Image();
            img.onload = () => {
                const ratio = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
                const w = Math.max(1, Math.round(img.width * ratio));
                const h = Math.max(1, Math.round(img.height * ratio));
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    resolve(dataUrl);
                    return;
                }
                ctx.drawImage(img, 0, 0, w, h);
                resolve(canvas.toDataURL('image/jpeg', quality));
            };
            img.onerror = () => resolve(dataUrl);
            img.src = dataUrl;
        };
        reader.readAsDataURL(file);
    });
}

export default function CatalogPage() {
    const { toast } = useToast();
    const { firestore, areServicesAvailable } = useFirebase();
    const { user } = useUser();
    const { currentUser, setHomeScreen, businessDetails, setBusinessDetails } = useAppState();
    
    // UI View States
    const [viewMode, setViewMode] = useState<'dashboard' | 'list' | 'google'>('dashboard');
    const [isWizardOpen, setIsWizardOpen] = useState(false);
    const [isCategoryDialogOpen, setIsCategoryDialogOpen] = useState(false);
    const [wizardStep, setWizardStep] = useState(1);
    const [searchQuery, setSearchQuery] = useState('');
    const [filterStatus, setFilterStatus] = useState('ALL');
    const [filterType, setFilterType] = useState('ALL');
    const [imageUrlInput, setImageUrlInput] = useState('');
    const [customCategoryMode, setCustomCategoryMode] = useState(false);
    const [newVariantDraft, setNewVariantDraft] = useState({ label: 'Size', value: '', price: '' });

    // Form State
    const [isSaving, setIsSaving] = useState(false);
    
    // Only query authenticated vendor items (no legacy GLOBAL or GUEST_NODE fake data)
    const targetUid = useMemo(
        () => (currentUser && !currentUser.isGuest ? currentUser.uid : null),
        [currentUser]
    );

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

    // Use bounded query without orderBy('updatedAt') so docs missing updatedAt are never silently hidden
    const itemsRef = useMemoFirebase(() => {
        if (!firestore || !targetUid || !areServicesAvailable) return null;
        return query(collection(firestore, 'users', targetUid, 'items'), limit(200));
    }, [firestore, targetUid, areServicesAvailable]);

    const categoriesRef = useMemoFirebase(() => {
        if (!firestore || !targetUid || !areServicesAvailable) return null;
        return query(collection(firestore, 'users', targetUid, 'categories'), orderBy('name', 'asc'));
    }, [firestore, targetUid, areServicesAvailable]);

    const { data: rawItems, isLoading } = useCollection(itemsRef);
    const items = useMemo(
        () => sortItemsNewestFirst(Array.isArray(rawItems) ? rawItems : []),
        [rawItems]
    );
    const { data: dbCategories } = useCollection(categoriesRef);

    // --- GOOGLE MY BUSINESS IMPORTED ITEMS (SAME ITEMS SHOWN IN MY CATALOGUE) ---
    const rawGooglePhotos = useMemo(() => {
        if (Array.isArray(businessDetails.googleCataloguePhotos) && businessDetails.googleCataloguePhotos.length > 0) {
            return businessDetails.googleCataloguePhotos;
        }
        if (Array.isArray(businessDetails.googlePhotos) && businessDetails.googlePhotos.length > 0) {
            return businessDetails.googlePhotos.map((p, idx) => ({
                id: `gp-${idx}`,
                uri: p.uri,
                title: `${businessDetails.name || 'Business'} — Item ${idx + 1}`,
                widthPx: p.widthPx,
                heightPx: p.heightPx,
                attribution: p.attribution,
            }));
        }
        return [];
    }, [businessDetails.googleCataloguePhotos, businessDetails.googlePhotos, businessDetails.name]);

    const googleImportedItems = useMemo(() => {
        return rawGooglePhotos.map((photo: any, idx: number) => {
            const linkedDoc = (items || []).find(
                (it: any) =>
                    (it.googlePhotoId && it.googlePhotoId === photo.id) ||
                    (photo.catalogItemId && it.id === photo.catalogItemId) ||
                    (Array.isArray(it.images) && it.images[0] === photo.uri)
            );
            const priceVal = linkedDoc?.price ?? photo.price ?? '';
            const mrpVal = linkedDoc?.mrp ?? photo.mrp ?? '';
            return {
                id: photo.id || `gp-${idx}`,
                uri: photo.uri,
                widthPx: photo.widthPx,
                heightPx: photo.heightPx,
                attribution: photo.attribution,
                catalogItemId: linkedDoc?.id || photo.catalogItemId || '',
                name: linkedDoc?.name || photo.title || `${businessDetails.name || 'Google'} Item #${idx + 1}`,
                price: priceVal !== undefined && priceVal !== null ? String(priceVal) : '',
                mrp: mrpVal !== undefined && mrpVal !== null ? String(mrpVal) : '',
                type: linkedDoc?.type || photo.type || 'Product',
                category: linkedDoc?.category || photo.category || businessDetails.category || 'General',
                sku: linkedDoc?.sku || photo.sku || '',
                stock: linkedDoc?.stock !== undefined ? String(linkedDoc.stock) : (photo.stock || 'In Stock'),
                description: linkedDoc?.description || photo.description || '',
                status: linkedDoc?.status || photo.status || (priceVal ? 'PUBLISHED' : 'DRAFT'),
                isDhamakaOffer: Boolean(linkedDoc?.isDhamakaOffer ?? photo.isDhamakaOffer ?? false),
                isConfigured: Boolean(
                    (priceVal !== '' && priceVal !== undefined && priceVal !== null && Number(priceVal) > 0) ||
                    linkedDoc?.id
                ),
            };
        });
    }, [rawGooglePhotos, items, businessDetails.name, businessDetails.category]);

    // Merge Firestore items + local/guest items + unlinked Google imported items (zero duplicates)
    const combinedCatalogItems = useMemo(() => {
        const firestoreList = (items || []).map((it: any) => ({
            ...it,
            isGoogleImport: Boolean(it.source === 'google_business' || it.googlePhotoId),
        }));

        const localOnlyList = localItems
            .filter((loc) => !firestoreList.some((it: any) => it.id === loc.id))
            .map((loc) => ({
                ...loc,
                isGoogleImport: Boolean(loc.source === 'google_business' || loc.googlePhotoId),
                isLocalOnly: true,
            }));

        const allKnownRows = [...localOnlyList, ...firestoreList];

        const unlinkedGoogleRows = googleImportedItems
            .filter((g) => {
                return !allKnownRows.some(
                    (it: any) =>
                        (it.googlePhotoId && it.googlePhotoId === g.id) ||
                        (g.catalogItemId && it.id === g.catalogItemId) ||
                        (Array.isArray(it.images) && it.images[0] === g.uri)
                );
            })
            .map((g) => ({
                id: g.id,
                name: g.name,
                type: g.type || 'Product',
                sku: g.sku || 'GOOGLE-IMPORT',
                category: g.category || 'General',
                description: g.description || '',
                images: [g.uri],
                price: g.price || '',
                mrp: g.mrp || '',
                stock: g.stock || 'In Stock',
                status: g.isConfigured ? 'PUBLISHED' : 'DRAFT',
                isDhamakaOffer: g.isDhamakaOffer,
                isGoogleImport: true,
                _googleItemRef: g,
            }));

        return [...sortItemsNewestFirst(allKnownRows), ...unlinkedGoogleRows];
    }, [items, localItems, googleImportedItems]);

    // --- LIVE STATS (INCLUDES GOOGLE IMPORTED ITEMS) ---
    const stats = useMemo(() => {
        const list = combinedCatalogItems;
        return {
            total: list.length,
            products: list.filter(i => i.type?.includes('Product') || i.type?.includes('Combo')).length,
            services: list.filter(i => i.type?.includes('Service') || i.type?.includes('Appointment')).length,
            published: list.filter(i => i.status === 'PUBLISHED').length,
            drafts: list.filter(i => i.status === 'DRAFT').length,
            unpublished: list.filter(i => i.status === 'UNPUBLISHED').length,
            review: list.filter(i => i.status === 'READY FOR REVIEW' || i.status === 'UNDER REVIEW').length,
            dhamaka: list.filter(i => i.isDhamakaOffer === true).length
        };
    }, [combinedCatalogItems]);

    const initialProductState: CatalogFormData = {
        type: 'Product',
        name: '',
        sku: '',
        category: 'General',
        artistId: '',
        artistName: '',
        description: '',
        images: [],
        mrp: '',
        price: '',
        gstRate: '0',
        stock: 'In Stock',
        unit: 'pcs',
        minOrderQty: '1',
        deliveryType: 'Both Delivery & Pickup',
        variants: [],
        bookingEnabled: false,
        duration: '1 Hour',
        serviceMode: 'At Store / Studio',
        bookingNotes: '',
        status: 'PUBLISHED',
        isDhamakaOffer: false,
    };

    const [formData, setFormData] = useState<CatalogFormData>(initialProductState);
    const [categoryForm, setCategoryForm] = useState({ name: '', status: 'active', desc: '' });

    const handleSaveCategory = async () => {
        if (!categoryForm.name || !firestore || !targetUid) {
            toast({ variant: 'destructive', title: "Identity Required", description: "Category name is mandatory." });
            return;
        }
        setIsSaving(true);
        try {
            await addDoc(collection(firestore, 'users', targetUid, 'categories'), {
                ...categoryForm,
                name: categoryForm.name.toUpperCase(),
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            });
            toast({ title: "Category Node Established ✓" });
            setCategoryForm({ name: '', status: 'active', desc: '' });
            setIsCategoryDialogOpen(false);
        } catch (e) {
            console.error("Save catalog category error:", e);
            toast({ variant: 'destructive', title: "Sync Failed" });
        } finally {
            setIsSaving(false);
        }
    };

    const handleSaveProduct = async (statusOverride?: string) => {
        const cleanName = (formData.name || '').trim().slice(0, 200);
        if (!cleanName) {
            toast({
                variant: 'destructive',
                title: 'Item Name Required',
                description: 'Kripya Step 1 (Identity) me item ka naam enter karein.',
            });
            setWizardStep(1);
            return;
        }

        setIsSaving(true);

        const finalStatus = (statusOverride || formData.status || 'PUBLISHED').slice(0, 32);
        const cleanType = (formData.type || 'Product').trim().slice(0, 64);
        const cleanSku = (formData.sku || '').trim().slice(0, 64);
        const cleanCategory = (formData.category || 'General').trim().slice(0, 100);
        const cleanArtistName = (formData.artistName || '').trim().slice(0, 100);
        const cleanArtistId = (formData.artistId || '').trim().slice(0, 100);
        const cleanDescription = (formData.description || '').trim().slice(0, 2000);
        const cleanImages = (Array.isArray(formData.images) ? formData.images : [])
            .filter((img) => typeof img === 'string' && img.trim().length > 0)
            .slice(0, 20);
        const cleanPrice = String(formData.price ?? '').trim();
        const cleanMrp = String(formData.mrp ?? '').trim();
        const cleanStock = String(formData.stock ?? 'In Stock').trim().slice(0, 64);
        const cleanVariants = (Array.isArray(formData.variants) ? formData.variants : [])
            .filter((v) => v && (v.label || v.value))
            .slice(0, 30)
            .map((v, idx) => ({
                id: v.id || `var-${idx + 1}`,
                label: String(v.label || 'Option').slice(0, 60),
                value: String(v.value || '').slice(0, 100),
                price: String(v.price ?? '').slice(0, 24),
            }));

        const payload: Record<string, any> = {
            name: cleanName,
            type: cleanType,
            sku: cleanSku,
            category: cleanCategory,
            artistId: cleanArtistId,
            artistName: cleanArtistName,
            description: cleanDescription,
            images: cleanImages,
            mrp: cleanMrp,
            price: cleanPrice,
            gstRate: String(formData.gstRate ?? '0').slice(0, 16),
            stock: cleanStock,
            unit: String(formData.unit || 'pcs').slice(0, 32),
            minOrderQty: String(formData.minOrderQty || '1').slice(0, 16),
            deliveryType: String(formData.deliveryType || 'Both Delivery & Pickup').slice(0, 64),
            variants: cleanVariants,
            bookingEnabled: Boolean(formData.bookingEnabled),
            duration: String(formData.duration || '').slice(0, 64),
            serviceMode: String(formData.serviceMode || '').slice(0, 64),
            bookingNotes: String(formData.bookingNotes || '').slice(0, 500),
            status: finalStatus,
            isDhamakaOffer: Boolean(formData.isDhamakaOffer),
            updatedAt: serverTimestamp(),
        };

        if (formData.googlePhotoId) {
            payload.googlePhotoId = formData.googlePhotoId;
            payload.source = formData.source || 'google_business';
        }

        try {
            let savedDocId = formData.id || '';
            const canWriteCloud = Boolean(firestore && targetUid && user && !user.isAnonymous);
            const nowMs = Date.now();

            if (canWriteCloud && firestore && targetUid) {
                const isExistingLocal = savedDocId.startsWith('local-');
                if (savedDocId && !isExistingLocal) {
                    await updateDoc(doc(firestore, 'users', targetUid, 'items', savedDocId), payload);
                } else {
                    const oldLocalId = isExistingLocal ? savedDocId : '';
                    const docRef = await addDoc(collection(firestore, 'users', targetUid, 'items'), {
                        ...payload,
                        createdAt: serverTimestamp(),
                    });
                    savedDocId = docRef.id;
                    if (oldLocalId) {
                        setLocalItems(removeLocalCatalogItem(oldLocalId));
                    }
                }
            } else {
                // Guest / unauthenticated preview: persist locally so item ALWAYS appears in Catalog & My Live Shop
                if (!savedDocId) {
                    savedDocId = `local-${nowMs}-${Math.random().toString(36).slice(2, 7)}`;
                }
                const localRecord: LocalCatalogItem = {
                    ...payload,
                    id: savedDocId,
                    createdAtMs: Number(formData.createdAt || nowMs),
                    updatedAtMs: nowMs,
                    isLocalOnly: true,
                };
                delete localRecord.updatedAt;
                delete localRecord.createdAt;
                setLocalItems(upsertLocalCatalogItem(localRecord));
            }

            // If this item is linked to a Google Business photo, sync all updated details back to businessDetails.googleCataloguePhotos
            const matchingGooglePhoto = rawGooglePhotos.find(
                (p: any) =>
                    (formData.googlePhotoId && p.id === formData.googlePhotoId) ||
                    (formData.googlePhotoUri && p.uri === formData.googlePhotoUri) ||
                    (cleanImages[0] && p.uri === cleanImages[0]) ||
                    (savedDocId && p.catalogItemId === savedDocId)
            );

            if (matchingGooglePhoto || formData.googlePhotoId) {
                const baseList = rawGooglePhotos.map((p: any, idx: number) => ({
                    id: p.id || `gp-${idx}`,
                    uri: p.uri,
                    title: p.title || `${businessDetails.name || 'Google'} Item #${idx + 1}`,
                    widthPx: p.widthPx,
                    heightPx: p.heightPx,
                    attribution: p.attribution,
                    price: p.price,
                    mrp: p.mrp,
                    category: p.category,
                    type: p.type,
                    sku: p.sku,
                    stock: p.stock,
                    description: p.description,
                    status: p.status,
                    isDhamakaOffer: p.isDhamakaOffer,
                    catalogItemId: p.catalogItemId,
                }));

                const updatedGooglePhotos = baseList.map((p: any) =>
                    (formData.googlePhotoId && p.id === formData.googlePhotoId) ||
                    (formData.googlePhotoUri && p.uri === formData.googlePhotoUri) ||
                    (matchingGooglePhoto && p.uri === matchingGooglePhoto.uri)
                        ? {
                              ...p,
                              uri: cleanImages[0] || p.uri,
                              title: cleanName,
                              price: cleanPrice,
                              mrp: cleanMrp,
                              category: cleanCategory,
                              type: cleanType,
                              sku: cleanSku,
                              stock: cleanStock,
                              description: cleanDescription,
                              status: finalStatus,
                              isDhamakaOffer: Boolean(formData.isDhamakaOffer),
                              catalogItemId: savedDocId || p.catalogItemId || '',
                          }
                        : p
                );

                const nextBusinessDetails = {
                    ...businessDetails,
                    googleCataloguePhotos: updatedGooglePhotos,
                };

                setBusinessDetails(nextBusinessDetails);

                if (firestore && targetUid && user && !user.isAnonymous) {
                    await setDoc(
                        doc(firestore, 'users', targetUid),
                        { businessDetails: nextBusinessDetails, updatedAt: serverTimestamp() },
                        { merge: true }
                    );
                } else if (typeof window !== 'undefined') {
                    try {
                        window.sessionStorage.setItem(
                            'dmb_guest_business_details',
                            JSON.stringify(nextBusinessDetails)
                        );
                    } catch {
                        // ignore storage quota errors
                    }
                }
            }

            toast({
                title: 'Item Saved & Live ✓',
                description: `${cleanName}${cleanPrice ? ` (₹${cleanPrice})` : ''} — ${finalStatus === 'PUBLISHED' ? 'Catalog aur My Live Shop dono me dikh raha hai.' : 'Draft me save ho gaya.'}`,
            });
            setIsWizardOpen(false);
            resetProductForm();
            setFilterStatus('ALL');
            setFilterType('ALL');
            setViewMode('list');
        } catch (e: any) {
            console.error("[CATALOG_SAVE] Sync Failed:", e);
            toast({
                variant: 'destructive',
                title: "Save Failed",
                description: e?.message || "Cloud link interrupted.",
            });
        } finally {
            setIsSaving(false);
        }
    };

    const resetProductForm = () => {
        setFormData(initialProductState);
        setImageUrlInput('');
        setCustomCategoryMode(false);
        setNewVariantDraft({ label: 'Size', value: '', price: '' });
        setWizardStep(1);
    };

    const openItemInFullWizard = (item: any) => {
        // Handle both Firestore items and unlinked Google imported items seamlessly in the full 7-step manual wizard
        const gRef = item._googleItemRef;
        const linkedGoogle = !gRef
            ? googleImportedItems.find(
                  (g) =>
                      (item.googlePhotoId && g.id === item.googlePhotoId) ||
                      (g.catalogItemId && g.catalogItemId === item.id) ||
                      (Array.isArray(item.images) && item.images[0] === g.uri)
              )
            : gRef;

        const existingCategory = item.category || linkedGoogle?.category || businessDetails.category || 'General';
        setCustomCategoryMode(false);
        setFormData({
            ...initialProductState,
            id: gRef ? (gRef.catalogItemId || undefined) : item.id,
            createdAt: item.createdAt,
            googlePhotoId: item.googlePhotoId || linkedGoogle?.id || undefined,
            googlePhotoUri: linkedGoogle?.uri || (Array.isArray(item.images) ? item.images[0] : item.uri) || undefined,
            source: item.source || (linkedGoogle ? 'google_business' : undefined),
            name: item.name || linkedGoogle?.name || '',
            sku: item.sku && item.sku !== 'GOOGLE-IMPORT' ? item.sku : (linkedGoogle?.sku || ''),
            type: item.type || linkedGoogle?.type || 'Product',
            category: existingCategory,
            artistId: item.artistId || '',
            artistName: item.artistName || '',
            description: item.description || linkedGoogle?.description || '',
            images: Array.isArray(item.images) && item.images.length > 0
                ? item.images
                : (linkedGoogle?.uri ? [linkedGoogle.uri] : (item.uri ? [item.uri] : [])),
            mrp: item.mrp !== undefined && item.mrp !== null ? String(item.mrp) : (linkedGoogle?.mrp || ''),
            price: item.price !== undefined && item.price !== null ? String(item.price) : (linkedGoogle?.price || ''),
            gstRate: item.gstRate !== undefined && item.gstRate !== null ? String(item.gstRate) : '0',
            stock: item.stock !== undefined && item.stock !== null ? String(item.stock) : (linkedGoogle?.stock || 'In Stock'),
            unit: item.unit || 'pcs',
            minOrderQty: item.minOrderQty ? String(item.minOrderQty) : '1',
            deliveryType: item.deliveryType || 'Both Delivery & Pickup',
            variants: Array.isArray(item.variants) ? item.variants : [],
            bookingEnabled: Boolean(item.bookingEnabled || item.type === 'Service' || item.type === 'Appointment'),
            duration: item.duration || '1 Hour',
            serviceMode: item.serviceMode || 'At Store / Studio',
            bookingNotes: item.bookingNotes || '',
            status: item.status || 'PUBLISHED',
            isDhamakaOffer: Boolean(item.isDhamakaOffer ?? linkedGoogle?.isDhamakaOffer ?? false),
        });
        setImageUrlInput('');
        setNewVariantDraft({ label: 'Size', value: '', price: '' });
        setWizardStep(1);
        setIsWizardOpen(true);
    };

    const handleEdit = (item: any) => {
        openItemInFullWizard(item);
    };

    const openGoogleItemEditor = (googleItem: any) => {
        openItemInFullWizard({
            id: googleItem.catalogItemId || undefined,
            name: googleItem.name,
            sku: googleItem.sku || '',
            type: googleItem.type || 'Product',
            category: googleItem.category || businessDetails.category || 'General',
            description: googleItem.description || '',
            images: [googleItem.uri],
            price: googleItem.price || '',
            mrp: googleItem.mrp || '',
            stock: googleItem.stock || 'In Stock',
            status: googleItem.isConfigured ? 'PUBLISHED' : 'DRAFT',
            isDhamakaOffer: Boolean(googleItem.isDhamakaOffer),
            googlePhotoId: googleItem.id,
            source: 'google_business',
            _googleItemRef: googleItem,
        });
    };

    const handleDelete = async (id: string) => {
        if (id.startsWith('local-')) {
            setLocalItems(removeLocalCatalogItem(id));
            toast({ title: "Item Deleted", variant: 'destructive' });
            return;
        }
        if (!firestore || !targetUid) {
            setLocalItems(removeLocalCatalogItem(id));
            toast({ title: "Item Deleted", variant: 'destructive' });
            return;
        }
        try {
            await deleteDoc(doc(firestore, 'users', targetUid, 'items', id));
            setLocalItems(removeLocalCatalogItem(id));
            toast({ title: "Item Deleted", variant: 'destructive' });
        } catch (e) { console.error("Delete catalog item error:", e); toast({ variant: 'destructive', title: "Delete Failed" }); }
    };

    const handleAddVariant = () => {
        const val = newVariantDraft.value.trim();
        if (!val) {
            toast({ variant: 'destructive', title: 'Variant Value Required', description: 'Jaise Large, Red, ya Bridal Pack likhein.' });
            return;
        }
        setFormData((prev) => ({
            ...prev,
            variants: [
                ...prev.variants,
                {
                    id: `var-${Date.now()}`,
                    label: newVariantDraft.label.trim() || 'Option',
                    value: val,
                    price: newVariantDraft.price.trim() || prev.price || '',
                },
            ],
        }));
        setNewVariantDraft({ label: newVariantDraft.label || 'Size', value: '', price: '' });
    };

    const handleRemoveVariant = (variantId: string) => {
        setFormData((prev) => ({
            ...prev,
            variants: prev.variants.filter((v) => v.id !== variantId),
        }));
    };

    const handleAddImageUrl = () => {
        const cleanUrl = imageUrlInput.trim();
        if (!cleanUrl) return;
        if (formData.images.length >= 20) {
            toast({ variant: 'destructive', title: 'Limit Reached', description: 'Maximum 20 photos allowed per item.' });
            return;
        }
        setFormData((prev) => ({ ...prev, images: [...prev.images, cleanUrl] }));
        setImageUrlInput('');
    };

    const filteredItems = useMemo(() => {
        return combinedCatalogItems.filter(item => {
            const matchesSearch =
                (item.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                (item.sku || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                (item.category || '').toLowerCase().includes(searchQuery.toLowerCase());
            const matchesStatus = filterStatus === 'ALL' || item.status === filterStatus;
            const matchesType = filterType === 'ALL' || item.type === filterType;
            return matchesSearch && matchesStatus && matchesType;
        });
    }, [combinedCatalogItems, searchQuery, filterStatus, filterType]);

    const ActionButton = ({ icon: Icon, label, onClick, color, badge }: any) => (
        <button onClick={onClick} className={cn("p-6 rounded-3xl border-4 border-black bg-white dark:bg-[#161b22] flex items-center gap-6 group transition-all hover:scale-[1.03] active:scale-95 shadow-xl text-left border-b-[12px] border-black hover:border-blue-600 h-full relative overflow-hidden", color)}>
            <div className="absolute top-[-10px] right-[-10px] p-4 opacity-5 group-hover:rotate-12 transition-transform duration-700"><Icon className="w-20 h-20" /></div>
            <div className="p-4 rounded-2xl shadow-xl bg-white/20 flex items-center justify-center shrink-0 border-2 border-white/30"><Icon className="w-8 h-8 text-current" /></div>
            <div className="space-y-1 overflow-hidden relative z-10">
                <h4 className="text-xl font-black italic uppercase leading-none">{label}</h4>
                <p className="text-[9px] font-bold uppercase tracking-widest opacity-60">Quick Create</p>
                {badge !== undefined && <Badge className="absolute top-[-20px] right-0 bg-red-600 text-white font-black text-[7px]">{badge}</Badge>}
            </div>
        </button>
    );

    const NavNode = ({ icon: Icon, label, active, onClick, color = "text-white" }: any) => (
        <div onClick={onClick} className={cn(
            "flex items-center gap-3 px-4 h-full cursor-pointer transition-all relative border-b-4 border-transparent text-left",
            active ? "bg-white/5 border-blue-600 shadow-xl" : "hover:bg-white/5"
        )}>
            <Icon className={cn("w-4 h-4", active ? "text-blue-500" : color)} />
            <span className={cn("text-[10px] font-black uppercase tracking-widest hidden lg:block", active ? "text-white" : "text-gray-400")}>{label}</span>
        </div>
    );

    const StatNode = ({ label, value, icon: Icon, color, bg }: any) => (
        <Card className="bg-[#161b22] border-none rounded-2xl p-4 shadow-xl relative overflow-hidden group border-b-4 border-black transition-all hover:-translate-y-1 cursor-pointer active:translate-y-0 active:shadow-none text-left">
            <div className={cn("absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r", color.replace('text-', 'from-').concat(' to-transparent'))}></div>
            <div className="flex flex-col items-center text-center space-y-2 relative z-10">
                <div className={cn("p-2 rounded-xl shadow-xl transition-all group-hover:rotate-12 group-hover:scale-110", bg)}>
                    <Icon className={cn("w-6 h-6", color)} />
                </div>
                <div className="space-y-0.5">
                    <p className="text-[8px] font-black text-gray-500 uppercase tracking-widest leading-none">{label}</p>
                    <h3 className={cn("text-xl font-black italic tracking-tighter leading-none mt-1", color)}>{value}</h3>
                </div>
            </div>
        </Card>
    );

    return (
        <div className="h-full bg-slate-50 dark:bg-[#0a0a0b] flex flex-col transition-all duration-500 text-left font-sans overflow-hidden">
            
            <div className="h-14 sm:h-16 bg-[#161b22] border-b-[4px] border-black flex items-center justify-between px-4 sm:px-10 shrink-0 z-[200] shadow-xl">
                <div className="flex items-center gap-6 sm:gap-10 overflow-x-auto no-scrollbar h-full">
                    <NavNode icon={Home} label="Home" active={viewMode === 'dashboard'} onClick={() => setViewMode('dashboard')} />
                    <NavNode icon={ImageIcon} label={`Google Imports (${googleImportedItems.length})`} active={viewMode === 'google'} onClick={() => setViewMode('google')} color="text-emerald-400" />
                    <NavNode icon={PlusCircle} label="New Product" onClick={() => { resetProductForm(); setIsWizardOpen(true); }} />
                    <NavNode icon={Layout} label="Sale / Multi Select" onClick={() => setHomeScreen('My Catalogue')} color="text-pink-500" />
                    <div className="h-6 w-[2px] bg-white/10 hidden sm:block"></div>
                    <NavNode icon={History} label="Review Queue" active={filterStatus === 'READY FOR REVIEW' && viewMode === 'list'} onClick={() => {setFilterStatus('READY FOR REVIEW'); setViewMode('list');}} color="text-orange-500" />
                    <NavNode icon={CheckCircle2} label="Published" active={filterStatus === 'PUBLISHED' && viewMode === 'list'} onClick={() => {setFilterStatus('PUBLISHED'); setViewMode('list');}} color="text-green-500" />
                    <NavNode icon={FileText} label="Drafts" active={filterStatus === 'DRAFT' && viewMode === 'list'} onClick={() => {setFilterStatus('DRAFT'); setViewMode('list');}} color="text-yellow-500" />
                </div>
                <Badge className="bg-blue-600 text-white border-none font-black text-[9px] uppercase">CATALOGUE MANAGER</Badge>
            </div>

            <ScrollArea className="flex-1">
                <div className="p-4 sm:p-10 max-w-[1750px] mx-auto space-y-12 pb-48">
                    
                    {viewMode === 'dashboard' && (
                        <div className="space-y-12 animate-in fade-in duration-700">
                            
                            <div className="flex flex-col md:flex-row items-center justify-between gap-6 border-b-2 border-black/5 pb-10">
                                <div className="flex items-center gap-6">
                                    <div className="p-4 bg-blue-600 rounded-[1.5rem] shadow-xl transform rotate-3 border-2 border-white/20"><LayoutGrid className="w-10 h-10 text-white" /></div>
                                    <div className="text-left">
                                        <h2 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter leading-none text-foreground">Catalogue Manager Hub</h2>
                                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-2 italic">Professional Logistics & Neural Inventory Sync</p>
                                    </div>
                                </div>
                                <div className="flex flex-wrap items-center gap-4">
                                    <Button onClick={() => toast({title: "Scanning All Nodes..."})} variant="outline" className="h-14 px-8 border-4 border-black font-black uppercase text-xs rounded-xl shadow-xl bg-white dark:bg-black/40"><ShieldCheck className="mr-2 w-5 h-5"/> Check Catalogue</Button>
                                    <Button onClick={() => { resetProductForm(); setIsWizardOpen(true); }} className="h-14 px-8 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-xs rounded-xl shadow-xl border-b-8 border-blue-950 active:border-b-0 transition-all"><Plus className="mr-2 w-5 h-5"/> Add Item</Button>
                                    <Button className="h-14 px-10 bg-[#FF8C00] hover:bg-orange-600 text-black font-black uppercase text-xs rounded-xl shadow-xl border-b-8 border-orange-950 active:border-b-0 transition-all">➤ POST / PUBLISH</Button>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 lg:grid-cols-6 gap-4 sm:gap-6">
                                <StatNode label="Total Assets" value={stats.total} icon={Package} color="text-blue-500" bg="bg-blue-500/10" />
                                <StatNode label="Live Signals" value={stats.published} icon={CheckCircle2} color="text-emerald-500" bg="bg-emerald-500/10" />
                                <StatNode label="Review Queue" value={stats.review} icon={History} color="text-orange-500" bg="bg-orange-500/10" />
                                <StatNode label="Draft Nodes" value={stats.drafts} icon={FileText} color="text-yellow-500" bg="bg-yellow-500/10" />
                                <StatNode label="Unpublished" value={stats.unpublished} icon={Ban} color="text-red-500" bg="bg-red-500/10" />
                                <StatNode label="Dhamaka" value={stats.dhamaka} icon={Flame} color="text-[#FFCC33]" bg="bg-orange-500/10" />
                            </div>

                            <div className="grid grid-cols-1 xl:grid-cols-12 gap-10">
                                {/* Primary Left Column: Google Imported Items RIGHT HERE + Quick Actions */}
                                <div className="xl:col-span-8 space-y-10 text-left">
                                    {/* 🔱 GOOGLE IMPORTED ITEMS — SHOWN DIRECTLY IN THE SELECTED CATALOG MANAGE CARD 🔱 */}
                                    <Card className="bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[2.5rem] p-6 sm:p-10 shadow-2xl border-b-[16px] border-black space-y-6">
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-2 border-black/10 dark:border-white/10 pb-5">
                                            <div className="space-y-1">
                                                <div className="flex items-center gap-2">
                                                    <Badge className="bg-emerald-600 text-white border-none font-bold text-[10px] uppercase px-2.5 py-0.5 rounded-md">
                                                        Google Imported Items
                                                    </Badge>
                                                    <span className="text-xs font-mono font-semibold text-muted-foreground">
                                                        {googleImportedItems.length} synced with My Catalogue
                                                    </span>
                                                </div>
                                                <h3 className="text-xl sm:text-2xl font-black italic uppercase tracking-tighter text-foreground">
                                                    Google Imported Catalogue Items
                                                </h3>
                                                <p className="text-xs text-muted-foreground">
                                                    Jo items Google se import hoke My Catalogue me dikh rahe hain, un sabka price aur details yaha se edit karke save karein.
                                                </p>
                                            </div>
                                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    onClick={() => { setFilterStatus('ALL'); setViewMode('list'); }}
                                                    className="h-10 px-4 border-2 border-black rounded-xl font-bold text-xs"
                                                >
                                                    All Items ({combinedCatalogItems.length})
                                                </Button>
                                                <Button
                                                    type="button"
                                                    onClick={() => setHomeScreen('My Catalogue')}
                                                    className="h-10 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs"
                                                >
                                                    Open My Catalogue
                                                </Button>
                                            </div>
                                        </div>

                                        {googleImportedItems.length > 0 ? (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                                                {googleImportedItems.map((item) => (
                                                    <div
                                                        key={item.id}
                                                        className="rounded-2xl border-2 border-black/15 dark:border-white/15 bg-slate-50/70 dark:bg-black/30 overflow-hidden flex flex-col justify-between group hover:border-blue-600 transition-all"
                                                    >
                                                        <div>
                                                            <div className="relative aspect-[4/3] w-full bg-slate-900 overflow-hidden">
                                                                <img
                                                                    src={item.uri}
                                                                    alt={item.name}
                                                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                                                />
                                                                <div className="absolute top-2.5 left-2.5">
                                                                    <Badge className={cn(
                                                                        "border-none text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-md",
                                                                        item.isConfigured ? "bg-emerald-600 text-white" : "bg-amber-500 text-black"
                                                                    )}>
                                                                        {item.isConfigured ? 'Published ✓' : 'Price Pending'}
                                                                    </Badge>
                                                                </div>
                                                            </div>
                                                            <div className="p-4 space-y-1.5">
                                                                <p className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 truncate">
                                                                    {item.category} · {item.type}
                                                                </p>
                                                                <h4 className="text-sm font-bold text-foreground line-clamp-1">
                                                                    {item.name}
                                                                </h4>
                                                                <p className="text-xs text-muted-foreground line-clamp-2">
                                                                    {item.description || 'Price aur description add karne ke liye Edit click karein.'}
                                                                </p>
                                                                <div className="flex items-baseline gap-2 pt-1">
                                                                    {item.price ? (
                                                                        <>
                                                                            <span className="text-lg font-black text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
                                                                                ₹{Number(item.price).toLocaleString()}
                                                                            </span>
                                                                            {item.mrp && Number(item.mrp) > Number(item.price) && (
                                                                                <span className="text-xs text-muted-foreground line-through font-mono tabular-nums">
                                                                                    ₹{Number(item.mrp).toLocaleString()}
                                                                                </span>
                                                                            )}
                                                                        </>
                                                                    ) : (
                                                                        <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                                                                            Price not set yet
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <div className="px-4 pb-4">
                                                            <Button
                                                                type="button"
                                                                onClick={() => openGoogleItemEditor(item)}
                                                                className="w-full h-10 rounded-xl bg-slate-900 hover:bg-blue-600 dark:bg-white dark:text-slate-950 dark:hover:bg-blue-600 dark:hover:text-white text-white font-bold text-xs transition-colors"
                                                            >
                                                                <Edit className="w-3.5 h-3.5 mr-1.5" />
                                                                {item.isConfigured ? 'Edit Price & Details' : 'Add Price & Details'}
                                                            </Button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <div className="rounded-2xl border border-dashed border-black/20 dark:border-white/15 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-50/50 dark:bg-white/[0.02]">
                                                <div className="space-y-1">
                                                    <p className="text-sm font-bold text-foreground">
                                                        Abhi koi Google My Business photo/item import nahi hai
                                                    </p>
                                                    <p className="text-xs text-muted-foreground">
                                                        Settings me jaakar Google Business data import karein — saare items yahin show ho jayenge.
                                                    </p>
                                                </div>
                                                <Button
                                                    type="button"
                                                    onClick={() => setHomeScreen('Settings')}
                                                    className="h-10 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shrink-0"
                                                >
                                                    Import from Google
                                                </Button>
                                            </div>
                                        )}
                                    </Card>

                                    <Card className="bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[3rem] p-8 sm:p-12 shadow-2xl border-b-[20px] border-black">
                                        <div className="flex items-center justify-between mb-10 pb-6 border-b-4 border-black/5">
                                            <div className="space-y-1">
                                                <h3 className="text-2xl font-black italic uppercase tracking-tighter">Quick Actions</h3>
                                                <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest italic">Fast Identity Enrollment</p>
                                            </div>
                                            <Button variant="ghost" className="text-[10px] font-black uppercase text-blue-500" onClick={() => setViewMode('list')}>View All</Button>
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                                            <ActionButton onClick={() => { resetProductForm(); setFormData(p => ({...p, type: 'Product'})); setIsWizardOpen(true); }} icon={Package} label="📦 Product" color="bg-blue-600/5 text-blue-600" />
                                            <ActionButton onClick={() => { resetProductForm(); setFormData(p => ({...p, type: 'Service'})); setIsWizardOpen(true); }} icon={Zap} label="🛠 Service" color="bg-purple-600/5 text-purple-600" />
                                            <ActionButton onClick={() => { resetProductForm(); setFormData(p => ({...p, type: 'Product + Service'})); setIsWizardOpen(true); }} icon={Link2} label="🔗 Prod + Serv" color="bg-indigo-600/5 text-indigo-600" />
                                            <ActionButton onClick={() => { resetProductForm(); setFormData(p => ({...p, type: 'Combo'})); setIsWizardOpen(true); }} icon={Gift} label="🎁 Package" color="bg-pink-600/5 text-pink-600" />
                                            <ActionButton onClick={() => setHomeScreen('My Catalogue')} icon={Layout} label="🛒 Multi Sale" color="bg-emerald-600/5 text-emerald-600" />
                                            <ActionButton onClick={() => toast({title: "Importing CSV Node..."})} icon={FileUp} label="⇧ Bulk Upload" color="bg-slate-600/5 text-slate-600" />
                                        </div>
                                    </Card>
                                </div>

                                {/* Review Queue Card */}
                                <div className="xl:col-span-4 space-y-8 text-left">
                                    <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-0 overflow-hidden shadow-2xl border-b-[15px] border-black flex flex-col h-full">
                                        <div className="p-8 border-b-4 border-black/5 bg-black/[0.02] flex items-center justify-between">
                                            <div className="flex items-center gap-4">
                                                <History className="w-6 h-6 text-orange-500" />
                                                <h3 className="text-xl font-black italic uppercase text-white tracking-tighter">Review Queue</h3>
                                            </div>
                                            <Badge className="bg-orange-600 text-white font-black text-[8px] h-6 px-3">{stats.review}</Badge>
                                        </div>
                                        <ScrollArea className="flex-1 max-h-[500px]">
                                            <div className="divide-y-2 divide-white/5">
                                                {items?.filter(i => i.status === 'READY FOR REVIEW' || i.status === 'UNDER REVIEW').map(item => (
                                                    <div key={item.id} className="p-6 flex items-center justify-between group hover:bg-white/[0.02] transition-colors">
                                                        <div className="flex flex-col gap-1 overflow-hidden">
                                                            <span className="font-black italic uppercase text-sm text-white truncate">{item.name}</span>
                                                            <div className="flex items-center gap-3">
                                                                <span className="text-[8px] font-bold text-gray-500 uppercase">{item.status}</span>
                                                            </div>
                                                        </div>
                                                        <Button onClick={() => handleEdit(item)} className="h-9 px-4 bg-white/5 text-blue-400 font-black uppercase text-[8px] rounded-lg border-2 border-transparent hover:border-blue-600 transition-all">Review</Button>
                                                    </div>
                                                ))}
                                                {stats.review === 0 && <div className="py-20 text-center opacity-20 italic font-black uppercase text-gray-500 tracking-[0.2em]">Queue Empty</div>}
                                            </div>
                                        </ScrollArea>
                                    </Card>
                                </div>
                            </div>
                        </div>
                    )}

                    {viewMode === 'google' && (
                        <div className="space-y-8 animate-in fade-in duration-500 text-left">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-4 border-black pb-6">
                                <div className="flex items-center gap-4">
                                    <Button onClick={() => setViewMode('dashboard')} variant="ghost" size="icon" className="h-12 w-12 rounded-xl bg-black/5">
                                        <ArrowLeft className="w-6 h-6" />
                                    </Button>
                                    <div>
                                        <h2 className="text-2xl sm:text-4xl font-black italic uppercase tracking-tighter text-foreground leading-none">
                                            Google Imported Items
                                        </h2>
                                        <p className="text-xs text-muted-foreground mt-1">
                                            Set price, MRP, category &amp; details for each imported Google item to publish in My Catalogue
                                        </p>
                                    </div>
                                </div>
                                <Button
                                    type="button"
                                    onClick={() => setHomeScreen('My Catalogue')}
                                    className="h-11 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs"
                                >
                                    View in My Catalogue
                                </Button>
                            </div>

                            {googleImportedItems.length > 0 ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                                    {googleImportedItems.map((item) => (
                                        <Card
                                            key={item.id}
                                            className="bg-white dark:bg-[#161b22] border-2 border-black rounded-2xl overflow-hidden shadow-lg flex flex-col justify-between"
                                        >
                                            <div>
                                                <div className="relative aspect-[4/3] w-full bg-slate-900 overflow-hidden">
                                                    <img src={item.uri} alt={item.name} className="w-full h-full object-cover" />
                                                    <div className="absolute top-3 left-3">
                                                        <Badge className={cn(
                                                            "border-none text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-md",
                                                            item.isConfigured ? "bg-emerald-600 text-white" : "bg-amber-500 text-black"
                                                        )}>
                                                            {item.isConfigured ? 'Live in Catalogue' : 'Price Pending'}
                                                        </Badge>
                                                    </div>
                                                </div>
                                                <div className="p-4 space-y-1.5">
                                                    <p className="text-[10px] font-bold uppercase text-blue-600 dark:text-blue-400">
                                                        {item.category} · {item.type}
                                                    </p>
                                                    <h4 className="text-base font-bold text-foreground line-clamp-1">{item.name}</h4>
                                                    <p className="text-xs text-muted-foreground line-clamp-2">
                                                        {item.description || 'Tap Edit to add description, price & details.'}
                                                    </p>
                                                    <div className="flex items-baseline gap-2 pt-1.5">
                                                        {item.price ? (
                                                            <>
                                                                <span className="text-xl font-black text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
                                                                    ₹{Number(item.price).toLocaleString()}
                                                                </span>
                                                                {item.mrp && Number(item.mrp) > Number(item.price) && (
                                                                    <span className="text-xs text-muted-foreground line-through font-mono tabular-nums">
                                                                        ₹{Number(item.mrp).toLocaleString()}
                                                                    </span>
                                                                )}
                                                            </>
                                                        ) : (
                                                            <span className="text-xs font-semibold text-amber-600">Price not set</span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="p-4 pt-0">
                                                <Button
                                                    type="button"
                                                    onClick={() => openGoogleItemEditor(item)}
                                                    className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs"
                                                >
                                                    <Edit className="w-4 h-4 mr-1.5" />
                                                    {item.isConfigured ? 'Edit Price & Details' : 'Set Price & Save'}
                                                </Button>
                                            </div>
                                        </Card>
                                    ))}
                                </div>
                            ) : (
                                <Card className="p-10 text-center space-y-4 border-2 border-dashed border-black/20 rounded-2xl">
                                    <p className="text-base font-bold text-foreground">No Google Imported Items Found</p>
                                    <p className="text-xs text-muted-foreground max-w-md mx-auto">
                                        Import your business photos from Google My Business in Settings, then manage their prices and details right here.
                                    </p>
                                    <Button onClick={() => setHomeScreen('Settings')} className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs">
                                        Go to Google Business Import
                                    </Button>
                                </Card>
                            )}
                        </div>
                    )}

                    {viewMode === 'list' && (
                        <div className="space-y-10 animate-in fade-in duration-700 text-left">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-4 border-black pb-8">
                                <div className="flex items-center gap-6">
                                    <Button onClick={() => setViewMode('dashboard')} variant="ghost" size="icon" className="h-12 w-12 rounded-xl bg-black/5"><ArrowLeft className="w-6 h-6"/></Button>
                                    <div className="space-y-1">
                                        <h2 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter text-foreground leading-none">All Catalogue Items</h2>
                                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-2 italic">Kisi bhi item par click karke Name, Price, Photos, Variants, Stock &amp; Booking edit karein • Filter: {filterStatus}</p>
                                    </div>
                                </div>
                                <div className="flex flex-wrap items-center gap-3 shrink-0">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setHomeScreen('My Catalogue')}
                                        className="h-12 px-5 border-2 border-emerald-600 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 font-black uppercase text-xs rounded-xl shrink-0"
                                    >
                                        <Eye className="w-4 h-4 mr-2" /> Open My Live Shop
                                    </Button>
                                    <Button
                                        type="button"
                                        onClick={() => { resetProductForm(); setIsWizardOpen(true); }}
                                        className="h-12 px-6 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-xs rounded-xl shadow-lg shrink-0"
                                    >
                                        <Plus className="w-4 h-4 mr-2" /> Add Manual Item
                                    </Button>
                                </div>
                            </div>
                            
                            <Card className="bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[3rem] overflow-hidden shadow-2xl border-b-[20px] border-black">
                                <div className="p-8 border-b-4 border-black/5 bg-black/[0.02] flex flex-col md:flex-row items-center justify-between gap-6">
                                    <div className="relative group flex-1 w-full md:w-80">
                                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 group-focus-within:text-blue-600 transition-colors" />
                                        <Input placeholder="Search identity node..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="h-12 pl-12 bg-[#f8f9fa] dark:bg-black/40 border-2 border-black rounded-xl font-bold uppercase text-[10px]" />
                                    </div>
                                    <div className="flex gap-4">
                                        <Select value={filterType} onValueChange={setFilterType}>
                                            <SelectTrigger className="h-12 w-full sm:w-44 bg-[#f8f9fa] dark:bg-black/40 border-2 border-black rounded-xl font-black uppercase text-[10px]"><SelectValue placeholder="All Types" /></SelectTrigger>
                                            <SelectContent className="bg-white dark:bg-[#161b22] border-4 border-black">
                                                <SelectItem value="ALL">ALL TYPES</SelectItem>
                                                {PRODUCT_TYPES.map(t => <SelectItem key={t.id} value={t.id}>{t.label.toUpperCase()}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                        <Select value={filterStatus} onValueChange={setFilterStatus}>
                                            <SelectTrigger className="h-12 w-full sm:w-44 bg-[#f8f9fa] dark:bg-black/40 border-2 border-black rounded-xl font-black uppercase text-[10px]"><SelectValue placeholder="All Status" /></SelectTrigger>
                                            <SelectContent className="bg-white dark:bg-[#161b22] border-4 border-black">
                                                <SelectItem value="ALL">ALL STATUS</SelectItem>
                                                <SelectItem value="PUBLISHED">PUBLISHED</SelectItem>
                                                <SelectItem value="DRAFT">DRAFTS</SelectItem>
                                                <SelectItem value="READY FOR REVIEW">FOR REVIEW</SelectItem>
                                                <SelectItem value="UNPUBLISHED">UNPUBLISHED</SelectItem>
                                                <SelectItem value="NEEDS CHANGES">NEEDS CHANGES</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>
                                <div className="overflow-x-auto">
                                    <Table>
                                        <TableHeader className="bg-black text-white">
                                            <TableRow className="hover:bg-transparent border-none">
                                                <TableHead className="px-10 py-6 font-black uppercase text-[10px] tracking-widest text-white italic">Item Identity</TableHead>
                                                <TableHead className="font-black uppercase text-[10px] tracking-widest text-white">Type</TableHead>
                                                <TableHead className="font-black uppercase text-[10px] tracking-widest text-white">Price (₹)</TableHead>
                                                <TableHead className="font-black uppercase text-[10px] tracking-widest text-white">Stock</TableHead>
                                                <TableHead className="font-black uppercase text-[10px] tracking-widest text-white">Status</TableHead>
                                                <TableHead className="text-right px-10 font-black uppercase text-[10px] tracking-widest text-white">Actions</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {isLoading ? (
                                                <TableRow><TableCell colSpan={6} className="h-40 text-center"><Loader2 className="animate-spin mx-auto w-10 h-10 text-blue-500" /></TableCell></TableRow>
                                            ) : filteredItems.length === 0 ? (
                                                <TableRow><TableCell colSpan={6} className="h-40 text-center text-sm font-bold text-gray-500">No items added yet. Click &ldquo;Add Manual Item&rdquo; to create your first product or service.</TableCell></TableRow>
                                            ) : filteredItems.map(item => (
                                                <TableRow key={item.id} className="group border-b-2 border-black/5 hover:bg-blue-50/40 dark:hover:bg-white/[0.03] transition-colors">
                                                    <TableCell
                                                        onClick={() => openItemInFullWizard(item)}
                                                        className="px-10 py-6 cursor-pointer"
                                                    >
                                                        <div className="flex items-center gap-5">
                                                            <div className="w-14 h-14 rounded-2xl bg-black/5 flex items-center justify-center border-2 border-black/10 overflow-hidden shrink-0 group-hover:scale-105 group-hover:border-blue-600 transition-all shadow-md">
                                                                {item.images?.[0] ? <img src={item.images[0]} alt={item.name} className="object-cover w-full h-full" /> : <span>{item.type === 'Service' ? '🛠' : '📦'}</span>}
                                                            </div>
                                                            <div className="flex flex-col text-left overflow-hidden">
                                                                <div className="flex items-center gap-2">
                                                                    <span className="text-base sm:text-lg font-black uppercase italic text-foreground group-hover:text-blue-600 transition-colors leading-tight truncate max-w-[260px]">
                                                                        {item.name}
                                                                    </span>
                                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-600/10 text-blue-600 dark:text-blue-400 text-[10px] font-bold shrink-0">
                                                                        <Edit className="w-3 h-3" /> Edit
                                                                    </span>
                                                                </div>
                                                                <div className="flex flex-wrap items-center gap-2 mt-1.5">
                                                                    <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">
                                                                        {item.category || 'General'} · {item.sku && item.sku !== 'GOOGLE-IMPORT' ? item.sku : 'Click to Edit Details'}
                                                                    </span>
                                                                    {item.isGoogleImport && (
                                                                        <Badge className="bg-emerald-600/15 text-emerald-700 dark:text-emerald-400 border-none text-[9px] font-bold uppercase px-2 py-0">
                                                                            Google Import
                                                                        </Badge>
                                                                    )}
                                                                    {item.isDhamakaOffer && (
                                                                        <Badge className="bg-orange-500/15 text-orange-600 border-none text-[9px] font-bold uppercase px-2 py-0">
                                                                            Dhamaka
                                                                        </Badge>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell><Badge variant="outline" className="bg-blue-600/5 text-blue-600 border-none font-black text-[9px] uppercase px-3 h-5">{item.type}</Badge></TableCell>
                                                    <TableCell onClick={() => openItemInFullWizard(item)} className="cursor-pointer">
                                                        {item.price ? (
                                                            <div className="flex flex-col">
                                                                <span className="text-lg font-black italic text-foreground">₹{Number(item.price).toLocaleString()}</span>
                                                                {item.mrp && Number(item.mrp) > Number(item.price) && (
                                                                    <span className="text-[10px] text-muted-foreground line-through">₹{Number(item.mrp).toLocaleString()}</span>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600 underline decoration-dotted">
                                                                <Edit className="w-3 h-3" /> Set Price
                                                            </span>
                                                        )}
                                                    </TableCell>
                                                    <TableCell><span className="text-xs font-bold text-gray-500 uppercase">{item.type === 'Service' || item.type === 'Appointment' ? 'Bookable' : item.stock}</span></TableCell>
                                                    <TableCell><Badge className={cn("px-4 h-6 border-none font-black text-[9px] uppercase", item.status === 'PUBLISHED' ? "bg-emerald-600" : "bg-yellow-500")}>{item.status}</Badge></TableCell>
                                                    <TableCell className="px-10 text-right">
                                                        <div className="flex justify-end items-center gap-2">
                                                            <Button
                                                                type="button"
                                                                onClick={() => openItemInFullWizard(item)}
                                                                className="h-9 px-3.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs shadow-sm"
                                                            >
                                                                <Edit className="w-3.5 h-3.5 mr-1.5"/> Edit Full
                                                            </Button>
                                                            {!item._googleItemRef && firestore && targetUid && (
                                                                item.status === 'PUBLISHED' ? (
                                                                    <Button onClick={() => updateDoc(doc(firestore, 'users', targetUid, 'items', item.id), { status: 'UNPUBLISHED', updatedAt: serverTimestamp() })} variant="ghost" size="icon" title="Unpublish" className="h-9 w-9 bg-black/5 rounded-xl hover:bg-red-600 hover:text-white transition-all"><Ban className="w-4 h-4"/></Button>
                                                                ) : (
                                                                    <Button onClick={() => updateDoc(doc(firestore, 'users', targetUid, 'items', item.id), { status: 'PUBLISHED', updatedAt: serverTimestamp() })} variant="ghost" size="icon" title="Publish" className="h-9 w-9 bg-black/5 rounded-xl hover:bg-emerald-600 hover:text-white transition-all"><Zap className="w-4 h-4"/></Button>
                                                                )
                                                            )}
                                                            {!item._googleItemRef && (
                                                                <Button onClick={() => handleDelete(item.id)} variant="ghost" size="icon" title="Delete" className="h-9 w-9 bg-black/5 rounded-xl hover:bg-red-600 hover:text-white transition-all"><Trash2 className="w-4 h-4"/></Button>
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                            </Card>
                        </div>
                    )}

                    {/* INSTAGRAM AUTO-SYNC VIDEO SLIDERS ON VENDOR CATALOGUE (RESPECTS VISIBILITY TOGGLE) */}
                    <InstagramVideosShowcase location="catalogue" />
                </div>
            </ScrollArea>

            {/* 🔱 FULL SCREEN 7-STEP PRODUCT & SERVICE WIZARD (MANUAL + GOOGLE IMPORTED ITEMS) 🔱 */}
            <Dialog open={isWizardOpen} onOpenChange={(open) => { setIsWizardOpen(open); if (!open) resetProductForm(); }}>
                <DialogContent className="max-w-[100vw] h-screen p-0 m-0 rounded-none border-none flex flex-col bg-white dark:bg-[#0b0e14] z-[1000] animate-in slide-in-from-bottom duration-300">
                    <DialogHeader className="p-4 sm:p-6 bg-black text-white border-b-[6px] border-blue-600 flex flex-row items-center justify-between shrink-0 relative overflow-hidden">
                        <div className="flex items-center gap-4 relative z-10 min-w-0">
                            <Button variant="ghost" size="icon" onClick={() => setIsWizardOpen(false)} className="h-11 w-11 sm:h-12 sm:w-12 rounded-xl bg-white/10 hover:bg-white/20 text-white shrink-0">
                                <ArrowLeft className="w-5 h-5 sm:w-6 sm:h-6" />
                            </Button>
                            <div className="text-left min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <DialogTitle className="text-lg sm:text-3xl font-black italic uppercase tracking-tighter truncate">
                                        {formData.id || formData.googlePhotoId ? 'EDIT CATALOGUE ITEM' : 'ADD NEW ITEM'}
                                    </DialogTitle>
                                    {formData.googlePhotoId && (
                                        <Badge className="bg-emerald-600 text-white border-none text-[10px] font-bold uppercase px-2.5 py-0.5">
                                            Google Synced
                                        </Badge>
                                    )}
                                </div>
                                <DialogDescription className="text-gray-400 font-semibold text-xs mt-0.5 truncate">
                                    Name, Photos, Price, Variants, Inventory &amp; Booking — sabhi features ek jagah edit aur publish karein
                                </DialogDescription>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 sm:gap-3 relative z-10 shrink-0">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => handleSaveProduct('DRAFT')}
                                disabled={isSaving}
                                className="hidden sm:inline-flex h-11 px-4 border-white/20 bg-white/5 hover:bg-white/15 text-white font-bold uppercase text-xs rounded-xl"
                            >
                                Save Draft
                            </Button>
                            <Button
                                type="button"
                                onClick={() => handleSaveProduct('PUBLISHED')}
                                disabled={isSaving}
                                className="h-11 sm:h-12 px-4 sm:px-7 bg-[#00c853] hover:bg-green-600 text-white font-black uppercase rounded-xl shadow-xl text-xs sm:text-sm"
                            >
                                {isSaving ? <Loader2 className="animate-spin mr-2 w-4 h-4" /> : <ShieldCheck className="mr-2 w-4 h-4" />}
                                Save &amp; Publish
                            </Button>
                            <DialogClose asChild>
                                <Button variant="ghost" size="icon" onClick={resetProductForm} className="text-gray-400 hover:text-white">
                                    <X className="w-5 h-5" />
                                </Button>
                            </DialogClose>
                        </div>
                    </DialogHeader>

                    {/* WIZARD PROGRESS BAR (ALL 7 STEPS INTERACTIVE) */}
                    <div className="flex items-center justify-start sm:justify-center gap-2 px-4 py-3 bg-black/[0.04] dark:bg-white/[0.03] border-b border-black/10 shrink-0 overflow-x-auto no-scrollbar">
                        {WIZARD_STEPS.map((s) => (
                            <button
                                type="button"
                                key={s.id}
                                onClick={() => setWizardStep(s.id)}
                                className={cn(
                                    "flex items-center gap-2 px-3.5 sm:px-5 py-2 rounded-xl transition-all cursor-pointer border-b-2 shrink-0",
                                    wizardStep === s.id
                                        ? "bg-blue-600 text-white border-blue-900 shadow-md"
                                        : "bg-white dark:bg-white/5 text-muted-foreground hover:text-foreground border-transparent"
                                )}
                            >
                                <s.icon className="w-4 h-4" />
                                <span className="text-[11px] font-bold uppercase tracking-wider">{s.id}. {s.label}</span>
                            </button>
                        ))}
                    </div>

                    <ScrollArea className="flex-1 bg-[#f0f2f5] dark:bg-[#0d1117] transition-all">
                        <div className="p-5 sm:p-10 max-w-5xl mx-auto space-y-10 pb-36 text-left">
                            {/* STEP 1: IDENTITY & CATEGORIZATION */}
                            {wizardStep === 1 && (
                                <div className="space-y-8 animate-in fade-in duration-300">
                                    <SectionProtocolHeader icon={FileText} title="1. Item Identity & Details" color="text-blue-500" />
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="space-y-2 md:col-span-2">
                                            <Label className="text-xs font-bold uppercase text-muted-foreground">Item Name *</Label>
                                            <Input
                                                value={formData.name}
                                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                                maxLength={200}
                                                className="h-14 bg-white dark:bg-black/40 border-2 border-black/20 dark:border-white/15 rounded-xl font-bold text-lg px-5 focus:border-blue-600 text-foreground"
                                                placeholder="e.g. Bridal Mehandi Package / Gold Necklace Set"
                                            />
                                        </div>

                                        <div className="space-y-2">
                                            <Label className="text-xs font-bold uppercase text-muted-foreground">Item Type</Label>
                                            <Select value={formData.type} onValueChange={(v) => setFormData({ ...formData, type: v })}>
                                                <SelectTrigger className="h-13 bg-white dark:bg-black/40 border-2 border-black/20 dark:border-white/15 rounded-xl font-bold text-sm px-4 text-foreground">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent className="bg-white dark:bg-[#161b22] border-2 border-black z-[1100]">
                                                    {PRODUCT_TYPES.map((t) => (
                                                        <SelectItem key={t.id} value={t.id} className="font-bold text-xs py-3">
                                                            {t.label}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>

                                        <div className="space-y-2">
                                            <div className="flex items-center justify-between">
                                                <Label className="text-xs font-bold uppercase text-muted-foreground">Category</Label>
                                                <button
                                                    type="button"
                                                    onClick={() => setCustomCategoryMode((prev) => !prev)}
                                                    className="text-[11px] font-bold text-blue-600 hover:underline"
                                                >
                                                    {customCategoryMode ? 'Choose from list' : '+ Type custom category'}
                                                </button>
                                            </div>
                                            {customCategoryMode ? (
                                                <Input
                                                    value={formData.category}
                                                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                                                    maxLength={100}
                                                    placeholder="e.g. Bridal, Mehendi, Jewellery, Salon"
                                                    className="h-13 bg-white dark:bg-black/40 border-2 border-black/20 dark:border-white/15 rounded-xl font-bold text-sm px-4 text-foreground"
                                                />
                                            ) : (
                                                <CategoryPicker
                                                    value={formData.category}
                                                    onChange={(v) => setFormData({ ...formData, category: v })}
                                                    businessCategory={businessDetails.category}
                                                    savedCategories={(dbCategories || []).map((c: any) => String(c.name || '')).filter(Boolean)}
                                                />
                                            )}
                                        </div>

                                        <div className="space-y-2">
                                            <Label className="text-xs font-bold uppercase text-muted-foreground">SKU / Item Code (Optional)</Label>
                                            <Input
                                                value={formData.sku}
                                                onChange={(e) => setFormData({ ...formData, sku: e.target.value.toUpperCase() })}
                                                maxLength={64}
                                                className="h-13 bg-white dark:bg-black/40 border-2 border-black/20 dark:border-white/15 rounded-xl font-mono font-bold text-sm px-4 text-foreground"
                                                placeholder="e.g. SKU-101"
                                            />
                                        </div>

                                        <div className="space-y-2 md:col-span-2">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <Label className="text-xs font-bold uppercase text-muted-foreground">
                                                    Artist Name (Optional — Portfolio Link)
                                                </Label>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setIsWizardOpen(false);
                                                        setHomeScreen('Settings');
                                                    }}
                                                    className="text-[11px] font-bold text-purple-600 hover:underline"
                                                >
                                                    + Manage Artists in Profile Settings
                                                </button>
                                            </div>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                <Select
                                                    value={formData.artistId || '__custom__'}
                                                    onValueChange={(v) => {
                                                        if (v === '__none__') {
                                                            setFormData({ ...formData, artistId: '', artistName: '' });
                                                            return;
                                                        }
                                                        if (v === '__custom__') {
                                                            setFormData({ ...formData, artistId: '' });
                                                            return;
                                                        }
                                                        const found = (businessDetails.artists || []).find((a: any) => a.id === v);
                                                        setFormData({
                                                            ...formData,
                                                            artistId: v,
                                                            artistName: found?.name || formData.artistName || '',
                                                        });
                                                    }}
                                                >
                                                    <SelectTrigger className="h-13 bg-white dark:bg-black/40 border-2 border-black/20 dark:border-white/15 rounded-xl font-bold text-sm px-4 text-foreground">
                                                        <SelectValue placeholder="Choose Artist from List" />
                                                    </SelectTrigger>
                                                    <SelectContent className="bg-white dark:bg-[#161b22] border-2 border-black z-[1100]">
                                                        <SelectItem value="__none__" className="font-bold text-xs py-2.5 text-slate-500">
                                                            No Artist Assigned
                                                        </SelectItem>
                                                        {(businessDetails.artists || []).map((artist: any) => (
                                                            <SelectItem key={artist.id} value={artist.id} className="font-bold text-xs py-2.5">
                                                                <span className="inline-flex items-center gap-2">
                                                                    {artist.photo && (
                                                                        <img
                                                                            src={artist.photo}
                                                                            alt={artist.name}
                                                                            className="w-5 h-5 rounded-full object-cover border border-purple-300"
                                                                        />
                                                                    )}
                                                                    <span>
                                                                        {artist.name}
                                                                        {artist.role ? ` (${artist.role})` : ''}
                                                                    </span>
                                                                </span>
                                                            </SelectItem>
                                                        ))}
                                                        <SelectItem value="__custom__" className="font-bold text-xs py-2.5 text-purple-700">
                                                            + Type Custom Artist Name
                                                        </SelectItem>
                                                    </SelectContent>
                                                </Select>

                                                <Input
                                                    value={formData.artistName || ''}
                                                    onChange={(e) => {
                                                        const val = e.target.value;
                                                        const matched = (businessDetails.artists || []).find(
                                                            (a: any) => (a.name || '').trim().toLowerCase() === val.trim().toLowerCase()
                                                        );
                                                        setFormData({
                                                            ...formData,
                                                            artistName: val,
                                                            artistId: matched?.id || '',
                                                        });
                                                    }}
                                                    maxLength={100}
                                                    placeholder="Or type artist name (e.g. Pramod Art)"
                                                    className="h-13 bg-white dark:bg-black/40 border-2 border-black/20 dark:border-white/15 rounded-xl font-bold text-sm px-4 text-foreground"
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-2">
                                            <Label className="text-xs font-bold uppercase text-muted-foreground">Listing Status</Label>
                                            <Select value={formData.status} onValueChange={(v) => setFormData({ ...formData, status: v })}>
                                                <SelectTrigger className="h-13 bg-white dark:bg-black/40 border-2 border-black/20 dark:border-white/15 rounded-xl font-bold text-sm px-4 text-foreground">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent className="bg-white dark:bg-[#161b22] border-2 border-black z-[1100]">
                                                    <SelectItem value="PUBLISHED" className="font-bold text-xs py-2.5">PUBLISHED (Live in My Catalogue)</SelectItem>
                                                    <SelectItem value="DRAFT" className="font-bold text-xs py-2.5">DRAFT (Hidden)</SelectItem>
                                                    <SelectItem value="READY FOR REVIEW" className="font-bold text-xs py-2.5">READY FOR REVIEW</SelectItem>
                                                    <SelectItem value="UNPUBLISHED" className="font-bold text-xs py-2.5">UNPUBLISHED</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <Label className="text-xs font-bold uppercase text-muted-foreground">Full Description / Item Details</Label>
                                        <Textarea
                                            value={formData.description}
                                            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                            maxLength={2000}
                                            className="min-h-[140px] bg-white dark:bg-black/40 border-2 border-black/20 dark:border-white/15 rounded-2xl p-5 font-medium text-sm text-foreground"
                                            placeholder="Product ya service ke baare me poori detail, quality, inclusions ya terms likhein..."
                                        />
                                    </div>
                                </div>
                            )}

                            {/* STEP 2: MULTI-IMAGE MEDIA HUB */}
                            {wizardStep === 2 && (
                                <div className="space-y-8 animate-in fade-in duration-300">
                                    <SectionProtocolHeader icon={ImageIcon} title="2. Media Hub (Photos & Cover)" color="text-pink-500" />
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                                        <div
                                            onClick={() => document.getElementById('wizard-up')?.click()}
                                            className="relative aspect-[4/3] w-full rounded-2xl border-2 border-dashed border-black/25 dark:border-white/20 bg-white dark:bg-black/30 flex flex-col items-center justify-center cursor-pointer group overflow-hidden shadow-sm hover:border-pink-500 transition-all"
                                        >
                                            {formData.images?.[0] ? (
                                                <>
                                                    <img src={formData.images[0]} alt="Cover preview" className="object-cover w-full h-full" />
                                                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                                        <span className="px-4 py-2 rounded-xl bg-white text-black font-bold text-xs">
                                                            + Upload More Photos
                                                        </span>
                                                    </div>
                                                </>
                                            ) : (
                                                <div className="flex flex-col items-center gap-3 text-muted-foreground group-hover:text-pink-500 transition-colors p-6 text-center">
                                                    <Upload className="w-10 h-10" />
                                                    <span className="text-sm font-bold">Click to Upload Item Photos</span>
                                                    <span className="text-xs opacity-70">JPG, PNG, WebP (up to 20 images)</span>
                                                </div>
                                            )}
                                        </div>

                                        <div className="space-y-5">
                                            <div className="p-5 rounded-2xl bg-white dark:bg-[#161b22] border border-black/10 dark:border-white/10 space-y-3">
                                                <Label className="text-xs font-bold uppercase text-muted-foreground">Upload from Device</Label>
                                                <Button
                                                    type="button"
                                                    onClick={() => document.getElementById('wizard-up')?.click()}
                                                    className="w-full h-11 rounded-xl bg-pink-600 hover:bg-pink-700 text-white font-bold text-xs"
                                                >
                                                    <Upload className="w-4 h-4 mr-2" /> Choose Photos ({formData.images.length}/20)
                                                </Button>
                                                <input
                                                    id="wizard-up"
                                                    type="file"
                                                    multiple
                                                    className="hidden"
                                                    accept="image/*"
                                                    onChange={async (e) => {
                                                        const files = Array.from(e.target.files || []);
                                                        if (!files.length) return;
                                                        const remaining = Math.max(0, 20 - formData.images.length);
                                                        const slice = files.slice(0, remaining);
                                                        const compressed = await Promise.all(slice.map((f) => compressImageFile(f)));
                                                        setFormData((prev) => ({
                                                            ...prev,
                                                            images: [...prev.images, ...compressed].slice(0, 20),
                                                        }));
                                                        e.target.value = '';
                                                    }}
                                                />
                                            </div>

                                            <div className="p-5 rounded-2xl bg-white dark:bg-[#161b22] border border-black/10 dark:border-white/10 space-y-3">
                                                <Label className="text-xs font-bold uppercase text-muted-foreground">Or Add Photo by Image URL</Label>
                                                <div className="flex gap-2">
                                                    <Input
                                                        value={imageUrlInput}
                                                        onChange={(e) => setImageUrlInput(e.target.value)}
                                                        placeholder="https://example.com/photo.jpg"
                                                        className="h-11 rounded-xl"
                                                    />
                                                    <Button type="button" onClick={handleAddImageUrl} className="h-11 px-4 rounded-xl bg-blue-600 text-white font-bold text-xs shrink-0">
                                                        Add
                                                    </Button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {formData.images.length > 0 && (
                                        <div className="space-y-3">
                                            <Label className="text-xs font-bold uppercase text-muted-foreground">
                                                Attached Photos ({formData.images.length}) — First photo is the Cover Image
                                            </Label>
                                            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
                                                {formData.images.map((src, idx) => (
                                                    <div key={`${src.slice(0, 32)}-${idx}`} className="relative aspect-square rounded-xl overflow-hidden border-2 border-black/15 bg-black group">
                                                        <img src={src} alt={`Item photo ${idx + 1}`} className="w-full h-full object-cover" />
                                                        {idx === 0 && (
                                                            <Badge className="absolute top-2 left-2 bg-emerald-600 text-white border-none text-[9px] font-bold">
                                                                Cover
                                                            </Badge>
                                                        )}
                                                        <div className="absolute bottom-2 right-2 flex gap-1">
                                                            {idx > 0 && (
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    onClick={() => {
                                                                        setFormData((prev) => {
                                                                            const copy = [...prev.images];
                                                                            const [picked] = copy.splice(idx, 1);
                                                                            return { ...prev, images: [picked, ...copy] };
                                                                        });
                                                                    }}
                                                                    className="h-7 px-2 text-[10px] bg-blue-600 text-white rounded-lg"
                                                                >
                                                                    Cover
                                                                </Button>
                                                            )}
                                                            <Button
                                                                type="button"
                                                                size="icon"
                                                                onClick={() =>
                                                                    setFormData((prev) => ({
                                                                        ...prev,
                                                                        images: prev.images.filter((_, i) => i !== idx),
                                                                    }))
                                                                }
                                                                className="h-7 w-7 bg-red-600 hover:bg-red-700 text-white rounded-lg"
                                                            >
                                                                <Trash2 className="w-3.5 h-3.5" />
                                                            </Button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* STEP 3: PRICING & DHAMAKA OFFER */}
                            {wizardStep === 3 && (
                                <div className="space-y-8 animate-in fade-in duration-300">
                                    <SectionProtocolHeader icon={IndianRupee} title="3. Pricing, Discount & Dhamaka Offer" color="text-emerald-500" />
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                        <div className="space-y-2">
                                            <Label className="text-xs font-bold uppercase text-emerald-600">Selling Price (₹) *</Label>
                                            <Input
                                                type="number"
                                                min="0"
                                                value={formData.price}
                                                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                                                placeholder="e.g. 2499"
                                                className="h-14 bg-white dark:bg-black border-2 border-emerald-500 rounded-xl font-black font-mono text-2xl px-5 text-emerald-600"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-xs font-bold uppercase text-muted-foreground">MRP / Original Price (₹)</Label>
                                            <Input
                                                type="number"
                                                min="0"
                                                value={formData.mrp}
                                                onChange={(e) => setFormData({ ...formData, mrp: e.target.value })}
                                                placeholder="e.g. 3499"
                                                className="h-14 bg-white dark:bg-black/40 border-2 border-black/20 dark:border-white/15 rounded-xl font-bold font-mono text-2xl px-5 text-foreground"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-xs font-bold uppercase text-muted-foreground">GST / Tax Rate (%)</Label>
                                            <Select value={formData.gstRate} onValueChange={(v) => setFormData({ ...formData, gstRate: v })}>
                                                <SelectTrigger className="h-14 bg-white dark:bg-black/40 border-2 border-black/20 dark:border-white/15 rounded-xl font-bold text-sm px-4 text-foreground">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent className="bg-white dark:bg-[#161b22] border-2 border-black z-[1100]">
                                                    <SelectItem value="0">0% (Exempt / Included)</SelectItem>
                                                    <SelectItem value="5">5% GST</SelectItem>
                                                    <SelectItem value="12">12% GST</SelectItem>
                                                    <SelectItem value="18">18% GST</SelectItem>
                                                    <SelectItem value="28">28% GST</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>

                                    {Number(formData.mrp) > Number(formData.price) && Number(formData.price) > 0 && (
                                        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between">
                                            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                                                Customer Savings Calculated Automatically
                                            </span>
                                            <Badge className="bg-emerald-600 text-white border-none font-bold">
                                                {Math.round(((Number(formData.mrp) - Number(formData.price)) / Number(formData.mrp)) * 100)}% OFF (Save ₹{(Number(formData.mrp) - Number(formData.price)).toLocaleString()})
                                            </Badge>
                                        </div>
                                    )}

                                    {/* DHAMAKA OFFER TOGGLE */}
                                    <div className={cn(
                                        "p-6 rounded-2xl border-2 transition-all",
                                        formData.isDhamakaOffer ? "bg-gradient-to-r from-orange-600/10 to-red-600/10 border-orange-500 shadow-lg" : "bg-white dark:bg-[#161b22] border-black/15 dark:border-white/10"
                                    )}>
                                        <div className="flex items-center justify-between gap-4">
                                            <div className="flex items-center gap-4">
                                                <div className={cn("p-3 rounded-xl", formData.isDhamakaOffer ? "bg-orange-600 text-white" : "bg-black/10 text-muted-foreground")}>
                                                    <Flame className="w-6 h-6" />
                                                </div>
                                                <div className="text-left space-y-0.5">
                                                    <h4 className={cn("text-base font-black uppercase", formData.isDhamakaOffer ? "text-orange-600 dark:text-orange-400" : "text-foreground")}>
                                                        Dhamaka Offer Highlight
                                                    </h4>
                                                    <p className="text-xs text-muted-foreground">
                                                        Enable karne par yeh item My Catalogue ke top Dhamaka Offers slider me highlight hoga
                                                    </p>
                                                </div>
                                            </div>
                                            <Switch
                                                checked={formData.isDhamakaOffer}
                                                onCheckedChange={(v) => setFormData({ ...formData, isDhamakaOffer: v })}
                                                className="data-[state=checked]:bg-orange-500"
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* STEP 4: VARIANTS (SIZE / COLOR / PACKAGE OPTIONS) */}
                            {wizardStep === 4 && (
                                <div className="space-y-8 animate-in fade-in duration-300">
                                    <SectionProtocolHeader icon={Palette} title="4. Variants & Package Options" color="text-purple-500" />
                                    <div className="p-6 rounded-2xl bg-white dark:bg-[#161b22] border border-black/15 dark:border-white/10 space-y-5">
                                        <p className="text-xs text-muted-foreground">
                                            Optional: Agar is item ke multiple sizes, colors ya package tiers hain (jaise Basic / Bridal / Premium), to yaha add karein.
                                        </p>
                                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                                            <Input
                                                value={newVariantDraft.label}
                                                onChange={(e) => setNewVariantDraft({ ...newVariantDraft, label: e.target.value })}
                                                placeholder="Type (e.g. Size / Pack)"
                                                className="h-11 rounded-xl"
                                            />
                                            <Input
                                                value={newVariantDraft.value}
                                                onChange={(e) => setNewVariantDraft({ ...newVariantDraft, value: e.target.value })}
                                                placeholder="Option (e.g. Bridal Full)"
                                                className="h-11 rounded-xl"
                                            />
                                            <Input
                                                type="number"
                                                value={newVariantDraft.price}
                                                onChange={(e) => setNewVariantDraft({ ...newVariantDraft, price: e.target.value })}
                                                placeholder="Price ₹ (Optional)"
                                                className="h-11 rounded-xl font-mono"
                                            />
                                            <Button type="button" onClick={handleAddVariant} className="h-11 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs">
                                                <Plus className="w-4 h-4 mr-1.5" /> Add Variant
                                            </Button>
                                        </div>

                                        {formData.variants.length > 0 ? (
                                            <div className="divide-y divide-black/10 dark:divide-white/10 rounded-xl border border-black/10 dark:border-white/10 overflow-hidden">
                                                {formData.variants.map((v) => (
                                                    <div key={v.id} className="p-3.5 flex items-center justify-between gap-4 bg-slate-50/70 dark:bg-black/20">
                                                        <div className="flex items-center gap-3 flex-wrap">
                                                            <Badge variant="outline" className="font-bold text-[10px] uppercase">{v.label}</Badge>
                                                            <span className="text-sm font-bold text-foreground">{v.value}</span>
                                                            {v.price && (
                                                                <span className="text-sm font-black text-emerald-600 font-mono">₹{Number(v.price).toLocaleString()}</span>
                                                            )}
                                                        </div>
                                                        <Button type="button" variant="ghost" size="icon" onClick={() => handleRemoveVariant(v.id)} className="h-8 w-8 text-red-500 hover:bg-red-500/10">
                                                            <Trash2 className="w-4 h-4" />
                                                        </Button>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <div className="p-6 text-center rounded-xl border border-dashed border-black/15 dark:border-white/15 text-xs text-muted-foreground">
                                                Abhi koi variant add nahi hai. Agar single price item hai to aap seedhe Next Step par ja sakte hain.
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* STEP 5: INVENTORY & DELIVERY */}
                            {wizardStep === 5 && (
                                <div className="space-y-8 animate-in fade-in duration-300">
                                    <SectionProtocolHeader icon={Warehouse} title="5. Inventory, Stock & Delivery" color="text-amber-500" />
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="space-y-2">
                                            <Label className="text-xs font-bold uppercase text-muted-foreground">Stock Quantity / Availability</Label>
                                            <Input
                                                value={formData.stock}
                                                onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                                                maxLength={64}
                                                placeholder="e.g. In Stock / 25 / Out of Stock"
                                                className="h-13 bg-white dark:bg-black/40 border-2 border-black/20 dark:border-white/15 rounded-xl font-bold px-4"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-xs font-bold uppercase text-muted-foreground">Unit</Label>
                                            <Select value={formData.unit} onValueChange={(v) => setFormData({ ...formData, unit: v })}>
                                                <SelectTrigger className="h-13 bg-white dark:bg-black/40 border-2 border-black/20 dark:border-white/15 rounded-xl font-bold px-4">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent className="bg-white dark:bg-[#161b22] border-2 border-black z-[1100]">
                                                    <SelectItem value="pcs">Piece (pcs)</SelectItem>
                                                    <SelectItem value="set">Set / Package</SelectItem>
                                                    <SelectItem value="service">Service / Session</SelectItem>
                                                    <SelectItem value="kg">Kilogram (kg)</SelectItem>
                                                    <SelectItem value="box">Box</SelectItem>
                                                    <SelectItem value="hr">Hour (hr)</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-xs font-bold uppercase text-muted-foreground">Minimum Order Quantity</Label>
                                            <Input
                                                type="number"
                                                min="1"
                                                value={formData.minOrderQty}
                                                onChange={(e) => setFormData({ ...formData, minOrderQty: e.target.value })}
                                                className="h-13 bg-white dark:bg-black/40 border-2 border-black/20 dark:border-white/15 rounded-xl font-bold px-4"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-xs font-bold uppercase text-muted-foreground">Delivery / Fulfillment Mode</Label>
                                            <Select value={formData.deliveryType} onValueChange={(v) => setFormData({ ...formData, deliveryType: v })}>
                                                <SelectTrigger className="h-13 bg-white dark:bg-black/40 border-2 border-black/20 dark:border-white/15 rounded-xl font-bold px-4">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent className="bg-white dark:bg-[#161b22] border-2 border-black z-[1100]">
                                                    <SelectItem value="Both Delivery & Pickup">Both Delivery &amp; Pickup</SelectItem>
                                                    <SelectItem value="Home Delivery Available">Home Delivery Available</SelectItem>
                                                    <SelectItem value="Store Pickup Only">Store Pickup Only</SelectItem>
                                                    <SelectItem value="On-Site / Home Service">On-Site / Home Service</SelectItem>
                                                    <SelectItem value="Digital Delivery">Digital Delivery</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* STEP 6: BOOKING & SERVICE TIMING */}
                            {wizardStep === 6 && (
                                <div className="space-y-8 animate-in fade-in duration-300">
                                    <SectionProtocolHeader icon={Clock} title="6. Booking & Service Settings" color="text-cyan-500" />
                                    <div className="p-6 rounded-2xl bg-white dark:bg-[#161b22] border border-black/15 dark:border-white/10 space-y-6">
                                        <div className="flex items-center justify-between gap-4">
                                            <div>
                                                <h4 className="text-sm font-bold text-foreground">Enable Appointment / Service Booking</h4>
                                                <p className="text-xs text-muted-foreground">
                                                    Customer date aur time slot choose karke is service/item ko book kar sakta hai
                                                </p>
                                            </div>
                                            <Switch
                                                checked={formData.bookingEnabled}
                                                onCheckedChange={(v) => setFormData({ ...formData, bookingEnabled: v })}
                                            />
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                            <div className="space-y-2">
                                                <Label className="text-xs font-bold uppercase text-muted-foreground">Service Duration / Lead Time</Label>
                                                <Input
                                                    value={formData.duration}
                                                    onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
                                                    maxLength={64}
                                                    placeholder="e.g. 1 Hour / 2-3 Hours / Same Day"
                                                    className="h-12 rounded-xl"
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="text-xs font-bold uppercase text-muted-foreground">Service Mode</Label>
                                                <Select value={formData.serviceMode} onValueChange={(v) => setFormData({ ...formData, serviceMode: v })}>
                                                    <SelectTrigger className="h-12 rounded-xl">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent className="bg-white dark:bg-[#161b22] border-2 border-black z-[1100]">
                                                        <SelectItem value="At Store / Studio">At Store / Studio</SelectItem>
                                                        <SelectItem value="Home Visit Available">Home Visit Available</SelectItem>
                                                        <SelectItem value="Both Store & Home Visit">Both Store &amp; Home Visit</SelectItem>
                                                        <SelectItem value="Online / Remote">Online / Remote</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        </div>

                                        <div className="space-y-2">
                                            <Label className="text-xs font-bold uppercase text-muted-foreground">Booking Instructions / Advance Terms (Optional)</Label>
                                            <Textarea
                                                value={formData.bookingNotes}
                                                onChange={(e) => setFormData({ ...formData, bookingNotes: e.target.value })}
                                                maxLength={500}
                                                rows={3}
                                                placeholder="e.g. 20% advance booking required, please confirm 2 days prior..."
                                                className="rounded-xl text-sm"
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* STEP 7: LIVE PREVIEW & PUBLISH */}
                            {wizardStep === 7 && (
                                <div className="space-y-8 animate-in fade-in duration-300">
                                    <SectionProtocolHeader icon={CheckCircle2} title="7. Final Preview & Publish to My Catalogue" color="text-emerald-500" />
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start bg-white dark:bg-[#161b22] p-6 sm:p-8 rounded-3xl border-2 border-black/15 dark:border-white/10 shadow-lg">
                                        <div className="relative aspect-[4/3] rounded-2xl overflow-hidden border-2 border-black/15 bg-slate-900">
                                            {formData.images?.[0] ? (
                                                <img src={formData.images[0]} alt={formData.name} className="object-cover w-full h-full" />
                                            ) : (
                                                <ImageIcon className="w-16 h-16 text-white opacity-20 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
                                            )}
                                            {formData.price && (
                                                <div className="absolute top-4 right-4">
                                                    <Badge className="bg-emerald-600 text-white font-black text-lg px-4 py-1.5 rounded-xl border-none shadow-lg">
                                                        ₹{Number(formData.price).toLocaleString()}
                                                    </Badge>
                                                </div>
                                            )}
                                            {formData.isDhamakaOffer && (
                                                <div className="absolute top-4 left-4">
                                                    <Badge className="bg-orange-600 text-white font-black text-xs px-3 py-1 rounded-lg border-none flex items-center gap-1">
                                                        <Flame className="w-3.5 h-3.5" /> DHAMAKA
                                                    </Badge>
                                                </div>
                                            )}
                                        </div>

                                        <div className="space-y-4 text-left">
                                            <div className="flex flex-wrap gap-2">
                                                <Badge className="bg-blue-600 text-white border-none text-[10px] uppercase">{formData.category || 'General'}</Badge>
                                                <Badge variant="outline" className="text-[10px] uppercase">{formData.type}</Badge>
                                                <Badge className="bg-emerald-600/15 text-emerald-700 dark:text-emerald-400 border-none text-[10px] uppercase">
                                                    {formData.stock || 'In Stock'}
                                                </Badge>
                                            </div>
                                            <h4 className="text-2xl sm:text-3xl font-black text-foreground leading-tight">
                                                {formData.name || 'Untitled Item'}
                                            </h4>
                                            <div className="flex items-baseline gap-3">
                                                <span className="text-2xl font-black text-emerald-600 font-mono">
                                                    {formData.price ? `₹${Number(formData.price).toLocaleString()}` : 'Price not set'}
                                                </span>
                                                {formData.mrp && Number(formData.mrp) > Number(formData.price) && (
                                                    <span className="text-sm text-muted-foreground line-through font-mono">
                                                        ₹{Number(formData.mrp).toLocaleString()}
                                                    </span>
                                                )}
                                                <span className="text-xs text-muted-foreground">/ {formData.unit}</span>
                                            </div>
                                            <p className="text-sm text-muted-foreground leading-relaxed border-l-4 border-blue-600 pl-4 py-1">
                                                {formData.description || 'No description added yet.'}
                                            </p>
                                            {formData.variants.length > 0 && (
                                                <div className="flex flex-wrap gap-1.5 pt-1">
                                                    {formData.variants.map((v) => (
                                                        <Badge key={v.id} variant="secondary" className="text-[11px]">
                                                            {v.label}: {v.value}{v.price ? ` (₹${v.price})` : ''}
                                                        </Badge>
                                                    ))}
                                                </div>
                                            )}
                                            <p className="text-[11px] text-muted-foreground">
                                                SKU: {formData.sku || 'N/A'} · Photos: {formData.images.length} · Fulfillment: {formData.deliveryType}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </ScrollArea>

                    <DialogFooter className="p-4 sm:p-6 bg-black border-t-[4px] border-blue-600 flex flex-row items-center justify-between gap-4 shrink-0 shadow-2xl relative z-[110]">
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={() => (wizardStep > 1 ? setWizardStep(wizardStep - 1) : setIsWizardOpen(false))}
                            className="h-12 px-6 font-bold uppercase text-xs text-gray-300 hover:text-white"
                        >
                            {wizardStep === 1 ? 'Cancel' : '← Previous'}
                        </Button>
                        <div className="flex items-center gap-3">
                            {wizardStep < 7 ? (
                                <Button
                                    type="button"
                                    onClick={() => setWizardStep(wizardStep + 1)}
                                    className="h-12 px-8 bg-white text-black hover:bg-gray-200 font-black uppercase text-xs rounded-xl"
                                >
                                    Next Step <ChevronRight className="ml-1 w-4 h-4" />
                                </Button>
                            ) : (
                                <Button
                                    type="button"
                                    onClick={() => handleSaveProduct('PUBLISHED')}
                                    disabled={isSaving}
                                    className="h-12 px-8 bg-[#00c853] hover:bg-green-600 text-white font-black uppercase text-sm rounded-xl shadow-xl"
                                >
                                    {isSaving ? <Loader2 className="animate-spin mr-2 w-4 h-4" /> : <Save className="mr-2 w-4 h-4" />}
                                    Save &amp; Publish to My Catalogue ✓
                                </Button>
                            )}
                        </div>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* 🔱 NEW CATEGORY DIALOG 🔱 */}
            <Dialog open={isCategoryDialogOpen} onOpenChange={setIsCategoryDialogOpen}>
                <DialogContent className="max-w-xl bg-white dark:bg-[#161b22] border-[8px] border-black rounded-[3rem] p-0 overflow-hidden shadow-2xl m-2 text-left z-[1050]">
                    <DialogHeader className="p-8 bg-black text-white border-b-8 border-emerald-600 flex flex-row items-center gap-6">
                        <div className="p-3 bg-emerald-600 rounded-2xl shadow-xl transform rotate-3"><Layers className="w-8 h-8 text-white" /></div>
                        <div className="text-left">
                            <DialogTitle className="text-2xl sm:text-3xl font-black italic uppercase tracking-tighter">New Hierarchy Node</DialogTitle>
                            <DialogDescription className="text-gray-500 font-bold uppercase text-[9px] tracking-widest mt-1">Enroll Catalog Category</DialogDescription>
                        </div>
                    </DialogHeader>
                    <div className="p-8 sm:p-10 space-y-8 bg-black/[0.02]">
                        <div className="space-y-3">
                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Category Identifier Name*</Label>
                            <Input value={categoryForm.name} onChange={e => setCategoryForm({...categoryForm, name: e.target.value})} className="h-16 bg-black/5 dark:bg-black/40 border-4 border-black rounded-2xl font-black italic text-xl uppercase px-8 text-emerald-600 focus-visible:ring-2 focus-visible:ring-emerald-600 shadow-inner" placeholder="e.g. TATTOO ART" />
                        </div>
                        <div className="space-y-3">
                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Logical Description</Label>
                            <Textarea value={categoryForm.desc} onChange={e => setCategoryForm({...categoryForm, desc: e.target.value})} className="min-h-[100px] bg-black/5 dark:bg-black/40 border-4 border-black rounded-[1.5rem] p-6 font-bold italic text-foreground" placeholder="Category purpose node..." />
                        </div>
                        <div className="flex items-center justify-between p-6 bg-black/5 rounded-2xl border-2 border-black/5">
                            <Label className="text-xs font-black uppercase italic text-foreground">SIGNAL ACTIVE</Label>
                            <Switch checked={categoryForm.status === 'active'} onCheckedChange={v => setCategoryForm({...categoryForm, status: v ? 'active' : 'inactive'})} className="data-[state=checked]:bg-emerald-600" />
                        </div>
                    </div>
                    <DialogFooter className="p-8 bg-black border-t-2 border-white/5 flex flex-row gap-4">
                        <DialogClose asChild><Button variant="ghost" className="flex-1 font-black uppercase text-[10px] text-gray-500 hover:text-white">ABORT</Button></DialogClose>
                        <Button onClick={handleSaveCategory} disabled={isSaving} className="flex-[2] h-16 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase rounded-2xl shadow-xl border-b-8 border-green-950">
                            {isSaving ? <Loader2 className="animate-spin mr-2" /> : <Save className="mr-2 w-5 h-5" />} ESTABLISH CATEGORY
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

        </div>
    );
}

// --- UTILITY COMPONENTS ---

function SectionProtocolHeader({ icon: Icon, title, color }: any) {
    return (
        <div className="flex items-center gap-5 border-b-4 border-black/5 dark:border-white/5 pb-6">
            <div className={cn("p-3 rounded-2xl shadow-xl", color.replace('text-', 'bg-').concat('/10'))}>
                <Icon className={cn("w-7 h-7", color)} />
            </div>
            <h4 className="text-2xl font-black italic uppercase tracking-tighter text-foreground leading-none">{title}</h4>
        </div>
    );
}
