'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Calendar as CalendarIcon,
  Clock,
  User,
  Phone,
  MapPin,
  Plus,
  Minus,
  Search,
  Check,
  X,
  Camera,
  Image as ImageIcon,
  Download,
  MessageCircle,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Edit3,
  Users,
  IndianRupee,
  CheckCircle2,
  Briefcase,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useAppState } from '@/context/app-state-provider';
import { useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  query,
  limit,
} from 'firebase/firestore';
import { BRAND_NAME, resolveBrandLogo } from '@/lib/brand-logo';
import { cn } from '@/lib/utils';

type BookingAddon = {
  id: string;
  label: string;
  price: number;
  selected: boolean;
  isCustom?: boolean;
};

export type OutingBookingRecord = {
  id: string;
  bookingCode: string;
  name: string; // Client Name (matches Firestore isValidVendorSubDoc)
  phone: string;
  title: string; // Service Category (matches Firestore isValidVendorSubDoc)
  eventDate: string; // YYYY-MM-DD
  reportingTime: string; // HH:mm
  staffCount: number;
  venueAddress: string;
  includeTravel: boolean;
  travelFee: number;
  addons: BookingAddon[];
  basePrice: number;
  advancePaid: number;
  totalAmount: number;
  balanceDue: number;
  beforePhoto: string | null;
  afterPhoto: string | null;
  notes: string;
  status: 'Confirmed' | 'Completed';
  createdAt: string;
  updatedAt: string;
};

const DEFAULT_SERVICE_CATEGORIES = [
  'Tattoo & Art Consultation / Event Booking',
  'Bridal Mehandi & Outing Booking',
  'Wedding & Event Photography',
  'Makeup & Salon Home Visit',
  'Catering & Live Event Setup',
  'Site Visit & On-Location Service',
  'Private Consultation & Session',
];

const DEFAULT_ADDONS: BookingAddon[] = [
  { id: 'equip', label: 'Professional Equipment', price: 1500, selected: false },
  { id: 'overtime', label: 'Overtime Hours', price: 2000, selected: false },
  { id: 'materials', label: 'Specialized Materials', price: 0, selected: false },
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const LOCAL_STORAGE_KEY = 'dmb_outing_bookings_v1';

function formatINR(value: number): string {
  const num = Number.isFinite(value) ? value : 0;
  return `₹ ${Math.round(num).toLocaleString('en-IN')}`;
}

function formatTime12h(time24: string): string {
  if (!time24 || !time24.includes(':')) return time24 || '10:00 AM';
  const [hStr, mStr] = time24.split(':');
  let h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10) || 0;
  if (Number.isNaN(h)) return time24;
  const suffix = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

function formatDisplayDate(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]} / ${parts[1]} / ${parts[0]}`;
}

function toIsoDate(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function generateBookingCode(): string {
  const year = new Date().getFullYear();
  const num = Math.floor(1000 + Math.random() * 9000);
  return `#DMB-${year}-${num}`;
}

