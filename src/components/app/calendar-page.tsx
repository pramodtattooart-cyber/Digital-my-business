'use client';

import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { Calendar } from '@/components/ui/calendar';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Calendar as CalendarIcon,
  Clock,
  User,
  Phone,
  MapPin,
  Upload,
  CheckCircle2,
  X,
  Image as ImageIcon,
  MessageCircle,
  Trash2,
  Edit3,
  FileText,
  Sparkles,
  RotateCcw,
  Loader2,
  Eye,
} from 'lucide-react';
import { format } from 'date-fns';
import { doc, setDoc, deleteDoc, collection, query, limit } from 'firebase/firestore';
import { useAppState } from '@/context/app-state-provider';
import { useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

type BookingStatus = 'Pending' | 'Confirmed' | 'Completed';

interface AdvancedBookingEntry {
  id: string;
  bookingCode: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  name: string;
  mobile: string;
  location: string;
  description: string;
  serviceType: string;
  images: string[];
  status: BookingStatus;
  createdAt: string;
  updatedAt: string;
}

const STORAGE_KEY = 'dmb_advanced_bookings_v1';
const MAX_IMAGES = 4;

const SERVICE_OPTIONS = [
  'Custom Design / Work',
  'Bridal / Event Booking',
  'Consultation',
  'Home Visit Service',
  'Appointment',
];

const QUICK_TIMES = [
  { label: '10:00 AM', value: '10:00' },
  { label: '12:00 PM', value: '12:00' },
  { label: '02:00 PM', value: '14:00' },
  { label: '04:00 PM', value: '16:00' },
  { label: '06:00 PM', value: '18:00' },
];

function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function dateToIso(date?: Date): string {
  if (!date || Number.isNaN(date.getTime())) return todayIsoDate();
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatTime12h(time24?: string): string {
  if (!time24 || !time24.includes(':')) return time24 || 'Not set';
  const [hStr, mStr] = time24.split(':');
  let h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10) || 0;
  if (Number.isNaN(h)) return time24;
  const suffix = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

function formatReadableDate(iso: string): string {
  if (!iso) return 'Not set';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return format(d, 'dd MMM yyyy');
  } catch {
    return iso;
  }
}

function createBookingCode(): string {
  const year = new Date().getFullYear();
  const num = Math.floor(1000 + Math.random() * 9000);
  return `#BK-${year}-${num}`;
}

function compressImage(file: File, maxDim = 760, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new window.Image();
      img.onerror = () => resolve(dataUrl);
      img.onload = () => {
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
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

function normalizeEntry(raw: any): AdvancedBookingEntry {
  const dateVal =
    typeof raw?.eventDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.eventDate)
      ? raw.eventDate
      : typeof raw?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.date)
        ? raw.date
        : raw?.date instanceof Date
          ? dateToIso(raw.date)
          : todayIsoDate();

  const images: string[] = [];
  if (Array.isArray(raw?.referenceImages)) {
    raw.referenceImages.forEach((u: any) => {
      if (typeof u === 'string' && u.trim() && !images.includes(u)) images.push(u);
    });
  }
  if (Array.isArray(raw?.images)) {
    raw.images.forEach((u: any) => {
      if (typeof u === 'string' && u.trim() && !images.includes(u)) images.push(u);
    });
  }
  if (typeof raw?.beforePhoto === 'string' && raw.beforePhoto.trim() && !images.includes(raw.beforePhoto)) {
    images.push(raw.beforePhoto);
  }
  if (typeof raw?.photo === 'string' && raw.photo.trim() && !images.includes(raw.photo)) {
    images.push(raw.photo);
  }

  const rawStatus = String(raw?.status || 'Confirmed').toLowerCase();
  const status: BookingStatus =
    rawStatus === 'completed' ? 'Completed' : rawStatus === 'pending' ? 'Pending' : 'Confirmed';

  return {
    id: String(raw?.id || `apt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`),
    bookingCode: String(raw?.bookingCode || createBookingCode()),
    date: dateVal,
    time: String(raw?.reportingTime || raw?.time || '10:00'),
    name: String(raw?.name || raw?.title || 'Guest'),
    mobile: String(raw?.phone || raw?.mobile || ''),
    location: String(raw?.venueAddress || raw?.location || ''),
    description: String(raw?.notes || raw?.description || ''),
    serviceType: String(raw?.serviceType || raw?.title || SERVICE_OPTIONS[0]),
    images: images.slice(0, MAX_IMAGES),
    status,
    createdAt: String(raw?.createdAt || new Date().toISOString()),
    updatedAt: String(raw?.updatedAt || new Date().toISOString()),
  };
}

export default function CalendarPage() {
  const { appointments, setAppointments, businessDetails, isGuestMode, currentUser } = useAppState();
  const { firestore, user, areServicesAvailable } = useFirebase();
  const { toast } = useToast();

  const effectiveUid = user?.uid || currentUser?.uid || null;
  const useCloud = Boolean(firestore && areServicesAvailable && effectiveUid && !isGuestMode);

  const cloudQuery = useMemoFirebase(() => {
    if (!useCloud || !firestore || !effectiveUid) return null;
    return query(collection(firestore, 'users', effectiveUid, 'bookings'), limit(150));
  }, [useCloud, firestore, effectiveUid]);

  const { data: cloudBookings } = useCollection(cloudQuery);

  const [localEntries, setLocalEntries] = useState<AdvancedBookingEntry[]>([]);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(() => new Date());
  const [listScope, setListScope] = useState<'all' | 'selected'>('selected');

  // Always-visible booking form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [bookingCode, setBookingCode] = useState<string>(() => createBookingCode());
  const [formDate, setFormDate] = useState<string>(() => todayIsoDate());
  const [formTime, setFormTime] = useState<string>('10:00');
  const [formName, setFormName] = useState<string>('');
  const [formMobile, setFormMobile] = useState<string>('');
  const [formLocation, setFormLocation] = useState<string>('');
  const [formDescription, setFormDescription] = useState<string>('');
  const [formServiceType, setFormServiceType] = useState<string>(SERVICE_OPTIONS[0]);
  const [formStatus, setFormStatus] = useState<BookingStatus>('Confirmed');
  const [formImages, setFormImages] = useState<string[]>([]);

  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const formTopRef = useRef<HTMLDivElement | null>(null);

  const [liveShopBookings, setLiveShopBookings] = useState<AdvancedBookingEntry[]>([]);
  const syncedLiveIdsRef = useRef<Set<string>>(new Set());

  // Load saved local bookings on mount
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const normalized = parsed.map(normalizeEntry);
          setLocalEntries(normalized);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Real-time sync of customer bookings submitted on the public Live Shop website
  useEffect(() => {
    const syncVendorId = effectiveUid || 'demo-vendor';
    let active = true;

    const pullLiveBookings = async () => {
      try {
        const res = await fetch(
          `/api/shop/events?vendorId=${encodeURIComponent(syncVendorId)}`,
          { cache: 'no-store' }
        );
        if (!res.ok) return;
        const data = await res.json();
        if (!active || !data?.ok || !Array.isArray(data.bookings)) return;

        const mapped: AdvancedBookingEntry[] = data.bookings.map((b: any) =>
          normalizeEntry({
            id: b.id,
            bookingCode: b.bookingCode,
            date: b.date,
            time: b.time,
            name: b.name,
            mobile: b.mobile,
            location: b.location,
            description: b.description || (b.email ? `Email: ${b.email}` : ''),
            serviceType: b.serviceType || SERVICE_OPTIONS[0],
            images: Array.isArray(b.referenceImages) ? b.referenceImages : [],
            status: b.status || 'Pending',
            createdAt: b.createdAt,
            updatedAt: b.updatedAt,
          })
        );
        setLiveShopBookings(mapped);

        // Permanently persist new live-shop bookings into authenticated vendor Firestore
        if (useCloud && firestore && effectiveUid) {
          for (const entry of mapped) {
            if (syncedLiveIdsRef.current.has(entry.id)) continue;
            syncedLiveIdsRef.current.add(entry.id);
            setDoc(
              doc(firestore, 'users', effectiveUid, 'bookings', entry.id),
              {
                id: entry.id,
                bookingCode: entry.bookingCode,
                name: entry.name.slice(0, 200),
                phone: entry.mobile.slice(0, 40),
                title: entry.serviceType.slice(0, 200),
                eventDate: entry.date,
                reportingTime: entry.time,
                venueAddress: entry.location.slice(0, 400),
                notes: entry.description.slice(0, 3900),
                beforePhoto: entry.images[0] || null,
                referenceImages: entry.images,
                status: entry.status,
                source: 'live-shop',
                createdAt: entry.createdAt,
                updatedAt: entry.updatedAt,
              },
              { merge: true }
            ).catch(() => {
              syncedLiveIdsRef.current.delete(entry.id);
            });
          }
        }
      } catch {
        // non-blocking background sync
      }
    };

    void pullLiveBookings();
    const interval = window.setInterval(() => {
      void pullLiveBookings();
    }, 15_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [effectiveUid, useCloud, firestore]);

  const persistLocal = useCallback(
    (next: AdvancedBookingEntry[]) => {
      setLocalEntries(next);
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore quota errors
      }
      setAppointments(
        next.map((e) => ({
          id: e.id,
          title: e.name,
          date: new Date(`${e.date}T00:00:00`),
          time: e.time,
          notes: e.description,
          mobile: e.mobile,
          location: e.location,
          photo: e.images[0] || '',
          images: e.images,
          serviceType: e.serviceType,
          status: e.status,
        }))
      );
    },
    [setAppointments]
  );

  // Combine cloud + local + in-memory app state bookings cleanly
  const allEntries = useMemo<AdvancedBookingEntry[]>(() => {
    const map = new Map<string, AdvancedBookingEntry>();
    if (Array.isArray(appointments)) {
      appointments.forEach((a) => {
        const entry = normalizeEntry(a);
        map.set(entry.id, entry);
      });
    }
    localEntries.forEach((e) => map.set(e.id, e));
    liveShopBookings.forEach((e) => {
      if (!map.has(e.id)) map.set(e.id, e);
    });
    if (useCloud && Array.isArray(cloudBookings)) {
      cloudBookings.forEach((b) => {
        const entry = normalizeEntry(b);
        map.set(entry.id, entry);
      });
    }
    return Array.from(map.values()).sort((a, b) => {
      const dateCmp = b.date.localeCompare(a.date);
      if (dateCmp !== 0) return dateCmp;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [appointments, localEntries, liveShopBookings, useCloud, cloudBookings]);

  const selectedIso = useMemo(() => dateToIso(selectedDate), [selectedDate]);

  const visibleEntries = useMemo(() => {
    if (listScope === 'all') return allEntries;
    return allEntries.filter((e) => e.date === selectedIso);
  }, [allEntries, listScope, selectedIso]);

  const handleCalendarPick = (nextDate: Date | undefined) => {
    setSelectedDate(nextDate);
    if (nextDate) {
      setFormDate(dateToIso(nextDate));
    }
  };

  const handleDateInputChange = (val: string) => {
    setFormDate(val);
    if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
      const parsed = new Date(`${val}T00:00:00`);
      if (!Number.isNaN(parsed.getTime())) {
        setSelectedDate(parsed);
      }
    }
  };

  const resetForm = (keepDate = true) => {
    setEditingId(null);
    setBookingCode(createBookingCode());
    if (!keepDate) {
      const t = todayIsoDate();
      setFormDate(t);
      setSelectedDate(new Date());
    }
    setFormTime('10:00');
    setFormName('');
    setFormMobile('');
    setFormLocation('');
    setFormDescription('');
    setFormServiceType(SERVICE_OPTIONS[0]);
    setFormStatus('Confirmed');
    setFormImages([]);
  };

  const loadForEdit = (entry: AdvancedBookingEntry) => {
    setEditingId(entry.id);
    setBookingCode(entry.bookingCode);
    setFormDate(entry.date);
    setFormTime(entry.time || '10:00');
    setFormName(entry.name);
    setFormMobile(entry.mobile);
    setFormLocation(entry.location);
    setFormDescription(entry.description);
    setFormServiceType(entry.serviceType || SERVICE_OPTIONS[0]);
    setFormStatus(entry.status);
    setFormImages(entry.images || []);
    const parsed = new Date(`${entry.date}T00:00:00`);
    if (!Number.isNaN(parsed.getTime())) setSelectedDate(parsed);
    formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleImageFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const remainingSlots = MAX_IMAGES - formImages.length;
    if (remainingSlots <= 0) {
      toast({
        variant: 'destructive',
        title: `Maximum ${MAX_IMAGES} images allowed`,
        description: 'Pehle koi purani image hatayein, phir nayi upload karein.',
      });
      return;
    }

    const toProcess = files.slice(0, remainingSlots);
    setIsUploadingImages(true);
    try {
      const compressedList = await Promise.all(toProcess.map((file) => compressImage(file)));
      setFormImages((prev) => [...prev, ...compressedList].slice(0, MAX_IMAGES));
      toast({
        title: `${compressedList.length} Image${compressedList.length > 1 ? 's' : ''} Added`,
        description: 'Reference photo booking ke saath attach ho gayi hai.',
      });
    } catch {
      toast({
        variant: 'destructive',
        title: 'Image upload failed',
        description: 'Please valid JPG/PNG image select karein.',
      });
    } finally {
      setIsUploadingImages(false);
    }
  };

  const removeFormImage = (idx: number) => {
    setFormImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveBooking = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formDate) {
      toast({ variant: 'destructive', title: 'Date Required', description: 'Please booking date select karein.' });
      return;
    }
    if (!formName.trim()) {
      toast({ variant: 'destructive', title: 'Name Required', description: 'Please apna poora naam dalein.' });
      return;
    }
    if (!formMobile.trim()) {
      toast({ variant: 'destructive', title: 'Mobile Number Required', description: 'Please mobile number dalein.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const id = editingId || `apt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    const entry: AdvancedBookingEntry = {
      id,
      bookingCode: bookingCode || createBookingCode(),
      date: formDate,
      time: formTime || '10:00',
      name: formName.trim(),
      mobile: formMobile.trim(),
      location: formLocation.trim(),
      description: formDescription.trim(),
      serviceType: formServiceType || SERVICE_OPTIONS[0],
      images: formImages,
      status: formStatus,
      createdAt: editingId
        ? allEntries.find((x) => x.id === editingId)?.createdAt || nowIso
        : nowIso,
      updatedAt: nowIso,
    };

    setIsSaving(true);
    try {
      // Save locally first so booking is never lost
      const exists = localEntries.some((item) => item.id === entry.id);
      const nextLocal = exists
        ? localEntries.map((item) => (item.id === entry.id ? entry : item))
        : [entry, ...localEntries];
      persistLocal(nextLocal);

      // Sync to Firestore bookings subcollection when logged in
      if (useCloud && firestore && effectiveUid) {
        const cloudPayload = {
          id: entry.id,
          bookingCode: entry.bookingCode,
          name: entry.name.slice(0, 200),
          phone: entry.mobile.slice(0, 40),
          title: entry.serviceType.slice(0, 200),
          eventDate: entry.date,
          reportingTime: entry.time,
          venueAddress: entry.location.slice(0, 400),
          notes: entry.description.slice(0, 3900),
          beforePhoto: entry.images[0] || null,
          referenceImages: entry.images,
          status: entry.status,
          createdAt: entry.createdAt,
          updatedAt: entry.updatedAt,
        };
        await setDoc(doc(firestore, 'users', effectiveUid, 'bookings', entry.id), cloudPayload, {
          merge: true,
        });
      }

      setListScope('selected');
      const parsed = new Date(`${entry.date}T00:00:00`);
      if (!Number.isNaN(parsed.getTime())) setSelectedDate(parsed);

      toast({
        title: editingId ? 'Booking Updated ✓' : 'Booking Confirmed & Saved ✓',
        description: `${entry.name} · ${formatReadableDate(entry.date)} at ${formatTime12h(entry.time)}`,
      });
      resetForm(true);
    } catch (err) {
      console.error('Save booking error:', err);
      toast({
        variant: 'destructive',
        title: 'Cloud Sync Warning',
        description: 'Booking is saved on this device. Please check your internet connection.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteBooking = async (entry: AdvancedBookingEntry) => {
    const nextLocal = localEntries.filter((x) => x.id !== entry.id);
    persistLocal(nextLocal);
    if (editingId === entry.id) resetForm(true);
    try {
      if (useCloud && firestore && effectiveUid) {
        await deleteDoc(doc(firestore, 'users', effectiveUid, 'bookings', entry.id));
      }
      toast({ title: 'Booking Deleted', description: `${entry.name} ki booking hata di gayi.` });
    } catch (err) {
      console.error('Delete booking error:', err);
    }
  };

  const handleCycleStatus = async (entry: AdvancedBookingEntry) => {
    const nextStatus: BookingStatus =
      entry.status === 'Pending'
        ? 'Confirmed'
        : entry.status === 'Confirmed'
          ? 'Completed'
          : 'Pending';
    const updated: AdvancedBookingEntry = {
      ...entry,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    };
    const exists = localEntries.some((x) => x.id === entry.id);
    persistLocal(
      exists
        ? localEntries.map((x) => (x.id === entry.id ? updated : x))
        : [updated, ...localEntries]
    );
    try {
      const syncVendorId = effectiveUid || 'demo-vendor';
      fetch('/api/shop/events', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vendorId: syncVendorId,
          bookingId: entry.id,
          status: nextStatus,
        }),
      }).catch(() => {});
      setLiveShopBookings((prev) =>
        prev.map((x) => (x.id === entry.id ? updated : x))
      );
      if (useCloud && firestore && effectiveUid) {
        await setDoc(
          doc(firestore, 'users', effectiveUid, 'bookings', entry.id),
          { status: nextStatus, updatedAt: updated.updatedAt },
          { merge: true }
        );
      }
    } catch (err) {
      console.error('Update status error:', err);
    }
  };

  const buildWhatsAppUrl = (entry: {
    bookingCode: string;
    date: string;
    time: string;
    name: string;
    mobile: string;
    location: string;
    description: string;
    serviceType: string;
    imagesCount: number;
  }) => {
    const bizName = businessDetails?.name || 'Booking Inquiry';
    const lines = [
      `*${bizName} — New Booking Request*`,
      `ID: ${entry.bookingCode}`,
      `Date: ${formatReadableDate(entry.date)}`,
      `Time: ${formatTime12h(entry.time)}`,
      entry.name ? `Name: ${entry.name}` : '',
      entry.mobile ? `Mobile: ${entry.mobile}` : '',
      entry.serviceType ? `Service: ${entry.serviceType}` : '',
      entry.location ? `Location: ${entry.location}` : '',
      entry.description ? `\nKya banana hai / Details:\n${entry.description}` : '',
      entry.imagesCount > 0 ? `\nReference Images Attached: ${entry.imagesCount}` : '',
    ].filter(Boolean);

    const targetRaw = String(
      businessDetails?.onlineRadar?.whatsappNumber ||
        businessDetails?.socialLinks?.whatsapp ||
        businessDetails?.phone ||
        entry.mobile ||
        ''
    );
    const digits = targetRaw.replace(/\D/g, '');
    const waPhone = digits.length === 10 ? `91${digits}` : digits;
    const text = encodeURIComponent(lines.join('\n'));
    return waPhone ? `https://wa.me/${waPhone}?text=${text}` : `https://wa.me/?text=${text}`;
  };

  return (
    <div className="min-h-full w-full bg-gradient-to-br from-slate-50 via-blue-50/40 to-amber-50/30 dark:from-[#0d1117] dark:via-[#111827] dark:to-[#0d1117] p-3 sm:p-6 lg:p-8 text-left">
      <div className="max-w-[1440px] mx-auto space-y-6">
        {/* TOP HEADER */}
        <div
          ref={formTopRef}
          className="rounded-3xl bg-gradient-to-r from-[#0F172A] via-[#1E3A8A] to-[#0F172A] text-white p-5 sm:p-6 border-2 border-blue-400/50 border-b-[6px] border-b-blue-950 shadow-xl flex flex-wrap items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shadow-lg shrink-0">
              <CalendarIcon className="w-6 h-6 stroke-[2.6]" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-black uppercase tracking-tight leading-tight truncate">
                Advanced Booking &amp; Appointment Form
              </h1>
              <p className="text-xs sm:text-sm font-bold text-sky-100/90 mt-0.5">
                Date, Time, Name, Mobile, Location, Details aur Reference Photo seedha yahan bharein
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Badge className="bg-amber-400 text-slate-950 hover:bg-amber-400 border border-amber-200 font-black uppercase text-xs px-3 py-1.5 rounded-xl">
              {allEntries.length} Total Bookings
            </Badge>
            {editingId && (
              <Button
                type="button"
                variant="outline"
                onClick={() => resetForm(true)}
                className="h-9 bg-white/10 hover:bg-white/20 text-white border-white/30 font-black uppercase text-xs rounded-xl"
              >
                <RotateCcw className="w-3.5 h-3.5 mr-1.5" /> New Booking
              </Button>
            )}
          </div>
        </div>

        {/* MAIN 2-COLUMN LAYOUT: FORM ALWAYS VISIBLE IN FRONT + CALENDAR & BOOKINGS LIST */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* LEFT / MAIN (7 COLS): ALWAYS-VISIBLE ADVANCED BOOKING FORM */}
          <Card className="xl:col-span-7 bg-white dark:bg-[#161b22] border-[3px] border-slate-900 dark:border-blue-500/50 border-b-[8px] rounded-[28px] shadow-2xl overflow-hidden">
            <div className="px-5 sm:px-6 py-4 bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-300 text-slate-950 border-b-[3px] border-slate-900 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-5 h-5 shrink-0" />
                <h2 className="text-base sm:text-lg font-black uppercase tracking-tight">
                  {editingId ? `Edit Booking · ${bookingCode}` : 'Book Now · Fill Details Below'}
                </h2>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-slate-950 text-amber-300 text-[11px] font-black uppercase">
                {bookingCode}
              </span>
            </div>

            <form onSubmit={handleSaveBooking} className="p-5 sm:p-6 space-y-5">
              {/* 1. DATE & TIME */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="booking-date"
                    className="flex items-center gap-1.5 text-xs sm:text-sm font-black uppercase text-slate-800 dark:text-slate-100"
                  >
                    <CalendarIcon className="w-4 h-4 text-blue-600" />
                    Date (तारीख़) *
                  </Label>
                  <Input
                    id="booking-date"
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => handleDateInputChange(e.target.value)}
                    className="h-12 border-2 border-slate-900/80 dark:border-white/25 rounded-xl text-sm sm:text-base font-black bg-slate-50 dark:bg-black/40"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="booking-time"
                    className="flex items-center gap-1.5 text-xs sm:text-sm font-black uppercase text-slate-800 dark:text-slate-100"
                  >
                    <Clock className="w-4 h-4 text-emerald-600" />
                    Time (समय) *
                  </Label>
                  <Input
                    id="booking-time"
                    type="time"
                    required
                    value={formTime}
                    onChange={(e) => setFormTime(e.target.value)}
                    className="h-12 border-2 border-slate-900/80 dark:border-white/25 rounded-xl text-sm sm:text-base font-black bg-slate-50 dark:bg-black/40"
                  />
                </div>
              </div>

              {/* QUICK TIME SLOT CHIPS */}
              <div className="flex flex-wrap items-center gap-2 -mt-2">
                <span className="text-[11px] font-black uppercase text-slate-500">Quick Time:</span>
                {QUICK_TIMES.map((slot) => (
                  <button
                    key={slot.value}
                    type="button"
                    onClick={() => setFormTime(slot.value)}
                    className={cn(
                      'px-3 py-1.5 rounded-xl text-xs font-black border-2 transition-all cursor-pointer',
                      formTime === slot.value
                        ? 'bg-gradient-to-r from-sky-400 via-sky-300 to-pink-300 text-slate-950 border-sky-600 shadow-sm'
                        : 'bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-white/15 hover:border-sky-400'
                    )}
                  >
                    {slot.label}
                  </button>
                ))}
              </div>

              {/* 2. NAME & MOBILE NUMBER */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="booking-name"
                    className="flex items-center gap-1.5 text-xs sm:text-sm font-black uppercase text-slate-800 dark:text-slate-100"
                  >
                    <User className="w-4 h-4 text-indigo-600" />
                    Full Name (नाम) *
                  </Label>
                  <Input
                    id="booking-name"
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="Apna poora naam likhein"
                    className="h-12 border-2 border-slate-900/80 dark:border-white/25 rounded-xl text-sm sm:text-base font-bold bg-slate-50 dark:bg-black/40"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="booking-mobile"
                    className="flex items-center gap-1.5 text-xs sm:text-sm font-black uppercase text-slate-800 dark:text-slate-100"
                  >
                    <Phone className="w-4 h-4 text-rose-600" />
                    Mobile Number (मोबाइल नंबर) *
                  </Label>
                  <Input
                    id="booking-mobile"
                    type="tel"
                    required
                    value={formMobile}
                    onChange={(e) => setFormMobile(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="h-12 border-2 border-slate-900/80 dark:border-white/25 rounded-xl text-sm sm:text-base font-bold tracking-wide bg-slate-50 dark:bg-black/40"
                  />
                </div>
              </div>

              {/* 3. LOCATION / ADDRESS */}
              <div className="space-y-1.5">
                <Label
                  htmlFor="booking-location"
                  className="flex items-center gap-1.5 text-xs sm:text-sm font-black uppercase text-slate-800 dark:text-slate-100"
                >
                  <MapPin className="w-4 h-4 text-red-600" />
                  Location / Address (लोकेशन / पता)
                </Label>
                <Input
                  id="booking-location"
                  type="text"
                  value={formLocation}
                  onChange={(e) => setFormLocation(e.target.value)}
                  placeholder="House/Shop No., Area, Landmark, City"
                  className="h-12 border-2 border-slate-900/80 dark:border-white/25 rounded-xl text-sm sm:text-base font-bold bg-slate-50 dark:bg-black/40"
                />
              </div>

              {/* 4. DESCRIPTION — WHAT TO MAKE / REQUIREMENTS */}
              <div className="space-y-1.5">
                <Label
                  htmlFor="booking-description"
                  className="flex items-center gap-1.5 text-xs sm:text-sm font-black uppercase text-slate-800 dark:text-slate-100"
                >
                  <FileText className="w-4 h-4 text-amber-600" />
                  Description — Kya Banana Hai (डिस्क्रिप्शन)
                </Label>
                <Textarea
                  id="booking-description"
                  rows={4}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Detail mein likhein aapko kya banwana hai — design style, size, colour, event type, special instructions..."
                  className="min-h-[110px] border-2 border-slate-900/80 dark:border-white/25 rounded-2xl text-sm sm:text-base font-semibold bg-slate-50 dark:bg-black/40 p-3.5"
                />
              </div>

              {/* 5. IMAGE UPLOAD BOX (MULTIPLE REFERENCE IMAGES) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <Label className="flex items-center gap-1.5 text-xs sm:text-sm font-black uppercase text-slate-800 dark:text-slate-100">
                    <ImageIcon className="w-4 h-4 text-purple-600" />
                    Upload Reference Image (इमेज अपलोड करें)
                  </Label>
                  <span className="text-xs font-black text-slate-500">
                    {formImages.length}/{MAX_IMAGES} Photos
                  </span>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleImageFilesSelected}
                  className="hidden"
                />

                <button
                  type="button"
                  disabled={isUploadingImages || formImages.length >= MAX_IMAGES}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full p-5 sm:p-6 rounded-2xl border-[3px] border-dashed border-sky-400/80 bg-gradient-to-br from-sky-50/90 via-white to-pink-50/90 hover:from-sky-100/80 hover:to-pink-100/80 dark:from-sky-950/30 dark:via-slate-900/40 dark:to-pink-950/30 transition-all flex flex-col items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-400 via-sky-300 to-pink-300 text-slate-950 border border-sky-500/40 flex items-center justify-center shadow-md">
                    {isUploadingImages ? (
                      <Loader2 className="w-6 h-6 animate-spin" />
                    ) : (
                      <Upload className="w-6 h-6" />
                    )}
                  </div>
                  <p className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                    {formImages.length >= MAX_IMAGES
                      ? `Maximum ${MAX_IMAGES} Images Uploaded`
                      : 'Click Here to Upload Image / Photo'}
                  </p>
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Apne hisaab se reference photo upload karein ki aapko kya banwana hai (JPG, PNG · Max {MAX_IMAGES} photos)
                  </p>
                </button>

                {formImages.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                    {formImages.map((imgSrc, idx) => (
                      <div
                        key={idx}
                        className="relative aspect-square rounded-2xl overflow-hidden border-2 border-slate-900 dark:border-white/25 bg-slate-100 group shadow"
                      >
                        <img
                          src={imgSrc}
                          alt={`Reference ${idx + 1}`}
                          onClick={() => setPreviewImage(imgSrc)}
                          className="w-full h-full object-cover cursor-pointer group-hover:scale-105 transition-transform"
                        />
                        <button
                          type="button"
                          onClick={() => setPreviewImage(imgSrc)}
                          aria-label="Preview image"
                          className="absolute bottom-1.5 left-1.5 w-7 h-7 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-blue-600"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeFormImage(idx)}
                          aria-label="Remove image"
                          className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/75 text-white flex items-center justify-center hover:bg-rose-600"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 6. SERVICE TYPE & STATUS */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="booking-service"
                    className="text-xs font-black uppercase text-slate-700 dark:text-slate-200"
                  >
                    Booking Type
                  </Label>
                  <select
                    id="booking-service"
                    value={formServiceType}
                    onChange={(e) => setFormServiceType(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border-2 border-slate-900/80 dark:border-white/25 bg-slate-50 dark:bg-black/40 text-sm font-bold text-slate-900 dark:text-white"
                  >
                    {SERVICE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="booking-status"
                    className="text-xs font-black uppercase text-slate-700 dark:text-slate-200"
                  >
                    Status
                  </Label>
                  <select
                    id="booking-status"
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as BookingStatus)}
                    className="w-full h-11 px-3 rounded-xl border-2 border-slate-900/80 dark:border-white/25 bg-slate-50 dark:bg-black/40 text-sm font-bold text-slate-900 dark:text-white"
                  >
                    <option value="Confirmed">Confirmed</option>
                    <option value="Pending">Pending</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
              </div>

              {/* ACTION BUTTONS */}
              <div className="pt-3 border-t-2 border-slate-200 dark:border-white/10 flex flex-wrap items-center gap-3">
                <Button
                  type="submit"
                  disabled={isSaving}
                  className="flex-1 min-w-[200px] h-13 bg-gradient-to-r from-sky-400 via-sky-300 to-pink-300 hover:from-sky-300 hover:via-pink-200 hover:to-pink-400 text-slate-950 font-black uppercase text-sm rounded-2xl border-2 border-sky-600 border-b-[5px] border-b-pink-500 shadow-[0_8px_22px_rgba(56,189,248,0.38),0_4px_14px_rgba(244,114,182,0.32)] active:translate-y-0.5 transition-all cursor-pointer"
                >
                  {isSaving ? (
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-5 h-5 mr-2" />
                  )}
                  {isSaving
                    ? 'Saving Booking...'
                    : editingId
                      ? 'Update Booking'
                      : 'Confirm & Save Booking'}
                </Button>

                <a
                  href={buildWhatsAppUrl({
                    bookingCode,
                    date: formDate,
                    time: formTime,
                    name: formName,
                    mobile: formMobile,
                    location: formLocation,
                    description: formDescription,
                    serviceType: formServiceType,
                    imagesCount: formImages.length,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 h-13 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black uppercase text-xs sm:text-sm border-2 border-emerald-900 border-b-[5px] shadow-lg"
                >
                  <MessageCircle className="w-5 h-5" />
                  WhatsApp
                </a>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => resetForm(true)}
                  className="h-13 px-4 rounded-2xl border-2 border-slate-400 dark:border-white/20 font-black uppercase text-xs"
                >
                  <RotateCcw className="w-4 h-4 mr-1.5" /> Clear
                </Button>
              </div>
            </form>
          </Card>

          {/* RIGHT (5 COLS): INTERACTIVE CALENDAR + SAVED BOOKINGS LIST */}
          <div className="xl:col-span-5 space-y-6">
            <Card className="bg-white dark:bg-[#161b22] border-[3px] border-slate-900 dark:border-white/20 border-b-[8px] rounded-[28px] p-4 shadow-xl flex flex-col items-center">
              <div className="w-full flex items-center justify-between px-2 pb-2 mb-2 border-b border-slate-200 dark:border-white/10">
                <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  Pick Date on Calendar
                </span>
                <span className="text-xs font-black text-blue-600 dark:text-sky-400">
                  {formatReadableDate(selectedIso)}
                </span>
              </div>
              <Calendar
                mode="single"
                selected={selectedDate}
                onSelect={handleCalendarPick}
                className="bg-transparent"
              />
            </Card>

            <Card className="bg-white dark:bg-[#161b22] border-[3px] border-slate-900 dark:border-white/20 border-b-[8px] rounded-[28px] overflow-hidden shadow-xl">
              <div className="px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm sm:text-base font-black uppercase tracking-tight">
                    {listScope === 'selected'
                      ? `Bookings · ${formatReadableDate(selectedIso)}`
                      : 'All Bookings'}
                  </h3>
                  <p className="text-[11px] font-bold text-slate-300">
                    {visibleEntries.length} booking{visibleEntries.length === 1 ? '' : 's'}
                  </p>
                </div>
                <div className="inline-flex rounded-xl bg-white/10 p-1">
                  <button
                    type="button"
                    onClick={() => setListScope('selected')}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-[11px] font-black uppercase cursor-pointer',
                      listScope === 'selected' ? 'bg-amber-400 text-slate-950' : 'text-white/80'
                    )}
                  >
                    This Date
                  </button>
                  <button
                    type="button"
                    onClick={() => setListScope('all')}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-[11px] font-black uppercase cursor-pointer',
                      listScope === 'all' ? 'bg-amber-400 text-slate-950' : 'text-white/80'
                    )}
                  >
                    All
                  </button>
                </div>
              </div>

              <div className="p-4 space-y-3 max-h-[540px] overflow-y-auto">
                {visibleEntries.length === 0 ? (
                  <div className="py-10 text-center space-y-2 border-2 border-dashed border-slate-200 dark:border-white/10 rounded-2xl">
                    <Clock className="w-10 h-10 text-slate-300 mx-auto" />
                    <p className="text-sm font-black text-slate-600 dark:text-slate-300">
                      Is date par koi booking nahi hai
                    </p>
                    <p className="text-xs text-slate-500">
                      Saamne diye form ko bharkar nayi booking save karein.
                    </p>
                  </div>
                ) : (
                  visibleEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border-2 border-slate-200 dark:border-white/15 hover:border-blue-500 transition-all space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
                              {entry.name}
                            </h4>
                            <span className="text-[10px] font-black text-slate-500">
                              {entry.bookingCode}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold text-slate-600 dark:text-slate-300 mt-1">
                            <span className="inline-flex items-center gap-1">
                              <CalendarIcon className="w-3.5 h-3.5 text-blue-600" />
                              {formatReadableDate(entry.date)}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-emerald-600" />
                              {formatTime12h(entry.time)}
                            </span>
                            {entry.mobile && (
                              <span className="inline-flex items-center gap-1">
                                <Phone className="w-3.5 h-3.5 text-rose-500" />
                                {entry.mobile}
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => void handleCycleStatus(entry)}
                          title="Click to change status"
                          className={cn(
                            'px-2.5 py-1 rounded-full text-[10px] font-black uppercase border cursor-pointer shrink-0',
                            entry.status === 'Completed'
                              ? 'bg-emerald-600 text-white border-emerald-700'
                              : entry.status === 'Confirmed'
                                ? 'bg-blue-600 text-white border-blue-700'
                                : 'bg-amber-400 text-slate-950 border-amber-600'
                          )}
                        >
                          {entry.status}
                        </button>
                      </div>

                      {entry.location && (
                        <p className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-start gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-red-500 shrink-0 mt-0.5" />
                          <span>{entry.location}</span>
                        </p>
                      )}

                      {entry.description && (
                        <p className="text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-black/30 p-2.5 rounded-xl border border-slate-200 dark:border-white/10 whitespace-pre-line">
                          {entry.description}
                        </p>
                      )}

                      {entry.images.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {entry.images.map((src, i) => (
                            <img
                              key={i}
                              src={src}
                              alt={`${entry.name} ref ${i + 1}`}
                              onClick={() => setPreviewImage(src)}
                              className="w-16 h-16 rounded-xl object-cover border-2 border-slate-300 dark:border-white/20 cursor-pointer hover:scale-105 transition-transform"
                            />
                          ))}
                        </div>
                      )}

                      <div className="pt-2 border-t border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => loadForEdit(entry)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-white/10 hover:bg-blue-50 border border-slate-300 dark:border-white/20 text-[11px] font-black text-slate-800 dark:text-white cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-blue-600" /> Edit
                        </button>
                        <a
                          href={buildWhatsAppUrl({
                            bookingCode: entry.bookingCode,
                            date: entry.date,
                            time: entry.time,
                            name: entry.name,
                            mobile: entry.mobile,
                            location: entry.location,
                            description: entry.description,
                            serviceType: entry.serviceType,
                            imagesCount: entry.images.length,
                          })}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black"
                        >
                          <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                        </a>
                        <button
                          type="button"
                          onClick={() => void handleDeleteBooking(entry)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-white/10 hover:bg-rose-50 border border-slate-300 dark:border-white/20 text-[11px] font-black text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Delete
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>
        </div>
      </div>

      {/* FULL-SIZE REFERENCE IMAGE LIGHTBOX */}
      <Dialog open={Boolean(previewImage)} onOpenChange={(open) => !open && setPreviewImage(null)}>
        <DialogContent className="max-w-3xl bg-[#0d1117] border-2 border-amber-400 text-white rounded-3xl p-4">
          <DialogHeader>
            <DialogTitle className="text-base font-black uppercase">Reference Image Preview</DialogTitle>
            <DialogDescription className="text-xs text-gray-400">
              Booking ke saath upload ki gayi image
            </DialogDescription>
          </DialogHeader>
          {previewImage && (
            <div className="rounded-2xl overflow-hidden bg-black flex items-center justify-center max-h-[70vh]">
              <img
                src={previewImage}
                alt="Booking reference preview"
                className="max-w-full max-h-[70vh] object-contain"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}