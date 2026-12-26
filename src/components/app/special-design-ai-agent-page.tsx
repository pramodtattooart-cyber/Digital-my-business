'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Menu,
  X,
  Sparkles,
  Check,
  Settings as SettingsIcon,
  Zap,
  Shield,
  Plus,
  Coins,
  Bot,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { useAppState } from '@/context/app-state-provider';
import { cn } from '@/lib/utils';
import AiAgentChatbot from '@/components/app/ai-agent-chatbot';
import AiAgentRecordsPanel from '@/components/app/ai-agent-records-panel';
import AiAgentProfileTrainingPanel from '@/components/app/ai-agent-profile-training-panel';
import { AI_RECORDS_UPDATED_EVENT, readLocalAgentRecords } from '@/lib/ai-agent-records';

type ViewKey = 'profile' | 'chat' | 'records' | 'wizard' | 'dashboard' | 'admin';
type DashTabKey = 'overview' | 'reports' | 'features' | 'expenses' | 'analytics';
type PlanKey = 'Starter' | 'Growth' | 'Enterprise';
type ReportFilter = 'Daily' | 'Weekly' | 'Monthly';
type ToastType = 'success' | 'info' | 'error' | 'warn';

interface AiModule {
  id: string;
  name: string;
  icon: string;
  desc: string;
  added: boolean;
  enabled: boolean;
  adminEnabled: boolean;
  connected: boolean;
  estCost: string;
  actualCost: number;
  tasks: number;
  creditCost: number;
  fallbackMessage?: string;
  samplePrompt?: string;
  appPage?: string;
}

interface ServiceConnection {
  id: string;
  name: string;
  desc: string;
  connected: boolean;
  icon: string;
}

interface WorkLog {
  id: number;
  task: string;
  feature: string;
  time: string;
  status: 'Completed' | 'Pending Approval' | 'Approval Required' | 'Failed';
  result: string;
  ref: string;
  period: ReportFilter;
  credits: number;
}

interface AuditLog {
  time: string;
  event: string;
  actor: string;
  detail: string;
  type: 'ok' | 'warn' | 'err';
}

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

interface AiAgentState {
  aiActivated: boolean;
  adminGlobalEnabled: boolean;
  adminVendorAccess: boolean;
  activePlan: PlanKey;
  totalCredits: number;
  usedCredits: number;
  profileEmail: string;
  profilePhone: string;
  profileOwner: string;
  profileCity: string;
  config: {
    aiName: string;
    businessName: string;
    language: string;
    workingHours: string;
    replyStyle: string;
    voicePreference: string;
    commPermission: boolean;
    approvals: {
      refunds: boolean;
      financials: boolean;
      salaries: boolean;
      cancellations: boolean;
      bulkMarketing: boolean;
    };
  };
  modules: AiModule[];
  connections: ServiceConnection[];
  workLogs: WorkLog[];
  auditLogs: AuditLog[];
}

const PLANS: Record<PlanKey, { name: PlanKey; monthlyCredits: number; price: string }> = {
  Starter: { name: 'Starter', monthlyCredits: 1000, price: '₹999/mo' },
  Growth: { name: 'Growth', monthlyCredits: 2500, price: '₹2,499/mo' },
  Enterprise: { name: 'Enterprise', monthlyCredits: 10000, price: '₹6,999/mo' },
};

const WIZARD_STEPS = [
  { num: 1, title: 'Welcome' },
  { num: 2, title: 'Select Features' },
  { num: 3, title: 'Configure AI' },
  { num: 4, title: 'Connect & Test' },
  { num: 5, title: 'Activate' },
];

const DAILY_ACTIVITY_DATA = [
  { day: 'Mon', tasks: 120, fill: '#78C8F5' },
  { day: 'Tue', tasks: 145, fill: '#F7A8D8' },
  { day: 'Wed', tasks: 132, fill: '#C8B8FF' },
  { day: 'Thu', tasks: 168, fill: '#38BDF8' },
  { day: 'Fri', tasks: 194, fill: '#F7A8D8' },
  { day: 'Sat', tasks: 155, fill: '#78C8F5' },
  { day: 'Sun', tasks: 108, fill: '#C8B8FF' },
];

const WEEKLY_PERF_DATA = [
  { week: 'W1', efficiency: 84 },
  { week: 'W2', efficiency: 88 },
  { week: 'W3', efficiency: 93 },
  { week: 'W4', efficiency: 97 },
];

const EXPENSE_CHART_DATA = [
  { name: 'WhatsApp', spent: 312, fill: '#78C8F5' },
  { name: 'Voice', spent: 620, fill: '#F7A8D8' },
  { name: 'Email', spent: 145, fill: '#C8B8FF' },
  { name: 'Booking', spent: 240, fill: '#38BDF8' },
  { name: 'Billing', spent: 190, fill: '#F7A8D8' },
  { name: 'Google', spent: 110, fill: '#C8B8FF' },
];

function createInitialState(bizName: string, ownerName: string, email: string, phone: string, city: string): AiAgentState {
  return {
    aiActivated: false,
    adminGlobalEnabled: true,
    adminVendorAccess: true,
    activePlan: 'Growth',
    totalCredits: 2500,
    usedCredits: 920,
    profileEmail: email || 'hello@luxeglowstudio.in',
    profilePhone: phone || '+91 98200 12345',
    profileOwner: ownerName || 'Priya Sharma',
    profileCity: city || 'Mumbai, India',
    config: {
      aiName: 'Aria',
      businessName: bizName || 'LuxeGlow Studio & Spa',
      language: 'English + Hinglish',
      workingHours: 'Mon – Sun • 10:00 AM – 8:30 PM IST',
      replyStyle: 'Friendly',
      voicePreference: 'Warm Female (Neutral Indian English)',
      commPermission: true,
      approvals: {
        refunds: true,
        financials: true,
        salaries: true,
        cancellations: true,
        bulkMarketing: true,
      },
    },
    modules: [
      { id: 'whatsapp', name: 'WhatsApp AI Assistant', icon: '💬', desc: 'Instant customer replies, booking links & FAQs on WhatsApp.', added: true, enabled: true, adminEnabled: true, connected: true, estCost: '₹450/mo', actualCost: 312, tasks: 428, creditCost: 2, fallbackMessage: 'Thanks for reaching out! Our team will confirm this shortly.', samplePrompt: 'Write a friendly Hindi + English WhatsApp reply for a customer asking about bridal package prices and available weekend slots.', appPage: 'Client Book' },
      { id: 'voice', name: 'AI Voice Calling', icon: '📞', desc: 'Prepares call scripts, inbound inquiry replies & appointment reminders.', added: true, enabled: true, adminEnabled: true, connected: false, estCost: '₹890/mo', actualCost: 620, tasks: 94, creditCost: 10, fallbackMessage: 'Thanks for calling! Our studio coordinator will reach back shortly.', samplePrompt: 'Write a short, polite Hindi + English reminder call script for tomorrow’s 4 PM customer appointment.', appPage: 'Appointments' },
      { id: 'email', name: 'Email AI Assistant', icon: '✉️', desc: 'Drafts and responds to vendor & customer email threads.', added: true, enabled: true, adminEnabled: true, connected: false, estCost: '₹220/mo', actualCost: 145, tasks: 112, creditCost: 2, fallbackMessage: 'Thank you for your email. We will confirm details shortly.', samplePrompt: 'Draft a professional follow-up email to a corporate client requesting a quotation and event booking dates.', appPage: 'Client Book' },
      { id: 'booking', name: 'Automatic Booking Management', icon: '📅', desc: 'Schedules, confirms, and reschedules customer bookings.', added: true, enabled: true, adminEnabled: true, connected: true, estCost: '₹300/mo', actualCost: 240, tasks: 186, creditCost: 3, fallbackMessage: 'Your booking request has been received and queued.', samplePrompt: 'Prepare a booking confirmation message for Priya Sharma — Saturday 4:00 PM slot, ₹500 advance received.', appPage: 'Appointments' },
      { id: 'billing', name: 'Billing & Invoice Assistant', icon: '🧾', desc: 'Prepares GST-ready invoices & payment reminders for review.', added: true, enabled: true, adminEnabled: true, connected: true, estCost: '₹250/mo', actualCost: 190, tasks: 134, creditCost: 3, fallbackMessage: 'Your invoice draft is ready for vendor approval.', samplePrompt: 'Make a GST invoice draft for 2 Bridal Mehandi bookings at ₹4,500 each plus 18% GST and a polite payment note.', appPage: 'Bill Book' },
      { id: 'purchase', name: 'Purchase & Supplier Assistant', icon: '🛍️', desc: 'Drafts supplier purchase orders, stock inflow notes & rate comparisons.', added: true, enabled: true, adminEnabled: true, connected: true, estCost: '₹190/mo', actualCost: 0, tasks: 0, creditCost: 2, samplePrompt: 'Create a purchase order message for my supplier: 50 cones henna, 20 bottles eucalyptus oil, and ask for bulk discount.', appPage: 'Purchase Register' },
      { id: 'finance', name: 'Finance & Profit Ledger Analyst', icon: '💰', desc: 'Explains profit/loss, cashflow, pending dues & saving tips.', added: true, enabled: true, adminEnabled: true, connected: true, estCost: '₹240/mo', actualCost: 0, tasks: 0, creditCost: 4, samplePrompt: 'If monthly sales are ₹85,000, rent ₹18,000, staff ₹28,000, and stock ₹15,000, calculate profit margin and suggest 3 savings tips.', appPage: 'Finance' },
      { id: 'catalog', name: 'Online Catalogue & Product Writer', icon: '🏪', desc: 'Writes attractive product titles, descriptions & combo offers.', added: true, enabled: true, adminEnabled: true, connected: true, estCost: '₹170/mo', actualCost: 0, tasks: 0, creditCost: 2, samplePrompt: 'Write a catchy Online Shop title, short description, and bullet highlights for a Festive Bridal Combo Package.', appPage: 'My Catalogue' },
      { id: 'design', name: 'AI Poster & Design Studio', icon: '🎨', desc: 'Plans festival posters, banners, logos, color palettes & layouts.', added: true, enabled: true, adminEnabled: true, connected: true, estCost: '₹260/mo', actualCost: 0, tasks: 0, creditCost: 4, samplePrompt: 'Suggest a vibrant festive sale poster concept with headline, offer badge, colors, and Hindi + English tagline.', appPage: 'AI Design Studio' },
      { id: 'ocr', name: 'Bill & Receipt Scanner (OCR)', icon: '📄', desc: 'Reads uploaded bill/receipt photos and extracts vendor, GST & totals.', added: true, enabled: true, adminEnabled: true, connected: true, estCost: '₹210/mo', actualCost: 0, tasks: 0, creditCost: 3, samplePrompt: 'Attach a bill or receipt photo using the clip icon — I will read vendor name, items, GST, and total amount.', appPage: 'Bill Book' },
      { id: 'counter', name: 'AI Visual Counter', icon: '🔢', desc: 'Counts visible stock boxes, bottles, tools & items in uploaded photos.', added: true, enabled: true, adminEnabled: true, connected: true, estCost: '₹210/mo', actualCost: 0, tasks: 0, creditCost: 3, samplePrompt: 'Attach a photo of your stock/items using the clip icon — I will count visible items and give a category breakdown.', appPage: 'AI Visual Counter' },
      { id: 'crm', name: 'Customer CRM Management', icon: '👥', desc: 'Segments repeat visitors and logs follow-up & interaction notes.', added: false, enabled: false, adminEnabled: true, connected: false, estCost: '₹200/mo', actualCost: 0, tasks: 0, creditCost: 2, samplePrompt: 'Create a 3-step follow-up plan to bring back VIP customers who have not visited in the last 60 days.', appPage: 'Client Book' },
      { id: 'staff', name: 'Staff Task Management', icon: '🧑‍💼', desc: 'Assigns daily shift checklists, roles & performance reminders.', added: false, enabled: false, adminEnabled: true, connected: false, estCost: '₹180/mo', actualCost: 0, tasks: 0, creditCost: 1, samplePrompt: 'Create a morning-to-evening shift checklist for 3 staff members: reception, senior artist, and helper.', appPage: 'Staff Management' },
      { id: 'inventory', name: 'Inventory Management', icon: '📦', desc: 'Plans low-stock alerts, reorder quantities & retail stock tracking.', added: false, enabled: false, adminEnabled: true, connected: false, estCost: '₹210/mo', actualCost: 0, tasks: 0, creditCost: 2, samplePrompt: 'Make a weekly low-stock audit checklist and reorder alert formula for my top 10 fast-moving products.', appPage: 'Purchase Register' },
      { id: 'todo', name: 'Tasks, Notes & Reminders', icon: '✅', desc: 'Converts voice/text notes into prioritized to-do lists & schedules.', added: true, enabled: true, adminEnabled: true, connected: true, estCost: '₹120/mo', actualCost: 0, tasks: 0, creditCost: 1, samplePrompt: 'Organize my day into a priority to-do list: follow up 5 leads, check pending bills, restock items, post 1 reel.', appPage: 'Tasks' },
      { id: 'google', name: 'Google Business Management', icon: '📍', desc: 'Drafts replies to Google reviews & updates store descriptions.', added: true, enabled: true, adminEnabled: true, connected: false, estCost: '₹190/mo', actualCost: 110, tasks: 38, creditCost: 4, samplePrompt: 'Write warm, SEO-friendly replies to one 5-star review and one 3-star review for my Google Business profile.', appPage: 'Settings' },
      { id: 'instagram', name: 'Instagram Management', icon: '📸', desc: 'Creates Reels scripts, DMs, captions & trending hashtag packs.', added: false, enabled: false, adminEnabled: true, connected: false, estCost: '₹320/mo', actualCost: 0, tasks: 0, creditCost: 3, samplePrompt: 'Write a viral 20-second Instagram Reel script, Hindi + English caption, and 12 relevant hashtags for my latest work.', appPage: 'Multi Social Media Post' },
      { id: 'marketing', name: 'Marketing & Promotions', icon: '🎯', desc: 'Creates festival campaign drafts & offers (requires approval).', added: false, enabled: false, adminEnabled: true, connected: false, estCost: '₹400/mo', actualCost: 0, tasks: 0, creditCost: 5, samplePrompt: 'Plan a 3-day Festive Discount Campaign with WhatsApp broadcast copy, offer idea, and call-to-action.', appPage: 'Promotion Hub' },
      { id: 'reports', name: 'Daily Business Reports', icon: '📊', desc: 'Compiles end-of-day revenue, booking & AI work summaries.', added: true, enabled: true, adminEnabled: true, connected: true, estCost: '₹150/mo', actualCost: 95, tasks: 30, creditCost: 5, samplePrompt: 'Create a clean End-of-Day Business Report template covering sales, expenses, bookings, staff attendance, and tomorrow’s goals.', appPage: 'Daily Report' },
    ],
    connections: [
      { id: 'gemini', name: 'Gemini AI Provider API', desc: 'Core reasoning & multilingual language engine', connected: true, icon: '✦' },
      { id: 'whatsapp', name: 'WhatsApp Business API', desc: 'Official Meta Cloud API connection', connected: true, icon: '💬' },
      { id: 'voice', name: 'Voice Calling Provider', desc: 'SIP / Cloud telephony voice bridge', connected: false, icon: '📞' },
      { id: 'email', name: 'Email Provider (SMTP/OAuth)', desc: 'Business domain email sync', connected: false, icon: '✉️' },
      { id: 'google', name: 'Google Business Profile API', desc: 'Official OAuth reviews & profile sync', connected: false, icon: '📍' },
      { id: 'instagram', name: 'Instagram Official API', desc: 'Meta Graph API DM & comment access', connected: false, icon: '📸' },
    ],
    workLogs: [
      { id: 1, task: 'Confirmed Facial Booking #BK-902', feature: 'Automatic Booking Management', time: 'Today, 08:15 PM', status: 'Completed', result: 'Slot locked & confirmation sent', ref: 'CUST-441', period: 'Daily', credits: 3 },
      { id: 2, task: 'Answered Bridal Package Pricing Query', feature: 'WhatsApp AI Assistant', time: 'Today, 07:48 PM', status: 'Completed', result: 'Shared brochure PDF', ref: 'CUST-882', period: 'Daily', credits: 2 },
      { id: 3, task: 'Drafted GST Invoice #INV-2241', feature: 'Billing & Invoice Assistant', time: 'Today, 06:30 PM', status: 'Pending Approval', result: 'Awaiting vendor check', ref: 'CUST-129', period: 'Daily', credits: 3 },
      { id: 4, task: 'Inbound Call: Reschedule Hair Spa', feature: 'AI Voice Calling', time: 'Today, 05:12 PM', status: 'Completed', result: 'Moved to Sat 4:00 PM', ref: 'CUST-309', period: 'Daily', credits: 10 },
      { id: 5, task: 'Google Review Reply Draft (5★)', feature: 'Google Business Management', time: 'Yesterday, 09:05 PM', status: 'Completed', result: 'Posted with thank-you note', ref: 'GBR-77', period: 'Weekly', credits: 4 },
      { id: 6, task: 'Bulk Refund Request Triggered', feature: 'Billing & Invoice Assistant', time: 'Dec 16, 02:20 PM', status: 'Approval Required', result: 'Blocked by safety rule', ref: 'CUST-512', period: 'Weekly', credits: 0 },
      { id: 7, task: 'Outbound Reminder Call Failed', feature: 'AI Voice Calling', time: 'Dec 14, 11:10 AM', status: 'Failed', result: 'Number switched off', ref: 'CUST-204', period: 'Monthly', credits: 0 },
    ],
    auditLogs: [
      { time: 'Today, 08:15 PM', event: 'AI Task Completed', actor: 'Aria AI', detail: 'Booking #BK-902 confirmed (-3 credits)', type: 'ok' },
      { time: 'Today, 06:30 PM', event: 'Human Approval Triggered', actor: 'Safety Policy', detail: 'Invoice #INV-2241 queued for review', type: 'warn' },
      { time: 'Dec 16, 02:20 PM', event: 'Refund Action Blocked', actor: 'Admin Rule', detail: 'Mandatory human approval enforced', type: 'warn' },
      { time: 'Dec 14, 11:10 AM', event: 'Call Retry Exhausted', actor: 'Voice Provider', detail: 'CUST-204 unreachable', type: 'err' },
    ],
  };
}

