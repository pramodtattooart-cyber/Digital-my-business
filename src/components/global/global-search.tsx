'use client';

import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  Search,
  X,
  Clock,
  ArrowRight,
  Trash2,
  Home,
  LayoutGrid,
  ShoppingBag,
  Wrench,
  Store,
  User,
  Crown,
  LogIn,
  ShieldCheck,
  Sparkles,
  Loader2,
} from 'lucide-react';
import { collection, getDocs, limit, query as fsQuery } from 'firebase/firestore';
import { useGlobalSearch } from '@/context/global-search-provider';
import { useGlobalNavigation } from '@/context/global-navigation-provider';
import { useAppState } from '@/context/app-state-provider';
import { useFirebase, useUser } from '@/firebase';
import { menuData } from '@/lib/menu-data';
import { getLocalReferredVendors } from '@/lib/local-referred-vendors-store';
import { ADMIN_VIEW_LABELS } from '@/lib/admin-live-utils';
import { cn } from '@/lib/utils';

type SearchCategory = 'all' | 'pages' | 'products' | 'services' | 'vendors';

interface SearchResultItem {
  id: string;
  title: string;
  subtitle: string;
  category: Exclude<SearchCategory, 'all'>;
  groupLabel: string;
  keywords: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

const FILTER_TABS: Array<{ id: SearchCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'pages', label: 'Pages & Menus' },
  { id: 'products', label: 'Products' },
  { id: 'services', label: 'Services' },
  { id: 'vendors', label: 'Vendors & Clients' },
];

interface GlobalSearchButtonProps {
  className?: string;
  compact?: boolean;
  variant?: 'default' | 'dark';
  placeholder?: string;
}

/**
 * Professional 3D Global Search Button for headers across desktop and mobile.
 */
export function GlobalSearchButton({
  className,
  compact = false,
  variant = 'default',
  placeholder = 'Search website...',
}: GlobalSearchButtonProps) {
  const { openSearch } = useGlobalSearch();

  return (
    <button
      type="button"
      onClick={() => openSearch()}
      aria-label="Open Global Search"
      title="Search pages, menus, products, services & vendors (Ctrl+K)"
      className={cn(
        'group inline-flex items-center justify-center gap-2 shrink-0 whitespace-nowrap transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
        compact
          ? 'h-10 w-10 rounded-full'
          : 'h-10 px-3 sm:px-4 rounded-full',
        variant === 'dark'
          ? 'bg-slate-900 hover:bg-slate-800 text-slate-100 border border-slate-700 shadow-[0_3px_0_rgba(15,23,42,0.85)] active:translate-y-0.5'
          : 'theme-btn-3d',
        className
      )}
    >
      <Search className="w-4 h-4 shrink-0 stroke-[2.5] transition-transform duration-150 group-hover:scale-110" />
      {!compact && (
        <>
          <span className="hidden md:inline text-xs font-extrabold tracking-tight">
            {placeholder}
          </span>
          <span className="hidden xl:inline-flex items-center px-1.5 py-0.5 rounded-md bg-white/20 text-[10px] font-mono font-bold tracking-normal">
            Ctrl K
          </span>
        </>
      )}
    </button>
  );
}

/**
 * Global Search Overlay Modal mounted once at the application root.
 * Searches pages, menus, products, services, vendors, clients, and admin sections.
 */
