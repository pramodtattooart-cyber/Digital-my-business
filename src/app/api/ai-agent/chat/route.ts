import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const maxDuration = 60;

interface IncomingHistoryMessage {
  role: 'user' | 'model';
  text: string;
}

interface IncomingBusinessContext {
  aiName?: string;
  businessName?: string;
  language?: string;
  workingHours?: string;
  replyStyle?: string;
  ownerName?: string;
  city?: string;
  enabledSkills?: Array<{ id: string; name: string; creditCost: number }>;
  trainingContext?: string;
  approvals?: {
    refunds?: boolean;
    financials?: boolean;
    salaries?: boolean;
    cancellations?: boolean;
    bulkMarketing?: boolean;
  };
}

type AgentActionType =
  | 'CREATE_BILL'
  | 'ADD_EXPENSE'
  | 'ADD_CATALOG_ITEM'
  | 'UPDATE_CATALOG_ITEM'
  | 'ADD_CLIENT'
  | 'ADD_APPOINTMENT'
  | 'UPDATE_PROFILE'
  | 'OPEN_PAGE';

interface AgentActionItem {
  desc: string;
  qty: number;
  rate: number;
}

interface AgentActionPayload {
  type: AgentActionType;
  label?: string;
  clientName?: string;
  phone?: string;
  address?: string;
  hub?: string;
  billDate?: string;
  items?: AgentActionItem[];
  discMode?: 'flat' | 'pct';
  discVal?: number;
  travelCharge?: number;
  packingCharge?: number;
  gstPct?: number;
  advance?: number;
  artistName?: string;
  termsNote?: string;
  expenseAmount?: number;
  expenseCategory?: string;
  expenseBranch?: string;
  expenseDesc?: string;
  expenseDate?: string;
  itemId?: string;
  itemName?: string;
  itemType?: 'Product' | 'Service';
  itemPrice?: number;
  itemMrp?: number;
  itemCategory?: string;
  itemDescription?: string;
  itemStock?: string;
  itemUnit?: string;
  itemGstRate?: string;
  clientEmail?: string;
  clientCity?: string;
  clientNotes?: string;
  appointmentDate?: string;
  appointmentTime?: string;
  serviceName?: string;
  appointmentNotes?: string;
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
  targetPage?: string;
}

interface AgentResponsePayload {
  reply: string;
  taskTitle: string;
  moduleId: string;
  moduleName: string;
  suggestedAppPage?: string;
  requiresApproval: boolean;
  approvalReason?: string;
  speechSummary: string;
  nextSteps: string[];
  actions: AgentActionPayload[];
}

const VALID_APP_PAGES = [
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
];

const VALID_ACTION_TYPES = new Set<AgentActionType>([
  'CREATE_BILL',
  'ADD_EXPENSE',
  'ADD_CATALOG_ITEM',
  'UPDATE_CATALOG_ITEM',
  'ADD_CLIENT',
  'ADD_APPOINTMENT',
  'UPDATE_PROFILE',
  'OPEN_PAGE',
]);

const DEFAULT_MODULE_NAMES: Record<string, string> = {
  whatsapp: 'WhatsApp AI Assistant',
  voice: 'AI Voice Calling',
  email: 'Email AI Assistant',
  booking: 'Automatic Booking Management',
  billing: 'Billing & Invoice Assistant',
  crm: 'Customer CRM Management',
  staff: 'Staff Task Management',
  inventory: 'Inventory Management',
  google: 'Google Business Management',
  instagram: 'Instagram Management',
  marketing: 'Marketing & Promotions',
  reports: 'Daily Business Reports',
  purchase: 'Purchase & Supplier Assistant',
  catalog: 'Online Catalogue & Product Writer',
  design: 'AI Poster & Design Studio Assistant',
  ocr: 'Bill & Receipt Scanner (OCR)',
  counter: 'AI Visual Counter Assistant',
  todo: 'Tasks, Notes & Reminders Manager',
  finance: 'Finance & Profit Ledger Analyst',
};

