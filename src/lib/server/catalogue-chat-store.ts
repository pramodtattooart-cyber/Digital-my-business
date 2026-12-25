import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  DEFAULT_AUTO_REPLIES,
  type ChatAutoReplyRule,
  type ChatAutomationConfig,
  type ChatBusinessProfileSnapshot,
  type ChatMessage,
  type ChatMessageType,
  type ChatSenderRole,
  type ChatThread,
} from '@/lib/catalogue-chat-types';

const STORE_DIR = '/tmp/dmb-catalogue-chats';
const SAFE_ID_RE = /^[a-zA-Z0-9_.\-]{2,128}$/;
const MAX_THREADS_PER_VENDOR = 150;
const MAX_MESSAGES_PER_THREAD = 200;
const MAX_TEXT_LENGTH = 4000;
const MAX_IMAGE_DATA_URL_BYTES = 780_000;
const MAX_AUDIO_DATA_URL_BYTES = 980_000;

interface VendorChatBucket {
  vendorId: string;
  threads: Record<string, ChatThread>;
  messages: Record<string, ChatMessage[]>;
  config: ChatAutomationConfig;
}

declare global {
  // eslint-disable-next-line no-var
  var __dmbCatalogueChatStore: Map<string, VendorChatBucket> | undefined;
}

function getMemoryStore(): Map<string, VendorChatBucket> {
  if (!globalThis.__dmbCatalogueChatStore) {
    globalThis.__dmbCatalogueChatStore = new Map<string, VendorChatBucket>();
  }
  return globalThis.__dmbCatalogueChatStore;
}

export function isValidChatId(val: unknown): val is string {
  return typeof val === 'string' && SAFE_ID_RE.test(val.trim());
}

export function sanitizeChatId(val: unknown): string {
  return String(val || '').trim();
}

function ensureStoreDir() {
  try {
    if (!fs.existsSync(STORE_DIR)) {
      fs.mkdirSync(STORE_DIR, { recursive: true });
    }
  } catch {
    // ignore disk errors; in-memory store stays operational
  }
}

function getBucketPath(vendorId: string): string {
  const safe = vendorId.replace(/[^a-zA-Z0-9_.\-]/g, '_');
  return path.join(STORE_DIR, `${safe}.json`);
}

function createDefaultConfig(vendorId: string): ChatAutomationConfig {
  return {
    vendorId,
    isWelcomeActive: true,
    welcomeMessage:
      'Namaste! Hamare Live Shop mein aapka swagat hai. Aap yahan direct message, photo, ya voice note bhej sakte hain. Hum turant reply karenge!',
    autoSendProfileOnWelcome: true,
    autoReplies: DEFAULT_AUTO_REPLIES.map((r) => ({ ...r })),
    updatedAt: new Date().toISOString(),
  };
}

function loadBucket(vendorId: string): VendorChatBucket {
  const cleanId = sanitizeChatId(vendorId);
  const mem = getMemoryStore().get(cleanId);
  if (mem) return mem;

  try {
    const filePath = getBucketPath(cleanId);
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf8');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          const bucket: VendorChatBucket = {
            vendorId: cleanId,
            threads: parsed.threads && typeof parsed.threads === 'object' ? parsed.threads : {},
            messages: parsed.messages && typeof parsed.messages === 'object' ? parsed.messages : {},
            config:
              parsed.config && typeof parsed.config === 'object'
                ? {
                    ...createDefaultConfig(cleanId),
                    ...parsed.config,
                    vendorId: cleanId,
                    autoReplies: Array.isArray(parsed.config.autoReplies)
                      ? parsed.config.autoReplies
                      : createDefaultConfig(cleanId).autoReplies,
                  }
                : createDefaultConfig(cleanId),
          };
          getMemoryStore().set(cleanId, bucket);
          return bucket;
        }
      }
    }
  } catch {
    // fallback to fresh bucket
  }

  const fresh: VendorChatBucket = {
    vendorId: cleanId,
    threads: {},
    messages: {},
    config: createDefaultConfig(cleanId),
  };
  getMemoryStore().set(cleanId, fresh);
  return fresh;
}

