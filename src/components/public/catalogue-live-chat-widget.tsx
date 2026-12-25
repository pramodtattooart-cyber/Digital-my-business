'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Loader2,
  MessageCircle,
  Mic,
  Send,
  Smile,
  Square,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import {
  WHATSAPP_QUICK_EMOJIS,
  blobToDataUrl,
  buildWhatsAppHref,
  compressImageFileToDataUrl,
  formatDurationSec,
  type ChatBusinessProfileSnapshot,
  type ChatMessage,
} from '@/lib/catalogue-chat-types';
import { ChatMessageBubble } from '@/components/chat/chat-message-bubble';

const QUICK_VISITOR_PROMPTS = [
  'Price bataiye',
  'Shop address & location',
  'Timing kya hai?',
  'Catalogue & photos',
];

function getStorageKey(vendorId: string) {
  return `dmb_live_chat_visitor_v1_${vendorId}`;
}

interface StoredVisitorSession {
  threadId: string;
  name: string;
  phone: string;
}

export function CatalogueLiveChatWidget({
  vendorId,
  profile,
}: {
  vendorId: string;
  profile: ChatBusinessProfileSnapshot;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [session, setSession] = useState<StoredVisitorSession | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [isStarting, setIsStarting] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [textInput, setTextInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);
  const [showEmojis, setShowEmojis] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; caption?: string } | null>(null);

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const cancelRecordingRef = useRef(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Restore saved visitor session for this store
  useEffect(() => {
    try {
      const raw = localStorage.getItem(getStorageKey(vendorId));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.threadId === 'string' && parsed.name) {
          setSession(parsed);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, [vendorId]);

  const fetchMessages = useCallback(
    async (threadId: string, markRead: boolean) => {
      try {
        const res = await fetch(
          `/api/catalogue-chat/messages?vendorId=${encodeURIComponent(vendorId)}&threadId=${encodeURIComponent(threadId)}${markRead ? '&readerRole=client' : ''}`,
          { cache: 'no-store' }
        );
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data.messages)) {
          setMessages(data.messages);
        }
        if (markRead) {
          setUnreadCount(0);
        } else if (data.thread && typeof data.thread.unreadForClient === 'number') {
          setUnreadCount(data.thread.unreadForClient);
        }
      } catch {
        // silent poll failure
      }
    },
    [vendorId]
  );

  // Poll messages when open (3s) or unread badge when closed (12s)
  useEffect(() => {
    if (!session?.threadId) return;
    fetchMessages(session.threadId, isOpen);
    const interval = setInterval(
      () => fetchMessages(session.threadId, isOpen),
      isOpen ? 3000 : 12000
    );
    return () => clearInterval(interval);
  }, [session?.threadId, isOpen, fetchMessages]);

  useEffect(() => {
    if (isOpen) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, isOpen]);

  // Cleanup recording on unmount
  useEffect(() => {
    return () => {
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const handleStartChat = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleanName = nameInput.trim();
    if (!cleanName) {
      setErrorMsg('Please enter your name to start chatting.');
      return;
    }
    setErrorMsg('');
    setIsStarting(true);
    try {
      const res = await fetch('/api/catalogue-chat/threads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vendorId,
          source: 'catalogue',
          clientName: cleanName,
          clientPhone: phoneInput.trim() || undefined,
          profileSnapshot: profile,
          triggerWelcome: true,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.thread?.id) {
        setErrorMsg(data?.error || 'Could not start chat. Please try again.');
        return;
      }
      const nextSession: StoredVisitorSession = {
        threadId: data.thread.id,
        name: cleanName,
        phone: phoneInput.trim(),
      };
      setSession(nextSession);
      if (Array.isArray(data.messages)) {
        setMessages(data.messages);
      }
      try {
        localStorage.setItem(getStorageKey(vendorId), JSON.stringify(nextSession));
      } catch {
        // ignore storage errors
      }
    } catch {
      setErrorMsg('Network error. Please check your connection.');
    } finally {
      setIsStarting(false);
    }
  };

  const sendPayload = async (payload: {
    type: 'text' | 'image' | 'voice' | 'profile';
    text?: string;
    mediaDataUrl?: string;
    mediaMime?: string;
    durationSec?: number;
  }) => {
    if (!session?.threadId) return;
    setErrorMsg('');
    setIsSending(true);
    try {
      const res = await fetch('/api/catalogue-chat/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vendorId,
          threadId: session.threadId,
          senderRole: 'client',
          senderName: session.name,
          clientName: session.name,
          clientPhone: session.phone || undefined,
          source: 'catalogue',
          ...payload,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.message) {
        setErrorMsg(data?.error || 'Failed to send message.');
        return;
      }
      setMessages((prev) => {
        const next = [...prev, data.message];
        if (Array.isArray(data.autoReplies) && data.autoReplies.length > 0) {
          next.push(...data.autoReplies);
        }
        return next;
      });
    } catch {
      setErrorMsg('Message could not be sent.');
    } finally {
      setIsSending(false);
    }
  };

  const handleSendText = async (e?: React.FormEvent, preset?: string) => {
    e?.preventDefault();
    const content = (preset ?? textInput).trim();
    if (!content || isSending) return;
    if (!preset) setTextInput('');
    setShowEmojis(false);
    await sendPayload({ type: 'text', text: content });
  };

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid image file.');
      return;
    }
    try {
      setIsSending(true);
      const dataUrl = await compressImageFileToDataUrl(file);
      await sendPayload({ type: 'image', mediaDataUrl: dataUrl, mediaMime: 'image/jpeg' });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Image could not be processed.');
      setIsSending(false);
    }
  };

  const stopRecordingInternal = (cancel: boolean) => {
    cancelRecordingRef.current = cancel;
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
      setIsRecording(false);
    }
  };

  const startVoiceRecording = async () => {
    setErrorMsg('');
    if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorMsg('Voice recording is not supported on this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : '';

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];
      cancelRecordingRef.current = false;
      const startedAt = Date.now();

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        setIsRecording(false);
        const durationSec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
        setRecordSeconds(0);

        if (cancelRecordingRef.current) {
          audioChunksRef.current = [];
          return;
        }
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        audioChunksRef.current = [];
        if (blob.size < 400) return;

        try {
          const dataUrl = await blobToDataUrl(blob);
          await sendPayload({
            type: 'voice',
            mediaDataUrl: dataUrl,
            mediaMime: blob.type || 'audio/webm',
            durationSec,
          });
        } catch (err: any) {
          setErrorMsg(err?.message || 'Could not send voice message.');
        }
      };

      recorder.start();
      setIsRecording(true);
      setRecordSeconds(0);
      recordTimerRef.current = setInterval(() => {
        setRecordSeconds((prev) => {
          if (prev >= 55) {
            stopRecordingInternal(false);
            return prev;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      setErrorMsg('Microphone permission denied. Please allow mic access.');
    }
  };

  const waHref = buildWhatsAppHref(
    profile.whatsapp || profile.phone,
    `Hi ${profile.businessName}, I am messaging from your Live Shop Catalogue.`
  );

  return (
    <>
      {/* Floating Chat Trigger Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => {
            setIsOpen(true);
            setUnreadCount(0);
          }}
          className="fixed bottom-5 right-5 z-[110] h-14 px-5 rounded-full bg-[#25D366] hover:bg-[#1ebd5a] text-slate-950 font-black text-xs uppercase tracking-wide shadow-[0_8px_28px_rgba(37,211,102,0.45)] border-2 border-white flex items-center gap-2 transition-transform hover:scale-105 active:scale-95"
          aria-label="Open Live Chat"
        >
          <MessageCircle className="w-6 h-6 fill-slate-950/10" />
          <span className="hidden sm:inline">Live Chat</span>
          {unreadCount > 0 && (
            <span className="ml-0.5 min-w-[20px] h-5 px-1.5 rounded-full bg-rose-600 text-white text-[10px] font-black flex items-center justify-center">
              {unreadCount}
            </span>
          )}
        </button>
      )}

      {/* WhatsApp-style Live Chat Drawer */}
      {isOpen && (
        <div className="fixed bottom-0 right-0 sm:bottom-5 sm:right-5 z-[120] w-full sm:w-[390px] h-[100dvh] sm:h-[600px] sm:max-h-[85vh] bg-[#efeae2] dark:bg-[#0b141a] sm:rounded-3xl shadow-2xl border-0 sm:border-2 border-slate-900/20 flex flex-col overflow-hidden">
          {/* Header */}
          <div className="bg-[#075e54] dark:bg-[#202c33] text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0 shadow-md">
            <div className="flex items-center gap-2.5 min-w-0">
              {profile.logo ? (
                <img
                  src={profile.logo}
                  alt={profile.businessName}
                  className="h-10 w-10 rounded-full object-cover border-2 border-white/60 bg-white shrink-0"
                />
              ) : (
                <div className="h-10 w-10 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                  <Store className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0 text-left">
                <h3 className="text-sm font-black truncate leading-tight">
                  {profile.businessName}
                </h3>
                <p className="text-[10px] text-emerald-200 flex items-center gap-1 font-semibold">
                  <span className="w-2 h-2 rounded-full bg-[#25D366] inline-block" />
                  Live Chat • Instant Auto-Reply
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {waHref && (
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 px-2.5 rounded-full bg-[#25D366] text-slate-950 text-[10px] font-black uppercase flex items-center gap-1 hover:opacity-90"
                  title="Open in WhatsApp"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span className="hidden xs:inline">WA</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="h-8 w-8 rounded-full hover:bg-white/15 flex items-center justify-center"
                aria-label="Close Chat"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Visitor Setup OR Live Conversation */}
          {!session ? (
            <div className="flex-1 flex flex-col justify-center p-5 overflow-y-auto">
              <form
                onSubmit={handleStartChat}
                className="bg-white dark:bg-[#202c33] rounded-2xl p-5 shadow-md border border-black/10 space-y-4 text-left"
              >
                <div className="space-y-1">
                  <p className="text-base font-black text-slate-900 dark:text-white">
                    Chat Directly with Shop
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Apna naam daaliye aur turant text, photo ya voice message bhejein. Shop ka Profile Card & replies yahan milenge.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                      Your Name *
                    </label>
                    <Input
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      placeholder="e.g. Rahul Sharma"
                      className="mt-1 h-10 rounded-xl"
                      autoFocus
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                      Mobile / WhatsApp Number (optional)
                    </label>
                    <Input
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      placeholder="e.g. 9876543210"
                      inputMode="tel"
                      className="mt-1 h-10 rounded-xl"
                    />
                  </div>
                </div>

                {errorMsg && <p className="text-xs font-bold text-rose-600">{errorMsg}</p>}

                <Button
                  type="submit"
                  disabled={isStarting}
                  className="w-full h-11 rounded-xl bg-[#00a884] hover:bg-[#008f70] text-white font-black uppercase text-xs"
                >
                  {isStarting ? (
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  ) : (
                    <MessageCircle className="w-4 h-4 mr-2" />
                  )}
                  Start Live Chat
                </Button>
              </form>
            </div>
          ) : (
            <>
              {/* Messages Area */}
              <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5">
                {messages.length === 0 ? (
                  <div className="text-center py-8 px-4">
                    <p className="text-xs font-bold bg-white/85 dark:bg-[#202c33] inline-block px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 shadow-sm">
                      Say hello to start chatting with {profile.businessName}!
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => (
                    <ChatMessageBubble
                      key={msg.id}
                      message={msg}
                      viewerRole="client"
                      onImageClick={(url, caption) => setLightboxImage({ url, caption })}
                    />
                  ))
                )}
                <div ref={bottomRef} />
              </div>

              {/* Quick Prompts Bar */}
              <div className="px-2.5 py-1.5 bg-[#f0f2f5]/95 dark:bg-[#111b21] border-t border-black/5 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                {QUICK_VISITOR_PROMPTS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => handleSendText(undefined, chip)}
                    disabled={isSending}
                    className="whitespace-nowrap px-2.5 py-1 rounded-full bg-white dark:bg-[#202c33] text-[11px] font-bold text-slate-700 dark:text-slate-200 border border-slate-300/80 dark:border-white/10 hover:bg-emerald-50 hover:border-emerald-400 shrink-0 transition"
                  >
                    {chip}
                  </button>
                ))}
              </div>

              {/* Emoji Picker */}
              {showEmojis && (
                <div className="px-3 py-2 bg-white dark:bg-[#202c33] border-t border-black/10 grid grid-cols-8 gap-1 shrink-0">
                  {WHATSAPP_QUICK_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setTextInput((prev) => `${prev}${em}`)}
                      className="h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-lg flex items-center justify-center"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              )}

              {errorMsg && (
                <div className="px-3 py-1.5 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-200 text-[11px] font-bold flex items-center justify-between shrink-0">
                  <span className="truncate">{errorMsg}</span>
                  <button type="button" onClick={() => setErrorMsg('')}>
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Composer */}
              <div className="px-2.5 py-2 bg-[#f0f2f5] dark:bg-[#202c33] border-t border-black/10 shrink-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImagePick}
                  className="hidden"
                />

                {isRecording ? (
                  <div className="flex items-center gap-2 bg-white dark:bg-[#2a3942] rounded-full px-3 h-11 shadow-sm">
                    <button
                      type="button"
                      onClick={() => stopRecordingInternal(true)}
                      className="h-8 w-8 rounded-full text-rose-600 hover:bg-rose-50 flex items-center justify-center"
                      title="Cancel recording"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <div className="flex-1 flex items-center gap-2 text-xs font-black text-rose-600">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-pulse" />
                      <span>Recording {formatDurationSec(recordSeconds)}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => stopRecordingInternal(false)}
                      className="h-9 px-3 rounded-full bg-[#00a884] text-white text-xs font-black flex items-center gap-1"
                    >
                      <Square className="w-3.5 h-3.5 fill-white" /> Send
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSendText} className="flex items-center gap-1.5">
                    <div className="flex-1 flex items-center bg-white dark:bg-[#2a3942] rounded-full px-2 h-11 shadow-sm border border-black/5">
                      <button
                        type="button"
                        onClick={() => setShowEmojis((prev) => !prev)}
                        className="h-8 w-8 rounded-full text-slate-500 hover:text-emerald-600 flex items-center justify-center shrink-0"
                        title="Emoji"
                      >
                        <Smile className="w-5 h-5" />
                      </button>
                      <input
                        type="text"
                        value={textInput}
                        onChange={(e) => setTextInput(e.target.value)}
                        placeholder="Type a message..."
                        className="flex-1 bg-transparent border-0 outline-none text-sm px-1.5 text-slate-900 dark:text-white placeholder:text-slate-400 min-w-0"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isSending}
                        className="h-8 w-8 rounded-full text-slate-500 hover:text-emerald-600 flex items-center justify-center shrink-0"
                        title="Send Photo"
                      >
                        <Camera className="w-5 h-5" />
                      </button>
                    </div>

                    {textInput.trim() ? (
                      <button
                        type="submit"
                        disabled={isSending}
                        className="h-11 w-11 rounded-full bg-[#00a884] hover:bg-[#008f70] text-white flex items-center justify-center shadow-md shrink-0 disabled:opacity-60"
                        aria-label="Send message"
                      >
                        {isSending ? (
                          <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                          <Send className="w-5 h-5" />
                        )}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={startVoiceRecording}
                        disabled={isSending}
                        className="h-11 w-11 rounded-full bg-[#00a884] hover:bg-[#008f70] text-white flex items-center justify-center shadow-md shrink-0 disabled:opacity-60"
                        aria-label="Record voice message"
                        title="Record voice message"
                      >
                        <Mic className="w-5 h-5" />
                      </button>
                    )}
                  </form>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* Image Lightbox */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-[150] bg-black/90 flex flex-col items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            className="absolute top-4 right-4 h-10 w-10 rounded-full bg-white/15 text-white flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxImage.url}
            alt={lightboxImage.caption || 'Shared photo'}
            className="max-h-[82vh] max-w-[92vw] object-contain rounded-xl"
            onClick={(e) => e.stopPropagation()}
          />
          {lightboxImage.caption && (
            <p className="text-white text-sm mt-3 max-w-lg text-center">{lightboxImage.caption}</p>
          )}
        </div>
      )}
    </>
  );
}