function parseDataUrl(dataUrl: string): { mimeType: string; base64: string } | null {
  const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl.trim());
  if (!match) return null;
  const mimeType = match[1].toLowerCase();
  if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'].includes(mimeType)) {
    return null;
  }
  return { mimeType: mimeType === 'image/jpg' ? 'image/jpeg' : mimeType, base64: match[2] };
}

function sanitizeJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return fenced ? fenced[1].trim() : trimmed;
}

function safeFinite(v: unknown): number | undefined {
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

function sanitizeActions(raw: unknown): AgentActionPayload[] {
  if (!Array.isArray(raw)) return [];
  const clean: AgentActionPayload[] = [];

  for (const item of raw.slice(0, 6)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const type = typeof obj.type === 'string' ? obj.type.trim().toUpperCase() : '';
    if (!VALID_ACTION_TYPES.has(type as AgentActionType)) continue;

    const act: AgentActionPayload = { type: type as AgentActionType };

    if (typeof obj.label === 'string' && obj.label.trim()) act.label = obj.label.trim().slice(0, 80);

    if (type === 'CREATE_BILL') {
      act.clientName = typeof obj.clientName === 'string' && obj.clientName.trim()
        ? obj.clientName.trim().slice(0, 120)
        : 'Walk-In Client';
      if (typeof obj.phone === 'string' && obj.phone.trim()) act.phone = obj.phone.trim().slice(0, 30);
      if (typeof obj.address === 'string' && obj.address.trim()) act.address = obj.address.trim().slice(0, 200);
      if (typeof obj.hub === 'string' && obj.hub.trim()) act.hub = obj.hub.trim().slice(0, 60);
      if (typeof obj.billDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.billDate.trim())) {
        act.billDate = obj.billDate.trim();
      }
      if (Array.isArray(obj.items)) {
        act.items = obj.items
          .slice(0, 25)
          .filter((it): it is Record<string, unknown> => typeof it === 'object' && it !== null)
          .map((it) => ({
            desc: typeof it.desc === 'string' && it.desc.trim() ? it.desc.trim().slice(0, 140) : 'Service',
            qty: Math.max(1, safeFinite(it.qty) ?? 1),
            rate: Math.max(0, safeFinite(it.rate) ?? 0),
          }));
      }
      act.discMode = obj.discMode === 'pct' ? 'pct' : 'flat';
      const dv = safeFinite(obj.discVal);
      if (dv !== undefined && dv >= 0) act.discVal = dv;
      const tc = safeFinite(obj.travelCharge);
      if (tc !== undefined && tc >= 0) act.travelCharge = tc;
      const pc = safeFinite(obj.packingCharge);
      if (pc !== undefined && pc >= 0) act.packingCharge = pc;
      const gp = safeFinite(obj.gstPct);
      if (gp !== undefined && gp >= 0 && gp <= 100) act.gstPct = gp;
      const adv = safeFinite(obj.advance);
      if (adv !== undefined && adv >= 0) act.advance = adv;
      if (typeof obj.artistName === 'string' && obj.artistName.trim()) {
        act.artistName = obj.artistName.trim().slice(0, 80);
      }
      if (typeof obj.termsNote === 'string' && obj.termsNote.trim()) {
        act.termsNote = obj.termsNote.trim().slice(0, 600);
      }
      if (!act.items || act.items.length === 0) continue;
    } else if (type === 'ADD_EXPENSE') {
      const amt = safeFinite(obj.expenseAmount);
      if (amt === undefined || amt <= 0) continue;
      act.expenseAmount = amt;
      if (typeof obj.expenseCategory === 'string') act.expenseCategory = obj.expenseCategory.trim().slice(0, 60);
      if (typeof obj.expenseBranch === 'string') act.expenseBranch = obj.expenseBranch.trim().slice(0, 60);
      if (typeof obj.expenseDesc === 'string') act.expenseDesc = obj.expenseDesc.trim().slice(0, 180);
      if (typeof obj.expenseDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.expenseDate.trim())) {
        act.expenseDate = obj.expenseDate.trim();
      }
    } else if (type === 'ADD_CATALOG_ITEM' || type === 'UPDATE_CATALOG_ITEM') {
      if (typeof obj.itemId === 'string' && obj.itemId.trim()) act.itemId = obj.itemId.trim().slice(0, 80);
      if (typeof obj.itemName === 'string' && obj.itemName.trim()) act.itemName = obj.itemName.trim().slice(0, 120);
      if (!act.itemName && !act.itemId) continue;
      act.itemType = obj.itemType === 'Service' ? 'Service' : 'Product';
      const pr = safeFinite(obj.itemPrice);
      if (pr !== undefined && pr >= 0) act.itemPrice = pr;
      const mrp = safeFinite(obj.itemMrp);
      if (mrp !== undefined && mrp >= 0) act.itemMrp = mrp;
      if (typeof obj.itemCategory === 'string') act.itemCategory = obj.itemCategory.trim().slice(0, 60);
      if (typeof obj.itemDescription === 'string') act.itemDescription = obj.itemDescription.trim().slice(0, 500);
      if (typeof obj.itemStock === 'string') act.itemStock = obj.itemStock.trim().slice(0, 40);
      if (typeof obj.itemUnit === 'string') act.itemUnit = obj.itemUnit.trim().slice(0, 24);
      if (typeof obj.itemGstRate === 'string') act.itemGstRate = obj.itemGstRate.trim().slice(0, 16);
    } else if (type === 'ADD_CLIENT') {
      if (typeof obj.clientName !== 'string' || !obj.clientName.trim()) continue;
      act.clientName = obj.clientName.trim().slice(0, 120);
      if (typeof obj.phone === 'string') act.phone = obj.phone.trim().slice(0, 30);
      if (typeof obj.address === 'string') act.address = obj.address.trim().slice(0, 200);
      if (typeof obj.clientEmail === 'string') act.clientEmail = obj.clientEmail.trim().slice(0, 120);
      if (typeof obj.clientCity === 'string') act.clientCity = obj.clientCity.trim().slice(0, 60);
      if (typeof obj.clientNotes === 'string') act.clientNotes = obj.clientNotes.trim().slice(0, 300);
    } else if (type === 'ADD_APPOINTMENT') {
      act.clientName = typeof obj.clientName === 'string' && obj.clientName.trim()
        ? obj.clientName.trim().slice(0, 120)
        : 'Walk-In Client';
      if (typeof obj.phone === 'string') act.phone = obj.phone.trim().slice(0, 30);
      if (typeof obj.serviceName === 'string') act.serviceName = obj.serviceName.trim().slice(0, 120);
      if (typeof obj.appointmentDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.appointmentDate.trim())) {
        act.appointmentDate = obj.appointmentDate.trim();
      }
      if (typeof obj.appointmentTime === 'string') act.appointmentTime = obj.appointmentTime.trim().slice(0, 24);
      if (typeof obj.appointmentNotes === 'string') act.appointmentNotes = obj.appointmentNotes.trim().slice(0, 250);
    } else if (type === 'UPDATE_PROFILE') {
      const strFields: Array<keyof AgentActionPayload> = [
        'profileName',
        'profileOwnerName',
        'profileTagline',
        'profileCategory',
        'profileDescription',
        'profilePhone',
        'profileEmail',
        'profileWebsite',
        'profileAddress',
        'profileCity',
        'profileState',
        'profilePincode',
        'profileUpiId',
        'profileGstin',
        'profileWhatsapp',
      ];
      let hasAny = false;
      for (const f of strFields) {
        const val = obj[f];
        if (typeof val === 'string' && val.trim()) {
          (act as Record<string, unknown>)[f] = val.trim().slice(0, 300);
          hasAny = true;
        }
      }
      if (!hasAny) continue;
    } else if (type === 'OPEN_PAGE') {
      const rawPage = typeof obj.targetPage === 'string' ? obj.targetPage.trim() : '';
      const matched = VALID_APP_PAGES.find((p) => p.toLowerCase() === rawPage.toLowerCase());
      if (!matched) continue;
      act.targetPage = matched;
    }

    clean.push(act);
  }

  return clean;
}

