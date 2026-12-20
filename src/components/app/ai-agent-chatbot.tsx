'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Send,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Paperclip,
  X,
  Copy,
  Check,
  Download,
  ExternalLink,
  Sparkles,
  Plus,
  Loader2,
  AlertTriangle,
  ShieldAlert,
  ChevronRight,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useFirebase, useUser } from '@/firebase';
import { addDoc, collection, doc, serverTimestamp, setDoc } from 'firebase/firestore';

export interface ChatbotModule {
  id: string;
  name: string;
  icon: string;
  desc: string;
  category?: string;
  samplePrompt?: string;
  added: boolean;
  enabled: boolean;
  adminEnabled: boolean;
  creditCost: number;
  appPage?: string;
}

export interface ChatbotMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  image?: string;
  createdAt: string;
  taskTitle?: string;
  moduleId?: string;
  moduleName?: string;
  suggestedAppPage?: string;
  requiresApproval?: boolean;
  approvalReason?: string;
  speechSummary?: string;
  nextSteps?: string[];
  creditsCharged?: number;
  error?: boolean;
}

interface AiAgentChatbotProps {
  aiName: string;
  businessName: string;
  ownerName: string;
  city: string;
  language: string;
  replyStyle: string;
  workingHours: string;
  approvals: {
    refunds: boolean;
    financials: boolean;
    salaries: boolean;
    cancellations: boolean;
    bulkMarketing: boolean;
  };
  modules: ChatbotModule[];
  remainingCredits: number;
  adminGlobalEnabled: boolean;
  initialSkillId?: string | null;
  initialPrompt?: string | null;
  storageKey: string;
  onTaskCompleted: (payload: {
    moduleId: string;
    moduleName: string;
    taskTitle: string;
    creditCost: number;
    requiresApproval: boolean;
    resultSummary: string;
  }) => void;
  onOpenAppPage: (page: string) => void;
  onOpenTopUp: () => void;
}

const SKILL_CATEGORIES: Array<{ key: string; label: string; ids: string[] }> = [
  { key: 'customer', label: 'Customer & Calls', ids: ['whatsapp', 'voice', 'email', 'google'] },
  { key: 'sales', label: 'Sales & Billing', ids: ['booking', 'billing', 'purchase', 'finance'] },
  { key: 'media', label: 'Media & Design', ids: ['instagram', 'marketing', 'catalog', 'design'] },
  { key: 'vision', label: 'Photo Scan & Count', ids: ['ocr', 'counter'] },
  { key: 'ops', label: 'Team & Operations', ids: ['crm', 'staff', 'inventory', 'jobhouse', 'todo', 'reports'] },
];

function getStarterPrompt(mod: ChatbotModule, bizName: string): string {
  if (mod.samplePrompt) return mod.samplePrompt;
  return `Help me with ${mod.name} for ${bizName}.`;
}

function getSpeechLang(language: string, overrideLang: 'hi-IN' | 'en-IN'): string {
  if (overrideLang) return overrideLang;
  if (/hindi/i.test(language) && !/english/i.test(language)) return 'hi-IN';
  return 'en-IN';
}

