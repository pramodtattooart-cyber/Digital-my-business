'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Globe,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Store,
  MapPin,
  Zap,
  ChevronRight,
  ExternalLink,
  Clock,
  Search,
  Layers,
  Wand2,
  X,
  Image as ImageIcon,
  Star,
  Smartphone,
  ArrowLeft,
  CheckCircle,
  Fingerprint,
  User,
  LayoutGrid,
  Phone,
  MessageSquare,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  Copy,
  Link2,
} from 'lucide-react';
import { useAuth, useFirebase, useUser } from '@/firebase';
import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  linkWithCredential,
  updatePassword,
  updateProfile,
} from 'firebase/auth';
import {
  doc,
  onSnapshot,
  setDoc,
  serverTimestamp,
  collection,
  addDoc,
} from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import NextImage from 'next/image';
import { useAppState } from '@/context/app-state-provider';
import { GoogleBusinessMap } from '@/components/app/google-business-map';
import { VendorLoginCredentialsCard } from '@/components/app/vendor-login-credentials-card';
import { WebsiteImportDialog } from '@/components/app/website-import-dialog';
import {
  extractDisplayUserId,
  generateStrongVendorPassword,
  isSyntheticMobileEmail,
  mapVendorAuthError,
  resolveVendorLoginIdentifier,
  validateVendorPassword,
} from '@/lib/vendor-auth-helpers';
import {
  isDomainOrProviderAuthError,
  registerLocalAccount,
} from '@/lib/domain-free-auth';
import type { GoogleBusinessProfileData } from '@/lib/google-places-server';

interface GoogleIntegrationRecord {
  status: 'Connected' | 'Disconnected';
  businessName: string;
  placeId: string;
  category?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  phone?: string;
  website?: string;
  logo?: string;
  banner?: string;
  rating?: number | null;
  userRatingCount?: number;
  location?: { lat: number; lng: number } | null;
  googleMapsUri?: string;
  directionsUri?: string;
  openingHoursText?: string[];
  photosCount?: number;
  reviewsCount?: number;
  lastSyncAt?: any;
  lastSyncedIso?: string;
  syncSettings?: ImportPrefs;
}

interface ImportPrefs {
  identity: boolean;
  media: boolean;
  catalogueImages: boolean;
  address: boolean;
  hours: boolean;
  reviews: boolean;
}

const DEFAULT_IMPORT_PREFS: ImportPrefs = {
  identity: true,
  media: true,
  catalogueImages: true,
  address: true,
  hours: true,
  reviews: true,
};