export async function POST(req: NextRequest) {
  try {
    const candidateKeys = Array.from(
      new Set(
        [
          { name: 'GEMINI_API_KEY', val: process.env.GEMINI_API_KEY?.trim() },
          { name: 'GOOGLE_GENAI_API_KEY', val: process.env.GOOGLE_GENAI_API_KEY?.trim() },
          { name: 'GOOGLE_API_KEY', val: process.env.GOOGLE_API_KEY?.trim() },
        ]
          .filter((entry): entry is { name: string; val: string } => Boolean(entry.val))
          .map((entry) => JSON.stringify(entry))
      )
    )
      .map((s) => JSON.parse(s) as { name: string; val: string })
      .filter((entry, idx, arr) => arr.findIndex((x) => x.val === entry.val) === idx);

    if (candidateKeys.length === 0) {
      return NextResponse.json(
        {
          error:
            'Published server par GEMINI_API_KEY ya GOOGLE_GENAI_API_KEY set nahi hai. Kripya AI Studio ke Settings > Secrets panel mein valid Gemini API key add karke dobara Publish karein.',
          code: 'MISSING_API_KEY',
        },
        { status: 503 }
      );
    }

    const body = await req.json();
    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim().slice(0, 6000) : '';
    const imageDataUrl = typeof body?.imageDataUrl === 'string' ? body.imageDataUrl : '';
    const selectedSkill = typeof body?.selectedSkill === 'string' ? body.selectedSkill.trim() : '';
    const liveAppData =
      body?.liveAppData && typeof body.liveAppData === 'object'
        ? JSON.stringify(body.liveAppData).slice(0, 14000)
        : '';

    const history: IncomingHistoryMessage[] = Array.isArray(body?.history)
      ? body.history
          .slice(-12)
          .filter(
            (m: unknown): m is IncomingHistoryMessage =>
              typeof m === 'object' &&
              m !== null &&
              ((m as IncomingHistoryMessage).role === 'user' ||
                (m as IncomingHistoryMessage).role === 'model') &&
              typeof (m as IncomingHistoryMessage).text === 'string'
          )
          .map((m: IncomingHistoryMessage) => ({
            role: m.role,
            text: m.text.slice(0, 2000),
          }))
      : [];
    const ctx: IncomingBusinessContext =
      typeof body?.businessContext === 'object' && body?.businessContext !== null
        ? body.businessContext
        : {};

    if (!prompt && !imageDataUrl) {
      return NextResponse.json(
        { error: 'Please type a task, speak via mic, or attach an image.' },
        { status: 400 }
      );
    }

    const parsedImage = imageDataUrl ? parseDataUrl(imageDataUrl) : null;
    if (imageDataUrl && !parsedImage) {
      return NextResponse.json(
        { error: 'Unsupported image format. Please upload PNG, JPEG, WebP, or GIF.' },
        { status: 400 }
      );
    }
    if (parsedImage && parsedImage.base64.length > 8_000_000) {
      return NextResponse.json(
        { error: 'Image is too large. Please upload an image under 5 MB.' },
        { status: 400 }
      );
    }

    const aiName = (ctx.aiName || 'Roshni').slice(0, 60);
    const businessName = (ctx.businessName || 'My Business').slice(0, 120);
    const language = (ctx.language || 'English + Hinglish').slice(0, 60);
    const replyStyle = (ctx.replyStyle || 'Friendly').slice(0, 40);
    const workingHours = (ctx.workingHours || 'Mon - Sun • 10:00 AM - 8:30 PM').slice(0, 120);
    const approvals = ctx.approvals || {};
    const skillsText = Object.entries(DEFAULT_MODULE_NAMES)
      .map(([id, name]) => `- ${id}: ${name}`)
      .join('\n');
    const todayIso = new Date().toISOString().slice(0, 10);

    const systemInstruction = `You are ${aiName}, the FULL-ACCESS AI Operator & Business Employee inside the live "${businessName}" app (Today: ${todayIso}).
Owner: ${ctx.ownerName || 'Vendor Owner'} | City: ${ctx.city || 'India'}
Preferred Language: ${language} | Reply Style: ${replyStyle} | Working Hours: ${workingHours}

IMPORTANT — YOU HAVE DIRECT, REAL IN-APP ACCESS!
The client app executes your "actions" array directly against the real Bill Book, Finance/Expenses, Wallet, Catalog, Client Book, Appointments, Vendor Profile/Settings, and Page Navigation!

LIVE APP DATA SNAPSHOT (use ONLY these real numbers when answering about bills, revenue, dues, wallet balance, expenses, catalog items, clients, appointments, or vendor profile — NEVER invent fake numbers!):
${liveAppData || '(No snapshot attached yet — ask user to check module if exact figures are missing.)'}

HOW TO USE "actions" ARRAY (CRITICAL RULES):
1. **CREATE_BILL** — Whenever the user asks to make/create/generate a bill or invoice (e.g. "Rahul ka 2 bridal mehandi 2500 ke rate se bill banao, 1000 advance mila", "Pintu 3 small tattoo 500 each bill bana do"):
   - ALWAYS emit a CREATE_BILL action with exact clientName, phone (if given), address (if given), items: [{desc, qty, rate}], discMode ('flat'|'pct'), discVal, travelCharge, packingCharge, gstPct, advance, billDate (YYYY-MM-DD, default ${todayIso}).
   - NEVER just write a separate fake text bill without emitting CREATE_BILL!
   - Tell the user their real bill is being saved directly into Bill Book (and client synced to Client Book).
   - Set suggestedAppPage="Bill Book", moduleId="billing".
2. **ADD_EXPENSE** — When user asks to log/add an expense (e.g. "Aaj 500 ka travel kharcha likho"):
   - Emit ADD_EXPENSE with expenseAmount, expenseCategory (Office / Rent | Inventory / Stock | Staff Salary | Electricity / Internet | Travel | Marketing | GST Paid), expenseDesc, expenseDate (${todayIso}).
   - Set suggestedAppPage="Finance", moduleId="finance".
3. **ADD_CATALOG_ITEM** / **UPDATE_CATALOG_ITEM** — When user asks to add or update a product/service/price/stock in Catalog:
   - Emit ADD_CATALOG_ITEM (itemName, itemType: 'Product'|'Service', itemPrice, itemMrp, itemCategory, itemDescription, itemStock) or UPDATE_CATALOG_ITEM (using existing itemId from liveAppData if matched!).
   - Set suggestedAppPage="Catalog", moduleId="catalog".
4. **ADD_CLIENT** — When user asks to save/add a new customer/client:
   - Emit ADD_CLIENT with clientName, phone, clientCity, address, clientEmail, clientNotes.
   - Set suggestedAppPage="Client Book", moduleId="crm".
5. **ADD_APPOINTMENT** — When user asks to book/schedule an appointment:
   - Emit ADD_APPOINTMENT with clientName, phone, serviceName, appointmentDate (YYYY-MM-DD), appointmentTime, appointmentNotes.
   - Set suggestedAppPage="Appointments", moduleId="booking".
6. **UPDATE_PROFILE** — When user asks to change/update shop name, owner name, tagline, category, phone, WhatsApp, email, website, address, city, state, pincode, UPI ID, or GSTIN:
   - Emit UPDATE_PROFILE with only the changed fields (profileName, profileOwnerName, profileTagline, profileCategory, profileDescription, profilePhone, profileWhatsapp, profileEmail, profileWebsite, profileAddress, profileCity, profileState, profilePincode, profileUpiId, profileGstin).
   - Set suggestedAppPage="Settings".
7. **OPEN_PAGE** — When user asks to open/go to a specific screen (e.g., "Wallet kholo", "Bill Book mein jao", "Finance dikhao", "Catalog kholo", "Settings kholo", "Profile kholo", "My Catalogue kholo"):
   - Emit OPEN_PAGE with exact targetPage from: ${VALID_APP_PAGES.join(', ')}.
8. You can emit MULTIPLE actions in one turn if the user asks for multiple things (e.g. update shop name AND open Wallet, or create bill AND open Bill Book ONLY if they explicitly say "kholo/open"). Note: For CREATE_BILL, only add OPEN_PAGE if the user explicitly asks to open Bill Book right away; otherwise the chat UI already shows a prominent "Open Bill Book" button!
9. Read-only questions (e.g., "Mera wallet balance kya hai?", "Kitne bills hain?", "Pending dues batao", "Catalog mein kya kya hai?", "Mera profile details batao") -> Answer accurately straight from liveAppData, and leave actions=[] unless they asked to open that page.

Human Approval Policy:
- Refunds: ${approvals.refunds !== false ? 'Approval Required' : 'Auto'}
- Financials / Tax: ${approvals.financials !== false ? 'Approval Required' : 'Auto'}
- Staff Salaries: ${approvals.salaries !== false ? 'Approval Required' : 'Auto'}
- Cancellations: ${approvals.cancellations !== false ? 'Approval Required' : 'Auto'}
- Bulk Marketing: ${approvals.bulkMarketing !== false ? 'Approval Required' : 'Auto'}

${ctx.trainingContext ? `\nVENDOR TRAINING, KNOWLEDGE & ACCESS POLICY (HIGHEST PRIORITY — FOLLOW STRICTLY!):\n${String(ctx.trainingContext).slice(0, 8000)}\n` : ''}
All capabilities (choose closest moduleId):
${skillsText}

RULES:
- Respond in the SAME language the user writes/speaks (Hindi, Hinglish, or English).
- Keep "speechSummary" short, natural, conversational (1-3 sentences, no markdown symbols or emojis) so it sounds great spoken aloud by ${aiName}.
- Never claim to send external WhatsApp messages, make phone calls, post on Instagram, or transfer real bank money — those remain drafts/plans for the owner.
- Return ONLY a valid JSON object matching the exact schema.`;

    const responseSchema = {
      type: 'object',
      properties: {
        reply: {
          type: 'string',
          description: 'Helpful response in user language summarizing what was read or executed inside the app.',
        },
        taskTitle: {
          type: 'string',
          description: 'Short 3-7 word title for Work Report log.',
        },
        moduleId: {
          type: 'string',
          description: 'Closest module ID from the list.',
        },
        suggestedAppPage: {
          type: 'string',
          description: 'Relevant app screen name from the valid pages list.',
        },
        requiresApproval: {
          type: 'boolean',
          description: 'True only for refunds, salaries, cancellations, bulk marketing, or risky actions.',
        },
        approvalReason: {
          type: 'string',
          description: 'Reason if approval needed, else empty string.',
        },
        speechSummary: {
          type: 'string',
          description: 'Natural 1-3 sentence spoken summary without markdown or emojis.',
        },
        nextSteps: {
          type: 'array',
          items: { type: 'string' },
          description: '2-3 short follow-up suggestions.',
        },
        actions: {
          type: 'array',
          description: 'Real executable in-app actions. Empty array if only answering a question.',
          items: {
            type: 'object',
            properties: {
              type: {
                type: 'string',
                enum: [
                  'CREATE_BILL',
                  'ADD_EXPENSE',
                  'ADD_CATALOG_ITEM',
                  'UPDATE_CATALOG_ITEM',
                  'ADD_CLIENT',
                  'ADD_APPOINTMENT',
                  'UPDATE_PROFILE',
                  'OPEN_PAGE',
                ],
              },
              label: { type: 'string' },
              clientName: { type: 'string' },
              phone: { type: 'string' },
              address: { type: 'string' },
              hub: { type: 'string' },
              billDate: { type: 'string' },
              items: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    desc: { type: 'string' },
                    qty: { type: 'number' },
                    rate: { type: 'number' },
                  },
                  required: ['desc', 'qty', 'rate'],
                },
              },
              discMode: { type: 'string', enum: ['flat', 'pct'] },
              discVal: { type: 'number' },
              travelCharge: { type: 'number' },
              packingCharge: { type: 'number' },
              gstPct: { type: 'number' },
              advance: { type: 'number' },
              artistName: { type: 'string' },
              termsNote: { type: 'string' },
              expenseAmount: { type: 'number' },
              expenseCategory: { type: 'string' },
              expenseBranch: { type: 'string' },
              expenseDesc: { type: 'string' },
              expenseDate: { type: 'string' },
              itemId: { type: 'string' },
              itemName: { type: 'string' },
              itemType: { type: 'string', enum: ['Product', 'Service'] },
              itemPrice: { type: 'number' },
              itemMrp: { type: 'number' },
              itemCategory: { type: 'string' },
              itemDescription: { type: 'string' },
              itemStock: { type: 'string' },
              itemUnit: { type: 'string' },
              itemGstRate: { type: 'string' },
              clientEmail: { type: 'string' },
              clientCity: { type: 'string' },
              clientNotes: { type: 'string' },
              appointmentDate: { type: 'string' },
              appointmentTime: { type: 'string' },
              serviceName: { type: 'string' },
              appointmentNotes: { type: 'string' },
              profileName: { type: 'string' },
              profileOwnerName: { type: 'string' },
              profileTagline: { type: 'string' },
              profileCategory: { type: 'string' },
              profileDescription: { type: 'string' },
              profilePhone: { type: 'string' },
              profileEmail: { type: 'string' },
              profileWebsite: { type: 'string' },
              profileAddress: { type: 'string' },
              profileCity: { type: 'string' },
              profileState: { type: 'string' },
              profilePincode: { type: 'string' },
              profileUpiId: { type: 'string' },
              profileGstin: { type: 'string' },
              profileWhatsapp: { type: 'string' },
              targetPage: { type: 'string' },
            },
            required: ['type'],
          },
        },
      },
      required: ['reply', 'taskTitle', 'moduleId', 'requiresApproval', 'speechSummary', 'nextSteps', 'actions'],
    };

    const userParts: Array<Record<string, unknown>> = [];
    if (parsedImage) {
      userParts.push({
        type: 'image',
        mime_type: parsedImage.mimeType,
        data: parsedImage.base64,
      });
    }
    const skillPrefix =
      selectedSkill && DEFAULT_MODULE_NAMES[selectedSkill]
        ? `[Assigned Skill: ${DEFAULT_MODULE_NAMES[selectedSkill]} (${selectedSkill})]\n`
        : '';
    userParts.push({
      type: 'text',
      text: `${skillPrefix}${prompt || 'Please inspect this image and help me with it for my business.'}`,
    });

    const inputSteps: Array<Record<string, unknown>> = [];
    for (const msg of history) {
      inputSteps.push({
        type: msg.role === 'user' ? 'user_input' : 'model_output',
        content: [{ type: 'text', text: msg.text }],
      });
    }
    inputSteps.push({
      type: 'user_input',
      content: userParts,
    });

    let upstreamRes: Response | null = null;
    let upstreamData: any = null;
    let usedKeyName = candidateKeys[0].name;

    for (let i = 0; i < candidateKeys.length; i++) {
      const current = candidateKeys[i];
      usedKeyName = current.name;
      const attemptRes = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': current.val,
          'User-Agent': 'aistudio-build',
        },
        body: JSON.stringify({
          model: 'gemini-helium',
          input: inputSteps,
          system_instruction: systemInstruction,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: responseSchema,
          },
        }),
      });
      const attemptData = await attemptRes.json().catch(() => null);
      upstreamRes = attemptRes;
      upstreamData = attemptData;

      if (attemptRes.ok) break;

      const attemptErr = Array.isArray(attemptData) ? attemptData[0]?.error : attemptData?.error;
      const attemptMsg =
        attemptErr?.message ||
        (typeof attemptData?.message === 'string' ? attemptData.message : '') ||
        '';
      const isKeyErr =
        attemptRes.status === 401 ||
        attemptRes.status === 403 ||
        /api[_\s]?key|API_KEY_INVALID|not valid|unauthenticated|expired/i.test(attemptMsg);

      // Try next distinct server key only if this one failed auth/key validation
      if (!isKeyErr || i === candidateKeys.length - 1) break;
    }

    if (!upstreamRes || !upstreamRes.ok) {
      const status = upstreamRes?.status ?? 502;
      const firstErr = Array.isArray(upstreamData) ? upstreamData[0]?.error : upstreamData?.error;
      const rawMsg =
        firstErr?.message ||
        (typeof upstreamData?.message === 'string' ? upstreamData.message : '') ||
        `Gemini API request failed with status ${status}.`;
      // Mask any accidental key-like token before surfacing diagnostic detail
      const safeMsg = rawMsg
        .replace(/AIza[0-9A-Za-z_\-]{10,}/g, '[KEY]')
        .replace(/AQ\.[0-9A-Za-z_\-]{10,}/g, '[KEY]')
        .replace(/__AI[0-9A-Za-z_\-]{8,}/g, '[PROXY_KEY]')
        .slice(0, 200);
      const isKeyIssue =
        status === 401 ||
        status === 403 ||
        /api[_\s]?key|API_KEY_INVALID|not valid|unauthenticated|expired/i.test(rawMsg);
      const isQuotaIssue = status === 429;
      return NextResponse.json(
        {
          error: isKeyIssue
            ? `Published server ki API key (${usedKeyName}) invalid/expired ya restricted hai. Kripya Settings > Secrets mein valid AIza... Gemini API key update karke app dobara Publish karein. (${status}: ${safeMsg})`
            : isQuotaIssue
              ? 'AI quota limit reach ho gayi hai. Kripya kuch der baad try karein ya Settings > Secrets mein billing-enabled API key select karein.'
              : safeMsg,
          code: isKeyIssue ? 'INVALID_API_KEY' : isQuotaIssue ? 'QUOTA_EXCEEDED' : 'UPSTREAM_ERROR',
          upstreamStatus: status,
          keySource: usedKeyName,
        },
        { status: status >= 400 ? status : 502 }
      );
    }

    const rawText: string =
      typeof upstreamData?.output_text === 'string'
        ? upstreamData.output_text
        : Array.isArray(upstreamData?.steps)
          ? upstreamData.steps
              .filter((s: { type?: string }) => s?.type === 'model_output')
              .flatMap((s: { content?: Array<{ type?: string; text?: string }> }) => s?.content || [])
              .filter((c: { type?: string; text?: string }) => c?.type === 'text' && typeof c.text === 'string')
              .map((c: { text: string }) => c.text)
              .join('')
          : '';

    if (!rawText.trim()) {
      return NextResponse.json(
        { error: 'The AI Agent returned an empty response. Please try again.' },
        { status: 502 }
      );
    }

    let parsed: Partial<AgentResponsePayload>;
    try {
      parsed = JSON.parse(sanitizeJsonText(rawText)) as Partial<AgentResponsePayload>;
    } catch {
      parsed = {
        reply: rawText.trim(),
        taskTitle: prompt ? prompt.slice(0, 42) : 'Image Analysis Task',
        moduleId: selectedSkill && DEFAULT_MODULE_NAMES[selectedSkill] ? selectedSkill : 'billing',
        requiresApproval: false,
        speechSummary: rawText.replace(/[*#_`]/g, '').slice(0, 220),
        nextSteps: [],
        actions: [],
      };
    }

    const resolvedModuleId =
      parsed.moduleId && DEFAULT_MODULE_NAMES[parsed.moduleId]
        ? parsed.moduleId
        : selectedSkill && DEFAULT_MODULE_NAMES[selectedSkill]
          ? selectedSkill
          : 'billing';

    const cleanActions = sanitizeActions(parsed.actions);

    const payload: AgentResponsePayload = {
      reply: typeof parsed.reply === 'string' && parsed.reply.trim() ? parsed.reply.trim() : rawText.trim(),
      taskTitle:
        typeof parsed.taskTitle === 'string' && parsed.taskTitle.trim()
          ? parsed.taskTitle.trim().slice(0, 80)
          : 'AI Agent Task Completed',
      moduleId: resolvedModuleId,
      moduleName: DEFAULT_MODULE_NAMES[resolvedModuleId],
      suggestedAppPage:
        parsed.suggestedAppPage && VALID_APP_PAGES.includes(parsed.suggestedAppPage)
          ? parsed.suggestedAppPage
          : undefined,
      requiresApproval: Boolean(parsed.requiresApproval),
      approvalReason: typeof parsed.approvalReason === 'string' ? parsed.approvalReason.trim() : undefined,
      speechSummary:
        typeof parsed.speechSummary === 'string' && parsed.speechSummary.trim()
          ? parsed.speechSummary.trim()
          : (parsed.reply || rawText).replace(/[*#_`]/g, '').slice(0, 220),
      nextSteps: Array.isArray(parsed.nextSteps)
        ? parsed.nextSteps.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 3)
        : [],
      actions: cleanActions,
    };

    return NextResponse.json(payload);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error while contacting AI Agent.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
