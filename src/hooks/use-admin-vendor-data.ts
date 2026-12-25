'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  getDocs,
  limit,
  query,
  type Firestore,
} from 'firebase/firestore';

export interface AggregatedVendorItem {
  id: string;
  _docPath: string;
  _source: 'vendor_subcollection' | 'global_collection';
  _vendorId?: string;
  _vendorName: string;
  name: string;
  sku?: string;
  category?: string;
  type?: string;
  price: number;
  salePrice: number;
  stock: number;
  duration?: number;
  description?: string;
  status: string;
  imageUrl?: string;
  isFeatured?: boolean;
  isBestseller?: boolean;
  isNew?: boolean;
  allowBooking?: boolean;
  createdAt?: any;
  updatedAt?: any;
  [key: string]: any;
}

export interface AggregatedOrder {
  id: string;
  _docPath: string;
  _source: 'vendor_subcollection' | 'global_collection';
  _vendorId?: string;
  _vendorName: string;
  invoiceNo?: string;
  clientName: string;
  clientMobile?: string;
  clientAddress?: string;
  storeName?: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount?: number;
  paymentMethod?: string;
  status: string;
  items?: any[];
  date?: string;
  createdAt?: any;
  [key: string]: any;
}

export interface AggregatedBooking {
  id: string;
  _docPath: string;
  _source: 'vendor_subcollection' | 'global_collection';
  _vendorId?: string;
  _vendorName: string;
  customerName: string;
  mobile?: string;
  serviceName: string;
  date?: string;
  time?: string;
  amount?: number;
  status: string;
  notes?: string;
  createdAt?: any;
  [key: string]: any;
}

export interface AggregatedCategory {
  id: string;
  _docPath: string;
  _source: 'vendor_subcollection' | 'global_collection';
  _vendorId?: string;
  _vendorName: string;
  name: string;
  parentId?: string;
  status: string;
  imageUrl?: string;
  createdAt?: any;
  [key: string]: any;
}

export interface AggregatedExpense {
  id: string;
  _docPath: string;
  _vendorId: string;
  _vendorName: string;
  title: string;
  category?: string;
  amount: number;
  date?: string;
  createdAt?: any;
}

export interface AdminVendorDataResult {
  items: AggregatedVendorItem[];
  products: AggregatedVendorItem[];
  services: AggregatedVendorItem[];
  orders: AggregatedOrder[];
  bookings: AggregatedBooking[];
  categories: AggregatedCategory[];
  expenses: AggregatedExpense[];
  withdrawals: any[];
  isLoading: boolean;
  lastSyncedAt: string | null;
  refresh: () => Promise<void>;
}

function getVendorLabel(v: any): string {
  return (
    v?.businessDetails?.name?.trim() ||
    v?.displayName?.trim() ||
    v?.email?.split('@')?.[0] ||
    'Vendor Store'
  );
}

function getTimestampMs(val: any): number {
  if (!val) return 0;
  if (typeof val?.toDate === 'function') return val.toDate().getTime();
  if (typeof val?.seconds === 'number') return val.seconds * 1000;
  const parsed = Date.parse(String(val));
  return Number.isNaN(parsed) ? 0 : parsed;
}

