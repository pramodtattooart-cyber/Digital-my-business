import { doc, getDoc, setDoc, type Firestore } from 'firebase/firestore';

export type AiAccessScopeKey =
  | 'billBook'
  | 'finance'
  | 'wallet'
  | 'catalog'
  | 'clients'
  | 'appointments'
  | 'profile'
  | 'reports'
  | 'navigation';

export interface AiAccessScopeMeta {
  key: AiAccessScopeKey;
  label: string;
  hindiHint: string;
  icon: string;
  appPage: string;
  capabilities: string;
}

export const AI_ACCESS_SCOPES: AiAccessScopeMeta[] = [
  {
    key: 'billBook',
    label: 'Bill Book & Invoices',
    hindiHint: 'बिल बनाना, पढ़ना और एडवांस/बकाया देखना',
    icon: '🧾',
    appPage: 'Bill Book',
    capabilities: 'Read bills, Create GST/Non-GST bills, track due balance',
  },
  {
    key: 'finance',
    label: 'Finance & Expenses',
    hindiHint: 'खर्च जोड़ना, प्रॉफिट/लॉस और कैशफ्लो देखना',
    icon: '💰',
    appPage: 'Finance',
    capabilities: 'Read P&L summary, Add expense entries',
  },
  {
    key: 'wallet',
    label: 'Wallet & Payouts',
    hindiHint: 'वॉलेट बैलेंस और पेआउट जानकारी देखना',
    icon: '👛',
    appPage: 'My Wallet',
    capabilities: 'Read live wallet balance & payout status',
  },
  {
    key: 'catalog',
    label: 'Catalog & Stock',
    hindiHint: 'प्रोडक्ट/सर्विस जोड़ना, रेट और स्टॉक अपडेट करना',
    icon: '🛍️',
    appPage: 'Catalog',
    capabilities: 'Read items, Add new items, Update price & stock',
  },
  {
    key: 'clients',
    label: 'Client Book & CRM',
    hindiHint: 'कस्टमर लिस्ट देखना और नया क्लाइंट सेव करना',
    icon: '👥',
    appPage: 'Client Book',
    capabilities: 'Read customer contacts, Add new client records',
  },
  {
    key: 'appointments',
    label: 'Appointments & Bookings',
    hindiHint: 'बुकिंग देखना और नया अपॉइंटमेंट शेड्यूल करना',
    icon: '📅',
    appPage: 'Appointments',
    capabilities: 'Read schedule, Create new bookings',
  },
  {
    key: 'profile',
    label: 'Vendor Profile & Settings',
    hindiHint: 'शॉप का नाम, नंबर, पता, UPI और GSTIN अपडेट करना',
    icon: '⚙️',
    appPage: 'Settings',
    capabilities: 'Read & update business profile fields',
  },
  {
    key: 'reports',
    label: 'Daily Reports & Analytics',
    hindiHint: 'डेली सेल्स, रेवेन्यू और परफॉर्मेंस रिपोर्ट देना',
    icon: '📊',
    appPage: 'Daily Report',
    capabilities: 'Summarize daily/monthly business performance',
  },
  {
    key: 'navigation',
    label: 'App Screen Navigation',
    hindiHint: 'वॉइस या चैट बोलने पर कोई भी पेज खोलना',
    icon: '🧭',
    appPage: 'Home',
    capabilities: 'Open any allowed module inside the app',
  },
];

export interface AiTrainingQaPair {
  id: string;
  question: string;
  answer: string;
}

export interface AiTrainingProfile {
  customInstructions: string;
  businessDetailsKnowledge: string;
  greetingScript: string;
  doRules: string[];
  dontRules: string[];
  qaPairs: AiTrainingQaPair[];
  accessScopes: Record<AiAccessScopeKey, boolean>;
  updatedAt: string;
}

export const AI_TRAINING_UPDATED_EVENT = 'dmb:ai-training-updated';

export const DEFAULT_ACCESS_SCOPES: Record<AiAccessScopeKey, boolean> = {
  billBook: true,
  finance: true,
  wallet: true,
  catalog: true,
  clients: true,
  appointments: true,
  profile: true,
  reports: true,
  navigation: true,
};

