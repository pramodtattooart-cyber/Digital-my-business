'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Camera,
  ChevronLeft,
  ExternalLink,
  Loader2,
  MessageCircle,
  MessageSquare,
  Mic,
  Phone,
  Plus,
  Search,
  Send,
  Settings2,
  Smile,
  Square,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription as UIDialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { useAppState } from '@/context/app-state-provider';
import { useCollection, useFirebase, useMemoFirebase, useUser } from '@/firebase';
import {
  addDoc,
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  DEFAULT_AUTO_REPLIES,
  WHATSAPP_QUICK_EMOJIS,
  blobToDataUrl,
  buildWhatsAppHref,
  compressImageFileToDataUrl,
  formatChatTime,
  formatDurationSec,
  type ChatAutoReplyRule,
  type ChatBusinessProfileSnapshot,
  type ChatMessage,
  type ChatThread,
} from '@/lib/catalogue-chat-types';
import { resolveVendorCatalogueUrls, slugifyVendorSubdomain } from '@/lib/catalogue-sharing';
import { ChatMessageBubble } from '@/components/chat/chat-message-bubble';

interface UnifiedChatItem {
  key: string;
  id: string;
  kind: 'catalogue' | 'firestore';
  vendorId: string;
  source: 'catalogue' | 'contact' | 'direct' | 'firestore';
  name: string;
  phone?: string;
  avatar?: string;
  lastMessageText: string;
  lastMessageAt: string;
  unreadCount: number;
}

const AUTOMATION_LOCAL_KEY = 'dmb_chat_automation_v1';