function persistBucket(bucket: VendorChatBucket) {
  getMemoryStore().set(bucket.vendorId, bucket);
  try {
    ensureStoreDir();
    fs.writeFileSync(getBucketPath(bucket.vendorId), JSON.stringify(bucket), 'utf8');
  } catch {
    // memory store already updated
  }
}

function makeMessageId(prefix = 'msg'): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
}

function sanitizeShortText(val: unknown, maxLen = 160): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function sanitizeBodyText(val: unknown): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, MAX_TEXT_LENGTH);
}

function sanitizeSafeUrl(val: unknown): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/')) return trimmed.slice(0, 500);
  try {
    const parsed = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 500);
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function sanitizeProfileSnapshot(
  raw: any,
  fallbackVendorId: string
): ChatBusinessProfileSnapshot | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const businessName = sanitizeShortText(raw.businessName || raw.name, 120);
  if (!businessName) return undefined;

  const logoRaw = typeof raw.logo === 'string' ? raw.logo.trim() : '';
  const safeLogo =
    logoRaw.startsWith('data:image/') && logoRaw.length <= 350_000
      ? logoRaw
      : sanitizeSafeUrl(logoRaw);

  const bannerRaw = typeof raw.banner === 'string' ? raw.banner.trim() : '';
  const safeBanner =
    bannerRaw.startsWith('data:image/') && bannerRaw.length <= 450_000
      ? bannerRaw
      : sanitizeSafeUrl(bannerRaw);

  return {
    vendorId: isValidChatId(raw.vendorId) ? String(raw.vendorId).trim() : fallbackVendorId,
    businessName,
    tagline: sanitizeShortText(raw.tagline, 160) || undefined,
    category: sanitizeShortText(raw.category, 80) || undefined,
    logo: safeLogo,
    banner: safeBanner,
    phone: sanitizeShortText(raw.phone || raw.publicPhone, 32) || undefined,
    whatsapp: sanitizeShortText(raw.whatsapp, 32) || undefined,
    city: sanitizeShortText(raw.city, 80) || undefined,
    address: sanitizeShortText(raw.address, 240) || undefined,
    rating:
      typeof raw.rating === 'number' && Number.isFinite(raw.rating)
        ? Math.min(5, Math.max(0, raw.rating))
        : null,
    reviewCount:
      typeof raw.reviewCount === 'number' && Number.isFinite(raw.reviewCount)
        ? Math.max(0, Math.floor(raw.reviewCount))
        : undefined,
    catalogueUrl: sanitizeSafeUrl(raw.catalogueUrl),
    openingHours: sanitizeShortText(raw.openingHours, 160) || undefined,
  };
}

function validateMediaDataUrl(
  type: ChatMessageType,
  rawUrl: unknown
): { ok: true; dataUrl: string } | { ok: false; error: string } {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { ok: false, error: 'Missing media payload' };
  }
  const trimmed = rawUrl.trim();
  if (type === 'image') {
    if (trimmed.startsWith('data:image/')) {
      if (!/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) {
        return { ok: false, error: 'Unsupported image format' };
      }
      if (Buffer.byteLength(trimmed, 'utf8') > MAX_IMAGE_DATA_URL_BYTES) {
        return { ok: false, error: 'Image size exceeds limit (max 600KB)' };
      }
      return { ok: true, dataUrl: trimmed };
    }
    const safeUrl = sanitizeSafeUrl(trimmed);
    if (safeUrl) return { ok: true, dataUrl: safeUrl };
    return { ok: false, error: 'Invalid image URL' };
  }
  if (type === 'voice') {
    if (
      !/^data:audio\/(webm|mp4|mpeg|ogg|wav|x-m4a|mp3|aac)(?:;[a-zA-Z0-9=.,\-]+)*;base64,[a-zA-Z0-9+/=]+$/i.test(
        trimmed
      )
    ) {
      return { ok: false, error: 'Unsupported voice note format' };
    }
    if (Buffer.byteLength(trimmed, 'utf8') > MAX_AUDIO_DATA_URL_BYTES) {
      return { ok: false, error: 'Voice note is too long (max ~60 seconds)' };
    }
    return { ok: true, dataUrl: trimmed };
  }
  return { ok: false, error: 'Invalid media type' };
}