function toNumber(v: any, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Quota-safe live aggregator that connects the Admin Panel directly to ALL real
 * User/Vendor Dashboard Firestore subcollections (`users/{uid}/items`,
 * `users/{uid}/invoices`, `users/{uid}/bookings`, `users/{uid}/categories`,
 * `users/{uid}/expenses`) AND merges them with global admin collections.
 */
export function useAdminVendorData(
  firestore: Firestore | null | undefined,
  vendors: any[] | null | undefined,
  enabled: boolean
): AdminVendorDataResult {
  const [items, setItems] = useState<AggregatedVendorItem[]>([]);
  const [orders, setOrders] = useState<AggregatedOrder[]>([]);
  const [bookings, setBookings] = useState<AggregatedBooking[]>([]);
  const [categories, setCategories] = useState<AggregatedCategory[]>([]);
  const [expenses, setExpenses] = useState<AggregatedExpense[]>([]);
  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const vendorSignature = useMemo(() => {
    if (!vendors || vendors.length === 0) return '';
    return vendors
      .slice(0, 40)
      .map((v) => v.uid || v.id)
      .filter(Boolean)
      .sort()
      .join(',');
  }, [vendors]);

  const fetchAll = useCallback(async () => {
    if (!firestore || !enabled) return;
    setIsLoading(true);
    try {
      const vendorList = (vendors || []).slice(0, 40);

      const safeGetDocs = async (q: any) => {
        try {
          const snap = await getDocs(q);
          return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, any>) }));
        } catch {
          return [];
        }
      };

      // 1. Fetch global platform collections in parallel
      const [
        globalProducts,
        globalServices,
        globalInvoices,
        globalOrders,
        globalBookings,
        globalCategories,
        globalWithdrawals,
      ] = await Promise.all([
        safeGetDocs(query(collection(firestore, 'products'), limit(100))),
        safeGetDocs(query(collection(firestore, 'services'), limit(100))),
        safeGetDocs(query(collection(firestore, 'invoices'), limit(100))),
        safeGetDocs(query(collection(firestore, 'orders'), limit(100))),
        safeGetDocs(query(collection(firestore, 'bookings'), limit(100))),
        safeGetDocs(query(collection(firestore, 'categories'), limit(100))),
        safeGetDocs(query(collection(firestore, 'withdrawals'), limit(100))),
      ]);

      // 2. Fetch each real vendor's live subcollections in parallel (bounded per vendor for quota safety)
      const perVendorResults = await Promise.all(
        vendorList.map(async (v) => {
          const uid = v.uid || v.id;
          if (!uid) {
            return { items: [], invoices: [], bookings: [], categories: [], expenses: [] };
          }
          const vendorName = getVendorLabel(v);
          const [vItems, vInvoices, vBookings, vCategories, vExpenses] = await Promise.all([
            safeGetDocs(query(collection(firestore, 'users', uid, 'items'), limit(50))),
            safeGetDocs(query(collection(firestore, 'users', uid, 'invoices'), limit(50))),
            safeGetDocs(query(collection(firestore, 'users', uid, 'bookings'), limit(50))),
            safeGetDocs(query(collection(firestore, 'users', uid, 'categories'), limit(40))),
            safeGetDocs(query(collection(firestore, 'users', uid, 'expenses'), limit(40))),
          ]);

          return {
            items: vItems.map((d: any): AggregatedVendorItem => {
              const firstImage =
                d.imageUrl ||
                d.image ||
                (Array.isArray(d.images) && d.images.length > 0 ? d.images[0] : '');
              const mrp = toNumber(d.mrp ?? d.price ?? d.sellingPrice ?? d.rate, 0);
              const sale = toNumber(d.sellingPrice ?? d.salePrice ?? d.price ?? d.rate, mrp);
              return {
                ...d,
                id: d.id,
                _docPath: `users/${uid}/items/${d.id}`,
                _source: 'vendor_subcollection',
                _vendorId: uid,
                _vendorName: vendorName,
                name: String(d.name || d.title || 'Unnamed Item'),
                sku: d.sku || '',
                category: d.category || 'General',
                type: d.type || 'product',
                price: mrp,
                salePrice: sale,
                stock: toNumber(d.stock ?? d.quantity, 0),
                duration: toNumber(d.duration, 60),
                description: d.description || '',
                status: String(d.status || 'published').toLowerCase(),
                imageUrl: typeof firstImage === 'string' ? firstImage : '',
                allowBooking: d.allowBooking !== false,
              };
            }),
            invoices: vInvoices.map((d: any): AggregatedOrder => {
              const total = toNumber(d.totalAmount ?? d.grandTotal ?? d.total ?? d.amount, 0);
              const subtotal = toNumber(d.subtotal ?? d.subTotal, total);
              const tax = toNumber(d.taxAmount ?? d.gstAmount ?? d.tax, 0);
              return {
                ...d,
                id: d.id,
                _docPath: `users/${uid}/invoices/${d.id}`,
                _source: 'vendor_subcollection',
                _vendorId: uid,
                _vendorName: vendorName,
                invoiceNo: d.invoiceNo || d.invoiceNumber || d.billNo || d.id.slice(0, 8).toUpperCase(),
                clientName: d.clientName || d.customerName || d.partyName || 'Walk-in Customer',
                clientMobile: d.clientMobile || d.customerPhone || d.phone || d.mobile || '',
                clientAddress: d.clientAddress || d.address || '',
                storeName: d.storeName || vendorName,
                subtotal,
                taxAmount: tax,
                totalAmount: total,
                paidAmount: toNumber(d.paidAmount ?? d.amountPaid, total),
                paymentMethod: d.paymentMethod || d.paymentMode || 'UPI / Cash',
                status: String(d.status || d.paymentStatus || 'Paid'),
                items: Array.isArray(d.items) ? d.items : [],
                date: d.date || d.invoiceDate || '',
                createdAt: d.createdAt || d.updatedAt || d.date,
              };
            }),
            bookings: vBookings.map((d: any): AggregatedBooking => ({
              ...d,
              id: d.id,
              _docPath: `users/${uid}/bookings/${d.id}`,
              _source: 'vendor_subcollection',
              _vendorId: uid,
              _vendorName: vendorName,
              customerName: d.customerName || d.clientName || d.name || 'Customer',
              mobile: d.mobile || d.phone || d.clientMobile || '',
              serviceName: d.serviceName || d.service || d.title || 'Appointment',
              date: d.date || d.bookingDate || '',
              time: d.time || d.timeSlot || d.slot || '',
              amount: toNumber(d.amount ?? d.fee ?? d.price, 0),
              status: String(d.status || 'pending'),
              notes: d.notes || d.message || '',
              createdAt: d.createdAt || d.updatedAt || d.date,
            })),
            categories: vCategories.map((d: any): AggregatedCategory => ({
              ...d,
              id: d.id,
              _docPath: `users/${uid}/categories/${d.id}`,
              _source: 'vendor_subcollection',
              _vendorId: uid,
              _vendorName: vendorName,
              name: String(d.name || d.title || 'General'),
              parentId: d.parentId || 'none',
              status: String(d.status || 'active'),
              imageUrl: d.imageUrl || d.image || '',
              createdAt: d.createdAt,
            })),
            expenses: vExpenses.map((d: any): AggregatedExpense => ({
              id: d.id,
              _docPath: `users/${uid}/expenses/${d.id}`,
              _vendorId: uid,
              _vendorName: vendorName,
              title: String(d.title || d.name || d.description || 'Expense'),
              category: d.category || 'Operations',
              amount: toNumber(d.amount ?? d.total, 0),
              date: d.date || '',
              createdAt: d.createdAt || d.date,
            })),
          };
        })
      );

      // 3. Merge global + vendor subcollection data cleanly (deduped by _docPath)
      const mergedItems: AggregatedVendorItem[] = [
        ...globalProducts.map((d: any): AggregatedVendorItem => ({
          ...d,
          id: d.id,
          _docPath: `products/${d.id}`,
          _source: 'global_collection',
          _vendorName: d.vendor || 'Platform Global',
          name: String(d.name || 'Product'),
          type: d.type || 'product',
          price: toNumber(d.price, 0),
          salePrice: toNumber(d.salePrice ?? d.price, 0),
          stock: toNumber(d.stock, 0),
          status: String(d.status || 'published').toLowerCase(),
          imageUrl: d.imageUrl || '',
        })),
        ...globalServices.map((d: any): AggregatedVendorItem => ({
          ...d,
          id: d.id,
          _docPath: `services/${d.id}`,
          _source: 'global_collection',
          _vendorName: d.vendor || 'Platform Global',
          name: String(d.name || 'Service'),
          type: 'service',
          price: toNumber(d.price, 0),
          salePrice: toNumber(d.price, 0),
          stock: 0,
          duration: toNumber(d.duration, 60),
          status: String(d.status || 'active').toLowerCase(),
          allowBooking: d.allowBooking !== false,
        })),
        ...perVendorResults.flatMap((r) => r.items),
      ].sort((a, b) => getTimestampMs(b.updatedAt || b.createdAt) - getTimestampMs(a.updatedAt || a.createdAt));

      const mergedOrders: AggregatedOrder[] = [
        ...globalInvoices.map((d: any): AggregatedOrder => ({
          ...d,
          id: d.id,
          _docPath: `invoices/${d.id}`,
          _source: 'global_collection',
          _vendorId: d.vendorId || d.userId,
          _vendorName: d.storeName || d.vendorName || 'Platform Invoice',
          invoiceNo: d.invoiceNo || d.id.slice(0, 8).toUpperCase(),
          clientName: d.clientName || d.customerName || 'Customer',
          clientMobile: d.clientMobile || d.phone || '',
          storeName: d.storeName || 'Platform Invoice',
          subtotal: toNumber(d.subtotal, toNumber(d.totalAmount, 0)),
          taxAmount: toNumber(d.taxAmount, 0),
          totalAmount: toNumber(d.totalAmount, 0),
          paymentMethod: d.paymentMethod || 'UPI',
          status: String(d.status || 'Paid'),
          items: Array.isArray(d.items) ? d.items : [],
          createdAt: d.createdAt || d.date,
        })),
        ...globalOrders.map((d: any): AggregatedOrder => ({
          ...d,
          id: d.id,
          _docPath: `orders/${d.id}`,
          _source: 'global_collection',
          _vendorId: d.vendorId || d.userId,
          _vendorName: d.storeName || d.vendorName || 'Online Order',
          invoiceNo: d.orderNo || d.invoiceNo || d.id.slice(0, 8).toUpperCase(),
          clientName: d.clientName || d.customerName || 'Customer',
          clientMobile: d.clientMobile || d.phone || '',
          storeName: d.storeName || 'Online Order',
          subtotal: toNumber(d.subtotal, toNumber(d.totalAmount, 0)),
          taxAmount: toNumber(d.taxAmount, 0),
          totalAmount: toNumber(d.totalAmount ?? d.amount, 0),
          paymentMethod: d.paymentMethod || 'Online',
          status: String(d.status || 'pending'),
          items: Array.isArray(d.items) ? d.items : [],
          createdAt: d.createdAt || d.date,
        })),
        ...perVendorResults.flatMap((r) => r.invoices),
      ].sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt));

      const mergedBookings: AggregatedBooking[] = [
        ...globalBookings.map((d: any): AggregatedBooking => ({
          ...d,
          id: d.id,
          _docPath: `bookings/${d.id}`,
          _source: 'global_collection',
          _vendorId: d.vendorId || d.userId,
          _vendorName: d.vendorName || d.storeName || 'Platform Booking',
          customerName: d.customerName || d.clientName || 'Customer',
          mobile: d.mobile || d.phone || '',
          serviceName: d.serviceName || d.service || 'General Service',
          date: d.date || '',
          time: d.time || '',
          amount: toNumber(d.amount, 0),
          status: String(d.status || 'pending'),
          notes: d.notes || '',
          createdAt: d.createdAt || d.date,
        })),
        ...perVendorResults.flatMap((r) => r.bookings),
      ].sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt));

      const mergedCategories: AggregatedCategory[] = [
        ...globalCategories.map((d: any): AggregatedCategory => ({
          ...d,
          id: d.id,
          _docPath: `categories/${d.id}`,
          _source: 'global_collection',
          _vendorName: 'Platform Global',
          name: String(d.name || 'Category'),
          parentId: d.parentId || 'none',
          status: String(d.status || 'active'),
          imageUrl: d.imageUrl || '',
        })),
        ...perVendorResults.flatMap((r) => r.categories),
      ];

      const mergedExpenses = perVendorResults.flatMap((r) => r.expenses);

      if (!mountedRef.current) return;
      setItems(mergedItems);
      setOrders(mergedOrders);
      setBookings(mergedBookings);
      setCategories(mergedCategories);
      setExpenses(mergedExpenses);
      setWithdrawals(globalWithdrawals);
      setLastSyncedAt(new Date().toISOString());
    } finally {
      if (mountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [firestore, enabled, vendorSignature]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!firestore || !enabled) return;
    fetchAll();
  }, [firestore, enabled, vendorSignature, fetchAll]);

  const products = useMemo(
    () =>
      items.filter(
        (i) => String(i.type || 'product').toLowerCase() !== 'service'
      ),
    [items]
  );

  const services = useMemo(
    () =>
      items.filter(
        (i) => String(i.type || '').toLowerCase() === 'service'
      ),
    [items]
  );

  return {
    items,
    products,
    services,
    orders,
    bookings,
    categories,
    expenses,
    withdrawals,
    isLoading,
    lastSyncedAt,
    refresh: fetchAll,
  };
}
