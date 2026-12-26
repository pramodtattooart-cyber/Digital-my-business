'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Film, Play, Plus, Youtube } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface PromoVideoInput {
  id?: string;
  title?: string;
  youtubeUrl?: string;
  channelName?: string;
  channelUrl?: string;
  channelAvatar?: string;
  thumbnailUrl?: string;
  publishedAt?: string;
  viewCount?: number;
  importedFrom?: 'youtube-api' | 'youtube-public' | 'manual';
}

export interface PromoVideoEntry {
  id: string;
  title: string;
  youtubeUrl: string;
  videoId: string;
  embedUrl: string;
  thumbnailUrl: string;
  channelName?: string;
  channelUrl?: string;
  channelAvatar?: string;
  publishedAt?: string;
  viewCount?: number;
  importedFrom?: 'youtube-api' | 'youtube-public' | 'manual';
}

/**
 * Extracts an 11-character YouTube video ID from standard watch, share (youtu.be),
 * Shorts, Live, or embed URLs.
 */
export function extractYouTubeVideoId(rawUrl?: string | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  // Handle raw 11-char video ID pasted directly
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  const patterns = [
    /(?:youtube\.com\/watch\?(?:[^#&]*&)*v=)([A-Za-z0-9_-]{11})/,
    /(?:youtu\.be\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/live\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/v\/)([A-Za-z0-9_-]{11})/,
  ];

  for (const re of patterns) {
    const match = trimmed.match(re);
    if (match?.[1]) {
      return match[1];
    }
  }

  return null;
}

/**
 * Extracts a safe YouTube embed URL from watch, share, shorts, live, or embed URLs.
 */
export function extractYouTubeEmbedUrl(rawUrl?: string | null, autoplay = false): string | null {
  const videoId = extractYouTubeVideoId(rawUrl);
  if (!videoId) return null;
  return `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1${autoplay ? '&autoplay=1' : ''}`;
}

/**
 * Combines cinematicPromos array and legacy single youtubeVideoUrl into a clean,
 * deduplicated list of playable YouTube video entries.
 */
export function getCombinedPromoVideos(businessDetails?: any): PromoVideoEntry[] {
  if (!businessDetails || typeof businessDetails !== 'object') return [];

  const result: PromoVideoEntry[] = [];
  const seenVideoIds = new Set<string>();

  const pushEntry = (
    rawUrl: string | undefined,
    rawTitle: string | undefined,
    rawId: string | undefined,
    meta?: Partial<PromoVideoInput>
  ) => {
    const videoId = extractYouTubeVideoId(rawUrl);
    if (!videoId || seenVideoIds.has(videoId)) return;
    seenVideoIds.add(videoId);
    const safeThumb =
      typeof meta?.thumbnailUrl === 'string' && meta.thumbnailUrl.startsWith('https://')
        ? meta.thumbnailUrl
        : `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
    result.push({
      id: rawId || `yt-${videoId}`,
      title: (rawTitle || '').trim() || `Featured Video #${result.length + 1}`,
      youtubeUrl: (rawUrl || '').trim(),
      videoId,
      embedUrl: `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1`,
      thumbnailUrl: safeThumb,
      channelName: typeof meta?.channelName === 'string' ? meta.channelName.trim() || undefined : undefined,
      channelUrl:
        typeof meta?.channelUrl === 'string' && meta.channelUrl.startsWith('https://')
          ? meta.channelUrl
          : undefined,
      channelAvatar:
        typeof meta?.channelAvatar === 'string' && meta.channelAvatar.startsWith('https://')
          ? meta.channelAvatar
          : undefined,
      publishedAt: typeof meta?.publishedAt === 'string' ? meta.publishedAt : undefined,
      viewCount: typeof meta?.viewCount === 'number' && Number.isFinite(meta.viewCount) ? meta.viewCount : undefined,
      importedFrom: meta?.importedFrom,
    });
  };

  if (Array.isArray(businessDetails.cinematicPromos)) {
    businessDetails.cinematicPromos.forEach((item: PromoVideoInput, idx: number) => {
      if (item && typeof item === 'object') {
        pushEntry(item.youtubeUrl, item.title, item.id || `promo-${idx}`, item);
      }
    });
  }

  if (typeof businessDetails.youtubeVideoUrl === 'string' && businessDetails.youtubeVideoUrl.trim()) {
    pushEntry(
      businessDetails.youtubeVideoUrl,
      businessDetails.youtubeVideoTitle || 'Featured Promo Video',
      'legacy-youtube-promo',
      {
        channelName: businessDetails.youtubeChannelName || businessDetails.name || undefined,
      }
    );
  }

  return result;
}

interface PromoVideoSliderProps {
  videos: PromoVideoEntry[];
  businessName?: string;
  onManageVideos?: () => void;
}

export function PromoVideoSlider({ videos, businessName, onManageVideos }: PromoVideoSliderProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [playingVideoId, setPlayingVideoId] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [failedThumbIds, setFailedThumbIds] = useState<Record<string, boolean>>({});
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const safeVideos = useMemo(() => (Array.isArray(videos) ? videos : []), [videos]);

  useEffect(() => {
    if (activeIndex >= safeVideos.length && safeVideos.length > 0) {
      setActiveIndex(0);
    }
  }, [safeVideos.length, activeIndex]);

  const scrollToSlide = (targetIndex: number) => {
    if (!safeVideos.length) return;
    const wrapped = (targetIndex + safeVideos.length) % safeVideos.length;
    setActiveIndex(wrapped);
    const container = scrollRef.current;
    if (!container) return;
    const child = container.children[wrapped] as HTMLElement | undefined;
    if (child) {
      container.scrollTo({
        left: child.offsetLeft - container.offsetLeft,
        behavior: 'smooth',
      });
    }
  };

  // Gentle auto-slide when multiple videos exist and user is not hovering or watching a video
  useEffect(() => {
    if (safeVideos.length <= 1 || isPaused || playingVideoId) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => {
        const next = (prev + 1) % safeVideos.length;
        const container = scrollRef.current;
        const child = container?.children[next] as HTMLElement | undefined;
        if (container && child) {
          container.scrollTo({
            left: child.offsetLeft - container.offsetLeft,
            behavior: 'smooth',
          });
        }
        return next;
      });
    }, 6000);
    return () => window.clearInterval(timer);
  }, [safeVideos.length, isPaused, playingVideoId]);

  if (safeVideos.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Live Shop Promo Video Slider"
      className="w-full px-1 sm:px-2 pt-4 pb-2"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="rounded-[26px] md:rounded-[16px] border-[3px] border-red-500 bg-gradient-to-b from-[#0b1018] via-[#121926] to-[#0f172a] shadow-[0_12px_28px_rgba(220,38,38,0.2)] overflow-hidden text-white">
        <div className="px-3.5 sm:px-6 py-4 sm:py-5 space-y-3.5">
        {/* Top Slider Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b-2 border-white/15">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Desktop Window Traffic Dots */}
            <span className="hidden md:flex items-center gap-1.5 mr-1 shrink-0" aria-hidden="true">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F56] border border-white/25" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#FFBD2E] border border-white/25" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#27C93F] border border-white/25" />
            </span>
            <span className="h-8 w-8 rounded-xl bg-red-600 text-white border-2 border-white/30 flex items-center justify-center shadow-md shrink-0">
              <Youtube className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-xs sm:text-sm font-black uppercase tracking-wider text-white truncate">
                  {businessName ? `${businessName} — Promo Videos` : 'Featured Promo Videos'}
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-red-500/20 border border-red-400/50 text-red-200 text-[10px] font-black uppercase shrink-0">
                  {safeVideos.length} {safeVideos.length === 1 ? 'Video' : 'Videos'}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 font-medium hidden sm:block">
                Tap any video to play directly inside Live Shop
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onManageVideos && (
              <button
                type="button"
                onClick={onManageVideos}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border-2 border-white/25 text-[11px] font-bold text-white transition-colors"
              >
                <Plus className="w-3.5 h-3.5 text-red-300" />
                <span className="hidden sm:inline">Add Video</span>
              </button>
            )}

            {safeVideos.length > 1 && (
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-black text-slate-300 px-1.5">
                  {activeIndex + 1} / {safeVideos.length}
                </span>
                <button
                  type="button"
                  onClick={() => scrollToSlide(activeIndex - 1)}
                  aria-label="Previous video"
                  className="h-8 w-8 rounded-lg bg-white/10 hover:bg-red-600 text-white border-2 border-white/25 flex items-center justify-center transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSlide(activeIndex + 1)}
                  aria-label="Next video"
                  className="h-8 w-8 rounded-lg bg-white/10 hover:bg-red-600 text-white border-2 border-white/25 flex items-center justify-center transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Horizontal Video Slider Track */}
        <div
          ref={scrollRef}
          onScroll={() => {
            const container = scrollRef.current;
            if (!container || safeVideos.length <= 1) return;
            const children = Array.from(container.children) as HTMLElement[];
            let nearest = 0;
            let minDist = Infinity;
            children.forEach((child, idx) => {
              const dist = Math.abs(child.offsetLeft - container.offsetLeft - container.scrollLeft);
              if (dist < minDist) {
                minDist = dist;
                nearest = idx;
              }
            });
            setActiveIndex(nearest);
          }}
          className={cn(
            'flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
            safeVideos.length === 1 && 'justify-center'
          )}
        >
          {safeVideos.map((video, idx) => {
            const isPlaying = playingVideoId === video.id;
            const thumbFailed = Boolean(failedThumbIds[video.videoId]);
            const cardThemes = [
              { border: '#EF4444', barBg: '#2A0F14', accent: '#FCA5A5', playBg: '#DC2626' },
              { border: '#38BDF8', barBg: '#0C2236', accent: '#7DD3FC', playBg: '#0284C7' },
              { border: '#34D399', barBg: '#0B2922', accent: '#6EE7B7', playBg: '#059669' },
              { border: '#F472B6', barBg: '#2D1023', accent: '#F9A8D4', playBg: '#DB2777' },
              { border: '#A78BFA', barBg: '#1D1538', accent: '#C4B5FD', playBg: '#7C3AED' },
              { border: '#FBBF24', barBg: '#2D210B', accent: '#FDE68A', playBg: '#D97706' },
            ];
            const ct = cardThemes[idx % cardThemes.length];

            return (
              <article
                key={video.id}
                className={cn(
                  'snap-center shrink-0 rounded-[26px] md:rounded-[14px] overflow-hidden bg-slate-950 border-[3px] transition-all shadow-[0_8px_22px_rgba(0,0,0,0.45)] flex flex-col',
                  safeVideos.length === 1
                    ? 'w-full max-w-2xl'
                    : 'w-[84vw] sm:w-[440px] md:w-[500px]',
                  activeIndex === idx && 'ring-2 ring-white/40'
                )}
                style={{ borderColor: ct.border }}
              >
                {/* Mobile Device Top Notch Bar (< md) */}
                <div
                  className="md:hidden px-3 pt-2 pb-1.5 flex items-center justify-center shrink-0 border-b border-white/10"
                  style={{ backgroundColor: ct.barBg }}
                >
                  <span className="w-14 h-1.5 rounded-full bg-white/30" />
                </div>

                {/* Desktop Window Title Bar (md+) */}
                <div
                  className="hidden md:flex items-center justify-between gap-2 px-3 py-1.5 border-b-2 shrink-0"
                  style={{
                    backgroundColor: ct.barBg,
                    borderBottomColor: ct.border,
                  }}
                >
                  <span className="flex items-center gap-1.5" aria-hidden="true">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F56] border border-black/25" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FFBD2E] border border-black/25" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#27C93F] border border-black/25" />
                  </span>
                  <span
                    className="text-[10px] font-black uppercase tracking-wider truncate max-w-[260px]"
                    style={{ color: ct.accent }}
                  >
                    {video.channelName || businessName || `Video Window #${idx + 1}`}
                  </span>
                </div>

                {/* Inner Framed Video Screen (Full 4-Sided Border) */}
                <div className="p-2 bg-black/50">
                  <div
                    className="relative aspect-video w-full bg-black rounded-[16px] md:rounded-[8px] border-2 overflow-hidden"
                    style={{ borderColor: ct.border }}
                  >
                    {isPlaying ? (
                      <iframe
                        src={`${video.embedUrl}&autoplay=1`}
                        title={video.title}
                        className="w-full h-full border-0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveIndex(idx);
                          setPlayingVideoId(video.id);
                        }}
                        className="group relative w-full h-full block text-left focus:outline-none"
                        aria-label={`Play ${video.title}`}
                      >
                        {!thumbFailed ? (
                          <img
                            src={video.thumbnailUrl}
                            alt={video.title}
                            onError={() =>
                              setFailedThumbIds((prev) => ({ ...prev, [video.videoId]: true }))
                            }
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-slate-900 via-red-950/60 to-slate-950 flex items-center justify-center">
                            <Film className="w-12 h-12 text-red-400/70" />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/15 group-hover:via-black/10 transition-colors" />

                        {/* Center Play Button */}
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span
                            className="h-14 w-14 sm:h-16 sm:w-16 rounded-full group-hover:scale-110 text-white flex items-center justify-center shadow-[0_8px_28px_rgba(0,0,0,0.55)] border-2 border-white transition-all"
                            style={{ backgroundColor: ct.playBg }}
                          >
                            <Play className="w-6 h-6 sm:w-7 sm:h-7 fill-current ml-0.5" />
                          </span>
                        </div>

                        {/* Slide Index Badge */}
                        <span
                          className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-black/80 border text-[10px] font-black uppercase tracking-wider text-white"
                          style={{ borderColor: ct.border }}
                        >
                          Video #{idx + 1}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Caption Bar */}
                <div
                  className="px-3.5 py-2.5 border-t-2 flex items-center justify-between gap-2.5"
                  style={{
                    backgroundColor: ct.barBg,
                    borderTopColor: 'rgba(255,255,255,0.12)',
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {video.channelAvatar ? (
                      <img
                        src={video.channelAvatar}
                        alt={video.channelName || 'Channel'}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full border-2 object-cover shrink-0 bg-slate-800"
                        style={{ borderColor: ct.border }}
                      />
                    ) : (
                      <span
                        className="w-8 h-8 rounded-full border-2 border-white/40 text-white flex items-center justify-center shrink-0"
                        style={{ backgroundColor: ct.playBg }}
                      >
                        <Youtube className="w-4 h-4" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs sm:text-sm font-extrabold text-white truncate">
                        {video.title}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5 min-w-0">
                        <span className="text-[11px] font-bold truncate" style={{ color: ct.accent }}>
                          {video.channelName || businessName || 'YouTube Channel'}
                        </span>
                        {typeof video.viewCount === 'number' && video.viewCount > 0 && (
                          <span className="text-[10px] font-semibold text-slate-300 shrink-0">
                            • {video.viewCount >= 1_000_000
                              ? `${(video.viewCount / 1_000_000).toFixed(1)}M`
                              : video.viewCount >= 1_000
                              ? `${(video.viewCount / 1_000).toFixed(1)}K`
                              : video.viewCount.toLocaleString()} views
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (isPlaying) {
                        setPlayingVideoId(null);
                      } else {
                        setActiveIndex(idx);
                        setPlayingVideoId(video.id);
                      }
                    }}
                    className={cn(
                      'px-3 py-1 rounded-lg text-[10px] font-black uppercase shrink-0 border border-white/30 transition-colors',
                      isPlaying
                        ? 'bg-slate-700 hover:bg-slate-600 text-slate-100'
                        : 'text-white hover:brightness-110'
                    )}
                    style={!isPlaying ? { backgroundColor: ct.playBg } : undefined}
                  >
                    {isPlaying ? 'Close' : 'Play'}
                  </button>
                </div>

                {/* Mobile Device Home Indicator Bar (< md) */}
                <div
                  className="md:hidden pb-2 pt-0.5 flex items-center justify-center shrink-0"
                  style={{ backgroundColor: ct.barBg }}
                >
                  <span className="w-16 h-1 rounded-full bg-white/30" />
                </div>
              </article>
            );
          })}
        </div>

        {/* Dot Indicators */}
        {safeVideos.length > 1 && (
          <div className="flex items-center justify-center gap-1.5 pt-0.5">
            {safeVideos.map((video, idx) => (
              <button
                key={video.id}
                type="button"
                onClick={() => scrollToSlide(idx)}
                aria-label={`Go to video ${idx + 1}`}
                className={cn(
                  'h-2 rounded-full transition-all',
                  activeIndex === idx ? 'w-6 bg-red-500' : 'w-2 bg-white/30 hover:bg-white/60'
                )}
              />
            ))}
          </div>
        )}
        </div>
      </div>
    </section>
  );
}
