'use client';

import React from 'react';
import {
  BadgeCheck,
  Bot,
  Check,
  CheckCheck,
  ExternalLink,
  MapPin,
  MessageCircle,
  Mic,
  Phone,
  Star,
  Store,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  buildWhatsAppHref,
  formatChatTime,
  formatDurationSec,
  sanitizeSafeHttpUrl,
  type ChatMessage,
} from '@/lib/catalogue-chat-types';

function renderTextWithLinks(text: string, isOutgoing: boolean) {
  const parts = text.split(/(https?:\/\/[^\s]+)/gi);
  return parts.map((part, idx) => {
    if (/^https?:\/\//i.test(part)) {
      const safe = sanitizeSafeHttpUrl(part);
      if (safe) {
        return (
          <a
            key={idx}
            href={safe}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              'underline break-all font-semibold',
              isOutgoing ? 'text-emerald-900 dark:text-emerald-200' : 'text-sky-700 dark:text-sky-300'
            )}
          >
            {part}
          </a>
        );
      }
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function ChatMessageBubble({
  message,
  viewerRole,
  onImageClick,
}: {
  message: ChatMessage;
  viewerRole: 'vendor' | 'client';
  onImageClick?: (imageUrl: string, caption?: string) => void;
}) {
  const isOutgoing =
    viewerRole === 'vendor'
      ? message.senderRole === 'vendor' || message.senderRole === 'bot'
      : message.senderRole === 'client';

  const timeLabel = formatChatTime(message.createdAt);

  return (
    <div className={cn('flex w-full', isOutgoing ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'max-w-[88%] sm:max-w-[74%] rounded-2xl px-3 py-2 shadow-sm relative border',
          isOutgoing
            ? 'bg-[#d9fdd3] dark:bg-[#005c4b] text-slate-900 dark:text-slate-50 rounded-tr-sm border-[#bde8b5] dark:border-[#0a7a64]'
            : 'bg-white dark:bg-[#202c33] text-slate-900 dark:text-slate-100 rounded-tl-sm border-slate-200/80 dark:border-white/10'
        )}
      >
        {message.isAutoReply && (
          <div className="flex items-center gap-1 mb-1">
            <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-600/15 text-emerald-700 dark:text-emerald-300">
              <Bot className="w-2.5 h-2.5" /> Auto Reply
            </span>
          </div>
        )}

        {message.type === 'image' && message.mediaDataUrl && (
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => onImageClick?.(message.mediaDataUrl!, message.text)}
              className="block rounded-xl overflow-hidden bg-black/5 max-w-[260px] w-full text-left focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <img
                src={message.mediaDataUrl}
                alt={message.text || 'Shared photo'}
                className="w-full max-h-64 object-cover"
              />
            </button>
            {message.text && (
              <p className="text-[13px] leading-relaxed whitespace-pre-wrap break-words">
                {renderTextWithLinks(message.text, isOutgoing)}
              </p>
            )}
          </div>
        )}

        {message.type === 'voice' && message.mediaDataUrl && (
          <div className="min-w-[220px] sm:min-w-[250px] space-y-1.5">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Mic className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <audio
                  controls
                  preload="metadata"
                  src={message.mediaDataUrl}
                  className="w-full h-8 max-w-[210px]"
                />
              </div>
            </div>
            <div className="flex items-center justify-between text-[10px] font-semibold opacity-70 px-1">
              <span>Voice Note</span>
              {typeof message.durationSec === 'number' && message.durationSec > 0 && (
                <span>{formatDurationSec(message.durationSec)}</span>
              )}
            </div>
          </div>
        )}

        {message.type === 'profile' && message.profileCard && (
          <div className="w-[248px] sm:w-[272px] -mx-1 -mt-0.5 rounded-xl overflow-hidden bg-white dark:bg-[#111b21] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100">
            {message.profileCard.banner && (
              <div className="h-20 w-full overflow-hidden bg-emerald-600/20 relative">
                <img
                  src={message.profileCard.banner}
                  alt={message.profileCard.businessName}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div className="p-3 space-y-2.5">
              <div className="flex items-start gap-2.5">
                {message.profileCard.logo ? (
                  <img
                    src={message.profileCard.logo}
                    alt={message.profileCard.businessName}
                    className="w-11 h-11 rounded-xl object-cover border border-slate-200 dark:border-white/15 shrink-0 bg-white"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <Store className="w-5 h-5" />
                  </div>
                )}
                <div className="min-w-0 flex-1 text-left">
                  <div className="flex items-center gap-1">
                    <p className="text-xs font-black uppercase truncate">
                      {message.profileCard.businessName}
                    </p>
                    <BadgeCheck className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                  </div>
                  {message.profileCard.category && (
                    <p className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 truncate">
                      {message.profileCard.category}
                    </p>
                  )}
                  {typeof message.profileCard.rating === 'number' && message.profileCard.rating > 0 && (
                    <div className="flex items-center gap-1 text-[10px] font-bold text-amber-600 dark:text-amber-400 mt-0.5">
                      <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                      <span>{message.profileCard.rating.toFixed(1)}</span>
                      {message.profileCard.reviewCount ? (
                        <span className="text-slate-500 dark:text-slate-400">
                          ({message.profileCard.reviewCount})
                        </span>
                      ) : null}
                    </div>
                  )}
                </div>
              </div>

              {(message.profileCard.address || message.profileCard.city) && (
                <p className="text-[11px] text-slate-600 dark:text-slate-300 flex items-start gap-1.5 leading-snug text-left">
                  <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                  <span>
                    {[message.profileCard.address, message.profileCard.city]
                      .filter(Boolean)
                      .join(', ')}
                  </span>
                </p>
              )}

              {message.profileCard.phone && (
                <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>{message.profileCard.phone}</span>
                </p>
              )}

              <div className="grid grid-cols-2 gap-1.5 pt-1">
                {message.profileCard.catalogueUrl && (
                  <a
                    href={sanitizeSafeHttpUrl(message.profileCard.catalogueUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="col-span-2 h-8 rounded-lg bg-slate-900 dark:bg-emerald-600 text-white text-[10px] font-black uppercase flex items-center justify-center gap-1.5 hover:opacity-90"
                  >
                    <ExternalLink className="w-3 h-3" /> Open Live Catalogue
                  </a>
                )}
                {message.profileCard.phone && (
                  <a
                    href={`tel:${message.profileCard.phone.replace(/[^0-9+]/g, '')}`}
                    className="h-8 rounded-lg bg-sky-600 text-white text-[10px] font-black uppercase flex items-center justify-center gap-1 hover:bg-sky-700"
                  >
                    <Phone className="w-3 h-3" /> Call
                  </a>
                )}
                {(message.profileCard.whatsapp || message.profileCard.phone) && (
                  <a
                    href={buildWhatsAppHref(
                      message.profileCard.whatsapp || message.profileCard.phone,
                      `Hi ${message.profileCard.businessName}, I saw your business profile card.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-8 rounded-lg bg-[#25D366] text-slate-950 text-[10px] font-black uppercase flex items-center justify-center gap-1 hover:opacity-90"
                  >
                    <MessageCircle className="w-3 h-3" /> WhatsApp
                  </a>
                )}
              </div>
            </div>
          </div>
        )}

        {message.type === 'text' && message.text && (
          <p className="text-[13px] leading-relaxed whitespace-pre-wrap break-words text-left">
            {renderTextWithLinks(message.text, isOutgoing)}
          </p>
        )}

        <div className="flex items-center justify-end gap-1 mt-1 text-[10px] text-slate-500 dark:text-slate-300/75 leading-none select-none">
          <span>{timeLabel}</span>
          {isOutgoing && (
            message.status === 'read' ? (
              <CheckCheck className="w-3.5 h-3.5 text-sky-500" />
            ) : message.status === 'delivered' ? (
              <CheckCheck className="w-3.5 h-3.5 text-slate-400" />
            ) : (
              <Check className="w-3.5 h-3.5 text-slate-400" />
            )
          )}
        </div>
      </div>
    </div>
  );
}
