'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  Download,
  Edit3,
  Palette,
  PenTool,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Share2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { BRAND_NAME } from '@/lib/brand-logo';

export type ProInvoiceItem = {
  id: string;
  desc: string;
  extraDesc?: string;
  qty: number;
  rate: number;
  hsn?: string;
  sku?: string;
  size?: string;
  unit?: string;
  discPct?: number;
  taxPct?: number;
};

export type ProInvoiceBill = {
  id: string;
  billNo: string;
  date: string;
  hub: string;
  clientName: string;
  phone: string;
  address: string;
  items: ProInvoiceItem[];
  discMode: 'flat' | 'pct';
  discVal: number;
  travelCharge: number;
  packingCharge: number;
  gstPct: number;
  advance: number;
  artistName?: string;
  termsNote?: string;
  notesTitle?: string;
  statusOverride?: 'AUTO' | 'PAID' | 'PARTIAL' | 'UNPAID';
  upiId?: string;
  showQr?: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ProDesignerConfig = {
  template: string;
  border: string;
  borderW: number;
  radius: number;
  borderCol: string;
  primaryCol: string;
  accentCol: string;
  paperCol: string;
  texture: string;
  font: string;
  titleSize: number;
  bodySize: number;
  foilHeader: boolean;
  showBanner: boolean;
  showLogo: boolean;
  wmText: string;
  wmOp: number;
  showStatusStamp: boolean;
  showTerms: boolean;
  showArtist: boolean;
  showSignature: boolean;
  showStamp: boolean;
  showQr: boolean;
  notesTitle: string;
  tagline: string;
  cols: {
    sr: boolean;
    hsn: boolean;
    sku: boolean;
    size: boolean;
    unit: boolean;
    discPct: boolean;
    taxPct: boolean;
    extraDesc: boolean;
  };
  labels: {
    desc: string;
    qty: string;
    rate: string;
    total: string;
    sub: string;
    disc: string;
    travel: string;
    packing: string;
    grand: string;
    adv: string;
    bal: string;
  };
  logoData?: string;
  stampData?: string;
  sigData?: string;
};

const DESIGNER_STORAGE_KEY = 'dmb_pro_invoice_designer_v1';

export const PRO_TEMPLATES = [
  { id: 'dmb-tpl-ivory-gold', name: '1. Ivory Gold Luxury' },
  { id: 'dmb-tpl-midnight', name: '2. Midnight Noir' },
  { id: 'dmb-tpl-emerald', name: '3. Royal Emerald' },
  { id: 'dmb-tpl-rosegold', name: '4. Rose Gold Minimal' },
  { id: 'dmb-tpl-modern-split', name: '5. Modern Split' },
  { id: 'dmb-tpl-classic-legal', name: '6. Classic Legal' },
  { id: 'dmb-tpl-brutalist', name: '7. Bold Brutalist' },
  { id: 'dmb-tpl-corporate', name: '8. Corporate Blue' },
  { id: 'dmb-tpl-artistic', name: '9. Artistic Studio' },
  { id: 'dmb-tpl-thermal', name: '10. Compact Thermal' },
];

export const PRO_BORDERS = [
  { id: 'dmb-bdr-none', name: '1. None' },
  { id: 'dmb-bdr-solid', name: '2. Clean Solid' },
  { id: 'dmb-bdr-double', name: '3. Double Line' },
  { id: 'dmb-bdr-gold-frame', name: '4. Gold Frame' },
  { id: 'dmb-bdr-corners', name: '5. Corner Ornaments' },
  { id: 'dmb-bdr-dashed', name: '6. Dashed Modern' },
  { id: 'dmb-bdr-dotted', name: '7. Dotted Vintage' },
  { id: 'dmb-bdr-accent-left', name: '8. Thick Accent Left' },
  { id: 'dmb-bdr-3d', name: '9. 3D Shadow Box' },
  { id: 'dmb-bdr-glow', name: '10. Royal Scallop/Glow' },
];

export const PRO_COLORS = [
  { n: 'Ivory Gold', p: '#1e242b', a: '#b8913a', bg: '#fbf9f3' },
  { n: 'Sky Pink Gold', p: '#0284c7', a: '#db2777', bg: '#fdf2f8' },
  { n: 'Emerald Gold', p: '#064e3b', a: '#d4af37', bg: '#f0fdf4' },
  { n: 'Rose Gold', p: '#4c0519', a: '#c08484', bg: '#fff1f2' },
  { n: 'Midnight Gold', p: '#f8fafc', a: '#f59e0b', bg: '#0f172a' },
  { n: 'Ocean Blue', p: '#0c4a6e', a: '#0284c7', bg: '#f0f9ff' },
  { n: 'Crimson Velvet', p: '#7f1d1d', a: '#dc2626', bg: '#fef2f2' },
  { n: 'Royal Purple', p: '#3b0764', a: '#9333ea', bg: '#faf5ff' },
  { n: 'Slate Minimal', p: '#0f172a', a: '#475569', bg: '#f8fafc' },
  { n: 'Teal Luxe', p: '#134e4a', a: '#0d9488', bg: '#f0fdfa' },
  { n: 'Copper Bronze', p: '#431407', a: '#ea580c', bg: '#fff7ed' },
  { n: 'Forest Pine', p: '#14532d', a: '#16a34a', bg: '#f0fdf4' },
  { n: 'Indigo Pro', p: '#1e1b4b', a: '#4f46e5', bg: '#eef2ff' },
  { n: 'Plum Elegance', p: '#500724', a: '#be185d', bg: '#fdf2f8' },
  { n: 'Charcoal Gold', p: '#18181b', a: '#ca8a04', bg: '#fafafa' },
  { n: 'Amber Cream', p: '#451a03', a: '#d97706', bg: '#fffbeb' },
  { n: 'Cyan Tech', p: '#164e63', a: '#06b6d4', bg: '#ecfeff' },
  { n: 'Navy Steel', p: '#172554', a: '#2563eb', bg: '#eff6ff' },
  { n: 'Burgundy', p: '#450a0a', a: '#991b1b', bg: '#fff5f5' },
  { n: 'Olive Studio', p: '#365314', a: '#65a30d', bg: '#f7fee7' },
  { n: 'Graphite', p: '#27272a', a: '#71717a', bg: '#f4f4f5' },
  { n: 'Sapphire', p: '#1e3a8a', a: '#3b82f6', bg: '#eff6ff' },
  { n: 'Sunset Coral', p: '#7c2d12', a: '#f97316', bg: '#fff7ed' },
  { n: 'Ruby Noir', p: '#881337', a: '#f43f5e', bg: '#fff1f2' },
];

export const PRO_FONTS = [
  'Inter',
  'Poppins',
  'Montserrat',
  'Playfair Display',
  'Cinzel',
  'Oswald',
  'Bebas Neue',
  'Roboto',
  'Lora',
  'DM Serif Display',
];

export const PRO_PRESETS = [
  {
    name: 'Tattoo Studio',
    tag: 'ART • PASSION • PRECISION',
    notesTitle: 'AFTERCARE INSTRUCTIONS & TERMS',
    notes:
      'TATTOO AFTERCARE:\n• Tattoo ko clean aur dry rakhein.\n• Artist ki recommended aftercare cream lagayein.\n• 2–3 weeks tak swimming, direct sunlight aur excessive sweating avoid karein.\n• Tattoo ko scratch ya peel na karein.\n\nTATTOO REMOVAL AFTERCARE:\n• Area ko clean aur dry rakhein.\n• Doctor/technician ki recommended ointment use karein.\n• Direct sunlight aur tanning avoid karein.\n• Blisters/scabs ko na chhedein.',
  },
  {
    name: 'Mehndi Arts',
    tag: 'BRIDAL • TRADITIONAL • DESIGNER',
    notesTitle: 'MEHNDI CARE INSTRUCTIONS',
    notes:
      '• Remove dry mehndi after 6–8 hours.\n• Apply clove steam and balm for darker stain.\n• Avoid soap water for 24 hours.',
  },
  {
    name: 'Salon / Spa',
    tag: 'HAIR • SKIN • MAKEUP',
    notesTitle: 'SERVICE NOTES',
    notes:
      '• Thank you for visiting! Follow aftercare serum guidelines.\n• Appointment rescheduling requires 12 hours notice.',
  },
  {
    name: 'Digital Agency',
    tag: 'DESIGN • CODE • MARKETING',
    notesTitle: 'PROJECT TERMS',
    notes:
      '• 50% advance to initiate milestone.\n• Source files released upon final settlement.',
  },
  {
    name: 'Retail Shop',
    tag: 'PREMIUM APPAREL & LIFESTYLE',
    notesTitle: 'EXCHANGE POLICY',
    notes:
      '• Exchange valid within 7 days with original tag & invoice.\n• No cash refunds on sale items.',
  },
  {
    name: 'Restaurant / Cafe',
    tag: 'FRESH COFFEE & ARTISAN FOOD',
    notesTitle: 'THANK YOU FOR DINING',
    notes:
      '• Prices inclusive of applicable charges.\n• Visit again soon!',
  },
  {
    name: 'Electronics / Repair',
    tag: 'MOBILE • LAPTOP • GADGETS',
    notesTitle: 'WARRANTY TERMS',
    notes:
      '• 30 days service warranty on replaced parts only.\n• No warranty for liquid/physical damage.',
  },
  {
    name: 'Freelancer',
    tag: 'UI/UX • BRANDING • CONSULTING',
    notesTitle: 'PAYMENT TERMS',
    notes:
      '• Please pay within 7 business days via UPI/Bank Transfer.',
  },
  {
    name: 'Medical / Clinic',
    tag: 'HEALTH • WELLNESS • DIAGNOSTICS',
    notesTitle: 'PATIENT NOTES',
    notes:
      '• Follow prescribed dosage strictly.\n• Keep this receipt for insurance claims.',
  },
  {
    name: 'Event Planner',
    tag: 'WEDDINGS • CORPORATE • DECOR',
    notesTitle: 'BOOKING TERMS',
    notes:
      '• Booking advance is non-refundable.\n• Final balance due 3 days before event.',
  },
];

export const DEFAULT_PRO_DESIGN: ProDesignerConfig = {
  template: 'dmb-tpl-ivory-gold',
  border: 'dmb-bdr-gold-frame',
  borderW: 2,
  radius: 14,
  borderCol: '#b8913a',
  primaryCol: '#1e242b',
  accentCol: '#b8913a',
  paperCol: '#fbf9f3',
  texture: 'dmb-tex-grain',
  font: 'Inter',
  titleSize: 28,
  bodySize: 13,
  foilHeader: false,
  showBanner: true,
  showLogo: true,
  wmText: '',
  wmOp: 6,
  showStatusStamp: true,
  showTerms: true,
  showArtist: true,
  showSignature: true,
  showStamp: true,
  showQr: false,
  notesTitle: 'TERMS & CONDITIONS / AFTERCARE',
  tagline: 'QUALITY • TRUST • PRECISION',
  cols: {
    sr: true,
    hsn: false,
    sku: false,
    size: false,
    unit: false,
    discPct: false,
    taxPct: false,
    extraDesc: true,
  },
  labels: {
    desc: 'DESCRIPTION',
    qty: 'QTY',
    rate: 'RATE',
    total: 'TOTAL',
    sub: 'SUBTOTAL:',
    disc: 'DISCOUNT:',
    travel: 'TRAVELLING:',
    packing: 'EXTRA PACKING:',
    grand: 'GRAND TOTAL:',
    adv: 'ADVANCE PAID:',
    bal: 'BALANCE DUE:',
  },
  logoData: '',
  stampData: '',
  sigData: '',
};

function fmtINR(n: number): string {
  const v = Number.isFinite(n) ? n : 0;
  return `₹${v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtDate(d: string): string {
  if (!d) return '';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return d;
  return dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

interface ProInvoiceStudioProps {
  bill: ProInvoiceBill;
  businessDetails: any;
  liveShopPoster: string;
  onClose: () => void;
  onDownloadPDF: (bill: ProInvoiceBill) => void;
  onSaveBillChanges?: (updated: ProInvoiceBill) => Promise<void> | void;
  onPersistDesign?: (next: ProDesignerConfig, brandPatch?: { signatureImage?: string; stampImage?: string; logo?: string }) => Promise<void> | void;
  onNotify?: (msg: string) => void;
}

export function ProInvoiceStudio({
  bill,
  businessDetails,
  liveShopPoster,
  onClose,
  onDownloadPDF,
  onSaveBillChanges,
  onPersistDesign,
  onNotify,
}: ProInvoiceStudioProps) {
  const bs = businessDetails?.billSettings || {};

  const [design, setDesign] = useState<ProDesignerConfig>(() => {
    let saved: Partial<ProDesignerConfig> = {};
    if (bs.proDesigner && typeof bs.proDesigner === 'object') {
      saved = bs.proDesigner;
    } else if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(DESIGNER_STORAGE_KEY);
        if (raw) saved = JSON.parse(raw);
      } catch {
        // ignore
      }
    }
    return {
      ...DEFAULT_PRO_DESIGN,
      showBanner: bs.showBanner !== false,
      showTerms: bs.showTerms !== false,
      showSignature: bs.showSignature !== false,
      showStamp: bs.showStamp !== false,
      showArtist: bs.showArtist !== false,
      tagline: businessDetails?.tagline || DEFAULT_PRO_DESIGN.tagline,
      wmText: businessDetails?.name || BRAND_NAME,
      ...saved,
      cols: {
        ...DEFAULT_PRO_DESIGN.cols,
        extraDesc: bs.showItemDescriptionBox !== false,
        ...(saved.cols || {}),
      },
      labels: {
        ...DEFAULT_PRO_DESIGN.labels,
        ...(saved.labels || {}),
      },
    };
  });

  const [draftBill, setDraftBill] = useState<ProInvoiceBill>(() => ({
    ...bill,
    items: (bill.items || []).map((it) => ({ ...it })),
    statusOverride: bill.statusOverride || 'AUTO',
    notesTitle: bill.notesTitle || design.notesTitle,
    upiId: bill.upiId || businessDetails?.payout?.upiId || businessDetails?.upiId || '',
    showQr: bill.showQr ?? design.showQr,
  }));

  const [bizMeta, setBizMeta] = useState({
    name: businessDetails?.name || BRAND_NAME,
    phone: businessDetails?.phone || '',
    email: businessDetails?.email || '',
    address: businessDetails?.address || '',
    city: businessDetails?.city || '',
    gstin: businessDetails?.registrationNumber || businessDetails?.tax?.gstin || '',
  });

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'designs' | 'colors' | 'borders' | 'presets' | 'cols'>('designs');
  const [editOpen, setEditOpen] = useState(false);
  const [signOpen, setSignOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [isSavingDesign, setIsSavingDesign] = useState(false);
  const [isSavingBill, setIsSavingBill] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    setDraftBill({
      ...bill,
      items: (bill.items || []).map((it) => ({ ...it })),
      statusOverride: bill.statusOverride || 'AUTO',
      notesTitle: bill.notesTitle || design.notesTitle,
      upiId: bill.upiId || businessDetails?.payout?.upiId || businessDetails?.upiId || '',
      showQr: bill.showQr ?? design.showQr,
    });
  }, [bill.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Persist design locally on change
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(DESIGNER_STORAGE_KEY, JSON.stringify(design));
      } catch {
        // ignore quota errors
      }
    }
  }, [design]);

  // Totals math supporting per-item discPct/taxPct + global discount + travelling + packing + GST
  const totals = useMemo(() => {
    let subtotal = 0;
    draftBill.items.forEach((it) => {
      const base = (Number(it.qty) || 0) * (Number(it.rate) || 0);
      const afterDisc = base * (1 - (design.cols.discPct ? (Number(it.discPct) || 0) : 0) / 100);
      const afterTax = afterDisc * (1 + (design.cols.taxPct ? (Number(it.taxPct) || 0) : 0) / 100);
      subtotal += afterTax;
    });
    const rawDisc =
      draftBill.discMode === 'pct'
        ? (subtotal * (Number(draftBill.discVal) || 0)) / 100
        : Number(draftBill.discVal) || 0;
    const disc = Math.min(Math.max(0, rawDisc), subtotal);
    const taxable = Math.max(0, subtotal - disc);
    const travel = Math.max(0, Number(draftBill.travelCharge) || 0);
    const packing = Math.max(0, Number(draftBill.packingCharge) || 0);
    const gstPct = Math.max(0, Number(draftBill.gstPct) || 0);
    const gstAmt = Math.round((taxable + travel + packing) * (gstPct / 100));
    const grand = taxable + travel + packing + gstAmt;
    const adv = Math.max(0, Number(draftBill.advance) || 0);
    const bal = Math.max(0, grand - adv);
    const autoStatus = bal <= 0.009 && grand > 0 ? 'PAID' : adv > 0 ? 'PARTIAL' : 'UNPAID';
    const status =
      draftBill.statusOverride && draftBill.statusOverride !== 'AUTO'
        ? draftBill.statusOverride
        : autoStatus;
    return { subtotal, disc, travel, packing, gstPct, gstAmt, grand, adv, bal, status };
  }, [draftBill, design.cols.discPct, design.cols.taxPct]);

  // Real scannable UPI QR Code via installed `qrcode` package
  const effectiveUpi = (draftBill.upiId || businessDetails?.payout?.upiId || businessDetails?.upiId || '').trim();
  const shouldShowQr = Boolean(draftBill.showQr || design.showQr) && Boolean(effectiveUpi);

  useEffect(() => {
    let active = true;
    if (!shouldShowQr) {
      setQrDataUrl('');
      return;
    }
    const amt = totals.bal > 0 ? totals.bal : totals.grand;
    const upiUri = `upi://pay?pa=${encodeURIComponent(effectiveUpi)}&pn=${encodeURIComponent(
      bizMeta.name || BRAND_NAME
    )}&am=${amt.toFixed(2)}&cu=INR&tn=${encodeURIComponent(draftBill.billNo || 'Invoice')}`;
    QRCode.toDataURL(upiUri, { width: 140, margin: 1 })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [shouldShowQr, effectiveUpi, totals.bal, totals.grand, bizMeta.name, draftBill.billNo]);

  // Signature Pad setup
  useEffect(() => {
    if (!signOpen || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(300, Math.round(rect.width || 380));
    canvas.height = Math.max(150, Math.round(rect.height || 176));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
    }
  }, [signOpen]);

  const getCanvasPoint = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const r = canvas.getBoundingClientRect();
    const pt = 'touches' in e ? e.touches[0] : e;
    return { x: pt.clientX - r.left, y: pt.clientY - r.top };
  };

  const handleStartDraw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    drawingRef.current = true;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const p = getCanvasPoint(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };

  const handleMoveDraw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const p = getCanvasPoint(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  };

  const handleEndDraw = () => {
    drawingRef.current = false;
  };

  const handleClearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const handleApplySignature = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const sigData = canvas.toDataURL('image/png');
    const next = { ...design, sigData, showSignature: true };
    setDesign(next);
    setSignOpen(false);
    if (onPersistDesign) {
      await onPersistDesign(next, { signatureImage: sigData });
    }
    onNotify?.('Live signature applied ✓');
  };

  const handleFileUpload = (file: File | undefined, key: 'logoData' | 'stampData' | 'sigData') => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const next = { ...design, [key]: dataUrl };
      setDesign(next);
      if (onPersistDesign) {
        await onPersistDesign(
          next,
          key === 'sigData'
            ? { signatureImage: dataUrl }
            : key === 'stampData'
              ? { stampImage: dataUrl }
              : { logo: dataUrl }
        );
      }
      onNotify?.('Image uploaded ✓');
    };
    reader.readAsDataURL(file);
  };

  const handleExportJson = () => {
    try {
      const blob = new Blob([JSON.stringify({ design, bill: draftBill }, null, 2)], {
        type: 'application/json',
      });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `invoice-design-${draftBill.billNo.replace(/[^a-zA-Z0-9_-]/g, '')}.json`;
      a.click();
      onNotify?.('Design JSON downloaded ✓');
    } catch {
      onNotify?.('Could not export JSON');
    }
  };

  const handleImportJson = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const nextDesign = parsed.design || parsed;
        setDesign((prev) => ({
          ...DEFAULT_PRO_DESIGN,
          ...prev,
          ...nextDesign,
          cols: { ...DEFAULT_PRO_DESIGN.cols, ...(nextDesign.cols || {}) },
          labels: { ...DEFAULT_PRO_DESIGN.labels, ...(nextDesign.labels || {}) },
        }));
        if (parsed.bill && Array.isArray(parsed.bill.items)) {
          setDraftBill((prev) => ({ ...prev, ...parsed.bill }));
        }
        onNotify?.('Design JSON loaded ✓');
      } catch {
        onNotify?.('Invalid JSON file');
      }
    };
    reader.readAsText(file);
  };

  const handleSaveDesign = async () => {
    setIsSavingDesign(true);
    try {
      if (onPersistDesign) {
        await onPersistDesign(design);
      }
      onNotify?.('Pro Invoice Design saved to your profile ✓');
    } finally {
      setIsSavingDesign(false);
    }
  };

  const handleSaveBillFromDrawer = async () => {
    if (!onSaveBillChanges) return;
    setIsSavingBill(true);
    try {
      await onSaveBillChanges(draftBill);
      setEditOpen(false);
      onNotify?.('Bill updated & saved ✓');
    } finally {
      setIsSavingBill(false);
    }
  };

  const handleResetDesign = () => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(DESIGNER_STORAGE_KEY);
      } catch {
        // ignore
      }
    }
    setDesign({
      ...DEFAULT_PRO_DESIGN,
      wmText: bizMeta.name,
      tagline: businessDetails?.tagline || DEFAULT_PRO_DESIGN.tagline,
    });
    onNotify?.('Design reset to default');
  };

  const effectiveLogo = design.logoData || businessDetails?.logo || '';
  const effectiveSig = design.sigData || bs.signatureImage || '';
  const effectiveStamp = design.stampData || bs.stampImage || '';
  const effectiveTerms = (
    draftBill.termsNote !== undefined && draftBill.termsNote.trim()
      ? draftBill.termsNote
      : bs.terms || ''
  ).trim();

  const whatsappUrl = useMemo(() => {
    const lines = [
      `*${bizMeta.name}*`,
      `Invoice: #${draftBill.billNo}`,
      `Date: ${fmtDate(draftBill.date)}`,
      `Client: ${draftBill.clientName}`,
      draftBill.artistName ? `Artist / Operator: ${draftBill.artistName}` : '',
      '',
      ...draftBill.items.map(
        (it) => `• ${it.desc} (${it.qty} × ${fmtINR(it.rate)}) = ${fmtINR(it.qty * it.rate)}`
      ),
      totals.travel > 0 ? `Travelling: ${fmtINR(totals.travel)}` : '',
      totals.packing > 0 ? `Extra Packing: ${fmtINR(totals.packing)}` : '',
      totals.gstAmt > 0 ? `GST (${totals.gstPct}%): ${fmtINR(totals.gstAmt)}` : '',
      `Grand Total: ${fmtINR(totals.grand)}`,
      `Paid: ${fmtINR(totals.adv)}`,
      `Balance: ${fmtINR(totals.bal)}`,
      `Status: ${totals.status}`,
      'Thank you!',
    ].filter(Boolean);
    const cleanPhone = (draftBill.phone || '').replace(/[^\d]/g, '');
    const waBase =
      cleanPhone.length >= 10
        ? `https://wa.me/${cleanPhone.length === 10 ? '91' + cleanPhone : cleanPhone}`
        : 'https://wa.me/';
    return `${waBase}?text=${encodeURIComponent(lines.join('\n'))}`;
  }, [bizMeta.name, draftBill, totals]);

  const sheetCssVars = {
    '--inv-primary': design.primaryCol,
    '--inv-accent': design.accentCol,
    '--inv-paper': design.paperCol,
    '--inv-border-col': design.borderCol,
    '--inv-border-w': `${design.borderW}px`,
    '--inv-radius': `${design.radius}px`,
    '--inv-font-body': `'${design.font}', sans-serif`,
    '--inv-font-title': `'${design.font === 'Inter' || design.font === 'Roboto' ? 'Cinzel' : design.font}', serif`,
    '--inv-title-size': `${design.titleSize}px`,
    '--inv-body-size': `${design.bodySize}px`,
    '--inv-soft':
      design.template === 'dmb-tpl-midnight'
        ? '#1f2937'
        : design.template === 'dmb-tpl-emerald'
          ? '#dcfce7'
          : design.template === 'dmb-tpl-rosegold'
            ? '#ffe4e6'
            : '#f5efe0',
    '--inv-text':
      design.template === 'dmb-tpl-midnight' ? '#f9fafb' : '#1e242b',
    '--inv-muted':
      design.template === 'dmb-tpl-midnight' ? '#9ca3af' : '#5a626b',
  } as React.CSSProperties;

  const isMidnight = design.template === 'dmb-tpl-midnight';
  const showBrutalistColors = design.template === 'dmb-tpl-brutalist';

  const studioContent = (
    <div
      className="dmb-invoice-print-overlay fixed inset-0 z-[2000] bg-slate-200 overflow-y-auto flex flex-col"
      role="dialog"
      aria-modal="true"
    >
      {/* ==================== TOP ACTION BAR ==================== */}
      <header className="dmb-no-print sticky top-0 z-[2010] bg-slate-950 text-white border-b border-amber-500/35 shadow-lg">
        <div className="max-w-7xl mx-auto px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ffda2b] hover:brightness-105 text-[#111] text-xs font-black uppercase transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </button>
            <div className="hidden sm:block">
              <div className="text-xs font-extrabold tracking-wide text-amber-300 leading-tight uppercase truncate max-w-[200px]">
                {bizMeta.name}
              </div>
              <div className="text-[10px] text-slate-400">Pro Invoice Designer • #{draftBill.billNo}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition cursor-pointer"
            >
              <Palette className="w-3.5 h-3.5" /> Studio Settings
            </button>
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold border border-slate-600 transition cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" /> Edit Bill
            </button>
            <button
              type="button"
              onClick={() => setSignOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold border border-slate-600 transition cursor-pointer"
            >
              <PenTool className="w-3.5 h-3.5" /> Sign Pad
            </button>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition"
            >
              <Share2 className="w-3.5 h-3.5" /> WhatsApp
            </a>
            <button
              type="button"
              onClick={() => onDownloadPDF(draftBill)}
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> PDF
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
            <button
              type="button"
              onClick={handleResetDesign}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-900/80 hover:bg-rose-700 text-rose-100 text-xs font-bold transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          </div>
        </div>
      </header>

      {/* ==================== MAIN INVOICE CANVAS ==================== */}
      <main className="flex-1 px-3 sm:px-6 py-6 sm:py-8">
        <article
          style={sheetCssVars}
          className={cn(
            'dmb-invoice-print-sheet dmb-pro-sheet w-full max-w-[820px] mx-auto shadow-[0_22px_55px_rgba(15,23,42,0.18)]',
            design.template,
            design.border,
            design.texture,
            design.border === 'dmb-bdr-corners' && 'dmb-show-corners',
            design.foilHeader && 'dmb-hdr-foil'
          )}
        >
          {/* Corner Ornaments */}
          <svg className="dmb-corner-svg dmb-c-tl" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M2 18V4a2 2 0 012-2h14" />
            <circle cx="7" cy="7" r="2" fill="currentColor" />
          </svg>
          <svg className="dmb-corner-svg dmb-c-tr" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M2 18V4a2 2 0 012-2h14" />
            <circle cx="7" cy="7" r="2" fill="currentColor" />
          </svg>
          <svg className="dmb-corner-svg dmb-c-bl" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M2 18V4a2 2 0 012-2h14" />
            <circle cx="7" cy="7" r="2" fill="currentColor" />
          </svg>
          <svg className="dmb-corner-svg dmb-c-br" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M2 18V4a2 2 0 012-2h14" />
            <circle cx="7" cy="7" r="2" fill="currentColor" />
          </svg>

          {/* Watermark Layer */}
          {design.wmOp > 0 && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden z-[1]">
              <div
                style={{
                  color: design.accentCol,
                  opacity: design.wmOp / 100,
                  transform: 'rotate(-28deg)',
                  fontFamily: 'var(--inv-font-title)',
                }}
                className="text-3xl sm:text-5xl font-extrabold tracking-[0.14em] uppercase whitespace-nowrap select-none"
              >
                {design.wmText || bizMeta.name}
              </div>
            </div>
          )}

          {/* Rotated Status Stamp Overlay */}
          {design.showStatusStamp && (
            <div
              className={cn(
                'dmb-status-stamp',
                totals.status === 'PARTIAL' && 'st-partial',
                totals.status === 'UNPAID' && 'st-unpaid'
              )}
            >
              {totals.status}
            </div>
          )}

          {/* Top My Live Shop Poster */}
          {design.showBanner && liveShopPoster && (
            <div className="relative z-[2] w-full h-36 sm:h-48 border-b-[3px] border-black/20 overflow-hidden bg-slate-100">
              <img src={liveShopPoster} alt="Store Cover" className="w-full h-full object-cover" />
            </div>
          )}

          {/* Top Color Accent Stripe */}
          <div
            className="dmb-inv-top-stripe h-2 w-full relative z-[2]"
            style={{
              background: `linear-gradient(90deg, ${design.primaryCol}, ${design.accentCol}, ${design.primaryCol})`,
            }}
          />

          {/* Body */}
          <div className="relative z-[2] p-5 sm:p-8 space-y-5">
            {/* HEADER */}
            <div className="dmb-inv-header-box flex flex-col md:flex-row md:items-start justify-between gap-4 pb-5 border-b border-current/15">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
                {design.showLogo && (
                  <div className="w-20 h-20 shrink-0 flex items-center justify-center rounded-xl overflow-hidden bg-white/80 border border-current/15 p-1">
                    {effectiveLogo ? (
                      <img src={effectiveLogo} alt="Logo" className="w-full h-full object-contain" />
                    ) : (
                      <svg viewBox="0 0 120 120" className="w-full h-full">
                        <circle cx="60" cy="60" r="54" fill="none" stroke={design.accentCol} strokeWidth="3" />
                        <circle cx="60" cy="60" r="46" fill="none" stroke={design.accentCol} strokeWidth="1.2" strokeDasharray="4 3" />
                        <text
                          x="60"
                          y="70"
                          textAnchor="middle"
                          fill={design.accentCol}
                          fontSize="40"
                          fontWeight="800"
                        >
                          {(bizMeta.name || 'B').slice(0, 1).toUpperCase()}
                        </text>
                      </svg>
                    )}
                  </div>
                )}

                <div className="min-w-0">
                  <h1 className="dmb-pro-title font-extrabold tracking-wide dmb-inv-accent-txt uppercase break-words">
                    {bizMeta.name}
                  </h1>
                  {design.tagline && (
                    <p className="text-[11px] font-bold tracking-[0.2em] uppercase opacity-85 mt-0.5">
                      {design.tagline}
                    </p>
                  )}
                  <p className="text-xs dmb-inv-muted-txt mt-1">
                    {draftBill.hub || bizMeta.city || bizMeta.address || 'Main Store'}
                    {bizMeta.phone ? ` • ${bizMeta.phone}` : ''}
                  </p>
                  {(bizMeta.email || bizMeta.gstin) && (
                    <p className="text-xs dmb-inv-muted-txt">
                      {bizMeta.email ? `Email: ${bizMeta.email}` : ''}
                      {bizMeta.email && bizMeta.gstin ? ' • ' : ''}
                      {bizMeta.gstin ? `GSTIN: ${bizMeta.gstin}` : ''}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-col md:items-end gap-2 shrink-0">
                <div
                  className="font-extrabold tracking-widest text-2xl sm:text-3xl opacity-90"
                  style={{ fontFamily: 'var(--inv-font-title)' }}
                >
                  INVOICE
                </div>
                <div
                  className={cn(
                    'dmb-inv-meta-box dmb-inv-card rounded-xl px-4 py-2.5 min-w-[205px]',
                    showBrutalistColors && '!bg-[#fef9c3] !border-black'
                  )}
                >
                  <div className="text-[10px] uppercase tracking-wider font-bold dmb-inv-muted-txt">
                    Invoice No.
                  </div>
                  <div className="text-base sm:text-lg font-extrabold tracking-tight tabular-nums">
                    #{draftBill.billNo}
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-current/15">
                    <div>
                      <div className="text-[9px] uppercase font-bold dmb-inv-muted-txt">Date</div>
                      <div className="text-xs font-bold">{fmtDate(draftBill.date)}</div>
                    </div>
                    <span
                      className={cn(
                        'px-2.5 py-0.5 rounded-full text-[10px] font-extrabold text-white uppercase',
                        totals.status === 'PAID'
                          ? 'bg-emerald-600'
                          : totals.status === 'PARTIAL'
                            ? 'bg-amber-500'
                            : 'bg-rose-600'
                      )}
                    >
                      {totals.status}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* CLIENT & ARTIST INFO */}
            <div className="dmb-inv-card rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:border-r border-current/15 sm:pr-4">
                <div className="text-[10px] uppercase tracking-widest font-bold dmb-inv-muted-txt">
                  Billed To
                </div>
                <div className="text-base sm:text-lg font-extrabold mt-0.5 uppercase">
                  {draftBill.clientName}
                </div>
                {draftBill.phone && (
                  <div className="text-xs dmb-inv-muted-txt mt-0.5">
                    Phone: <span className="font-semibold text-current">{draftBill.phone}</span>
                  </div>
                )}
                {draftBill.address && (
                  <div className="text-xs dmb-inv-muted-txt">
                    Address: <span className="font-medium text-current">{draftBill.address}</span>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3 content-center">
                <div>
                  <div className="text-[10px] uppercase tracking-widest font-bold dmb-inv-muted-txt">
                    Invoice Date
                  </div>
                  <div className="text-sm font-bold mt-0.5">{fmtDate(draftBill.date)}</div>
                </div>
                {design.showArtist && (
                  <div>
                    <div className="text-[10px] uppercase tracking-widest font-bold dmb-inv-muted-txt">
                      Artist / Operator
                    </div>
                    <div className="text-sm font-extrabold dmb-inv-accent-txt mt-0.5 uppercase">
                      {draftBill.artistName || 'STAFF'}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* LINE ITEMS TABLE */}
            <div className="overflow-x-auto rounded-xl border border-current/20">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr
                    style={{
                      backgroundColor: showBrutalistColors ? '#ff5ca8' : design.primaryCol,
                      color: showBrutalistColors ? '#111111' : '#ffffff',
                    }}
                    className="text-[11px] font-extrabold uppercase tracking-wider"
                  >
                    {design.cols.sr && <th className="py-2.5 px-3">SR.</th>}
                    <th className="py-2.5 px-3">{design.labels.desc}</th>
                    {design.cols.hsn && <th className="py-2.5 px-2.5">HSN/SAC</th>}
                    {design.cols.sku && <th className="py-2.5 px-2.5">SKU</th>}
                    {design.cols.size && <th className="py-2.5 px-2.5">SIZE</th>}
                    {design.cols.unit && <th className="py-2.5 px-2.5">UNIT</th>}
                    <th className="py-2.5 px-2.5 text-center">{design.labels.qty}</th>
                    <th className="py-2.5 px-2.5 text-right">{design.labels.rate}</th>
                    {design.cols.discPct && <th className="py-2.5 px-2.5 text-right">DISC%</th>}
                    {design.cols.taxPct && <th className="py-2.5 px-2.5 text-right">TAX%</th>}
                    <th className="py-2.5 px-3 text-right">{design.labels.total}</th>
                  </tr>
                </thead>
                <tbody className={isMidnight ? 'divide-y divide-white/10' : 'divide-y divide-black/10'}>
                  {draftBill.items.map((it, idx) => {
                    const base = (Number(it.qty) || 0) * (Number(it.rate) || 0);
                    const lineTotal =
                      base *
                      (1 - (design.cols.discPct ? Number(it.discPct) || 0 : 0) / 100) *
                      (1 + (design.cols.taxPct ? Number(it.taxPct) || 0 : 0) / 100);
                    return (
                      <tr key={it.id || idx}>
                        {design.cols.sr && (
                          <td className="px-3 py-2.5 text-xs font-semibold dmb-inv-muted-txt tabular-nums">
                            {String(idx + 1).padStart(2, '0')}
                          </td>
                        )}
                        <td className="px-3 py-2.5">
                          <div className="font-bold uppercase leading-snug">{it.desc}</div>
                          {design.cols.extraDesc && it.extraDesc?.trim() && (
                            <div className="text-[11px] dmb-inv-muted-txt mt-0.5 whitespace-pre-line">
                              {it.extraDesc}
                            </div>
                          )}
                        </td>
                        {design.cols.hsn && <td className="px-2.5 py-2.5 text-xs">{it.hsn || '—'}</td>}
                        {design.cols.sku && <td className="px-2.5 py-2.5 text-xs">{it.sku || '—'}</td>}
                        {design.cols.size && <td className="px-2.5 py-2.5 text-xs">{it.size || '—'}</td>}
                        {design.cols.unit && <td className="px-2.5 py-2.5 text-xs">{it.unit || '—'}</td>}
                        <td className="px-2.5 py-2.5 text-center font-semibold tabular-nums">{it.qty}</td>
                        <td className="px-2.5 py-2.5 text-right tabular-nums">{fmtINR(it.rate)}</td>
                        {design.cols.discPct && (
                          <td className="px-2.5 py-2.5 text-right tabular-nums">{it.discPct || 0}%</td>
                        )}
                        {design.cols.taxPct && (
                          <td className="px-2.5 py-2.5 text-right tabular-nums">{it.taxPct || 0}%</td>
                        )}
                        <td className="px-3 py-2.5 text-right font-extrabold tabular-nums">
                          {fmtINR(lineTotal)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* NOTES & TOTALS */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              {/* Terms / Aftercare Notes */}
              <div className="md:col-span-7">
                {design.showTerms && effectiveTerms ? (
                  <div
                    className={cn(
                      'dmb-inv-card rounded-xl p-4 space-y-2',
                      showBrutalistColors && '!bg-[#fef9c3] !border-black'
                    )}
                  >
                    <h3 className="text-xs font-extrabold uppercase tracking-wider border-b border-current/15 pb-1.5">
                      {draftBill.notesTitle || design.notesTitle}
                    </h3>
                    <div className="text-[11.5px] leading-relaxed dmb-inv-muted-txt whitespace-pre-line">
                      {effectiveTerms}
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl border border-dashed border-current/20 text-xs dmb-inv-muted-txt">
                    {design.showTerms ? 'No terms/aftercare notes added yet.' : 'Terms & Conditions hidden.'}
                  </div>
                )}
              </div>

              {/* Totals Summary + Real UPI QR */}
              <div className="md:col-span-5 space-y-3">
                <div
                  className={cn(
                    'dmb-inv-card rounded-xl p-4 space-y-2',
                    showBrutalistColors && '!bg-[#d1fae5] !border-black'
                  )}
                >
                  <div className="flex justify-between">
                    <span className="dmb-inv-muted-txt font-medium">{design.labels.sub}</span>
                    <span className="font-bold tabular-nums">{fmtINR(totals.subtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="dmb-inv-muted-txt font-medium">{design.labels.disc}</span>
                    <span className="font-semibold text-rose-600 tabular-nums">- {fmtINR(totals.disc)}</span>
                  </div>
                  {totals.travel > 0 && (
                    <div className="flex justify-between">
                      <span className="dmb-inv-muted-txt font-medium">{design.labels.travel}</span>
                      <span className="font-semibold tabular-nums">+ {fmtINR(totals.travel)}</span>
                    </div>
                  )}
                  {totals.packing > 0 && (
                    <div className="flex justify-between">
                      <span className="dmb-inv-muted-txt font-medium">{design.labels.packing}</span>
                      <span className="font-semibold tabular-nums">+ {fmtINR(totals.packing)}</span>
                    </div>
                  )}
                  {totals.gstAmt > 0 && (
                    <div className="flex justify-between text-xs border-t border-dashed border-current/20 pt-1">
                      <span className="dmb-inv-muted-txt">GST ({totals.gstPct}%):</span>
                      <span className="font-semibold tabular-nums">+ {fmtINR(totals.gstAmt)}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center border-t-2 border-current/20 pt-2">
                    <span className="font-extrabold uppercase tracking-wide">{design.labels.grand}</span>
                    <span className="text-lg sm:text-xl font-extrabold text-emerald-600 tabular-nums">
                      {fmtINR(totals.grand)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-0.5">
                    <span className="dmb-inv-muted-txt font-medium">{design.labels.adv}</span>
                    <span className="font-bold tabular-nums">{fmtINR(totals.adv)}</span>
                  </div>
                  <div
                    className={cn(
                      'flex justify-between items-center rounded-lg px-3 py-2 border border-current/15',
                      showBrutalistColors ? 'bg-[#111] text-white' : 'bg-black/5'
                    )}
                  >
                    <span className="text-xs font-extrabold uppercase">{design.labels.bal}</span>
                    <span className="text-base sm:text-lg font-extrabold tabular-nums">
                      {fmtINR(totals.bal)}
                    </span>
                  </div>
                </div>

                {/* Scannable UPI QR Code */}
                {shouldShowQr && (
                  <div className="dmb-inv-card rounded-xl p-3 flex items-center gap-3">
                    <div className="w-16 h-16 bg-white p-1 rounded border shrink-0 flex items-center justify-center">
                      {qrDataUrl ? (
                        <img src={qrDataUrl} alt="UPI QR" className="w-full h-full object-contain" />
                      ) : (
                        <span className="text-[9px] text-slate-400">QR...</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] font-extrabold uppercase dmb-inv-accent-txt">
                        Scan to Pay (UPI)
                      </div>
                      <div className="text-xs font-bold break-all">{effectiveUpi}</div>
                      <div className="text-[10px] dmb-inv-muted-txt">GPay • PhonePe • Paytm • BHIM</div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* SIGNATURE & STAMP */}
            {(design.showSignature || design.showStamp) && (
              <div className="pt-4 border-t border-current/15 grid grid-cols-1 sm:grid-cols-2 gap-6 items-end">
                {design.showSignature ? (
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-widest mb-1.5">
                      Authorised Signatory
                    </div>
                    <div className="h-16 flex items-center">
                      {effectiveSig ? (
                        <img src={effectiveSig} alt="Signature" className="h-14 w-auto object-contain" />
                      ) : (
                        <svg viewBox="0 0 260 80" className="h-14 w-auto">
                          <path
                            d="M18 56 C36 18, 60 12, 56 36 C52 58, 30 62, 42 42 C50 28, 72 26, 76 44 C82 58, 88 26, 98 40 C106 50, 114 34, 124 44 C136 56, 148 22, 160 44 C170 58, 190 32, 226 26"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          <path
                            d="M28 64 Q120 52 224 48"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.4"
                            opacity="0.6"
                          />
                        </svg>
                      )}
                    </div>
                  </div>
                ) : (
                  <div />
                )}

                {design.showStamp && (
                  <div className="flex flex-col sm:items-end">
                    <div className="text-[10px] font-extrabold uppercase tracking-widest mb-1 sm:pr-3">
                      Authorised Stamp
                    </div>
                    {effectiveStamp ? (
                      <img src={effectiveStamp} alt="Custom Stamp" className="w-24 h-24 object-contain" />
                    ) : (
                      <div className="-rotate-6">
                        <svg viewBox="0 0 160 160" className="w-24 h-24">
                          <defs>
                            <path id="dmbStampTop" d="M 28,80 A 52,52 0 1,1 132,80" />
                            <path id="dmbStampBot" d="M 134,80 A 54,54 0 1,1 26,80" />
                          </defs>
                          <circle cx="80" cy="80" r="70" fill="none" stroke="#2d429e" strokeWidth="3" opacity="0.88" />
                          <circle cx="80" cy="80" r="64" fill="none" stroke="#2d429e" strokeWidth="1.2" opacity="0.85" />
                          <circle cx="80" cy="80" r="42" fill="none" stroke="#2d429e" strokeWidth="1.5" opacity="0.85" />
                          <text fill="#2d429e" fontSize="9.5" fontWeight="800" letterSpacing="1.1">
                            <textPath href="#dmbStampTop" startOffset="50%" textAnchor="middle">
                              {(bizMeta.name || BRAND_NAME).toUpperCase().slice(0, 22)}
                            </textPath>
                          </text>
                          <text fill="#2d429e" fontSize="9" fontWeight="700" letterSpacing="1">
                            <textPath href="#dmbStampBot" startOffset="50%" textAnchor="middle">
                              • AUTHORISED STAMP •
                            </textPath>
                          </text>
                          <text x="80" y="76" textAnchor="middle" fill="#2d429e" fontSize="9" fontWeight="800">
                            {(bizMeta.city || draftBill.hub || 'VERIFIED').toUpperCase().slice(0, 12)}
                          </text>
                          <line x1="48" y1="81" x2="112" y2="81" stroke="#2d429e" strokeWidth="1.2" />
                          <text x="80" y="95" textAnchor="middle" fill="#2d429e" fontSize="9" fontWeight="800" letterSpacing="1.2">
                            APPROVED
                          </text>
                        </svg>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <footer className="pt-3 border-t border-current/15 text-center text-[11px] dmb-inv-muted-txt">
              {bs.footerNote || `Thank you for choosing ${bizMeta.name}! • Generated with Pro Invoice Designer`}
            </footer>
          </div>
        </article>
      </main>

      {/* ==================== RIGHT DRAWER: STUDIO SETTINGS ==================== */}
      {settingsOpen && (
        <>
          <div
            onClick={() => setSettingsOpen(false)}
            className="dmb-no-print fixed inset-0 bg-black/50 z-[2020]"
          />
          <aside className="dmb-no-print fixed top-0 right-0 h-full w-full max-w-md bg-white z-[2030] shadow-2xl flex flex-col text-slate-900">
            <div className="px-4 py-3 bg-slate-950 text-white flex items-center justify-between">
              <div>
                <h2 className="text-sm font-extrabold text-amber-300">STUDIO SETTINGS</h2>
                <p className="text-[10px] text-slate-400">10 Templates • 24 Colors • 10 Borders • Fonts</p>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="text-slate-300 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-100 border-b px-2 py-2 grid grid-cols-5 gap-1 text-[10px] font-bold">
              {(
                [
                  ['designs', 'Designs'],
                  ['colors', 'Colors'],
                  ['borders', 'Borders'],
                  ['presets', 'Presets'],
                  ['cols', 'Cols/Brand'],
                ] as const
              ).map(([id, lbl]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSettingsTab(id)}
                  className={cn(
                    'py-1.5 rounded cursor-pointer transition',
                    settingsTab === id ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-200'
                  )}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {settingsTab === 'designs' && (
                <>
                  <div>
                    <h3 className="text-xs font-extrabold uppercase text-slate-700 mb-2">10 Design Templates</h3>
                    <div className="grid grid-cols-2 gap-2">
                      {PRO_TEMPLATES.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setDesign((prev) => ({ ...prev, template: t.id }))}
                          className={cn(
                            'text-left px-2.5 py-2 rounded-lg border text-[11px] font-bold cursor-pointer',
                            design.template === t.id
                              ? 'bg-slate-900 text-amber-300 border-slate-900'
                              : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                          )}
                        >
                          {t.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-3 border-t space-y-2.5">
                    <h3 className="text-xs font-extrabold uppercase text-slate-700">Fonts &amp; Sizing</h3>
                    <select
                      value={design.font}
                      onChange={(e) => setDesign((prev) => ({ ...prev, font: e.target.value }))}
                      className="w-full px-3 py-2 text-xs border rounded-lg bg-white font-semibold"
                    >
                      {PRO_FONTS.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="text-[11px] font-semibold">
                        Title Size: {design.titleSize}px
                        <input
                          type="range"
                          min={18}
                          max={42}
                          value={design.titleSize}
                          onChange={(e) => setDesign((prev) => ({ ...prev, titleSize: Number(e.target.value) }))}
                          className="w-full accent-amber-600"
                        />
                      </label>
                      <label className="text-[11px] font-semibold">
                        Body Size: {design.bodySize}px
                        <input
                          type="range"
                          min={10}
                          max={17}
                          value={design.bodySize}
                          onChange={(e) => setDesign((prev) => ({ ...prev, bodySize: Number(e.target.value) }))}
                          className="w-full accent-amber-600"
                        />
                      </label>
                    </div>
                    <label className="flex items-center justify-between p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs font-bold cursor-pointer">
                      <span>3D / Foil Gold Header Style</span>
                      <input
                        type="checkbox"
                        checked={design.foilHeader}
                        onChange={(e) => setDesign((prev) => ({ ...prev, foilHeader: e.target.checked }))}
                        className="w-4 h-4 accent-amber-600"
                      />
                    </label>
                    <label className="flex items-center justify-between p-2.5 bg-sky-50 border border-sky-200 rounded-lg text-xs font-bold cursor-pointer">
                      <span>Show Top My Live Shop Poster</span>
                      <input
                        type="checkbox"
                        checked={design.showBanner}
                        onChange={(e) => setDesign((prev) => ({ ...prev, showBanner: e.target.checked }))}
                        className="w-4 h-4 accent-sky-600"
                      />
                    </label>
                    <label className="flex items-center justify-between p-2.5 bg-slate-50 border rounded-lg text-xs font-bold cursor-pointer">
                      <span>Show Business Logo</span>
                      <input
                        type="checkbox"
                        checked={design.showLogo}
                        onChange={(e) => setDesign((prev) => ({ ...prev, showLogo: e.target.checked }))}
                        className="w-4 h-4 accent-amber-600"
                      />
                    </label>
                  </div>

                  <div className="pt-3 border-t space-y-2">
                    <h3 className="text-xs font-extrabold uppercase text-slate-700">Background Watermark</h3>
                    <input
                      type="text"
                      value={design.wmText}
                      onChange={(e) => setDesign((prev) => ({ ...prev, wmText: e.target.value }))}
                      placeholder={bizMeta.name}
                      className="w-full px-3 py-1.5 text-xs border rounded-lg"
                    />
                    <label className="text-[11px] font-semibold block">
                      Opacity: {design.wmOp}%
                      <input
                        type="range"
                        min={0}
                        max={20}
                        value={design.wmOp}
                        onChange={(e) => setDesign((prev) => ({ ...prev, wmOp: Number(e.target.value) }))}
                        className="w-full accent-amber-600"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-2 pt-1 text-xs font-semibold">
                      <label className="flex items-center gap-2 p-2 border rounded-lg bg-slate-50 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={design.showStatusStamp}
                          onChange={(e) =>
                            setDesign((prev) => ({ ...prev, showStatusStamp: e.target.checked }))
                          }
                          className="accent-amber-600"
                        />
                        Rotated Stamp
                      </label>
                      <label className="flex items-center gap-2 p-2 border rounded-lg bg-slate-50 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={design.showTerms}
                          onChange={(e) => setDesign((prev) => ({ ...prev, showTerms: e.target.checked }))}
                          className="accent-amber-600"
                        />
                        Terms Box
                      </label>
                      <label className="flex items-center gap-2 p-2 border rounded-lg bg-slate-50 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={design.showArtist}
                          onChange={(e) => setDesign((prev) => ({ ...prev, showArtist: e.target.checked }))}
                          className="accent-amber-600"
                        />
                        Artist Name
                      </label>
                      <label className="flex items-center gap-2 p-2 border rounded-lg bg-slate-50 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={design.showSignature}
                          onChange={(e) => setDesign((prev) => ({ ...prev, showSignature: e.target.checked }))}
                          className="accent-amber-600"
                        />
                        Signature
                      </label>
                      <label className="flex items-center gap-2 p-2 border rounded-lg bg-slate-50 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={design.showStamp}
                          onChange={(e) => setDesign((prev) => ({ ...prev, showStamp: e.target.checked }))}
                          className="accent-amber-600"
                        />
                        Auth Stamp
                      </label>
                      <label className="flex items-center gap-2 p-2 border rounded-lg bg-slate-50 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(draftBill.showQr || design.showQr)}
                          onChange={(e) => {
                            setDesign((prev) => ({ ...prev, showQr: e.target.checked }));
                            setDraftBill((prev) => ({ ...prev, showQr: e.target.checked }));
                          }}
                          className="accent-amber-600"
                        />
                        UPI QR Code
                      </label>
                    </div>
                  </div>
                </>
              )}

              {settingsTab === 'colors' && (
                <>
                  <div>
                    <h3 className="text-xs font-extrabold uppercase text-slate-700 mb-2">
                      24 Preset Color Themes
                    </h3>
                    <div className="grid grid-cols-6 gap-2">
                      {PRO_COLORS.map((c) => (
                        <button
                          key={c.n}
                          type="button"
                          title={c.n}
                          onClick={() =>
                            setDesign((prev) => ({
                              ...prev,
                              primaryCol: c.p,
                              accentCol: c.a,
                              paperCol: c.bg,
                              borderCol: c.a,
                            }))
                          }
                          className="h-9 rounded-lg border-2 cursor-pointer transition hover:scale-105 shadow-sm"
                          style={{
                            background: `linear-gradient(135deg, ${c.p} 50%, ${c.a} 50%)`,
                            borderColor: c.bg,
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="pt-3 border-t space-y-2">
                    <h3 className="text-xs font-extrabold uppercase text-slate-700">3 Custom Color Pickers</h3>
                    <div className="grid grid-cols-3 gap-2">
                      <label className="text-[10px] font-bold flex flex-col gap-1 p-2 border rounded-lg bg-slate-50">
                        Primary
                        <input
                          type="color"
                          value={design.primaryCol}
                          onChange={(e) => setDesign((prev) => ({ ...prev, primaryCol: e.target.value }))}
                          className="w-full h-7 cursor-pointer"
                        />
                      </label>
                      <label className="text-[10px] font-bold flex flex-col gap-1 p-2 border rounded-lg bg-slate-50">
                        Accent/Gold
                        <input
                          type="color"
                          value={design.accentCol}
                          onChange={(e) => setDesign((prev) => ({ ...prev, accentCol: e.target.value }))}
                          className="w-full h-7 cursor-pointer"
                        />
                      </label>
                      <label className="text-[10px] font-bold flex flex-col gap-1 p-2 border rounded-lg bg-slate-50">
                        Paper Bg
                        <input
                          type="color"
                          value={design.paperCol}
                          onChange={(e) => setDesign((prev) => ({ ...prev, paperCol: e.target.value }))}
                          className="w-full h-7 cursor-pointer"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="pt-3 border-t">
                    <h3 className="text-xs font-extrabold uppercase text-slate-700 mb-2">
                      Paper Texture Overlay
                    </h3>
                    <select
                      value={design.texture}
                      onChange={(e) => setDesign((prev) => ({ ...prev, texture: e.target.value }))}
                      className="w-full px-3 py-2 text-xs border rounded-lg bg-white font-semibold"
                    >
                      <option value="dmb-tex-plain">Plain Smooth</option>
                      <option value="dmb-tex-grain">Subtle Grain</option>
                      <option value="dmb-tex-linen">Linen Paper</option>
                      <option value="dmb-tex-grid">Subtle Grid</option>
                    </select>
                  </div>
                </>
              )}

              {settingsTab === 'borders' && (
                <>
                  <div>
                    <h3 className="text-xs font-extrabold uppercase text-slate-700 mb-2">
                      10 Decorative Border Styles
                    </h3>
                    <div className="grid grid-cols-2 gap-2">
                      {PRO_BORDERS.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => setDesign((prev) => ({ ...prev, border: b.id }))}
                          className={cn(
                            'text-left px-2.5 py-2 rounded-lg border text-[11px] font-bold cursor-pointer',
                            design.border === b.id
                              ? 'bg-slate-900 text-amber-300 border-slate-900'
                              : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                          )}
                        >
                          {b.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-3 border-t space-y-3">
                    <label className="block text-xs font-semibold">
                      Border Thickness: {design.borderW}px
                      <input
                        type="range"
                        min={1}
                        max={8}
                        value={design.borderW}
                        onChange={(e) => setDesign((prev) => ({ ...prev, borderW: Number(e.target.value) }))}
                        className="w-full accent-amber-600"
                      />
                    </label>
                    <label className="block text-xs font-semibold">
                      Border Radius: {design.radius}px
                      <input
                        type="range"
                        min={0}
                        max={28}
                        step={2}
                        value={design.radius}
                        onChange={(e) => setDesign((prev) => ({ ...prev, radius: Number(e.target.value) }))}
                        className="w-full accent-amber-600"
                      />
                    </label>
                    <label className="flex items-center justify-between text-xs font-semibold p-2 border rounded-lg bg-slate-50">
                      <span>Custom Border Color</span>
                      <input
                        type="color"
                        value={design.borderCol}
                        onChange={(e) => setDesign((prev) => ({ ...prev, borderCol: e.target.value }))}
                        className="w-10 h-7 cursor-pointer"
                      />
                    </label>
                  </div>
                </>
              )}

              {settingsTab === 'presets' && (
                <div className="space-y-2">
                  <h3 className="text-xs font-extrabold uppercase text-slate-700 mb-2">
                    10 One-Click Business Presets
                  </h3>
                  {PRO_PRESETS.map((p, i) => (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => {
                        setDesign((prev) => ({
                          ...prev,
                          tagline: p.tag,
                          notesTitle: p.notesTitle,
                          wmText: bizMeta.name,
                        }));
                        setDraftBill((prev) => ({
                          ...prev,
                          notesTitle: p.notesTitle,
                          termsNote: p.notes,
                        }));
                        onNotify?.(`Preset applied: ${p.name}`);
                      }}
                      className="w-full text-left px-3 py-2.5 rounded-lg border bg-slate-50 hover:bg-amber-50 hover:border-amber-400 text-xs font-bold cursor-pointer"
                    >
                      {i + 1}. {p.name}
                      <span className="block text-[10px] font-normal text-slate-500">{p.tag}</span>
                    </button>
                  ))}
                </div>
              )}

              {settingsTab === 'cols' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <h3 className="text-xs font-extrabold uppercase text-slate-700">
                      Toggle Optional Billing Columns
                    </h3>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {(
                        [
                          ['sr', 'SR No.'],
                          ['hsn', 'HSN/SAC'],
                          ['sku', 'SKU'],
                          ['size', 'Size'],
                          ['unit', 'Unit'],
                          ['discPct', 'Discount %'],
                          ['taxPct', 'Tax/GST %'],
                          ['extraDesc', 'Extra Item Note'],
                        ] as const
                      ).map(([key, label]) => (
                        <label
                          key={key}
                          className="flex items-center gap-2 p-2 border rounded-lg bg-slate-50 cursor-pointer font-semibold"
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(design.cols[key])}
                            onChange={(e) =>
                              setDesign((prev) => ({
                                ...prev,
                                cols: { ...prev.cols, [key]: e.target.checked },
                              }))
                            }
                            className="accent-amber-600"
                          />
                          {label}
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="pt-3 border-t space-y-2">
                    <h3 className="text-xs font-extrabold uppercase text-slate-700">Customize Labels</h3>
                    <div className="grid grid-cols-2 gap-2">
                      {(Object.keys(design.labels) as Array<keyof ProDesignerConfig['labels']>).map(
                        (k) => (
                          <input
                            key={k}
                            type="text"
                            value={design.labels[k]}
                            onChange={(e) =>
                              setDesign((prev) => ({
                                ...prev,
                                labels: { ...prev.labels, [k]: e.target.value },
                              }))
                            }
                            className="px-2 py-1.5 text-xs border rounded-lg"
                          />
                        )
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t space-y-3">
                    <h3 className="text-xs font-extrabold uppercase text-slate-700">
                      Upload Logo / Stamp / Signature
                    </h3>
                    <label className="block text-[11px] font-bold">
                      Custom Logo
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleFileUpload(e.target.files?.[0], 'logoData')}
                        className="mt-1 block w-full text-xs"
                      />
                    </label>
                    <label className="block text-[11px] font-bold">
                      Custom Stamp
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleFileUpload(e.target.files?.[0], 'stampData')}
                        className="mt-1 block w-full text-xs"
                      />
                    </label>
                    <label className="block text-[11px] font-bold">
                      Custom Signature
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleFileUpload(e.target.files?.[0], 'sigData')}
                        className="mt-1 block w-full text-xs"
                      />
                    </label>
                  </div>

                  <div className="pt-3 border-t flex gap-2">
                    <button
                      type="button"
                      onClick={handleExportJson}
                      className="flex-1 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold cursor-pointer"
                    >
                      Save JSON
                    </button>
                    <label className="flex-1 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold text-center cursor-pointer flex items-center justify-center gap-1">
                      <Upload className="w-3.5 h-3.5" /> Load JSON
                      <input
                        type="file"
                        accept="application/json"
                        onChange={(e) => handleImportJson(e.target.files?.[0])}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>

            <div className="p-3 border-t bg-slate-50">
              <button
                type="button"
                disabled={isSavingDesign}
                onClick={() => void handleSaveDesign()}
                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black uppercase flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {isSavingDesign ? 'Saving Design...' : 'Save Design to Profile'}
              </button>
            </div>
          </aside>
        </>
      )}

      {/* ==================== LEFT DRAWER: EDIT BILL ==================== */}
      {editOpen && (
        <>
          <div onClick={() => setEditOpen(false)} className="dmb-no-print fixed inset-0 bg-black/50 z-[2020]" />
          <aside className="dmb-no-print fixed top-0 left-0 h-full w-full max-w-md bg-white z-[2030] shadow-2xl flex flex-col text-slate-900">
            <div className="px-4 py-3 bg-slate-950 text-white flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-amber-300">EDIT BILL DETAILS</h2>
              <button type="button" onClick={() => setEditOpen(false)} className="text-slate-300 hover:text-white p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div className="space-y-2">
                <h3 className="text-xs font-extrabold uppercase text-amber-700 border-b pb-1">
                  Business Info (Preview)
                </h3>
                <input
                  type="text"
                  value={bizMeta.name}
                  onChange={(e) => setBizMeta((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Business Name"
                  className="w-full px-3 py-1.5 text-xs border rounded-lg"
                />
                <input
                  type="text"
                  value={design.tagline}
                  onChange={(e) => setDesign((p) => ({ ...p, tagline: e.target.value }))}
                  placeholder="Tagline"
                  className="w-full px-3 py-1.5 text-xs border rounded-lg"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={bizMeta.phone}
                    onChange={(e) => setBizMeta((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="Phone"
                    className="px-3 py-1.5 text-xs border rounded-lg"
                  />
                  <input
                    type="text"
                    value={bizMeta.email}
                    onChange={(e) => setBizMeta((p) => ({ ...p, email: e.target.value }))}
                    placeholder="Email"
                    className="px-3 py-1.5 text-xs border rounded-lg"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={bizMeta.address}
                    onChange={(e) => setBizMeta((p) => ({ ...p, address: e.target.value }))}
                    placeholder="Address"
                    className="px-3 py-1.5 text-xs border rounded-lg"
                  />
                  <input
                    type="text"
                    value={bizMeta.gstin}
                    onChange={(e) => setBizMeta((p) => ({ ...p, gstin: e.target.value }))}
                    placeholder="GSTIN"
                    className="px-3 py-1.5 text-xs border rounded-lg"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-extrabold uppercase text-amber-700 border-b pb-1">
                  Invoice &amp; Client
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={draftBill.billNo}
                    onChange={(e) => setDraftBill((p) => ({ ...p, billNo: e.target.value }))}
                    placeholder="Invoice No"
                    className="px-3 py-1.5 text-xs border rounded-lg"
                  />
                  <input
                    type="date"
                    value={draftBill.date}
                    onChange={(e) => setDraftBill((p) => ({ ...p, date: e.target.value }))}
                    className="px-3 py-1.5 text-xs border rounded-lg"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={draftBill.clientName}
                    onChange={(e) => setDraftBill((p) => ({ ...p, clientName: e.target.value }))}
                    placeholder="Client Name"
                    className="px-3 py-1.5 text-xs border rounded-lg"
                  />
                  <input
                    type="text"
                    value={draftBill.phone}
                    onChange={(e) => setDraftBill((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="Client Phone"
                    className="px-3 py-1.5 text-xs border rounded-lg"
                  />
                </div>
                <input
                  type="text"
                  value={draftBill.address}
                  onChange={(e) => setDraftBill((p) => ({ ...p, address: e.target.value }))}
                  placeholder="Client Address"
                  className="w-full px-3 py-1.5 text-xs border rounded-lg"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={draftBill.artistName || ''}
                    onChange={(e) => setDraftBill((p) => ({ ...p, artistName: e.target.value }))}
                    placeholder="Artist / Operator"
                    className="px-3 py-1.5 text-xs border rounded-lg"
                  />
                  <select
                    value={draftBill.statusOverride || 'AUTO'}
                    onChange={(e) =>
                      setDraftBill((p) => ({
                        ...p,
                        statusOverride: e.target.value as 'AUTO' | 'PAID' | 'PARTIAL' | 'UNPAID',
                      }))
                    }
                    className="px-3 py-1.5 text-xs border rounded-lg bg-white"
                  >
                    <option value="AUTO">Status: Auto</option>
                    <option value="PAID">PAID</option>
                    <option value="PARTIAL">PARTIAL</option>
                    <option value="UNPAID">UNPAID</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between border-b pb-1">
                  <h3 className="text-xs font-extrabold uppercase text-amber-700">Line Items</h3>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftBill((p) => ({
                        ...p,
                        items: [
                          ...p.items,
                          {
                            id: `row_${Date.now()}`,
                            desc: 'NEW SERVICE',
                            extraDesc: '',
                            qty: 1,
                            rate: 500,
                            hsn: '',
                            sku: '',
                            size: '',
                            unit: 'pcs',
                            discPct: 0,
                            taxPct: 0,
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-900 text-white text-[11px] font-bold cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Add Item
                  </button>
                </div>
                <div className="space-y-2">
                  {draftBill.items.map((it, idx) => (
                    <div key={it.id || idx} className="p-2.5 border rounded-lg bg-slate-50 space-y-1.5">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={it.desc}
                          onChange={(e) =>
                            setDraftBill((p) => ({
                              ...p,
                              items: p.items.map((r, i) => (i === idx ? { ...r, desc: e.target.value } : r)),
                            }))
                          }
                          placeholder="Description"
                          className="flex-1 px-2 py-1 text-xs border rounded bg-white font-semibold"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setDraftBill((p) => ({
                              ...p,
                              items: p.items.filter((_, i) => i !== idx),
                            }))
                          }
                          className="text-rose-600 px-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <input
                        type="text"
                        value={it.extraDesc || ''}
                        onChange={(e) =>
                          setDraftBill((p) => ({
                            ...p,
                            items: p.items.map((r, i) =>
                              i === idx ? { ...r, extraDesc: e.target.value } : r
                            ),
                          }))
                        }
                        placeholder="Extra description / note (optional)"
                        className="w-full px-2 py-1 text-[11px] border rounded bg-white"
                      />
                      <div className="grid grid-cols-3 gap-1.5">
                        <input
                          type="number"
                          value={it.qty}
                          onChange={(e) =>
                            setDraftBill((p) => ({
                              ...p,
                              items: p.items.map((r, i) =>
                                i === idx ? { ...r, qty: Number(e.target.value) || 0 } : r
                              ),
                            }))
                          }
                          placeholder="Qty"
                          className="px-2 py-1 text-xs border rounded bg-white"
                        />
                        <input
                          type="number"
                          value={it.rate}
                          onChange={(e) =>
                            setDraftBill((p) => ({
                              ...p,
                              items: p.items.map((r, i) =>
                                i === idx ? { ...r, rate: Number(e.target.value) || 0 } : r
                              ),
                            }))
                          }
                          placeholder="Rate"
                          className="px-2 py-1 text-xs border rounded bg-white"
                        />
                        <input
                          type="text"
                          value={it.hsn || ''}
                          onChange={(e) =>
                            setDraftBill((p) => ({
                              ...p,
                              items: p.items.map((r, i) => (i === idx ? { ...r, hsn: e.target.value } : r)),
                            }))
                          }
                          placeholder="HSN"
                          className="px-2 py-1 text-xs border rounded bg-white"
                        />
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        <input
                          type="text"
                          value={it.sku || ''}
                          onChange={(e) =>
                            setDraftBill((p) => ({
                              ...p,
                              items: p.items.map((r, i) => (i === idx ? { ...r, sku: e.target.value } : r)),
                            }))
                          }
                          placeholder="SKU"
                          className="px-2 py-1 text-[11px] border rounded bg-white"
                        />
                        <input
                          type="text"
                          value={it.size || ''}
                          onChange={(e) =>
                            setDraftBill((p) => ({
                              ...p,
                              items: p.items.map((r, i) => (i === idx ? { ...r, size: e.target.value } : r)),
                            }))
                          }
                          placeholder="Size"
                          className="px-2 py-1 text-[11px] border rounded bg-white"
                        />
                        <input
                          type="number"
                          value={it.discPct || 0}
                          onChange={(e) =>
                            setDraftBill((p) => ({
                              ...p,
                              items: p.items.map((r, i) =>
                                i === idx ? { ...r, discPct: Number(e.target.value) || 0 } : r
                              ),
                            }))
                          }
                          placeholder="Disc%"
                          className="px-2 py-1 text-[11px] border rounded bg-white"
                        />
                        <input
                          type="number"
                          value={it.taxPct || 0}
                          onChange={(e) =>
                            setDraftBill((p) => ({
                              ...p,
                              items: p.items.map((r, i) =>
                                i === idx ? { ...r, taxPct: Number(e.target.value) || 0 } : r
                              ),
                            }))
                          }
                          placeholder="Tax%"
                          className="px-2 py-1 text-[11px] border rounded bg-white"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-extrabold uppercase text-amber-700 border-b pb-1">
                  Extra Charges, Payment &amp; Tax
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-[11px] font-semibold">
                    Discount ({draftBill.discMode === 'pct' ? '%' : '₹'})
                    <input
                      type="number"
                      min={0}
                      value={draftBill.discVal}
                      onChange={(e) => setDraftBill((p) => ({ ...p, discVal: Number(e.target.value) || 0 }))}
                      className="w-full px-2.5 py-1.5 text-xs border rounded-lg"
                    />
                  </label>
                  <label className="text-[11px] font-semibold">
                    Advance Paid (₹)
                    <input
                      type="number"
                      min={0}
                      value={draftBill.advance}
                      onChange={(e) => setDraftBill((p) => ({ ...p, advance: Number(e.target.value) || 0 }))}
                      className="w-full px-2.5 py-1.5 text-xs border rounded-lg"
                    />
                  </label>
                  <label className="text-[11px] font-semibold">
                    Travelling Charge (₹)
                    <input
                      type="number"
                      min={0}
                      value={draftBill.travelCharge}
                      onChange={(e) =>
                        setDraftBill((p) => ({ ...p, travelCharge: Number(e.target.value) || 0 }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs border rounded-lg"
                    />
                  </label>
                  <label className="text-[11px] font-semibold">
                    Extra Packing (₹)
                    <input
                      type="number"
                      min={0}
                      value={draftBill.packingCharge}
                      onChange={(e) =>
                        setDraftBill((p) => ({ ...p, packingCharge: Number(e.target.value) || 0 }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs border rounded-lg"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-2 items-center pt-1">
                  <label className="text-[11px] font-semibold">
                    GST % (0 = Off)
                    <input
                      type="number"
                      min={0}
                      max={28}
                      value={draftBill.gstPct}
                      onChange={(e) => setDraftBill((p) => ({ ...p, gstPct: Number(e.target.value) || 0 }))}
                      className="w-full px-2.5 py-1.5 text-xs border rounded-lg"
                    />
                  </label>
                  <label className="flex items-center gap-2 text-xs font-semibold pt-4 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(draftBill.showQr || design.showQr)}
                      onChange={(e) => {
                        setDraftBill((p) => ({ ...p, showQr: e.target.checked }));
                        setDesign((p) => ({ ...p, showQr: e.target.checked }));
                      }}
                      className="w-4 h-4 accent-amber-600"
                    />
                    Show UPI QR Code
                  </label>
                </div>
                <input
                  type="text"
                  value={draftBill.upiId || ''}
                  onChange={(e) => setDraftBill((p) => ({ ...p, upiId: e.target.value }))}
                  placeholder="UPI ID (e.g. merchant@okaxis)"
                  className="w-full px-3 py-1.5 text-xs border rounded-lg"
                />
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-extrabold uppercase text-amber-700 border-b pb-1">
                  Aftercare / Terms Notes
                </h3>
                <input
                  type="text"
                  value={draftBill.notesTitle || design.notesTitle}
                  onChange={(e) => {
                    setDraftBill((p) => ({ ...p, notesTitle: e.target.value }));
                    setDesign((p) => ({ ...p, notesTitle: e.target.value }));
                  }}
                  className="w-full px-3 py-1.5 text-xs border rounded-lg font-bold"
                />
                <textarea
                  rows={5}
                  value={draftBill.termsNote ?? bs.terms ?? ''}
                  onChange={(e) => setDraftBill((p) => ({ ...p, termsNote: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border rounded-lg"
                />
              </div>
            </div>

            {onSaveBillChanges && (
              <div className="p-3 border-t bg-slate-50">
                <button
                  type="button"
                  disabled={isSavingBill}
                  onClick={() => void handleSaveBillFromDrawer()}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  {isSavingBill ? 'Saving Bill...' : 'Save Changes to Bill Book'}
                </button>
              </div>
            )}
          </aside>
        </>
      )}

      {/* ==================== LIVE SIGNATURE PAD MODAL ==================== */}
      {signOpen && (
        <div className="dmb-no-print fixed inset-0 bg-black/65 z-[2050] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden text-slate-900">
            <div className="px-4 py-3 bg-slate-950 text-white flex items-center justify-between">
              <h3 className="text-sm font-bold text-amber-300">Draw Live Signature</h3>
              <button type="button" onClick={() => setSignOpen(false)} className="text-slate-300 hover:text-white p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div className="border-2 border-dashed border-slate-300 rounded-xl bg-slate-50 overflow-hidden">
                <canvas
                  ref={canvasRef}
                  onMouseDown={handleStartDraw}
                  onMouseMove={handleMoveDraw}
                  onMouseUp={handleEndDraw}
                  onMouseLeave={handleEndDraw}
                  onTouchStart={(e) => {
                    e.preventDefault();
                    handleStartDraw(e);
                  }}
                  onTouchMove={(e) => {
                    e.preventDefault();
                    handleMoveDraw(e);
                  }}
                  onTouchEnd={handleEndDraw}
                  className="w-full h-44 block touch-none cursor-crosshair"
                />
              </div>
              <div className="flex justify-between">
                <button
                  type="button"
                  onClick={handleClearCanvas}
                  className="px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer hover:bg-slate-100"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => void handleApplySignature()}
                  className="px-4 py-1.5 rounded-lg bg-slate-950 text-white text-xs font-bold cursor-pointer hover:bg-slate-800"
                >
                  Apply Signature
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(studioContent, document.body);
}