export function GoogleBusinessSettings() {
  const auth = useAuth();
  const { firestore } = useFirebase();
  const { user } = useUser();
  const { toast } = useToast();
  const {
    businessDetails,
    setBusinessDetails,
    setHomeScreen,
    isGuestMode,
    setIsGuestMode,
    setGuestProfile,
  } = useAppState();

  // UI & Flow States
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false);
  const [isWebsiteImportOpen, setIsWebsiteImportOpen] = useState(false);
  const [importStep, setImportStep] = useState<'search' | 'results' | 'preview' | 'import' | 'final'>('search');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [importLogs, setImportProgressLogs] = useState<string[]>([]);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  // Error & Request Guardrail State
  const [searchError, setSearchError] = useState<string | null>(null);
  const lastFailedQueryRef = useRef<string | null>(null);

  // Data States
  const [integration, setIntegration] = useState<GoogleIntegrationRecord | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GoogleBusinessProfileData[]>([]);
  const [selectedBusiness, setSelectedBusiness] = useState<GoogleBusinessProfileData | null>(null);

  // Custom Photo Selections (Vendor picks exact Logo, Cover Poster & My Catalogue Images from real Google Photos)
  const [chosenLogoUrl, setChosenLogoUrl] = useState<string>('');
  const [chosenBannerUrl, setChosenBannerUrl] = useState<string>('');
  const [selectedCataloguePhotoUris, setSelectedCataloguePhotoUris] = useState<string[]>([]);

  const toggleCataloguePhoto = (uri: string) => {
    setSelectedCataloguePhotoUris((prev) =>
      prev.includes(uri) ? prev.filter((item) => item !== uri) : [...prev, uri]
    );
  };

  // Import Preferences
  const [importPrefs, setImportPrefs] = useState<ImportPrefs>(DEFAULT_IMPORT_PREFS);

  // Auto Vendor Account Setup State (Email OR Google Business Phone -> User ID + Password)
  const [autoCreateAccount, setAutoCreateAccount] = useState(true);
  const [accountIdType, setAccountIdType] = useState<'email' | 'mobile'>('email');
  const [accountUserId, setAccountUserId] = useState('');
  const [accountPassword, setAccountPassword] = useState('');
  const [accountConfirmPassword, setAccountConfirmPassword] = useState('');
  const [showAccountPass, setShowAccountPass] = useState(false);
  const [accountSetupError, setAccountSetupError] = useState<string | null>(null);
  const accountCardRef = useRef<HTMLDivElement | null>(null);
  const [createdAccountInfo, setCreatedAccountInfo] = useState<{
    displayId: string;
    uid: string;
    kind: 'email' | 'mobile';
    passwordStatus?: 'cloud_created' | 'cloud_linked' | 'local_saved' | 'existing';
    statusNote?: string;
    oneTimePassword?: string; // Ephemeral in-memory only; wiped when dialog closes
  } | null>(null);
  const [copiedCreatedId, setCopiedCreatedId] = useState(false);
  const [copiedCreatedPass, setCopiedCreatedPass] = useState(false);
  const [showCreatedPass, setShowCreatedPass] = useState(false);
  const hasPasswordProvider = Boolean(
    user?.providerData?.some((p) => p.providerId === 'password')
  );

  // Sync Firestore integration record when signed in
  useEffect(() => {
    if (!firestore || !user) return;
    const unsub = onSnapshot(
      doc(firestore, 'users', user.uid, 'integrations', 'googleBusiness'),
      (snap) => {
        if (snap.exists()) {
          setIntegration(snap.data() as GoogleIntegrationRecord);
        }
      },
      (error) => {
        console.error('Google Business integration snapshot error:', error);
      }
    );
    return () => unsub();
  }, [firestore, user]);

  // Hydrate Guest preview integration record from sessionStorage if present
  useEffect(() => {
    if (user || !isGuestMode) return;
    try {
      const raw = window.sessionStorage.getItem('dmb_guest_google_business');
      if (raw) {
        setIntegration(JSON.parse(raw));
      }
    } catch {
      // ignore storage errors
    }
  }, [user, isGuestMode]);

  // --- LIVE GOOGLE PLACES API (NEW) SEARCH ---
  const handleSearch = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? searchQuery).trim();
    if (q.length < 2) {
      setSearchError('Please enter a business name, city, phone number, or Google Maps link.');
      return;
    }

    if (lastFailedQueryRef.current === q && searchError) {
      // Allow explicit retry when user clicks Search again, clearing latch first
      lastFailedQueryRef.current = null;
    }

    setIsProcessing(true);
    setSearchError(null);

    try {
      const res = await fetch('/api/google-business/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: q,
          regionCode: 'IN',
          languageCode: 'en',
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 429 || res.status === 403 || res.status === 400) {
          lastFailedQueryRef.current = q;
        }
        const errMsg =
          data?.error || 'Unable to search Google Business Profiles right now. Please verify your query or try again.';
        setSearchError(errMsg);
        toast({ variant: 'destructive', title: 'Google Search Failed', description: errMsg });
        return;
      }

      const items: GoogleBusinessProfileData[] = Array.isArray(data?.results) ? data.results : [];
      setSearchResults(items);
      if (items.length === 0) {
        setSearchError(
          'No matching Google Business Profile was found. Try adding the city/area name or paste the Google Maps share link.'
        );
        return;
      }

      setImportStep('results');
      toast({
        title: `${items.length} Google Business Profile${items.length > 1 ? 's' : ''} Found ✓`,
        description: 'Select your exact business to preview photos, address, and map location.',
      });
    } catch (err: any) {
      const msg = err?.message || 'Network error while contacting Google Places API.';
      setSearchError(msg);
      toast({ variant: 'destructive', title: 'Connection Error', description: msg });
    } finally {
      setIsProcessing(false);
    }
  };

  // --- FETCH FULL PLACE DETAILS (HIGH-RES PHOTOS, HOURS, REVIEWS, ADDRESS COMPONENTS) ---
  const handleSelectBusiness = async (candidate: GoogleBusinessProfileData) => {
    setIsLoadingDetails(true);
    setSearchError(null);
    setSelectedBusiness(candidate);
    setChosenLogoUrl(candidate.logo || candidate.photos[0]?.uri || '');
    setChosenBannerUrl(candidate.banner || candidate.photos[0]?.uri || '');
    setSelectedCataloguePhotoUris(candidate.photos.map((p) => p.uri));

    try {
      const res = await fetch(
        `/api/google-business/details?placeId=${encodeURIComponent(candidate.placeId)}&regionCode=IN&languageCode=en`,
        { cache: 'no-store' }
      );
      const data = await res.json().catch(() => ({}));
      let activeBiz = candidate;
      if (res.ok && data?.business) {
        const fullBiz: GoogleBusinessProfileData = data.business;
        activeBiz = fullBiz;
        setSelectedBusiness(fullBiz);
        setChosenLogoUrl(fullBiz.logo || fullBiz.photos[0]?.uri || '');
        setChosenBannerUrl(fullBiz.banner || fullBiz.photos[0]?.uri || '');
        setSelectedCataloguePhotoUris(fullBiz.photos.map((p) => p.uri));
      }
      // Smartly pre-fill Auto Account User ID from vendor email or imported Google Business mobile number
      const userEmail =
        user?.email && !isSyntheticMobileEmail(user.email)
          ? user.email
          : businessDetails.email && !isSyntheticMobileEmail(businessDetails.email)
            ? businessDetails.email
            : '';
      if (userEmail) {
        setAccountIdType('email');
        setAccountUserId(userEmail);
      } else if (activeBiz.phone) {
        setAccountIdType('mobile');
        setAccountUserId(activeBiz.phone);
      }
      setAutoCreateAccount(!hasPasswordProvider);
      setAccountSetupError(null);
      setImportStep('preview');
    } catch (err) {
      console.error('Place details fetch fallback:', err);
      setImportStep('preview');
    } finally {
      setIsLoadingDetails(false);
    }
  };

  // --- APPLY FULL IMPORT TO VENDOR PROFILE + MY CATALOGUE + FIRESTORE ---
  const applyBusinessImport = async (
    biz: GoogleBusinessProfileData,
    logoUrl: string,
    bannerUrl: string,
    selectedCatalogUris: string[],
    prefs: ImportPrefs,
    showWizardLogs: boolean
  ) => {
    const addLog = (msg: string) => {
      if (showWizardLogs) setImportProgressLogs((prev) => [...prev, msg]);
    };

    // Validate Auto Vendor Account & Password BEFORE switching to the import progress screen
    const shouldProvisionAccount = showWizardLogs && autoCreateAccount && !hasPasswordProvider;
    let resolvedCred: ReturnType<typeof resolveVendorLoginIdentifier> | null = null;
    let validatedPassword = '';

    if (shouldProvisionAccount) {
      resolvedCred = resolveVendorLoginIdentifier(accountUserId);
      if (!resolvedCred.ok) {
        setAccountSetupError(resolvedCred.error);
        toast({
          variant: 'destructive',
          title: 'Valid Login ID Required',
          description: resolvedCred.error,
        });
        accountCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }

      const passCheck = validateVendorPassword(accountPassword, accountConfirmPassword);
      if (!passCheck.ok) {
        setAccountSetupError(passCheck.error);
        toast({
          variant: 'destructive',
          title: 'Password Check Failed',
          description: passCheck.error,
        });
        accountCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }

      validatedPassword = passCheck.password;
      setAccountSetupError(null);
    }

    if (showWizardLogs) {
      setImportStep('import');
      setImportProgress(10);
      setImportProgressLogs([]);
    }
    setIsProcessing(true);

    try {
      addLog(`Connecting verified Google Business Profile: ${biz.name}...`);

      const selectedPhotosForCatalogue = prefs.catalogueImages
        ? biz.photos
            .filter((p) => selectedCatalogUris.includes(p.uri))
            .map((p, idx) => ({
              id: `gmb-${biz.placeId}-${idx + 1}`,
              uri: p.uri,
              title: `${biz.name} — Photo ${idx + 1}`,
              widthPx: p.widthPx,
              heightPx: p.heightPx,
              attribution: p.attribution,
            }))
        : businessDetails.googleCataloguePhotos || [];

      const nextBusinessDetails = {
        ...businessDetails,
        ...(prefs.identity
          ? {
              name: biz.name,
              category: biz.category,
              description: biz.description,
              phone: biz.phone || businessDetails.phone || '',
              website: biz.website || businessDetails.website || '',
              tagline: biz.category || businessDetails.tagline || '',
            }
          : {}),
        ...(prefs.media
          ? {
              logo: logoUrl || businessDetails.logo,
              banner: bannerUrl || businessDetails.banner,
              googlePhotos: biz.photos.map((p) => ({
                uri: p.uri,
                widthPx: p.widthPx,
                heightPx: p.heightPx,
                attribution: p.attribution,
              })),
            }
          : {}),
        ...(prefs.catalogueImages
          ? {
              googleCataloguePhotos: selectedPhotosForCatalogue,
            }
          : {}),
        ...(prefs.address
          ? {
              address: biz.address || businessDetails.address,
              city: biz.city || businessDetails.city || '',
              state: biz.state || businessDetails.state || '',
              pincode: biz.pincode || businessDetails.pincode || '',
              latitude: biz.location?.lat,
              longitude: biz.location?.lng,
              googlePlaceId: biz.placeId,
              googleMapsUri: biz.googleMapsUri,
              googleDirectionsUri: biz.directionsUri,
            }
          : {}),
        ...(prefs.hours
          ? {
              businessHours: biz.businessHours,
              googleOpeningHoursText: biz.openingHoursText,
            }
          : {}),
        ...(prefs.reviews
          ? {
              googleRating: biz.rating ?? undefined,
              googleReviewCount: biz.userRatingCount,
              googleReviews: biz.reviews.map((r) => ({
                author: r.author,
                rating: r.rating,
                text: r.text,
                relativeTime: r.relativeTime,
              })),
            }
          : {}),
        // Auto-import Google SEO tags & Near-Me keywords from the connected Google Business Profile
        ...(() => {
          const genericTypes = new Set([
            'point_of_interest',
            'establishment',
            'premise',
            'street_address',
            'political',
            'locality',
            'sublocality',
            'store',
          ]);
          const googleTypeTags = (Array.isArray(biz.types) ? biz.types : [])
            .filter((t) => !genericTypes.has(String(t).toLowerCase()))
            .map((t) => String(t).replace(/_/g, ' ').trim())
            .filter((t) => t.length >= 3);

          const autoGoogleTags = [
            biz.name,
            biz.category,
            ...googleTypeTags,
            biz.city ? `${biz.name} ${biz.city}` : '',
            biz.category && biz.city ? `${biz.category} in ${biz.city}` : '',
            biz.category ? `${biz.category} near me` : '',
            biz.name ? `${biz.name} near me` : '',
            biz.category ? `best ${biz.category} near me` : '',
            biz.pincode && biz.category ? `${biz.category} ${biz.pincode}` : '',
          ].filter(Boolean);

          const existingKw = Array.isArray(businessDetails.seoKeywords) ? businessDetails.seoKeywords : [];
          const existingGoogle = Array.isArray(businessDetails.seoGoogleTags) ? businessDetails.seoGoogleTags : [];
          const existingAreas = Array.isArray(businessDetails.seoNearbyAreas) ? businessDetails.seoNearbyAreas : [];

          const dedupe = (arr: string[], max = 30) => {
            const seen = new Set<string>();
            const res: string[] = [];
            for (const raw of arr) {
              const c = String(raw || '').trim();
              if (c.length < 2) continue;
              const k = c.toLowerCase();
              if (seen.has(k)) continue;
              seen.add(k);
              res.push(c);
              if (res.length >= max) break;
            }
            return res;
          };

          const mergedKw = dedupe([...existingKw, ...autoGoogleTags], 30);
          const mergedGoogle = dedupe([...existingGoogle, ...autoGoogleTags], 20);
          const mergedAreas = dedupe(
            [...existingAreas, biz.city, biz.pincode ? `${biz.city || ''} ${biz.pincode}`.trim() : '', biz.state].filter(Boolean) as string[],
            12
          );

          return {
            seoTitle:
              businessDetails.seoTitle ||
              `${biz.name}${biz.category ? ` — Best ${biz.category}` : ''}${biz.city ? ` in ${biz.city}` : ' Near Me'}`.slice(0, 68),
            seoDescription:
              businessDetails.seoDescription ||
              (biz.description || `${biz.name} — ${biz.category || 'Verified Business'}${biz.city ? ` in ${biz.city}` : ' near you'}.`).slice(0, 160),
            seoKeywords: mergedKw,
            seoGoogleTags: mergedGoogle,
            seoNearbyAreas: mergedAreas,
            seoLastSyncedAt: new Date().toISOString(),
          };
        })(),
      };

      if (showWizardLogs) setImportProgress(35);
      addLog('✓ Business Name, Category, Phone & Website mapped');

      if (prefs.media) {
        addLog(`✓ Logo & Cover Poster synced`);
      }
      if (prefs.catalogueImages) {
        addLog(`✓ ${selectedPhotosForCatalogue.length} Selected Google Images linked to My Catalogue`);
      }
      if (prefs.address) {
        addLog(
          `✓ Address (${biz.city || 'Verified'}) & Map Coordinates (${biz.location ? `${biz.location.lat.toFixed(4)}, ${biz.location.lng.toFixed(4)}` : 'Linked'}) saved`
        );
      }
      if (prefs.hours && biz.openingHoursText.length > 0) {
        addLog(`✓ ${biz.openingHoursText.length} days of Opening Hours imported`);
      }
      if (prefs.reviews) {
        addLog(
          `✓ Google Rating (${biz.rating ?? 'N/A'} ★ • ${biz.userRatingCount} reviews) synced`
        );
      }

      if (showWizardLogs) setImportProgress(70);

      // Update live in-memory AppState immediately (works for both Logged-in & Guest users)
      setBusinessDetails(nextBusinessDetails);

      const nowIso = new Date().toISOString();
      const integrationRecord: GoogleIntegrationRecord = {
        status: 'Connected',
        businessName: biz.name,
        placeId: biz.placeId,
        category: biz.category,
        address: biz.address,
        city: biz.city,
        state: biz.state,
        pincode: biz.pincode,
        phone: biz.phone,
        website: biz.website,
        logo: logoUrl || biz.logo,
        banner: bannerUrl || biz.banner,
        rating: biz.rating,
        userRatingCount: biz.userRatingCount,
        location: biz.location,
        googleMapsUri: biz.googleMapsUri,
        directionsUri: biz.directionsUri,
        openingHoursText: biz.openingHoursText,
        photosCount: selectedPhotosForCatalogue.length,
        reviewsCount: biz.userRatingCount,
        lastSyncedIso: nowIso,
        syncSettings: prefs,
      };

      // Auto-create Firebase Auth account OR link Email/Mobile + Password (with seamless salted local fallback)
      let targetUid: string | null = user?.uid || null;
      let provisionedAuthMeta: Record<string, any> = {};
      if (shouldProvisionAccount && resolvedCred?.ok && validatedPassword) {
        const saveSaltedLocalCredential = async () => {
          return registerLocalAccount({
            identifier: resolvedCred.kind === 'mobile' ? resolvedCred.phoneNumber : resolvedCred.displayId,
            password: validatedPassword,
            fullName: biz.name || businessDetails.ownerName || 'Vendor Owner',
            businessName: biz.name || businessDetails.name || 'Digital My Business',
            businessType: biz.category || businessDetails.category || 'Retail / Product Store',
            phone: resolvedCred.phoneNumber || biz.phone || businessDetails.phone || '',
            email: resolvedCred.publicEmail || businessDetails.email || '',
            provider: resolvedCred.kind === 'mobile' ? 'mobile' : 'manual',
          });
        };

        if (!user) {
          addLog(`Creating automatic vendor account for ${resolvedCred.displayId}...`);
          let cloudCreated = false;
          if (auth) {
            try {
              const newCred = await createUserWithEmailAndPassword(
                auth,
                resolvedCred.authEmail,
                validatedPassword
              );
              await updateProfile(newCred.user, { displayName: biz.name }).catch(() => {});
              targetUid = newCred.user.uid;
              setIsGuestMode(false);
              provisionedAuthMeta = {
                uid: newCred.user.uid,
                email: resolvedCred.publicEmail,
                authEmail: resolvedCred.authEmail,
                displayName: biz.name,
                phoneNumber: resolvedCred.phoneNumber || biz.phone || '',
                role: 'user',
                wallet: 0,
                loginMethod: resolvedCred.kind === 'mobile' ? 'mobile_password' : 'password',
                provider: 'password',
                createdAt: serverTimestamp(),
              };
              await saveSaltedLocalCredential().catch(() => {});
              setCreatedAccountInfo({
                displayId: resolvedCred.displayId,
                uid: newCred.user.uid,
                kind: resolvedCred.kind,
                passwordStatus: 'cloud_created',
                statusNote: 'Cloud Account + Password create ho gaya hai. Ab aap /login se kabhi bhi sign in kar sakte hain.',
                oneTimePassword: validatedPassword,
              });
              addLog(`✓ Vendor account created — Login ID: ${resolvedCred.displayId}`);
              cloudCreated = true;
            } catch (createErr: any) {
              const errCode = String(createErr?.code || '');
              if (errCode === 'auth/email-already-in-use') {
                const msg =
                  'Yeh Email / Mobile Login ID pehle se registered hai. Dusra Email/Mobile dalen ya Auto Account off karke import karein.';
                setAccountSetupError(msg);
                toast({
                  variant: 'destructive',
                  title: 'Login ID Already Exists',
                  description: msg,
                });
                setIsProcessing(false);
                if (showWizardLogs) setImportStep('preview');
                return;
              }
              if (!isDomainOrProviderAuthError(createErr)) {
                const msg = mapVendorAuthError(createErr);
                setAccountSetupError(msg);
                toast({
                  variant: 'destructive',
                  title: 'Account Setup Error',
                  description: msg,
                });
                setIsProcessing(false);
                if (showWizardLogs) setImportStep('preview');
                return;
              }
            }
          }

          if (!cloudCreated) {
            const localRes = await saveSaltedLocalCredential();
            if (!localRes.ok) {
              setAccountSetupError(localRes.error);
              toast({
                variant: 'destructive',
                title: 'Password Setup Failed',
                description: localRes.error,
              });
              setIsProcessing(false);
              if (showWizardLogs) setImportStep('preview');
              return;
            }
            setGuestProfile({
              name: localRes.account.fullName,
              businessName: localRes.account.businessName,
              businessType: localRes.account.businessType || 'Retail / Product Store',
              phone: localRes.account.phone,
              email: localRes.account.email,
              referralId: localRes.account.referralId || '',
              referralLocked: Boolean(localRes.account.referralLocked),
            });
            setIsGuestMode(true);
            setCreatedAccountInfo({
              displayId: resolvedCred.displayId,
              uid: localRes.account.id,
              kind: resolvedCred.kind,
              passwordStatus: 'local_saved',
              statusNote:
                'Login ID aur Password secure tarike se save ho gaya hai! Ab aap /login page par is ID & Password se login kar sakte hain.',
              oneTimePassword: validatedPassword,
            });
            addLog(`✓ Vendor Login ID & Password saved (${resolvedCred.displayId})`);
          }
        } else {
          addLog(`Setting up User ID & Password (${resolvedCred.displayId}) for your account...`);
          let cloudLinked = false;
          if (auth) {
            try {
              const cred = EmailAuthProvider.credential(resolvedCred.authEmail, validatedPassword);
              await linkWithCredential(user, cred);
              cloudLinked = true;
            } catch (linkErr: any) {
              const errCode = String(linkErr?.code || '');
              if (errCode === 'auth/provider-already-linked') {
                try {
                  await updatePassword(user, validatedPassword);
                  cloudLinked = true;
                } catch {
                  // Fall through to salted local save below
                }
              }
              if (!cloudLinked) {
                addLog(`• Switching to instant secure password setup for ${resolvedCred.displayId}...`);
              }
            }
          }

          const localRes = await saveSaltedLocalCredential();
          provisionedAuthMeta = {
            authEmail: resolvedCred.authEmail,
            ...(resolvedCred.publicEmail ? { email: resolvedCred.publicEmail } : {}),
            ...(resolvedCred.phoneNumber ? { phoneNumber: resolvedCred.phoneNumber } : {}),
            loginMethod: resolvedCred.kind === 'mobile' ? 'mobile_password' : 'password',
          };

          if (cloudLinked) {
            setCreatedAccountInfo({
              displayId: resolvedCred.displayId,
              uid: user.uid,
              kind: resolvedCred.kind,
              passwordStatus: 'cloud_linked',
              statusNote:
                'Cloud Account mein Login ID aur Password link ho gaya hai! Ab aap Google ya is ID & Password dono se login kar sakte hain.',
              oneTimePassword: validatedPassword,
            });
            addLog(`✓ Login ID (${resolvedCred.displayId}) & Password linked!`);
          } else if (localRes.ok) {
            setCreatedAccountInfo({
              displayId: resolvedCred.displayId,
              uid: user.uid,
              kind: resolvedCred.kind,
              passwordStatus: 'local_saved',
              statusNote:
                'Login ID aur Password securely save ho gaya hai! Ab aap /login par is ID & Password se login kar sakte hain.',
              oneTimePassword: validatedPassword,
            });
            addLog(`✓ Login ID (${resolvedCred.displayId}) & Password ready for Login!`);
          } else {
            const errText = localRes.error || 'Password setup could not be completed.';
            setAccountSetupError(errText);
            toast({
              variant: 'destructive',
              title: 'Password Setup Error',
              description: errText,
            });
            setIsProcessing(false);
            if (showWizardLogs) setImportStep('preview');
            return;
          }
        }

        setAccountPassword('');
        setAccountConfirmPassword('');
        setShowAccountPass(false);
      } else if (user) {
        setCreatedAccountInfo({
          displayId: extractDisplayUserId(user.email, biz.phone || user.phoneNumber),
          uid: user.uid,
          kind: user.email && !isSyntheticMobileEmail(user.email) ? 'email' : 'mobile',
          passwordStatus: 'existing',
          statusNote: 'Aapka vendor account pehle se active hai.',
        });
      }

      // Persist to Firestore if authenticated (existing or newly created vendor account)
      if (firestore && targetUid) {
        addLog('Saving complete Google Business data & My Catalogue photos to Firestore...');
        await setDoc(
          doc(firestore, 'users', targetUid),
          {
            ...provisionedAuthMeta,
            businessDetails: nextBusinessDetails,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );

        await setDoc(
          doc(firestore, 'users', targetUid, 'integrations', 'googleBusiness'),
          {
            ...integrationRecord,
            lastSyncAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );

        await addDoc(collection(firestore, 'users', targetUid, 'google_sync_history'), {
          businessName: biz.name,
          placeId: biz.placeId,
          photosImported: selectedPhotosForCatalogue.length,
          status: 'SUCCESS',
          createdAt: serverTimestamp(),
        });
      } else if (isGuestMode) {
        try {
          window.sessionStorage.setItem(
            'dmb_guest_google_business',
            JSON.stringify(integrationRecord)
          );
          window.sessionStorage.setItem(
            'dmb_guest_business_details',
            JSON.stringify(nextBusinessDetails)
          );
        } catch {
          // ignore storage error
        }
        addLog('✓ Applied to live Guest Demo workspace & My Catalogue');
      }

      setIntegration(integrationRecord);
      if (showWizardLogs) {
        setImportProgress(100);
        addLog('✓ Full Google Business Profile Import Complete!');
        setImportStep('final');
      }

      toast({
        title: 'Google Business Profile Imported ✓',
        description: `${biz.name} (${selectedPhotosForCatalogue.length} images, address, rating & live map) is now live in My Catalogue.`,
      });
    } catch (err: any) {
      console.error('Google Business import error:', err);
      toast({
        variant: 'destructive',
        title: 'Import Failed',
        description: err?.message || 'Unable to save imported Google Business data.',
      });
      if (showWizardLogs) setImportStep('preview');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleImportEverything = async () => {
    if (!selectedBusiness) return;
    await applyBusinessImport(
      selectedBusiness,
      chosenLogoUrl || selectedBusiness.logo,
      chosenBannerUrl || selectedBusiness.banner,
      selectedCataloguePhotoUris,
      importPrefs,
      true
    );
  };

  // --- LIVE RE-SYNC FROM GOOGLE PLACES API (NEW) ---
  const handleSyncNow = async () => {
    if (!integration?.placeId) return;
    setIsProcessing(true);
    try {
      const res = await fetch(
        `/api/google-business/details?placeId=${encodeURIComponent(integration.placeId)}&regionCode=IN&languageCode=en`,
        { cache: 'no-store' }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.business) {
        throw new Error(data?.error || 'Could not refresh live business data from Google.');
      }
      const freshBiz: GoogleBusinessProfileData = data.business;
      const existingSelected =
        businessDetails.googleCataloguePhotos && businessDetails.googleCataloguePhotos.length > 0
          ? freshBiz.photos.map((p) => p.uri)
          : freshBiz.photos.map((p) => p.uri);
      await applyBusinessImport(
        freshBiz,
        integration.logo || freshBiz.logo,
        integration.banner || freshBiz.banner,
        existingSelected,
        integration.syncSettings || DEFAULT_IMPORT_PREFS,
        false
      );
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Live Sync Failed',
        description: err?.message || 'Unable to refresh Google Business Profile.',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  // --- DISCONNECT ---
  const handleDisconnect = async () => {
    setConfirmDisconnect(false);
    try {
      if (firestore && user) {
        await setDoc(
          doc(firestore, 'users', user.uid, 'integrations', 'googleBusiness'),
          {
            status: 'Disconnected',
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } else {
        try {
          window.sessionStorage.removeItem('dmb_guest_google_business');
        } catch {
          // ignore
        }
      }
      setIntegration(null);
      toast({ title: 'Google Business Profile Disconnected', variant: 'destructive' });
    } catch (e) {
      console.error('Google Business disconnect error:', e);
      toast({ variant: 'destructive', title: 'Disconnect Failed' });
    }
  };

  const clearSensitivePasswordState = () => {
    setAccountPassword('');
    setAccountConfirmPassword('');
    setShowAccountPass(false);
    setShowCreatedPass(false);
    setAccountSetupError(null);
    setCreatedAccountInfo((prev) => (prev ? { ...prev, oneTimePassword: undefined } : null));
  };

  const handleImportDialogOpenChange = (open: boolean) => {
    if (!open) {
      clearSensitivePasswordState();
    }
    setIsImportDialogOpen(open);
  };

  const openSearchModal = (prefill?: string) => {
    setSearchError(null);
    clearSensitivePasswordState();
    setCreatedAccountInfo(null);
    if (prefill) setSearchQuery(prefill);
    setImportStep('search');
    setIsImportDialogOpen(true);
  };

  const lastSyncFormatted =
    integration?.lastSyncAt?.toDate?.()?.toLocaleString?.() ||
    (integration?.lastSyncedIso ? new Date(integration.lastSyncedIso).toLocaleString() : 'Live');

  return (
    <div className="space-y-8 text-left">
      {!integration || integration.status !== 'Connected' ? (
        <div className="p-6 sm:p-10 bg-gradient-to-br from-blue-600/5 via-red-600/5 to-yellow-500/5 rounded-[2.5rem] border-4 border-dashed border-blue-500/25 flex flex-col lg:flex-row items-center justify-between gap-8 group hover:border-blue-500 transition-all duration-500 shadow-xl">
          <div className="flex flex-col sm:flex-row items-center gap-6 text-center sm:text-left">
            <div className="p-5 bg-white dark:bg-black rounded-3xl shadow-2xl border-4 border-black shrink-0 group-hover:rotate-3 transition-transform">
              <NextImage
                src="https://lh3.googleusercontent.com/COxitU99pAnAnXpZqSBRYid68_V92vS7iAt6t4O_K6Wk56nI9O8Y-BswYf5yZ0T6lBf8190=w240-h240"
                alt="Google Business Profile"
                width={52}
                height={52}
                className="object-contain"
                unoptimized
              />
            </div>
            <div className="space-y-2">
              <h4 className="text-xl sm:text-3xl font-black italic uppercase text-foreground tracking-tight leading-none">
                IMPORT GOOGLE MY BUSINESS PROFILE
              </h4>
              <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 leading-relaxed max-w-xl">
                Search any vendor&apos;s Google Business Profile by name, city, phone number, or Google Maps link to automatically import their verified <strong>Logo, Poster/Photos, Business Name, Full Address, Phone, Hours, Reviews &amp; Live Map Location</strong>.
              </p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row lg:flex-col gap-3 w-full lg:w-auto shrink-0">
            <Button
              type="button"
              onClick={() => openSearchModal(businessDetails.name !== 'Digital My Business' ? businessDetails.name : '')}
              className="w-full lg:w-auto h-14 sm:h-16 px-8 bg-blue-600 hover:bg-blue-700 text-white border-4 border-black rounded-2xl font-black uppercase text-sm tracking-wider shadow-xl transition-all shrink-0"
            >
              <Search className="mr-2.5 w-5 h-5" /> Search &amp; Import From Google
            </Button>
            <Button
              type="button"
              onClick={() => setIsWebsiteImportOpen(true)}
              className="w-full lg:w-auto h-13 px-8 bg-emerald-600 hover:bg-emerald-700 text-white border-4 border-black rounded-2xl font-black uppercase text-xs sm:text-sm tracking-wider shadow-xl transition-all shrink-0"
            >
              <Link2 className="mr-2.5 w-5 h-5" /> Direct Website Import
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-6 animate-in fade-in duration-500">
          <Card className="bg-white dark:bg-[#121826] border-4 border-black rounded-[2.5rem] overflow-hidden shadow-2xl">
            {/* Cover Poster + Logo Banner */}
            <div className="relative h-48 sm:h-60 w-full bg-slate-900 border-b-4 border-black">
              {integration.banner ? (
                <img
                  src={integration.banner}
                  alt={`${integration.businessName} cover poster`}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-r from-blue-700 via-indigo-700 to-emerald-600" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
              <div className="absolute top-4 right-4 flex items-center gap-2">
                <Badge className="bg-emerald-500 text-black font-black uppercase text-[10px] px-3 py-1 rounded-lg shadow-lg">
                  Google Business Connected ✓
                </Badge>
              </div>
              <div className="absolute bottom-5 left-6 right-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white p-1 border-4 border-black shadow-2xl overflow-hidden shrink-0">
                    {integration.logo ? (
                      <img
                        src={integration.logo}
                        alt={`${integration.businessName} logo`}
                        className="w-full h-full object-cover rounded-xl"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-blue-50 text-blue-600">
                        <Store className="w-8 h-8" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 text-white">
                    <h4 className="text-xl sm:text-3xl font-black italic uppercase leading-tight truncate">
                      {integration.businessName}
                    </h4>
                    <div className="flex flex-wrap items-center gap-2.5 mt-1 text-xs font-bold text-gray-200">
                      {integration.category && (
                        <span className="text-sky-300 uppercase tracking-wider">{integration.category}</span>
                      )}
                      {integration.rating && (
                        <span className="inline-flex items-center gap-1 text-yellow-400">
                          <Star className="w-3.5 h-3.5 fill-current" /> {integration.rating} ({integration.userRatingCount || 0})
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <Button
                    type="button"
                    onClick={handleSyncNow}
                    disabled={isProcessing}
                    className="h-11 px-4 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-[11px] rounded-xl shadow-lg"
                  >
                    {isProcessing ? (
                      <Loader2 className="animate-spin mr-2 w-4 h-4" />
                    ) : (
                      <RefreshCw className="mr-2 w-4 h-4" />
                    )}
                    Sync Live
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => openSearchModal(integration.businessName)}
                    className="h-11 px-4 bg-white/95 hover:bg-white text-black font-black uppercase text-[11px] rounded-xl border-2 border-black"
                  >
                    <Search className="mr-2 w-4 h-4" /> Change Business
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setConfirmDisconnect(true)}
                    className="h-11 w-11 bg-red-600/90 hover:bg-red-700 text-white rounded-xl"
                    title="Disconnect Google Business"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>

            {confirmDisconnect && (
              <div className="px-6 py-4 bg-red-500/10 border-b-2 border-red-500/30 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-bold text-red-500">
                  Disconnect this Google Business Profile link? (Your saved profile fields remain editable.)
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setConfirmDisconnect(false)}
                    className="h-8 text-xs font-bold"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    onClick={handleDisconnect}
                    className="h-8 text-xs font-black uppercase"
                  >
                    Confirm Disconnect
                  </Button>
                </div>
              </div>
            )}

            <div className="p-6 sm:p-8 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                <MetaCard
                  label="FULL ADDRESS"
                  value={integration.address || businessDetails.address}
                  icon={MapPin}
                  color="text-red-500"
                />
                <MetaCard
                  label="PHONE NUMBER"
                  value={integration.phone || businessDetails.phone || 'Not listed on Google'}
                  icon={Phone}
                  color="text-emerald-500"
                />
                <MetaCard
                  label="GOOGLE PLACE ID"
                  value={integration.placeId}
                  icon={Fingerprint}
                  color="text-purple-500"
                />
                <MetaCard
                  label="LAST GOOGLE SYNC"
                  value={lastSyncFormatted}
                  icon={Clock}
                  color="text-orange-500"
                />
              </div>

              {integration.location && (
                <div className="pt-4 border-t border-black/10 dark:border-white/10">
                  <h5 className="text-xs font-black uppercase tracking-widest text-gray-500 mb-3 flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-red-500" /> Verified Google Map Location
                  </h5>
                  <GoogleBusinessMap
                    lat={integration.location.lat}
                    lng={integration.location.lng}
                    businessName={integration.businessName}
                    address={integration.address}
                    googleMapsUri={integration.googleMapsUri}
                    directionsUri={integration.directionsUri}
                  />
                </div>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* ALWAYS-AVAILABLE DIRECT WEBSITE IMPORT MODULE */}
      <div className="p-6 sm:p-8 bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-sky-500/10 rounded-[2rem] border-4 border-dashed border-emerald-600/35 hover:border-emerald-600 flex flex-col lg:flex-row items-center justify-between gap-6 transition-all shadow-lg">
        <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
          <div className="p-4 bg-emerald-600 text-white rounded-3xl border-4 border-black shadow-xl shrink-0">
            <Link2 className="w-10 h-10" />
          </div>
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <Badge className="bg-emerald-600 text-white border border-black font-black uppercase text-[10px]">
                Direct URL Importer
              </Badge>
              {(businessDetails as any)?.importedWebsiteUrl && (
                <Badge className="bg-white text-emerald-700 border border-emerald-600/40 font-bold text-[10px]">
                  Last Imported ✓
                </Badge>
              )}
            </div>
            <h4 className="text-lg sm:text-2xl font-black italic uppercase text-foreground tracking-tight leading-tight">
              IMPORT ANY WEBSITE TO LIVE SHOP
            </h4>
            <p className="text-xs font-semibold text-gray-600 dark:text-gray-400 leading-relaxed max-w-xl">
              Kisi bhi website ka direct link dalein (Shopify, WooCommerce, business ya portfolio site) aur uska <strong>Logo, Banners, Products/Services, Prices, Gallery Photos, Phone, WhatsApp, Address, Social Links &amp; SEO</strong> seedha apni Live Shop Website par import karein.
            </p>
            {(businessDetails as any)?.importedWebsiteUrl && (
              <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 truncate max-w-lg">
                Source: {(businessDetails as any).importedWebsiteUrl}
              </p>
            )}
          </div>
        </div>
        <Button
          type="button"
          onClick={() => setIsWebsiteImportOpen(true)}
          className="w-full lg:w-auto h-14 px-8 bg-emerald-600 hover:bg-emerald-700 text-white border-4 border-black rounded-2xl font-black uppercase text-xs sm:text-sm tracking-wider shadow-[0_5px_0_#000] active:translate-y-0.5 shrink-0"
        >
          <Globe className="mr-2 w-5 h-5" /> Import Website URL
        </Button>
      </div>

      {/* ALWAYS-AVAILABLE VENDOR USER ID, PASSWORD, FORGOT PASSWORD & LOGOUT PANEL */}
      <VendorLoginCredentialsCard
        suggestedEmail={
          businessDetails.email && !isSyntheticMobileEmail(businessDetails.email)
            ? businessDetails.email
            : user?.email && !isSyntheticMobileEmail(user.email)
              ? user.email
              : ''
        }
        suggestedPhone={integration?.phone || businessDetails.phone || user?.phoneNumber || ''}
        suggestedBusinessName={integration?.businessName || businessDetails.name}
        businessDetailsSnapshot={businessDetails}
      />

      {/* DIRECT WEBSITE IMPORT WIZARD */}
      <WebsiteImportDialog
        open={isWebsiteImportOpen}
        onOpenChange={setIsWebsiteImportOpen}
        defaultUrl={integration?.website || businessDetails.website || ''}
      />

      {/* FULL GOOGLE BUSINESS SEARCH & IMPORT WIZARD */}
      <Dialog open={isImportDialogOpen} onOpenChange={handleImportDialogOpenChange}>
        <DialogContent className="max-w-[96vw] lg:max-w-5xl h-[90vh] bg-white dark:bg-[#0b0e14] border-[6px] border-black rounded-[2.5rem] p-0 overflow-hidden shadow-2xl flex flex-col">
          <DialogHeader className="p-6 sm:p-8 bg-black text-white border-b-4 border-blue-600 flex flex-row items-center justify-between shrink-0">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-blue-600 rounded-2xl shadow-lg">
                <Globe className="w-7 h-7 text-white" />
              </div>
              <div className="text-left">
                <DialogTitle className="text-xl sm:text-3xl font-black italic uppercase tracking-tight text-white leading-none">
                  GOOGLE BUSINESS PROFILE IMPORT
                </DialogTitle>
                <DialogDescription className="text-gray-400 font-semibold text-xs mt-1.5">
                  Import real Logo, Poster, Name, Address, Phone, Hours, Reviews &amp; Map Location from Google
                </DialogDescription>
              </div>
            </div>
            <DialogClose asChild>
              <Button variant="ghost" size="icon" className="text-white hover:bg-white/10 rounded-full h-10 w-10">
                <X className="h-6 w-6" />
              </Button>
            </DialogClose>
          </DialogHeader>

          <div className="flex-1 flex flex-col overflow-hidden bg-[#f4f6f9] dark:bg-[#0d1117] text-left">
            <ScrollArea className="flex-1">
              {/* STEP 1: LIVE GOOGLE BUSINESS SEARCH */}
              {importStep === 'search' && (
                <div className="p-6 sm:p-12 max-w-3xl mx-auto space-y-6">
                  <div className="p-6 sm:p-8 bg-white dark:bg-[#161b22] border-4 border-black rounded-[2rem] shadow-xl space-y-6">
                    <div className="space-y-1.5">
                      <Badge className="bg-blue-600 text-white px-4 py-1 font-black uppercase text-[10px]">
                        LIVE GOOGLE PLACES DISCOVERY
                      </Badge>
                      <h3 className="text-lg sm:text-xl font-black uppercase text-foreground">
                        Find Vendor&apos;s Google My Business Profile
                      </h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">
                        Enter the vendor&apos;s <strong>Business Name + City</strong>, <strong>Phone Number</strong>, or paste their <strong>Google Maps Link</strong>.
                      </p>
                    </div>

                    <div className="relative">
                      <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                      <Input
                        placeholder="e.g. Sharma Jewellers Mumbai or paste Google Maps URL"
                        value={searchQuery}
                        onChange={(e) => {
                          setSearchQuery(e.target.value);
                          setSearchError(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSearch();
                          }
                        }}
                        className="h-14 pl-12 pr-4 bg-black/5 dark:bg-black/40 border-2 border-black/15 dark:border-white/10 rounded-xl font-semibold text-base focus-visible:ring-2 focus-visible:ring-blue-600"
                      />
                    </div>

                    {searchError && (
                      <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start gap-3 text-red-500">
                        <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                        <p className="text-xs font-semibold leading-relaxed">{searchError}</p>
                      </div>
                    )}

                    <Button
                      type="button"
                      onClick={() => handleSearch()}
                      disabled={isProcessing || searchQuery.trim().length < 2}
                      className="w-full h-14 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-sm tracking-wider rounded-xl shadow-lg flex items-center justify-center gap-2.5"
                    >
                      {isProcessing ? (
                        <>
                          <Loader2 className="animate-spin w-5 h-5" /> Searching Google Maps...
                        </>
                      ) : (
                        <>
                          <Wand2 className="w-5 h-5" /> Search Google Business Profile
                        </>
                      )}
                    </Button>

                    {user?.displayName && (
                      <div className="pt-2 border-t border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-gray-500 font-medium">
                          Signed in as <strong>{user.displayName}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const suggested =
                              businessDetails.name && businessDetails.name !== 'Digital My Business'
                                ? businessDetails.name
                                : user.displayName || '';
                            if (suggested) {
                              setSearchQuery(suggested);
                              handleSearch(suggested);
                            }
                          }}
                          className="text-blue-600 dark:text-sky-400 font-black uppercase text-[11px] hover:underline"
                        >
                          Quick Search &ldquo;{businessDetails.name !== 'Digital My Business' ? businessDetails.name : user.displayName}&rdquo;
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* STEP 2: REAL GOOGLE SEARCH RESULTS */}
              {importStep === 'results' && (
                <div className="p-6 sm:p-10 max-w-5xl mx-auto space-y-6 pb-16">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/10 dark:border-white/10 pb-4">
                    <h3 className="text-lg sm:text-2xl font-black italic uppercase text-foreground flex items-center gap-2.5">
                      <Layers className="w-6 h-6 text-blue-500" /> Verified Google Matches ({searchResults.length})
                    </h3>
                    <Button
                      type="button"
                      onClick={() => setImportStep('search')}
                      variant="outline"
                      className="font-black uppercase text-xs rounded-xl"
                    >
                      <ArrowLeft className="w-4 h-4 mr-1.5" /> New Search
                    </Button>
                  </div>

                  <div className="grid gap-4">
                    {searchResults.map((biz) => (
                      <Card
                        key={biz.placeId}
                        className="bg-white dark:bg-[#161b22] border-2 border-black/20 dark:border-white/10 hover:border-blue-600 rounded-2xl p-5 shadow-md transition-all flex flex-col md:flex-row items-start md:items-center justify-between gap-5"
                      >
                        <div className="flex items-start gap-4 min-w-0 flex-1">
                          <div className="w-20 h-20 rounded-xl bg-black/5 overflow-hidden border border-black/10 shrink-0 flex items-center justify-center">
                            {biz.banner || biz.photos[0]?.uri ? (
                              <img
                                src={biz.banner || biz.photos[0]?.uri}
                                alt={biz.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Store className="w-8 h-8 text-gray-400" />
                            )}
                          </div>
                          <div className="space-y-1.5 min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="text-lg font-black uppercase leading-tight truncate">{biz.name}</h4>
                              {biz.businessStatus === 'OPERATIONAL' && (
                                <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-none text-[10px] font-black uppercase">
                                  Active
                                </Badge>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
                              {biz.rating !== null && (
                                <span className="inline-flex items-center gap-1 text-yellow-500">
                                  <Star className="w-3.5 h-3.5 fill-current" /> {biz.rating} ({biz.userRatingCount})
                                </span>
                              )}
                              <span className="text-blue-600 dark:text-sky-400 uppercase">{biz.category}</span>
                              {biz.phone && (
                                <span className="text-gray-500 flex items-center gap-1">
                                  <Smartphone className="w-3.5 h-3.5" /> {biz.phone}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-gray-600 dark:text-gray-400 flex items-start gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-red-500 shrink-0 mt-0.5" />
                              <span>{biz.address}</span>
                            </p>
                          </div>
                        </div>

                        <Button
                          type="button"
                          disabled={isLoadingDetails}
                          onClick={() => handleSelectBusiness(biz)}
                          className="w-full md:w-auto h-12 px-6 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-xs rounded-xl shadow-md shrink-0"
                        >
                          {isLoadingDetails && selectedBusiness?.placeId === biz.placeId ? (
                            <Loader2 className="animate-spin w-4 h-4 mr-2" />
                          ) : null}
                          Select &amp; Preview <ChevronRight className="w-4 h-4 ml-1" />
                        </Button>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {/* STEP 3: FULL PREVIEW + LOGO/POSTER PICKER + INTERACTIVE MAP */}
              {importStep === 'preview' && selectedBusiness && (
                <div className="p-6 sm:p-10 max-w-5xl mx-auto space-y-6 pb-20">
                  <div className="flex items-center justify-between gap-4 border-b border-black/10 dark:border-white/10 pb-4">
                    <div className="flex items-center gap-3">
                      <Button
                        type="button"
                        onClick={() => setImportStep('results')}
                        variant="outline"
                        size="icon"
                        className="h-10 w-10 rounded-xl"
                      >
                        <ArrowLeft className="w-5 h-5" />
                      </Button>
                      <div>
                        <h3 className="text-xl sm:text-2xl font-black italic uppercase leading-none">
                          FULL IMPORT PREVIEW
                        </h3>
                        <p className="text-xs text-gray-500 mt-1">
                          Review real Google details, choose Logo &amp; Poster photo, and confirm import
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* LEFT COLUMN: LIVE PROFILE PREVIEW + GALLERY + MAP */}
                    <div className="lg:col-span-8 space-y-6">
                      {/* Cover Poster + Logo Hero Card */}
                      <Card className="bg-white dark:bg-[#161b22] border-4 border-black rounded-[2rem] overflow-hidden shadow-xl">
                        <div className="relative aspect-[16/8] w-full bg-slate-900 border-b-4 border-black">
                          {chosenBannerUrl ? (
                            <img
                              src={chosenBannerUrl}
                              alt={`${selectedBusiness.name} poster`}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full bg-gradient-to-br from-blue-700 to-slate-900 flex items-center justify-center text-white/50 text-xs font-bold uppercase">
                              No Cover Photo on Google
                            </div>
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                          <div className="absolute bottom-5 left-5 right-5 flex items-center gap-4">
                            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white p-1 border-4 border-black shadow-xl overflow-hidden shrink-0">
                              {chosenLogoUrl ? (
                                <img
                                  src={chosenLogoUrl}
                                  alt={`${selectedBusiness.name} logo`}
                                  className="w-full h-full object-cover rounded-xl"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center bg-blue-50 text-blue-600">
                                  <Store className="w-7 h-7" />
                                </div>
                              )}
                            </div>
                            <div className="text-white min-w-0">
                              <h4 className="text-xl sm:text-2xl font-black italic uppercase leading-tight truncate">
                                {selectedBusiness.name}
                              </h4>
                              <p className="text-xs font-bold uppercase tracking-wider text-sky-300 mt-1">
                                {selectedBusiness.category}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="p-6 space-y-5">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                            <PreviewDetail
                              icon={MapPin}
                              label="Full Address"
                              value={selectedBusiness.address || 'Not provided'}
                              color="text-red-500"
                            />
                            <PreviewDetail
                              icon={Phone}
                              label="Phone Number"
                              value={selectedBusiness.phone || 'Not listed'}
                              color="text-emerald-500"
                            />
                            <PreviewDetail
                              icon={Globe}
                              label="Website"
                              value={selectedBusiness.website || 'Not listed'}
                              color="text-blue-500"
                            />
                            <PreviewDetail
                              icon={Star}
                              label="Google Rating"
                              value={
                                selectedBusiness.rating !== null
                                  ? `${selectedBusiness.rating} ★ (${selectedBusiness.userRatingCount} reviews)`
                                  : 'No ratings yet'
                              }
                              color="text-yellow-500"
                            />
                          </div>

                          {(selectedBusiness.city || selectedBusiness.state || selectedBusiness.pincode) && (
                            <div className="flex flex-wrap gap-2 pt-2 border-t border-black/10 dark:border-white/10">
                              {selectedBusiness.city && (
                                <Badge variant="secondary" className="font-bold text-xs">
                                  City: {selectedBusiness.city}
                                </Badge>
                              )}
                              {selectedBusiness.state && (
                                <Badge variant="secondary" className="font-bold text-xs">
                                  State: {selectedBusiness.state}
                                </Badge>
                              )}
                              {selectedBusiness.pincode && (
                                <Badge variant="secondary" className="font-bold text-xs">
                                  Pincode: {selectedBusiness.pincode}
                                </Badge>
                              )}
                            </div>
                          )}

                          {selectedBusiness.description && (
                            <div className="pt-2 border-t border-black/10 dark:border-white/10">
                              <p className="text-[10px] font-black uppercase text-gray-500 tracking-widest mb-1">
                                Business Description
                              </p>
                              <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                                {selectedBusiness.description}
                              </p>
                            </div>
                          )}
                        </div>
                      </Card>

                      {/* GOOGLE PHOTO PICKER (SELECT IMAGES FOR MY CATALOGUE + CHOOSE LOGO & POSTER) */}
                      {selectedBusiness.photos.length > 0 && (
                        <Card className="bg-white dark:bg-[#161b22] border-2 border-black/20 dark:border-white/10 rounded-[2rem] p-6 space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="space-y-0.5">
                              <h5 className="text-sm font-black uppercase flex items-center gap-2">
                                <ImageIcon className="w-4 h-4 text-pink-500" />
                                Google My Business Images ({selectedCataloguePhotoUris.length}/{selectedBusiness.photos.length} Selected for My Catalogue)
                              </h5>
                              <p className="text-[11px] text-gray-500 font-medium">
                                Tap any image to select/unselect it for <strong>My Catalogue</strong>, or set your Logo &amp; Poster.
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => setSelectedCataloguePhotoUris(selectedBusiness.photos.map((p) => p.uri))}
                                className="h-8 text-[10px] font-black uppercase rounded-lg"
                              >
                                Select All
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => setSelectedCataloguePhotoUris([])}
                                className="h-8 text-[10px] font-black uppercase rounded-lg text-gray-500"
                              >
                                Clear
                              </Button>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                            {selectedBusiness.photos.map((photo, idx) => {
                              const isLogo = chosenLogoUrl === photo.uri;
                              const isBanner = chosenBannerUrl === photo.uri;
                              const isInCatalogue = selectedCataloguePhotoUris.includes(photo.uri);
                              return (
                                <div
                                  key={photo.name || idx}
                                  className={cn(
                                    'rounded-xl overflow-hidden border-2 bg-black/5 flex flex-col transition-all',
                                    isInCatalogue
                                      ? 'border-emerald-500 ring-2 ring-emerald-500/20'
                                      : 'border-black/10 dark:border-white/10 opacity-75'
                                  )}
                                >
                                  <div
                                    onClick={() => toggleCataloguePhoto(photo.uri)}
                                    className="relative aspect-[4/3] w-full bg-slate-900 cursor-pointer group"
                                  >
                                    <img
                                      src={photo.uri}
                                      alt={`${selectedBusiness.name} Google photo ${idx + 1}`}
                                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                    />
                                    <div className="absolute top-1.5 left-1.5 flex flex-wrap gap-1">
                                      {isLogo && (
                                        <span className="px-2 py-0.5 rounded bg-blue-600 text-white text-[9px] font-black uppercase">
                                          Logo
                                        </span>
                                      )}
                                      {isBanner && (
                                        <span className="px-2 py-0.5 rounded bg-purple-600 text-white text-[9px] font-black uppercase">
                                          Poster
                                        </span>
                                      )}
                                    </div>
                                    <div className="absolute top-1.5 right-1.5">
                                      <span
                                        className={cn(
                                          'inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-black uppercase shadow',
                                          isInCatalogue
                                            ? 'bg-emerald-500 text-slate-950'
                                            : 'bg-black/70 text-gray-300'
                                        )}
                                      >
                                        {isInCatalogue ? 'Catalogue ✓' : '+ Select'}
                                      </span>
                                    </div>
                                  </div>
                                  <div className="p-2 space-y-1.5">
                                    <button
                                      type="button"
                                      onClick={() => toggleCataloguePhoto(photo.uri)}
                                      className={cn(
                                        'w-full py-1.5 rounded-lg text-[10px] font-black uppercase transition-colors flex items-center justify-center gap-1',
                                        isInCatalogue
                                          ? 'bg-emerald-600 text-white'
                                          : 'bg-black/10 dark:bg-white/10 hover:bg-emerald-600/20 text-foreground'
                                      )}
                                    >
                                      <CheckCircle2 className="w-3 h-3" />
                                      {isInCatalogue ? 'Selected for My Catalogue' : 'Add to My Catalogue'}
                                    </button>
                                    <div className="grid grid-cols-2 gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => setChosenLogoUrl(photo.uri)}
                                        className={cn(
                                          'py-1 rounded-lg text-[10px] font-black uppercase transition-colors',
                                          isLogo
                                            ? 'bg-blue-600 text-white'
                                            : 'bg-black/10 dark:bg-white/10 hover:bg-blue-600/20 text-foreground'
                                        )}
                                      >
                                        Set Logo
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setChosenBannerUrl(photo.uri)}
                                        className={cn(
                                          'py-1 rounded-lg text-[10px] font-black uppercase transition-colors',
                                          isBanner
                                            ? 'bg-purple-600 text-white'
                                            : 'bg-black/10 dark:bg-white/10 hover:bg-purple-600/20 text-foreground'
                                        )}
                                      >
                                        Set Poster
                                      </button>
                                    </div>
                                    {photo.attribution?.displayName && (
                                      <p className="text-[9px] text-gray-500 truncate">
                                        Photo:{' '}
                                        {photo.attribution.uri ? (
                                          <a
                                            href={photo.attribution.uri}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="underline hover:text-blue-500"
                                          >
                                            {photo.attribution.displayName}
                                          </a>
                                        ) : (
                                          photo.attribution.displayName
                                        )}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </Card>
                      )}

                      {/* INTERACTIVE GOOGLE MAP LOCATION */}
                      {selectedBusiness.location && (
                        <Card className="bg-white dark:bg-[#161b22] border-2 border-black/20 dark:border-white/10 rounded-[2rem] p-6 space-y-3">
                          <h5 className="text-sm font-black uppercase flex items-center gap-2">
                            <MapPin className="w-4 h-4 text-red-500" /> Live Google Map Location
                          </h5>
                          <GoogleBusinessMap
                            lat={selectedBusiness.location.lat}
                            lng={selectedBusiness.location.lng}
                            businessName={selectedBusiness.name}
                            address={selectedBusiness.address}
                            googleMapsUri={selectedBusiness.googleMapsUri}
                            directionsUri={selectedBusiness.directionsUri}
                          />
                        </Card>
                      )}

                      {/* OPENING HOURS & REVIEWS PREVIEW */}
                      {(selectedBusiness.openingHoursText.length > 0 || selectedBusiness.reviews.length > 0) && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {selectedBusiness.openingHoursText.length > 0 && (
                            <Card className="bg-white dark:bg-[#161b22] border-2 border-black/15 dark:border-white/10 rounded-2xl p-5 space-y-2.5">
                              <h5 className="text-xs font-black uppercase flex items-center gap-2 text-orange-500">
                                <Clock className="w-4 h-4" /> Opening Hours
                              </h5>
                              <ul className="space-y-1 text-xs text-gray-600 dark:text-gray-300">
                                {selectedBusiness.openingHoursText.map((line, i) => (
                                  <li key={i}>{line}</li>
                                ))}
                              </ul>
                            </Card>
                          )}

                          {selectedBusiness.reviews.length > 0 && (
                            <Card className="bg-white dark:bg-[#161b22] border-2 border-black/15 dark:border-white/10 rounded-2xl p-5 space-y-3">
                              <h5 className="text-xs font-black uppercase flex items-center gap-2 text-yellow-500">
                                <MessageSquare className="w-4 h-4" /> Recent Google Reviews
                              </h5>
                              <div className="space-y-2.5">
                                {selectedBusiness.reviews.slice(0, 3).map((rev, i) => (
                                  <div
                                    key={i}
                                    className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 text-xs space-y-1"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-bold truncate">{rev.author}</span>
                                      <span className="text-yellow-500 font-black shrink-0">{rev.rating} ★</span>
                                    </div>
                                    {rev.text && (
                                      <p className="text-gray-600 dark:text-gray-400 line-clamp-2">{rev.text}</p>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </Card>
                          )}
                        </div>
                      )}
                    </div>

                    {/* RIGHT COLUMN: IMPORT TOGGLES & PRIMARY CTA */}
                    <div className="lg:col-span-4 space-y-5">
                      <Card className="bg-[#161b22] text-white border-4 border-black rounded-[2rem] p-6 space-y-4 shadow-xl">
                        <h4 className="text-xs font-black uppercase text-sky-400 tracking-widest border-b border-white/10 pb-3">
                          Select Data to Import
                        </h4>
                        <div className="space-y-3">
                          <SyncToggle
                            label="Name, Category, Phone & Website"
                            active={importPrefs.identity}
                            onChange={(v: boolean) => setImportPrefs({ ...importPrefs, identity: v })}
                          />
                          <SyncToggle
                            label="Logo & Cover Poster"
                            active={importPrefs.media}
                            onChange={(v: boolean) => setImportPrefs({ ...importPrefs, media: v })}
                          />
                          <SyncToggle
                            label={`Selected Photos to My Catalogue (${selectedCataloguePhotoUris.length})`}
                            active={importPrefs.catalogueImages}
                            onChange={(v: boolean) =>
                              setImportPrefs({ ...importPrefs, catalogueImages: v })
                            }
                          />
                          <SyncToggle
                            label="Address, City/Pin & Map Pin"
                            active={importPrefs.address}
                            onChange={(v: boolean) => setImportPrefs({ ...importPrefs, address: v })}
                          />
                          <SyncToggle
                            label="Business Opening Hours"
                            active={importPrefs.hours}
                            onChange={(v: boolean) => setImportPrefs({ ...importPrefs, hours: v })}
                          />
                          <SyncToggle
                            label="Google Rating & Reviews"
                            active={importPrefs.reviews}
                            onChange={(v: boolean) => setImportPrefs({ ...importPrefs, reviews: v })}
                          />
                        </div>
                      </Card>

                      {/* AUTO VENDOR LOGIN ID & PASSWORD SETUP CARD */}
                      {!hasPasswordProvider && (
                        <div ref={accountCardRef}>
                          <Card className="bg-gradient-to-br from-white via-[#F0F9FF] to-[#E0F2FE] border-[3px] border-sky-400 border-b-[6px] border-b-sky-600 rounded-[2rem] p-5 space-y-3.5 shadow-lg text-slate-900">
                            <div className="flex items-start justify-between gap-3">
                              <div className="space-y-0.5">
                                <h4 className="text-xs font-black uppercase text-sky-900 flex items-center gap-1.5">
                                  <KeyRound className="w-4 h-4 text-sky-600" />
                                  Auto Vendor Account &amp; Password
                                </h4>
                                <p className="text-[11px] font-bold text-slate-600 leading-snug">
                                  Google import ke sath Email ya Mobile se User ID aur Password banayein.
                                </p>
                              </div>
                              <Switch
                                checked={autoCreateAccount}
                                onCheckedChange={(checked) => {
                                  setAutoCreateAccount(checked);
                                  setAccountSetupError(null);
                                }}
                                className="data-[state=checked]:bg-sky-600 shrink-0"
                              />
                            </div>

                            {autoCreateAccount && (
                              <div className="space-y-3 pt-1">
                                {accountSetupError && (
                                  <div className="p-3 rounded-xl bg-rose-50 border-2 border-rose-400 flex items-start gap-2 text-rose-700 text-[11px] font-extrabold leading-snug">
                                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                                    <span>{accountSetupError}</span>
                                  </div>
                                )}

                                <div className="grid grid-cols-2 gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setAccountIdType('email');
                                      setAccountSetupError(null);
                                      const fallbackEmail =
                                        user?.email && !isSyntheticMobileEmail(user.email)
                                          ? user.email
                                          : businessDetails.email && !isSyntheticMobileEmail(businessDetails.email)
                                            ? businessDetails.email
                                            : '';
                                      setAccountUserId(fallbackEmail);
                                    }}
                                    className={cn(
                                      'py-1.5 rounded-xl text-[10px] font-black uppercase border-2 transition-all',
                                      accountIdType === 'email'
                                        ? 'bg-sky-600 text-white border-sky-700'
                                        : 'bg-white text-slate-700 border-sky-200'
                                    )}
                                  >
                                    Email as ID
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setAccountIdType('mobile');
                                      setAccountSetupError(null);
                                      setAccountUserId(selectedBusiness.phone || businessDetails.phone || '');
                                    }}
                                    className={cn(
                                      'py-1.5 rounded-xl text-[10px] font-black uppercase border-2 transition-all',
                                      accountIdType === 'mobile'
                                        ? 'bg-sky-600 text-white border-sky-700'
                                        : 'bg-white text-slate-700 border-sky-200'
                                    )}
                                  >
                                    Mobile as ID
                                  </button>
                                </div>

                                <div className="space-y-1">
                                  <Label className="text-[10px] font-black uppercase text-slate-700">
                                    {accountIdType === 'email' ? 'Vendor Email User ID' : 'Vendor Mobile User ID'}
                                  </Label>
                                  <Input
                                    value={accountUserId}
                                    onChange={(e) => {
                                      setAccountUserId(e.target.value);
                                      if (accountSetupError) setAccountSetupError(null);
                                    }}
                                    placeholder={accountIdType === 'email' ? 'vendor@gmail.com' : '9876543210'}
                                    className="h-10 bg-white border-2 border-sky-200 rounded-xl font-bold text-xs text-slate-900"
                                  />
                                </div>

                                <div className="space-y-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <Label className="text-[10px] font-black uppercase text-slate-700">
                                      Create Password (min 6 chars)
                                    </Label>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const generated = generateStrongVendorPassword(10);
                                        setAccountPassword(generated);
                                        setAccountConfirmPassword(generated);
                                        setShowAccountPass(true);
                                        setAccountSetupError(null);
                                        toast({
                                          title: 'Strong Password Generated ✓',
                                          description: 'Dono box mein auto-fill ho gaya hai. Import ke baad copy kar lein.',
                                        });
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[10px] font-black uppercase tracking-wide shadow-sm transition-all"
                                    >
                                      <Wand2 className="w-3 h-3" /> Auto Generate
                                    </button>
                                  </div>
                                  <div className="relative">
                                    <Lock className="w-3.5 h-3.5 text-sky-600 absolute left-3 top-1/2 -translate-y-1/2" />
                                    <Input
                                      type={showAccountPass ? 'text' : 'password'}
                                      autoComplete="new-password"
                                      value={accountPassword}
                                      onChange={(e) => {
                                        setAccountPassword(e.target.value);
                                        if (accountSetupError) setAccountSetupError(null);
                                      }}
                                      placeholder="e.g. Shop@1234"
                                      className="h-10 pl-8 pr-9 bg-white border-2 border-sky-200 rounded-xl font-bold text-xs text-slate-900"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => setShowAccountPass((v) => !v)}
                                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
                                      aria-label={showAccountPass ? 'Hide password' : 'Show password'}
                                    >
                                      {showAccountPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                    </button>
                                  </div>
                                </div>

                                <div className="space-y-1">
                                  <Label className="text-[10px] font-black uppercase text-slate-700">
                                    Confirm Password
                                  </Label>
                                  <div className="relative">
                                    <Lock className="w-3.5 h-3.5 text-sky-600 absolute left-3 top-1/2 -translate-y-1/2" />
                                    <Input
                                      type={showAccountPass ? 'text' : 'password'}
                                      autoComplete="new-password"
                                      value={accountConfirmPassword}
                                      onChange={(e) => {
                                        setAccountConfirmPassword(e.target.value);
                                        if (accountSetupError) setAccountSetupError(null);
                                      }}
                                      placeholder="Same password dobara dalein"
                                      className="h-10 pl-8 pr-9 bg-white border-2 border-sky-200 rounded-xl font-bold text-xs text-slate-900"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => setShowAccountPass((v) => !v)}
                                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
                                      aria-label={showAccountPass ? 'Hide confirm password' : 'Show confirm password'}
                                    >
                                      {showAccountPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                    </button>
                                  </div>
                                </div>

                                {/* Live Password Length & Match Status */}
                                {(accountPassword.length > 0 || accountConfirmPassword.length > 0) && (
                                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                    <span
                                      className={cn(
                                        'px-2 py-0.5 rounded-md text-[10px] font-black border',
                                        accountPassword.trim().length >= 6 && !/\s/.test(accountPassword.trim())
                                          ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                          : 'bg-amber-50 text-amber-800 border-amber-300'
                                      )}
                                    >
                                      {/\s/.test(accountPassword.trim())
                                        ? '✗ No spaces allowed'
                                        : accountPassword.trim().length >= 6
                                          ? '✓ 6+ chars OK'
                                          : `${accountPassword.trim().length}/6 chars`}
                                    </span>
                                    {accountConfirmPassword.length > 0 && (
                                      <span
                                        className={cn(
                                          'px-2 py-0.5 rounded-md text-[10px] font-black border',
                                          accountPassword.trim() === accountConfirmPassword.trim()
                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                            : 'bg-rose-50 text-rose-700 border-rose-300'
                                        )}
                                      >
                                        {accountPassword.trim() === accountConfirmPassword.trim()
                                          ? '✓ Password Matched'
                                          : '✗ Match nahi kar raha'}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </Card>
                        </div>
                      )}

                      <Button
                        type="button"
                        disabled={isProcessing}
                        onClick={handleImportEverything}
                        className="w-full h-16 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase text-base tracking-wider rounded-2xl shadow-xl border-b-4 border-emerald-950 active:border-b-0 flex items-center justify-center gap-2"
                      >
                        {isProcessing ? (
                          <Loader2 className="animate-spin w-5 h-5" />
                        ) : (
                          <Zap className="w-5 h-5" />
                        )}
                        {autoCreateAccount && !hasPasswordProvider
                          ? 'IMPORT & CREATE LOGIN'
                          : 'IMPORT FULL PROFILE'}
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 4: IMPORT PROGRESS */}
              {importStep === 'import' && (
                <div className="p-8 sm:p-16 max-w-xl mx-auto text-center space-y-8">
                  <Loader2 className="w-20 h-20 text-blue-600 animate-spin mx-auto" />
                  <div className="space-y-3">
                    <h3 className="text-2xl font-black italic uppercase">IMPORTING FROM GOOGLE...</h3>
                    <div className="h-4 w-full bg-black/10 dark:bg-white/10 rounded-full overflow-hidden p-0.5">
                      <div
                        className="h-full bg-blue-600 rounded-full transition-all duration-300"
                        style={{ width: `${importProgress}%` }}
                      />
                    </div>
                  </div>
                  <Card className="bg-black/80 text-left rounded-2xl p-5 space-y-2 border border-white/10">
                    {importLogs.map((log, i) => (
                      <p key={i} className="text-xs font-mono text-emerald-400">
                        {log}
                      </p>
                    ))}
                  </Card>
                </div>
              )}

              {/* STEP 5: IMPORT COMPLETE */}
              {importStep === 'final' && selectedBusiness && (
                <div className="p-8 sm:p-14 max-w-2xl mx-auto text-center space-y-8 animate-in zoom-in duration-300">
                  <div className="w-24 h-24 bg-emerald-600 rounded-full border-4 border-white shadow-2xl flex items-center justify-center mx-auto">
                    <CheckCircle className="w-12 h-12 text-white" />
                  </div>
                  <div className="space-y-2">
                    <h2 className="text-3xl sm:text-4xl font-black italic uppercase">IMPORT COMPLETE ✓</h2>
                    <p className="text-sm text-gray-500 font-medium">
                      <strong>{selectedBusiness.name}</strong> has been imported with verified Logo, Poster, Address, Hours, Reviews, and Live Map Location.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <ResultNode label="LOGO & POSTER" done icon={ImageIcon} />
                    <ResultNode label="PROFILE" done icon={User} />
                    <ResultNode label="MAP PIN" done icon={MapPin} />
                    <ResultNode label="WEBSITE" done icon={Globe} />
                  </div>
                  {createdAccountInfo?.displayId && (
                    <div className="p-4 rounded-2xl bg-sky-50 border-2 border-sky-300 text-left space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-[10px] font-black uppercase tracking-wider text-sky-700">
                              Vendor Login User ID Ready ✓
                            </p>
                            {createdAccountInfo.passwordStatus &&
                              createdAccountInfo.passwordStatus !== 'existing' && (
                                <Badge className="bg-emerald-600 text-white border-none text-[9px] font-black uppercase px-2 py-0.5">
                                  {createdAccountInfo.passwordStatus === 'cloud_created' ||
                                  createdAccountInfo.passwordStatus === 'cloud_linked'
                                    ? 'Cloud + Local Password Active ✓'
                                    : 'Password Saved & Ready ✓'}
                                </Badge>
                              )}
                          </div>
                          <p className="text-sm font-black text-slate-900 truncate">
                            {createdAccountInfo.displayId}
                          </p>
                          <p className="text-[11px] font-semibold text-slate-600">
                            {createdAccountInfo.statusNote ||
                              'Isi Login ID aur apne banaye password se login, logout aur forgot password kar sakte hain.'}
                          </p>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(createdAccountInfo.displayId);
                              setCopiedCreatedId(true);
                              toast({ title: 'Login ID Copied ✓', description: createdAccountInfo.displayId });
                              setTimeout(() => setCopiedCreatedId(false), 2000);
                            } catch {
                              toast({ variant: 'destructive', title: 'Copy Failed' });
                            }
                          }}
                          className="h-9 px-3 rounded-xl border-2 border-sky-300 text-sky-800 font-black uppercase text-[10px] shrink-0"
                        >
                          {copiedCreatedId ? (
                            <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 mr-1" />
                          )}
                          {copiedCreatedId ? 'Copied' : 'Copy ID'}
                        </Button>
                      </div>

                      {createdAccountInfo.oneTimePassword && (
                        <div className="p-3 rounded-xl bg-white border-2 border-emerald-200 flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[10px] font-black uppercase tracking-wider text-emerald-700">
                              Created Password (One-Time View)
                            </p>
                            <p className="text-sm font-black font-mono text-slate-900">
                              {showCreatedPass ? createdAccountInfo.oneTimePassword : '••••••••••'}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => setShowCreatedPass((v) => !v)}
                              className="h-8 px-2.5 rounded-lg border border-slate-300 text-slate-700 font-bold text-[10px]"
                            >
                              {showCreatedPass ? <EyeOff className="w-3.5 h-3.5 mr-1" /> : <Eye className="w-3.5 h-3.5 mr-1" />}
                              {showCreatedPass ? 'Hide' : 'Show'}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={async () => {
                                if (!createdAccountInfo.oneTimePassword) return;
                                try {
                                  await navigator.clipboard.writeText(createdAccountInfo.oneTimePassword);
                                  setCopiedCreatedPass(true);
                                  toast({ title: 'Password Copied ✓', description: 'Safe jagah save kar lein.' });
                                  setTimeout(() => setCopiedCreatedPass(false), 2000);
                                } catch {
                                  toast({ variant: 'destructive', title: 'Copy Failed' });
                                }
                              }}
                              className="h-8 px-2.5 rounded-lg border-2 border-emerald-300 bg-emerald-50 text-emerald-800 font-black uppercase text-[10px]"
                            >
                              {copiedCreatedPass ? (
                                <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5 mr-1" />
                              )}
                              {copiedCreatedPass ? 'Copied' : 'Copy Pass'}
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                  <div className="flex flex-col sm:flex-row gap-3 pt-4">
                    <Button
                      type="button"
                      onClick={() => {
                        handleImportDialogOpenChange(false);
                        setHomeScreen('My Catalogue');
                      }}
                      className="flex-1 h-14 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-sm rounded-xl"
                    >
                      <LayoutGrid className="w-4 h-4 mr-2" /> Open My Catalogue
                    </Button>
                    <Button
                      type="button"
                      onClick={() => handleImportDialogOpenChange(false)}
                      className="flex-1 h-14 bg-black text-white hover:bg-gray-900 font-black uppercase text-sm rounded-xl"
                    >
                      Done
                    </Button>
                  </div>
                </div>
              )}
            </ScrollArea>
          </div>

          <DialogFooter className="px-6 py-4 bg-black border-t-2 border-blue-600 flex flex-row items-center justify-between gap-4 shrink-0">
            <DialogClose asChild>
              <Button variant="ghost" className="h-10 px-4 font-black uppercase text-xs text-gray-400 hover:text-white">
                Close
              </Button>
            </DialogClose>
            <div className="flex items-center gap-2 text-white/50">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span className="text-[10px] font-bold uppercase tracking-wider">
                Powered by Google Maps Platform (Places API)
              </span>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// --- UTILITY SUB-COMPONENTS ---

function MetaCard({ label, value, icon: Icon, color }: any) {
  return (
    <div className="p-4 rounded-2xl bg-black/5 dark:bg-white/5 flex flex-col gap-1.5 text-left">
      <div className="flex items-center gap-1.5">
        <Icon className={cn('w-3.5 h-3.5 shrink-0', color)} />
        <span className="text-[10px] font-black uppercase text-gray-500 tracking-wider">{label}</span>
      </div>
      <p className="text-xs font-bold text-foreground break-words leading-snug">{value || 'Not available'}</p>
    </div>
  );
}

function PreviewDetail({ icon: Icon, label, value, color }: any) {
  return (
    <div className="flex items-start gap-2.5 p-3 rounded-xl bg-black/5 dark:bg-white/5">
      <Icon className={cn('w-4 h-4 shrink-0 mt-0.5', color)} />
      <div className="min-w-0">
        <p className="text-[10px] font-black uppercase text-gray-500 tracking-wider">{label}</p>
        <p className="text-xs font-semibold text-foreground break-words mt-0.5">{value}</p>
      </div>
    </div>
  );
}

function SyncToggle({ label, active, onChange }: any) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 p-3.5 rounded-xl border transition-all',
        active ? 'bg-blue-600/15 border-blue-500/40' : 'bg-black/30 border-white/5 opacity-60'
      )}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <CheckCircle2 className={cn('w-4 h-4 shrink-0', active ? 'text-emerald-400' : 'text-gray-500')} />
        <span className="text-xs font-bold text-white leading-tight">{label}</span>
      </div>
      {onChange && (
        <Switch checked={active} onCheckedChange={onChange} className="data-[state=checked]:bg-emerald-500 shrink-0" />
      )}
    </div>
  );
}

function ResultNode({ label, icon: Icon, done }: any) {
  return (
    <div className="flex flex-col items-center gap-2 p-4 bg-black/5 dark:bg-white/5 rounded-2xl border border-black/10 dark:border-white/10">
      <div className={cn('p-2.5 rounded-xl', done ? 'bg-emerald-600 text-white' : 'bg-gray-700 text-gray-400')}>
        <Icon className="w-5 h-5" />
      </div>
      <span className="text-[10px] font-black uppercase tracking-wider">{label}</span>
      {done && (
        <Badge className="bg-emerald-600/15 text-emerald-500 border-none px-2 h-5 text-[9px] font-black">
          SYNCED ✓
        </Badge>
      )}
    </div>
  );
}