function summarizeMessage(msg: ChatMessage): string {
  if (msg.type === 'image') return msg.text ? `📷 ${msg.text}` : '📷 Photo';
  if (msg.type === 'voice') return '🎤 Voice message';
  if (msg.type === 'profile') {
    return `🏪 ${msg.profileCard?.businessName || 'Business Profile'}`;
  }
  return msg.text || '';
}

function pushMessageToBucket(bucket: VendorChatBucket, thread: ChatThread, msg: ChatMessage) {
  const list = bucket.messages[thread.id] || [];
  list.push(msg);
  if (list.length > MAX_MESSAGES_PER_THREAD) {
    bucket.messages[thread.id] = list.slice(list.length - MAX_MESSAGES_PER_THREAD);
  } else {
    bucket.messages[thread.id] = list;
  }

  thread.lastMessageText = summarizeMessage(msg).slice(0, 140);
  thread.lastMessageType = msg.type;
  thread.lastSenderRole = msg.senderRole;
  thread.lastMessageAt = msg.createdAt;
  thread.updatedAt = msg.createdAt;

  if (msg.senderRole === 'client') {
    thread.unreadForVendor = (thread.unreadForVendor || 0) + 1;
  } else {
    thread.unreadForClient = (thread.unreadForClient || 0) + 1;
  }
}

function trimThreadsIfNeeded(bucket: VendorChatBucket) {
  const entries = Object.values(bucket.threads);
  if (entries.length <= MAX_THREADS_PER_VENDOR) return;
  entries.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  const keepIds = new Set(entries.slice(0, MAX_THREADS_PER_VENDOR).map((t) => t.id));
  for (const id of Object.keys(bucket.threads)) {
    if (!keepIds.has(id)) {
      delete bucket.threads[id];
      delete bucket.messages[id];
    }
  }
}

export function getAutomationConfig(vendorId: string): ChatAutomationConfig {
  const bucket = loadBucket(vendorId);
  return bucket.config;
}

export function saveAutomationConfig(
  vendorId: string,
  input: Partial<ChatAutomationConfig>
): ChatAutomationConfig {
  const bucket = loadBucket(vendorId);
  const nextRules: ChatAutoReplyRule[] = Array.isArray(input.autoReplies)
    ? input.autoReplies
        .slice(0, 40)
        .map((r: any, idx: number) => ({
          id: sanitizeShortText(r?.id, 64) || `rule_${Date.now()}_${idx}`,
          keyword: sanitizeShortText(r?.keyword, 180),
          reply: sanitizeBodyText(r?.reply),
          active: typeof r?.active === 'boolean' ? r.active : true,
          sendProfileCard: Boolean(r?.sendProfileCard),
          imageUrl: sanitizeSafeUrl(r?.imageUrl),
        }))
        .filter((r) => r.keyword.length > 0 && (r.reply.length > 0 || r.sendProfileCard))
    : bucket.config.autoReplies;

  const profileSnapshot =
    input.profileSnapshot !== undefined
      ? sanitizeProfileSnapshot(input.profileSnapshot, vendorId)
      : bucket.config.profileSnapshot;

  bucket.config = {
    vendorId,
    isWelcomeActive:
      typeof input.isWelcomeActive === 'boolean'
        ? input.isWelcomeActive
        : bucket.config.isWelcomeActive,
    welcomeMessage:
      typeof input.welcomeMessage === 'string'
        ? sanitizeBodyText(input.welcomeMessage)
        : bucket.config.welcomeMessage,
    autoSendProfileOnWelcome:
      typeof input.autoSendProfileOnWelcome === 'boolean'
        ? input.autoSendProfileOnWelcome
        : bucket.config.autoSendProfileOnWelcome,
    autoReplies: nextRules,
    profileSnapshot,
    updatedAt: new Date().toISOString(),
  };

  persistBucket(bucket);
  return bucket.config;
}

