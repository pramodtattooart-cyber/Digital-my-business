'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  Brain,
  CheckCircle2,
  ExternalLink,
  Lock,
  MessageSquare,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
  Zap,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useFirebase, useUser } from '@/firebase';
import { useAppState } from '@/context/app-state-provider';
import {
  AI_ACCESS_SCOPES,
  AI_TRAINING_UPDATED_EVENT,
  TRAINING_PRESETS,
  loadMergedTrainingProfile,
  readLocalTrainingProfile,
  saveTrainingProfile,
  type AiAccessScopeKey,
  type AiTrainingProfile,
} from '@/lib/ai-agent-training';

interface AiAgentFeatureMeta {
  id: string;
  name: string;
  icon: string;
  desc: string;
  creditCost: number;
  appPage: string;
}

const ALL_AI_FEATURES: AiAgentFeatureMeta[] = [
  { id: 'whatsapp', name: 'WhatsApp AI Assistant', icon: '💬', desc: 'Instant customer replies, booking links & FAQs', creditCost: 2, appPage: 'Client Book' },
  { id: 'voice', name: 'AI Voice Calling', icon: '📞', desc: 'Call scripts, inquiry replies & appointment reminders', creditCost: 10, appPage: 'Appointments' },
  { id: 'email', name: 'Email AI Assistant', icon: '✉️', desc: 'Drafts vendor & customer email threads', creditCost: 2, appPage: 'Client Book' },
  { id: 'booking', name: 'Automatic Booking Manager', icon: '📅', desc: 'Schedules, confirms & reschedules bookings', creditCost: 3, appPage: 'Appointments' },
  { id: 'billing', name: 'Billing & Invoice Assistant', icon: '🧾', desc: 'Creates GST-ready bills & payment reminders', creditCost: 3, appPage: 'Bill Book' },
  { id: 'purchase', name: 'Purchase & Supplier AI', icon: '🛍️', desc: 'Supplier POs, stock inflow & rate checks', creditCost: 2, appPage: 'Purchase Register' },
  { id: 'finance', name: 'Finance & Profit Analyst', icon: '💰', desc: 'Profit/loss, cashflow, dues & savings tips', creditCost: 4, appPage: 'Finance' },
  { id: 'catalog', name: 'Catalogue & Product Writer', icon: '🏪', desc: 'Catchy titles, descriptions & combo offers', creditCost: 2, appPage: 'My Catalogue' },
  { id: 'design', name: 'AI Poster & Design Studio', icon: '🎨', desc: 'Festival posters, banners, logos & palettes', creditCost: 4, appPage: 'AI Design Studio' },
  { id: 'ocr', name: 'Bill & Receipt Scanner (OCR)', icon: '📄', desc: 'Reads uploaded bill photos & extracts GST/totals', creditCost: 3, appPage: 'Bill Book' },
  { id: 'counter', name: 'AI Visual Counter', icon: '🔢', desc: 'Counts stock boxes, bottles & items from photos', creditCost: 3, appPage: 'AI Visual Counter' },
  { id: 'crm', name: 'Customer CRM Management', icon: '👥', desc: 'VIP repeat segments & follow-up plans', creditCost: 2, appPage: 'Client Book' },
  { id: 'staff', name: 'Staff Task Management', icon: '🧑‍💼', desc: 'Daily shift checklists, roles & reminders', creditCost: 1, appPage: 'Staff Management' },
  { id: 'inventory', name: 'Inventory Management', icon: '📦', desc: 'Low-stock alerts & reorder formulas', creditCost: 2, appPage: 'Purchase Register' },
  { id: 'todo', name: 'Tasks, Notes & Reminders', icon: '✅', desc: 'Voice/text notes to prioritized to-do lists', creditCost: 1, appPage: 'Tasks' },
  { id: 'google', name: 'Google Business AI', icon: '📍', desc: 'Google review replies & store SEO updates', creditCost: 4, appPage: 'Settings' },
  { id: 'instagram', name: 'Instagram Management', icon: '📸', desc: 'Reels scripts, captions, DMs & hashtags', creditCost: 3, appPage: 'Multi Social Media Post' },
  { id: 'marketing', name: 'Marketing & Promotions', icon: '🎯', desc: 'Festival campaigns, offers & broadcast copy', creditCost: 5, appPage: 'Promotion Hub' },
  { id: 'reports', name: 'Daily Business Reports', icon: '📊', desc: 'End-of-day revenue, booking & task summary', creditCost: 5, appPage: 'Daily Report' },
];