export default function ChatPage() {
  const { firestore, areServicesAvailable } = useFirebase();
  const { user } = useUser();
  const { toast } = useToast();
  const { setHomeScreen, contacts, businessDetails } = useAppState();

  const [mounted, setMounted] = useState(false);
  const [runtimeOrigin, setRuntimeOrigin] = useState('');
  const [selectedChat, setSelectedChat] = useState<UnifiedChatItem | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<'all' | 'catalogue' | 'unread'>('all');
  const [messageInput, setMessageInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isNewChatDialogOpen, setIsNewChatDialogOpen] = useState(false);
  const [isAutomationOpen, setIsAutomationOpen] = useState(false);
  const [showEmojis, setShowEmojis] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; caption?: string } | null>(null);

  // Live Catalogue Chat Threads & Messages
  const [catalogueThreads, setCatalogueThreads] = useState<ChatThread[]>([]);
  const [catalogueMessages, setCatalogueMessages] = useState<ChatMessage[]>([]);
  const [isLoadingCatalogueThreads, setIsLoadingCatalogueThreads] = useState(false);

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const cancelRecordingRef = useRef(false);

  // Automation config state
  const [isWelcomeActive, setIsWelcomeActive] = useState(true);
  const [welcomeMessage, setWelcomeMessage] = useState(
    'Namaste! Hamare Live Shop mein aapka swagat hai. Aap yahan direct message, photo, ya voice note bhej sakte hain. Hum turant reply karenge!'
  );
  const [autoSendProfileOnWelcome, setAutoSendProfileOnWelcome] = useState(true);
  const [autoReplies, setAutoReplies] = useState<ChatAutoReplyRule[]>(DEFAULT_AUTO_REPLIES);
  const [isSavingAutomation, setIsSavingAutomation] = useState(false);
  const [newRuleKeyword, setNewRuleKeyword] = useState('');
  const [newRuleReply, setNewRuleReply] = useState('');
  const [newRuleSendProfile, setNewRuleSendProfile] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
    if (typeof window !== 'undefined') {
      setRuntimeOrigin(window.location.origin);
    }
  }, []);

  // Resolve primary vendor ID + aliases so catalogue chats match regardless of slug/uid
  const primaryVendorId = useMemo(() => {
    const bd: any = businessDetails || {};
    return String(user?.uid || bd.vendorId || 'demo-vendor').trim();
  }, [user?.uid, businessDetails]);

  const vendorIdAliases = useMemo(() => {
    const bd: any = businessDetails || {};
    const slug = slugifyVendorSubdomain(bd.name || bd.businessName, primaryVendorId);
    const list = [
      primaryVendorId,
      String(bd.vendorId || '').trim(),
      String(bd.verifiedSubdomain || '').trim(),
      String(slug || '').trim(),
    ].filter((id) => /^[a-zA-Z0-9_.\-]{2,128}$/.test(id));
    return Array.from(new Set(list));
  }, [primaryVendorId, businessDetails]);

  // Build live Business Profile Card snapshot from vendor settings
  const businessProfileSnapshot = useMemo<ChatBusinessProfileSnapshot>(() => {
    const bd: any = businessDetails || {};
    const name = String(bd.name || bd.businessName || 'My Live Shop').trim();
    const urls = resolveVendorCatalogueUrls({ ...bd, name }, primaryVendorId, runtimeOrigin);
    const phone = String(bd.phone || bd.publicPhone || bd.whatsappNumber || '').trim() || undefined;
    const whatsapp =
      String(bd.whatsapp || bd.whatsappNumber || bd.phone || bd.publicPhone || '').trim() ||
      undefined;

    return {
      vendorId: primaryVendorId,
      businessName: name,
      tagline: String(bd.tagline || '').trim() || undefined,
      category: String(bd.category || bd.businessType || '').trim() || undefined,
      logo: String(bd.logo || '').trim() || undefined,
      banner: String(bd.banner || bd.banners?.[0] || '').trim() || undefined,
      phone,
      whatsapp,
      city: String(bd.city || '').trim() || undefined,
      address: String(bd.address || '').trim() || undefined,
      rating: typeof bd.googleRating === 'number' ? bd.googleRating : null,
      reviewCount: typeof bd.googleReviewCount === 'number' ? bd.googleReviewCount : undefined,
      catalogueUrl: urls.catalogueUrl || undefined,
    };
  }, [businessDetails, primaryVendorId, runtimeOrigin]);

  // Load automation config from Firestore + API + localStorage
  useEffect(() => {
    if (!mounted) return;
    let unsub: (() => void) | undefined;

    try {
      const localRaw = localStorage.getItem(`${AUTOMATION_LOCAL_KEY}_${primaryVendorId}`);
      if (localRaw) {
        const parsed = JSON.parse(localRaw);
        if (typeof parsed.isWelcomeActive === 'boolean') setIsWelcomeActive(parsed.isWelcomeActive);
        if (typeof parsed.welcomeMessage === 'string') setWelcomeMessage(parsed.welcomeMessage);
        if (typeof parsed.autoSendProfileOnWelcome === 'boolean') {
          setAutoSendProfileOnWelcome(parsed.autoSendProfileOnWelcome);
        }
        if (Array.isArray(parsed.autoReplies)) setAutoReplies(parsed.autoReplies);
      }
    } catch {
      // ignore storage errors
    }

    fetch(`/api/catalogue-chat/config?vendorId=${encodeURIComponent(primaryVendorId)}`, {
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const cfg = data?.config;
        if (!cfg) return;
        if (typeof cfg.isWelcomeActive === 'boolean') setIsWelcomeActive(cfg.isWelcomeActive);
        if (typeof cfg.welcomeMessage === 'string') setWelcomeMessage(cfg.welcomeMessage);
        if (typeof cfg.autoSendProfileOnWelcome === 'boolean') {
          setAutoSendProfileOnWelcome(cfg.autoSendProfileOnWelcome);
        }
        if (Array.isArray(cfg.autoReplies) && cfg.autoReplies.length > 0) {
          setAutoReplies(cfg.autoReplies);
        }
      })
      .catch(() => {});

    if (user && firestore && areServicesAvailable) {
      const configDocRef = doc(firestore, 'users', user.uid, 'config', 'chat_automation');
      unsub = onSnapshot(
        configDocRef,
        (snap) => {
          if (snap.exists()) {
            const data = snap.data();
            if (typeof data.isWelcomeActive === 'boolean') setIsWelcomeActive(data.isWelcomeActive);
            if (typeof data.welcomeMessage === 'string') setWelcomeMessage(data.welcomeMessage);
            if (typeof data.autoSendProfileOnWelcome === 'boolean') {
              setAutoSendProfileOnWelcome(data.autoSendProfileOnWelcome);
            }
            if (Array.isArray(data.autoReplies)) {
              setAutoReplies(
                data.autoReplies.map((r: any, idx: number) => ({
                  id: String(r?.id || `rule_${idx}`),
                  keyword: String(r?.keyword || ''),
                  reply: String(r?.reply || ''),
                  active: typeof r?.active === 'boolean' ? r.active : true,
                  sendProfileCard: Boolean(r?.sendProfileCard),
                  imageUrl: r?.imageUrl ? String(r.imageUrl) : undefined,
                }))
              );
            }
          }
        },
        () => {}
      );
    }

    return () => unsub?.();
  }, [mounted, primaryVendorId, user, firestore, areServicesAvailable]);

  // Keep server automation config synced with latest business profile snapshot silently on mount
  useEffect(() => {
    if (!mounted || !primaryVendorId || !businessProfileSnapshot.businessName) return;
    const timer = setTimeout(() => {
      fetch('/api/catalogue-chat/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vendorId: primaryVendorId,
          aliasVendorIds: vendorIdAliases,
          profileSnapshot: businessProfileSnapshot,
        }),
      }).catch(() => {});
    }, 800);
    return () => clearTimeout(timer);
  }, [mounted, primaryVendorId, vendorIdAliases, businessProfileSnapshot]);

  // Poll Live Catalogue Threads
  const fetchCatalogueThreads = useCallback(
    async (showSpinner = false) => {
      if (vendorIdAliases.length === 0) return;
      if (showSpinner) setIsLoadingCatalogueThreads(true);
      try {
        const res = await fetch(
          `/api/catalogue-chat/threads?vendorId=${encodeURIComponent(primaryVendorId)}&vendorIds=${encodeURIComponent(vendorIdAliases.join(','))}`,
          { cache: 'no-store' }
        );
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data.threads)) {
          setCatalogueThreads(data.threads);
        }
      } catch {
        // silent poll failure
      } finally {
        if (showSpinner) setIsLoadingCatalogueThreads(false);
      }
    },
    [primaryVendorId, vendorIdAliases]
  );

  useEffect(() => {
    if (!mounted) return;
    fetchCatalogueThreads(true);
    const interval = setInterval(() => fetchCatalogueThreads(false), 3500);
    return () => clearInterval(interval);
  }, [mounted, fetchCatalogueThreads]);

  // Poll selected Catalogue thread messages
  const fetchSelectedCatalogueMessages = useCallback(async () => {
    if (!selectedChat || selectedChat.kind !== 'catalogue') return;
    try {
      const res = await fetch(
        `/api/catalogue-chat/messages?vendorId=${encodeURIComponent(selectedChat.vendorId)}&threadId=${encodeURIComponent(selectedChat.id)}&readerRole=vendor`,
        { cache: 'no-store' }
      );
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.messages)) {
        setCatalogueMessages(data.messages);
      }
      // Locally clear unread badge immediately
      setCatalogueThreads((prev) =>
        prev.map((t) =>
          t.id === selectedChat.id && t.vendorId === selectedChat.vendorId
            ? { ...t, unreadForVendor: 0 }
            : t
        )
      );
    } catch {
      // ignore poll failure
    }
  }, [selectedChat]);

  useEffect(() => {
    if (!selectedChat || selectedChat.kind !== 'catalogue') {
      setCatalogueMessages([]);
      return;
    }
    fetchSelectedCatalogueMessages();
    const interval = setInterval(fetchSelectedCatalogueMessages, 2500);
    return () => clearInterval(interval);
  }, [selectedChat, fetchSelectedCatalogueMessages]);

  // Existing Firestore Chats Listener (kept intact!)
  const chatsQuery = useMemoFirebase(() => {
    if (!firestore || !user || !areServicesAvailable) return null;
    return query(
      collection(firestore, 'chats'),
      where('participants', 'array-contains', user.uid),
      orderBy('updatedAt', 'desc')
    );
  }, [firestore, user?.uid, areServicesAvailable]);

  const { data: rawFirestoreChats } = useCollection<any>(chatsQuery);

  const firestoreMessagesQuery = useMemoFirebase(() => {
    if (!firestore || !selectedChat || selectedChat.kind !== 'firestore' || !areServicesAvailable) {
      return null;
    }
    return query(
      collection(firestore, 'chats', selectedChat.id, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(120)
    );
  }, [firestore, selectedChat?.id, selectedChat?.kind, areServicesAvailable]);

  const { data: dbFirestoreMessages } = useCollection<any>(firestoreMessagesQuery);

  // Merge Catalogue + Firestore Threads into one clean sorted list
  const unifiedChats = useMemo<UnifiedChatItem[]>(() => {
    const mappedCatalogue: UnifiedChatItem[] = catalogueThreads.map((t) => ({
      key: `cat::${t.vendorId}::${t.id}`,
      id: t.id,
      kind: 'catalogue',
      vendorId: t.vendorId,
      source: t.source || 'catalogue',
      name: t.clientName || 'Catalogue Visitor',
      phone: t.clientPhone,
      avatar: t.clientAvatar,
      lastMessageText: t.lastMessageText || 'New chat started',
      lastMessageAt: t.lastMessageAt || t.updatedAt,
      unreadCount: t.unreadForVendor || 0,
    }));

    const mappedFirestore: UnifiedChatItem[] = (rawFirestoreChats || []).map((chat: any) => {
      const participants = chat.participants || [];
      const otherId = participants.find((p: string) => p !== user?.uid) || 'Contact';
      const contact = contacts?.find((c: any) => c.id === otherId);
      const ts = chat.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString();
      return {
        key: `fs::${chat.id}`,
        id: chat.id,
        kind: 'firestore',
        vendorId: primaryVendorId,
        source: 'firestore',
        name: contact?.name || `Contact #${String(otherId).slice(-4).toUpperCase()}`,
        phone: contact?.phone1 || undefined,
        avatar: contact?.photo || undefined,
        lastMessageText: chat.lastMessage?.text || 'Direct conversation',
        lastMessageAt: ts,
        unreadCount: 0,
      };
    });

    return [...mappedCatalogue, ...mappedFirestore].sort((a, b) =>
      a.lastMessageAt < b.lastMessageAt ? 1 : -1
    );
  }, [catalogueThreads, rawFirestoreChats, contacts, user?.uid, primaryVendorId]);

  const filteredChats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return unifiedChats.filter((item) => {
      if (filterTab === 'catalogue' && item.source !== 'catalogue') return false;
      if (filterTab === 'unread' && item.unreadCount <= 0) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.phone || '').toLowerCase().includes(q) ||
        item.lastMessageText.toLowerCase().includes(q)
      );
    });
  }, [unifiedChats, searchQuery, filterTab]);

  const totalUnread = useMemo(
    () => unifiedChats.reduce((sum, c) => sum + (c.unreadCount || 0), 0),
    [unifiedChats]
  );

  // Convert active messages to unified ChatMessage[] format
  const activeMessages = useMemo<ChatMessage[]>(() => {
    if (!selectedChat) return [];
    if (selectedChat.kind === 'catalogue') return catalogueMessages;

    return (dbFirestoreMessages || []).map((msg: any) => {
      const isMe = msg.senderId === user?.uid;
      const createdIso =
        msg.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString();
      return {
        id: String(msg.id),
        threadId: selectedChat.id,
        senderRole: isMe ? 'vendor' : 'client',
        senderName: isMe ? businessProfileSnapshot.businessName : selectedChat.name,
        type:
          msg.type === 'image' || msg.type === 'voice' || msg.type === 'profile'
            ? msg.type
            : 'text',
        text: msg.text,
        mediaDataUrl: msg.mediaDataUrl,
        durationSec: msg.durationSec,
        profileCard: msg.profileCard,
        status: msg.status || 'sent',
        createdAt: createdIso,
      } satisfies ChatMessage;
    });
  }, [selectedChat, catalogueMessages, dbFirestoreMessages, user?.uid, businessProfileSnapshot.businessName]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeMessages.length, selectedChat?.key]);

  // Cleanup mic on unmount
  useEffect(() => {
    return () => {
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const sendRichMessage = async (payload: {
    type: 'text' | 'image' | 'voice' | 'profile';
    text?: string;
    mediaDataUrl?: string;
    mediaMime?: string;
    durationSec?: number;
    profileCard?: ChatBusinessProfileSnapshot;
  }) => {
    if (!selectedChat) return;
    setIsSending(true);
    try {
      if (selectedChat.kind === 'catalogue') {
        const res = await fetch('/api/catalogue-chat/messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            vendorId: selectedChat.vendorId,
            threadId: selectedChat.id,
            senderRole: 'vendor',
            senderName: businessProfileSnapshot.businessName,
            ...payload,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data?.message) {
          toast({
            variant: 'destructive',
            title: data?.error || 'Message send nahi hua.',
          });
          return;
        }
        setCatalogueMessages((prev) => [...prev, data.message]);
        if (data.thread) {
          setCatalogueThreads((prev) =>
            prev.map((t) => (t.id === data.thread.id ? data.thread : t))
          );
        }
      } else if (firestore && user) {
        const chatRef = doc(firestore, 'chats', selectedChat.id);
        const messagesRef = collection(chatRef, 'messages');
        const preview =
          payload.type === 'image'
            ? payload.text
              ? `📷 ${payload.text}`
              : '📷 Photo'
            : payload.type === 'voice'
              ? '🎤 Voice message'
              : payload.type === 'profile'
                ? `🏪 ${payload.profileCard?.businessName || 'Business Profile'}`
                : payload.text || '';

        await addDoc(messagesRef, {
          senderId: user.uid,
          type: payload.type,
          text: payload.text || '',
          mediaDataUrl: payload.mediaDataUrl || null,
          durationSec: payload.durationSec || null,
          profileCard: payload.profileCard || null,
          status: 'sent',
          createdAt: serverTimestamp(),
        });

        await updateDoc(chatRef, {
          updatedAt: serverTimestamp(),
          lastMessage: { text: preview, senderId: user.uid, timestamp: serverTimestamp() },
        });
      }
    } catch (err) {
      console.error('Send message error:', err);
      toast({ variant: 'destructive', title: 'Message bhejne mein error aaya.' });
    } finally {
      setIsSending(false);
    }
  };

  const handleSendText = async (e?: React.FormEvent, presetText?: string) => {
    e?.preventDefault();
    const text = (presetText ?? messageInput).trim();
    if (!text || !selectedChat || isSending) return;
    if (!presetText) setMessageInput('');
    setShowEmojis(false);
    await sendRichMessage({ type: 'text', text });
  };

  const handleSendProfileCard = async () => {
    if (!selectedChat || isSending) return;
    await sendRichMessage({
      type: 'profile',
      text: 'Business Profile & Live Catalogue',
      profileCard: businessProfileSnapshot,
    });
    toast({ title: 'Business Profile Card Sent ✓' });
  };

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selectedChat) return;
    if (!file.type.startsWith('image/')) {
      toast({ variant: 'destructive', title: 'Sirf image file select karein.' });
      return;
    }
    try {
      setIsSending(true);
      const dataUrl = await compressImageFileToDataUrl(file);
      await sendRichMessage({ type: 'image', mediaDataUrl: dataUrl, mediaMime: 'image/jpeg' });
    } catch (err: any) {
      toast({ variant: 'destructive', title: err?.message || 'Image upload failed.' });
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
    if (
      typeof window === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      toast({ variant: 'destructive', title: 'Voice recording is not supported in this browser.' });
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
          await sendRichMessage({
            type: 'voice',
            mediaDataUrl: dataUrl,
            mediaMime: blob.type || 'audio/webm',
            durationSec,
          });
        } catch (err: any) {
          toast({ variant: 'destructive', title: err?.message || 'Voice note send failed.' });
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
      toast({ variant: 'destructive', title: 'Microphone permission denied.' });
    }
  };

  const handleStartContactChat = async (contact: any) => {
    try {
      const safeContactId = `contact_${String(contact.id || Date.now()).replace(/[^a-zA-Z0-9_.\-]/g, '_')}`;
      const res = await fetch('/api/catalogue-chat/threads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vendorId: primaryVendorId,
          threadId: safeContactId,
          source: 'contact',
          clientName: contact.name || 'Client',
          clientPhone: contact.phone1 || undefined,
          clientAvatar: contact.photo || undefined,
          profileSnapshot: businessProfileSnapshot,
          triggerWelcome: false,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.thread) {
        toast({ variant: 'destructive', title: 'Chat start nahi ho paya.' });
        return;
      }
      setCatalogueThreads((prev) => {
        const rest = prev.filter((t) => t.id !== data.thread.id);
        return [data.thread, ...rest];
      });
      setSelectedChat({
        key: `cat::${data.thread.vendorId}::${data.thread.id}`,
        id: data.thread.id,
        kind: 'catalogue',
        vendorId: data.thread.vendorId,
        source: 'contact',
        name: data.thread.clientName,
        phone: data.thread.clientPhone,
        avatar: data.thread.clientAvatar,
        lastMessageText: data.thread.lastMessageText || 'Chat started',
        lastMessageAt: data.thread.lastMessageAt || data.thread.updatedAt,
        unreadCount: 0,
      });
      setIsNewChatDialogOpen(false);
      toast({ title: `Chat opened with ${contact.name} ✓` });
    } catch {
      toast({ variant: 'destructive', title: 'Unable to open chat.' });
    }
  };

  const handleDeleteThread = async () => {
    if (!selectedChat || selectedChat.kind !== 'catalogue') return;
    try {
      const res = await fetch(
        `/api/catalogue-chat/threads?vendorId=${encodeURIComponent(selectedChat.vendorId)}&threadId=${encodeURIComponent(selectedChat.id)}`,
        { method: 'DELETE' }
      );
      if (res.ok) {
        setCatalogueThreads((prev) =>
          prev.filter((t) => !(t.id === selectedChat.id && t.vendorId === selectedChat.vendorId))
        );
        setSelectedChat(null);
        toast({ title: 'Conversation deleted' });
      }
    } catch {
      toast({ variant: 'destructive', title: 'Could not delete conversation.' });
    }
  };

  const handleAddAutoRule = () => {
    const kw = newRuleKeyword.trim();
    const rep = newRuleReply.trim();
    if (!kw || (!rep && !newRuleSendProfile)) {
      toast({ variant: 'destructive', title: 'Keyword aur reply text zaroor daalein.' });
      return;
    }
    setAutoReplies((prev) => [
      ...prev,
      {
        id: `rule_${Date.now()}`,
        keyword: kw,
        reply: rep,
        active: true,
        sendProfileCard: newRuleSendProfile,
      },
    ]);
    setNewRuleKeyword('');
    setNewRuleReply('');
    setNewRuleSendProfile(false);
  };

  const handleSaveAutomation = async () => {
    setIsSavingAutomation(true);
    const payload = {
      vendorId: primaryVendorId,
      aliasVendorIds: vendorIdAliases,
      isWelcomeActive,
      welcomeMessage,
      autoSendProfileOnWelcome,
      autoReplies,
      profileSnapshot: businessProfileSnapshot,
    };

    try {
      try {
        localStorage.setItem(`${AUTOMATION_LOCAL_KEY}_${primaryVendorId}`, JSON.stringify(payload));
      } catch {
        // ignore storage errors
      }

      const res = await fetch('/api/catalogue-chat/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (user && firestore && areServicesAvailable) {
        await setDoc(
          doc(firestore, 'users', user.uid, 'config', 'chat_automation'),
          {
            isWelcomeActive,
            welcomeMessage,
            autoSendProfileOnWelcome,
            autoReplies,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }

      if (res.ok) {
        toast({ title: 'Auto-Reply & Welcome Settings Saved ✓' });
        setIsAutomationOpen(false);
      } else {
        toast({ variant: 'destructive', title: 'Settings save nahi ho paayi.' });
      }
    } catch {
      toast({ variant: 'destructive', title: 'Error saving automation settings.' });
    } finally {
      setIsSavingAutomation(false);
    }
  };

  if (!mounted) return null;

  const selectedWaHref = buildWhatsAppHref(
    selectedChat?.phone,
    `Hi ${selectedChat?.name || ''}, replying from ${businessProfileSnapshot.businessName}.`
  );

  return (
    <div className="h-full bg-slate-50 dark:bg-[#0b141a] flex flex-col overflow-hidden font-sans">
      {/* Top Bar */}
      <div className="bg-[#075e54] dark:bg-[#1f2c34] text-white border-b-[3px] border-black px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2 shrink-0 z-50">
        <div className="flex items-center gap-2.5 min-w-0">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setHomeScreen('Home')}
            className="h-9 w-9 rounded-xl bg-white/15 hover:bg-white/25 text-white shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </Button>
          <div className="text-left min-w-0">
            <h2 className="text-sm sm:text-base font-black tracking-tight leading-none flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-[#25D366] shrink-0" />
              <span className="truncate">Live WhatsApp Chat</span>
            </h2>
            <p className="text-[10px] text-emerald-100/90 font-semibold mt-0.5 truncate">
              Catalogue Clients • Auto-Reply • Photo • Voice • Profile Card
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button"
            size="sm"
            onClick={() => setIsAutomationOpen(true)}
            className="h-9 px-3 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] text-slate-950 font-black text-[11px] uppercase border-2 border-black shadow-sm"
          >
            <Bot className="w-4 h-4 sm:mr-1.5" />
            <span className="hidden sm:inline">Auto-Reply</span>
          </Button>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden w-full relative">
        {/* Sidebar: Inbox */}
        <aside
          className={cn(
            'w-full md:w-[300px] lg:w-[360px] bg-white dark:bg-[#111b21] border-r-[3px] border-black flex flex-col z-30',
            selectedChat && 'hidden md:flex'
          )}
        >
          <div className="p-3 border-b border-slate-200 dark:border-white/10 space-y-2.5 bg-[#f0f2f5] dark:bg-[#202c33]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-black uppercase tracking-tight">Chats</h2>
                {totalUnread > 0 && (
                  <Badge className="bg-[#25D366] text-slate-950 border-none text-[10px] font-black h-5 px-2">
                    {totalUnread} new
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  size="icon"
                  variant="outline"
                  onClick={() => setIsAutomationOpen(true)}
                  className="h-8 w-8 rounded-xl border-slate-300 dark:border-white/15"
                  title="Auto-Reply & Welcome Settings"
                >
                  <Settings2 className="w-4 h-4" />
                </Button>
                <Button
                  size="icon"
                  onClick={() => setIsNewChatDialogOpen(true)}
                  className="bg-[#00a884] hover:bg-[#008f70] text-white rounded-xl h-8 w-8 shadow-sm"
                  title="New Chat"
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <Input
                placeholder="Search client name, number, message..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-9 bg-white dark:bg-[#111b21] border-slate-300 dark:border-white/10 pl-9 rounded-xl text-xs"
              />
            </div>

            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `All (${unifiedChats.length})` },
                  {
                    id: 'catalogue',
                    label: `Catalogue (${unifiedChats.filter((c) => c.source === 'catalogue').length})`,
                  },
                  { id: 'unread', label: `Unread (${totalUnread})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterTab(tab.id)}
                  className={cn(
                    'px-2.5 py-1 rounded-full text-[11px] font-bold transition',
                    filterTab === tab.id
                      ? 'bg-[#00a884] text-white'
                      : 'bg-white dark:bg-[#111b21] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10 hover:bg-emerald-50'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <ScrollArea className="flex-1">
            {isLoadingCatalogueThreads && filteredChats.length === 0 ? (
              <div className="p-8 text-center text-slate-400 flex flex-col items-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span className="text-xs font-semibold">Loading live chats...</span>
              </div>
            ) : filteredChats.length === 0 ? (
              <div className="p-6 text-center space-y-2.5">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                  <MessageSquare className="w-6 h-6" />
                </div>
                <p className="text-xs font-black text-slate-700 dark:text-slate-200">
                  Abhi koi chat nahi hai
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Jab koi client aapke <strong>Live Catalogue</strong> se chat karega, to woh turant yahan dikhega.
                </p>
                <Button
                  size="sm"
                  onClick={() => setIsNewChatDialogOpen(true)}
                  className="rounded-xl bg-[#00a884] hover:bg-[#008f70] text-white text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5 mr-1" /> Start New Chat
                </Button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-white/5">
                {filteredChats.map((chat) => {
                  const active = selectedChat?.key === chat.key;
                  return (
                    <button
                      type="button"
                      key={chat.key}
                      onClick={() => setSelectedChat(chat)}
                      className={cn(
                        'w-full flex items-center gap-3 p-3 text-left transition',
                        active
                          ? 'bg-emerald-50 dark:bg-[#2a3942]'
                          : 'hover:bg-slate-50 dark:hover:bg-[#202c33]'
                      )}
                    >
                      <Avatar className="h-11 w-11 border border-slate-200 dark:border-white/15 shrink-0">
                        <AvatarImage src={chat.avatar} />
                        <AvatarFallback className="bg-emerald-600 text-white font-black">
                          {chat.name?.[0]?.toUpperCase() || 'C'}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[13px] truncate text-slate-900 dark:text-white">
                            {chat.name}
                          </span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
                            {formatChatTime(chat.lastMessageAt)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-0.5">
                          <p className="text-[11px] text-slate-500 dark:text-slate-300 truncate">
                            {chat.lastMessageText}
                          </p>
                          <div className="flex items-center gap-1 shrink-0">
                            {chat.source === 'catalogue' && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 text-[8px] font-black uppercase">
                                Catalogue
                              </span>
                            )}
                            {chat.unreadCount > 0 && (
                              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#25D366] text-slate-950 text-[10px] font-black flex items-center justify-center">
                                {chat.unreadCount}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </ScrollArea>
        </aside>

        {/* Main Chat Thread Pane (WhatsApp-style) */}
        <main
          className={cn(
            'flex-1 flex flex-col bg-[#efeae2] dark:bg-[#0b141a] relative h-full min-w-0',
            !selectedChat && 'hidden md:flex items-center justify-center'
          )}
        >
          {selectedChat ? (
            <>
              {/* Conversation Header */}
              <header className="h-16 bg-[#f0f2f5] dark:bg-[#202c33] border-b border-slate-300/80 dark:border-white/10 flex items-center justify-between px-3 sm:px-5 gap-2 z-40 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setSelectedChat(null)}
                    className="md:hidden rounded-full h-9 w-9 shrink-0"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </Button>
                  <Avatar className="h-10 w-10 border border-black/15 shrink-0">
                    <AvatarImage src={selectedChat.avatar} />
                    <AvatarFallback className="bg-emerald-600 text-white font-black">
                      {selectedChat.name?.[0]?.toUpperCase() || 'C'}
                    </AvatarFallback>
                  </Avatar>
                  <div className="text-left min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h2 className="text-sm font-black truncate text-slate-900 dark:text-white">
                        {selectedChat.name}
                      </h2>
                      {selectedChat.source === 'catalogue' && (
                        <Badge className="bg-emerald-600 text-white border-none text-[8px] font-black h-4 px-1.5 uppercase shrink-0">
                          Live Catalogue
                        </Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-300 truncate">
                      {selectedChat.phone || 'Live Store Visitor'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleSendProfileCard}
                    disabled={isSending}
                    className="h-9 px-2.5 rounded-xl bg-white dark:bg-[#111b21] border-slate-300 dark:border-white/15 text-[11px] font-bold"
                    title="Send Business Profile & Catalogue Card"
                  >
                    <Store className="w-4 h-4 text-emerald-600 sm:mr-1.5" />
                    <span className="hidden lg:inline">Send Profile</span>
                  </Button>
                  {selectedChat.phone && (
                    <a
                      href={`tel:${selectedChat.phone.replace(/[^0-9+]/g, '')}`}
                      className="h-9 w-9 rounded-xl bg-sky-600 hover:bg-sky-700 text-white flex items-center justify-center"
                      title="Call Client"
                    >
                      <Phone className="w-4 h-4" />
                    </a>
                  )}
                  {selectedWaHref && (
                    <a
                      href={selectedWaHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-9 w-9 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] text-slate-950 flex items-center justify-center"
                      title="Continue on WhatsApp"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </a>
                  )}
                  {selectedChat.kind === 'catalogue' && (
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={handleDeleteThread}
                      className="h-9 w-9 rounded-xl text-rose-600 hover:bg-rose-100/70"
                      title="Delete Chat"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              </header>

              {/* Messages Feed */}
              <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 space-y-2.5">
                {activeMessages.length === 0 ? (
                  <div className="h-full flex items-center justify-center p-6 text-center">
                    <div className="bg-white/90 dark:bg-[#202c33] rounded-2xl p-5 shadow-sm border border-black/5 max-w-sm space-y-2">
                      <p className="text-sm font-black text-slate-800 dark:text-white">
                        Chat ready with {selectedChat.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-300">
                        Niche se text, photo, voice message, ya 1-click Business Profile Card bhejein.
                      </p>
                    </div>
                  </div>
                ) : (
                  activeMessages.map((msg) => (
                    <ChatMessageBubble
                      key={msg.id}
                      message={msg}
                      viewerRole="vendor"
                      onImageClick={(url, caption) => setLightboxImage({ url, caption })}
                    />
                  ))
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Quick Send Chips */}
              <div className="px-3 py-1.5 bg-[#f0f2f5]/90 dark:bg-[#111b21] border-t border-black/5 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                <button
                  type="button"
                  onClick={handleSendProfileCard}
                  disabled={isSending}
                  className="whitespace-nowrap px-3 py-1 rounded-full bg-emerald-600 text-white text-[11px] font-black flex items-center gap-1 shrink-0 hover:bg-emerald-700"
                >
                  <Store className="w-3 h-3" /> Send Profile Card
                </button>
                {autoReplies
                  .filter((r) => r.active && r.reply)
                  .slice(0, 5)
                  .map((rule) => (
                    <button
                      key={rule.id}
                      type="button"
                      onClick={() => handleSendText(undefined, rule.reply)}
                      disabled={isSending}
                      className="whitespace-nowrap px-2.5 py-1 rounded-full bg-white dark:bg-[#202c33] text-[11px] font-bold text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-white/10 hover:border-emerald-500 shrink-0"
                    >
                      {rule.keyword.split(',')[0].trim().toUpperCase()}
                    </button>
                  ))}
              </div>

              {/* Emoji Picker */}
              {showEmojis && (
                <div className="px-3 py-2 bg-white dark:bg-[#202c33] border-t border-black/10 grid grid-cols-8 sm:grid-cols-12 gap-1 shrink-0">
                  {WHATSAPP_QUICK_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setMessageInput((prev) => `${prev}${em}`)}
                      className="h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-lg flex items-center justify-center"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              )}

              {/* WhatsApp-style Composer Footer */}
              <footer className="px-2.5 sm:px-4 py-2.5 bg-[#f0f2f5] dark:bg-[#202c33] border-t border-slate-300/80 dark:border-white/10 shrink-0 relative z-40">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImagePick}
                  className="hidden"
                />

                {isRecording ? (
                  <div className="max-w-4xl mx-auto flex items-center gap-3 bg-white dark:bg-[#2a3942] rounded-full px-4 h-12 shadow-sm border border-black/10">
                    <button
                      type="button"
                      onClick={() => stopRecordingInternal(true)}
                      className="h-9 w-9 rounded-full text-rose-600 hover:bg-rose-50 flex items-center justify-center"
                      title="Cancel recording"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                    <div className="flex-1 flex items-center gap-2 text-sm font-black text-rose-600">
                      <span className="w-3 h-3 rounded-full bg-rose-600 animate-pulse" />
                      <span>Recording voice... {formatDurationSec(recordSeconds)}</span>
                    </div>
                    <Button
                      type="button"
                      onClick={() => stopRecordingInternal(false)}
                      className="h-9 px-4 rounded-full bg-[#00a884] hover:bg-[#008f70] text-white font-black text-xs"
                    >
                      <Square className="w-3.5 h-3.5 fill-white mr-1.5" /> Stop & Send
                    </Button>
                  </div>
                ) : (
                  <form
                    onSubmit={handleSendText}
                    className="max-w-4xl mx-auto flex items-center gap-2"
                  >
                    <div className="flex-1 flex items-center gap-1 bg-white dark:bg-[#2a3942] rounded-full px-2 h-12 shadow-sm border border-black/10 min-w-0">
                      <button
                        type="button"
                        onClick={() => setShowEmojis((prev) => !prev)}
                        className="h-9 w-9 rounded-full text-slate-500 hover:text-emerald-600 flex items-center justify-center shrink-0"
                        title="Emojis"
                      >
                        <Smile className="w-5 h-5" />
                      </button>
                      <input
                        type="text"
                        placeholder="Type a message..."
                        value={messageInput}
                        onChange={(e) => setMessageInput(e.target.value)}
                        className="flex-1 bg-transparent border-0 outline-none text-sm px-2 text-slate-900 dark:text-white placeholder:text-slate-400 min-w-0"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isSending}
                        className="h-9 w-9 rounded-full text-slate-500 hover:text-emerald-600 flex items-center justify-center shrink-0"
                        title="Send Photo"
                      >
                        <Camera className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={handleSendProfileCard}
                        disabled={isSending}
                        className="h-9 w-9 rounded-full text-slate-500 hover:text-emerald-600 flex items-center justify-center shrink-0"
                        title="Send Business Profile & Catalogue Card"
                      >
                        <Store className="w-5 h-5" />
                      </button>
                    </div>

                    {messageInput.trim() ? (
                      <Button
                        type="submit"
                        disabled={isSending}
                        className="h-12 w-12 rounded-full bg-[#00a884] hover:bg-[#008f70] text-white shadow-md shrink-0 p-0"
                        aria-label="Send message"
                      >
                        {isSending ? (
                          <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                          <Send className="w-5 h-5" />
                        )}
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        onClick={startVoiceRecording}
                        disabled={isSending}
                        className="h-12 w-12 rounded-full bg-[#00a884] hover:bg-[#008f70] text-white shadow-md shrink-0 p-0"
                        aria-label="Record voice message"
                        title="Record Voice Message"
                      >
                        <Mic className="w-5 h-5" />
                      </Button>
                    )}
                  </form>
                )}
              </footer>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center p-10 text-center space-y-4 max-w-md">
              <div className="w-20 h-20 rounded-3xl bg-[#00a884]/15 text-[#00a884] flex items-center justify-center border-2 border-[#00a884]/30">
                <MessageCircle className="w-10 h-10" />
              </div>
              <h2 className="text-xl font-black text-slate-800 dark:text-white">
                WhatsApp-Style Live Chat Hub
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Koi bhi client aapke Live Catalogue se chat karega to uski live chat yahan dikhegi. Aap yahan se text, photo, voice message aur apna Business Profile Card send kar sakte hain — automatic welcome & keyword reply ke saath!
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <Button
                  type="button"
                  onClick={() => setIsAutomationOpen(true)}
                  className="rounded-xl bg-[#00a884] hover:bg-[#008f70] text-white font-black text-xs"
                >
                  <Bot className="w-4 h-4 mr-1.5" /> Setup Auto-Reply
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsNewChatDialogOpen(true)}
                  className="rounded-xl font-bold text-xs"
                >
                  <Plus className="w-4 h-4 mr-1.5" /> New Contact Chat
                </Button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* New Chat from Contacts Dialog */}
      <Dialog open={isNewChatDialogOpen} onOpenChange={setIsNewChatDialogOpen}>
        <DialogContent className="max-w-md bg-white dark:bg-[#161b22] border-[4px] border-black rounded-3xl p-0 overflow-hidden shadow-2xl text-left">
          <DialogHeader className="p-5 bg-[#075e54] text-white border-b-4 border-black">
            <DialogTitle className="text-lg font-black uppercase">Start New Chat</DialogTitle>
            <UIDialogDescription className="text-xs text-emerald-100">
              Select a client contact to open a WhatsApp-style thread.
            </UIDialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[55vh] p-3">
            {(contacts || []).length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">
                No contacts saved yet. Clients chatting from your Live Catalogue appear automatically.
              </p>
            ) : (
              (contacts || []).map((contact: any) => (
                <button
                  type="button"
                  key={contact.id}
                  onClick={() => handleStartContactChat(contact)}
                  className="w-full flex items-center gap-3 p-3 hover:bg-emerald-50 dark:hover:bg-white/5 rounded-2xl cursor-pointer transition text-left"
                >
                  <Avatar className="h-10 w-10 border border-slate-300">
                    <AvatarImage src={contact.photo} />
                    <AvatarFallback className="bg-emerald-600 text-white font-black">
                      {contact.name?.[0]?.toUpperCase() || 'C'}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <h4 className="font-bold text-sm truncate">{contact.name}</h4>
                    <p className="text-xs text-slate-500 truncate">{contact.phone1 || 'No phone'}</p>
                  </div>
                </button>
              ))
            )}
          </ScrollArea>
          <DialogFooter className="p-3 bg-slate-100 dark:bg-black/30">
            <DialogClose asChild>
              <Button variant="ghost" className="w-full font-bold text-xs">
                Close
              </Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Auto-Reply & Welcome Settings Dialog */}
      <Dialog open={isAutomationOpen} onOpenChange={setIsAutomationOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col bg-white dark:bg-[#111b21] border-[4px] border-black rounded-3xl p-0 overflow-hidden shadow-2xl text-left">
          <DialogHeader className="p-5 bg-[#075e54] text-white border-b-4 border-black shrink-0">
            <DialogTitle className="text-lg font-black uppercase flex items-center gap-2">
              <Bot className="w-5 h-5 text-[#25D366]" /> Automatic Chat & Profile Auto-Send
            </DialogTitle>
            <UIDialogDescription className="text-xs text-emerald-100">
              Jab koi visitor Catalogue se chat start kare ya keyword bheje, to automatic welcome, reply aur Business Profile Card send hoga.
            </UIDialogDescription>
          </DialogHeader>

          <ScrollArea className="flex-1 p-5 space-y-5">
            <div className="space-y-5 pr-2">
              {/* Welcome Message */}
              <div className="p-4 rounded-2xl border-2 border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#202c33] space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <Label className="text-sm font-black">Welcome Message</Label>
                    <p className="text-[11px] text-slate-500 dark:text-slate-300">
                      Naye client ke chat shuru karte hi automatically bhejein
                    </p>
                  </div>
                  <Switch checked={isWelcomeActive} onCheckedChange={setIsWelcomeActive} />
                </div>
                <Textarea
                  value={welcomeMessage}
                  onChange={(e) => setWelcomeMessage(e.target.value)}
                  rows={3}
                  className="rounded-xl text-xs bg-white dark:bg-[#111b21]"
                  placeholder="Enter welcome message..."
                />
                <div className="flex items-center justify-between gap-3 pt-1">
                  <div>
                    <Label className="text-xs font-bold flex items-center gap-1.5">
                      <Store className="w-3.5 h-3.5 text-emerald-600" /> Auto-Send Business Profile Card
                    </Label>
                    <p className="text-[11px] text-slate-500 dark:text-slate-300">
                      Welcome message ke saath shop logo, phone, address aur Live Catalogue link card bhejein
                    </p>
                  </div>
                  <Switch
                    checked={autoSendProfileOnWelcome}
                    onCheckedChange={setAutoSendProfileOnWelcome}
                  />
                </div>
              </div>

              {/* Add Keyword Rule */}
              <div className="p-4 rounded-2xl border-2 border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 space-y-3">
                <h4 className="text-xs font-black uppercase text-emerald-800 dark:text-emerald-300">
                  + Add Keyword Auto-Reply
                </h4>
                <div className="space-y-2">
                  <Input
                    value={newRuleKeyword}
                    onChange={(e) => setNewRuleKeyword(e.target.value)}
                    placeholder="Keywords (comma separated): e.g. price, rate, booking"
                    className="h-9 rounded-xl text-xs bg-white dark:bg-[#111b21]"
                  />
                  <Textarea
                    value={newRuleReply}
                    onChange={(e) => setNewRuleReply(e.target.value)}
                    rows={2}
                    placeholder="Automatic reply message..."
                    className="rounded-xl text-xs bg-white dark:bg-[#111b21]"
                  />
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                      <Switch
                        checked={newRuleSendProfile}
                        onCheckedChange={setNewRuleSendProfile}
                      />
                      Also send Business Profile Card
                    </label>
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleAddAutoRule}
                      className="rounded-xl bg-[#00a884] hover:bg-[#008f70] text-white font-black text-xs"
                    >
                      <Plus className="w-3.5 h-3.5 mr-1" /> Add Rule
                    </Button>
                  </div>
                </div>
              </div>

              {/* Existing Keyword Rules */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase text-slate-700 dark:text-slate-200">
                    Active Auto-Reply Rules ({autoReplies.length})
                  </h4>
                  {businessProfileSnapshot.catalogueUrl && (
                    <a
                      href={businessProfileSnapshot.catalogueUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1 hover:underline"
                    >
                      <ExternalLink className="w-3 h-3" /> Open Live Catalogue
                    </a>
                  )}
                </div>
                {autoReplies.map((rule) => (
                  <div
                    key={rule.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#202c33] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Badge className="bg-slate-900 text-white text-[10px] font-bold truncate max-w-[240px]">
                          {rule.keyword}
                        </Badge>
                        {rule.sendProfileCard && (
                          <Badge className="bg-emerald-100 text-emerald-800 border-none text-[9px] font-black">
                            + Profile Card
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Switch
                          checked={rule.active}
                          onCheckedChange={(checked) =>
                            setAutoReplies((prev) =>
                              prev.map((r) => (r.id === rule.id ? { ...r, active: checked } : r))
                            )
                          }
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setAutoReplies((prev) => prev.filter((r) => r.id !== rule.id))
                          }
                          className="text-rose-500 hover:text-rose-700 p-1"
                          title="Delete rule"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
                      {rule.reply}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </ScrollArea>

          <DialogFooter className="p-4 bg-slate-100 dark:bg-[#202c33] border-t border-slate-200 dark:border-white/10 flex items-center justify-end gap-2 shrink-0">
            <DialogClose asChild>
              <Button variant="outline" className="rounded-xl text-xs font-bold">
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="button"
              onClick={handleSaveAutomation}
              disabled={isSavingAutomation}
              className="rounded-xl bg-[#00a884] hover:bg-[#008f70] text-white font-black text-xs px-5"
            >
              {isSavingAutomation && <Loader2 className="w-4 h-4 animate-spin mr-1.5" />}
              Save Auto-Reply Settings
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Image Zoom Lightbox */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-[200] bg-black/90 flex flex-col items-center justify-center p-4"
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
            className="max-h-[84vh] max-w-[92vw] object-contain rounded-xl"
            onClick={(e) => e.stopPropagation()}
          />
          {lightboxImage.caption && (
            <p className="text-white text-sm mt-3 max-w-lg text-center">{lightboxImage.caption}</p>
          )}
        </div>
      )}
    </div>
  );
}