function PastelToggle({
  checked,
  disabled,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      className={cn(
        'relative inline-flex h-[26px] w-[48px] shrink-0 items-center rounded-full border transition-all duration-200 focus:outline-none',
        disabled && 'opacity-45 cursor-not-allowed',
        !disabled && 'cursor-pointer',
        checked
          ? 'bg-gradient-to-r from-[#78C8F5] via-[#C8B8FF] to-[#F7A8D8] border-white shadow-[0_0_14px_rgba(120,200,245,0.55),0_0_8px_rgba(247,168,216,0.45)]'
          : 'bg-slate-200 border-slate-300 shadow-inner'
      )}
    >
      <span
        className={cn(
          'inline-block h-[18px] w-[18px] rounded-full bg-white shadow-md transition-transform duration-200',
          checked ? 'translate-x-[24px]' : 'translate-x-[3px]'
        )}
      />
    </button>
  );
}

const GLASS_CARD =
  'rounded-[22px] border border-white/95 bg-gradient-to-br from-white/90 to-[#F8FAFF]/80 backdrop-blur-xl shadow-[0_16px_36px_-12px_rgba(120,160,210,0.28),0_6px_18px_-6px_rgba(247,168,216,0.22),inset_0_1px_0_rgba(255,255,255,0.95)] transition-all duration-300';

const GLASS_CARD_HOVER =
  'hover:-translate-y-1 hover:border-[#78C8F5]/75 hover:shadow-[0_24px_44px_-12px_rgba(120,160,210,0.36),0_10px_26px_-6px_rgba(247,168,216,0.32)]';

const BTN_PASTEL_3D =
  'bg-gradient-to-r from-[#78C8F5] via-[#9EBEF9] to-[#F7A8D8] text-slate-900 font-black border border-white/90 shadow-[0_10px_24px_-6px_rgba(247,168,216,0.6),0_5px_14px_-4px_rgba(120,200,245,0.45),inset_0_1px_2px_rgba(255,255,255,0.9)] hover:-translate-y-0.5 hover:brightness-[1.03] active:translate-y-0 transition-all cursor-pointer';

const BTN_LIGHT_3D =
  'bg-gradient-to-b from-white/95 to-[#E4F4FF]/85 text-slate-800 font-bold border border-[#78C8F5]/50 shadow-[0_6px_14px_rgba(120,160,210,0.18),inset_0_1px_0_rgba(255,255,255,0.95)] hover:border-[#F7A8D8] hover:from-white hover:to-[#FCE4F2] hover:-translate-y-0.5 transition-all cursor-pointer';

const TEXT_GRADIENT =
  'bg-gradient-to-r from-[#2563EB] via-[#38BDF8] to-[#EC4899] bg-clip-text text-transparent';