interface SettingsAiAgentCardProps {
  businessName?: string;
  onOpenAiAgent: () => void;
  onOpenAppPage?: (page: string) => void;
}

export default function SettingsAiAgentCard({
  businessName,
  onOpenAiAgent,
  onOpenAppPage,
}: SettingsAiAgentCardProps) {
  const { firestore, areServicesAvailable } = useFirebase();
  const { user } = useUser();
  const { isGuestMode } = useAppState();
  const uid = !isGuestMode && user && !user.isAnonymous ? user.uid : null;
  const useCloud = Boolean(areServicesAvailable && firestore && uid);

  const [tab, setTab] = useState<'features' | 'access' | 'train' | 'qa'>('features');
  const [training, setTraining] = useState<AiTrainingProfile>(() =>
    readLocalTrainingProfile(uid, businessName)
  );
  const [isSaving, setIsSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [newRule, setNewRule] = useState('');
  const [newRuleKind, setNewRuleKind] = useState<'do' | 'dont'>('do');
  const [newQ, setNewQ] = useState('');
  const [newA, setNewA] = useState('');

  useEffect(() => {
    let active = true;
    setTraining(readLocalTrainingProfile(uid, businessName));
    void loadMergedTrainingProfile({
      uid,
      firestore: firestore || null,
      useCloud,
      businessName,
    }).then((loaded) => {
      if (active) setTraining(loaded);
    });
    const onUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<AiTrainingProfile>).detail;
      if (detail) setTraining(detail);
    };
    window.addEventListener(AI_TRAINING_UPDATED_EVENT, onUpdated);
    return () => {
      active = false;
      window.removeEventListener(AI_TRAINING_UPDATED_EVENT, onUpdated);
    };
  }, [uid, firestore, useCloud, businessName]);

  const allowedCount = useMemo(
    () => AI_ACCESS_SCOPES.filter((s) => training.accessScopes[s.key] !== false).length,
    [training.accessScopes]
  );

  const persist = async (next: AiTrainingProfile, note?: string) => {
    setIsSaving(true);
    setTraining(next);
    try {
      const res = await saveTrainingProfile({
        profile: next,
        uid,
        firestore: firestore || null,
        useCloud,
      });
      setSavedMsg(
        note ||
          (res.savedCloud ? 'Cloud & Chatbot par save ho gaya ✓' : 'Live save ho gaya ✓')
      );
      window.setTimeout(() => setSavedMsg(''), 3200);
    } finally {
      setIsSaving(false);
    }
  };

  const toggleScope = (key: AiAccessScopeKey) => {
    const next: AiTrainingProfile = {
      ...training,
      accessScopes: {
        ...training.accessScopes,
        [key]: !(training.accessScopes[key] !== false),
      },
    };
    void persist(next, 'Access permission updated ✓');
  };

  const addRule = () => {
    const val = newRule.trim();
    if (!val) return;
    if (newRuleKind === 'do') {
      setTraining((p) => ({ ...p, doRules: [...p.doRules, val] }));
    } else {
      setTraining((p) => ({ ...p, dontRules: [...p.dontRules, val] }));
    }
    setNewRule('');
  };

  const addQa = () => {
    const q = newQ.trim();
    const a = newA.trim();
    if (!q || !a) return;
    setTraining((p) => ({
      ...p,
      qaPairs: [{ id: `qa-${Date.now()}`, question: q, answer: a }, ...p.qaPairs],
    }));
    setNewQ('');
    setNewA('');
  };

  return (
    <section className="bg-gradient-to-b from-white via-[#F5F3FF] to-[#EEF2FF] border-[3px] border-[#6366F1] border-b-[8px] border-b-[#312E81] rounded-[26px] shadow-[0_10px_24px_rgba(79,70,229,0.16)] overflow-hidden">
      {/* Bold 3D Header */}
      <div className="bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white px-4 py-3.5 border-b-[3px] border-[#0F172A] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-white/15 border-2 border-white/40 flex items-center justify-center shrink-0 shadow-sm">
            <Bot className="h-5 w-5 text-[#FDE047] stroke-[2.6]" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-black uppercase tracking-wide leading-tight truncate">
              AI Agent Profile &amp; Training
            </h2>
            <p className="text-[11px] font-bold text-indigo-100 truncate">
              19 AI Features • {allowedCount}/{AI_ACCESS_SCOPES.length} Live Access ON
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenAiAgent}
          className="h-8 px-3 rounded-xl bg-[#FDE047] hover:bg-[#FEF08A] border-2 border-b-[4px] border-[#0F172A] text-[#0F172A] font-black text-[10px] uppercase tracking-wider shrink-0 inline-flex items-center gap-1 active:translate-y-0.5 transition cursor-pointer"
        >
          <MessageSquare className="w-3.5 h-3.5 stroke-[2.6]" />
          Open AI
        </button>
      </div>

      {/* Live Quick Status Pills */}
      <div className="p-3.5 space-y-3">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-white border-2 border-[#2563EB] border-b-[4px] border-b-[#1E3A8A] py-2 px-1.5">
            <p className="text-[10px] font-black uppercase text-[#1E3A8A]">Features</p>
            <p className="text-sm font-black text-[#0F172A]">{ALL_AI_FEATURES.length} Live</p>
          </div>
          <div className="rounded-xl bg-white border-2 border-[#059669] border-b-[4px] border-b-[#064E3B] py-2 px-1.5">
            <p className="text-[10px] font-black uppercase text-[#065F46]">App Access</p>
            <p className="text-sm font-black text-[#0F172A]">
              {allowedCount}/{AI_ACCESS_SCOPES.length} ON
            </p>
          </div>
          <div className="rounded-xl bg-white border-2 border-[#9333EA] border-b-[4px] border-b-[#581C87] py-2 px-1.5">
            <p className="text-[10px] font-black uppercase text-[#6B21A8]">Trained Q&amp;A</p>
            <p className="text-sm font-black text-[#0F172A]">{training.qaPairs.length} Saved</p>
          </div>
        </div>

        {/* Tab Strip */}
        <div className="grid grid-cols-4 gap-1.5">
          {[
            { key: 'features', label: '19 Skills', icon: Zap },
            { key: 'access', label: 'Access', icon: ShieldCheck },
            { key: 'train', label: 'Train', icon: Brain },
            { key: 'qa', label: 'Q&A', icon: Sparkles },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key as typeof tab)}
                className={cn(
                  'h-9 rounded-xl border-2 text-[10px] font-black uppercase flex items-center justify-center gap-1 transition cursor-pointer',
                  active
                    ? 'bg-[#1D4ED8] text-white border-[#0F172A] border-b-[4px] shadow-sm'
                    : 'bg-white text-[#0F172A] border-[#CBD5E1] hover:border-[#6366F1]'
                )}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        {savedMsg && (
          <div className="px-3 py-2 rounded-xl bg-emerald-100 border-2 border-[#059669] text-[#064E3B] text-xs font-black flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{savedMsg}</span>
          </div>
        )}

        {/* TAB 1: ALL 19 AI AGENT FEATURES */}
        {tab === 'features' && (
          <div className="space-y-2 max-h-[290px] overflow-y-auto pr-1 custom-scrollbar">
            {ALL_AI_FEATURES.map((feat) => (
              <div
                key={feat.id}
                className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-white border-2 border-[#CBD5E1] hover:border-[#4F46E5] transition"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-center text-base shrink-0">
                    {feat.icon}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-black text-[#0F172A] truncate">{feat.name}</p>
                    <p className="text-[10.5px] font-bold text-slate-600 truncate">{feat.desc}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="px-1.5 py-0.5 rounded-md bg-rose-50 border border-rose-300 text-rose-700 text-[9px] font-black">
                    {feat.creditCost}cr
                  </span>
                  <button
                    type="button"
                    onClick={() => (onOpenAppPage ? onOpenAppPage(feat.appPage) : onOpenAiAgent())}
                    className="h-7 px-2 rounded-lg bg-[#EFF6FF] hover:bg-[#2563EB] hover:text-white border border-[#2563EB] text-[#1D4ED8] text-[10px] font-black transition cursor-pointer"
                    title={`Open ${feat.appPage}`}
                  >
                    Go
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* TAB 2: LIVE APP ACCESS PERMISSIONS */}
        {tab === 'access' && (
          <div className="space-y-2 max-h-[290px] overflow-y-auto pr-1 custom-scrollbar">
            <p className="text-[11px] font-extrabold text-slate-700 px-0.5">
              AI Agent इन मॉड्यूल्स को एक्सेस कर रहा है — कभी भी ON/OFF करें:
            </p>
            {AI_ACCESS_SCOPES.map((scope) => {
              const allowed = training.accessScopes[scope.key] !== false;
              return (
                <button
                  key={scope.key}
                  type="button"
                  onClick={() => toggleScope(scope.key)}
                  className={cn(
                    'w-full flex items-center justify-between gap-2 p-2.5 rounded-xl border-2 text-left transition cursor-pointer',
                    allowed
                      ? 'bg-emerald-50/80 border-[#059669]'
                      : 'bg-rose-50/80 border-[#E11D48]'
                  )}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-base shrink-0">{scope.icon}</span>
                    <div className="min-w-0">
                      <p className="text-xs font-black text-[#0F172A] truncate">{scope.label}</p>
                      <p className="text-[10px] font-bold text-slate-600 truncate">{scope.hindiHint}</p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      'px-2 py-1 rounded-lg text-[10px] font-black uppercase inline-flex items-center gap-1 shrink-0 border',
                      allowed
                        ? 'bg-[#059669] text-white border-[#064E3B]'
                        : 'bg-[#E11D48] text-white border-[#881337]'
                    )}
                  >
                    {allowed ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                    {allowed ? 'ON' : 'OFF'}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* TAB 3: AI TRAINING STUDIO */}
        {tab === 'train' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap gap-1">
              {TRAINING_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    setTraining((p) => ({
                      ...p,
                      customInstructions: preset.instructions,
                      greetingScript: preset.greeting,
                      businessDetailsKnowledge: p.businessDetailsKnowledge
                        ? `${p.businessDetailsKnowledge}\n${preset.knowledge}`
                        : preset.knowledge,
                    }))
                  }
                  className="px-2 py-1 rounded-lg bg-white hover:bg-indigo-100 border border-indigo-300 text-indigo-900 text-[10px] font-black cursor-pointer"
                >
                  + {preset.label.split('(')[0].trim()}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase text-slate-700 mb-1">
                AI को क्या काम करना है (Instructions)
              </label>
              <textarea
                rows={3}
                value={training.customInstructions}
                onChange={(e) => setTraining((p) => ({ ...p, customInstructions: e.target.value }))}
                placeholder="AI Agent ko batayein ki kya-kya aur kaise kaam karna hai..."
                className="w-full p-2.5 rounded-xl bg-white border-2 border-[#CBD5E1] focus:border-[#4F46E5] text-xs font-bold text-[#0F172A] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase text-slate-700 mb-1">
                Business Details / Knowledge Base
              </label>
              <textarea
                rows={2}
                value={training.businessDetailsKnowledge}
                onChange={(e) =>
                  setTraining((p) => ({ ...p, businessDetailsKnowledge: e.target.value }))
                }
                placeholder="Prices, timing, advance policy, services..."
                className="w-full p-2.5 rounded-xl bg-white border-2 border-[#CBD5E1] focus:border-[#4F46E5] text-xs font-bold text-[#0F172A] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex gap-1.5">
                <select
                  value={newRuleKind}
                  onChange={(e) => setNewRuleKind(e.target.value as 'do' | 'dont')}
                  className="h-8 px-2 rounded-lg border-2 border-[#CBD5E1] bg-white text-[10px] font-black text-[#0F172A]"
                >
                  <option value="do">DO ✓</option>
                  <option value="dont">DON&apos;T ✕</option>
                </select>
                <input
                  value={newRule}
                  onChange={(e) => setNewRule(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addRule();
                    }
                  }}
                  placeholder="Naya rule add karein..."
                  className="flex-1 h-8 px-2.5 rounded-lg border-2 border-[#CBD5E1] bg-white text-xs font-bold text-[#0F172A]"
                />
                <button
                  type="button"
                  onClick={addRule}
                  className="h-8 px-2.5 rounded-lg bg-[#4F46E5] text-white border-2 border-[#0F172A] text-[10px] font-black cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
                {training.doRules.map((r, i) => (
                  <span
                    key={`do-${i}`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 border border-emerald-400 text-emerald-900 text-[10px] font-bold"
                  >
                    ✓ {r}
                    <button
                      type="button"
                      onClick={() =>
                        setTraining((p) => ({
                          ...p,
                          doRules: p.doRules.filter((_, idx) => idx !== i),
                        }))
                      }
                      className="text-emerald-800 hover:text-rose-700 cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}
                {training.dontRules.map((r, i) => (
                  <span
                    key={`dont-${i}`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-100 border border-rose-400 text-rose-900 text-[10px] font-bold"
                  >
                    ✕ {r}
                    <button
                      type="button"
                      onClick={() =>
                        setTraining((p) => ({
                          ...p,
                          dontRules: p.dontRules.filter((_, idx) => idx !== i),
                        }))
                      }
                      className="text-rose-800 hover:text-black cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={isSaving}
              onClick={() => void persist(training)}
              className="w-full h-10 rounded-xl bg-gradient-to-b from-[#34D399] to-[#059669] border-2 border-b-[5px] border-[#064E3B] text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {isSaving ? 'Saving Training...' : 'Save AI Training Live'}
            </button>
          </div>
        )}

        {/* TAB 4: CUSTOM Q&A MEMORY */}
        {tab === 'qa' && (
          <div className="space-y-2.5">
            <input
              value={newQ}
              onChange={(e) => setNewQ(e.target.value)}
              placeholder="Sawal (e.g. Delivery kitne din mein milti hai?)"
              className="w-full h-9 px-3 rounded-xl border-2 border-[#CBD5E1] bg-white text-xs font-bold text-[#0F172A]"
            />
            <textarea
              rows={2}
              value={newA}
              onChange={(e) => setNewA(e.target.value)}
              placeholder="AI ka exact jawab likhein..."
              className="w-full p-2.5 rounded-xl border-2 border-[#CBD5E1] bg-white text-xs font-bold text-[#0F172A]"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={addQa}
                className="flex-1 h-9 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white border-2 border-b-[4px] border-[#1E1B4B] text-xs font-black uppercase flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Q&amp;A
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void persist(training)}
                className="h-9 px-4 rounded-xl bg-[#059669] hover:bg-[#047857] text-white border-2 border-b-[4px] border-[#064E3B] text-xs font-black uppercase flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" /> Save
              </button>
            </div>

            <div className="space-y-1.5 max-h-[160px] overflow-y-auto pr-1 custom-scrollbar">
              {training.qaPairs.map((qa) => (
                <div
                  key={qa.id}
                  className="p-2.5 rounded-xl bg-white border-2 border-[#CBD5E1] flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-black text-[#1D4ED8] leading-snug">
                      Q: {qa.question}
                    </p>
                    <p className="text-[11px] font-bold text-slate-700 leading-snug mt-0.5">
                      A: {qa.answer}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setTraining((p) => ({
                        ...p,
                        qaPairs: p.qaPairs.filter((item) => item.id !== qa.id),
                      }))
                    }
                    className="p-1 text-rose-600 hover:bg-rose-50 rounded-lg shrink-0 cursor-pointer"
                    title="Delete Q&A"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer CTA */}
        <button
          type="button"
          onClick={onOpenAiAgent}
          className="w-full h-9 rounded-xl bg-gradient-to-r from-[#0F172A] to-[#1E3A8A] text-white border-2 border-[#0F172A] text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 hover:brightness-110 transition cursor-pointer"
        >
          <ExternalLink className="w-3.5 h-3.5 text-[#FDE047]" />
          Full AI Agent Workspace &amp; Voice Chat
        </button>
      </div>
    </section>
  );
}
