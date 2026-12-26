'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  Brain,
  CheckCircle2,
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
  TRAINING_PRESETS,
  loadMergedTrainingProfile,
  readLocalTrainingProfile,
  saveTrainingProfile,
  type AiAccessScopeKey,
  type AiTrainingProfile,
} from '@/lib/ai-agent-training';

interface AiModuleLike {
  id: string;
  name: string;
  icon: string;
  desc: string;
  enabled: boolean;
  tasks: number;
  creditCost: number;
  appPage?: string;
  samplePrompt?: string;
}

interface AiAgentProfileTrainingPanelProps {
  aiName: string;
  businessName: string;
  workingHours: string;
  language: string;
  replyStyle: string;
  voicePreference: string;
  remainingCredits: number;
  totalCredits: number;
  modules: AiModuleLike[];
  onAiNameChange: (name: string) => void;
  onToggleModule: (id: string, enabled: boolean) => void;
  onOpenChatWithSkill: (skillId?: string | null, prompt?: string | null) => void;
  onOpenAppPage?: (page: string) => void;
  onNotify?: (message: string, type?: 'success' | 'info' | 'error' | 'warn') => void;
}

const PRESET_NAMES = ['Roshni', 'Kavita', 'Savita', 'Rita', 'Geeta', 'Aria'];