export default function SpecialDesignAiAgentPage() {
  const { setHomeScreen, businessDetails, currentUser } = useAppState();

  const storageKey = useMemo(
    () => `dukaango_ai_agent_v1_${currentUser?.uid || 'guest'}`,
    [currentUser?.uid]
  );

  const [savedRecordsCount, setSavedRecordsCount] = useState(0);
  useEffect(() => {
    const syncCount = () => {
      setSavedRecordsCount(readLocalAgentRecords(storageKey).length);
    };
    syncCount();
    window.addEventListener(AI_RECORDS_UPDATED_EVENT, syncCount);
    return () => window.removeEventListener(AI_RECORDS_UPDATED_EVENT, syncCount);
  }, [storageKey]);

  const [agent, setAgent] = useState<AiAgentState>(() =>
    createInitialState(
      businessDetails?.name && businessDetails.name !== 'SUPREME HUB' ? businessDetails.name : 'LuxeGlow Studio & Spa',
      currentUser?.displayName || 'Priya Sharma',
      currentUser?.email || 'hello@luxeglowstudio.in',
      businessDetails?.phone || '+91 98200 12345',
      businessDetails?.address || 'Mumbai, India'
    )
  );

  const [currentView, setCurrentView] = useState<ViewKey>('profile');
  const [wizardStep, setWizardStep] = useState<number>(1);
  const [dashTab, setDashTab] = useState<DashTabKey>('overview');
  const [reportFilter, setReportFilter] = useState<ReportFilter>('Daily');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Modals
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [quickConfigModuleId, setQuickConfigModuleId] = useState<string | null>(null);
  const [quickConfigDraft, setQuickConfigDraft] = useState('');
  const [testModal, setTestModal] = useState<{
    open: boolean;
    loading: boolean;
    name: string;
    creditCost: number;
  }>({ open: false, loading: false, name: '', creditCost: 0 });
  const [customLimitInput, setCustomLimitInput] = useState('2500');
  const [chatHandoff, setChatHandoff] = useState<{ skillId: string | null; prompt: string | null }>({
    skillId: null,
    prompt: null,
  });

  // Hydrate saved state from localStorage & safely merge newly added AI Agent modules
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as AiAgentState;
        if (parsed && parsed.modules && parsed.config) {
          const defaults = createInitialState(
            parsed.config.businessName,
            parsed.profileOwner,
            parsed.profileEmail,
            parsed.profilePhone,
            parsed.profileCity
          );
          const mergedModules = defaults.modules.map((defMod) => {
            const existing = parsed.modules.find((m) => m.id === defMod.id);
            return existing
              ? { ...defMod, ...existing, samplePrompt: defMod.samplePrompt, appPage: defMod.appPage }
              : defMod;
          });
          setAgent({ ...parsed, modules: mergedModules });
          setCustomLimitInput(String(parsed.totalCredits));
        }
      }
    } catch {
      // ignore storage errors
    }
  }, [storageKey]);

  // Persist changes
  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(agent));
    } catch {
      // ignore storage errors
    }
  }, [agent, storageKey]);

  const remainingCredits = Math.max(0, agent.totalCredits - agent.usedCredits);
  const creditPercent =
    agent.totalCredits > 0 ? Math.min(100, Math.round((remainingCredits / agent.totalCredits) * 100)) : 0;

  const showToast = (message: string, type: ToastType = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  };

  const openAiModule = () => {
    if (!agent.adminGlobalEnabled) {
      showToast('AI Agent System is currently paused by the Admin.', 'error');
      return;
    }
    setCurrentView(agent.aiActivated ? 'dashboard' : 'wizard');
  };

  const openChatbotWithSkill = (skillId?: string | null, prompt?: string | null) => {
    setChatHandoff({ skillId: skillId || null, prompt: prompt || null });
    setCurrentView('chat');
    setMobileNavOpen(false);
  };

  const handleChatbotTaskCompleted = ({
    moduleId,
    moduleName,
    taskTitle,
    creditCost,
    requiresApproval,
    resultSummary,
  }: {
    moduleId: string;
    moduleName: string;
    taskTitle: string;
    creditCost: number;
    requiresApproval: boolean;
    resultSummary: string;
  }) => {
    setAgent((prev) => {
      const nextUsed = Math.min(prev.totalCredits, prev.usedCredits + creditCost);
      const nextRem = Math.max(0, prev.totalCredits - nextUsed);
      return {
        ...prev,
        usedCredits: nextUsed,
        modules: prev.modules.map((m) =>
          m.id === moduleId ? { ...m, tasks: m.tasks + 1, added: true, enabled: true } : m
        ),
        workLogs: [
          {
            id: Date.now(),
            task: taskTitle,
            feature: moduleName,
            time: 'Just now',
            status: requiresApproval ? 'Approval Required' : 'Completed',
            result: resultSummary.slice(0, 120),
            ref: 'CHAT-' + Math.floor(100 + Math.random() * 899),
            period: 'Daily',
            credits: creditCost,
          },
          ...prev.workLogs,
        ],
        auditLogs: [
          {
            time: 'Just now',
            event: requiresApproval ? 'Approval Flagged (Chatbot)' : 'AI Chat Task Completed',
            actor: `${prev.config.aiName} AI`,
            detail: `${taskTitle} (-${creditCost} credits, ${nextRem} left)`,
            type: requiresApproval ? 'warn' : 'ok',
          },
          ...prev.auditLogs,
        ],
      };
    });
    showToast(
      requiresApproval
        ? `Draft ready — flagged for your approval (-${creditCost} cr).`
        : `Task done by ${agent.config.aiName}! Logged to Work Reports (-${creditCost} cr).`,
      requiresApproval ? 'warn' : 'success'
    );
  };

  const deductCredits = (amount: number, featureName: string, taskLabel: string): boolean => {
    if (!agent.adminGlobalEnabled) {
      showToast('AI System is paused by Admin.', 'error');
      return false;
    }
    if (remainingCredits < amount) {
      showToast(`Insufficient credits! Need ${amount}, only ${remainingCredits} left. AI Auto-Paused.`, 'error');
      return false;
    }

    const newUsed = agent.usedCredits + amount;
    const newRem = Math.max(0, agent.totalCredits - newUsed);
    const newPct = agent.totalCredits > 0 ? Math.round((newRem / agent.totalCredits) * 100) : 0;

    setAgent((prev) => ({
      ...prev,
      usedCredits: prev.usedCredits + amount,
      modules: prev.modules.map((m) =>
        m.name === featureName ? { ...m, tasks: m.tasks + 1 } : m
      ),
      workLogs: [
        {
          id: Date.now(),
          task: taskLabel,
          feature: featureName,
          time: 'Just now',
          status: 'Completed',
          result: `Executed live (-${amount} credits)`,
          ref: 'LIVE-' + Math.floor(100 + Math.random() * 899),
          period: 'Daily',
          credits: amount,
        },
        ...prev.workLogs,
      ],
      auditLogs: [
        {
          time: 'Just now',
          event: 'Credit Deducted',
          actor: `${prev.config.aiName} AI`,
          detail: `${featureName} (-${amount} credits, ${newRem} left)`,
          type: 'ok',
        },
        ...prev.auditLogs,
      ],
    }));

    if (newRem === 0) {
      showToast('Credits reached 0! All AI agents auto-paused.', 'warn');
    } else if (newPct < 20) {
      showToast(`Low Balance Alert: Only ${newRem} credits (${newPct}%) remaining!`, 'warn');
    } else {
      showToast(`Task completed! -${amount} credits deducted (${newRem} left).`, 'success');
    }
    return true;
  };

  const buyCreditPack = (amount: number, price: string) => {
    setAgent((prev) => ({
      ...prev,
      totalCredits: prev.totalCredits + amount,
      auditLogs: [
        {
          time: 'Just now',
          event: 'Credits Purchased',
          actor: 'Vendor Top-Up',
          detail: `Added +${amount.toLocaleString()} credits (${price})`,
          type: 'ok',
        },
        ...prev.auditLogs,
      ],
    }));
    setCustomLimitInput(String(agent.totalCredits + amount));
    setTopUpOpen(false);
    showToast(`Success! +${amount.toLocaleString()} credits added to your wallet.`, 'success');
  };

  const toggleModuleAdded = (id: string) => {
    const mod = agent.modules.find((m) => m.id === id);
    if (!mod) return;
    const nextAdded = !mod.added;
    setAgent((prev) => ({
      ...prev,
      modules: prev.modules.map((m) =>
        m.id === id ? { ...m, added: nextAdded, enabled: nextAdded } : m
      ),
    }));
    showToast(`${mod.name} ${nextAdded ? 'added to' : 'removed from'} your AI Employee.`, nextAdded ? 'success' : 'info');
  };

  const toggleModuleEnabled = (id: string, val: boolean) => {
    const mod = agent.modules.find((m) => m.id === id);
    if (!mod) return;
    setAgent((prev) => ({
      ...prev,
      modules: prev.modules.map((m) =>
        m.id === id ? { ...m, enabled: val, added: val ? true : m.added } : m
      ),
    }));
    showToast(`${mod.name} ${val ? 'enabled' : 'disabled'}.`, 'info');
  };

  const toggleConnection = (id: string) => {
    const conn = agent.connections.find((c) => c.id === id);
    if (!conn) return;
    const nextConnected = !conn.connected;
    setAgent((prev) => ({
      ...prev,
      connections: prev.connections.map((c) =>
        c.id === id ? { ...c, connected: nextConnected } : c
      ),
    }));
    showToast(`${conn.name} ${nextConnected ? 'connected (Demo).' : 'disconnected.'}`, nextConnected ? 'success' : 'info');
  };

  const runTestAiService = (name: string, creditCost = 0) => {
    setTestModal({ open: true, loading: true, name, creditCost });
    window.setTimeout(() => {
      if (creditCost > 0) {
        const ok = deductCredits(creditCost, name, `Live Test: ${name}`);
        if (!ok) {
          setTestModal({ open: false, loading: false, name: '', creditCost: 0 });
          return;
        }
      }
      setTestModal({ open: true, loading: false, name, creditCost });
    }, 650);
  };

  const openQuickConfig = (id: string) => {
    const mod = agent.modules.find((m) => m.id === id);
    if (!mod) return;
    setQuickConfigModuleId(id);
    setQuickConfigDraft(mod.fallbackMessage || 'Thanks for reaching out! Our team will confirm this shortly.');
  };

  const saveQuickConfig = () => {
    if (!quickConfigModuleId) return;
    const mod = agent.modules.find((m) => m.id === quickConfigModuleId);
    setAgent((prev) => ({
      ...prev,
      modules: prev.modules.map((m) =>
        m.id === quickConfigModuleId ? { ...m, fallbackMessage: quickConfigDraft } : m
      ),
    }));
    setQuickConfigModuleId(null);
    showToast(`Quick config saved for ${mod?.name || 'module'}.`, 'success');
  };

  const toggleGlobalAi = (enabled: boolean) => {
    setAgent((prev) => ({
      ...prev,
      adminGlobalEnabled: enabled,
      auditLogs: [
        {
          time: 'Just now',
          event: enabled ? 'Global AI Enabled' : 'Global AI Paused',
          actor: 'Admin',
          detail: `Global AI Agent System ${enabled ? 'enabled' : 'disabled'} by Admin`,
          type: enabled ? 'ok' : 'warn',
        },
        ...prev.auditLogs,
      ],
    }));
    showToast(`Global AI Agent System ${enabled ? 'enabled' : 'disabled'} by Admin.`, enabled ? 'success' : 'warn');
  };

  const toggleAdminModule = (id: string, enabled: boolean) => {
    const mod = agent.modules.find((m) => m.id === id);
    if (!mod) return;
    setAgent((prev) => ({
      ...prev,
      modules: prev.modules.map((m) => (m.id === id ? { ...m, adminEnabled: enabled } : m)),
    }));
    showToast(`Admin ${enabled ? 'enabled' : 'locked'} ${mod.name} globally.`, 'info');
  };

  const adminSwitchPlan = (planKey: PlanKey) => {
    const plan = PLANS[planKey];
    setAgent((prev) => ({
      ...prev,
      activePlan: planKey,
      totalCredits: plan.monthlyCredits,
      usedCredits: Math.min(prev.usedCredits, plan.monthlyCredits),
      auditLogs: [
        {
          time: 'Just now',
          event: 'Admin Plan Changed',
          actor: 'Admin',
          detail: `Switched to ${planKey} (${plan.monthlyCredits.toLocaleString()} credits)`,
          type: 'ok',
        },
        ...prev.auditLogs,
      ],
    }));
    setCustomLimitInput(String(plan.monthlyCredits));
    showToast(`Vendor plan updated to ${planKey} (${plan.monthlyCredits.toLocaleString()} credits).`, 'success');
  };

  const adminAddBonusCredits = (amount: number) => {
    setAgent((prev) => {
      const nextTotal = prev.totalCredits + amount;
      setCustomLimitInput(String(nextTotal));
      return {
        ...prev,
        totalCredits: nextTotal,
        auditLogs: [
          {
            time: 'Just now',
            event: 'Admin Bonus Credits',
            actor: 'Admin',
            detail: `Added +${amount.toLocaleString()} bonus credits`,
            type: 'ok',
          },
          ...prev.auditLogs,
        ],
      };
    });
    showToast(`Admin added +${amount.toLocaleString()} bonus credits!`, 'success');
  };

  const adminSetCustomLimit = () => {
    const val = parseInt(customLimitInput, 10);
    if (Number.isNaN(val) || val < 0) {
      showToast('Please enter a valid credit limit.', 'error');
      return;
    }
    setAgent((prev) => ({
      ...prev,
      totalCredits: val,
      usedCredits: Math.min(prev.usedCredits, val),
    }));
    showToast(`Custom credit limit set to ${val.toLocaleString()}.`, 'success');
  };

  const statusMeta = !agent.adminGlobalEnabled
    ? { dot: 'bg-rose-500', text: 'Paused by Admin', badge: 'Paused' }
    : remainingCredits === 0
      ? { dot: 'bg-amber-500', text: 'Paused (0 Credits)', badge: 'Top-Up' }
      : agent.aiActivated
        ? { dot: 'bg-emerald-500 animate-pulse', text: `${agent.config.aiName} Live`, badge: 'Live' }
        : { dot: 'bg-sky-400', text: 'Setup Ready', badge: 'New' };

  const bizInitials = useMemo(() => {
    const words = (agent.config.businessName || 'LS').trim().split(/\s+/);
    return words.slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('') || 'AI';
  }, [agent.config.businessName]);

  const filteredReports = useMemo(() => {
    if (reportFilter === 'Daily') return agent.workLogs.filter((l) => l.period === 'Daily');
    if (reportFilter === 'Weekly') return agent.workLogs.filter((l) => l.period === 'Daily' || l.period === 'Weekly');
    return agent.workLogs;
  }, [agent.workLogs, reportFilter]);

  const activeExpenses = useMemo(
    () => agent.modules.filter((m) => m.actualCost > 0),
    [agent.modules]
  );
  const totalMonthlyExpense = useMemo(
    () => activeExpenses.reduce((sum, m) => sum + m.actualCost, 0),
    [activeExpenses]
  );

  const donutData = useMemo(
    () => [
      { name: 'Completed', value: 1022 + Math.max(0, agent.workLogs.length - 7), color: '#78C8F5' },
      { name: 'Pending Approval', value: 3, color: '#F7A8D8' },
      { name: 'Failed', value: 4, color: '#CBD5E1' },
    ],
    [agent.workLogs.length]
  );

  const quickConfigModule = agent.modules.find((m) => m.id === quickConfigModuleId) || null;

  return (
    <div
      className="min-h-full w-full text-slate-800 font-sans pb-16 relative overflow-x-hidden"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 68% 52% at 8% 0%, rgba(120, 200, 245, 0.52) 0%, transparent 62%), radial-gradient(ellipse 65% 50% at 94% 6%, rgba(247, 168, 216, 0.50) 0%, transparent 60%), radial-gradient(ellipse 60% 48% at 50% 98%, rgba(200, 184, 255, 0.36) 0%, transparent 62%), linear-gradient(135deg, #E4F4FF 0%, #F8FAFF 46%, #FCE4F2 100%)',
      }}
    >
      {/* TOAST CONTAINER */}
      <div className="fixed bottom-5 right-5 z-[110] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              GLASS_CARD,
              'pointer-events-auto px-4 py-3 flex items-center gap-2.5 text-xs font-bold shadow-xl border',
              t.type === 'success' && 'border-sky-300 text-slate-800',
              t.type === 'info' && 'border-pink-300 text-slate-800',
              t.type === 'error' && 'border-rose-300 text-rose-700',
              t.type === 'warn' && 'border-amber-300 text-amber-800'
            )}
          >
            <span className="text-base">
              {t.type === 'success' ? '✨' : t.type === 'error' ? '⚠️' : t.type === 'warn' ? '🛡️' : 'ℹ️'}
            </span>
            <span>{t.message}</span>
          </div>
        ))}
      </div>

      {/* TOP AI AGENT MODULE NAVIGATION BAR */}
      <div className="sticky top-0 z-40 border-b border-white/85 bg-white/75 backdrop-blur-xl shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          {/* Left: Back + Brand */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setHomeScreen('Home')}
              className={cn(BTN_LIGHT_3D, 'h-9 px-3 rounded-xl text-xs inline-flex items-center gap-1.5 shrink-0')}
            >
              <ArrowLeft className="w-3.5 h-3.5 stroke-[2.6]" />
              <span className="hidden sm:inline">Overview</span>
            </button>
            <div
              className="w-9 h-9 rounded-2xl flex items-center justify-center text-slate-900 font-extrabold shadow-md border border-white shrink-0"
              style={{ background: 'linear-gradient(135deg, #78C8F5, #C8B8FF, #F7A8D8)' }}
            >
              <span className="text-base">✦</span>
            </div>
            <div className="leading-tight min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-slate-900 text-sm sm:text-base tracking-tight truncate">
                  Dukaan<span className={TEXT_GRADIENT}>Go</span>
                </span>
                <span className="hidden xl:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FCE4F2] text-pink-700 border border-[#F7A8D8]">
                  <span className="w-1.5 h-1.5 rounded-full bg-pink-500 animate-pulse" />
                  3D Pastel Edition
                </span>
              </div>
              <p className="text-[11px] text-slate-600 hidden sm:block truncate">
                Vendor AI Agent • Live Credit Wallet
              </p>
            </div>
          </div>

          {/* Center: Desktop 5-View Switcher */}
          <nav className="hidden md:flex items-center gap-1 p-1 rounded-2xl bg-white/85 border border-sky-200/80 shadow-inner">
            {(
              [
                ['profile', 'Vendor Profile'],
                ['chat', '💬 AI Agent Chat'],
                ['records', `📜 Records${savedRecordsCount > 0 ? ` (${savedRecordsCount})` : ''}`],
                ['wizard', 'AI Setup Wizard'],
                ['dashboard', 'Central AI Dashboard'],
                ['admin', 'Admin Control Panel'],
              ] as [ViewKey, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCurrentView(key)}
                className={cn(
                  'px-3 py-1.5 rounded-xl text-xs transition-all cursor-pointer whitespace-nowrap',
                  currentView === key
                    ? 'font-black text-slate-900 shadow-sm border border-white bg-gradient-to-r from-[#78C8F5] to-[#F7A8D8]'
                    : 'font-bold text-slate-600 hover:text-slate-900'
                )}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Right: Credit Pill + Status Pill + Mobile Menu */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setTopUpOpen(true)}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold bg-white/95 text-slate-900 border border-sky-300/80 hover:border-pink-400 transition cursor-pointer shadow-sm"
            >
              <span>🪙</span>
              <span>{remainingCredits.toLocaleString()}</span>
              <span className="text-[10px] text-slate-500 font-semibold">Credits</span>
            </button>
            <div className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-white/90 text-slate-800 border border-pink-200">
              <span className={cn('w-2 h-2 rounded-full', statusMeta.dot)} />
              <span>{statusMeta.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="md:hidden p-2 rounded-xl bg-white/95 border border-sky-200 text-slate-700 shadow-sm"
              aria-label="Toggle AI Agent Menu"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="md:hidden border-t border-sky-100 bg-white/95 backdrop-blur-xl px-4 py-3 space-y-1.5">
            {(
              [
                ['profile', 'Vendor Profile Settings'],
                ['chat', '💬 AI Agent Chat (Give Work)'],
                ['records', `📜 Chat & Work Records${savedRecordsCount > 0 ? ` (${savedRecordsCount})` : ''}`],
                ['wizard', 'AI Setup Wizard'],
                ['dashboard', 'Central AI Dashboard'],
                ['admin', 'Admin Control Panel'],
              ] as [ViewKey, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setCurrentView(key);
                  setMobileNavOpen(false);
                }}
                className={cn(
                  'w-full text-left px-3 py-2.5 rounded-xl text-sm font-bold',
                  currentView === key
                    ? 'bg-gradient-to-r from-[#78C8F5]/40 to-[#F7A8D8]/40 text-slate-900'
                    : 'text-slate-700 hover:bg-sky-50'
                )}
              >
                {label}
              </button>
            ))}
            <div className="pt-2 flex items-center justify-between text-xs border-t border-sky-100">
              <span className="text-slate-800 font-bold">🪙 {remainingCredits.toLocaleString()} Credits Left</span>
              <button
                type="button"
                onClick={() => {
                  setTopUpOpen(true);
                  setMobileNavOpen(false);
                }}
                className="text-pink-600 underline font-bold"
              >
                + Buy Credits
              </button>
            </div>
          </div>
        )}
      </div>

      {/* MAIN CONTENT AREA */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Global Admin Disabled Banner */}
        {!agent.adminGlobalEnabled && (
          <div className={cn(GLASS_CARD, 'border-rose-300 bg-rose-50/95 p-4 flex items-center gap-3 text-rose-800')}>
            <span className="text-xl">🔒</span>
            <div className="text-sm font-medium">
              <span className="font-extrabold text-rose-700">AI Agent System Paused by Admin: </span>
              The Admin Control Panel has disabled the global AI Agent switch. All Digital My Business vendor data, bookings, and billing remain completely untouched.
            </div>
          </div>
        )}

        {/* Auto-Pause Zero Credits Banner */}
        {agent.adminGlobalEnabled && remainingCredits === 0 && (
          <div className={cn(GLASS_CARD, 'border-amber-300 bg-amber-50/95 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-900')}>
            <div className="flex items-center gap-3">
              <span className="text-2xl">⏸️</span>
              <div className="text-sm font-medium">
                <span className="font-extrabold text-amber-800">AI Agents Auto-Paused (0 Credits Remaining): </span>
                To prevent unexpected charges, all automated tasks are paused. Top up credits or upgrade your plan to resume immediately.
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTopUpOpen(true)}
              className={cn(BTN_PASTEL_3D, 'px-4 py-2 rounded-xl text-xs whitespace-nowrap')}
            >
              + Buy Extra Credits
            </button>
          </div>
        )}

        {/* ================================================================ */}
        {/* VIEW 1: VENDOR PROFILE SETTINGS (WITH SINGLE 3D AI AGENT BUTTON) */}
        {/* ================================================================ */}
        {currentView === 'profile' && (
          <section className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-widest text-sky-600">
                  Digital My Business Vendor Portal
                </p>
                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                  Vendor Profile Settings
                </h1>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setHomeScreen('Appointments')}
                  className="px-3.5 py-2 rounded-xl bg-white/80 hover:bg-white border border-sky-200 text-slate-600"
                >
                  Bookings
                </button>
                <button
                  type="button"
                  onClick={() => setHomeScreen('Bill Book')}
                  className="px-3.5 py-2 rounded-xl bg-white/80 hover:bg-white border border-sky-200 text-slate-600"
                >
                  Billing
                </button>
                <button
                  type="button"
                  onClick={() => setHomeScreen('Catalog')}
                  className="px-3.5 py-2 rounded-xl bg-white/80 hover:bg-white border border-sky-200 text-slate-600"
                >
                  Catalogue
                </button>
                <button
                  type="button"
                  onClick={() => setHomeScreen('Staff Management')}
                  className="px-3.5 py-2 rounded-xl bg-white/80 hover:bg-white border border-sky-200 text-slate-600"
                >
                  Staff
                </button>
                <span className="px-3.5 py-2 rounded-xl bg-white border border-pink-300 text-pink-700 font-extrabold shadow-sm">
                  Profile Settings
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left: Business Identity Card + SINGLE 3D AI AGENT BUTTON */}
              <div className={cn(GLASS_CARD, GLASS_CARD_HOVER, 'p-6 flex flex-col justify-between gap-6')}>
                <div>
                  <div className="flex items-center gap-4">
                    <div
                      className="w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-black text-slate-900 shadow-md border border-white shrink-0"
                      style={{ background: 'linear-gradient(135deg, #78C8F5, #C8B8FF, #F7A8D8)' }}
                    >
                      {bizInitials}
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-lg font-extrabold text-slate-900 truncate">
                        {agent.config.businessName}
                      </h2>
                      <p className="text-xs font-semibold text-slate-500">Vendor ID: #DG-4821</p>
                      <span className="inline-flex items-center gap-1.5 mt-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#E4F4FF] text-sky-700 border border-[#78C8F5]">
                        <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
                        {agent.activePlan} Plan Active
                      </span>
                    </div>
                  </div>

                  <div className="mt-6 space-y-3 text-sm">
                    <div className="flex justify-between py-2 border-b border-sky-100">
                      <span className="text-slate-500 font-medium">Owner</span>
                      <span className="font-bold text-slate-900">{agent.profileOwner}</span>
                    </div>
                    <div className="flex justify-between py-2 border-b border-sky-100">
                      <span className="text-slate-500 font-medium">City</span>
                      <span className="font-bold text-slate-900 truncate max-w-[180px]">{agent.profileCity}</span>
                    </div>
                    <div className="flex justify-between py-2 border-b border-sky-100">
                      <span className="text-slate-500 font-medium">Digital My Business Wallet</span>
                      <span className="font-bold text-sky-700">₹14,250.00</span>
                    </div>
                    <div className="flex justify-between py-2">
                      <span className="text-slate-500 font-medium">AI Credits Left</span>
                      <span className={cn('font-black', TEXT_GRADIENT)}>
                        {remainingCredits.toLocaleString()} / {agent.totalCredits.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>

                {/* SINGLE UNIFIED 3D AI AGENT BUTTON + QUICK CHATBOT */}
                <div className="pt-4 border-t border-pink-100 space-y-2.5">
                  <button
                    type="button"
                    onClick={openAiModule}
                    className={cn(BTN_PASTEL_3D, 'w-full py-4 px-5 rounded-2xl text-base flex items-center justify-center gap-2.5')}
                  >
                    <span className="text-lg">✨</span>
                    <span>AI AGENT</span>
                    <span className="ml-1 px-2 py-0.5 text-[10px] font-black uppercase rounded-full bg-white/80 text-slate-900 border border-white">
                      {statusMeta.badge}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openChatbotWithSkill(null, null)}
                    className="w-full py-3 px-4 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white font-black text-xs uppercase tracking-wider shadow-[0_4px_0_#1E3A8A] hover:brightness-105 transition cursor-pointer flex items-center justify-center gap-2"
                  >
                    <span>💬 Give Work in Chatbot ({agent.modules.length} Skills)</span>
                  </button>
                  <p className="text-[11px] font-semibold text-center text-slate-500">
                    Voice + Chat + Photo • Assign any business task directly
                  </p>
                </div>
              </div>

              {/* Right: Business Information Form */}
              <div className={cn(GLASS_CARD, 'lg:col-span-2 p-6 space-y-5')}>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-extrabold text-slate-900">Business Information</h3>
                  <span className="text-[11px] px-2.5 py-1 rounded-full bg-[#E4F4FF] text-sky-700 border border-sky-200 font-bold">
                    Existing settings preserved
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">Business Name</label>
                    <input
                      type="text"
                      value={agent.config.businessName}
                      onChange={(e) =>
                        setAgent((p) => ({ ...p, config: { ...p.config, businessName: e.target.value } }))
                      }
                      className="w-full px-4 py-2.5 rounded-xl text-sm font-semibold bg-white/95 border border-sky-200 text-slate-900 focus:outline-none focus:border-pink-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">Owner Name</label>
                    <input
                      type="text"
                      value={agent.profileOwner}
                      onChange={(e) => setAgent((p) => ({ ...p, profileOwner: e.target.value }))}
                      className="w-full px-4 py-2.5 rounded-xl text-sm font-semibold bg-white/95 border border-sky-200 text-slate-900 focus:outline-none focus:border-pink-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">Contact Email</label>
                    <input
                      type="email"
                      value={agent.profileEmail}
                      onChange={(e) => setAgent((p) => ({ ...p, profileEmail: e.target.value }))}
                      className="w-full px-4 py-2.5 rounded-xl text-sm font-semibold bg-white/95 border border-sky-200 text-slate-900 focus:outline-none focus:border-pink-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">Phone Number</label>
                    <input
                      type="text"
                      value={agent.profilePhone}
                      onChange={(e) => setAgent((p) => ({ ...p, profilePhone: e.target.value }))}
                      className="w-full px-4 py-2.5 rounded-xl text-sm font-semibold bg-white/95 border border-sky-200 text-slate-900 focus:outline-none focus:border-pink-400"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">Working Hours</label>
                    <input
                      type="text"
                      value={agent.config.workingHours}
                      onChange={(e) =>
                        setAgent((p) => ({ ...p, config: { ...p.config, workingHours: e.target.value } }))
                      }
                      className="w-full px-4 py-2.5 rounded-xl text-sm font-semibold bg-white/95 border border-sky-200 text-slate-900 focus:outline-none focus:border-pink-400"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => showToast('Digital My Business AI profile settings saved.', 'info')}
                    className={cn(BTN_LIGHT_3D, 'px-5 py-2.5 rounded-xl text-sm')}
                  >
                    Save Profile Changes
                  </button>
                </div>
              </div>
            </div>

            {/* Dedicated AI Agent Profile, Features, Live Access & Training Center */}
            <AiAgentProfileTrainingPanel
              aiName={agent.config.aiName}
              businessName={agent.config.businessName}
              workingHours={agent.config.workingHours}
              language={agent.config.language}
              replyStyle={agent.config.replyStyle}
              voicePreference={agent.config.voicePreference}
              remainingCredits={remainingCredits}
              totalCredits={agent.totalCredits}
              modules={agent.modules}
              onAiNameChange={(nextName) => {
                setAgent((p) => ({ ...p, config: { ...p.config, aiName: nextName } }));
                showToast(`AI Agent ka naam "${nextName}" set ho gaya!`, 'success');
              }}
              onToggleModule={toggleModuleEnabled}
              onOpenChatWithSkill={openChatbotWithSkill}
              onOpenAppPage={(page) => setHomeScreen(page)}
              onNotify={showToast}
            />
          </section>
        )}

        {/* ================================================================ */}
        {/* VIEW 2: 5-STEP AI AGENT SETUP WIZARD                             */}
        {/* ================================================================ */}
        {currentView === 'wizard' && (
          <section className="space-y-6">
            {/* Stepper */}
            <div className={cn(GLASS_CARD, 'p-4 sm:p-5')}>
              <div className="flex items-center justify-between gap-2 overflow-x-auto pb-1">
                <div className="flex items-center gap-2 sm:gap-4 min-w-max w-full justify-between">
                  {WIZARD_STEPS.map((s, idx) => {
                    const active = s.num === wizardStep;
                    const done = s.num < wizardStep;
                    return (
                      <React.Fragment key={s.num}>
                        <button
                          type="button"
                          onClick={() => setWizardStep(s.num)}
                          className="flex items-center gap-2.5 cursor-pointer"
                        >
                          <div
                            className={cn(
                              'w-9 h-9 rounded-full flex items-center justify-center text-xs font-black transition-all',
                              active && 'text-slate-900 shadow-md scale-105 border border-white bg-gradient-to-br from-[#78C8F5] to-[#F7A8D8]',
                              done && 'bg-[#FCE4F2] text-pink-700 border border-[#F7A8D8]',
                              !active && !done && 'bg-white/90 text-slate-500 border border-sky-200'
                            )}
                          >
                            {done ? <Check className="w-4 h-4 stroke-[3]" /> : s.num}
                          </div>
                          <div className="text-left hidden sm:block">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                              Step {s.num}
                            </p>
                            <p className={cn('text-xs font-extrabold', active ? 'text-slate-900' : 'text-slate-500')}>
                              {s.title}
                            </p>
                          </div>
                        </button>
                        {idx < WIZARD_STEPS.length - 1 && (
                          <div
                            className={cn(
                              'h-1 flex-1 min-w-[20px] rounded-full',
                              done ? 'bg-gradient-to-r from-[#78C8F5] to-[#F7A8D8]' : 'bg-sky-100'
                            )}
                          />
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* STEP 1: WELCOME */}
            {wizardStep === 1 && (
              <div className={cn(GLASS_CARD, 'p-8 sm:p-12 text-center flex flex-col items-center gap-6')}>
                <div
                  className="w-36 h-36 rounded-full flex items-center justify-center my-2 border-2 border-white/95 animate-pulse"
                  style={{
                    background:
                      'radial-gradient(circle at 30% 24%, #FFFFFF 0%, #E4F4FF 24%, #78C8F5 54%, #C8B8FF 78%, #F7A8D8 100%)',
                    boxShadow:
                      '0 24px 54px -10px rgba(120, 200, 245, 0.55), 0 10px 30px -4px rgba(247, 168, 216, 0.45), inset -10px -12px 24px rgba(120, 140, 220, 0.35), inset 10px 10px 24px rgba(255, 255, 255, 0.95)',
                  }}
                >
                  <Sparkles className="w-16 h-16 text-white drop-shadow-md" />
                </div>
                <div className="max-w-xl space-y-2.5">
                  <span className="inline-flex px-3 py-1 rounded-full text-xs font-extrabold bg-[#E4F4FF] text-sky-700 border border-[#78C8F5]">
                    ✨ Digital My Business AI Employee
                  </span>
                  <h2 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
                    Welcome to Your <span className={TEXT_GRADIENT}>AI Employee</span>
                  </h2>
                  <p className="text-slate-600 text-sm sm:text-base font-medium">
                    Automate WhatsApp replies, voice calls, bookings, and billing for{' '}
                    <strong className="text-slate-900">{agent.config.businessName}</strong> — powered by your Admin-allocated AI Credit Wallet.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setWizardStep(2)}
                  className={cn(BTN_PASTEL_3D, 'px-9 py-4 rounded-2xl text-base')}
                >
                  Get Started →
                </button>
                <p className="text-[11px] font-semibold text-slate-500">
                  Your existing bookings, invoices, catalogue &amp; customer data remain completely untouched.
                </p>
              </div>
            )}

            {/* STEP 2: SELECT FEATURES (12 MODULES) */}
            {wizardStep === 2 && (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="text-2xl font-black text-slate-900">Select AI Features</h2>
                    <p className="text-xs sm:text-sm font-medium text-slate-600">
                      Showing {agent.modules.filter((m) => m.adminEnabled).length} of 12 modules enabled by Admin. Each task deducts credits from your plan wallet.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setWizardStep(3)}
                    className={cn(BTN_PASTEL_3D, 'px-5 py-2.5 rounded-xl text-sm self-start sm:self-auto')}
                  >
                    Next: Configure AI →
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {agent.modules
                    .filter((m) => m.adminEnabled)
                    .map((m) => (
                      <div
                        key={m.id}
                        className={cn(
                          GLASS_CARD,
                          GLASS_CARD_HOVER,
                          'p-5 flex flex-col justify-between gap-4',
                          m.added && 'border-pink-300 ring-1 ring-sky-200/80'
                        )}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl bg-gradient-to-br from-[#E4F4FF] to-[#FCE4F2] border border-white shadow-sm">
                              {m.icon}
                            </div>
                            <PastelToggle
                              checked={m.enabled}
                              disabled={!m.added}
                              onChange={(v) => toggleModuleEnabled(m.id, v)}
                            />
                          </div>
                          <h3 className="font-extrabold text-slate-900 mt-3.5 text-sm">{m.name}</h3>
                          <p className="text-xs font-medium text-slate-600 mt-1 leading-relaxed">{m.desc}</p>
                        </div>

                        <div className="space-y-3 pt-3 border-t border-sky-100">
                          <div className="flex items-center justify-between text-[11px]">
                            <span
                              className={cn(
                                'px-2 py-0.5 rounded-full font-bold',
                                m.connected
                                  ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                                  : 'bg-slate-100 text-slate-600'
                              )}
                            >
                              {m.connected ? '● Connected' : '○ Not Connected'}
                            </span>
                            <span className="font-extrabold text-pink-700">🪙 {m.creditCost} cr / task</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => toggleModuleAdded(m.id)}
                              className={cn(
                                'flex-1 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer',
                                m.added
                                  ? 'bg-[#FCE4F2] text-pink-700 border border-[#F7A8D8] hover:bg-pink-200/70'
                                  : BTN_LIGHT_3D
                              )}
                            >
                              {m.added ? '✓ Added (Remove)' : '+ Add Feature'}
                            </button>
                            <button
                              type="button"
                              onClick={() => openQuickConfig(m.id)}
                              className={cn(BTN_LIGHT_3D, 'px-3 py-2 rounded-xl text-xs')}
                              title="Quick Configure"
                            >
                              <SettingsIcon className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                </div>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setWizardStep(1)}
                    className={cn(BTN_LIGHT_3D, 'px-5 py-2.5 rounded-xl text-sm')}
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setWizardStep(3)}
                    className={cn(BTN_PASTEL_3D, 'px-6 py-2.5 rounded-xl text-sm')}
                  >
                    Continue →
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: CONFIGURE AI */}
            {wizardStep === 3 && (
              <div className={cn(GLASS_CARD, 'p-6 sm:p-8 space-y-6')}>
                <div>
                  <h2 className="text-2xl font-black text-slate-900">Configure AI Employee</h2>
                  <p className="text-sm font-medium text-slate-600">
                    Personalize tone, language, hours, and mandatory human approval safety rules.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">AI Employee Name</label>
                    <input
                      type="text"
                      value={agent.config.aiName}
                      onChange={(e) =>
                        setAgent((p) => ({ ...p, config: { ...p.config, aiName: e.target.value } }))
                      }
                      placeholder="Roshni, Kavita, Savita, Rita, Geeta..."
                      className="w-full px-4 py-2.5 rounded-xl text-sm font-semibold bg-white/95 border border-sky-200 text-slate-900"
                    />
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {['Roshni', 'Kavita', 'Savita', 'Rita', 'Geeta', 'Priya', 'Pooja', 'Aria'].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            setAgent((p) => ({ ...p, config: { ...p.config, aiName: preset } }));
                            showToast(`AI Assistant ka naam "${preset}" set ho gaya!`, 'success');
                          }}
                          className={cn(
                            'px-2.5 py-0.5 rounded-full text-[11px] font-bold border transition cursor-pointer',
                            agent.config.aiName.toLowerCase() === preset.toLowerCase()
                              ? 'bg-sky-600 text-white border-sky-700'
                              : 'bg-white text-slate-700 border-sky-200 hover:border-sky-500'
                          )}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">Business Name</label>
                    <input
                      type="text"
                      value={agent.config.businessName}
                      onChange={(e) =>
                        setAgent((p) => ({ ...p, config: { ...p.config, businessName: e.target.value } }))
                      }
                      className="w-full px-4 py-2.5 rounded-xl text-sm font-semibold bg-white/95 border border-sky-200 text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">Preferred Language</label>
                    <select
                      value={agent.config.language}
                      onChange={(e) =>
                        setAgent((p) => ({ ...p, config: { ...p.config, language: e.target.value } }))
                      }
                      className="w-full px-4 py-2.5 rounded-xl text-sm font-semibold bg-white/95 border border-sky-200 text-slate-900"
                    >
                      {['English', 'Hindi', 'English + Hinglish', 'Marathi + English', 'Tamil + English'].map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">Business Working Hours</label>
                    <input
                      type="text"
                      value={agent.config.workingHours}
                      onChange={(e) =>
                        setAgent((p) => ({ ...p, config: { ...p.config, workingHours: e.target.value } }))
                      }
                      className="w-full px-4 py-2.5 rounded-xl text-sm font-semibold bg-white/95 border border-sky-200 text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">Customer Reply Style</label>
                    <select
                      value={agent.config.replyStyle}
                      onChange={(e) =>
                        setAgent((p) => ({ ...p, config: { ...p.config, replyStyle: e.target.value } }))
                      }
                      className="w-full px-4 py-2.5 rounded-xl text-sm font-semibold bg-white/95 border border-sky-200 text-slate-900"
                    >
                      {['Friendly', 'Professional', 'Concise & Fast', 'Warm & Luxury'].map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">Voice Preference</label>
                    <select
                      value={agent.config.voicePreference}
                      onChange={(e) =>
                        setAgent((p) => ({ ...p, config: { ...p.config, voicePreference: e.target.value } }))
                      }
                      className="w-full px-4 py-2.5 rounded-xl text-sm font-semibold bg-white/95 border border-sky-200 text-slate-900"
                    >
                      {[
                        'Warm Female (Neutral Indian English)',
                        'Calm Male (Hindi/English)',
                        'Crisp Professional Female',
                      ].map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Mandatory Human Approval Rules */}
                <div className="p-5 rounded-2xl bg-gradient-to-r from-[#E4F4FF]/85 to-[#FCE4F2]/85 border border-white space-y-3">
                  <div className="flex items-center gap-2">
                    <Shield className="w-5 h-5 text-pink-600" />
                    <h3 className="font-extrabold text-slate-900 text-sm">Mandatory Human Approval Rules</h3>
                  </div>
                  <p className="text-xs font-medium text-slate-600">
                    Sensitive actions always pause and request vendor approval before executing.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
                    {(
                      [
                        ['refunds', 'Refunds'],
                        ['financials', 'Financial Transactions'],
                        ['salaries', 'Salary Changes'],
                        ['cancellations', 'Major Cancellations'],
                        ['bulkMarketing', 'Bulk Marketing'],
                      ] as [keyof AiAgentState['config']['approvals'], string][]
                    ).map(([key, label]) => (
                      <div
                        key={key}
                        className="flex items-center justify-between bg-white/95 px-3.5 py-2.5 rounded-xl border border-sky-100 shadow-sm"
                      >
                        <span className="text-xs font-bold text-slate-900">{label}</span>
                        <PastelToggle
                          checked={agent.config.approvals[key]}
                          onChange={(val) =>
                            setAgent((p) => ({
                              ...p,
                              config: {
                                ...p.config,
                                approvals: { ...p.config.approvals, [key]: val },
                              },
                            }))
                          }
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setWizardStep(2)}
                    className={cn(BTN_LIGHT_3D, 'px-5 py-2.5 rounded-xl text-sm')}
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      showToast('AI Employee configuration saved!', 'success');
                      setWizardStep(4);
                    }}
                    className={cn(BTN_PASTEL_3D, 'px-6 py-2.5 rounded-xl text-sm')}
                  >
                    Save &amp; Continue →
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4: CONNECT & TEST SERVICES */}
            {wizardStep === 4 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-2xl font-black text-slate-900">Connect &amp; Test Services</h2>
                  <p className="text-sm font-medium text-slate-600">
                    Use official OAuth APIs. Test any provider below to preview responses.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {agent.connections.map((conn) => (
                    <div key={conn.id} className={cn(GLASS_CARD, 'p-5 flex flex-col gap-4')}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-2xl flex items-center justify-center text-xl bg-gradient-to-br from-[#E4F4FF] to-[#FCE4F2] border border-white shadow-sm shrink-0">
                            {conn.icon}
                          </div>
                          <div>
                            <h3 className="text-sm font-extrabold text-slate-900">{conn.name}</h3>
                            <p className="text-xs font-medium text-slate-600">{conn.desc}</p>
                          </div>
                        </div>
                        <span
                          className={cn(
                            'px-2.5 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap',
                            conn.connected
                              ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          )}
                        >
                          {conn.connected ? '● Connected' : 'Not Connected'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-sky-100">
                        <button
                          type="button"
                          onClick={() => toggleConnection(conn.id)}
                          className={cn(
                            'px-3.5 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer',
                            conn.connected
                              ? 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                              : BTN_LIGHT_3D
                          )}
                        >
                          {conn.connected ? 'Disconnect' : 'Connect (Demo)'}
                        </button>
                        <button
                          type="button"
                          onClick={() => runTestAiService(conn.name, 0)}
                          className="px-3.5 py-2 rounded-xl bg-[#FCE4F2] text-pink-700 border border-[#F7A8D8] hover:bg-pink-200/70 text-xs font-extrabold transition cursor-pointer inline-flex items-center gap-1"
                        >
                          <Zap className="w-3.5 h-3.5" /> Test AI
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setWizardStep(3)}
                    className={cn(BTN_LIGHT_3D, 'px-5 py-2.5 rounded-xl text-sm')}
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setWizardStep(5)}
                    className={cn(BTN_PASTEL_3D, 'px-6 py-2.5 rounded-xl text-sm')}
                  >
                    Review &amp; Activate →
                  </button>
                </div>
              </div>
            )}

            {/* STEP 5: REVIEW & ACTIVATE */}
            {wizardStep === 5 && (
              <div className={cn(GLASS_CARD, 'p-6 sm:p-10 space-y-6 max-w-3xl mx-auto')}>
                <div className="text-center space-y-2">
                  <div
                    className="w-16 h-16 mx-auto rounded-2xl flex items-center justify-center text-3xl shadow-md border border-white"
                    style={{ background: 'linear-gradient(135deg, #78C8F5, #F7A8D8)' }}
                  >
                    🚀
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
                    Ready to Activate <span className={TEXT_GRADIENT}>{agent.config.aiName}</span>?
                  </h2>
                  <p className="text-sm font-medium text-slate-600">
                    Review your configuration summary and credit wallet readiness.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="p-3 rounded-2xl bg-white/95 border border-sky-200 shadow-sm">
                    <p className="text-[10px] font-extrabold uppercase text-sky-600">AI Name</p>
                    <p className="font-black text-slate-900 text-sm mt-0.5">{agent.config.aiName}</p>
                  </div>
                  <div className="p-3 rounded-2xl bg-white/95 border border-sky-200 shadow-sm">
                    <p className="text-[10px] font-extrabold uppercase text-sky-600">Modules</p>
                    <p className="font-black text-slate-900 text-sm mt-0.5">
                      {agent.modules.filter((m) => m.added && m.adminEnabled).length} Added
                    </p>
                  </div>
                  <div className="p-3 rounded-2xl bg-white/95 border border-pink-200 shadow-sm">
                    <p className="text-[10px] font-extrabold uppercase text-pink-600">Plan</p>
                    <p className="font-black text-slate-900 text-sm mt-0.5">{agent.activePlan}</p>
                  </div>
                  <div className="p-3 rounded-2xl bg-white/95 border border-pink-200 shadow-sm">
                    <p className="text-[10px] font-extrabold uppercase text-pink-600">Credits Left</p>
                    <p className="font-black text-slate-900 text-sm mt-0.5">
                      🪙 {remainingCredits.toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {[
                    {
                      label: 'Admin Permission Granted',
                      ok: agent.adminGlobalEnabled && agent.adminVendorAccess,
                    },
                    {
                      label: `Active Plan (${agent.activePlan} • ${agent.totalCredits.toLocaleString()} credits)`,
                      ok: true,
                    },
                    {
                      label: 'Remaining AI Credits Available',
                      ok: remainingCredits > 0,
                    },
                    {
                      label: `Configuration Complete (${agent.config.aiName})`,
                      ok: !!agent.config.aiName.trim(),
                    },
                    {
                      label: `APIs Connected (${agent.connections.filter((c) => c.connected).length}/6)`,
                      ok: agent.connections.some((c) => c.connected),
                    },
                  ].map((ch) => (
                    <div
                      key={ch.label}
                      className="flex items-center justify-between px-4 py-3 rounded-xl bg-white/90 border border-sky-100"
                    >
                      <span className="text-xs sm:text-sm font-bold text-slate-900">{ch.label}</span>
                      <span className={cn('text-xs font-extrabold', ch.ok ? 'text-emerald-600' : 'text-amber-600')}>
                        {ch.ok ? '✓ Ready' : '○ Attention'}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setWizardStep(4)}
                    className={cn(BTN_LIGHT_3D, 'w-full sm:w-auto px-5 py-3 rounded-xl text-sm')}
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAgent((p) => ({ ...p, aiActivated: true }));
                      showToast(`${agent.config.aiName} AI Employee is now active!`, 'success');
                      setCurrentView('dashboard');
                    }}
                    className={cn(BTN_PASTEL_3D, 'w-full sm:w-auto px-8 py-3.5 rounded-2xl text-sm sm:text-base')}
                  >
                    ✨ Activate My AI Employee
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {/* ================================================================ */}
        {/* VIEW 3: CENTRAL AI DASHBOARD + 3D AI CREDIT WALLET               */}
        {/* ================================================================ */}
        {currentView === 'dashboard' && (
          <section className="space-y-6">
            {/* Dashboard Header */}
            <div className={cn(GLASS_CARD, 'p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4')}>
              <div className="flex items-center gap-4">
                <div
                  className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl shadow-md border border-white shrink-0"
                  style={{ background: 'linear-gradient(135deg, #E4F4FF, #FCE4F2)' }}
                >
                  🤖
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-xl sm:text-2xl font-black text-slate-900">
                      {agent.config.aiName} AI Employee
                    </h1>
                    <span
                      className={cn(
                        'px-2.5 py-0.5 rounded-full text-xs font-extrabold border',
                        !agent.adminGlobalEnabled || remainingCredits === 0
                          ? 'bg-amber-100 text-amber-800 border-amber-200'
                          : 'bg-emerald-100 text-emerald-700 border-emerald-200'
                      )}
                    >
                      {!agent.adminGlobalEnabled || remainingCredits === 0 ? '⏸ Paused' : '● Active'}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#FCE4F2] text-pink-700 border border-pink-200">
                      Live Credits
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm font-medium text-slate-600 mt-0.5">
                    Consolidated AI command center for{' '}
                    <span className="font-bold text-sky-700">{agent.config.businessName}</span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openChatbotWithSkill(null, null)}
                  className="px-4 py-2 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white font-black text-xs shadow-[0_4px_0_#1E3A8A] hover:brightness-105 transition cursor-pointer"
                >
                  💬 Give Work (Chatbot)
                </button>
                <button
                  type="button"
                  onClick={() => setTopUpOpen(true)}
                  className={cn(BTN_PASTEL_3D, 'px-4 py-2 rounded-xl text-xs')}
                >
                  + Buy Extra Credits
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCurrentView('wizard');
                    setWizardStep(2);
                  }}
                  className={cn(BTN_LIGHT_3D, 'px-3.5 py-2 rounded-xl text-xs')}
                >
                  + Add Features
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCurrentView('wizard');
                    setWizardStep(3);
                  }}
                  className={cn(BTN_LIGHT_3D, 'px-3.5 py-2 rounded-xl text-xs')}
                >
                  Configure AI
                </button>
              </div>
            </div>

            {/* PROMINENT 3D AI CREDIT WALLET */}
            <div className={cn(GLASS_CARD, GLASS_CARD_HOVER, 'p-5 sm:p-6 border-white relative overflow-hidden')}>
              <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-[#F7A8D8]/25 blur-3xl pointer-events-none" />
              <div className="absolute -left-12 -bottom-12 w-56 h-56 rounded-full bg-[#78C8F5]/25 blur-3xl pointer-events-none" />

              {creditPercent < 20 && remainingCredits > 0 && (
                <div className="mb-4 px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-300 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-800 relative z-10">
                  <span>
                    ⚠️ <strong>Low Balance Auto-Alert:</strong> You have less than 20% ({remainingCredits.toLocaleString()} credits) left. Top up to avoid auto-pause.
                  </span>
                  <button
                    type="button"
                    onClick={() => setTopUpOpen(true)}
                    className="font-extrabold text-pink-700 underline cursor-pointer"
                  >
                    Top Up Now
                  </button>
                </div>
              )}

              <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-widest text-sky-700">
                      3D AI Credit Wallet
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#FCE4F2] text-pink-700 border border-[#F7A8D8]">
                      {agent.activePlan} Plan
                    </span>
                    {remainingCredits === 0 && (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-rose-100 text-rose-700 border border-rose-200">
                        Auto-Paused
                      </span>
                    )}
                  </div>
                  <div className="flex items-baseline gap-2.5">
                    <span className={cn('text-3xl sm:text-4xl font-black', TEXT_GRADIENT)}>
                      {remainingCredits.toLocaleString()}
                    </span>
                    <span className="text-sm text-slate-600 font-bold">
                      / {agent.totalCredits.toLocaleString()} credits remaining
                    </span>
                  </div>
                  <p className="text-xs font-medium text-slate-600">
                    Used this cycle: <strong className="text-slate-900">{agent.usedCredits.toLocaleString()} credits</strong> • Allotted by Admin based on {agent.activePlan} plan
                  </p>
                </div>

                <div className="flex-1 max-w-md w-full space-y-2.5">
                  <div className="flex justify-between text-xs font-extrabold">
                    <span className="text-slate-600">Wallet Health</span>
                    <span
                      className={
                        remainingCredits === 0
                          ? 'text-rose-600'
                          : creditPercent < 20
                            ? 'text-amber-600'
                            : 'text-sky-700'
                      }
                    >
                      {creditPercent}% Left
                    </span>
                  </div>
                  <div className="w-full h-3.5 rounded-full bg-white border border-sky-200 overflow-hidden shadow-inner p-0.5">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${creditPercent}%`,
                        background:
                          remainingCredits === 0
                            ? '#fb7185'
                            : creditPercent < 20
                              ? 'linear-gradient(90deg, #f59e0b, #fbbf24)'
                              : 'linear-gradient(90deg, #78C8F5, #C8B8FF, #F7A8D8)',
                      }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setTopUpOpen(true)}
                      className={cn(BTN_PASTEL_3D, 'px-4 py-1.5 rounded-xl text-xs')}
                    >
                      🪙 Buy Extra Credits
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* 5 DASHBOARD TABS */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {(
                [
                  ['overview', 'Overview'],
                  ['reports', 'Work Reports'],
                  ['features', 'Feature Management'],
                  ['expenses', 'Expense Reports'],
                  ['analytics', 'Analytics'],
                ] as [DashTabKey, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setDashTab(key)}
                  className={cn(
                    'px-4 py-2 rounded-xl text-xs sm:text-sm whitespace-nowrap transition-all cursor-pointer',
                    dashTab === key
                      ? 'font-black text-slate-900 shadow-sm border border-white bg-gradient-to-r from-[#78C8F5] to-[#F7A8D8]'
                      : 'font-bold bg-white/85 text-slate-600 hover:text-slate-900 border border-sky-200/70'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* TAB 1: OVERVIEW */}
            {dashTab === 'overview' && (
              <div className="space-y-5">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    {
                      label: 'AI Employee Status',
                      val: !agent.adminGlobalEnabled || remainingCredits === 0 ? 'Paused' : 'Online',
                      icon: '🤖',
                    },
                    {
                      label: 'Total Tasks Completed',
                      val: (1022 + Math.max(0, agent.workLogs.length - 7)).toLocaleString(),
                      icon: '✅',
                    },
                    { label: 'WhatsApp Replies', val: '428', icon: '💬' },
                    { label: 'Calls Handled', val: '94', icon: '📞' },
                    { label: 'Bookings Managed', val: '186', icon: '📅' },
                    { label: 'Bills Generated', val: '134', icon: '🧾' },
                    { label: 'Pending Approvals', val: '3', icon: '🛡️' },
                    { label: 'Credits Left', val: remainingCredits.toLocaleString(), icon: '🪙' },
                  ].map((k) => (
                    <div key={k.label} className={cn(GLASS_CARD, GLASS_CARD_HOVER, 'p-5')}>
                      <div className="flex items-center justify-between">
                        <span className="text-2xl">{k.icon}</span>
                        <span className="text-[10px] font-extrabold uppercase text-sky-600">Live</span>
                      </div>
                      <p className={cn('text-2xl sm:text-3xl font-black mt-3', TEXT_GRADIENT)}>{k.val}</p>
                      <p className="text-xs font-bold text-slate-600 mt-1">{k.label}</p>
                    </div>
                  ))}
                </div>

                {/* Live Credit Deduction Task Simulator */}
                <div className={cn(GLASS_CARD, 'p-6 border-white')}>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                    <div>
                      <h3 className="font-extrabold text-slate-900">
                        ⚡ Live Task Simulator (Real Credit Deduction)
                      </h3>
                      <p className="text-xs font-medium text-slate-600">
                        Click any task below to run it and watch your AI Credit Wallet update instantly.
                      </p>
                    </div>
                    <span className="text-xs font-extrabold text-pink-700">
                      Balance: 🪙 {remainingCredits.toLocaleString()} cr
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {[
                      { name: 'WhatsApp AI Assistant', label: 'Send Bridal Reply', cost: 2, icon: '💬' },
                      { name: 'Automatic Booking Management', label: 'Confirm Appointment', cost: 3, icon: '📅' },
                      { name: 'Daily Business Reports', label: 'Generate EOD Report', cost: 5, icon: '📊' },
                      { name: 'AI Voice Calling', label: 'Handle Reminder Call', cost: 10, icon: '📞' },
                    ].map((t) => (
                      <button
                        key={t.label}
                        type="button"
                        onClick={() => deductCredits(t.cost, t.name, t.label)}
                        className={cn(BTN_LIGHT_3D, 'p-3.5 rounded-2xl text-left flex items-center justify-between gap-2')}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-slate-900 truncate">
                            {t.icon} {t.label}
                          </p>
                          <p className="text-[11px] font-medium text-slate-500 truncate">{t.name}</p>
                        </div>
                        <span className="px-2 py-1 rounded-lg bg-[#FCE4F2] text-pink-700 text-[10px] font-black whitespace-nowrap">
                          -{t.cost} cr
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Recent AI Activity */}
                <div className={cn(GLASS_CARD, 'p-6')}>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-extrabold text-slate-900">Recent AI Activity</h3>
                    <button
                      type="button"
                      onClick={() => setDashTab('reports')}
                      className="text-xs font-extrabold text-sky-700 hover:underline cursor-pointer"
                    >
                      View All Reports →
                    </button>
                  </div>
                  <div className="space-y-2.5">
                    {agent.workLogs.slice(0, 4).map((log) => (
                      <div
                        key={log.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-2xl bg-white/90 border border-sky-100"
                      >
                        <div>
                          <p className="text-sm font-extrabold text-slate-900">{log.task}</p>
                          <p className="text-xs font-medium text-slate-500">
                            {log.feature} • {log.time}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {log.credits > 0 && (
                            <span className="text-[11px] font-extrabold text-pink-700">-{log.credits} cr</span>
                          )}
                          <span
                            className={cn(
                              'px-2.5 py-1 rounded-full text-[11px] font-extrabold border',
                              log.status === 'Completed' && 'bg-emerald-100 text-emerald-700 border-emerald-200',
                              log.status === 'Failed' && 'bg-rose-100 text-rose-700 border-rose-200',
                              log.status !== 'Completed' &&
                                log.status !== 'Failed' &&
                                'bg-amber-100 text-amber-700 border-amber-200'
                            )}
                          >
                            {log.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: WORK REPORTS */}
            {dashTab === 'reports' && (
              <div className={cn(GLASS_CARD, 'p-6 space-y-5')}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="font-black text-slate-900 text-lg">Work Reports &amp; Activity Log</h3>
                    <button
                      type="button"
                      onClick={() => setCurrentView('records')}
                      className="px-3 py-1 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-black cursor-pointer shadow-sm"
                    >
                      📜 Poora Chat Record Dekhein ({savedRecordsCount})
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5 bg-white/95 p-1 rounded-xl border border-sky-200">
                    {(['Daily', 'Weekly', 'Monthly'] as ReportFilter[]).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setReportFilter(f)}
                        className={cn(
                          'px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer',
                          reportFilter === f
                            ? 'bg-gradient-to-r from-[#78C8F5] to-[#F7A8D8] text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        )}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="text-sky-700 uppercase tracking-wider border-b border-sky-100">
                        <th className="py-3 pr-4 font-black">Task Name</th>
                        <th className="py-3 pr-4 font-black">Feature</th>
                        <th className="py-3 pr-4 font-black">Credits</th>
                        <th className="py-3 pr-4 font-black">Date &amp; Time</th>
                        <th className="py-3 pr-4 font-black">Status</th>
                        <th className="py-3 font-black">Customer Ref</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sky-100/80">
                      {filteredReports.map((l) => (
                        <tr key={l.id} className="hover:bg-[#E4F4FF]/45 transition">
                          <td className="py-3.5 pr-4 font-extrabold text-slate-900">{l.task}</td>
                          <td className="py-3.5 pr-4 font-medium text-slate-600">{l.feature}</td>
                          <td className="py-3.5 pr-4 font-extrabold text-pink-700">
                            {l.credits > 0 ? `-${l.credits} cr` : '—'}
                          </td>
                          <td className="py-3.5 pr-4 font-medium text-slate-600">{l.time}</td>
                          <td className="py-3.5 pr-4">
                            <span
                              className={cn(
                                'px-2.5 py-0.5 rounded-full font-extrabold',
                                l.status === 'Completed' && 'bg-emerald-100 text-emerald-700',
                                l.status === 'Failed' && 'bg-rose-100 text-rose-700',
                                l.status !== 'Completed' &&
                                  l.status !== 'Failed' &&
                                  'bg-amber-100 text-amber-700'
                              )}
                            >
                              {l.status}
                            </span>
                          </td>
                          <td className="py-3.5 font-mono font-semibold text-slate-500">{l.ref}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 3: FEATURE MANAGEMENT */}
            {dashTab === 'features' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {agent.modules
                  .filter((m) => m.adminEnabled)
                  .map((m) => (
                    <div key={m.id} className={cn(GLASS_CARD, GLASS_CARD_HOVER, 'p-5 flex flex-col justify-between gap-4')}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="text-2xl shrink-0">{m.icon}</span>
                          <div className="min-w-0">
                            <h4 className="font-extrabold text-slate-900 text-sm truncate">{m.name}</h4>
                            <span className="text-[11px] font-extrabold text-pink-700">
                              🪙 {m.creditCost} credits / task
                            </span>
                          </div>
                        </div>
                        <PastelToggle
                          checked={m.enabled}
                          onChange={(val) => toggleModuleEnabled(m.id, val)}
                        />
                      </div>
                      <div className="flex items-center gap-2 pt-2 border-t border-sky-100">
                        <button
                          type="button"
                          onClick={() => openChatbotWithSkill(m.id, m.samplePrompt || null)}
                          className="flex-1 py-2 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white shadow-[0_3px_0_#1E3A8A] hover:brightness-105 text-xs font-black cursor-pointer transition"
                        >
                          💬 Give Work
                        </button>
                        <button
                          type="button"
                          onClick={() => openQuickConfig(m.id)}
                          className={cn(BTN_LIGHT_3D, 'py-2 px-3 rounded-xl text-xs')}
                        >
                          Config
                        </button>
                        <button
                          type="button"
                          onClick={() => runTestAiService(m.name, m.creditCost)}
                          className="py-2 px-3 rounded-xl bg-[#FCE4F2] text-pink-700 border border-[#F7A8D8] hover:bg-pink-200/70 text-xs font-extrabold cursor-pointer transition"
                        >
                          Test
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}

            {/* TAB 4: EXPENSE REPORTS */}
            {dashTab === 'expenses' && (
              <div className="space-y-5">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className={cn(GLASS_CARD, 'p-5')}>
                    <p className="text-xs font-bold text-slate-500">Daily Expense</p>
                    <p className={cn('text-2xl font-black mt-1', TEXT_GRADIENT)}>
                      ₹{Math.round(totalMonthlyExpense / 25)}
                    </p>
                  </div>
                  <div className={cn(GLASS_CARD, 'p-5')}>
                    <p className="text-xs font-bold text-slate-500">Weekly Expense</p>
                    <p className={cn('text-2xl font-black mt-1', TEXT_GRADIENT)}>
                      ₹{Math.round(totalMonthlyExpense / 4)}
                    </p>
                  </div>
                  <div className={cn(GLASS_CARD, 'p-5')}>
                    <p className="text-xs font-bold text-slate-500">Monthly Total</p>
                    <p className={cn('text-2xl font-black mt-1', TEXT_GRADIENT)}>
                      ₹{totalMonthlyExpense.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div className={cn(GLASS_CARD, 'p-5 border-pink-200')}>
                    <p className="text-xs font-bold text-pink-700">Credits Used</p>
                    <p className="text-2xl font-black text-slate-900 mt-1">
                      🪙 {agent.usedCredits.toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className={cn(GLASS_CARD, 'p-6')}>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-extrabold text-slate-900">Feature-Wise Expense &amp; Credit Breakdown</h3>
                    <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-[#E4F4FF] text-sky-700 border border-sky-200">
                      Actual vs Estimated
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="text-sky-700 uppercase border-b border-sky-100">
                          <th className="py-3 font-black">Feature</th>
                          <th className="py-3 font-black">Credit Cost</th>
                          <th className="py-3 font-black">Estimated</th>
                          <th className="py-3 font-black">Actual</th>
                          <th className="py-3 font-black">Tasks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-sky-100/80">
                        {activeExpenses.map((m) => (
                          <tr key={m.id}>
                            <td className="py-3 font-extrabold text-slate-900">
                              {m.icon} {m.name}
                            </td>
                            <td className="py-3 font-extrabold text-pink-700">🪙 {m.creditCost} / task</td>
                            <td className="py-3 font-medium text-slate-600">{m.estCost}</td>
                            <td className="py-3 font-extrabold text-slate-900">₹{m.actualCost}</td>
                            <td className="py-3 font-semibold text-slate-600">{m.tasks}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: ANALYTICS (4 INTERACTIVE CHARTS) */}
            {dashTab === 'analytics' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className={cn(GLASS_CARD, 'p-6')}>
                  <h3 className="font-extrabold text-slate-900 mb-4">Daily AI Activity (Tasks)</h3>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={DAILY_ACTIVITY_DATA}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(120,160,210,0.2)" />
                        <XAxis dataKey="day" tick={{ fill: '#475569', fontSize: 12, fontWeight: 700 }} />
                        <YAxis tick={{ fill: '#475569', fontSize: 12, fontWeight: 700 }} />
                        <Tooltip />
                        <Bar dataKey="tasks" radius={[10, 10, 0, 0]}>
                          {DAILY_ACTIVITY_DATA.map((entry, idx) => (
                            <Cell key={idx} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className={cn(GLASS_CARD, 'p-6')}>
                  <h3 className="font-extrabold text-slate-900 mb-4">Weekly Performance Trend (%)</h3>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={WEEKLY_PERF_DATA}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(120,160,210,0.2)" />
                        <XAxis dataKey="week" tick={{ fill: '#475569', fontSize: 12, fontWeight: 700 }} />
                        <YAxis domain={[70, 100]} tick={{ fill: '#475569', fontSize: 12, fontWeight: 700 }} />
                        <Tooltip />
                        <Area
                          type="monotone"
                          dataKey="efficiency"
                          stroke="#EC4899"
                          strokeWidth={3}
                          fill="rgba(247,168,216,0.35)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className={cn(GLASS_CARD, 'p-6')}>
                  <h3 className="font-extrabold text-slate-900 mb-4">Feature-Wise Expense Comparison (₹)</h3>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={EXPENSE_CHART_DATA}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(120,160,210,0.2)" />
                        <XAxis dataKey="name" tick={{ fill: '#475569', fontSize: 11, fontWeight: 700 }} />
                        <YAxis tick={{ fill: '#475569', fontSize: 12, fontWeight: 700 }} />
                        <Tooltip />
                        <Bar dataKey="spent" radius={[8, 8, 0, 0]}>
                          {EXPENSE_CHART_DATA.map((entry, idx) => (
                            <Cell key={idx} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className={cn(GLASS_CARD, 'p-6')}>
                  <h3 className="font-extrabold text-slate-900 mb-4">Completed vs Pending vs Failed</h3>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={donutData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={56}
                          outerRadius={86}
                          paddingAngle={3}
                        >
                          {donutData.map((entry, idx) => (
                            <Cell key={idx} fill={entry.color} stroke="#FFFFFF" strokeWidth={2} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {/* ================================================================ */}
        {/* VIEW 4: ADMIN CONTROL PANEL                                      */}
        {/* ================================================================ */}
        {currentView === 'admin' && (
          <section className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-widest text-pink-600">
                  Platform Governance
                </p>
                <h1 className="text-2xl sm:text-3xl font-black text-slate-900">Admin AI Control Panel</h1>
              </div>
              <div className={cn(GLASS_CARD, 'px-4 py-3 flex items-center gap-4')}>
                <div>
                  <p className="text-xs font-extrabold text-slate-900">Global AI Agent System</p>
                  <p className="text-[11px] font-medium text-slate-500">Overrides all vendor permissions</p>
                </div>
                <PastelToggle checked={agent.adminGlobalEnabled} onChange={toggleGlobalAi} />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className={cn(GLASS_CARD, 'p-5 space-y-3')}>
                <p className="text-xs font-extrabold text-sky-700 uppercase tracking-wider">
                  Vendor Subscription Plan
                </p>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(PLANS) as PlanKey[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => adminSwitchPlan(p)}
                      className={cn(
                        'px-3 py-1.5 rounded-xl text-xs transition',
                        agent.activePlan === p ? BTN_PASTEL_3D : BTN_LIGHT_3D
                      )}
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <p className="text-xs font-medium text-slate-600">
                  Active quota:{' '}
                  <strong className="text-pink-700">
                    {PLANS[agent.activePlan].monthlyCredits.toLocaleString()} cr/mo
                  </strong>{' '}
                  ({PLANS[agent.activePlan].price})
                </p>
              </div>

              <div className={cn(GLASS_CARD, 'p-5 space-y-3')}>
                <p className="text-xs font-extrabold text-pink-700 uppercase tracking-wider">
                  Add Bonus Credits
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => adminAddBonusCredits(500)}
                    className={cn(BTN_PASTEL_3D, 'px-3.5 py-2 rounded-xl text-xs')}
                  >
                    +500 Credits
                  </button>
                  <button
                    type="button"
                    onClick={() => adminAddBonusCredits(1000)}
                    className={cn(BTN_PASTEL_3D, 'px-3.5 py-2 rounded-xl text-xs')}
                  >
                    +1,000 Credits
                  </button>
                </div>
                <p className="text-xs font-medium text-slate-600">
                  Remaining Balance:{' '}
                  <strong className="text-slate-900">
                    🪙 {remainingCredits.toLocaleString()} / {agent.totalCredits.toLocaleString()}
                  </strong>
                </p>
              </div>

              <div className={cn(GLASS_CARD, 'p-5 space-y-3')}>
                <p className="text-xs font-extrabold text-sky-700 uppercase tracking-wider">
                  Set Custom Credit Limit
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    value={customLimitInput}
                    onChange={(e) => setCustomLimitInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-xs font-bold bg-white/95 border border-sky-200 text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={adminSetCustomLimit}
                    className={cn(BTN_LIGHT_3D, 'px-4 py-2 rounded-xl text-xs whitespace-nowrap')}
                  >
                    Apply
                  </button>
                </div>
                <p className="text-xs font-medium text-slate-600">
                  Used: <strong className="text-slate-900">{agent.usedCredits.toLocaleString()}</strong> • Override any time
                </p>
              </div>
            </div>

            <div className={cn(GLASS_CARD, 'p-6 space-y-4')}>
              <h3 className="font-extrabold text-slate-900">
                Module Availability Controls (Admin Overrides Vendor)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {agent.modules.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between p-3.5 rounded-2xl bg-white/90 border border-sky-100"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-lg shrink-0">{m.icon}</span>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-slate-900 truncate">{m.name}</p>
                        <p className="text-[10px] font-bold text-pink-700">🪙 {m.creditCost} cr/task</p>
                      </div>
                    </div>
                    <PastelToggle
                      checked={m.adminEnabled}
                      onChange={(val) => toggleAdminModule(m.id, val)}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className={cn(GLASS_CARD, 'p-6 space-y-3')}>
              <h3 className="font-extrabold text-slate-900">Audit &amp; Safety Activity Logs</h3>
              <div className="space-y-2">
                {agent.auditLogs.slice(0, 8).map((log, idx) => (
                  <div
                    key={`${log.time}-${idx}`}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-white/90 border border-sky-100 text-xs"
                  >
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span
                        className={cn(
                          'w-2 h-2 rounded-full shrink-0',
                          log.type === 'ok' && 'bg-sky-400',
                          log.type === 'warn' && 'bg-amber-400',
                          log.type === 'err' && 'bg-rose-400'
                        )}
                      />
                      <span className="font-extrabold text-slate-900">{log.event}</span>
                      <span className="font-medium text-slate-600">— {log.detail}</span>
                    </div>
                    <span className="text-slate-500 font-semibold whitespace-nowrap">
                      {log.actor} • {log.time}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ================================================================ */}
        {/* VIEW 5: LIVE AI AGENT CHATBOT (VOICE + CHAT + PHOTO + 20 SKILLS) */}
        {/* ================================================================ */}
        {currentView === 'chat' && (
          <AiAgentChatbot
            aiName={agent.config.aiName}
            businessName={agent.config.businessName}
            ownerName={agent.profileOwner}
            city={agent.profileCity}
            language={agent.config.language}
            replyStyle={agent.config.replyStyle}
            workingHours={agent.config.workingHours}
            approvals={agent.config.approvals}
            modules={agent.modules}
            remainingCredits={remainingCredits}
            adminGlobalEnabled={agent.adminGlobalEnabled}
            initialSkillId={chatHandoff.skillId}
            initialPrompt={chatHandoff.prompt}
            storageKey={storageKey}
            onTaskCompleted={handleChatbotTaskCompleted}
            onOpenAppPage={(page) => setHomeScreen(page)}
            onOpenTopUp={() => setTopUpOpen(true)}
            onChangeAiName={(nextName) => {
              setAgent((p) => ({ ...p, config: { ...p.config, aiName: nextName } }));
              showToast(`AI Assistant ka naam "${nextName}" set ho gaya!`, 'success');
            }}
            onProfileSynced={(next) => {
              setAgent((p) => ({
                ...p,
                profileOwner: next.ownerName || p.profileOwner,
                profileCity: next.city || p.profileCity,
                config: {
                  ...p.config,
                  businessName: next.name || p.config.businessName,
                },
              }));
              showToast('Vendor Profile / Settings updated by AI Agent!', 'success');
            }}
            onOpenRecords={() => setCurrentView('records')}
          />
        )}

        {/* ================================================================ */}
        {/* VIEW 6: DEDICATED CHAT & WORK RECORDS (PERMANENT HISTORY)        */}
        {/* ================================================================ */}
        {currentView === 'records' && (
          <AiAgentRecordsPanel
            storageKey={storageKey}
            businessName={agent.config.businessName}
            aiName={agent.config.aiName}
            onOpenAppPage={(page) => setHomeScreen(page)}
            onGoToChat={(prompt, skillId) => openChatbotWithSkill(skillId || null, prompt || null)}
          />
        )}
      </div>

      {/* ================================================================ */}
      {/* MODAL 1: BUY EXTRA AI CREDITS                                    */}
      {/* ================================================================ */}
      {topUpOpen && (
        <div
          onClick={() => setTopUpOpen(false)}
          className="fixed inset-0 z-[100] bg-slate-900/35 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={cn(GLASS_CARD, 'w-full max-w-lg p-6 space-y-5 border-white')}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className={cn('text-lg font-black', TEXT_GRADIENT)}>Buy Extra AI Credits</h3>
                <p className="text-xs font-medium text-slate-600">
                  Instant top-up for your Digital My Business AI Employee wallet
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTopUpOpen(false)}
                className="text-slate-500 hover:text-pink-600 text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#E4F4FF]/85 border border-sky-200 flex items-center justify-between text-xs">
              <span className="text-slate-600 font-bold">Current Balance</span>
              <span className="font-black text-slate-900 text-sm">
                🪙 {remainingCredits.toLocaleString()} Credits
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { credits: 500, price: '₹499', tag: 'Starter Boost' },
                { credits: 1000, price: '₹899', tag: 'Popular' },
                { credits: 2500, price: '₹1,999', tag: 'Best Value' },
              ].map((pack) => (
                <button
                  key={pack.credits}
                  type="button"
                  onClick={() => buyCreditPack(pack.credits, pack.price)}
                  className={cn(
                    GLASS_CARD,
                    GLASS_CARD_HOVER,
                    'p-4 text-center flex flex-col items-center gap-1.5 cursor-pointer border-sky-200 hover:border-pink-300'
                  )}
                >
                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-[#FCE4F2] text-pink-700">
                    {pack.tag}
                  </span>
                  <span className="text-xl font-black text-slate-900 mt-1">
                    +{pack.credits.toLocaleString()}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500">Credits</span>
                  <span className="mt-2 w-full py-1.5 rounded-xl bg-sky-100 text-sky-800 font-extrabold text-xs">
                    {pack.price}
                  </span>
                </button>
              ))}
            </div>

            <p className="text-[11px] text-center font-medium text-slate-500">
              Demo mode: Simulated instant payment verification &amp; wallet credit.
            </p>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* MODAL 2: MODULE QUICK CONFIG                                     */}
      {/* ================================================================ */}
      {quickConfigModule && (
        <div
          onClick={() => setQuickConfigModuleId(null)}
          className="fixed inset-0 z-[100] bg-slate-900/35 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={cn(GLASS_CARD, 'w-full max-w-lg p-6 space-y-4 border-white')}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">{quickConfigModule.icon}</span>
                <h3 className="font-extrabold text-slate-900">{quickConfigModule.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setQuickConfigModuleId(null)}
                className="text-slate-500 hover:text-pink-600 text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>
            <p className="text-xs font-medium text-slate-600">{quickConfigModule.desc}</p>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[#FCE4F2]/75 border border-pink-200">
                <p className="text-slate-600 font-semibold">Credit Cost</p>
                <p className="font-black text-pink-700 mt-0.5">🪙 {quickConfigModule.creditCost} / task</p>
              </div>
              <div className="p-3 rounded-xl bg-[#E4F4FF]/85 border border-sky-200">
                <p className="text-slate-600 font-semibold">Tasks Completed</p>
                <p className="font-black text-sky-800 mt-0.5">{quickConfigModule.tasks}</p>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">
                Auto-Reply Fallback Message
              </label>
              <textarea
                rows={2}
                value={quickConfigDraft}
                onChange={(e) => setQuickConfigDraft(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs font-semibold bg-white/95 border border-sky-200 text-slate-900"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setQuickConfigModuleId(null)}
                className={cn(BTN_LIGHT_3D, 'px-4 py-2 rounded-xl text-xs')}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveQuickConfig}
                className={cn(BTN_PASTEL_3D, 'px-4 py-2 rounded-xl text-xs')}
              >
                Save Config
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* MODAL 3: TEST AI / RUN MODULE PREVIEW                            */}
      {/* ================================================================ */}
      {testModal.open && (
        <div
          onClick={() => !testModal.loading && setTestModal({ open: false, loading: false, name: '', creditCost: 0 })}
          className="fixed inset-0 z-[100] bg-slate-900/35 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={cn(GLASS_CARD, 'w-full max-w-lg p-6 space-y-4 border-white')}
          >
            {testModal.loading ? (
              <div className="text-center space-y-4 py-4">
                <div className="w-12 h-12 mx-auto rounded-full border-4 border-sky-100 border-t-pink-400 animate-spin" />
                <h3 className="font-extrabold text-slate-900">Testing {testModal.name}...</h3>
                <p className="text-xs font-medium text-slate-600">
                  Running simulated AI task{testModal.creditCost > 0 ? ` (${testModal.creditCost} credits)` : ''}.
                </p>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-slate-900">Test Preview — {testModal.name}</h3>
                  <button
                    type="button"
                    onClick={() => setTestModal({ open: false, loading: false, name: '', creditCost: 0 })}
                    className="text-slate-500 hover:text-pink-600 text-lg cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
                <div className="p-4 rounded-2xl bg-gradient-to-br from-[#E4F4FF] to-[#FCE4F2] border border-white text-xs text-slate-900 space-y-2 leading-relaxed">
                  <p>
                    <strong className="text-sky-700">Sample Prompt:</strong> &quot;Hi, do you have a facial slot tomorrow at 4 PM?&quot;
                  </p>
                  <p>
                    <strong className="text-pink-700">
                      {agent.config.aiName} ({agent.config.replyStyle}):
                    </strong>{' '}
                    &quot;Namaste! Yes, a relaxing Hydra Facial slot is open tomorrow at 4:00 PM at {agent.config.businessName}. Shall I reserve it for you?&quot;
                  </p>
                </div>
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                  <span>
                    {testModal.creditCost > 0
                      ? `Deducted: 🪙 ${testModal.creditCost} Credits`
                      : 'Preview Check Only'}
                  </span>
                  <span className="font-extrabold text-pink-700">
                    Remaining: {remainingCredits.toLocaleString()} cr
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setTestModal({ open: false, loading: false, name: '', creditCost: 0 })}
                  className={cn(BTN_PASTEL_3D, 'w-full py-2.5 rounded-xl text-xs')}
                >
                  Done
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