// Lightweight browser SpeechRecognition typing
type BrowserSpeechRecognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export default function AiAgentChatbot({
  aiName,
  businessName,
  ownerName,
  city,
  language,
  replyStyle,
  workingHours,
  approvals,
  modules,
  remainingCredits,
  adminGlobalEnabled,
  initialSkillId,
  initialPrompt,
  storageKey,
  onTaskCompleted,
  onOpenAppPage,
  onOpenTopUp,
}: AiAgentChatbotProps) {
  const { user } = useUser();
  const { firestore, areServicesAvailable } = useFirebase();

  const chatStorageKey = `${storageKey}_chat_v1`;
  const [messages, setMessages] = useState<ChatbotMessage[]>([]);
  const [input, setInput] = useState('');
  const [selectedSkillId, setSelectedSkillId] = useState<string | null>(initialSkillId || null);
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showSkillsMobile, setShowSkillsMobile] = useState(false);
  const [firestoreChatId, setFirestoreChatId] = useState<string | null>(null);

  // Voice state
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [voiceLang, setVoiceLang] = useState<'hi-IN' | 'en-IN'>('hi-IN');
  const [isListening, setIsListening] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  // Hydrate saved chat history from localStorage
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(chatStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setMessages(parsed.slice(-50));
        }
      }
    } catch {
      // ignore storage errors
    }
  }, [chatStorageKey]);

  // Persist messages locally (strip oversized images from localStorage safely)
  useEffect(() => {
    try {
      const compact = messages.slice(-40).map((m) => ({
        ...m,
        image: m.image && m.image.length < 180000 ? m.image : undefined,
      }));
      window.localStorage.setItem(chatStorageKey, JSON.stringify(compact));
    } catch {
      // ignore storage quota errors
    }
  }, [messages, chatStorageKey]);

  // Apply incoming skill/prompt handoff from Feature Cards
  useEffect(() => {
    if (initialSkillId) setSelectedSkillId(initialSkillId);
    if (initialPrompt) setInput(initialPrompt);
  }, [initialSkillId, initialPrompt]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  // Cleanup speech on unmount
  useEffect(() => {
    return () => {
      try {
        window.speechSynthesis?.cancel();
      } catch {
        // ignore
      }
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const selectedModule = useMemo(
    () => modules.find((m) => m.id === selectedSkillId) || null,
    [modules, selectedSkillId]
  );

  const availableModules = useMemo(
    () => modules.filter((m) => m.adminEnabled),
    [modules]
  );

  const speakText = (msgId: string, text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setVoiceNotice('Voice read-aloud is not supported in this browser.');
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const cleaned = text.replace(/[*#_`>•]/g, ' ').replace(/\s+/g, ' ').trim();
      if (!cleaned) return;
      const utter = new SpeechSynthesisUtterance(cleaned);
      const targetLang = getSpeechLang(language, voiceLang);
      utter.lang = targetLang;
      utter.rate = 1.0;
      utter.pitch = 1.02;
      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(targetLang.slice(0, 2))) ||
        voices.find((v) => /india|hindi|en-in/i.test(`${v.name} ${v.lang}`));
      if (preferred) utter.voice = preferred;
      utter.onstart = () => setSpeakingId(msgId);
      utter.onend = () => setSpeakingId(null);
      utter.onerror = () => setSpeakingId(null);
      window.speechSynthesis.speak(utter);
    } catch {
      setSpeakingId(null);
    }
  };

  const stopSpeaking = () => {
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // ignore
    }
    setSpeakingId(null);
  };

  const toggleListening = () => {
    setVoiceNotice(null);
    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      return;
    }

    const SpeechCtor =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    if (!SpeechCtor || typeof SpeechCtor !== 'function') {
      setVoiceNotice('Mic voice input is not supported in this browser. Please type your task instead.');
      return;
    }

    try {
      const rec = new (SpeechCtor as new () => BrowserSpeechRecognition)();
      rec.lang = voiceLang;
      rec.continuous = false;
      rec.interimResults = true;
      rec.onresult = (event) => {
        let finalText = '';
        for (let i = 0; i < event.results.length; i++) {
          finalText += event.results[i][0].transcript;
        }
        setInput(finalText.trim());
      };
      rec.onerror = (ev) => {
        setIsListening(false);
        if (ev?.error === 'not-allowed') {
          setVoiceNotice('Microphone permission blocked. Please allow mic access in your browser.');
        } else {
          setVoiceNotice('Could not hear clearly. Please try again.');
        }
      };
      rec.onend = () => setIsListening(false);
      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      setVoiceNotice('Unable to start microphone right now.');
    }
  };

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4.5 * 1024 * 1024) {
      setVoiceNotice('Please choose an image smaller than 4.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        setAttachedImage(reader.result);
        setVoiceNotice(null);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const syncMessageToFirestore = async (
    role: 'user' | 'model',
    text: string,
    titleHint?: string
  ) => {
    if (!firestore || !user || !areServicesAvailable) return;
    try {
      let chatId = firestoreChatId;
      if (!chatId) {
        const ref = await addDoc(collection(firestore, 'users', user.uid, 'chats'), {
          title: (titleHint || `${aiName} Work Chat`).slice(0, 80),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        chatId = ref.id;
        setFirestoreChatId(chatId);
      }
      await addDoc(collection(firestore, 'users', user.uid, 'chats', chatId, 'messages'), {
        role,
        text: text.slice(0, 3500),
        createdAt: serverTimestamp(),
      });
      await setDoc(
        doc(firestore, 'users', user.uid, 'chats', chatId),
        { updatedAt: serverTimestamp() },
        { merge: true }
      );
    } catch {
      // Keep chat responsive even if optional Firestore sync fails
    }
  };

  const handleSend = async (overridePrompt?: string, overrideSkillId?: string | null) => {
    const textToSend = (overridePrompt ?? input).trim();
    const skillIdToUse = overrideSkillId !== undefined ? overrideSkillId : selectedSkillId;
    const skillObj = modules.find((m) => m.id === skillIdToUse) || null;
    const imageToSend = attachedImage;

    if ((!textToSend && !imageToSend) || isSending) return;
    if (!adminGlobalEnabled) {
      setVoiceNotice('AI Agent System is currently paused by Admin.');
      return;
    }

    const estCost = skillObj?.creditCost ?? 2;
    if (remainingCredits < estCost) {
      setVoiceNotice(`Need ${estCost} credits, only ${remainingCredits} left. Please top up credits.`);
      onOpenTopUp();
      return;
    }

    setVoiceNotice(null);
    stopSpeaking();

    const userMsg: ChatbotMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: textToSend || 'Please inspect this image and help me with it.',
      image: imageToSend || undefined,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      moduleId: skillObj?.id,
      moduleName: skillObj?.name,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setAttachedImage(null);
    setIsSending(true);

    void syncMessageToFirestore('user', userMsg.text, userMsg.text);

    try {
      const res = await fetch('/api/ai-agent/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: textToSend,
          imageDataUrl: imageToSend || undefined,
          selectedSkill: skillObj?.id || undefined,
          history: messages
            .filter((m) => !m.error)
            .slice(-10)
            .map((m) => ({ role: m.role, text: m.text })),
          businessContext: {
            aiName,
            businessName,
            ownerName,
            city,
            language,
            replyStyle,
            workingHours,
            approvals,
            enabledSkills: availableModules.map((m) => ({
              id: m.id,
              name: m.name,
              creditCost: m.creditCost,
            })),
          },
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const errText =
          typeof data?.error === 'string'
            ? data.error
            : `AI Agent error (${res.status}). Please try again.`;
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'model',
            text: errText,
            createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            error: true,
          },
        ]);
        return;
      }

      const resolvedMod = modules.find((m) => m.id === data.moduleId) || skillObj;
      const chargedCost = resolvedMod?.creditCost ?? 2;

      const aiMsg: ChatbotMessage = {
        id: `m-${Date.now()}`,
        role: 'model',
        text: data.reply,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        taskTitle: data.taskTitle,
        moduleId: data.moduleId,
        moduleName: data.moduleName || resolvedMod?.name,
        suggestedAppPage: data.suggestedAppPage || resolvedMod?.appPage,
        requiresApproval: Boolean(data.requiresApproval),
        approvalReason: data.approvalReason,
        speechSummary: data.speechSummary,
        nextSteps: Array.isArray(data.nextSteps) ? data.nextSteps : [],
        creditsCharged: chargedCost,
      };

      setMessages((prev) => [...prev, aiMsg]);
      void syncMessageToFirestore('model', aiMsg.text);

      onTaskCompleted({
        moduleId: aiMsg.moduleId || 'whatsapp',
        moduleName: aiMsg.moduleName || 'AI Agent Task',
        taskTitle: aiMsg.taskTitle || 'Assigned Work via Chatbot',
        creditCost: chargedCost,
        requiresApproval: Boolean(aiMsg.requiresApproval),
        resultSummary: aiMsg.speechSummary || 'Draft ready in AI Agent Chatbot',
      });

      if (autoSpeak) {
        speakText(aiMsg.id, aiMsg.speechSummary || aiMsg.text);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'model',
          text: 'Network error while reaching the AI Agent server. Please check your connection and try again.',
          createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          error: true,
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  const handleDownload = (msg: ChatbotMessage) => {
    const content = `${aiName} AI Agent — ${businessName}\nTask: ${msg.taskTitle || 'Work Output'}\nSkill: ${msg.moduleName || 'General'}\nTime: ${msg.createdAt}\n\n${msg.text}\n`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(msg.taskTitle || 'ai-agent-work').replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleClearChat = () => {
    stopSpeaking();
    setMessages([]);
    setFirestoreChatId(null);
    try {
      window.localStorage.removeItem(chatStorageKey);
    } catch {
      // ignore
    }
  };

  const quickStartCards = useMemo(() => {
    const picks = ['billing', 'whatsapp', 'ocr', 'counter', 'design', 'staff', 'instagram', 'reports'];
    return picks
      .map((id) => availableModules.find((m) => m.id === id))
      .filter((m): m is ChatbotModule => Boolean(m));
  }, [availableModules]);

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* LEFT PANEL: ALL 20 AI AGENT CAPABILITIES */}
      <aside
        className={cn(
          'lg:col-span-4 rounded-[24px] bg-[#EFF6FF] border-2 border-b-[6px] border-[#2563EB] p-4 flex flex-col gap-3 max-h-[760px]',
          showSkillsMobile ? 'flex' : 'hidden lg:flex'
        )}
      >
        <div className="flex items-center justify-between gap-2 pb-2 border-b-2 border-[#2563EB]/15">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-[#2563EB]">
              All Agent Capabilities
            </p>
            <h3 className="text-base font-black text-[#0F172A]">
              AI Kya Kaam Kar Sakta Hai ({availableModules.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setShowSkillsMobile(false)}
            className="lg:hidden p-1.5 rounded-full bg-white border border-[#2563EB]/30 text-[#0F172A]"
            aria-label="Close skills panel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setSelectedSkillId(null);
            setShowSkillsMobile(false);
          }}
          className={cn(
            'w-full px-3.5 py-2.5 rounded-full text-xs font-black flex items-center justify-between transition-all cursor-pointer',
            selectedSkillId === null
              ? 'bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white shadow-[0_4px_0_#1E3A8A]'
              : 'bg-white text-[#0F172A] border-2 border-[#2563EB]/25 hover:border-[#2563EB]'
          )}
        >
          <span>Auto-Detect Task (All Skills)</span>
          <Sparkles className={cn('w-4 h-4', selectedSkillId === null ? 'text-[#FACC15]' : 'text-[#2563EB]')} />
        </button>

        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          {SKILL_CATEGORIES.map((cat) => {
            const catItems = cat.ids
              .map((id) => availableModules.find((m) => m.id === id))
              .filter((m): m is ChatbotModule => Boolean(m));
            if (catItems.length === 0) return null;
            return (
              <div key={cat.key} className="space-y-2">
                <p className="text-[10px] font-black uppercase tracking-widest text-[#9333EA] px-1">
                  {cat.label}
                </p>
                <div className="space-y-1.5">
                  {catItems.map((mod) => {
                    const isActive = selectedSkillId === mod.id;
                    return (
                      <button
                        key={mod.id}
                        type="button"
                        onClick={() => {
                          setSelectedSkillId(mod.id);
                          setInput(getStarterPrompt(mod, businessName));
                          setShowSkillsMobile(false);
                        }}
                        className={cn(
                          'w-full text-left p-2.5 rounded-[18px] border-2 transition-all flex items-start gap-2.5 cursor-pointer',
                          isActive
                            ? 'bg-white border-[#2563EB] border-b-[4px] shadow-[0_3px_0_rgba(37,99,235,0.2)]'
                            : 'bg-white/80 border-transparent hover:border-[#2563EB]/40 hover:bg-white'
                        )}
                      >
                        <span className="text-lg shrink-0 mt-0.5">{mod.icon}</span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <p className="text-xs font-extrabold text-[#0F172A] truncate">{mod.name}</p>
                            <span className="px-1.5 py-0.5 rounded-full bg-[#FFF1F2] text-[#E11D48] text-[9px] font-black shrink-0 border border-[#E11D48]/30">
                              {mod.creditCost} cr
                            </span>
                          </div>
                          <p className="text-[10.5px] text-slate-600 leading-snug line-clamp-2 mt-0.5">
                            {mod.desc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </aside>

      {/* RIGHT PANEL: LIVE VOICE + IMAGE AI AGENT CHATBOT */}
      <div className="lg:col-span-8 rounded-[24px] bg-[#FFFFFF] border-2 border-b-[6px] border-[#2563EB] flex flex-col min-h-[600px] max-h-[760px] overflow-hidden shadow-[0_12px_28px_rgba(37,99,235,0.12)]">
        {/* Chat Header */}
        <header className="px-4 sm:px-5 py-3.5 bg-[#F8FAFC] border-b-2 border-[#2563EB]/15 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] shadow-[0_3px_0_#1E3A8A] flex items-center justify-center text-white text-lg shrink-0">
              🤖
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-black text-[#0F172A] truncate">
                  <span className="text-[#0284C7]">{aiName}</span>{' '}
                  <span className="text-[#9333EA]">Work</span>{' '}
                  <span className="text-[#F97316]">Chatbot</span>
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-[#ECFDF5] text-[#059669] border border-[#059669]/40">
                  {adminGlobalEnabled ? 'Ready' : 'Paused'}
                </span>
              </div>
              <p className="text-[11px] font-semibold text-slate-600 truncate">
                {selectedModule
                  ? `Mode: ${selectedModule.icon} ${selectedModule.name} (-${selectedModule.creditCost} cr)`
                  : 'Voice + Chat + Photo • Ask in Hindi, Hinglish or English'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setShowSkillsMobile((v) => !v)}
              className="lg:hidden h-8 px-3 rounded-full bg-[#EFF6FF] border-2 border-[#2563EB] text-[#0F172A] text-[10px] font-black inline-flex items-center gap-1 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>Skills ({availableModules.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setVoiceLang((v) => (v === 'hi-IN' ? 'en-IN' : 'hi-IN'))}
              className="h-8 px-2.5 rounded-full bg-white border-2 border-[#2563EB]/30 text-[#0F172A] text-[10px] font-black cursor-pointer hover:border-[#2563EB]"
              title="Switch mic & voice language"
            >
              {voiceLang === 'hi-IN' ? 'HI / Hinglish' : 'EN-IN'}
            </button>

            <button
              type="button"
              onClick={() => {
                if (autoSpeak) stopSpeaking();
                setAutoSpeak((v) => !v);
              }}
              className={cn(
                'h-8 px-3 rounded-full text-[10px] font-black inline-flex items-center gap-1 cursor-pointer transition-all',
                autoSpeak
                  ? 'bg-[#ECFDF5] border-2 border-[#059669] text-[#059669]'
                  : 'bg-[#FFF1F2] border-2 border-[#E11D48] text-[#E11D48]'
              )}
              title="Toggle automatic voice replies"
            >
              {autoSpeak ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{autoSpeak ? 'Voice ON' : 'Voice OFF'}</span>
            </button>

            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleClearChat}
                className="h-8 px-2.5 rounded-full bg-[#FFF1F2] border-2 border-[#E11D48]/40 text-[#E11D48] text-[10px] font-black inline-flex items-center gap-1 cursor-pointer hover:border-[#E11D48]"
                title="Start fresh chat"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">New</span>
              </button>
            )}
          </div>
        </header>

        {/* Active Skill Chip Bar */}
        {selectedModule && (
          <div className="px-4 py-2 bg-[#EFF6FF] border-b border-[#2563EB]/15 flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[#0F172A] truncate">
              Assigned Skill: <strong className="text-[#2563EB]">{selectedModule.icon} {selectedModule.name}</strong>
              {' '}• <span className="text-[#E11D48] font-black">-{selectedModule.creditCost} credits</span>
            </span>
            <button
              type="button"
              onClick={() => setSelectedSkillId(null)}
              className="text-[11px] font-black text-[#E11D48] hover:underline shrink-0 cursor-pointer"
            >
              Clear
            </button>
          </div>
        )}

        {/* Messages Stream */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[#F8FAFC]/70">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-6 space-y-5">
              <div className="w-16 h-16 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] shadow-[0_6px_0_#1E3A8A] flex items-center justify-center text-3xl text-white">
                🤖
              </div>
              <div className="space-y-1.5 max-w-lg">
                <h3 className="text-xl sm:text-2xl font-black tracking-tight">
                  <span className="text-[#0284C7]">Apne AI</span>{' '}
                  <span className="text-[#9333EA]">Agent ko</span>{' '}
                  <span className="text-[#F97316]">Kaam Dein</span>
                </h3>
                <p className="text-xs sm:text-sm font-medium text-slate-600">
                  Type karein, Mic se bolein, ya bill/stock/design ki photo bhejein — {aiName} turant draft, reply, bill breakdown ya task plan bana kar voice mein batayega.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-2xl text-left">
                {quickStartCards.map((mod, idx) => {
                  const tone =
                    idx % 3 === 0
                      ? 'bg-[#EFF6FF] border-[#2563EB]'
                      : idx % 3 === 1
                        ? 'bg-[#ECFDF5] border-[#059669]'
                        : 'bg-[#FFF1F2] border-[#E11D48]';
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => handleSend(getStarterPrompt(mod, businessName), mod.id)}
                      className={cn(
                        'p-3.5 rounded-[20px] border-2 border-b-[4px] flex items-center gap-3 hover:-translate-y-0.5 transition-all cursor-pointer text-left',
                        tone
                      )}
                    >
                      <span className="text-xl shrink-0">{mod.icon}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-black text-[#0F172A] truncate">{mod.name}</p>
                        <p className="text-[10.5px] font-medium text-slate-600 truncate">
                          {getStarterPrompt(mod, businessName)}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#0F172A]/60 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={cn('flex w-full', isUser ? 'justify-end' : 'justify-start')}
                >
                  <div
                    className={cn(
                      'max-w-[92%] sm:max-w-[82%] rounded-[24px] p-4 space-y-2.5',
                      isUser
                        ? 'bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white shadow-[0_4px_0_#1E3A8A] rounded-tr-sm'
                        : msg.error
                          ? 'bg-[#FFF1F2] text-[#0F172A] border-2 border-b-[5px] border-[#E11D48] rounded-tl-sm'
                          : 'bg-white text-[#0F172A] border-2 border-b-[5px] border-[#2563EB] rounded-tl-sm shadow-[0_4px_0_rgba(37,99,235,0.1)]'
                    )}
                  >
                    {/* Header meta for model messages */}
                    {!isUser && !msg.error && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-100">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-[#EFF6FF] text-[#2563EB] border border-[#2563EB]/30">
                            {msg.moduleName || aiName}
                          </span>
                          {msg.taskTitle && (
                            <span className="text-[11px] font-extrabold text-[#0F172A]">
                              {msg.taskTitle}
                            </span>
                          )}
                          {msg.requiresApproval && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-[#FFF1F2] text-[#E11D48] border border-[#E11D48]/40">
                              <ShieldAlert className="w-3 h-3" />
                              Approval Needed
                            </span>
                          )}
                        </div>
                        {typeof msg.creditsCharged === 'number' && (
                          <span className="text-[10px] font-black text-[#E11D48]">
                            -{msg.creditsCharged} cr
                          </span>
                        )}
                      </div>
                    )}

                    {/* Uploaded image preview */}
                    {msg.image && (
                      <div className="rounded-2xl overflow-hidden border-2 border-white/60 max-w-xs bg-slate-900">
                        <img
                          src={msg.image}
                          alt="Attached upload"
                          className="w-full max-h-56 object-contain"
                        />
                      </div>
                    )}

                    {/* Message body */}
                    <p
                      className={cn(
                        'text-xs sm:text-sm leading-relaxed whitespace-pre-wrap font-medium',
                        isUser ? 'text-white' : 'text-[#0F172A]'
                      )}
                    >
                      {msg.error && (
                        <AlertTriangle className="w-4 h-4 text-[#E11D48] inline mr-1.5 -mt-0.5" />
                      )}
                      {msg.text}
                    </p>

                    {/* Approval reason note */}
                    {!isUser && msg.requiresApproval && msg.approvalReason && (
                      <div className="px-3 py-2 rounded-xl bg-[#FFF1F2] border border-[#E11D48]/30 text-[11px] font-semibold text-[#E11D48]">
                        Safety Policy: {msg.approvalReason}
                      </div>
                    )}

                    {/* Model Action Buttons */}
                    {!isUser && !msg.error && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            speakingId === msg.id
                              ? stopSpeaking()
                              : speakText(msg.id, msg.speechSummary || msg.text)
                          }
                          className={cn(
                            'h-7 px-2.5 rounded-full text-[10px] font-black inline-flex items-center gap-1 cursor-pointer border',
                            speakingId === msg.id
                              ? 'bg-[#059669] text-white border-[#059669]'
                              : 'bg-[#ECFDF5] text-[#059669] border-[#059669]/40'
                          )}
                        >
                          {speakingId === msg.id ? (
                            <>
                              <VolumeX className="w-3 h-3" /> Stop
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-3 h-3" /> Listen
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopy(msg.id, msg.text)}
                          className="h-7 px-2.5 rounded-full bg-[#EFF6FF] text-[#2563EB] border border-[#2563EB]/35 text-[10px] font-black inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="w-3 h-3" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" /> Copy
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDownload(msg)}
                          className="h-7 px-2.5 rounded-full bg-white text-[#0F172A] border border-slate-300 text-[10px] font-black inline-flex items-center gap-1 cursor-pointer hover:border-[#2563EB]"
                        >
                          <Download className="w-3 h-3" /> Save
                        </button>

                        {msg.suggestedAppPage && (
                          <button
                            type="button"
                            onClick={() => onOpenAppPage(msg.suggestedAppPage!)}
                            className="h-7 px-3 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white shadow-[0_2px_0_#1E3A8A] text-[10px] font-black inline-flex items-center gap-1 cursor-pointer"
                          >
                            <span>Open {msg.suggestedAppPage}</span>
                            <ExternalLink className="w-3 h-3 text-[#FACC15]" />
                          </button>
                        )}
                      </div>
                    )}

                    {/* Follow-up Next Step Chips */}
                    {!isUser && !msg.error && msg.nextSteps && msg.nextSteps.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {msg.nextSteps.map((step, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => handleSend(step, msg.moduleId || null)}
                            className="px-2.5 py-1 rounded-full bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#2563EB]/25 text-[10.5px] font-bold text-[#0F172A] cursor-pointer transition"
                          >
                            + {step}
                          </button>
                        ))}
                      </div>
                    )}

                    <p
                      className={cn(
                        'text-[10px] font-semibold',
                        isUser ? 'text-white/75 text-right' : 'text-slate-400'
                      )}
                    >
                      {msg.createdAt}
                    </p>
                  </div>
                </div>
              );
            })
          )}

          {isSending && (
            <div className="flex justify-start">
              <div className="px-4 py-3 rounded-[24px] rounded-tl-sm bg-[#EFF6FF] border-2 border-b-[4px] border-[#2563EB] flex items-center gap-2.5 text-xs font-black text-[#2563EB]">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{aiName} is working on your task...</span>
              </div>
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Footer Composer */}
        <footer className="p-3 sm:p-4 bg-white border-t-2 border-[#2563EB]/15 space-y-2.5">
          {voiceNotice && (
            <div className="px-3 py-2 rounded-2xl bg-[#FFF1F2] border border-[#E11D48]/40 flex items-center justify-between gap-2 text-[11px] font-bold text-[#E11D48]">
              <span>{voiceNotice}</span>
              <button type="button" onClick={() => setVoiceNotice(null)} className="cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {attachedImage && (
            <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-[#EFF6FF] border-2 border-dashed border-[#2563EB]/40">
              <img
                src={attachedImage}
                alt="Upload preview"
                className="w-12 h-12 rounded-xl object-cover border border-[#2563EB]/30 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-black text-[#0F172A]">Photo Ready to Send</p>
                <p className="text-[10.5px] font-medium text-slate-600">
                  Ask {aiName} to scan this bill, count items, or review this design.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAttachedImage(null)}
                className="w-7 h-7 rounded-full bg-[#FFF1F2] text-[#E11D48] border border-[#E11D48]/40 flex items-center justify-center cursor-pointer"
                aria-label="Remove attached image"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
            className="flex items-center gap-2"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImagePick}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="h-11 w-11 rounded-full bg-[#EFF6FF] hover:bg-blue-100 border-2 border-[#2563EB] text-[#2563EB] flex items-center justify-center shrink-0 cursor-pointer transition"
              title="Attach image (bill, receipt, stock, design)"
            >
              <Paperclip className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={toggleListening}
              className={cn(
                'h-11 w-11 rounded-full border-2 flex items-center justify-center shrink-0 cursor-pointer transition',
                isListening
                  ? 'bg-[#E11D48] border-[#E11D48] text-white animate-pulse shadow-[0_0_0_4px_rgba(225,29,72,0.2)]'
                  : 'bg-[#ECFDF5] border-[#059669] text-[#059669] hover:bg-emerald-100'
              )}
              title={isListening ? 'Stop listening' : `Speak task (${voiceLang})`}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                isListening
                  ? 'Sun raha hoon... boliye!'
                  : `${aiName} ko kaam dein (bill, booking, reply, photo scan, tasks)...`
              }
              className="flex-1 h-11 px-4 rounded-full bg-[#F8FAFC] border-2 border-[#2563EB]/35 focus:border-[#2563EB] focus:outline-none text-xs sm:text-sm font-semibold text-[#0F172A] placeholder:text-slate-400 min-w-0"
            />

            <button
              type="submit"
              disabled={(!input.trim() && !attachedImage) || isSending}
              className={cn(
                'h-11 px-4 sm:px-5 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white font-black text-xs uppercase tracking-wider shadow-[0_4px_0_#1E3A8A] inline-flex items-center gap-1.5 shrink-0 transition cursor-pointer',
                (!input.trim() && !attachedImage) || isSending
                  ? 'opacity-50 cursor-not-allowed'
                  : 'hover:brightness-105 active:translate-y-0.5'
              )}
            >
              {isSending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span className="hidden sm:inline">Send</span>
                  <Send className="w-4 h-4 text-[#FACC15]" />
                </>
              )}
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[10px] font-bold text-slate-500">
            <span>
              🪙 Balance: <strong className="text-[#0F172A]">{remainingCredits.toLocaleString()} credits</strong> • Every completed task logs in Work Reports
            </span>
            <button
              type="button"
              onClick={onOpenTopUp}
              className="text-[#E11D48] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Top Up Credits
            </button>
          </div>
        </footer>
      </div>
    </section>
  );
}