export const TRAINING_PRESETS: Array<{
  id: string;
  label: string;
  instructions: string;
  knowledge: string;
  greeting: string;
}> = [
  {
    id: 'sales_operator',
    label: 'Smart Business Operator (Hindi + Hinglish)',
    instructions:
      'Hamesha polite, respectful aur short Hindi/Hinglish mein jawab do. Jab bhi owner bill banane, kharcha likhne, item add karne, appointment book karne ya profile update karne bole, seedha app ke andar asli action execute karo aur clear confirmation do.',
    knowledge:
      'Hamare business mein advance payment milne ke baad hi booking confirm ki jaati hai. Bill mein client ka naam, mobile number, items, qty, rate, advance aur baki balance hamesha clear mention karo.',
    greeting: 'Namaste! Main aapka AI Business Assistant hoon. Bataiye aaj bill, booking, catalog ya report mein kya madad karoon?',
  },
  {
    id: 'customer_care',
    label: 'Customer Reply & Booking Specialist',
    instructions:
      'Customers ko warm, friendly aur trustworthy tone mein reply draft karo. Price poochne par package highlights aur booking slot options do. Discount sirf owner approval ke baad confirm karo.',
    knowledge:
      'Timings, service list, location map link aur booking confirmation advance policy har inquiry ke saath clearly share karo. Urgent bridal/event booking ke liye call reminder suggest karo.',
    greeting: 'Hello ji! Aapka swagat hai. Batayein aapko kaunsi service, price ya booking slot ki jaankari chahiye?',
  },
  {
    id: 'accounts_manager',
    label: 'Strict Billing & Accounts Manager',
    instructions:
      'Har transaction aur report mein sirf live app data ke exact numbers batao. Kabhi koi andaza ya fake amount mat likho. Profit, expenses, dues aur GST ka clean breakdown do.',
    knowledge:
      'Payment modes: Cash, UPI, Bank Transfer. Refunds, staff salary payout aur bulk cancellations ke liye hamesha owner approval maango.',
    greeting: 'Namaste! Aaj ke bills, expenses, pending dues ya profit report dekhne ke liye command dein.',
  },
];

export function createDefaultTrainingProfile(businessName?: string, workingHours?: string): AiTrainingProfile {
  return {
    customInstructions:
      `Main "${businessName || 'My Business'}" ka dedicated AI operator hoon. Owner ke har command ko polite, fast aur accurate tareeke se samjho aur seedha app ke live modules mein kaam karo.`,
    businessDetailsKnowledge: [
      businessName ? `Business Name: ${businessName}` : '',
      workingHours ? `Working Hours: ${workingHours}` : '',
      'Payment Modes: Cash, UPI, Bank Transfer',
      'Booking Policy: Advance payment confirmation recommended.',
    ]
      .filter(Boolean)
      .join('\n'),
    greetingScript: 'Namaste! Main aapki AI assistant hoon. Bolkar ya likhkar koi bhi kaam batayein.',
    doRules: [
      'Always answer in clear Hindi / Hinglish matching user language.',
      'Use live app data for bills, wallet balance, catalog & clients.',
      'Save real bills directly in Bill Book when asked.',
    ],
    dontRules: [
      'Never invent fake amounts, wallet balances, or client phone numbers.',
      'Never confirm refunds or salary payouts without owner approval.',
    ],
    qaPairs: [
      {
        id: 'qa-default-1',
        question: 'Booking confirm kaise hoti hai?',
        answer: 'Date, time aur service finalize karke advance payment receive hote hi booking confirm ki jaati hai.',
      },
    ],
    accessScopes: { ...DEFAULT_ACCESS_SCOPES },
    updatedAt: new Date().toISOString(),
  };
}

export function getTrainingStorageKey(uid?: string | null): string {
  return `dmb_ai_training_profile_v1_${uid || 'guest'}`;
}