export function listThreadsForVendorIds(vendorIds: string[]): ChatThread[] {
  const seen = new Set<string>();
  const all: ChatThread[] = [];
  for (const vid of vendorIds) {
    if (!isValidChatId(vid)) continue;
    const cleanVid = sanitizeChatId(vid);
    if (seen.has(cleanVid)) continue;
    seen.add(cleanVid);
    const bucket = loadBucket(cleanVid);
    for (const thread of Object.values(bucket.threads)) {
      all.push(thread);
    }
  }
  const uniqueByThreadId = new Map<string, ChatThread>();
  for (const t of all) {
    uniqueByThreadId.set(`${t.vendorId}::${t.id}`, t);
  }
  return Array.from(uniqueByThreadId.values()).sort((a, b) =>
    a.updatedAt < b.updatedAt ? 1 : -1
  );
}

export function getOrCreateThread(params: {
  vendorId: string;
  threadId?: string;
  source?: 'catalogue' | 'contact' | 'direct';
  clientName: string;
  clientPhone?: string;
  clientAvatar?: string;
  profileSnapshot?: any;
  triggerWelcome?: boolean;
}): { thread: ChatThread; messages: ChatMessage[]; created: boolean } {
  const vendorId = sanitizeChatId(params.vendorId);
  const bucket = loadBucket(vendorId);

  const sanitizedIncomingProfile = sanitizeProfileSnapshot(params.profileSnapshot, vendorId);
  if (sanitizedIncomingProfile && !bucket.config.profileSnapshot) {
    bucket.config.profileSnapshot = sanitizedIncomingProfile;
  }

  let threadId = isValidChatId(params.threadId) ? sanitizeChatId(params.threadId) : '';
  if (!threadId) {
    threadId = `th_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  }

  let existing = bucket.threads[threadId];
  let created = false;
  const now = new Date().toISOString();

  if (!existing) {
    created = true;
    const cleanName = sanitizeShortText(params.clientName, 80) || 'Catalogue Visitor';
    const cleanPhone = sanitizeShortText(params.clientPhone, 32) || undefined;
    existing = {
      id: threadId,
      vendorId,
      source: params.source || 'catalogue',
      clientName: cleanName,
      clientPhone: cleanPhone,
      clientAvatar: sanitizeSafeUrl(params.clientAvatar),
      lastMessageText: '',
      lastMessageType: 'text',
      lastSenderRole: 'bot',
      lastMessageAt: now,
      unreadForVendor: 0,
      unreadForClient: 0,
      createdAt: now,
      updatedAt: now,
    };
    bucket.threads[threadId] = existing;
    bucket.messages[threadId] = [];

    const shouldWelcome =
      params.triggerWelcome !== false && (params.source || 'catalogue') === 'catalogue';

    if (shouldWelcome && bucket.config.isWelcomeActive) {
      const welcomeText = bucket.config.welcomeMessage?.trim();
      if (welcomeText) {
        pushMessageToBucket(bucket, existing, {
          id: makeMessageId('bot'),
          threadId,
          senderRole: 'bot',
          senderName: bucket.config.profileSnapshot?.businessName || 'Shop Auto-Reply',
          type: 'text',
          text: welcomeText,
          isAutoReply: true,
          status: 'delivered',
          createdAt: new Date().toISOString(),
        });
      }

      const activeProfile = sanitizedIncomingProfile || bucket.config.profileSnapshot;
      if (bucket.config.autoSendProfileOnWelcome && activeProfile) {
        pushMessageToBucket(bucket, existing, {
          id: makeMessageId('prof'),
          threadId,
          senderRole: 'bot',
          senderName: activeProfile.businessName,
          type: 'profile',
          text: 'Business Profile & Live Catalogue',
          profileCard: activeProfile,
          isAutoReply: true,
          status: 'delivered',
          createdAt: new Date(Date.now() + 5).toISOString(),
        });
      }
    }

    trimThreadsIfNeeded(bucket);
    persistBucket(bucket);
  } else {
    let changed = false;
    const cleanName = sanitizeShortText(params.clientName, 80);
    if (cleanName && existing.clientName === 'Catalogue Visitor') {
      existing.clientName = cleanName;
      changed = true;
    }
    const cleanPhone = sanitizeShortText(params.clientPhone, 32);
    if (cleanPhone && !existing.clientPhone) {
      existing.clientPhone = cleanPhone;
      changed = true;
    }
    if (changed) persistBucket(bucket);
  }

  return {
    thread: existing,
    messages: bucket.messages[threadId] || [],
    created,
  };
}

export function getThreadMessages(params: {
  vendorId: string;
  threadId: string;
  readerRole?: 'vendor' | 'client';
}): { thread: ChatThread | null; messages: ChatMessage[] } {
  const bucket = loadBucket(params.vendorId);
  const thread = bucket.threads[params.threadId] || null;
  if (!thread) return { thread: null, messages: [] };

  const messages = bucket.messages[params.threadId] || [];
  let changed = false;

  if (params.readerRole === 'vendor') {
    if (thread.unreadForVendor > 0) {
      thread.unreadForVendor = 0;
      changed = true;
    }
    for (const m of messages) {
      if (m.senderRole === 'client' && m.status !== 'read') {
        m.status = 'read';
        changed = true;
      }
    }
  } else if (params.readerRole === 'client') {
    if (thread.unreadForClient > 0) {
      thread.unreadForClient = 0;
      changed = true;
    }
    for (const m of messages) {
      if ((m.senderRole === 'vendor' || m.senderRole === 'bot') && m.status !== 'read') {
        m.status = 'read';
        changed = true;
      }
    }
  }

  if (changed) persistBucket(bucket);
  return { thread, messages };
}

function findMatchingAutoReply(
  config: ChatAutomationConfig,
  incomingText: string
): { rule: ChatAutoReplyRule; matchedToken: string } | null {
  const normalized = incomingText.trim().toLowerCase();
  if (!normalized) return null;

  for (const rule of config.autoReplies || []) {
    if (!rule.active) continue;
    const tokens = String(rule.keyword || '')
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter((t) => t.length >= 2);

    for (const token of tokens) {
      if (normalized.includes(token)) {
        return { rule, matchedToken: token };
      }
    }
  }
  return null;
}

export function appendThreadMessage(params: {
  vendorId: string;
  threadId: string;
  senderRole: ChatSenderRole;
  senderName: string;
  type: ChatMessageType;
  text?: string;
  mediaDataUrl?: string;
  mediaMime?: string;
  durationSec?: number;
  profileCard?: any;
  clientName?: string;
  clientPhone?: string;
  source?: 'catalogue' | 'contact' | 'direct';
}): { ok: true; message: ChatMessage; autoReplies: ChatMessage[]; thread: ChatThread } | { ok: false; error: string } {
  const vendorId = sanitizeChatId(params.vendorId);
  const threadId = sanitizeChatId(params.threadId);
  const type: ChatMessageType =
    params.type === 'image' || params.type === 'voice' || params.type === 'profile'
      ? params.type
      : 'text';

  const bucket = loadBucket(vendorId);
  if (!bucket.threads[threadId]) {
    getOrCreateThread({
      vendorId,
      threadId,
      source: params.source || 'catalogue',
      clientName: params.clientName || params.senderName || 'Catalogue Visitor',
      clientPhone: params.clientPhone,
      triggerWelcome: false,
    });
  }

  const thread = bucket.threads[threadId];
  const cleanText = sanitizeBodyText(params.text);
  let validatedMedia: string | undefined;
  let validatedProfile: ChatBusinessProfileSnapshot | undefined;

  if (type === 'text' && !cleanText) {
    return { ok: false, error: 'Message text is required' };
  }

  if (type === 'image' || type === 'voice') {
    const check = validateMediaDataUrl(type, params.mediaDataUrl);
    if (!check.ok) return { ok: false, error: check.error };
    validatedMedia = check.dataUrl;
  }

  if (type === 'profile') {
    validatedProfile =
      sanitizeProfileSnapshot(params.profileCard, vendorId) || bucket.config.profileSnapshot;
    if (!validatedProfile) {
      return { ok: false, error: 'Business profile details not available' };
    }
    bucket.config.profileSnapshot = validatedProfile;
  }

  const nowIso = new Date().toISOString();
  const msg: ChatMessage = {
    id: makeMessageId('msg'),
    threadId,
    senderRole: params.senderRole,
    senderName: sanitizeShortText(params.senderName, 80) || (params.senderRole === 'vendor' ? 'Shop' : 'Visitor'),
    type,
    text: cleanText || undefined,
    mediaDataUrl: validatedMedia,
    mediaMime: sanitizeShortText(params.mediaMime, 64) || undefined,
    durationSec:
      typeof params.durationSec === 'number' && Number.isFinite(params.durationSec)
        ? Math.min(180, Math.max(0, Math.round(params.durationSec)))
        : undefined,
    profileCard: validatedProfile,
    status: params.senderRole === 'client' ? 'delivered' : 'sent',
    createdAt: nowIso,
  };

  pushMessageToBucket(bucket, thread, msg);

  const generatedAutoReplies: ChatMessage[] = [];
  if (params.senderRole === 'client' && type === 'text' && cleanText) {
    const match = findMatchingAutoReply(bucket.config, cleanText);
    if (match) {
      const existingMsgs = bucket.messages[threadId] || [];
      const recentlySentSame = existingMsgs.some((m) => {
        if (!m.isAutoReply || m.matchedKeyword !== match.matchedToken) return false;
        const delta = Date.now() - new Date(m.createdAt).getTime();
        return delta >= 0 && delta < 12_000;
      });

      if (!recentlySentSame) {
        const botName = bucket.config.profileSnapshot?.businessName || 'Shop Auto-Reply';
        if (match.rule.reply?.trim()) {
          const replyMsg: ChatMessage = {
            id: makeMessageId('bot'),
            threadId,
            senderRole: 'bot',
            senderName: botName,
            type: 'text',
            text: match.rule.reply.trim(),
            isAutoReply: true,
            matchedKeyword: match.matchedToken,
            status: 'delivered',
            createdAt: new Date(Date.now() + 20).toISOString(),
          };
          pushMessageToBucket(bucket, thread, replyMsg);
          generatedAutoReplies.push(replyMsg);
        }
        if (match.rule.imageUrl) {
          const safeRuleImg = sanitizeSafeUrl(match.rule.imageUrl);
          if (safeRuleImg) {
            const imgMsg: ChatMessage = {
              id: makeMessageId('botimg'),
              threadId,
              senderRole: 'bot',
              senderName: botName,
              type: 'image',
              mediaDataUrl: safeRuleImg,
              isAutoReply: true,
              matchedKeyword: match.matchedToken,
              status: 'delivered',
              createdAt: new Date(Date.now() + 30).toISOString(),
            };
            pushMessageToBucket(bucket, thread, imgMsg);
            generatedAutoReplies.push(imgMsg);
          }
        }
        if (match.rule.sendProfileCard && bucket.config.profileSnapshot) {
          const cardMsg: ChatMessage = {
            id: makeMessageId('botprof'),
            threadId,
            senderRole: 'bot',
            senderName: bucket.config.profileSnapshot.businessName,
            type: 'profile',
            text: 'Business Profile & Live Catalogue',
            profileCard: bucket.config.profileSnapshot,
            isAutoReply: true,
            matchedKeyword: match.matchedToken,
            status: 'delivered',
            createdAt: new Date(Date.now() + 40).toISOString(),
          };
          pushMessageToBucket(bucket, thread, cardMsg);
          generatedAutoReplies.push(cardMsg);
        }
      }
    }
  }

  persistBucket(bucket);
  return { ok: true, message: msg, autoReplies: generatedAutoReplies, thread };
}

export function deleteThread(vendorId: string, threadId: string): boolean {
  const bucket = loadBucket(vendorId);
  if (!bucket.threads[threadId]) return false;
  delete bucket.threads[threadId];
  delete bucket.messages[threadId];
  persistBucket(bucket);
  return true;
}