function createBlankDraft(defaultDate?: string): OutingBookingRecord {
  const today = defaultDate || new Date().toISOString().split('T')[0];
  const nowIso = new Date().toISOString();
  return {
    id: `bkg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    bookingCode: generateBookingCode(),
    name: '',
    phone: '',
    title: DEFAULT_SERVICE_CATEGORIES[0],
    eventDate: today,
    reportingTime: '16:30',
    staffCount: 1,
    venueAddress: '',
    includeTravel: false,
    travelFee: 0,
    addons: DEFAULT_ADDONS.map((a) => ({ ...a })),
    basePrice: 0,
    advancePaid: 0,
    totalAmount: 0,
    balanceDue: 0,
    beforePhoto: null,
    afterPhoto: null,
    notes: '',
    status: 'Confirmed',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

function normalizeBookingRecord(raw: any): OutingBookingRecord {
  const addons: BookingAddon[] = Array.isArray(raw?.addons)
    ? raw.addons.map((a: any, idx: number) => ({
        id: String(a?.id || `addon_${idx}`),
        label: String(a?.label || 'Add-on'),
        price: Number(a?.price) || 0,
        selected: Boolean(a?.selected),
        isCustom: Boolean(a?.isCustom),
      }))
    : DEFAULT_ADDONS.map((a) => ({ ...a }));

  const basePrice = Number(raw?.basePrice ?? raw?.amount ?? 0) || 0;
  const includeTravel = Boolean(raw?.includeTravel);
  const travelFee = Number(raw?.travelFee || 0) || 0;
  const addonsTotal = addons.reduce((acc, a) => (a.selected ? acc + (Number(a.price) || 0) : acc), 0);
  const computedTotal = basePrice + (includeTravel ? travelFee : 0) + addonsTotal;
  const totalAmount = Number(raw?.totalAmount ?? computedTotal) || computedTotal;
  const advancePaid = Number(raw?.advancePaid || 0) || 0;
  const balanceDue = Math.max(0, totalAmount - advancePaid);

  const eventDate =
    typeof raw?.eventDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.eventDate)
      ? raw.eventDate
      : typeof raw?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.date)
        ? raw.date
        : new Date().toISOString().split('T')[0];

  return {
    id: String(raw?.id || `bkg_${Date.now()}`),
    bookingCode: String(raw?.bookingCode || generateBookingCode()),
    name: String(raw?.name || raw?.clientName || 'Client'),
    phone: String(raw?.phone || raw?.mobile || ''),
    title: String(raw?.title || raw?.serviceCategory || DEFAULT_SERVICE_CATEGORIES[0]),
    eventDate,
    reportingTime: String(raw?.reportingTime || raw?.time || '10:00'),
    staffCount: Math.max(1, Number(raw?.staffCount || 1)),
    venueAddress: String(raw?.venueAddress || raw?.address || ''),
    includeTravel,
    travelFee,
    addons,
    basePrice,
    advancePaid,
    totalAmount,
    balanceDue,
    beforePhoto: typeof raw?.beforePhoto === 'string' ? raw.beforePhoto : null,
    afterPhoto: typeof raw?.afterPhoto === 'string' ? raw.afterPhoto : null,
    notes: String(raw?.notes || ''),
    status: String(raw?.status || '').toLowerCase() === 'completed' ? 'Completed' : 'Confirmed',
    createdAt: String(raw?.createdAt || new Date().toISOString()),
    updatedAt: String(raw?.updatedAt || new Date().toISOString()),
  };
}

async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => resolve(String(reader.result || ''));
      img.onload = () => {
        const maxDim = 640;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.68));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export default function ConsultationPage() {
  const { toast } = useToast();
  const { businessDetails, isGuestMode, currentUser } = useAppState();
  const { firestore, user, areServicesAvailable } = useFirebase();

  const effectiveUid = user?.uid || currentUser?.uid || null;
  const useCloud = Boolean(firestore && areServicesAvailable && effectiveUid && !isGuestMode);

  // Firestore real-time bookings query
  const bookingsQuery = useMemoFirebase(() => {
    if (!useCloud || !firestore || !effectiveUid) return null;
    return query(collection(firestore, 'users', effectiveUid, 'bookings'), limit(150));
  }, [useCloud, firestore, effectiveUid]);

  const { data: cloudBookings, isLoading: isCloudLoading } = useCollection(bookingsQuery);

  // Local state fallback for Guest Mode & optimistic updates
  const [localBookings, setLocalBookings] = useState<OutingBookingRecord[]>([]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setLocalBookings(parsed.map(normalizeBookingRecord));
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const persistLocal = useCallback((records: OutingBookingRecord[]) => {
    setLocalBookings(records);
    try {
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(records));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const bookings = useMemo<OutingBookingRecord[]>(() => {
    const source = useCloud && Array.isArray(cloudBookings) ? cloudBookings : localBookings;
    return source
      .map(normalizeBookingRecord)
      .sort((a, b) => {
        const cmp = (b.eventDate || '').localeCompare(a.eventDate || '');
        if (cmp !== 0) return cmp;
        return (b.updatedAt || '').localeCompare(a.updatedAt || '');
      });
  }, [useCloud, cloudBookings, localBookings]);

  // Calendar & filter state
  const todayIso = useMemo(() => new Date().toISOString().split('T')[0], []);
  const [viewYear, setViewYear] = useState<number>(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(() => new Date().getMonth());
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [listMode, setListMode] = useState<'all' | 'selected'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'confirmed' | 'completed' | 'due'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal & Form state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditingExisting, setIsEditingExisting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [draft, setDraft] = useState<OutingBookingRecord>(() => createBlankDraft(todayIso));
  const [showCustomAddonInput, setShowCustomAddonInput] = useState(false);
  const [customAddonLabel, setCustomAddonLabel] = useState('');
  const [customAddonPrice, setCustomAddonPrice] = useState('');
  const [customCategoryMode, setCustomCategoryMode] = useState(false);

  // Live billing calculations for the active form draft
  const draftSummary = useMemo(() => {
    const base = Math.max(0, Number(draft.basePrice) || 0);
    const travel = draft.includeTravel ? Math.max(0, Number(draft.travelFee) || 0) : 0;
    const selectedAddons = draft.addons.filter((a) => a.selected);
    const addonsSum = selectedAddons.reduce((sum, a) => sum + Math.max(0, Number(a.price) || 0), 0);
    const total = base + travel + addonsSum;
    const advance = Math.max(0, Number(draft.advancePaid) || 0);
    const balance = Math.max(0, total - advance);
    return {
      base,
      travel,
      addonsSum,
      selectedAddonsCount: selectedAddons.length,
      total,
      advance,
      balance,
    };
  }, [draft.basePrice, draft.includeTravel, draft.travelFee, draft.addons, draft.advancePaid]);

  // Dashboard KPI metrics
  const kpis = useMemo(() => {
    const now = new Date();
    const currentMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const thisMonthCount = bookings.filter((b) => b.eventDate.startsWith(currentMonthPrefix)).length;
    const upcomingCount = bookings.filter((b) => b.status !== 'Completed' && b.eventDate >= todayIso).length;
    const totalRevenue = bookings.reduce((sum, b) => sum + (b.totalAmount || 0), 0);
    const totalBalanceDue = bookings.reduce((sum, b) => sum + (b.balanceDue || 0), 0);
    return {
      totalBookings: bookings.length,
      thisMonthCount,
      upcomingCount,
      totalRevenue,
      totalBalanceDue,
    };
  }, [bookings, todayIso]);

  // Calendar grid cells (42 cells = 6 weeks)
  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();
    const cells: { iso: string; day: number; inCurrentMonth: boolean }[] = [];

    for (let i = firstDayOfMonth - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      const prevDate = new Date(viewYear, viewMonth - 1, d);
      cells.push({
        iso: toIsoDate(prevDate.getFullYear(), prevDate.getMonth(), prevDate.getDate()),
        day: d,
        inCurrentMonth: false,
      });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        iso: toIsoDate(viewYear, viewMonth, d),
        day: d,
        inCurrentMonth: true,
      });
    }
    const remaining = 42 - cells.length;
    for (let d = 1; d <= remaining; d++) {
      const nextDate = new Date(viewYear, viewMonth + 1, d);
      cells.push({
        iso: toIsoDate(nextDate.getFullYear(), nextDate.getMonth(), nextDate.getDate()),
        day: d,
        inCurrentMonth: false,
      });
    }
    return cells;
  }, [viewYear, viewMonth]);

  // Map date -> bookings
  const bookingsByDate = useMemo(() => {
    const map = new Map<string, OutingBookingRecord[]>();
    bookings.forEach((b) => {
      const list = map.get(b.eventDate) || [];
      list.push(b);
      map.set(b.eventDate, list);
    });
    return map;
  }, [bookings]);

  // Filtered bookings list for the right-hand panel
  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((b) => {
      if (listMode === 'selected' && b.eventDate !== selectedDate) return false;
      if (statusFilter === 'confirmed' && b.status !== 'Confirmed') return false;
      if (statusFilter === 'completed' && b.status !== 'Completed') return false;
      if (statusFilter === 'due' && b.balanceDue <= 0) return false;
      if (q) {
        const hay = `${b.name} ${b.phone} ${b.bookingCode} ${b.title} ${b.venueAddress}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bookings, listMode, selectedDate, statusFilter, searchQuery]);

  const monthHeading = useMemo(() => {
    return new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });
  }, [viewYear, viewMonth]);

  const openNewBookingModal = (presetDate?: string) => {
    const targetDate = presetDate || selectedDate || todayIso;
    setDraft(createBlankDraft(targetDate));
    setIsEditingExisting(false);
    setCustomCategoryMode(false);
    setShowCustomAddonInput(false);
    setIsModalOpen(true);
  };

  const openEditBookingModal = (record: OutingBookingRecord) => {
    setDraft({
      ...record,
      addons: record.addons.map((a) => ({ ...a })),
    });
    setIsEditingExisting(true);
    setCustomCategoryMode(!DEFAULT_SERVICE_CATEGORIES.includes(record.title));
    setShowCustomAddonInput(false);
    setIsModalOpen(true);
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleGoToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDate(todayIso);
  };

  const handleToggleAddon = (addonId: string) => {
    setDraft((prev) => ({
      ...prev,
      addons: prev.addons.map((a) => (a.id === addonId ? { ...a, selected: !a.selected } : a)),
    }));
  };

  const handleAddonPriceChange = (addonId: string, priceVal: string) => {
    const num = Math.max(0, Number(priceVal) || 0);
    setDraft((prev) => ({
      ...prev,
      addons: prev.addons.map((a) => (a.id === addonId ? { ...a, price: num } : a)),
    }));
  };

  const handleAddCustomAddon = () => {
    const label = customAddonLabel.trim();
    if (!label) {
      toast({ variant: 'destructive', title: 'Add-on name required' });
      return;
    }
    const price = Math.max(0, Number(customAddonPrice) || 0);
    setDraft((prev) => ({
      ...prev,
      addons: [
        ...prev.addons,
        {
          id: `custom_${Date.now()}`,
          label,
          price,
          selected: true,
          isCustom: true,
        },
      ],
    }));
    setCustomAddonLabel('');
    setCustomAddonPrice('');
    setShowCustomAddonInput(false);
  };

  const handleRemoveCustomAddon = (addonId: string) => {
    setDraft((prev) => ({
      ...prev,
      addons: prev.addons.filter((a) => a.id !== addonId),
    }));
  };

  const handlePhotoUpload = async (
    slot: 'beforePhoto' | 'afterPhoto',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setDraft((prev) => ({ ...prev, [slot]: compressed }));
    } catch {
      toast({ variant: 'destructive', title: 'Could not read image file' });
    } finally {
      e.target.value = '';
    }
  };

  const buildSanitizedRecord = (): OutingBookingRecord => {
    const nowIso = new Date().toISOString();
    return {
      ...draft,
      id: draft.id.replace(/[^a-zA-Z0-9_\-\.]/g, '_').slice(0, 120),
      name: draft.name.trim().slice(0, 200),
      phone: draft.phone.trim().slice(0, 40),
      title: (draft.title.trim() || DEFAULT_SERVICE_CATEGORIES[0]).slice(0, 200),
      venueAddress: draft.venueAddress.trim().slice(0, 400),
      notes: draft.notes.trim().slice(0, 3900),
      basePrice: draftSummary.base,
      travelFee: draft.includeTravel ? draftSummary.travel : Math.max(0, Number(draft.travelFee) || 0),
      totalAmount: draftSummary.total,
      advancePaid: draftSummary.advance,
      balanceDue: draftSummary.balance,
      updatedAt: nowIso,
    };
  };

  const handleSaveBooking = async () => {
    if (!draft.name.trim()) {
      toast({ variant: 'destructive', title: 'Client Name Required', description: 'Please enter the client name before saving.' });
      return;
    }
    if (!draft.eventDate) {
      toast({ variant: 'destructive', title: 'Event Date Required', description: 'Please select an event or booking date.' });
      return;
    }

    const record = buildSanitizedRecord();
    setIsSaving(true);
    try {
      if (useCloud && firestore && effectiveUid) {
        const ref = doc(firestore, 'users', effectiveUid, 'bookings', record.id);
        await setDoc(ref, record, { merge: true });
      } else {
        const exists = localBookings.some((b) => b.id === record.id);
        const updated = exists
          ? localBookings.map((b) => (b.id === record.id ? record : b))
          : [record, ...localBookings];
        persistLocal(updated);
      }

      setSelectedDate(record.eventDate);
      const parsedDate = new Date(`${record.eventDate}T00:00:00`);
      if (!Number.isNaN(parsedDate.getTime())) {
        setViewYear(parsedDate.getFullYear());
        setViewMonth(parsedDate.getMonth());
      }
      setIsModalOpen(false);
      toast({
        title: isEditingExisting ? 'Booking Updated ✓' : 'Booking Confirmed & Saved ✓',
        description: `${record.bookingCode} • ${record.name} (${formatINR(record.totalAmount)})`,
      });
    } catch (err: any) {
      console.error('Failed to save booking:', err);
      // Graceful fallback to local storage so user never loses entered data
      const exists = localBookings.some((b) => b.id === record.id);
      const updated = exists
        ? localBookings.map((b) => (b.id === record.id ? record : b))
        : [record, ...localBookings];
      persistLocal(updated);
      toast({
        variant: 'destructive',
        title: 'Cloud Sync Warning',
        description: 'Saved locally on this device. Please verify your login session to sync to cloud.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleQuickToggleComplete = async (record: OutingBookingRecord) => {
    const nextStatus: 'Confirmed' | 'Completed' =
      record.status === 'Completed' ? 'Confirmed' : 'Completed';
    const updatedRecord: OutingBookingRecord = {
      ...record,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    };
    try {
      if (useCloud && firestore && effectiveUid) {
        const ref = doc(firestore, 'users', effectiveUid, 'bookings', record.id);
        await setDoc(ref, updatedRecord, { merge: true });
      } else {
        persistLocal(localBookings.map((b) => (b.id === record.id ? updatedRecord : b)));
      }
      toast({
        title: nextStatus === 'Completed' ? 'Marked Completed ✓' : 'Re-opened Booking',
        description: `${record.bookingCode} • ${record.name}`,
      });
    } catch (err) {
      console.error('Toggle booking status error:', err);
      toast({ variant: 'destructive', title: 'Could not update booking status' });
    }
  };

  const handleDeleteBooking = async (record: OutingBookingRecord) => {
    try {
      if (useCloud && firestore && effectiveUid) {
        await deleteDoc(doc(firestore, 'users', effectiveUid, 'bookings', record.id));
      } else {
        persistLocal(localBookings.filter((b) => b.id !== record.id));
      }
      toast({ title: 'Booking Removed', description: `${record.bookingCode} deleted.` });
    } catch (err) {
      console.error('Delete booking error:', err);
      toast({ variant: 'destructive', title: 'Could not delete booking' });
    }
  };

  const handleDownloadPDF = async (recordInput?: OutingBookingRecord) => {
    const record = recordInput || buildSanitizedRecord();
    try {
      const { default: jsPDF } = await import('jspdf');
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const bizName = (businessDetails?.name || BRAND_NAME).toUpperCase();
      const bizPhone = businessDetails?.phone || '';

      // Warm luxury cream background header band
      pdf.setFillColor(247, 242, 232);
      pdf.rect(0, 0, 210, 40, 'F');
      pdf.setDrawColor(201, 161, 84);
      pdf.setLineWidth(0.8);
      pdf.line(14, 40, 196, 40);

      pdf.setTextColor(28, 25, 23);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(18);
      pdf.text(bizName, 14, 18);

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(10);
      pdf.setTextColor(120, 107, 85);
      pdf.text('ADVANCED OUTING BOOKING RECEIPT', 14, 25);
      if (bizPhone) {
        pdf.text(`Contact: ${bizPhone}`, 14, 32);
      }

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(11);
      pdf.setTextColor(161, 118, 42);
      pdf.text(`Booking ID: ${record.bookingCode}`, 196, 18, { align: 'right' });
      pdf.setTextColor(record.status === 'Completed' ? 22 : 161, record.status === 'Completed' ? 163 : 118, record.status === 'Completed' ? 74 : 42);
      pdf.text(`Status: ${record.status.toUpperCase()}`, 196, 26, { align: 'right' });

      // Client & Event Details
      let y = 52;
      pdf.setTextColor(120, 107, 85);
      pdf.setFontSize(9);
      pdf.setFont('helvetica', 'bold');
      pdf.text('CLIENT & EVENT DETAILS', 14, y);
      y += 7;

      pdf.setTextColor(28, 25, 23);
      pdf.setFontSize(10.5);
      const rows: [string, string][] = [
        ['Client Name', record.name || '—'],
        ['Phone', record.phone || '—'],
        ['Service Category', record.title || '—'],
        ['Event Date & Time', `${formatDisplayDate(record.eventDate)} at ${formatTime12h(record.reportingTime)}`],
        ['Team / Staff Required', `${String(record.staffCount).padStart(2, '0')} Staff`],
        ['Venue / Location', record.venueAddress || '—'],
      ];

      rows.forEach(([label, val]) => {
        pdf.setFont('helvetica', 'bold');
        pdf.setTextColor(110, 98, 78);
        pdf.text(`${label}:`, 14, y);
        pdf.setFont('helvetica', 'normal');
        pdf.setTextColor(28, 25, 23);
        const lines = pdf.splitTextToSize(val, 125);
        pdf.text(lines, 65, y);
        y += Math.max(7, lines.length * 5.5);
      });

      if (record.notes) {
        y += 3;
        pdf.setFont('helvetica', 'bold');
        pdf.setTextColor(120, 107, 85);
        pdf.setFontSize(9);
        pdf.text('DETAILED DESCRIPTION & NOTES', 14, y);
        y += 6;
        pdf.setFont('helvetica', 'normal');
        pdf.setTextColor(45, 40, 34);
        pdf.setFontSize(10);
        const noteLines = pdf.splitTextToSize(record.notes, 180);
        pdf.text(noteLines, 14, y);
        y += noteLines.length * 5.5 + 4;
      }

      // Billing Summary Card
      y += 4;
      pdf.setFillColor(251, 246, 234);
      pdf.setDrawColor(201, 161, 84);
      pdf.roundedRect(14, y, 182, 62, 3, 3, 'FD');

      let by = y + 10;
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10);
      pdf.setTextColor(28, 25, 23);
      pdf.text('BILLING SUMMARY', 20, by);
      by += 8;

      const selectedAddons = record.addons.filter((a) => a.selected);
      const addonsTotal = selectedAddons.reduce((s, a) => s + (Number(a.price) || 0), 0);
      const travelCost = record.includeTravel ? Number(record.travelFee) || 0 : 0;

      const billRows: [string, string, boolean][] = [
        ['Base Price', `Rs. ${Math.round(record.basePrice).toLocaleString('en-IN')}`, false],
        ['Travel Cost', `Rs. ${Math.round(travelCost).toLocaleString('en-IN')}`, false],
        [
          `Add-ons${selectedAddons.length ? ` (${selectedAddons.map((a) => a.label).join(', ').slice(0, 42)})` : ''}`,
          `Rs. ${Math.round(addonsTotal).toLocaleString('en-IN')}`,
          false,
        ],
        ['Total Booking Amount', `Rs. ${Math.round(record.totalAmount).toLocaleString('en-IN')}`, true],
        ['Advance Paid', `Rs. ${Math.round(record.advancePaid).toLocaleString('en-IN')}`, false],
        ['Balance Due', `Rs. ${Math.round(record.balanceDue).toLocaleString('en-IN')}`, true],
      ];

      billRows.forEach(([label, val, bold]) => {
        pdf.setFont('helvetica', bold ? 'bold' : 'normal');
        pdf.setFontSize(bold ? 11 : 10);
        pdf.setTextColor(28, 25, 23);
        pdf.text(label, 20, by);
        pdf.text(val, 190, by, { align: 'right' });
        by += 7.5;
      });

      // Footer branding
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      pdf.setTextColor(140, 126, 102);
      pdf.text(`Powered by ${BRAND_NAME}`, 105, 285, { align: 'center' });

      const safeFile = `${record.bookingCode.replace('#', '')}_${(record.name || 'Booking').replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
      pdf.save(safeFile);
      toast({ title: 'PDF Receipt Downloaded ✓', description: safeFile });
    } catch (err) {
      console.error('PDF generation failed:', err);
      toast({ variant: 'destructive', title: 'Could not generate PDF' });
    }
  };

  const buildWhatsAppHref = (recordInput?: OutingBookingRecord): string => {
    const record = recordInput || buildSanitizedRecord();
    const bizName = businessDetails?.name || BRAND_NAME;
    const selectedAddons = record.addons.filter((a) => a.selected);
    const addonsSum = selectedAddons.reduce((s, a) => s + (Number(a.price) || 0), 0);
    const travelCost = record.includeTravel ? Number(record.travelFee) || 0 : 0;

    const lines = [
      `*${bizName} — Booking Confirmation*`,
      `Booking ID: *${record.bookingCode}*`,
      `Status: ${record.status}`,
      ``,
      `Client: ${record.name || 'Client'}`,
      record.phone ? `Phone: ${record.phone}` : '',
      `Service: ${record.title}`,
      `Date: ${formatDisplayDate(record.eventDate)} | Time: ${formatTime12h(record.reportingTime)}`,
      `Staff Required: ${String(record.staffCount).padStart(2, '0')}`,
      record.venueAddress ? `Venue: ${record.venueAddress}` : '',
      ``,
      `*Billing Summary:*`,
      `Base Price: ${formatINR(record.basePrice)}`,
      travelCost > 0 ? `Travel Cost: ${formatINR(travelCost)}` : '',
      addonsSum > 0 ? `Add-ons: ${formatINR(addonsSum)}` : '',
      `*Total Booking Amount: ${formatINR(record.totalAmount)}*`,
      `Advance Paid: ${formatINR(record.advancePaid)}`,
      `*Balance Due: ${formatINR(record.balanceDue)}*`,
      record.notes ? `\nNotes: ${record.notes}` : '',
      ``,
      `Powered by ${BRAND_NAME}`,
    ].filter(Boolean);

    const digits = (record.phone || '').replace(/\D/g, '');
    const waNumber = digits.length === 10 ? `91${digits}` : digits;
    const text = encodeURIComponent(lines.join('\n'));
    return waNumber ? `https://wa.me/${waNumber}?text=${text}` : `https://wa.me/?text=${text}`;
  };

  const effectiveLogo = resolveBrandLogo(businessDetails?.logo);

  return (
    <div className="min-h-full w-full bg-gradient-to-br from-[#FBF8F1] via-[#F5EFE2] to-[#ECE2CE] text-[#1C1917] font-sans pb-16">
      {/* TOP BAR — LUXURY GOLD & IVORY HEADER */}
      <div className="sticky top-0 z-20 bg-[#FAF6EC]/95 backdrop-blur-md border-b border-[#DEC896] shadow-[0_4px_18px_rgba(161,126,56,0.08)]">
        <div className="w-full px-4 sm:px-6 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4">
          {/* Left: Brand Logo + Module Title */}
          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
            <div className="w-24 h-16 sm:w-28 sm:h-[72px] rounded-2xl bg-white border-2 border-[#D8BE87] shadow-sm overflow-hidden p-1 shrink-0 flex items-center justify-center">
              <img
                src={effectiveLogo}
                alt={BRAND_NAME}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="h-10 w-px bg-[#D8BE87] hidden sm:block" />
            <div className="min-w-0">
              <h1 className="text-lg sm:text-2xl font-black tracking-tight text-[#1C1917] truncate">
                ADVANCED BOOKING &amp; CALENDAR
              </h1>
              <p className="text-xs font-semibold text-[#7C6D54] hidden sm:block truncate mt-0.5">
                Outing Bookings · Staff &amp; Venue Dispatch · Billing &amp; WhatsApp Receipts
              </p>
            </div>
          </div>

          {/* Right: Search + Primary Gold CTA */}
          <div className="flex items-center gap-3 flex-1 sm:flex-initial justify-end">
            <div className="relative flex-1 sm:w-72 max-w-sm">
              <Search className="w-4 h-4 text-[#9B8662] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search client, phone, ID..."
                className="w-full h-11 sm:h-12 pl-10 pr-8 rounded-xl bg-white/95 border border-[#DAC392] text-sm font-semibold text-[#1C1917] placeholder:text-[#9D8D72] focus:outline-none focus:border-[#B88B3E] focus:ring-2 focus:ring-[#D9B972]/35 transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A785B] hover:text-[#1C1917]"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => openNewBookingModal()}
              className="inline-flex items-center justify-center gap-2 h-11 sm:h-12 px-5 sm:px-6 rounded-xl bg-gradient-to-b from-[#DFC07D] via-[#CCA457] to-[#B6893B] hover:brightness-105 active:translate-y-0.5 text-[#1F170A] font-black text-xs sm:text-sm tracking-wide border border-[#A87D32] shadow-[0_4px_14px_rgba(182,137,59,0.32)] whitespace-nowrap shrink-0 transition-all"
            >
              <Plus className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.8]" />
              <span>MANUAL BOOKING</span>
            </button>
          </div>
        </div>
      </div>

      {/* MAIN CONTENT CONTAINER */}
      <div className="w-full px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* KPI SUMMARY ROW */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          <div className="rounded-2xl bg-[#FFFDF8] border border-[#D8BE87] shadow-[0_8px_24px_rgba(161,126,56,0.08)] px-4 sm:px-5 py-4 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#F3E5C3] to-[#E2C584] border border-[#CFA95D] flex items-center justify-center shrink-0 text-[#6F4E18]">
              <CalendarIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#7C6D54] truncate">
                Total Bookings
              </p>
              <p className="text-2xl font-black text-[#1C1917] tabular-nums leading-tight mt-0.5">
                {kpis.totalBookings}
              </p>
              <p className="text-[11px] font-semibold text-emerald-700 mt-0.5 tabular-nums">
                {kpis.thisMonthCount} this month
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#FFFDF8] border border-[#D8BE87] shadow-[0_8px_24px_rgba(161,126,56,0.08)] px-4 sm:px-5 py-4 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#EFE3C8] to-[#DEC287] border border-[#CFA95D] flex items-center justify-center shrink-0 text-[#6F4E18]">
              <Clock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#7C6D54] truncate">
                Upcoming Events
              </p>
              <p className="text-2xl font-black text-[#1C1917] tabular-nums leading-tight mt-0.5">
                {kpis.upcomingCount}
              </p>
              <p className="text-[11px] font-semibold text-[#8A7452] mt-0.5">
                Scheduled &amp; active
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#FFFDF8] border border-[#D8BE87] shadow-[0_8px_24px_rgba(161,126,56,0.08)] px-4 sm:px-5 py-4 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#E4F5EA] to-[#C8EAD3] border border-emerald-400/60 flex items-center justify-center shrink-0 text-emerald-800">
              <IndianRupee className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#7C6D54] truncate">
                Total Value
              </p>
              <p className="text-xl sm:text-2xl font-black text-[#1C1917] tabular-nums leading-tight mt-0.5 truncate">
                {formatINR(kpis.totalRevenue)}
              </p>
              <p className="text-[11px] font-semibold text-[#8A7452] mt-0.5">
                Combined bookings
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#FFFDF8] border border-[#D8BE87] shadow-[0_8px_24px_rgba(161,126,56,0.08)] px-4 sm:px-5 py-4 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#FBE9C8] to-[#F0CF8E] border border-[#C99B43] flex items-center justify-center shrink-0 text-[#7C4F0B]">
              <Briefcase className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#7C6D54] truncate">
                Balance Due
              </p>
              <p className="text-xl sm:text-2xl font-black text-[#9A6712] tabular-nums leading-tight mt-0.5 truncate">
                {formatINR(kpis.totalBalanceDue)}
              </p>
              <p className="text-[11px] font-semibold text-[#8A7452] mt-0.5">
                Pending collection
              </p>
            </div>
          </div>
        </div>

        {/* 2-COLUMN WORKSPACE: CALENDAR + BOOKING SCHEDULE LIST */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* LEFT: MONTHLY BOOKING CALENDAR */}
          <section className="xl:col-span-7 rounded-3xl bg-[#FFFDF8] border-2 border-[#D8BE87] shadow-[0_12px_36px_rgba(161,126,56,0.1)] overflow-hidden">
            {/* Calendar Toolbar */}
            <div className="px-5 py-4 bg-gradient-to-r from-[#FAF4E7] via-[#FFFDF8] to-[#FAF4E7] border-b border-[#E5D2A7] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <h2 className="text-lg sm:text-xl font-black tracking-tight uppercase text-[#1C1917]">
                  {monthHeading}
                </h2>
                <button
                  type="button"
                  onClick={handleGoToday}
                  className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#F7EFE0] border border-[#D8BE87] text-[11px] font-bold text-[#6F5834] transition-colors"
                >
                  Today
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  aria-label="Previous month"
                  className="w-9 h-9 rounded-xl bg-white hover:bg-[#F7EFE0] border border-[#D8BE87] text-[#4E3E24] flex items-center justify-center transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  aria-label="Next month"
                  className="w-9 h-9 rounded-xl bg-white hover:bg-[#F7EFE0] border border-[#D8BE87] text-[#4E3E24] flex items-center justify-center transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Weekday Header Row */}
            <div className="grid grid-cols-7 border-b border-[#E5D2A7] bg-[#F8F2E4]">
              {WEEKDAYS.map((dayName) => (
                <div
                  key={dayName}
                  className="py-2.5 text-center text-xs font-extrabold uppercase tracking-wider text-[#6F5D40]"
                >
                  {dayName}
                </div>
              ))}
            </div>

            {/* 6-Week Calendar Grid */}
            <div className="grid grid-cols-7 divide-x divide-y divide-[#EADBB8]">
              {calendarCells.map((cell) => {
                const dayBookings = bookingsByDate.get(cell.iso) || [];
                const isSelected = cell.iso === selectedDate;
                const isToday = cell.iso === todayIso;
                return (
                  <div
                    key={cell.iso}
                    onClick={() => {
                      setSelectedDate(cell.iso);
                      setListMode('selected');
                    }}
                    className={cn(
                      'min-h-[84px] sm:min-h-[104px] p-1.5 sm:p-2 flex flex-col gap-1 cursor-pointer transition-colors relative group',
                      cell.inCurrentMonth ? 'bg-[#FFFDF8] hover:bg-[#FAF3E3]' : 'bg-[#F5EFE2]/60 text-[#A89B84]',
                      isSelected && 'bg-[#FBF0D7] ring-2 ring-inset ring-[#C9A154]'
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={cn(
                          'text-xs sm:text-sm font-bold tabular-nums w-6 h-6 rounded-full flex items-center justify-center',
                          isToday
                            ? 'bg-[#B88B3E] text-white font-black'
                            : cell.inCurrentMonth
                              ? 'text-[#2B241B]'
                              : 'text-[#A89B84]'
                        )}
                      >
                        {cell.day}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedDate(cell.iso);
                          openNewBookingModal(cell.iso);
                        }}
                        title={`Add booking on ${formatDisplayDate(cell.iso)}`}
                        className="opacity-0 group-hover:opacity-100 w-5 h-5 rounded-md bg-[#E8D09A] hover:bg-[#CFA456] text-[#1C1917] flex items-center justify-center transition-opacity"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="flex flex-col gap-1 overflow-hidden">
                      {dayBookings.slice(0, 2).map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditBookingModal(b);
                          }}
                          title={`${b.name} — ${b.title}`}
                          className={cn(
                            'w-full text-left px-1.5 py-0.5 rounded-md text-[10px] font-bold truncate border transition-colors tabular-nums',
                            b.status === 'Completed'
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                              : 'bg-[#F7EBD1] border-[#D8BE87] text-[#5B4116] hover:bg-[#EED9AA]'
                          )}
                        >
                          {formatTime12h(b.reportingTime)} · {b.name}
                        </button>
                      ))}
                      {dayBookings.length > 2 && (
                        <span className="text-[10px] font-bold text-[#8B6A2B] pl-1">
                          +{dayBookings.length - 2} more
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* RIGHT: BOOKINGS LEDGER & SELECTED DATE PANEL */}
          <section className="xl:col-span-5 rounded-3xl bg-[#FFFDF8] border-2 border-[#D8BE87] shadow-[0_12px_36px_rgba(161,126,56,0.1)] overflow-hidden flex flex-col">
            <div className="px-5 py-4 bg-gradient-to-r from-[#FAF4E7] via-[#FFFDF8] to-[#FAF4E7] border-b border-[#E5D2A7] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base sm:text-lg font-black uppercase tracking-tight text-[#1C1917]">
                    {listMode === 'selected'
                      ? `Schedule · ${formatDisplayDate(selectedDate)}`
                      : 'All Outing Bookings'}
                  </h2>
                  <p className="text-xs font-medium text-[#7C6D54] tabular-nums">
                    {filteredBookings.length} booking{filteredBookings.length === 1 ? '' : 's'} shown
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openNewBookingModal(selectedDate)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F3E3BE] hover:bg-[#E7CE94] border border-[#CFA85B] text-xs font-extrabold text-[#3E2B0C] whitespace-nowrap transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Entry</span>
                </button>
              </div>

              {/* Segmented Filter Controls */}
              <div className="flex flex-wrap items-center gap-1.5">
                <div className="inline-flex p-0.5 rounded-xl bg-[#F3ECDC] border border-[#E0CEAA]">
                  <button
                    type="button"
                    onClick={() => setListMode('all')}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-xs font-bold transition-colors',
                      listMode === 'all' ? 'bg-white text-[#1C1917] shadow-sm' : 'text-[#7C6D54] hover:text-[#1C1917]'
                    )}
                  >
                    All Dates
                  </button>
                  <button
                    type="button"
                    onClick={() => setListMode('selected')}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-xs font-bold transition-colors',
                      listMode === 'selected' ? 'bg-white text-[#1C1917] shadow-sm' : 'text-[#7C6D54] hover:text-[#1C1917]'
                    )}
                  >
                    Selected Date
                  </button>
                </div>

                <div className="inline-flex p-0.5 rounded-xl bg-[#F3ECDC] border border-[#E0CEAA]">
                  {(['all', 'confirmed', 'completed', 'due'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={cn(
                        'px-2.5 py-1 rounded-lg text-xs font-bold capitalize transition-colors',
                        statusFilter === st ? 'bg-white text-[#1C1917] shadow-sm' : 'text-[#7C6D54] hover:text-[#1C1917]'
                      )}
                    >
                      {st === 'due' ? 'Balance Due' : st}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Bookings List Body */}
            <div className="p-4 space-y-3 max-h-[680px] overflow-y-auto">
              {isCloudLoading && bookings.length === 0 ? (
                <div className="space-y-3 py-4">
                  {[1, 2, 3].map((k) => (
                    <div
                      key={k}
                      className="h-28 rounded-2xl bg-[#F5EFE2] animate-pulse border border-[#E5D5B2]"
                    />
                  ))}
                </div>
              ) : filteredBookings.length === 0 ? (
                <div className="py-12 px-6 text-center rounded-2xl border border-dashed border-[#D8BE87] bg-[#FAF6EC]/60 space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#F3E5C3] text-[#8B6422] flex items-center justify-center mx-auto">
                    <CalendarIcon className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-[#1C1917]">
                      No bookings found
                    </p>
                    <p className="text-xs text-[#7C6D54] mt-1">
                      {listMode === 'selected'
                        ? `No outing bookings scheduled for ${formatDisplayDate(selectedDate)}.`
                        : 'Create your first advanced manual booking with travel, add-ons, photos, and PDF/WhatsApp billing.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openNewBookingModal(selectedDate)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-b from-[#DFC07D] to-[#B6893B] text-[#1F170A] font-extrabold text-xs border border-[#A87D32] shadow-sm"
                  >
                    <Plus className="w-4 h-4" />
                    <span>CREATE MANUAL BOOKING</span>
                  </button>
                </div>
              ) : (
                filteredBookings.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-[#FAF6EC] hover:bg-[#F7EFE0] border border-[#DEC896] p-4 space-y-3 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-[11px] font-bold text-[#7C6D54] tabular-nums">
                          <span>{item.bookingCode}</span>
                          <span>·</span>
                          <span
                            className={cn(
                              'font-extrabold',
                              item.status === 'Completed' ? 'text-emerald-700' : 'text-[#9A6712]'
                            )}
                          >
                            {item.status}
                          </span>
                        </div>
                        <h3 className="text-base font-black text-[#1C1917] truncate mt-0.5">
                          {item.name}
                        </h3>
                        <p className="text-xs font-semibold text-[#6F5D40] truncate">
                          {item.title}
                        </p>
                      </div>

                      <div className="text-right shrink-0 tabular-nums">
                        <p className="text-sm font-black text-[#1C1917]">
                          {formatINR(item.totalAmount)}
                        </p>
                        <p
                          className={cn(
                            'text-[11px] font-bold',
                            item.balanceDue > 0 ? 'text-[#9A6712]' : 'text-emerald-700'
                          )}
                        >
                          {item.balanceDue > 0 ? `Due ${formatINR(item.balanceDue)}` : 'Paid in Full'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5E5038] tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarIcon className="w-3.5 h-3.5 text-[#9B732B]" />
                        {formatDisplayDate(item.eventDate)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#9B732B]" />
                        {formatTime12h(item.reportingTime)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-[#9B732B]" />
                        {String(item.staffCount).padStart(2, '0')} Staff
                      </span>
                    </div>

                    {item.venueAddress && (
                      <p className="text-xs text-[#6F5D40] flex items-start gap-1.5 line-clamp-1">
                        <MapPin className="w-3.5 h-3.5 text-[#9B732B] shrink-0 mt-0.5" />
                        <span className="truncate">{item.venueAddress}</span>
                      </p>
                    )}

                    {/* Quick Card Actions */}
                    <div className="pt-2 border-t border-[#E6D5AE] flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleQuickToggleComplete(item)}
                        className={cn(
                          'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors',
                          item.status === 'Completed'
                            ? 'bg-emerald-100 border-emerald-300 text-emerald-800'
                            : 'bg-white border-[#D8BE87] text-[#5E4B2B] hover:bg-[#F3E5C3]'
                        )}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{item.status === 'Completed' ? 'Completed' : 'Mark Complete'}</span>
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditBookingModal(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-[#F3E5C3] border border-[#D8BE87] text-[11px] font-bold text-[#3E2B0C]"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Open</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadPDF(item)}
                          title="Download PDF"
                          className="p-1.5 rounded-lg bg-[#F1DEAE] hover:bg-[#E4C57D] border border-[#CCA555] text-[#3E2B0C]"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <a
                          href={buildWhatsAppHref(item)}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Share to WhatsApp"
                          className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => handleDeleteBooking(item)}
                          title="Delete booking"
                          className="p-1.5 rounded-lg bg-white hover:bg-rose-50 border border-[#E2CDA0] hover:border-rose-300 text-[#8A7452] hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>

      {/* ADVANCED MANUAL BOOKING FORM MODAL (MATCHES REFERENCE LUXURY DESIGN) */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-[300] bg-[#1A140B]/55 backdrop-blur-sm flex items-center justify-center p-2 sm:p-5 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="advanced-booking-modal-title"
        >
          <div className="w-full max-w-[1040px] max-h-[94vh] flex flex-col rounded-[24px] bg-[#FAF6ED] border-[2.5px] border-[#C9A65E] shadow-[0_28px_80px_rgba(28,20,8,0.45)] overflow-hidden">
            {/* Modal Header */}
            <div className="px-5 sm:px-7 py-4 bg-gradient-to-r from-[#FBF7EE] via-[#FFFDF8] to-[#F5ECDA] border-b border-[#DFCA9A] flex items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#F2E0B6] to-[#D6B162] border border-[#B88B3E] flex items-center justify-center text-[#4B320B] shrink-0 shadow-sm">
                  <CalendarIcon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="advanced-booking-modal-title"
                    className="text-base sm:text-xl font-black tracking-tight uppercase text-[#1C1917] truncate"
                  >
                    ADVANCED MANUAL BOOKING FORM
                  </h2>
                  <p className="text-[11px] font-bold tracking-wider uppercase text-[#8A7452] tabular-nums">
                    BOOKING ID: {draft.bookingCode} · {isEditingExisting ? 'EDITING RECORD' : 'NEW ENTRY'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close booking form"
                className="w-9 h-9 rounded-full hover:bg-[#EFE4CC] text-[#5C4B32] flex items-center justify-center transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Scrollable 2-Column Body */}
            <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-5">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* LEFT COLUMN: CLIENT, EVENT, TEAM, LOCATION, TRAVEL & ADD-ONS */}
                <div className="lg:col-span-6 space-y-5">
                  {/* 1. CLIENT & EVENT DETAILS */}
                  <div className="space-y-3">
                    <h3 className="text-xs font-black uppercase tracking-wider text-[#2C2418]">
                      CLIENT &amp; EVENT DETAILS
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-[#5E5038]">
                          Client Name *
                        </label>
                        <div className="relative">
                          <User className="w-4 h-4 text-[#8E7A58] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={draft.name}
                            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                            placeholder="Amit Sharma"
                            className="w-full h-10 pl-9 pr-3 rounded-xl bg-white border border-[#D8C398] text-sm font-semibold text-[#1C1917] placeholder:text-[#B0A187] focus:outline-none focus:border-[#B88B3E] focus:ring-2 focus:ring-[#D9B972]/35"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-[#5E5038]">Phone</label>
                        <div className="relative">
                          <Phone className="w-4 h-4 text-[#8E7A58] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="tel"
                            value={draft.phone}
                            onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                            placeholder="+91 98765 43210"
                            className="w-full h-10 pl-9 pr-3 rounded-xl bg-white border border-[#D8C398] text-sm font-semibold text-[#1C1917] placeholder:text-[#B0A187] tabular-nums focus:outline-none focus:border-[#B88B3E] focus:ring-2 focus:ring-[#D9B972]/35"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-[#5E5038]">
                          Service Category
                        </label>
                        <button
                          type="button"
                          onClick={() => setCustomCategoryMode((v) => !v)}
                          className="text-[11px] font-bold text-[#9A6E24] hover:underline"
                        >
                          {customCategoryMode ? 'Choose preset' : 'Type custom'}
                        </button>
                      </div>
                      {customCategoryMode ? (
                        <input
                          type="text"
                          value={draft.title}
                          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                          placeholder="Enter custom service category"
                          className="w-full h-10 px-3 rounded-xl bg-white border border-[#D8C398] text-sm font-semibold text-[#1C1917] focus:outline-none focus:border-[#B88B3E]"
                        />
                      ) : (
                        <select
                          value={
                            DEFAULT_SERVICE_CATEGORIES.includes(draft.title)
                              ? draft.title
                              : DEFAULT_SERVICE_CATEGORIES[0]
                          }
                          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                          className="w-full h-10 px-3 rounded-xl bg-white border border-[#D8C398] text-sm font-semibold text-[#1C1917] focus:outline-none focus:border-[#B88B3E]"
                        >
                          {DEFAULT_SERVICE_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-[#5E5038]">
                          Event / Booking Date
                        </label>
                        <input
                          type="date"
                          value={draft.eventDate}
                          onChange={(e) => setDraft({ ...draft, eventDate: e.target.value })}
                          className="w-full h-10 px-3 rounded-xl bg-white border border-[#D8C398] text-sm font-semibold text-[#1C1917] tabular-nums focus:outline-none focus:border-[#B88B3E]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-[#5E5038]">
                          Reporting / Departure Time
                        </label>
                        <input
                          type="time"
                          value={draft.reportingTime}
                          onChange={(e) => setDraft({ ...draft, reportingTime: e.target.value })}
                          className="w-full h-10 px-3 rounded-xl bg-white border border-[#D8C398] text-sm font-semibold text-[#1C1917] tabular-nums focus:outline-none focus:border-[#B88B3E]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* 2. TEAM & LOCATION */}
                  <div className="space-y-3 pt-1">
                    <h3 className="text-xs font-black uppercase tracking-wider text-[#2C2418]">
                      TEAM &amp; LOCATION
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                      <div className="sm:col-span-5 space-y-1">
                        <label className="text-xs font-semibold text-[#5E5038] block truncate">
                          Staff / People Required
                        </label>
                        <div className="h-10 rounded-xl bg-white border border-[#D8C398] flex items-center justify-between overflow-hidden">
                          <button
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                staffCount: Math.max(1, prev.staffCount - 1),
                              }))
                            }
                            aria-label="Decrease staff"
                            className="w-10 h-full flex items-center justify-center text-[#5E4B2B] hover:bg-[#F5ECD9] border-r border-[#E6D5B0]"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="font-extrabold text-sm text-[#1C1917] tabular-nums">
                            {String(draft.staffCount).padStart(2, '0')}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                staffCount: Math.min(99, prev.staffCount + 1),
                              }))
                            }
                            aria-label="Increase staff"
                            className="w-10 h-full flex items-center justify-center text-[#5E4B2B] hover:bg-[#F5ECD9] border-l border-[#E6D5B0]"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="sm:col-span-7 space-y-1">
                        <label className="text-xs font-semibold text-[#5E5038]">
                          Venue Address / Location
                        </label>
                        <div className="relative">
                          <MapPin className="w-4 h-4 text-[#8E7A58] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={draft.venueAddress}
                            onChange={(e) => setDraft({ ...draft, venueAddress: e.target.value })}
                            placeholder="Studio 104, Royal Palms Plaza"
                            className="w-full h-10 pl-9 pr-3 rounded-xl bg-white border border-[#D8C398] text-sm font-semibold text-[#1C1917] placeholder:text-[#B0A187] focus:outline-none focus:border-[#B88B3E]"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 3. TRAVEL & EXTRA ADD-ONS */}
                  <div className="space-y-3 pt-1">
                    <h3 className="text-xs font-black uppercase tracking-wider text-[#2C2418]">
                      TRAVEL &amp; EXTRA ADD-ONS
                    </h3>

                    <div className="flex flex-wrap items-center justify-between gap-3 py-1">
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-bold text-[#3C3222]">
                          Include Travelling Expenses
                        </span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={draft.includeTravel}
                          onClick={() =>
                            setDraft((prev) => ({ ...prev, includeTravel: !prev.includeTravel }))
                          }
                          className={cn(
                            'w-12 h-6 rounded-full p-0.5 transition-colors flex items-center',
                            draft.includeTravel ? 'bg-[#A6AC48] justify-end' : 'bg-[#D6C9AF] justify-start'
                          )}
                        >
                          <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <label className="text-xs font-semibold text-[#5E5038] whitespace-nowrap">
                          Travel Fee
                        </label>
                        <div className="relative w-32">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#7C6D54]">
                            ₹
                          </span>
                          <input
                            type="number"
                            min={0}
                            disabled={!draft.includeTravel}
                            value={draft.travelFee || ''}
                            onChange={(e) =>
                              setDraft({ ...draft, travelFee: Math.max(0, Number(e.target.value) || 0) })
                            }
                            placeholder="0"
                            className={cn(
                              'w-full h-9 pl-7 pr-2.5 rounded-xl border border-[#D8C398] text-right text-sm font-bold tabular-nums focus:outline-none focus:border-[#B88B3E]',
                              draft.includeTravel ? 'bg-white text-[#1C1917]' : 'bg-[#EFE8D8] text-[#9A8B70]'
                            )}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-[#5E5038]">
                        Extra Features / Add-ons
                      </p>
                      <div className="space-y-2">
                        {draft.addons.map((addon) => (
                          <div
                            key={addon.id}
                            className="flex items-center justify-between gap-2 text-sm"
                          >
                            <button
                              type="button"
                              onClick={() => handleToggleAddon(addon.id)}
                              className="flex items-center gap-2.5 text-left min-w-0 group"
                            >
                              <span
                                className={cn(
                                  'w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors',
                                  addon.selected
                                    ? 'bg-[#B8934A] border-[#9E7830] text-white'
                                    : 'bg-white border-[#CDB688] group-hover:border-[#B88B3E]'
                                )}
                              >
                                {addon.selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                              </span>
                              <span className="text-xs sm:text-sm font-semibold text-[#2A2218] truncate">
                                {addon.label}
                              </span>
                            </button>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <div className="relative w-24">
                                <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[11px] font-bold text-[#8A7452]">
                                  ₹
                                </span>
                                <input
                                  type="number"
                                  min={0}
                                  value={addon.price || ''}
                                  onChange={(e) => handleAddonPriceChange(addon.id, e.target.value)}
                                  placeholder="0"
                                  className="w-full h-8 pl-5 pr-2 rounded-lg bg-white border border-[#DFCEAA] text-right text-xs font-bold text-[#1C1917] tabular-nums focus:outline-none focus:border-[#B88B3E]"
                                />
                              </div>
                              {addon.isCustom && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveCustomAddon(addon.id)}
                                  className="p-1 text-[#9A886A] hover:text-rose-600"
                                  aria-label="Remove custom add-on"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>

                      {showCustomAddonInput ? (
                        <div className="p-2.5 rounded-xl bg-[#F4ECDC] border border-[#D8BE87] flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={customAddonLabel}
                            onChange={(e) => setCustomAddonLabel(e.target.value)}
                            placeholder="Add-on name"
                            className="flex-1 min-w-[130px] h-8 px-2.5 rounded-lg bg-white border border-[#D8C398] text-xs font-semibold"
                          />
                          <input
                            type="number"
                            min={0}
                            value={customAddonPrice}
                            onChange={(e) => setCustomAddonPrice(e.target.value)}
                            placeholder="₹ Price"
                            className="w-24 h-8 px-2.5 rounded-lg bg-white border border-[#D8C398] text-xs font-bold tabular-nums"
                          />
                          <button
                            type="button"
                            onClick={handleAddCustomAddon}
                            className="h-8 px-3 rounded-lg bg-[#B88B3E] text-white text-xs font-bold"
                          >
                            Add
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowCustomAddonInput(false)}
                            className="h-8 px-2 rounded-lg text-xs font-bold text-[#6F5D40]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setShowCustomAddonInput(true)}
                          className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#9A6E24] hover:text-[#785214] pt-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Custom Add-on</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* RIGHT COLUMN: BEFORE & AFTER VISUALS, NOTES, BILLING SUMMARY */}
                <div className="lg:col-span-6 space-y-5">
                  {/* 1. BEFORE & AFTER VISUALS */}
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-black uppercase tracking-wider text-[#2C2418]">
                      BEFORE &amp; AFTER VISUALS
                    </h3>
                    <div className="grid grid-cols-2 gap-3">
                      {/* BEFORE */}
                      <div className="space-y-1">
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#6F5D40]">
                          BEFORE / PRE-SESSION VISUAL
                        </p>
                        <div className="relative h-28 rounded-2xl border-2 border-dashed border-[#D6BC84] bg-[#F5EFE0] hover:bg-[#EFE6D1] flex flex-col items-center justify-center overflow-hidden transition-colors group">
                          {draft.beforePhoto ? (
                            <>
                              <img
                                src={draft.beforePhoto}
                                alt="Before session"
                                className="w-full h-full object-cover"
                              />
                              <button
                                type="button"
                                onClick={() => setDraft({ ...draft, beforePhoto: null })}
                                className="absolute top-1.5 right-1.5 z-10 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-rose-600"
                                aria-label="Remove before photo"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </>
                          ) : (
                            <label className="w-full h-full flex flex-col items-center justify-center gap-1.5 cursor-pointer px-2 text-center">
                              <Camera className="w-6 h-6 text-[#9B8560] group-hover:text-[#7A5922]" />
                              <span className="text-[11px] font-semibold text-[#6E5C3E] leading-tight">
                                Upload / Capture Baseline Photo
                              </span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => handlePhotoUpload('beforePhoto', e)}
                                className="hidden"
                              />
                            </label>
                          )}
                        </div>
                      </div>

                      {/* AFTER */}
                      <div className="space-y-1">
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#6F5D40]">
                          AFTER / RESULT VISUAL
                        </p>
                        <div className="relative h-28 rounded-2xl border-2 border-dashed border-[#D6BC84] bg-[#F5EFE0] hover:bg-[#EFE6D1] flex flex-col items-center justify-center overflow-hidden transition-colors group">
                          {draft.afterPhoto ? (
                            <>
                              <img
                                src={draft.afterPhoto}
                                alt="After result"
                                className="w-full h-full object-cover"
                              />
                              <button
                                type="button"
                                onClick={() => setDraft({ ...draft, afterPhoto: null })}
                                className="absolute top-1.5 right-1.5 z-10 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-rose-600"
                                aria-label="Remove after photo"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </>
                          ) : (
                            <label className="w-full h-full flex flex-col items-center justify-center gap-1.5 cursor-pointer px-2 text-center">
                              <ImageIcon className="w-6 h-6 text-[#9B8560] group-hover:text-[#7A5922]" />
                              <span className="text-[11px] font-semibold text-[#6E5C3E] leading-tight">
                                Upload Completed Work Photo
                              </span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => handlePhotoUpload('afterPhoto', e)}
                                className="hidden"
                              />
                            </label>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 2. DETAILED DESCRIPTION & NOTES */}
                  <div className="space-y-1.5">
                    <h3 className="text-xs font-black uppercase tracking-wider text-[#2C2418]">
                      DETAILED DESCRIPTION &amp; NOTES
                    </h3>
                    <textarea
                      rows={3}
                      value={draft.notes}
                      onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                      placeholder="Full event briefing, required equipment, setup instructions, or client preferences..."
                      className="w-full rounded-2xl bg-white border border-[#D8C398] p-3 text-sm text-[#1C1917] placeholder:text-[#B0A187] focus:outline-none focus:border-[#B88B3E] focus:ring-2 focus:ring-[#D9B972]/35 resize-none"
                    />
                  </div>

                  {/* 3. BILLING SUMMARY CARD */}
                  <div className="rounded-2xl bg-gradient-to-b from-[#FBF6EA] to-[#F5EBD4] border-2 border-[#CFA95D] shadow-[0_10px_26px_rgba(161,126,56,0.14)] p-4 sm:p-5 space-y-2.5">
                    <h3 className="text-xs font-black uppercase tracking-wider text-[#2C2418] mb-1">
                      BILLING SUMMARY
                    </h3>

                    {/* Base Price (editable inline) */}
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="font-semibold text-[#4A3D28]">Base Price</span>
                      <div className="relative w-32">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#7C6D54]">
                          ₹
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={draft.basePrice || ''}
                          onChange={(e) =>
                            setDraft({ ...draft, basePrice: Math.max(0, Number(e.target.value) || 0) })
                          }
                          placeholder="0"
                          className="w-full h-8 pl-6 pr-2.5 rounded-lg bg-white border border-[#D8C398] text-right text-sm font-bold text-[#1C1917] tabular-nums focus:outline-none focus:border-[#B88B3E]"
                        />
                      </div>
                    </div>

                    {/* Travel Cost */}
                    <div className="flex items-center justify-between text-sm tabular-nums">
                      <span className="font-semibold text-[#4A3D28]">Travel Cost</span>
                      <span className="font-bold text-[#1C1917]">
                        {formatINR(draftSummary.travel)}
                      </span>
                    </div>

                    {/* Add-ons */}
                    <div className="flex items-center justify-between text-sm tabular-nums">
                      <span className="font-semibold text-[#4A3D28]">
                        Add-ons
                        {draftSummary.selectedAddonsCount > 0
                          ? ` (${draftSummary.selectedAddonsCount} selected)`
                          : ''}
                      </span>
                      <span className="font-bold text-[#1C1917]">
                        {formatINR(draftSummary.addonsSum)}
                      </span>
                    </div>

                    <div className="border-t border-[#DEC896] my-1.5" />

                    {/* Total Booking Amount */}
                    <div className="flex items-center justify-between text-base tabular-nums">
                      <span className="font-black text-[#1C1917]">Total Booking Amount</span>
                      <span className="font-black text-[#1C1917]">
                        {formatINR(draftSummary.total)}
                      </span>
                    </div>

                    {/* Advance Paid */}
                    <div className="flex items-center justify-between gap-3 text-sm pt-0.5">
                      <span className="font-semibold text-[#4A3D28]">Advance Paid</span>
                      <div className="relative w-32">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#7C6D54]">
                          ₹
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={draft.advancePaid || ''}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              advancePaid: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          placeholder="0"
                          className="w-full h-8 pl-6 pr-2.5 rounded-lg bg-white border border-[#D8C398] text-right text-sm font-bold text-[#1C1917] tabular-nums focus:outline-none focus:border-[#B88B3E]"
                        />
                      </div>
                    </div>

                    {/* Balance Due */}
                    <div className="flex items-center justify-between pt-1.5">
                      <span className="text-sm font-black text-[#1C1917]">Balance Due</span>
                      <span className="px-3 py-1 rounded-lg bg-gradient-to-r from-[#E8CB88] to-[#D6B162] border border-[#B88B3E] text-sm font-black text-[#1C1917] tabular-nums shadow-sm">
                        {formatINR(draftSummary.balance)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer Action Bar */}
            <div className="px-5 sm:px-7 py-3.5 bg-[#F5EFE2] border-t border-[#DFCA9A] flex flex-wrap items-center justify-between gap-3 shrink-0">
              {/* Left: MARK COMPLETED Switch */}
              <button
                type="button"
                role="switch"
                aria-checked={draft.status === 'Completed'}
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    status: prev.status === 'Completed' ? 'Confirmed' : 'Completed',
                  }))
                }
                className="inline-flex items-center gap-3 group"
              >
                <span className="text-xs sm:text-sm font-black uppercase tracking-wide text-[#2C2418]">
                  MARK COMPLETED
                </span>
                <span
                  className={cn(
                    'w-12 h-6 rounded-full p-0.5 transition-colors flex items-center',
                    draft.status === 'Completed'
                      ? 'bg-[#22A85B] justify-end'
                      : 'bg-[#D2C4A8] justify-start'
                  )}
                >
                  <span className="w-5 h-5 rounded-full bg-white shadow flex items-center justify-center">
                    {draft.status === 'Completed' && (
                      <Check className="w-3 h-3 text-[#22A85B] stroke-[3]" />
                    )}
                  </span>
                </span>
              </button>

              {/* Right: DOWNLOAD PDF, SHARE TO WHATSAPP, CONFIRM & SAVE BOOKING */}
              <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 justify-end">
                <button
                  type="button"
                  onClick={() => handleDownloadPDF()}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-gradient-to-b from-[#ECD39B] to-[#CFA658] hover:brightness-105 text-[#23190A] font-extrabold text-xs tracking-wide border border-[#B58C3F] shadow-sm whitespace-nowrap transition-all"
                >
                  <Download className="w-4 h-4" />
                  <span>DOWNLOAD PDF</span>
                </button>

                <a
                  href={buildWhatsAppHref()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-gradient-to-b from-[#34C768] to-[#1FA14F] hover:brightness-105 text-white font-extrabold text-xs tracking-wide border border-[#17863F] shadow-sm whitespace-nowrap transition-all"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>SHARE TO WHATSAPP</span>
                </a>

                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleSaveBooking}
                  className="inline-flex items-center gap-1.5 h-10 px-5 rounded-xl bg-gradient-to-b from-[#DFC07D] via-[#C9A052] to-[#B08335] hover:brightness-105 active:translate-y-0.5 disabled:opacity-60 text-[#1F170A] font-black text-xs tracking-wide border border-[#9C7228] shadow-[0_4px_14px_rgba(176,131,53,0.35)] whitespace-nowrap transition-all"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isSaving ? 'SAVING...' : 'CONFIRM & SAVE BOOKING'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