export function normalizeTrainingProfile(
  raw: unknown,
  businessName?: string,
  workingHours?: string
): AiTrainingProfile {
  const base = createDefaultTrainingProfile(businessName, workingHours);
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;
  const scopesRaw =
    obj.accessScopes && typeof obj.accessScopes === 'object'
      ? (obj.accessScopes as Record<string, unknown>)
      : {};
  const accessScopes: Record<AiAccessScopeKey, boolean> = { ...DEFAULT_ACCESS_SCOPES };
  for (const meta of AI_ACCESS_SCOPES) {
    if (typeof scopesRaw[meta.key] === 'boolean') {
      accessScopes[meta.key] = scopesRaw[meta.key] as boolean;
    }
  }
  const qaPairs: AiTrainingQaPair[] = Array.isArray(obj.qaPairs)
    ? obj.qaPairs
        .filter((q): q is Record<string, unknown> => typeof q === 'object' && q !== null)
        .map((q, idx) => ({
          id: typeof q.id === 'string' && q.id.trim() ? q.id : `qa-${idx}-${Date.now()}`,
          question: typeof q.question === 'string' ? q.question.slice(0, 300) : '',
          answer: typeof q.answer === 'string' ? q.answer.slice(0, 1000) : '',
        }))
        .filter((q) => q.question.trim() || q.answer.trim())
    : base.qaPairs;

  return {
    customInstructions:
      typeof obj.customInstructions === 'string' ? obj.customInstructions : base.customInstructions,
    businessDetailsKnowledge:
      typeof obj.businessDetailsKnowledge === 'string'
        ? obj.businessDetailsKnowledge
        : base.businessDetailsKnowledge,
    greetingScript: typeof obj.greetingScript === 'string' ? obj.greetingScript : base.greetingScript,
    doRules: Array.isArray(obj.doRules)
      ? obj.doRules.filter((r): r is string => typeof r === 'string' && r.trim().length > 0).slice(0, 30)
      : base.doRules,
    dontRules: Array.isArray(obj.dontRules)
      ? obj.dontRules.filter((r): r is string => typeof r === 'string' && r.trim().length > 0).slice(0, 30)
      : base.dontRules,
    qaPairs,
    accessScopes,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : base.updatedAt,
  };
}

export function readLocalTrainingProfile(
  uid?: string | null,
  businessName?: string,
  workingHours?: string
): AiTrainingProfile {
  if (typeof window === 'undefined') {
    return createDefaultTrainingProfile(businessName, workingHours);
  }
  try {
    const raw = window.localStorage.getItem(getTrainingStorageKey(uid));
    if (!raw) return createDefaultTrainingProfile(businessName, workingHours);
    return normalizeTrainingProfile(JSON.parse(raw), businessName, workingHours);
  } catch {
    return createDefaultTrainingProfile(businessName, workingHours);
  }
}

export async function saveTrainingProfile(params: {
  profile: AiTrainingProfile;
  uid?: string | null;
  firestore?: Firestore | null;
  useCloud?: boolean;
}): Promise<{ savedCloud: boolean }> {
  const updated: AiTrainingProfile = {
    ...params.profile,
    updatedAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(getTrainingStorageKey(params.uid), JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent(AI_TRAINING_UPDATED_EVENT, { detail: updated }));
    } catch {
      // ignore storage quota errors
    }
  }

  if (params.useCloud && params.firestore && params.uid) {
    try {
      const ref = doc(params.firestore, 'users', params.uid, 'ai_agent_records', 'ai_training_profile');
      await setDoc(
        ref,
        {
          title: 'AI Agent Training Profile',
          status: 'active',
          notes: updated.customInstructions.slice(0, 3500),
          trainingData: updated,
          updatedAt: updated.updatedAt,
        },
        { merge: true }
      );
      return { savedCloud: true };
    } catch (err) {
      console.warn('Cloud training profile save fallback to local:', err);
      return { savedCloud: false };
    }
  }

  return { savedCloud: false };
}

