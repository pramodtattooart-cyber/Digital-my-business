'use client';

import type { Firestore } from 'firebase/firestore';
import {
  addDoc,
  collection,
  doc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import type { BusinessDetails } from '@/context/app-state-provider';
import {
  buildClientContactId,
  LOCAL_BILLS_KEY,
  readLocalBillsRaw,
  readLocalContacts,
  readLocalTopups,
  readLocalWithdrawals,
  upsertLocalContact,
} from '@/lib/client-wallet-sync';
import {
  type LocalCatalogItem,
  readLocalCatalogItems,
  upsertLocalCatalogItem,
} from '@/lib/local-catalog-store';

export const EXPENSES_LOCAL_KEY = 'dmb_billbook_pro_expenses_v1';
export const BILLS_UPDATED_EVENT = 'dmb:bills-updated';
export const EXPENSES_UPDATED_EVENT = 'dmb:expenses-updated';

export const VALID_APP_PAGES = [
  'Home',
  'Business Hub',
  'Bill Book',
  'Purchase Register',
  'Catalog',
  'My Catalogue',
  'Appointments',
  'Booking',
  'Client Book',
  'Staff Management',
  'Service Book',
  'Promotion Hub',
  'Multi Social Media Post',
  'AI Design Studio',
  'Special Design AI Agent',
  'AI Visual Counter',
  'Daily Report',
  'Finance',
  'Diary / Notes',
  'Tasks',
  'Documents',
  'Reminders',
  'Stock Management',
  'Calculator',
  'My Vault',
  'Settings',
  'Profile',
  'Chat',
  'My Wallet',
  'PRO version',
] as const;

export type AgentActionType =
  | 'CREATE_BILL'
  | 'ADD_EXPENSE'
  | 'ADD_CATALOG_ITEM'
  | 'UPDATE_CATALOG_ITEM'
  | 'ADD_CLIENT'
  | 'ADD_APPOINTMENT'
  | 'UPDATE_PROFILE'
  | 'OPEN_PAGE';

export interface AgentActionBillItem {
  desc: string;
  qty: number;
  rate: number;
  extraDesc?: string;
}

export interface AgentAction {
  type: AgentActionType;
  label?: string;
  // CREATE_BILL
  clientName?: string;
  phone?: string;
  address?: string;
  hub?: string;
  billDate?: string;
  items?: AgentActionBillItem[];
  discMode?: 'flat' | 'pct';
  discVal?: number;
  travelCharge?: number;
  packingCharge?: number;
  gstPct?: number;
  advance?: number;
  artistName?: string;
  termsNote?: string;
  // ADD_EXPENSE
  expenseAmount?: number;
  expenseCategory?: string;
  expenseBranch?: string;
  expenseDesc?: string;
  expenseDate?: string;
  // ADD_CATALOG_ITEM / UPDATE_CATALOG_ITEM
  itemId?: string;
  itemName?: string;
  itemType?: 'Product' | 'Service' | string;
  itemPrice?: number;
  itemMrp?: number;
  itemCategory?: string;
  itemDescription?: string;
  itemStock?: string;
  itemUnit?: string;
  itemGstRate?: string;
  // ADD_CLIENT
  clientEmail?: string;
  clientCity?: string;
  clientNotes?: string;
  // ADD_APPOINTMENT
  appointmentDate?: string;
  appointmentTime?: string;
  serviceName?: string;
  appointmentNotes?: string;
  // UPDATE_PROFILE
  profileName?: string;
  profileOwnerName?: string;
  profileTagline?: string;
  profileCategory?: string;
  profileDescription?: string;
  profilePhone?: string;
  profileEmail?: string;
  profileWebsite?: string;
  profileAddress?: string;
  profileCity?: string;
  profileState?: string;
  profilePincode?: string;
  profileUpiId?: string;
  profileGstin?: string;
  profileWhatsapp?: string;
  // OPEN_PAGE
  targetPage?: string;
}

export interface ExecutedActionResult {
  ok: boolean;
  type: AgentActionType;
  summary: string;
  details?: string;
  targetPage?: string;
  recordId?: string;
  billNo?: string;
  amount?: number;
}

export interface LiveAppSnapshot {
  capturedAt: string;
  vendorProfile: {
    name: string;
    ownerName: string;
    tagline: string;
    category: string;
    phone: string;
    email: string;
    website: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    upiId: string;
    gstin: string;
    whatsapp: string;
  };
  wallet: {
    balance: number;
    totalTopups: number;
    pendingWithdrawals: number;
  };
  billsSummary: {
    totalBills: number;
    totalBilledAmount: number;
    totalCollected: number;
    totalPendingDues: number;
    recentBills: Array<{
      billNo: string;
      date: string;
      clientName: string;
      phone: string;
      grandTotal: number;
      advance: number;
      balanceDue: number;
      status: string;
    }>;
  };
  expensesSummary: {
    totalExpensesCount: number;
    totalExpenseAmount: number;
    estimatedNetProfit: number;
    recentExpenses: Array<{
      date: string;
      category: string;
      desc: string;
      amount: number;
      branch: string;
    }>;
  };
  catalogSummary: {
    totalItems: number;
    items: Array<{
      id: string;
      name: string;
      type: string;
      price: string;
      category: string;
      stock: string;
    }>;
  };
  clientsSummary: {
    totalClients: number;
    clients: Array<{
      name: string;
      phone: string;
      city: string;
      lifetimeValue: number;
    }>;
  };
  appointmentsSummary: {
    totalAppointments: number;
    upcoming: Array<{
      clientName: string;
      service: string;
      date: string;
      time: string;
      status: string;
    }>;
  };
  availablePages: string[];
}

export interface AgentExecutionContext {
  firestore: Firestore | null;
  uid: string | null;
  useCloud: boolean;
  businessDetails: BusinessDetails;
  setBusinessDetails: (details: BusinessDetails) => void;
  appointments: any[];
  setAppointments: (apps: any[]) => void;
  contacts: any[];
  walletBalance: number;
  setHomeScreen: (screen: string) => void;
  onProfileUpdated?: (next: BusinessDetails) => void;
}

function safeNum(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function formatINR(n: number): string {
  const num = Number.isFinite(n) ? n : 0;
  return `₹${Math.round(num).toLocaleString('en-IN')}`;
}

function calcBillTotals(params: {
  items: AgentActionBillItem[];
  discMode: 'flat' | 'pct';
  discVal: number;
  travelCharge: number;
  packingCharge: number;
  gstPct: number;
  advance: number;
}) {
  const subtotal = params.items.reduce(
    (sum, it) => sum + Math.max(0, safeNum(it.qty, 1)) * Math.max(0, safeNum(it.rate, 0)),
    0
  );
  const rawDisc = Math.max(0, safeNum(params.discVal, 0));
  const disc =
    params.discMode === 'pct'
      ? Math.min(subtotal, Math.round((subtotal * Math.min(rawDisc, 100)) / 100))
      : Math.min(subtotal, rawDisc);
  const taxable = Math.max(0, subtotal - disc);
  const travelCharge = Math.max(0, safeNum(params.travelCharge, 0));
  const packingCharge = Math.max(0, safeNum(params.packingCharge, 0));
  const gstPct = Math.max(0, Math.min(100, safeNum(params.gstPct, 0)));
  const gstAmt = Math.round((taxable * gstPct) / 100);
  const grandTotal = Math.round(taxable + travelCharge + packingCharge + gstAmt);
  const advance = Math.max(0, safeNum(params.advance, 0));
  const balance = Math.max(0, grandTotal - advance);
  return { subtotal, disc, taxable, travelCharge, packingCharge, gstPct, gstAmt, grandTotal, advance, balance };
}

function readLocalExpensesRaw(): any[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(EXPENSES_LOCAL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalBillsRaw(items: any[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_BILLS_KEY, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent(BILLS_UPDATED_EVENT));
    window.dispatchEvent(new CustomEvent('dmb:wallet-updated'));
  } catch {
    // ignore storage quota errors
  }
}

function writeLocalExpensesRaw(items: any[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(EXPENSES_LOCAL_KEY, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent(EXPENSES_UPDATED_EVENT));
    window.dispatchEvent(new CustomEvent('dmb:wallet-updated'));
  } catch {
    // ignore storage quota errors
  }
}

export async function buildLiveAppSnapshot(ctx: AgentExecutionContext): Promise<LiveAppSnapshot> {
  let rawBills = readLocalBillsRaw();
  let rawExpenses = readLocalExpensesRaw();
  let rawCatalog: any[] = readLocalCatalogItems();
  let rawContacts: any[] = [...readLocalContacts(), ...(Array.isArray(ctx.contacts) ? ctx.contacts : [])];

  if (ctx.useCloud && ctx.firestore && ctx.uid) {
    try {
      const [invSnap, expSnap, itemSnap, contactSnap] = await Promise.all([
        getDocs(query(collection(ctx.firestore, 'users', ctx.uid, 'invoices'), limit(40))).catch(() => null),
        getDocs(query(collection(ctx.firestore, 'users', ctx.uid, 'expenses'), limit(40))).catch(() => null),
        getDocs(query(collection(ctx.firestore, 'users', ctx.uid, 'items'), limit(50))).catch(() => null),
        getDocs(query(collection(ctx.firestore, 'users', ctx.uid, 'contacts'), limit(40))).catch(() => null),
      ]);
      if (invSnap && !invSnap.empty) {
        rawBills = invSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      }
      if (expSnap && !expSnap.empty) {
        rawExpenses = expSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      }
      if (itemSnap && !itemSnap.empty) {
        rawCatalog = itemSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      }
      if (contactSnap && !contactSnap.empty) {
        rawContacts = contactSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      }
    } catch {
      // fall back cleanly to local cache
    }
  }

  // Deduplicate contacts by phone or id
  const seenContact = new Set<string>();
  const uniqueContacts = rawContacts.filter((c) => {
    const key = String(c?.id || c?.phone1 || c?.phone || c?.name || '').toLowerCase();
    if (!key || seenContact.has(key)) return false;
    seenContact.add(key);
    return true;
  });

  // Compute bills summary safely
  let totalBilled = 0;
  let totalCollected = 0;
  let totalPending = 0;
  const recentBills = rawBills
    .map((b) => {
      const items: AgentActionBillItem[] = Array.isArray(b?.items)
        ? b.items.map((it: any) => ({
            desc: String(it?.desc || it?.name || 'Service'),
            qty: Math.max(1, safeNum(it?.qty, 1)),
            rate: Math.max(0, safeNum(it?.rate, 0)),
          }))
        : [];
      const math = calcBillTotals({
        items,
        discMode: b?.discMode === 'pct' ? 'pct' : 'flat',
        discVal: safeNum(b?.discVal, 0),
        travelCharge: safeNum(b?.travelCharge ?? b?.travellingCharge, 0),
        packingCharge: safeNum(b?.packingCharge ?? b?.extraPackingCharge, 0),
        gstPct: safeNum(b?.gstPct, 0),
        advance: safeNum(b?.advance ?? b?.paidAmount ?? b?.advancePaid, 0),
      });
      const grandTotal = safeNum(b?.grandTotal ?? b?.totalAmount, math.grandTotal);
      const advance = safeNum(b?.advance ?? b?.paidAmount ?? b?.advancePaid, math.advance);
      const balanceDue = Math.max(0, safeNum(b?.balanceDue, grandTotal - advance));
      totalBilled += grandTotal;
      totalCollected += advance;
      totalPending += balanceDue;
      return {
        billNo: String(b?.billNo || b?.invoiceNumber || b?.id || 'BILL'),
        date: String(b?.date || '').slice(0, 10),
        clientName: String(b?.clientName || b?.customerName || b?.name || 'Walk-In Client').slice(0, 80),
        phone: String(b?.phone || b?.customerPhone || '').slice(0, 20),
        grandTotal,
        advance,
        balanceDue,
        status: balanceDue <= 0 ? 'PAID' : advance > 0 ? 'PARTIAL' : 'UNPAID',
      };
    })
    .slice(0, 10);

  // Expenses summary
  let totalExp = 0;
  const recentExpenses = rawExpenses
    .map((e) => {
      const amount = Math.max(0, safeNum(e?.amount, 0));
      totalExp += amount;
      return {
        date: String(e?.date || '').slice(0, 10),
        category: String(e?.category || e?.name || 'General').slice(0, 40),
        desc: String(e?.desc || e?.title || e?.notes || '').slice(0, 80),
        amount,
        branch: String(e?.branch || e?.storeName || '').slice(0, 40),
      };
    })
    .slice(0, 8);

  // Wallet balance calculation
  const localTopups = readLocalTopups();
  const localWithdrawals = readLocalWithdrawals();
  const totalTopups = localTopups.reduce((s, t) => s + safeNum(t?.amount, 0), 0);
  const pendingWithdrawals = localWithdrawals
    .filter((w) => w?.status === 'pending')
    .reduce((s, w) => s + safeNum(w?.amount, 0), 0);
  const effectiveWalletBalance =
    safeNum(ctx.walletBalance, 0) > 0
      ? safeNum(ctx.walletBalance, 0)
      : Math.max(0, Math.round(totalCollected + totalTopups - totalExp));

  const bd = ctx.businessDetails || ({ name: 'My Business', address: '' } as BusinessDetails);

  return {
    capturedAt: new Date().toISOString(),
    vendorProfile: {
      name: String(bd.name || 'My Business').slice(0, 120),
      ownerName: String(bd.ownerName || '').slice(0, 80),
      tagline: String(bd.tagline || '').slice(0, 120),
      category: String(bd.category || '').slice(0, 60),
      phone: String(bd.phone || '').slice(0, 30),
      email: String(bd.email || '').slice(0, 100),
      website: String(bd.website || '').slice(0, 120),
      address: String(bd.address || '').slice(0, 200),
      city: String(bd.city || '').slice(0, 60),
      state: String(bd.state || '').slice(0, 60),
      pincode: String(bd.pincode || '').slice(0, 12),
      upiId: String(bd.upiId || '').slice(0, 100),
      gstin: String(bd.tax?.gstin || '').slice(0, 30),
      whatsapp: String(bd.socialLinks?.whatsapp || bd.phone || '').slice(0, 40),
    },
    wallet: {
      balance: effectiveWalletBalance,
      totalTopups,
      pendingWithdrawals,
    },
    billsSummary: {
      totalBills: rawBills.length,
      totalBilledAmount: Math.round(totalBilled),
      totalCollected: Math.round(totalCollected),
      totalPendingDues: Math.round(totalPending),
      recentBills,
    },
    expensesSummary: {
      totalExpensesCount: rawExpenses.length,
      totalExpenseAmount: Math.round(totalExp),
      estimatedNetProfit: Math.round(totalCollected - totalExp),
      recentExpenses,
    },
    catalogSummary: {
      totalItems: rawCatalog.length,
      items: rawCatalog.slice(0, 25).map((it) => ({
        id: String(it?.id || ''),
        name: String(it?.name || 'Item').slice(0, 60),
        type: String(it?.type || 'Product'),
        price: String(it?.price ?? '0'),
        category: String(it?.category || 'General').slice(0, 40),
        stock: String(it?.stock || 'In Stock').slice(0, 24),
      })),
    },
    clientsSummary: {
      totalClients: uniqueContacts.length,
      clients: uniqueContacts.slice(0, 20).map((c) => ({
        name: String(c?.name || 'Client').slice(0, 60),
        phone: String(c?.phone1 || c?.phone || '').slice(0, 20),
        city: String(c?.city || '').slice(0, 40),
        lifetimeValue: Math.round(safeNum(c?.lifetimeValue, 0)),
      })),
    },
    appointmentsSummary: {
      totalAppointments: Array.isArray(ctx.appointments) ? ctx.appointments.length : 0,
      upcoming: (Array.isArray(ctx.appointments) ? ctx.appointments : []).slice(0, 10).map((a: any) => ({
        clientName: String(a?.clientName || a?.customerName || a?.name || 'Client').slice(0, 50),
        service: String(a?.service || a?.serviceName || a?.title || 'Appointment').slice(0, 60),
        date: String(a?.date || '').slice(0, 16),
        time: String(a?.time || '').slice(0, 16),
        status: String(a?.status || 'Confirmed'),
      })),
    },
    availablePages: [...VALID_APP_PAGES],
  };
}

export async function executeAgentActions(
  actions: AgentAction[],
  ctx: AgentExecutionContext
): Promise<{ results: ExecutedActionResult[]; navigateToPage?: string }> {
  const results: ExecutedActionResult[] = [];
  let navigateToPage: string | undefined;
  const todayIso = new Date().toISOString().slice(0, 10);

  for (const raw of actions.slice(0, 8)) {
    if (!raw || typeof raw !== 'object' || !raw.type) continue;

    try {
      switch (raw.type) {
        case 'CREATE_BILL': {
          const cleanName = String(raw.clientName || 'Walk-In Client').trim().slice(0, 200) || 'Walk-In Client';
          const cleanPhone = String(raw.phone || '').trim().slice(0, 40);
          const cleanAddr = String(raw.address || '').trim().slice(0, 300);
          const rawItems = Array.isArray(raw.items) && raw.items.length > 0 ? raw.items : [];
          const cleanItems =
            rawItems.length > 0
              ? rawItems.slice(0, 30).map((it, idx) => ({
                  id: `item-${Date.now()}-${idx + 1}`,
                  desc: String(it?.desc || 'Service').trim().slice(0, 200) || 'Service',
                  extraDesc: String(it?.extraDesc || '').trim().slice(0, 500),
                  qty: Math.max(1, safeNum(it?.qty, 1)),
                  rate: Math.max(0, safeNum(it?.rate, 0)),
                }))
              : [];

          if (cleanItems.length === 0) {
            results.push({
              ok: false,
              type: 'CREATE_BILL',
              summary: 'Bill create nahi ho paya — kam se kam 1 item/service aur rate chahiye.',
            });
            break;
          }

          const discMode: 'flat' | 'pct' = raw.discMode === 'pct' ? 'pct' : 'flat';
          const math = calcBillTotals({
            items: cleanItems,
            discMode,
            discVal: safeNum(raw.discVal, 0),
            travelCharge: safeNum(raw.travelCharge, 0),
            packingCharge: safeNum(raw.packingCharge, 0),
            gstPct: safeNum(raw.gstPct, 0),
            advance: safeNum(raw.advance, 0),
          });
          const nowIso = new Date().toISOString();
          const billNo = `BILL-${Math.floor(100000 + Math.random() * 899999)}`;
          const docId = billNo.replace(/[^a-zA-Z0-9_\-\.]/g, '_').slice(0, 120);
          const billDate = /^\d{4}-\d{2}-\d{2}$/.test(String(raw.billDate || ''))
            ? String(raw.billDate)
            : todayIso;

          const record = {
            id: docId,
            billNo,
            date: billDate,
            hub: String(raw.hub || ctx.businessDetails?.city || 'Head Office').slice(0, 80),
            clientName: cleanName,
            phone: cleanPhone,
            address: cleanAddr,
            items: cleanItems,
            discMode,
            discVal: Math.max(0, safeNum(raw.discVal, 0)),
            travelCharge: math.travelCharge,
            packingCharge: math.packingCharge,
            gstPct: math.gstPct,
            advance: math.advance,
            artistName: String(raw.artistName || ctx.businessDetails?.ownerName || '').slice(0, 100),
            termsNote: String(raw.termsNote || '').slice(0, 3000),
            upiId: ctx.businessDetails?.upiId || '',
            showQr: Boolean(ctx.businessDetails?.upiId),
            createdAt: nowIso,
            updatedAt: nowIso,
          };

          const statusLabel = math.balance <= 0 ? 'PAID' : math.advance > 0 ? 'PARTIAL' : 'UNPAID';
          const firestorePayload = {
            ...record,
            name: cleanName,
            title: `Bill #${billNo}`,
            status: statusLabel,
            notes: cleanAddr.slice(0, 500),
            invoiceNumber: billNo,
            customerName: cleanName,
            customerPhone: cleanPhone,
            storeName: record.hub,
            branch: record.hub,
            subtotal: math.subtotal,
            discountAmount: math.disc,
            travellingCharge: math.travelCharge,
            extraPackingCharge: math.packingCharge,
            gstAmount: math.gstAmt,
            grandTotal: math.grandTotal,
            totalAmount: math.grandTotal,
            paidAmount: math.advance,
            advancePaid: math.advance,
            balanceDue: math.balance,
          };

          // Write to local cache always so Guest Mode & instant cross-screen sync work seamlessly
          const existingLocal = readLocalBillsRaw();
          writeLocalBillsRaw([record, ...existingLocal.filter((b) => b?.id !== docId)]);

          // Also write to Cloud Firestore if authenticated
          if (ctx.useCloud && ctx.firestore && ctx.uid) {
            await setDoc(doc(ctx.firestore, 'users', ctx.uid, 'invoices', docId), firestorePayload, {
              merge: true,
            });
          }

          // Auto-sync client to Client Book
          if (cleanName !== 'Walk-In Client' || cleanPhone.replace(/\D/g, '').length >= 4) {
            const contactId = buildClientContactId(cleanPhone, cleanName);
            const contactNote = `Auto-saved from AI Bill #${billNo} (${formatINR(math.grandTotal)})`.slice(0, 500);
            upsertLocalContact(
              {
                id: contactId,
                name: cleanName.toUpperCase(),
                title: 'Bill Book Client',
                phone1: cleanPhone,
                address: cleanAddr,
                whatsappStatus: 'Opted In',
                status: 'Active',
                tags: ['Bill Book', 'AI Agent'],
                lastVisit: billDate,
                lastBillNo: billNo,
                lastBillAmount: math.grandTotal,
                lifetimeValue: math.grandTotal,
                healthScore: 100,
                notes: contactNote,
                source: 'ai_agent_bill',
                createdAt: nowIso,
                updatedAt: nowIso,
              },
              { accumulateLtv: true, billDelta: math.grandTotal }
            );
            if (ctx.useCloud && ctx.firestore && ctx.uid) {
              await setDoc(
                doc(ctx.firestore, 'users', ctx.uid, 'contacts', contactId),
                {
                  id: contactId,
                  name: cleanName.toUpperCase(),
                  title: 'Bill Book Client',
                  phone1: cleanPhone,
                  address: cleanAddr,
                  whatsappStatus: 'Opted In',
                  status: 'Active',
                  tags: ['Bill Book', 'AI Agent'],
                  lastVisit: billDate,
                  lastBillNo: billNo,
                  lastBillAmount: math.grandTotal,
                  lifetimeValue: increment(math.grandTotal),
                  healthScore: 100,
                  notes: contactNote,
                  source: 'ai_agent_bill',
                  updatedAt: serverTimestamp(),
                  createdAt: serverTimestamp(),
                },
                { merge: true }
              ).catch(() => {});
            }
          }

          results.push({
            ok: true,
            type: 'CREATE_BILL',
            summary: `Real Bill #${billNo} Bill Book mein save ho gaya!`,
            details: `${cleanName} • ${cleanItems.map((i) => `${i.desc} (${i.qty}×${formatINR(i.rate)})`).join(', ')} • Total ${formatINR(math.grandTotal)} • Paid ${formatINR(math.advance)} • Due ${formatINR(math.balance)} (${statusLabel})`,
            targetPage: 'Bill Book',
            recordId: docId,
            billNo,
            amount: math.grandTotal,
          });
          break;
        }

        case 'ADD_EXPENSE': {
          const amount = Math.round(Math.max(0, safeNum(raw.expenseAmount, 0)));
          if (amount <= 0) {
            results.push({
              ok: false,
              type: 'ADD_EXPENSE',
              summary: 'Expense add karne ke liye valid amount chahiye.',
            });
            break;
          }
          const nowIso = new Date().toISOString();
          const docId = `EXP-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 90 + 10)}`;
          const expDate = /^\d{4}-\d{2}-\d{2}$/.test(String(raw.expenseDate || ''))
            ? String(raw.expenseDate)
            : todayIso;
          const category = String(raw.expenseCategory || 'Office / Rent').trim().slice(0, 60);
          const branch = String(raw.expenseBranch || ctx.businessDetails?.city || 'Head Office').trim().slice(0, 60);
          const desc = String(raw.expenseDesc || category).trim().slice(0, 200);

          const record = {
            id: docId,
            date: expDate,
            amount,
            category,
            branch,
            desc,
            createdAt: nowIso,
          };

          writeLocalExpensesRaw([record, ...readLocalExpensesRaw()]);

          if (ctx.useCloud && ctx.firestore && ctx.uid) {
            await setDoc(
              doc(ctx.firestore, 'users', ctx.uid, 'expenses', docId),
              {
                ...record,
                name: category,
                title: desc,
                status: 'RECORDED',
                notes: `${desc} (${branch})`.slice(0, 500),
                storeName: branch,
              },
              { merge: true }
            );
          }

          results.push({
            ok: true,
            type: 'ADD_EXPENSE',
            summary: `Expense ${formatINR(amount)} Finance mein add ho gaya!`,
            details: `${category} • ${desc} • ${expDate}`,
            targetPage: 'Finance',
            recordId: docId,
            amount,
          });
          break;
        }

        case 'ADD_CATALOG_ITEM': {
          const itemName = String(raw.itemName || '').trim().slice(0, 120);
          if (!itemName) {
            results.push({
              ok: false,
              type: 'ADD_CATALOG_ITEM',
              summary: 'Catalog item add karne ke liye naam chahiye.',
            });
            break;
          }
          const nowMs = Date.now();
          const priceStr = String(Math.max(0, safeNum(raw.itemPrice, 0)));
          const mrpStr = String(Math.max(0, safeNum(raw.itemMrp, safeNum(raw.itemPrice, 0))));
          const payload: Record<string, any> = {
            name: itemName,
            type: raw.itemType === 'Service' ? 'Service' : 'Product',
            sku: `AI-${nowMs.toString().slice(-6)}`,
            category: String(raw.itemCategory || 'General').trim().slice(0, 60),
            description: String(raw.itemDescription || '').trim().slice(0, 800),
            images: [],
            mrp: mrpStr,
            price: priceStr,
            gstRate: String(raw.itemGstRate || '0').slice(0, 16),
            stock: String(raw.itemStock || 'In Stock').trim().slice(0, 48),
            unit: String(raw.itemUnit || (raw.itemType === 'Service' ? 'service' : 'pcs')).slice(0, 24),
            minOrderQty: '1',
            deliveryType: 'Both Delivery & Pickup',
            variants: [],
            bookingEnabled: raw.itemType === 'Service',
            duration: '',
            serviceMode: '',
            bookingNotes: '',
            status: 'Active',
            isDhamakaOffer: false,
          };

          let savedId = `local-${nowMs}-${Math.random().toString(36).slice(2, 7)}`;
          if (ctx.useCloud && ctx.firestore && ctx.uid) {
            const docRef = await addDoc(collection(ctx.firestore, 'users', ctx.uid, 'items'), {
              ...payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            savedId = docRef.id;
          } else {
            const localRec: LocalCatalogItem = {
              ...(payload as LocalCatalogItem),
              id: savedId,
              createdAtMs: nowMs,
              updatedAtMs: nowMs,
              isLocalOnly: true,
            };
            upsertLocalCatalogItem(localRec);
          }

          results.push({
            ok: true,
            type: 'ADD_CATALOG_ITEM',
            summary: `"${itemName}" Catalog mein add ho gaya!`,
            details: `${payload.type} • ${formatINR(safeNum(priceStr))} • ${payload.category} • ${payload.stock}`,
            targetPage: 'Catalog',
            recordId: savedId,
            amount: safeNum(priceStr),
          });
          break;
        }

        case 'UPDATE_CATALOG_ITEM': {
          const itemId = String(raw.itemId || '').trim();
          const itemName = String(raw.itemName || '').trim().slice(0, 120);
          if (!itemId && !itemName) {
            results.push({
              ok: false,
              type: 'UPDATE_CATALOG_ITEM',
              summary: 'Update karne ke liye catalog item ID ya naam chahiye.',
            });
            break;
          }
          const updates: Record<string, any> = {};
          if (itemName) updates.name = itemName;
          if (raw.itemPrice !== undefined) updates.price = String(Math.max(0, safeNum(raw.itemPrice, 0)));
          if (raw.itemMrp !== undefined) updates.mrp = String(Math.max(0, safeNum(raw.itemMrp, 0)));
          if (raw.itemStock) updates.stock = String(raw.itemStock).slice(0, 48);
          if (raw.itemCategory) updates.category = String(raw.itemCategory).slice(0, 60);
          if (raw.itemDescription) updates.description = String(raw.itemDescription).slice(0, 800);

          const localList = readLocalCatalogItems();
          const localMatch = localList.find(
            (x) => (itemId && x.id === itemId) || (itemName && x.name.toLowerCase() === itemName.toLowerCase())
          );

          if (localMatch) {
            upsertLocalCatalogItem({
              ...localMatch,
              ...updates,
              updatedAtMs: Date.now(),
            });
          }

          const targetCloudId = itemId || (localMatch && !localMatch.id.startsWith('local-') ? localMatch.id : '');
          if (targetCloudId && ctx.useCloud && ctx.firestore && ctx.uid && !targetCloudId.startsWith('local-')) {
            await updateDoc(doc(ctx.firestore, 'users', ctx.uid, 'items', targetCloudId), {
              ...updates,
              updatedAt: serverTimestamp(),
            }).catch(() => {});
          }

          results.push({
            ok: true,
            type: 'UPDATE_CATALOG_ITEM',
            summary: `Catalog item "${itemName || itemId}" update ho gaya!`,
            details: Object.entries(updates)
              .map(([k, v]) => `${k}: ${v}`)
              .join(' • '),
            targetPage: 'Catalog',
            recordId: targetCloudId || localMatch?.id,
          });
          break;
        }

        case 'ADD_CLIENT': {
          const name = String(raw.clientName || '').trim().slice(0, 200);
          const phone = String(raw.phone || '').trim().slice(0, 40);
          if (!name) {
            results.push({
              ok: false,
              type: 'ADD_CLIENT',
              summary: 'Client add karne ke liye naam zaroori hai.',
            });
            break;
          }
          const contactId = buildClientContactId(phone, name);
          const nowIso = new Date().toISOString();
          upsertLocalContact({
            id: contactId,
            name: name.toUpperCase(),
            title: 'Client',
            phone1: phone,
            email: String(raw.clientEmail || '').slice(0, 120),
            city: String(raw.clientCity || '').slice(0, 60),
            address: String(raw.address || '').slice(0, 300),
            whatsappStatus: 'Opted In',
            status: 'Active',
            tags: ['AI Agent'],
            notes: String(raw.clientNotes || 'Added via AI Agent').slice(0, 500),
            source: 'ai_agent',
            createdAt: nowIso,
            updatedAt: nowIso,
          });

          if (ctx.useCloud && ctx.firestore && ctx.uid) {
            await setDoc(
              doc(ctx.firestore, 'users', ctx.uid, 'contacts', contactId),
              {
                id: contactId,
                name: name.toUpperCase(),
                title: 'Client',
                phone1: phone,
                email: String(raw.clientEmail || '').slice(0, 120),
                city: String(raw.clientCity || '').slice(0, 60),
                address: String(raw.address || '').slice(0, 300),
                whatsappStatus: 'Opted In',
                status: 'Active',
                tags: ['AI Agent'],
                notes: String(raw.clientNotes || 'Added via AI Agent').slice(0, 500),
                source: 'ai_agent',
                updatedAt: serverTimestamp(),
                createdAt: serverTimestamp(),
              },
              { merge: true }
            );
          }

          results.push({
            ok: true,
            type: 'ADD_CLIENT',
            summary: `Client "${name}" Client Book mein save ho gaya!`,
            details: [phone, raw.clientCity].filter(Boolean).join(' • ') || 'Added to Client Book',
            targetPage: 'Client Book',
            recordId: contactId,
          });
          break;
        }

        case 'ADD_APPOINTMENT': {
          const clientName = String(raw.clientName || 'Walk-In Client').trim().slice(0, 120);
          const serviceName = String(raw.serviceName || 'Appointment').trim().slice(0, 120);
          const date = /^\d{4}-\d{2}-\d{2}$/.test(String(raw.appointmentDate || ''))
            ? String(raw.appointmentDate)
            : todayIso;
          const time = String(raw.appointmentTime || '11:00 AM').trim().slice(0, 24);
          const appt = {
            id: `appt-${Date.now()}`,
            clientName,
            customerName: clientName,
            phone: String(raw.phone || '').slice(0, 30),
            service: serviceName,
            serviceName,
            date,
            time,
            notes: String(raw.appointmentNotes || 'Booked via AI Agent').slice(0, 300),
            status: 'Confirmed',
            createdAt: new Date().toISOString(),
          };

          const prev = Array.isArray(ctx.appointments) ? ctx.appointments : [];
          ctx.setAppointments([appt, ...prev]);

          if (ctx.useCloud && ctx.firestore && ctx.uid) {
            await addDoc(collection(ctx.firestore, 'users', ctx.uid, 'appointments'), {
              ...appt,
              createdAt: serverTimestamp(),
            }).catch(() => {});
          }

          results.push({
            ok: true,
            type: 'ADD_APPOINTMENT',
            summary: `Appointment book ho gaya: ${clientName} (${date} ${time})`,
            details: serviceName,
            targetPage: 'Appointments',
            recordId: appt.id,
          });
          break;
        }

        case 'UPDATE_PROFILE': {
          const cur = ctx.businessDetails || ({ name: 'My Business', address: '' } as BusinessDetails);
          const next: BusinessDetails = { ...cur };
          const changed: string[] = [];

          const assignStr = (key: keyof BusinessDetails, val: unknown, label: string, maxLen = 180) => {
            if (typeof val === 'string' && val.trim()) {
              (next as any)[key] = val.trim().slice(0, maxLen);
              changed.push(`${label}: ${val.trim().slice(0, 40)}`);
            }
          };

          assignStr('name', raw.profileName, 'Shop Name', 120);
          assignStr('ownerName', raw.profileOwnerName, 'Owner', 80);
          assignStr('tagline', raw.profileTagline, 'Tagline', 140);
          assignStr('category', raw.profileCategory, 'Category', 60);
          assignStr('description', raw.profileDescription, 'Description', 500);
          assignStr('phone', raw.profilePhone, 'Phone', 30);
          assignStr('email', raw.profileEmail, 'Email', 120);
          assignStr('website', raw.profileWebsite, 'Website', 160);
          assignStr('address', raw.profileAddress, 'Address', 250);
          assignStr('city', raw.profileCity, 'City', 60);
          assignStr('state', raw.profileState, 'State', 60);
          assignStr('pincode', raw.profilePincode, 'Pincode', 12);
          assignStr('upiId', raw.profileUpiId, 'UPI ID', 100);

          if (typeof raw.profileGstin === 'string' && raw.profileGstin.trim()) {
            const cleanGst = raw.profileGstin.trim().toUpperCase().slice(0, 20);
            next.tax = {
              enabled: true,
              inclusive: cur.tax?.inclusive ?? false,
              cgst: cur.tax?.cgst ?? 9,
              sgst: cur.tax?.sgst ?? 9,
              igst: cur.tax?.igst ?? 18,
              gstin: cleanGst,
            };
            changed.push(`GSTIN: ${cleanGst}`);
          }

          if (typeof raw.profileWhatsapp === 'string' && raw.profileWhatsapp.trim()) {
            next.socialLinks = {
              ...(cur.socialLinks || {}),
              whatsapp: raw.profileWhatsapp.trim().slice(0, 80),
            };
            changed.push(`WhatsApp: ${raw.profileWhatsapp.trim().slice(0, 30)}`);
          }

          if (changed.length === 0) {
            results.push({
              ok: false,
              type: 'UPDATE_PROFILE',
              summary: 'Profile update karne ke liye koi naya value nahi mila.',
            });
            break;
          }

          ctx.setBusinessDetails(next);
          ctx.onProfileUpdated?.(next);

          try {
            window.localStorage.setItem('dmb_guest_business_details_v1', JSON.stringify(next));
          } catch {
            // ignore
          }

          if (ctx.useCloud && ctx.firestore && ctx.uid) {
            await setDoc(
              doc(ctx.firestore, 'users', ctx.uid),
              { businessDetails: next, updatedAt: serverTimestamp() },
              { merge: true }
            ).catch(() => {});
          }

          results.push({
            ok: true,
            type: 'UPDATE_PROFILE',
            summary: 'Vendor Profile / Settings update ho gaya!',
            details: changed.join(' • '),
            targetPage: 'Settings',
          });
          break;
        }

        case 'OPEN_PAGE': {
          const target = String(raw.targetPage || '').trim();
          const matched = VALID_APP_PAGES.find(
            (p) => p.toLowerCase() === target.toLowerCase()
          );
          if (matched) {
            navigateToPage = matched;
            results.push({
              ok: true,
              type: 'OPEN_PAGE',
              summary: `${matched} open kiya ja raha hai...`,
              targetPage: matched,
            });
          }
          break;
        }

        default:
          break;
      }
    } catch (err) {
      results.push({
        ok: false,
        type: raw.type,
        summary: `Action "${raw.type}" fail hua: ${err instanceof Error ? err.message : 'Unknown error'}`,
      });
    }
  }

  return { results, navigateToPage };
}