export function GlobalSearchModal() {
  const router = useRouter();
  const pathname = usePathname() || '/';
  const { firestore } = useFirebase();
  const { user } = useUser();
  const {
    businessDetails,
    setHomeScreen,
    isGuestMode,
    setIsGuestMode,
    cart,
    appointments,
    contacts,
    softwareLocks,
  } = useAppState();
  const { isPublicCatalogueRoute } = useGlobalNavigation();
  const {
    isOpen,
    closeSearch,
    query,
    setQuery,
    clearQuery,
    history,
    addToHistory,
    removeFromHistory,
    clearHistory,
  } = useGlobalSearch();

  const inputRef = useRef<HTMLInputElement | null>(null);
  const [activeFilter, setActiveFilter] = useState<SearchCategory>('all');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [loadingDynamic, setLoadingDynamic] = useState(false);

  // Dynamic Firestore records fetched lazily when the search modal opens
  const [dynamicProducts, setDynamicProducts] = useState<Array<{ id: string; name: string; price?: number; category?: string }>>([]);
  const [dynamicServices, setDynamicServices] = useState<Array<{ id: string; name: string; price?: number; category?: string }>>([]);
  const [dynamicVendors, setDynamicVendors] = useState<Array<{ id: string; name: string; city?: string; category?: string; slug?: string }>>([]);
  const [dynamicClients, setDynamicClients] = useState<Array<{ id: string; name: string; phone?: string }>>([]);
  const fetchedUidRef = useRef<string | null>(null);

  // Focus input on open
  useEffect(() => {
    if (isOpen) {
      setSelectedIndex(0);
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 30);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen]);

  // Lazily hydrate Firestore products, services, clients, and public vendors once per session/user
  useEffect(() => {
    if (!isOpen || !firestore) return;
    const cacheKey = `${user?.uid || 'anon'}::${isPublicCatalogueRoute ? 'pub' : 'app'}`;
    if (fetchedUidRef.current === cacheKey) return;
    fetchedUidRef.current = cacheKey;

    let cancelled = false;
    setLoadingDynamic(true);

    const loadData = async () => {
      try {
        // Public vendor directory (read-only)
        const pubVendorsSnap = await getDocs(
          fsQuery(collection(firestore, 'public_vendor_seo'), limit(25))
        ).catch(() => null);
        if (!cancelled && pubVendorsSnap) {
          setDynamicVendors(
            pubVendorsSnap.docs.map((d) => {
              const data = d.data() || {};
              return {
                id: d.id,
                name: String(data.businessName || data.name || data.seoTitle || 'Vendor Store'),
                city: String(data.city || ''),
                category: String(data.category || 'Live Catalogue'),
                slug: String(data.seoSlug || d.id),
              };
            })
          );
        }

        // Signed-in vendor's own products, services, and clients
        if (user?.uid && !isPublicCatalogueRoute) {
          const [prodSnap, catSnap, servSnap, cliSnap] = await Promise.all([
            getDocs(fsQuery(collection(firestore, 'users', user.uid, 'products'), limit(35))).catch(() => null),
            getDocs(fsQuery(collection(firestore, 'users', user.uid, 'catalog'), limit(35))).catch(() => null),
            getDocs(fsQuery(collection(firestore, 'users', user.uid, 'services'), limit(35))).catch(() => null),
            getDocs(fsQuery(collection(firestore, 'users', user.uid, 'clients'), limit(30))).catch(() => null),
          ]);

          if (!cancelled) {
            const seenProd = new Set<string>();
            const mergedProds: Array<{ id: string; name: string; price?: number; category?: string }> = [];
            [prodSnap, catSnap].forEach((snap) => {
              snap?.docs.forEach((d) => {
                const data = d.data() || {};
                const title = String(data.name || data.title || '').trim();
                if (!title) return;
                const dedupeKey = title.toLowerCase();
                if (seenProd.has(dedupeKey)) return;
                seenProd.add(dedupeKey);
                mergedProds.push({
                  id: d.id,
                  name: title,
                  price: typeof data.price === 'number' ? data.price : Number(data.price || 0) || undefined,
                  category: String(data.category || data.type || 'Product'),
                });
              });
            });
            setDynamicProducts(mergedProds);

            if (servSnap) {
              setDynamicServices(
                servSnap.docs
                  .map((d) => {
                    const data = d.data() || {};
                    return {
                      id: d.id,
                      name: String(data.name || data.title || data.serviceName || '').trim(),
                      price: typeof data.price === 'number' ? data.price : Number(data.price || 0) || undefined,
                      category: String(data.category || 'Service'),
                    };
                  })
                  .filter((s) => Boolean(s.name))
              );
            }

            if (cliSnap) {
              setDynamicClients(
                cliSnap.docs
                  .map((d) => {
                    const data = d.data() || {};
                    return {
                      id: d.id,
                      name: String(data.name || data.clientName || '').trim(),
                      phone: String(data.phone || data.mobile || ''),
                    };
                  })
                  .filter((c) => Boolean(c.name))
              );
            }
          }
        }
      } finally {
        if (!cancelled) setLoadingDynamic(false);
      }
    };

    void loadData();
    return () => {
      cancelled = true;
    };
  }, [isOpen, firestore, user?.uid, isPublicCatalogueRoute]);

  const openWorkspaceTarget = useCallback(
    (screen: string) => {
      setHomeScreen(screen);
      if (!user && !isGuestMode) {
        setIsGuestMode(true);
        try {
          window.sessionStorage.setItem('dmb_guest_mode', '1');
          window.localStorage.setItem('dmb_guest_mode', '1');
        } catch {
          // ignore
        }
      }
      const url =
        screen && screen !== 'Home'
          ? `/workspace?screen=${encodeURIComponent(screen)}`
          : '/workspace';
      router.push(url);
      closeSearch();
    },
    [user, isGuestMode, setHomeScreen, setIsGuestMode, router, closeSearch]
  );

  // Build unified index across all website pages, menus, products, services, vendors & clients
  const allItems = useMemo<SearchResultItem[]>(() => {
    if (!isOpen) return [];
    const list: SearchResultItem[] = [];

    // 1. Core Website Pages
    list.push({
      id: 'page-home',
      title: 'Website Homepage',
      subtitle: 'Welcome Hub, Quick Modules & Agent Referral Connect',
      category: 'pages',
      groupLabel: 'Website Page',
      keywords: 'home landing welcome start main page',
      icon: Home,
      onSelect: () => {
        router.push('/');
        closeSearch();
      },
    });

    if (!isPublicCatalogueRoute) {
      list.push(
        {
          id: 'page-workspace',
          title: 'Vendor Dashboard',
          subtitle: 'All business tools, billing, bookings & analytics',
          category: 'pages',
          groupLabel: 'Dashboard',
          keywords: 'dashboard workspace panel overview vendor hub',
          icon: LayoutGrid,
          onSelect: () => openWorkspaceTarget('Home'),
        },
        {
          id: 'page-profile',
          title: 'My Account Profile',
          subtitle: 'View account details and order history',
          category: 'pages',
          groupLabel: 'Website Page',
          keywords: 'profile account user details orders',
          icon: User,
          onSelect: () => {
            router.push('/profile');
            closeSearch();
          },
        },
        {
          id: 'page-subscription',
          title: 'Subscription & Pro Plans',
          subtitle: 'Upgrade plan, billing cycle & feature access',
          category: 'pages',
          groupLabel: 'Website Page',
          keywords: 'subscription pro plan pricing upgrade billing',
          icon: Crown,
          onSelect: () => {
            router.push('/subscription');
            closeSearch();
          },
        },
        {
          id: 'page-login',
          title: 'Vendor Login & Signup',
          subtitle: 'Sign in with Gmail, Email or Mobile OTP',
          category: 'pages',
          groupLabel: 'Account',
          keywords: 'login signup register auth signin account',
          icon: LogIn,
          onSelect: () => {
            router.push('/login');
            closeSearch();
          },
        },
        {
          id: 'page-admin',
          title: 'Admin Console',
          subtitle: 'Vendor approvals, referrals, subscriptions & global controls',
          category: 'pages',
          groupLabel: 'Admin',
          keywords: 'admin console panel management approvals',
          icon: ShieldCheck,
          onSelect: () => {
            router.push('/admin');
            closeSearch();
          },
        }
      );

      // 2. All Dashboard Menus / Modules
      menuData.forEach((mod) => {
        if (softwareLocks[mod.label] === false) return;
        list.push({
          id: `menu-${mod.label}`,
          title: mod.label,
          subtitle: `${mod.category} · ${mod.description}`,
          category: 'pages',
          groupLabel: mod.category,
          keywords: `${mod.label} ${mod.description} ${mod.category} module menu`,
          icon: mod.icon || LayoutGrid,
          onSelect: () => openWorkspaceTarget(mod.label),
        });
      });

      // 2b. Admin Console Sections when on /admin
      if (pathname.startsWith('/admin')) {
        Object.entries(ADMIN_VIEW_LABELS).forEach(([viewKey, meta]) => {
          list.push({
            id: `admin-view-${viewKey}`,
            title: meta.title,
            subtitle: `Admin Console · ${meta.group}`,
            category: 'pages',
            groupLabel: 'Admin Section',
            keywords: `admin ${meta.title} ${meta.group} ${viewKey}`,
            icon: ShieldCheck,
            onSelect: () => {
              window.dispatchEvent(
                new CustomEvent('dmb:admin-navigate', { detail: { view: viewKey } })
              );
              closeSearch();
            },
          });
        });
      }
    }

    // 3. Products & Catalogue Items (businessDetails + cart + Firestore)
    const seenProductTitles = new Set<string>();
    const addProductItem = (
      id: string,
      title: string,
      price?: string | number,
      cat?: string
    ) => {
      const clean = title.trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (seenProductTitles.has(key)) return;
      seenProductTitles.add(key);
      const priceText = price ? `₹${Number(price).toLocaleString('en-IN')}` : '';
      list.push({
        id: `product-${id}`,
        title: clean,
        subtitle: [cat || 'Catalogue Item', priceText].filter(Boolean).join(' · '),
        category: 'products',
        groupLabel: 'Product',
        keywords: `${clean} ${cat || ''} product item catalog shop store`,
        icon: ShoppingBag,
        onSelect: () => {
          if (isPublicCatalogueRoute) {
            closeSearch();
          } else {
            openWorkspaceTarget('My Catalogue');
          }
        },
      });
    };

    (businessDetails?.googleCataloguePhotos || []).forEach((item) => {
      addProductItem(item.id, item.title || item.category || 'Catalogue Item', item.price, item.category);
    });
    cart.forEach((item) => {
      addProductItem(String(item.id), item.name, item.price, item.category);
    });
    dynamicProducts.forEach((item) => {
      addProductItem(item.id, item.name, item.price, item.category);
    });

    // 4. Services, Branches & Bookings
    dynamicServices.forEach((srv) => {
      const priceText = srv.price ? `₹${Number(srv.price).toLocaleString('en-IN')}` : '';
      list.push({
        id: `service-${srv.id}`,
        title: srv.name,
        subtitle: [srv.category || 'Service', priceText].filter(Boolean).join(' · '),
        category: 'services',
        groupLabel: 'Service',
        keywords: `${srv.name} ${srv.category || ''} service booking appointment`,
        icon: Wrench,
        onSelect: () => openWorkspaceTarget('Service Book'),
      });
    });

    (businessDetails?.branches || []).forEach((branch) => {
      list.push({
        id: `branch-${branch.id}`,
        title: branch.name,
        subtitle: `Branch · ${branch.address || branch.phone || 'Business Location'}`,
        category: 'services',
        groupLabel: 'Branch',
        keywords: `${branch.name} ${branch.address || ''} branch location service`,
        icon: Store,
        onSelect: () => openWorkspaceTarget('Settings'),
      });
    });

    if (!isPublicCatalogueRoute) {
      appointments.slice(0, 15).forEach((appt: any, idx: number) => {
        const title = String(appt.clientName || appt.title || appt.service || '').trim();
        if (!title) return;
        list.push({
          id: `appt-${appt.id || idx}`,
          title,
          subtitle: `Booking · ${appt.service || appt.date || 'Scheduled Appointment'}`,
          category: 'services',
          groupLabel: 'Booking',
          keywords: `${title} ${appt.service || ''} booking appointment`,
          icon: Sparkles,
          onSelect: () => openWorkspaceTarget('Appointments'),
        });
      });
    }

    // 5. Vendors & Clients
    if (businessDetails?.name && !isPublicCatalogueRoute) {
      list.push({
        id: 'vendor-active',
        title: businessDetails.name,
        subtitle: `Active Vendor · ${businessDetails.category || 'Live Storefront'}`,
        category: 'vendors',
        groupLabel: 'My Shop',
        keywords: `${businessDetails.name} ${businessDetails.category || ''} ${businessDetails.city || ''} vendor shop store`,
        icon: Store,
        onSelect: () => openWorkspaceTarget('My Catalogue'),
      });
    }

    dynamicVendors.forEach((v) => {
      list.push({
        id: `pub-vendor-${v.id}`,
        title: v.name,
        subtitle: [v.category || 'Live Storefront', v.city].filter(Boolean).join(' · '),
        category: 'vendors',
        groupLabel: 'Live Vendor',
        keywords: `${v.name} ${v.city || ''} ${v.category || ''} vendor shop catalogue`,
        icon: Store,
        onSelect: () => {
          router.push(`/catalogue/${encodeURIComponent(v.id)}`);
          closeSearch();
        },
      });
    });

    if (!isPublicCatalogueRoute) {
      const localRefVendors = getLocalReferredVendors();
      localRefVendors.slice(0, 15).forEach((rv) => {
        list.push({
          id: `ref-vendor-${rv.id}`,
          title: rv.shopName || rv.vendorName,
          subtitle: `Referred Vendor · ${rv.referralId} · ${rv.city || rv.category || 'Partner'}`,
          category: 'vendors',
          groupLabel: 'Vendor',
          keywords: `${rv.shopName} ${rv.vendorName} ${rv.referralId} ${rv.city || ''} vendor referral`,
          icon: Store,
          onSelect: () => openWorkspaceTarget('Job House'),
        });
      });

      const mergedClients = [
        ...dynamicClients,
        ...contacts.slice(0, 20).map((c: any, idx: number) => ({
          id: String(c.id || idx),
          name: String(c.name || c.clientName || '').trim(),
          phone: String(c.phone || c.mobile || ''),
        })),
      ];
      const seenClients = new Set<string>();
      mergedClients.forEach((c) => {
        if (!c.name) return;
        const k = c.name.toLowerCase();
        if (seenClients.has(k)) return;
        seenClients.add(k);
        list.push({
          id: `client-${c.id}`,
          title: c.name,
          subtitle: c.phone ? `Client · ${c.phone}` : 'Client Record',
          category: 'vendors',
          groupLabel: 'Client',
          keywords: `${c.name} ${c.phone || ''} client customer contact`,
          icon: User,
          onSelect: () => openWorkspaceTarget('Client Book'),
        });
      });
    }

    return list;
  }, [
    isOpen,
    isPublicCatalogueRoute,
    pathname,
    softwareLocks,
    businessDetails,
    cart,
    dynamicProducts,
    dynamicServices,
    appointments,
    dynamicVendors,
    dynamicClients,
    contacts,
    router,
    closeSearch,
    openWorkspaceTarget,
  ]);

  // Filter & rank live suggestions
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const scoped =
      activeFilter === 'all'
        ? allItems
        : allItems.filter((item) => item.category === activeFilter);

    if (!q) {
      return scoped.slice(0, 10);
    }

    const terms = q.split(/\s+/).filter(Boolean);
    const scored = scoped
      .map((item) => {
        const titleL = item.title.toLowerCase();
        const subL = item.subtitle.toLowerCase();
        const kwL = item.keywords.toLowerCase();
        const matchesAll = terms.every(
          (t) => titleL.includes(t) || subL.includes(t) || kwL.includes(t)
        );
        if (!matchesAll) return null;

        let score = 0;
        if (titleL === q) score += 100;
        else if (titleL.startsWith(q)) score += 60;
        else if (titleL.includes(q)) score += 35;
        if (subL.includes(q)) score += 15;
        if (kwL.includes(q)) score += 5;
        return { item, score };
      })
      .filter((entry): entry is { item: SearchResultItem; score: number } => entry !== null)
      .sort((a, b) => b.score - a.score)
      .slice(0, 18)
      .map((entry) => entry.item);

    return scored;
  }, [allItems, query, activeFilter]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, activeFilter]);

  const handleSelectResult = useCallback(
    (item: SearchResultItem) => {
      if (query.trim().length >= 2) {
        addToHistory(query.trim());
      } else {
        addToHistory(item.title);
      }
      item.onSelect();
    },
    [query, addToHistory]
  );

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (results.length > 0 ? (prev + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        results.length > 0 ? (prev - 1 + results.length) % results.length : 0
      );
    } else if (e.key === 'Enter' && results[selectedIndex]) {
      e.preventDefault();
      handleSelectResult(results[selectedIndex]);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Global Website Search"
      className="fixed inset-0 z-[1500] flex items-start justify-center p-3 sm:p-6 pt-12 sm:pt-20 bg-slate-950/55 backdrop-blur-sm animate-in fade-in duration-150"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closeSearch();
      }}
    >
      <div className="w-full max-w-2xl rounded-3xl bg-card text-card-foreground border-2 border-border shadow-[0_24px_70px_rgba(15,23,42,0.35)] overflow-hidden flex flex-col max-h-[82vh]">
        {/* Top Search Input Row */}
        <div className="p-3.5 sm:p-4 border-b border-border flex items-center gap-3 bg-secondary/40">
          <div
            className="w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0 shadow-sm"
            style={{ background: 'var(--brand-gradient)' }}
          >
            {loadingDynamic ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Search className="w-4 h-4 stroke-[2.5]" />
            )}
          </div>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Search pages, menus, products, services, vendors..."
            className="flex-1 bg-transparent text-sm sm:text-base font-semibold text-foreground placeholder:text-muted-foreground focus:outline-none min-w-0"
          />
          {query && (
            <button
              type="button"
              onClick={clearQuery}
              aria-label="Clear search text"
              className="h-8 px-2.5 rounded-lg bg-secondary hover:bg-secondary/80 text-xs font-bold text-foreground inline-flex items-center gap-1 shrink-0 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Clear</span>
            </button>
          )}
          <button
            type="button"
            onClick={closeSearch}
            aria-label="Close global search"
            className="h-9 w-9 rounded-xl border border-border bg-card hover:bg-secondary flex items-center justify-center text-muted-foreground hover:text-foreground shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="px-3.5 sm:px-4 py-2.5 border-b border-border/80 flex items-center gap-1.5 overflow-x-auto no-scrollbar bg-card">
          {FILTER_TABS.map((tab) => {
            const active = activeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveFilter(tab.id)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-all duration-150',
                  active
                    ? 'text-white shadow-sm'
                    : 'bg-secondary/60 text-muted-foreground hover:text-foreground hover:bg-secondary'
                )}
                style={active ? { background: 'var(--brand-gradient)' } : undefined}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Body: Search History + Live Suggestions */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4">
          {/* Recent Search History */}
          {!query.trim() && history.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-bold text-muted-foreground flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  Recent Searches
                </span>
                <button
                  type="button"
                  onClick={clearHistory}
                  className="text-xs font-semibold text-destructive hover:underline inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" />
                  Clear History
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {history.map((term) => (
                  <div
                    key={term}
                    className="inline-flex items-center rounded-lg border border-border bg-secondary/50 hover:bg-secondary transition-colors overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setQuery(term)}
                      className="px-2.5 py-1.5 text-xs font-semibold text-foreground"
                    >
                      {term}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeFromHistory(term)}
                      aria-label={`Remove ${term} from search history`}
                      className="pr-2 pl-1 py-1.5 text-muted-foreground hover:text-destructive"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Live Suggestions List */}
          <div className="space-y-1">
            <div className="flex items-center justify-between px-1 pb-1">
              <span className="text-xs font-bold text-muted-foreground">
                {query.trim()
                  ? `Suggestions (${results.length})`
                  : 'Quick Navigation & Suggestions'}
              </span>
              <span className="text-[11px] text-muted-foreground hidden sm:inline">
                Use ↑ ↓ to navigate · Enter to open
              </span>
            </div>

            {results.length > 0 ? (
              <div className="space-y-1">
                {results.map((item, idx) => {
                  const Icon = item.icon;
                  const isSelected = idx === selectedIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => handleSelectResult(item)}
                      className={cn(
                        'w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-all duration-150',
                        isSelected
                          ? 'bg-secondary border border-primary/40 shadow-sm'
                          : 'border border-transparent hover:bg-secondary/60'
                      )}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={cn(
                            'w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors',
                            isSelected
                              ? 'text-white shadow-sm'
                              : 'bg-secondary text-primary'
                          )}
                          style={isSelected ? { background: 'var(--brand-gradient)' } : undefined}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-foreground truncate leading-snug">
                            {item.title}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {item.groupLabel} · {item.subtitle}
                          </p>
                        </div>
                      </div>
                      <ArrowRight
                        className={cn(
                          'w-4 h-4 shrink-0 transition-transform',
                          isSelected ? 'text-primary translate-x-0.5' : 'text-muted-foreground'
                        )}
                      />
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="py-10 text-center space-y-2">
                <p className="text-sm font-bold text-foreground">
                  No results found for &ldquo;{query}&rdquo;
                </p>
                <p className="text-xs text-muted-foreground">
                  Try searching for a page, dashboard module, product, service, or vendor name.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    clearQuery();
                    setActiveFilter('all');
                  }}
                  className="mt-2 h-9 px-4 rounded-xl text-xs font-bold theme-btn-3d-soft"
                >
                  Clear Search
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