export async function loadMergedTrainingProfile(params: {
  uid?: string | null;
  firestore?: Firestore | null;
  useCloud?: boolean;
  businessName?: string;
  workingHours?: string;
}): Promise<AiTrainingProfile> {
  const local = readLocalTrainingProfile(params.uid, params.businessName, params.workingHours);
  if (!params.useCloud || !params.firestore || !params.uid) {
    return local;
  }
  try {
    const ref = doc(params.firestore, 'users', params.uid, 'ai_agent_records', 'ai_training_profile');
    const snap = await getDoc(ref);
    if (!snap.exists()) return local;
    const data = snap.data() as Record<string, unknown>;
    const remote = normalizeTrainingProfile(data.trainingData, params.businessName, params.workingHours);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(getTrainingStorageKey(params.uid), JSON.stringify(remote));
      } catch {
        // ignore
      }
    }
    return remote;
  } catch {
    return local;
  }
}

export function buildTrainingContextText(profile: AiTrainingProfile): string {
  const allowed = AI_ACCESS_SCOPES.filter((s) => profile.accessScopes[s.key] !== false).map(
    (s) => s.label
  );
  const blocked = AI_ACCESS_SCOPES.filter((s) => profile.accessScopes[s.key] === false).map(
    (s) => s.label
  );

  const lines: string[] = [];
  if (profile.customInstructions.trim()) {
    lines.push(`OWNER ROLE & TRAINING INSTRUCTIONS:\n${profile.customInstructions.trim()}`);
  }
  if (profile.businessDetailsKnowledge.trim()) {
    lines.push(`BUSINESS DETAILS & KNOWLEDGE BASE:\n${profile.businessDetailsKnowledge.trim()}`);
  }
  if (profile.greetingScript.trim()) {
    lines.push(`PREFERRED GREETING:\n${profile.greetingScript.trim()}`);
  }
  if (profile.doRules.length > 0) {
    lines.push(`STRICT DO RULES:\n${profile.doRules.map((r) => `✓ ${r}`).join('\n')}`);
  }
  if (profile.dontRules.length > 0) {
    lines.push(`STRICT DON'T RULES:\n${profile.dontRules.map((r) => `✕ ${r}`).join('\n')}`);
  }
  if (profile.qaPairs.length > 0) {
    lines.push(
      `CUSTOM Q&A MEMORY (Use these exact answers when asked):\n${profile.qaPairs
        .map((qa) => `Q: ${qa.question.trim()}\nA: ${qa.answer.trim()}`)
        .join('\n\n')}`
    );
  }
  lines.push(`ALLOWED APP ACCESS: ${allowed.length ? allowed.join(', ') : 'None (read-only chat)'}`);
  if (blocked.length > 0) {
    lines.push(
      `BLOCKED APP ACCESS (DO NOT emit actions for these — politely inform the owner that access is disabled in AI Agent Profile & Training): ${blocked.join(', ')}`
    );
  }
  return lines.join('\n\n').slice(0, 8000);
}

export function isActionAllowedByScopes(
  actionType: string,
  scopes?: Record<AiAccessScopeKey, boolean>
): { allowed: boolean; label: string } {
  if (!scopes) return { allowed: true, label: '' };
  const map: Record<string, { key: AiAccessScopeKey; label: string }> = {
    CREATE_BILL: { key: 'billBook', label: 'Bill Book & Invoices' },
    ADD_EXPENSE: { key: 'finance', label: 'Finance & Expenses' },
    ADD_CATALOG_ITEM: { key: 'catalog', label: 'Catalog & Stock' },
    UPDATE_CATALOG_ITEM: { key: 'catalog', label: 'Catalog & Stock' },
    ADD_CLIENT: { key: 'clients', label: 'Client Book & CRM' },
    ADD_APPOINTMENT: { key: 'appointments', label: 'Appointments & Bookings' },
    UPDATE_PROFILE: { key: 'profile', label: 'Vendor Profile & Settings' },
    OPEN_PAGE: { key: 'navigation', label: 'App Screen Navigation' },
  };
  const entry = map[actionType];
  if (!entry) return { allowed: true, label: '' };
  return { allowed: scopes[entry.key] !== false, label: entry.label };
}
