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
  approvals?: {
    refunds?: boolean;
    financials?: boolean;
    salaries?: boolean;
    cancellations?: boolean;
    bulkMarketing?: boolean;
  };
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
}

const VALID_APP_PAGES = [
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
  'AI Visual Counter',
  'Daily Report',
  'Finance',
  'Job House',
  'Diary / Notes',
  'Tasks',
  'Reminders',
  'Settings',
];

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
  jobhouse: 'Job House & Hiring Assistant',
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

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENAI_API_KEY || process.env.GOOGLE_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            'Gemini API key abhi set nahi hai. Kripya AI Studio ke Settings > Secrets panel mein apni valid Gemini API key (GEMINI_API_KEY) add/select karein.',
          code: 'MISSING_API_KEY',
        },
        { status: 503 }
      );
    }

    const body = await req.json();
    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim().slice(0, 6000) : '';
    const imageDataUrl = typeof body?.imageDataUrl === 'string' ? body.imageDataUrl : '';
    const selectedSkill = typeof body?.selectedSkill === 'string' ? body.selectedSkill.trim() : '';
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

    const aiName = (ctx.aiName || 'Aria').slice(0, 60);
    const businessName = (ctx.businessName || 'My Business').slice(0, 120);
    const language = (ctx.language || 'English + Hinglish').slice(0, 60);
    const replyStyle = (ctx.replyStyle || 'Friendly').slice(0, 40);
    const workingHours = (ctx.workingHours || 'Mon - Sun • 10:00 AM - 8:30 PM').slice(0, 120);
    const approvals = ctx.approvals || {};
    const skillsText = Object.entries(DEFAULT_MODULE_NAMES)
      .map(([id, name]) => `- ${id}: ${name}`)
      .join('\n');

    const systemInstruction = `You are ${aiName}, the dedicated AI Employee & Work Assistant for "${businessName}".
Owner: ${ctx.ownerName || 'Vendor Owner'} | City: ${ctx.city || 'India'}
Preferred Language: ${language} | Reply Style: ${replyStyle} | Working Hours: ${workingHours}
Human Approval Policy (set requiresApproval=true when user asks to execute/send any of these):
- Refunds: ${approvals.refunds !== false ? 'Approval Required' : 'Auto'}
- Financials / Tax / Large Invoices: ${approvals.financials !== false ? 'Approval Required' : 'Auto'}
- Staff Salaries / Payroll: ${approvals.salaries !== false ? 'Approval Required' : 'Auto'}
- Cancellations: ${approvals.cancellations !== false ? 'Approval Required' : 'Auto'}
- Bulk Marketing / Broadcast Campaigns: ${approvals.bulkMarketing !== false ? 'Approval Required' : 'Auto'}

ALL 20 CAPABILITIES YOU CAN PERFORM (choose the closest moduleId):
${skillsText}

Valid suggestedAppPage values (pick the most relevant one or omit): ${VALID_APP_PAGES.join(', ')}.

RULES:
1. Respond in the SAME language the user writes/speaks (Hindi, Hinglish, or English).
2. Be genuinely useful and action-oriented: give complete ready-to-use work output (actual WhatsApp reply text, GST invoice breakdown, email draft, booking confirmation, Instagram caption + hashtags, poster layout idea, OCR extracted items/totals, visual object count estimate with visible breakdown, daily task checklist, job post draft, profit summary, etc.).
3. If an image is attached, carefully inspect it: read bills/receipts (OCR), count visible items if asked, or give design/product feedback.
4. Keep "speechSummary" short, natural, conversational (1-3 sentences, no markdown symbols or emojis) so it sounds great when spoken aloud like a live voice assistant.
5. Do NOT claim you externally sent a WhatsApp message, made a phone call, posted on Instagram, or moved real money—always present it as a ready draft / action plan for the owner to copy, open, or approve.
6. Return ONLY a valid JSON object matching the exact schema.`;

    const responseSchema = {
      type: 'object',
      properties: {
        reply: {
          type: 'string',
          description: 'Complete helpful response / deliverable draft formatted cleanly with line breaks.',
        },
        taskTitle: {
          type: 'string',
          description: 'Short 3-7 word title for the Work Report log.',
        },
        moduleId: {
          type: 'string',
          description: 'One of the 20 module IDs.',
        },
        suggestedAppPage: {
          type: 'string',
          description: 'Most relevant app screen name from the valid list.',
        },
        requiresApproval: {
          type: 'boolean',
          description: 'True if this touches refunds, financials, salaries, cancellations, or bulk marketing.',
        },
        approvalReason: {
          type: 'string',
          description: 'Short reason why approval is needed, empty string if not required.',
        },
        speechSummary: {
          type: 'string',
          description: 'Natural 1-3 sentence spoken summary without markdown or emojis.',
        },
        nextSteps: {
          type: 'array',
          items: { type: 'string' },
          description: '2-3 short actionable follow-up suggestions.',
        },
      },
      required: ['reply', 'taskTitle', 'moduleId', 'requiresApproval', 'speechSummary', 'nextSteps'],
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

    const upstreamRes = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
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

    const upstreamData = await upstreamRes.json().catch(() => null);

    if (!upstreamRes.ok) {
      const firstErr = Array.isArray(upstreamData) ? upstreamData[0]?.error : upstreamData?.error;
      const upstreamMsg =
        firstErr?.message ||
        (typeof upstreamData?.message === 'string' ? upstreamData.message : '') ||
        `Gemini API request failed with status ${upstreamRes.status}.`;
      const isKeyIssue =
        upstreamRes.status === 401 ||
        upstreamRes.status === 403 ||
        /api[_\s]?key|API_KEY_INVALID|not valid|unauthenticated/i.test(upstreamMsg);
      const isQuotaIssue = upstreamRes.status === 429;
      return NextResponse.json(
        {
          error: isKeyIssue
            ? 'Server par lagi hui purani API key invalid/expired hai. Kripya AI Studio ke Settings > Secrets panel mein jakar ek valid Gemini API key (GEMINI_API_KEY ya GOOGLE_GENAI_API_KEY) update/select karein.'
            : isQuotaIssue
              ? 'AI quota limit reach ho gayi hai. Kripya kuch der baad try karein ya Settings > Secrets mein billing-enabled API key select karein.'
              : upstreamMsg,
          code: isKeyIssue ? 'INVALID_API_KEY' : isQuotaIssue ? 'QUOTA_EXCEEDED' : 'UPSTREAM_ERROR',
        },
        { status: upstreamRes.status >= 400 ? upstreamRes.status : 502 }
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
        moduleId: selectedSkill && DEFAULT_MODULE_NAMES[selectedSkill] ? selectedSkill : 'whatsapp',
        requiresApproval: false,
        speechSummary: rawText.replace(/[*#_`]/g, '').slice(0, 220),
        nextSteps: [],
      };
    }

    const resolvedModuleId =
      parsed.moduleId && DEFAULT_MODULE_NAMES[parsed.moduleId]
        ? parsed.moduleId
        : selectedSkill && DEFAULT_MODULE_NAMES[selectedSkill]
          ? selectedSkill
          : 'whatsapp';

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
    };

    return NextResponse.json(payload);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error while contacting AI Agent.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
