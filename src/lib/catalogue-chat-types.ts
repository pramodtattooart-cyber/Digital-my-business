export type ChatMessageType = 'text' | 'image' | 'voice' | 'profile';
export type ChatSenderRole = 'client' | 'vendor' | 'bot';
export type ChatDeliveryStatus = 'sent' | 'delivered' | 'read';

export interface ChatBusinessProfileSnapshot {
  vendorId: string;
  businessName: string;
  tagline?: string;
  category?: string;
  logo?: string;
  banner?: string;
  phone?: string;
  whatsapp?: string;
  city?: string;
  address?: string;
  rating?: number | null;
  reviewCount?: number;
  catalogueUrl?: string;
  openingHours?: string;
}

export interface ChatMessage {
  id: string;
  threadId: string;
  senderRole: ChatSenderRole;
  senderName: string;
  type: ChatMessageType;
  text?: string;
  mediaDataUrl?: string;
  mediaMime?: string;
  durationSec?: number;
  profileCard?: ChatBusinessProfileSnapshot;
  isAutoReply?: boolean;
  matchedKeyword?: string;
  status: ChatDeliveryStatus;
  createdAt: string;
}

export interface ChatThread {
  id: string;
  vendorId: string;
  source: 'catalogue' | 'contact' | 'direct';
  clientName: string;
  clientPhone?: string;
  clientAvatar?: string;
  lastMessageText: string;
  lastMessageType: ChatMessageType;
  lastSenderRole: ChatSenderRole;
  lastMessageAt: string;
  unreadForVendor: number;
  unreadForClient: number;
  createdAt: string;
  updatedAt: string;
}

export interface ChatAutoReplyRule {
  id: string;
  keyword: string;
  reply: string;
  active: boolean;
  sendProfileCard?: boolean;
  imageUrl?: string;
}

export interface ChatAutomationConfig {
  vendorId: string;
  isWelcomeActive: boolean;
  welcomeMessage: string;
  autoSendProfileOnWelcome: boolean;
  autoReplies: ChatAutoReplyRule[];
  profileSnapshot?: ChatBusinessProfileSnapshot;
  updatedAt: string;
}

export const WHATSAPP_QUICK_EMOJIS = [
  '😊', '🙏', '👍', '❤️', '🔥', '✅', '🎉', '💯',
  '📞', '📍', '💰', '🛍️', '⏰', '📸', '🎤', '🤝',
  '😍', '👌', '✨', '🚀', '💬', '⭐', '📦', '🚩',
];

export const DEFAULT_AUTO_REPLIES: ChatAutoReplyRule[] = [
  {
    id: 'rule-greeting',
    keyword: 'hi, hello, hey, namaste, hii',
    reply: 'Namaste! Welcome to our Live Shop. Batayein aapko kya service ya product chahiye? Aap photo ya voice note bhi bhej sakte hain.',
    active: true,
    sendProfileCard: true,
  },
  {
    id: 'rule-price',
    keyword: 'price, rate, cost, kitna, charges, fees',
    reply: 'Hamare rates design/item aur requirements ke hisaab se decide hote hain. Aap apna pasandida photo ya requirement yahan bhej dein, hum turant exact quote denge.',
    active: true,
    sendProfileCard: false,
  },
  {
    id: 'rule-location',
    keyword: 'address, location, map, shop, kahan, kidhar',
    reply: 'Hamari shop ka pura address, phone number aur Live Catalogue link upar Business Profile Card mein diya gaya hai. Visit karne se pehle call/message zaroor karein.',
    active: true,
    sendProfileCard: true,
  },
  {
    id: 'rule-timing',
    keyword: 'time, timing, open, close, kab, hours',
    reply: 'Hum roz subah se shaam tak available rehte hain. Apna booking slot confirm karne ke liye apna date aur time message kar dein.',
    active: true,
    sendProfileCard: false,
  },
  {
    id: 'rule-catalogue',
    keyword: 'catalog, catalogue, menu, list, design, photos',
    reply: 'Hamara updated Live Shop Catalogue yahan dekh sakte hain. Koi bhi design pasand aaye to screenshot ya voice message yahan bhejein!',
    active: true,
    sendProfileCard: true,
  },
];

export function formatChatTime(iso?: string): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function formatDurationSec(sec?: number): string {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function sanitizeSafeHttpUrl(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const u = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
  } catch {
    return '';
  }
  return '';
}

export function buildWhatsAppHref(phone?: string | null, text?: string): string {
  const digits = String(phone || '').replace(/[^0-9]/g, '');
  if (digits.length < 8) return '';
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  const query = text ? `?text=${encodeURIComponent(text)}` : '';
  return `https://wa.me/${normalized}${query}`;
}

export function compressImageFileToDataUrl(
  file: File,
  maxDimension = 960,
  quality = 0.72
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('Empty image data'));
        return;
      }
      const img = new window.Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        if (dataUrl.length > 680_000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.52);
        }
        if (dataUrl.length > 740_000) {
          reject(new Error('Image is too large even after compression'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read audio recording'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        reject(new Error('Empty audio recording'));
        return;
      }
      resolve(result);
    };
    reader.readAsDataURL(blob);
  });
}