export default function AiAgentProfileTrainingPanel({
  aiName,
  businessName,
  workingHours,
  language,
  replyStyle,
  voicePreference,
  remainingCredits,
  totalCredits,
  modules,
  onAiNameChange,
  onToggleModule,
  onOpenChatWithSkill,
  onOpenAppPage,
  onNotify,
}: AiAgentProfileTrainingPanelProps) {
  const { firestore, areServicesAvailable } = useFirebase();
  const { user } = useUser();
  const { isGuestMode } = useAppState();
  const uid = !isGuestMode && user && !user.isAnonymous ? user.uid : null;
  const useCloud = Boolean(areServicesAvailable && firestore && uid);

  const [training, setTraining] = useState<AiTrainingProfile>(() =>
    readLocalTrainingProfile(uid, businessName, workingHours)
  );
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedLabel, setLastSavedLabel] = useState<string>('');
  const [newDoRule, setNewDoRule] = useState('');
  const [newDontRule, setNewDontRule] = useState('');
  const [newQuestion, setNewQuestion] = useState('');
  const [newAnswer, setNewAnswer] = useState('');
  const [activeTab, setActiveTab] = useState<'overview' | 'features' | 'access' | 'training'>('overview');

  useEffect(() => {
    let cancelled = false;
    void loadMergedTrainingProfile({
      uid,
      firestore,
      useCloud,
      businessName,
      workingHours,
    }).then((loaded) => {
      if (!cancelled) setTraining(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [uid, firestore, useCloud, businessName, workingHours]);

  const enabledModulesCount = useMemo(
    () => modules.filter((m) => m.enabled).length,
    [modules]
  );

  const allowedScopesCount = useMemo(
    () => AI_ACCESS_SCOPES.filter((s) => training.accessScopes[s.key] !== false).length,
    [training.accessScopes]
  );

  const handleSaveTraining = async () => {
    setIsSaving(true);
    try {
      const res = await saveTrainingProfile({
        profile: training,
        uid,
        firestore,
        useCloud,
      });
      const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setLastSavedLabel(res.savedCloud ? `Saved to Cloud (${stamp})` : `Saved locally (${stamp})`);
      onNotify?.(
        res.savedCloud
          ? `${aiName} की ट्रेनिंग और एक्सेस सेटिंग क्लाउड में सेव हो गई ✓`
          : `${aiName} की ट्रेनिंग और एक्सेस सेटिंग सेव हो गई ✓`,
        'success'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const toggleAccessScope = (key: AiAccessScopeKey) => {
    setTraining((prev) => ({
      ...prev,
      accessScopes: {
        ...prev.accessScopes,
        [key]: !(prev.accessScopes[key] !== false),
      },
    }));
  };

  const addDoRule = () => {
    const val = newDoRule.trim();
    if (!val) return;
    setTraining((prev) => ({ ...prev, doRules: [...prev.doRules, val] }));
    setNewDoRule('');
  };

  const addDontRule = () => {
    const val = newDontRule.trim();
    if (!val) return;
    setTraining((prev) => ({ ...prev, dontRules: [...prev.dontRules, val] }));
    setNewDontRule('');
  };

  const addQaPair = () => {
    const q = newQuestion.trim();
    const a = newAnswer.trim();
    if (!q || !a) return;
    setTraining((prev) => ({
      ...prev,
      qaPairs: [{ id: `qa-${Date.now()}`, question: q, answer: a }, ...prev.qaPairs],
    }));
    setNewQuestion('');
    setNewAnswer('');
  };

  const applyPreset = (presetId: string) => {
    const preset = TRAINING_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setTraining((prev) => ({
      ...prev,
      customInstructions: preset.instructions,
      businessDetailsKnowledge: prev.businessDetailsKnowledge
        ? `${prev.businessDetailsKnowledge}\n\n${preset.knowledge}`
        : preset.knowledge,
      greetingScript: preset.greeting,
    }));
    onNotify?.(`Preset "${preset.label}" loaded — Save dabayein!`, 'info');
  };

  return (
    <div className="space-y-5">
      {/* HERO AI AGENT PROFILE CARD (3D) */}
      <div className="rounded-[26px] bg-gradient-to-br from-white via-[#F0F7FF] to-[#FCE7F3] border-[3px] border-[#1E3A8A] border-b-[8px] border-b-[#0F172A] shadow-[0_10px_28px_rgba(30,58,138,0.16),inset_0_2px_0_rgba(255,255,255,0.95)] p-4 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-[22px] bg-gradient-to-br from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] border-[3px] border-[#0F172A] shadow-[0_5px_0_#0F172A] flex items-center justify-center shrink-0">
              <Bot className="w-8 h-8 sm:w-10 sm:h-10 text-[#FDE047] stroke-[2.4]" />
              <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 border-[3px] border-white" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#0F172A] truncate">
                  {aiName} — AI AGENT PROFILE
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 border-2 border-[#059669] text-[#064E3B] text-[10px] font-black uppercase">
                  LIVE &amp; TRAINABLE
                </span>
              </div>
              <p className="text-xs sm:text-sm font-extrabold text-[#334155] mt-1">
                {language} • {replyStyle} • {voicePreference}
              </p>
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                {PRESET_NAMES.map((presetName) => (
                  <button
                    key={presetName}
                    type="button"
                    onClick={() => onAiNameChange(presetName)}
                    className={cn(
                      'px-2.5 py-0.5 rounded-full border-2 text-[10px] font-black uppercase transition cursor-pointer',
                      aiName.toLowerCase() === presetName.toLowerCase()
                        ? 'bg-[#1D4ED8] text-white border-[#0F172A] shadow-[0_2px_0_#0F172A]'
                        : 'bg-white text-[#0F172A] border-[#94A3B8] hover:border-[#2563EB]'
                    )}
                  >
                    {presetName}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 3D Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleSaveTraining()}
              disabled={isSaving}
              className="h-11 px-5 rounded-2xl bg-gradient-to-b from-[#34D399] to-[#059669] border-2 border-b-[5px] border-[#064E3B] text-white font-black text-xs uppercase tracking-wider shadow-[0_4px_10px_rgba(5,150,105,0.28)] active:translate-y-0.5 transition inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4 stroke-[2.6]" />
              {isSaving ? 'Saving...' : 'Save Training'}
            </button>
            <button
              type="button"
              onClick={() => onOpenChatWithSkill(null, training.greetingScript)}
              className="h-11 px-5 rounded-2xl bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] border-2 border-b-[5px] border-[#0F172A] text-white font-black text-xs uppercase tracking-wider shadow-[0_4px_10px_rgba(124,58,237,0.28)] active:translate-y-0.5 transition inline-flex items-center gap-2 cursor-pointer"
            >
              <MessageSquare className="w-4 h-4 stroke-[2.6]" />
              Test AI in Chat
            </button>
          </div>
        </div>

        {/* 4 BOLD 3D KPI PILLS */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-gradient-to-b from-white to-[#DBEAFE] border-2 border-[#2563EB] border-b-[5px] border-b-[#1E3A8A] p-3 text-left">
            <p className="text-[10px] font-black uppercase text-[#1E3A8A]">Active AI Features</p>
            <p className="text-lg sm:text-xl font-black text-[#0F172A] mt-0.5">
              {enabledModulesCount} / {modules.length}
            </p>
          </div>
          <div className="rounded-2xl bg-gradient-to-b from-white to-[#D1FAE5] border-2 border-[#059669] border-b-[5px] border-b-[#064E3B] p-3 text-left">
            <p className="text-[10px] font-black uppercase text-[#065F46]">System Access Live</p>
            <p className="text-lg sm:text-xl font-black text-[#0F172A] mt-0.5">
              {allowedScopesCount} / {AI_ACCESS_SCOPES.length} Modules
            </p>
          </div>
          <div className="rounded-2xl bg-gradient-to-b from-white to-[#F3E8FF] border-2 border-[#7C3AED] border-b-[5px] border-b-[#4C1D95] p-3 text-left">
            <p className="text-[10px] font-black uppercase text-[#5B21B6]">Trained Q&amp;A Memory</p>
            <p className="text-lg sm:text-xl font-black text-[#0F172A] mt-0.5">
              {training.qaPairs.length} Answers
            </p>
          </div>
          <div className="rounded-2xl bg-gradient-to-b from-white to-[#FEF3C7] border-2 border-[#D97706] border-b-[5px] border-b-[#92400E] p-3 text-left">
            <p className="text-[10px] font-black uppercase text-[#92400E]">AI Credits Left</p>
            <p className="text-lg sm:text-xl font-black text-[#0F172A] mt-0.5">
              {remainingCredits.toLocaleString()} / {totalCredits.toLocaleString()}
            </p>
          </div>
        </div>

        {/* SECTION TABS */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {(
            [
              ['overview', 'All-in-One View', Sparkles],
              ['features', `All AI Features (${modules.length})`, Zap],
              ['access', `Live Access (${allowedScopesCount}/${AI_ACCESS_SCOPES.length})`, ShieldCheck],
              ['training', 'Training Center', Brain],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={cn(
                'h-10 px-4 rounded-xl border-2 border-b-[4px] text-xs font-black uppercase tracking-wider inline-flex items-center gap-1.5 transition cursor-pointer',
                activeTab === key
                  ? 'bg-[#0F172A] text-white border-[#0F172A] shadow-sm'
                  : 'bg-white text-[#0F172A] border-[#94A3B8] hover:border-[#2563EB]'
              )}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
          {lastSavedLabel && (
            <span className="ml-auto text-xs font-black text-[#059669] inline-flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4" /> {lastSavedLabel}
            </span>
          )}
        </div>
      </div>

      {/* SECTION: FULL AI AGENT TRAINING CENTER */}
      {(activeTab === 'overview' || activeTab === 'training') && (
        <div className="rounded-[26px] bg-white border-[3px] border-[#7C3AED] border-b-[8px] border-b-[#4C1D95] shadow-[0_10px_24px_rgba(124,58,237,0.14)] p-4 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-purple-100 pb-3">
            <div>
              <h3 className="text-lg sm:text-xl font-black uppercase text-[#0F172A] flex items-center gap-2">
                <Brain className="w-5 h-5 text-[#7C3AED]" />
                AI Agent Training Studio (AI को ट्रेन करें)
              </h3>
              <p className="text-xs sm:text-sm font-bold text-[#334155] mt-0.5">
                यहाँ लिखें कि {aiName} को क्या-क्या करना है, क्या डिटेल देना है, और कैसे जवाब देना है — ये सीधे AI के दिमाग में सेव होता है।
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {TRAINING_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.id)}
                  className="px-2.5 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 border-2 border-purple-300 text-[10px] font-black uppercase text-[#4C1D95] cursor-pointer"
                >
                  + {preset.label.split('(')[0].trim()}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-black uppercase text-[#0F172A]">
                1. AI को क्या-क्या करना है (Role &amp; Work Instructions)
              </label>
              <textarea
                rows={4}
                value={training.customInstructions}
                onChange={(e) => setTraining((p) => ({ ...p, customInstructions: e.target.value }))}
                placeholder="Example: Hamesha Hindi/Hinglish mein polite jawab do. Bill banane bolne par seedha Bill Book mein bill save karo..."
                className="w-full p-3.5 rounded-xl bg-white border-2 border-[#64748B] border-b-[4px] border-b-[#1E293B] text-sm font-extrabold text-[#0F172A] placeholder:text-[#475569] focus:outline-none focus:border-[#7C3AED]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-black uppercase text-[#0F172A]">
                2. बिजनेस की जरूरी डिटेल्स (Services, Prices, Policy, Timings)
              </label>
              <textarea
                rows={4}
                value={training.businessDetailsKnowledge}
                onChange={(e) => setTraining((p) => ({ ...p, businessDetailsKnowledge: e.target.value }))}
                placeholder="Example: Bridal Mehandi ₹4500, Advance ₹1000 compulsory, Timings 10 AM - 8 PM, UPI: yourname@okicici..."
                className="w-full p-3.5 rounded-xl bg-white border-2 border-[#64748B] border-b-[4px] border-b-[#1E293B] text-sm font-extrabold text-[#0F172A] placeholder:text-[#475569] focus:outline-none focus:border-[#7C3AED]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-black uppercase text-[#0F172A]">
              3. Welcome / Greeting Line ({aiName} शुरुआत में क्या बोले)
            </label>
            <input
              type="text"
              value={training.greetingScript}
              onChange={(e) => setTraining((p) => ({ ...p, greetingScript: e.target.value }))}
              placeholder="Namaste! Main aapki AI assistant hoon..."
              className="w-full h-11 px-3.5 rounded-xl bg-white border-2 border-[#64748B] border-b-[4px] border-b-[#1E293B] text-sm font-extrabold text-[#0F172A] focus:outline-none focus:border-[#7C3AED]"
            />
          </div>

          {/* DO & DON'T RULES */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* DO */}
            <div className="rounded-2xl bg-[#ECFDF5] border-2 border-[#059669] border-b-[5px] p-4 space-y-2.5">
              <p className="text-xs font-black uppercase text-[#065F46]">✓ क्या हमेशा करना है (DO Rules)</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newDoRule}
                  onChange={(e) => setNewDoRule(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addDoRule())}
                  placeholder="Add rule (e.g. Discount se pehle pucho)"
                  className="flex-1 h-10 px-3 rounded-xl bg-white border-2 border-[#059669] text-xs font-extrabold text-[#0F172A]"
                />
                <button
                  type="button"
                  onClick={addDoRule}
                  className="h-10 px-3.5 rounded-xl bg-[#059669] text-white font-black text-xs border-2 border-[#064E3B] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <ul className="space-y-1.5">
                {training.doRules.map((rule, idx) => (
                  <li key={`${rule}-${idx}`} className="flex items-start justify-between gap-2 bg-white px-3 py-2 rounded-xl border border-emerald-300 text-xs font-extrabold text-[#0F172A]">
                    <span>✓ {rule}</span>
                    <button
                      type="button"
                      onClick={() => setTraining((p) => ({ ...p, doRules: p.doRules.filter((_, i) => i !== idx) }))}
                      className="text-rose-600 hover:text-rose-800 shrink-0 cursor-pointer"
                      aria-label="Remove DO rule"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* DON'T */}
            <div className="rounded-2xl bg-[#FFF1F2] border-2 border-[#E11D48] border-b-[5px] p-4 space-y-2.5">
              <p className="text-xs font-black uppercase text-[#9F1239]">✕ क्या कभी नहीं करना है (DON&apos;T Rules)</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newDontRule}
                  onChange={(e) => setNewDontRule(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addDontRule())}
                  placeholder="Add rule (e.g. Fake price mat batao)"
                  className="flex-1 h-10 px-3 rounded-xl bg-white border-2 border-[#E11D48] text-xs font-extrabold text-[#0F172A]"
                />
                <button
                  type="button"
                  onClick={addDontRule}
                  className="h-10 px-3.5 rounded-xl bg-[#E11D48] text-white font-black text-xs border-2 border-[#881337] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <ul className="space-y-1.5">
                {training.dontRules.map((rule, idx) => (
                  <li key={`${rule}-${idx}`} className="flex items-start justify-between gap-2 bg-white px-3 py-2 rounded-xl border border-rose-300 text-xs font-extrabold text-[#0F172A]">
                    <span>✕ {rule}</span>
                    <button
                      type="button"
                      onClick={() => setTraining((p) => ({ ...p, dontRules: p.dontRules.filter((_, i) => i !== idx) }))}
                      className="text-rose-600 hover:text-rose-800 shrink-0 cursor-pointer"
                      aria-label="Remove DON'T rule"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* CUSTOM Q&A MEMORY */}
          <div className="rounded-2xl bg-[#F8FAFC] border-2 border-[#475569] border-b-[5px] p-4 space-y-3">
            <p className="text-xs font-black uppercase text-[#0F172A]">
              4. Custom Q&amp;A Memory Trainer (अगर कोई ये सवाल पूछे, तो ये जवाब दे)
            </p>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
              <input
                type="text"
                value={newQuestion}
                onChange={(e) => setNewQuestion(e.target.value)}
                placeholder="Sawal (e.g. Home service charge kitna hai?)"
                className="md:col-span-5 h-10 px-3 rounded-xl bg-white border-2 border-[#64748B] text-xs font-extrabold text-[#0F172A]"
              />
              <input
                type="text"
                value={newAnswer}
                onChange={(e) => setNewAnswer(e.target.value)}
                placeholder="Jawab (e.g. City limit mein ₹500 travel charge)"
                className="md:col-span-5 h-10 px-3 rounded-xl bg-white border-2 border-[#64748B] text-xs font-extrabold text-[#0F172A]"
              />
              <button
                type="button"
                onClick={addQaPair}
                className="md:col-span-2 h-10 px-4 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-black text-xs uppercase border-2 border-[#0F172A] cursor-pointer"
              >
                + Add Q&amp;A
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {training.qaPairs.map((qa) => (
                <div key={qa.id} className="rounded-xl bg-white border-2 border-[#CBD5E1] p-3 flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs font-black text-[#1D4ED8] break-words">Q: {qa.question}</p>
                    <p className="text-xs font-bold text-[#0F172A] break-words">A: {qa.answer}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setTraining((p) => ({ ...p, qaPairs: p.qaPairs.filter((x) => x.id !== qa.id) }))
                    }
                    className="text-rose-600 hover:text-rose-800 shrink-0 cursor-pointer"
                    aria-label="Delete Q&A"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => void handleSaveTraining()}
              disabled={isSaving}
              className="h-12 px-6 rounded-2xl bg-gradient-to-b from-[#34D399] to-[#059669] border-2 border-b-[5px] border-[#064E3B] text-white font-black text-xs sm:text-sm uppercase tracking-wider shadow-[0_6px_14px_rgba(5,150,105,0.28)] cursor-pointer inline-flex items-center gap-2 disabled:opacity-60"
            >
              <Save className="w-4 h-4 stroke-[2.6]" />
              {isSaving ? 'Saving Training...' : `Save & Apply Training to ${aiName}`}
            </button>
          </div>
        </div>
      )}

      {/* SECTION: LIVE APP ACCESS PERMISSIONS MATRIX */}
      {(activeTab === 'overview' || activeTab === 'access') && (
        <div className="rounded-[26px] bg-white border-[3px] border-[#059669] border-b-[8px] border-b-[#064E3B] shadow-[0_10px_24px_rgba(5,150,105,0.14)] p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-emerald-100 pb-3">
            <div>
              <h3 className="text-lg sm:text-xl font-black uppercase text-[#0F172A] flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#059669]" />
                What {aiName} Can Access (एक्सेस परमिशन)
              </h3>
              <p className="text-xs sm:text-sm font-bold text-[#334155] mt-0.5">
                यहाँ साफ दिखता है कि AI एजेंट सिस्टम के किन-किन हिस्सों को एक्सेस कर सकता है। जिसे बंद कर देंगे, वहाँ AI काम नहीं करेगा।
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-emerald-100 border-2 border-[#059669] text-xs font-black text-[#064E3B]">
              {allowedScopesCount} / {AI_ACCESS_SCOPES.length} ENABLED
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {AI_ACCESS_SCOPES.map((scope) => {
              const allowed = training.accessScopes[scope.key] !== false;
              return (
                <div
                  key={scope.key}
                  className={cn(
                    'rounded-2xl border-2 border-b-[5px] p-3.5 flex flex-col justify-between gap-3 transition',
                    allowed
                      ? 'bg-gradient-to-b from-white to-[#ECFDF5] border-[#059669] border-b-[#064E3B]'
                      : 'bg-slate-50 border-[#94A3B8] border-b-[#475569] opacity-80'
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="text-xl shrink-0">{scope.icon}</span>
                      <div className="min-w-0">
                        <p className="text-sm font-black text-[#0F172A] leading-tight">{scope.label}</p>
                        <p className="text-[11px] font-bold text-[#334155] mt-0.5">{scope.hindiHint}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleAccessScope(scope.key)}
                      className={cn(
                        'px-2.5 py-1 rounded-lg border-2 text-[10px] font-black uppercase inline-flex items-center gap-1 shrink-0 cursor-pointer',
                        allowed
                          ? 'bg-[#059669] text-white border-[#064E3B]'
                          : 'bg-white text-rose-700 border-rose-500'
                      )}
                    >
                      {allowed ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                      {allowed ? 'ON' : 'OFF'}
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/10">
                    <span className="text-[10px] font-extrabold text-[#475569] truncate">{scope.capabilities}</span>
                    {onOpenAppPage && (
                      <button
                        type="button"
                        onClick={() => onOpenAppPage(scope.appPage)}
                        className="text-[10px] font-black text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Open →
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION: ALL AI AGENT FEATURES & TYPES */}
      {(activeTab === 'overview' || activeTab === 'features') && (
        <div className="rounded-[26px] bg-white border-[3px] border-[#2563EB] border-b-[8px] border-b-[#1E3A8A] shadow-[0_10px_24px_rgba(37,99,235,0.14)] p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-blue-100 pb-3">
            <div>
              <h3 className="text-lg sm:text-xl font-black uppercase text-[#0F172A] flex items-center gap-2">
                <Zap className="w-5 h-5 text-[#2563EB]" />
                All AI Agent Types &amp; Features ({modules.length})
              </h3>
              <p className="text-xs sm:text-sm font-bold text-[#334155] mt-0.5">
                हर तरह के AI एजेंट के पूरे फीचर यहाँ से ऑन/ऑफ करें और तुरंत चैट में इस्तेमाल करें।
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-blue-100 border-2 border-[#2563EB] text-xs font-black text-[#1E3A8A]">
              {enabledModulesCount} ACTIVE
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {modules.map((mod) => (
              <div
                key={mod.id}
                className={cn(
                  'rounded-2xl border-2 border-b-[5px] p-3.5 flex flex-col justify-between gap-3 transition',
                  mod.enabled
                    ? 'bg-gradient-to-b from-white to-[#EFF6FF] border-[#2563EB] border-b-[#1E3A8A]'
                    : 'bg-slate-50 border-[#94A3B8] border-b-[#475569]'
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="w-10 h-10 rounded-xl bg-white border-2 border-[#CBD5E1] flex items-center justify-center text-lg shrink-0">
                      {mod.icon}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-black text-[#0F172A] leading-tight">{mod.name}</p>
                      <p className="text-[11px] font-bold text-[#334155] mt-0.5 line-clamp-2">{mod.desc}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleModule(mod.id, !mod.enabled)}
                    className={cn(
                      'px-2.5 py-1 rounded-lg border-2 text-[10px] font-black uppercase shrink-0 cursor-pointer',
                      mod.enabled
                        ? 'bg-[#2563EB] text-white border-[#1E3A8A]'
                        : 'bg-white text-[#475569] border-[#94A3B8]'
                    )}
                  >
                    {mod.enabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/10">
                  <div className="flex items-center gap-2 text-[10px] font-black text-[#334155]">
                    <span>{mod.creditCost} cr</span>
                    <span>•</span>
                    <span>{mod.tasks} tasks</span>
                    {mod.appPage && (
                      <>
                        <span>•</span>
                        <span className="text-[#1D4ED8]">{mod.appPage}</span>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenChatWithSkill(mod.id, mod.samplePrompt || null)}
                    className="px-2.5 py-1 rounded-lg bg-[#0F172A] text-white text-[10px] font-black uppercase hover:bg-[#1D4ED8] transition cursor-pointer whitespace-nowrap"
                  >
                    Use →
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
