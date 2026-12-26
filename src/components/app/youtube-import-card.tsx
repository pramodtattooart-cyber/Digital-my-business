'use client';

import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Loader2,
  Plus,
  Search,
  Store,
  Trash2,
  Youtube,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { extractYouTubeVideoId } from '@/components/app/promo-video-slider';

export interface YouTubePromoItem {
  id: string;
  title: string;
  youtubeUrl: string;
  channelName?: string;
  channelUrl?: string;
  channelAvatar?: string;
  thumbnailUrl?: string;
  publishedAt?: string;
  viewCount?: number;
  importedFrom?: 'youtube-api' | 'youtube-public' | 'manual';
}

interface FetchedChannel {
  channelId: string;
  title: string;
  handle?: string;
  channelUrl: string;
  avatarUrl?: string;
  subscriberText?: string;
}

interface FetchedVideo {
  id: string;
  videoId: string;
  title: string;
  youtubeUrl: string;
  thumbnailUrl: string;
  channelName: string;
  channelId?: string;
  channelUrl?: string;
  channelAvatar?: string;
  publishedAt?: string;
  viewCount?: number;
  importedFrom: 'youtube-api' | 'youtube-public';
}

interface YouTubeImportCardProps {
  savedPromos: YouTubePromoItem[];
  defaultChannelHint?: string;
  isSaving?: boolean;
  onSavePromos: (nextList: YouTubePromoItem[], title: string, desc: string) => Promise<void>;
  onOpenLiveShop: () => void;
}

function detectInputMode(raw: string): 'video' | 'channel' | 'name' {
  const t = raw.trim();
  if (!t) return 'name';
  if (extractYouTubeVideoId(t)) return 'video';
  if (/youtube\.com\/(channel\/|@|c\/|user\/)|^@[A-Za-z0-9._-]+|^UC[A-Za-z0-9_-]{22}$/i.test(t)) {
    return 'channel';
  }
  return 'name';
}

function formatViews(v?: number): string {
  if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) return '';
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M views`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(1)}K views`;
  return `${v.toLocaleString()} views`;
}

export default function YouTubeImportCard({
  savedPromos,
  defaultChannelHint,
  isSaving,
  onSavePromos,
  onOpenLiveShop,
}: YouTubeImportCardProps) {
  const [query, setQuery] = useState(defaultChannelHint || '');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [sourceLabel, setSourceLabel] = useState('');
  const [activeChannel, setActiveChannel] = useState<FetchedChannel | null>(null);
  const [channelMatches, setChannelMatches] = useState<FetchedChannel[]>([]);
  const [results, setResults] = useState<FetchedVideo[]>([]);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState('');
  const [showSavedVideos, setShowSavedVideos] = useState(false);

  const inputMode = useMemo(() => detectInputMode(query), [query]);

  const savedVideoIds = useMemo(() => {
    const set = new Set<string>();
    for (const p of savedPromos) {
      const vid = extractYouTubeVideoId(p.youtubeUrl);
      if (vid) set.add(vid);
    }
    return set;
  }, [savedPromos]);

  const selectedCount = useMemo(
    () => results.filter((v) => selectedIds[v.videoId]).length,
    [results, selectedIds]
  );

  const runImport = async (overrideQuery?: string) => {
    const target = (overrideQuery ?? query).trim();
    if (!target) {
      setErrorMsg('YouTube Channel Name, @handle, ya Video Link daalein.');
      return;
    }
    setIsLoading(true);
    setErrorMsg('');
    setNotice('');
    try {
      const res = await fetch('/api/youtube/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: target, maxResults: 12 }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        setErrorMsg(data?.error || 'YouTube data import nahi ho paya. Link ya naam check karein.');
        setResults([]);
        setChannelMatches([]);
        setActiveChannel(null);
        return;
      }

      const vids: FetchedVideo[] = Array.isArray(data.videos) ? data.videos : [];
      setResults(vids);
      setActiveChannel(data.channel || null);
      setChannelMatches(Array.isArray(data.channels) ? data.channels : []);
      setSourceLabel(
        data.source === 'youtube-api' ? 'YouTube Data API v3' : 'YouTube Live Feed'
      );

      // Auto-select all fetched videos that aren't already saved
      const nextSel: Record<string, boolean> = {};
      vids.forEach((v) => {
        if (!savedVideoIds.has(v.videoId)) nextSel[v.videoId] = true;
      });
      setSelectedIds(nextSel);

      if (vids.length === 0) {
        setErrorMsg('Channel mila par public videos nahi mile. Koi aur channel ya video link try karein.');
      }
    } catch {
      setErrorMsg('Network error while importing from YouTube.');
    } finally {
      setIsLoading(false);
    }
  };

  const toggleSelect = (videoId: string) => {
    setSelectedIds((prev) => ({ ...prev, [videoId]: !prev[videoId] }));
  };

  const toggleSelectAll = () => {
    const allSelected = results.length > 0 && results.every((v) => selectedIds[v.videoId]);
    const next: Record<string, boolean> = {};
    if (!allSelected) {
      results.forEach((v) => {
        next[v.videoId] = true;
      });
    }
    setSelectedIds(next);
  };

  const addVideosToLiveShop = async (videosToAdd: FetchedVideo[]) => {
    if (videosToAdd.length === 0) return;
    const nextList: YouTubePromoItem[] = [...savedPromos];
    let added = 0;

    for (const v of videosToAdd) {
      const existsIdx = nextList.findIndex(
        (item) => extractYouTubeVideoId(item.youtubeUrl) === v.videoId
      );
      const entry: YouTubePromoItem = {
        id: `yt-${v.videoId}`,
        title: v.title,
        youtubeUrl: v.youtubeUrl,
        channelName: v.channelName,
        channelUrl: v.channelUrl,
        channelAvatar: v.channelAvatar,
        thumbnailUrl: v.thumbnailUrl,
        publishedAt: v.publishedAt,
        viewCount: v.viewCount,
        importedFrom: v.importedFrom,
      };
      if (existsIdx >= 0) {
        nextList[existsIdx] = { ...nextList[existsIdx], ...entry };
      } else {
        nextList.push(entry);
        added++;
      }
    }

    await onSavePromos(
      nextList,
      added > 0 ? `${added} YouTube Video${added > 1 ? 's' : ''} Live!` : 'YouTube Videos Updated',
      'My Catalogue & Live Shop video slider mein thumbnail, title aur channel name ke saath show ho raha hai.'
    );
    setNotice(
      added > 0
        ? `✓ ${added} video${added > 1 ? 's' : ''} My Catalogue / Live Shop par live ho gaya!`
        : '✓ Selected videos updated on Live Shop!'
    );
  };

  const removeSavedVideo = async (id: string) => {
    const filtered = savedPromos.filter((p) => p.id !== id);
    await onSavePromos(
      filtered,
      'Video Removed',
      'Live Shop / My Catalogue YouTube slider se hata diya gaya.'
    );
  };

  return (
    <section className="bg-gradient-to-b from-white via-[#FFF7F7] to-[#FEE2E2] border-[3px] border-[#DC2626] border-b-[8px] border-b-[#7F1D1D] rounded-[26px] shadow-[0_10px_24px_rgba(220,38,38,0.16)] overflow-hidden">
      {/* Bold 3D Header */}
      <div className="bg-gradient-to-r from-[#DC2626] via-[#B91C1C] to-[#7F1D1D] text-white px-4 py-3.5 border-b-[3px] border-[#0F172A] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-white text-[#DC2626] border-2 border-[#0F172A] flex items-center justify-center shrink-0 shadow-sm">
            <Youtube className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-black uppercase tracking-wide leading-tight truncate">
              YouTube Data Import
            </h2>
            <p className="text-[11px] font-bold text-red-100 truncate">
              Channel Name ya Video Link se Live Shop par import karein
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenLiveShop}
          className="h-8 px-2.5 rounded-xl bg-black hover:bg-slate-900 border-2 border-white/30 text-white font-black text-[10px] uppercase tracking-wider shrink-0 inline-flex items-center gap-1 cursor-pointer"
        >
          <Store className="w-3.5 h-3.5 text-[#FDE047]" />
          Live Shop
        </button>
      </div>

      <div className="p-3.5 space-y-3">
        {/* Search / URL Import Form */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-[10.5px] font-black uppercase text-[#7F1D1D]">
              Channel Name / @handle / Video Link
            </label>
            <span className="px-2 py-0.5 rounded-md bg-white border border-red-300 text-[9.5px] font-black uppercase text-[#B91C1C]">
              {inputMode === 'video'
                ? '🎬 Video Link'
                : inputMode === 'channel'
                ? '📺 Channel URL'
                : '🔎 Channel Name'}
            </span>
          </div>

          <div className="flex gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void runImport();
                  }
                }}
                placeholder="e.g. Pramod Mehandi Arts ya youtube.com/watch?v=..."
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-white border-2 border-[#FCA5A5] border-b-[4px] border-b-[#DC2626] focus:border-[#991B1B] text-xs font-extrabold text-[#0F172A] focus:outline-none"
              />
            </div>
            <button
              type="button"
              disabled={isLoading}
              onClick={() => void runImport()}
              className="h-10 px-3.5 rounded-xl bg-gradient-to-b from-[#EF4444] to-[#B91C1C] border-2 border-b-[4px] border-[#0F172A] text-white font-black text-xs uppercase tracking-wide inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60 active:translate-y-0.5"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>{isLoading ? 'Importing' : 'Import'}</span>
            </button>
          </div>
        </div>

        {/* Status / Error Feedback */}
        {errorMsg && (
          <div className="px-3 py-2 rounded-xl bg-rose-100 border-2 border-[#DC2626] text-[#7F1D1D] text-xs font-extrabold">
            {errorMsg}
          </div>
        )}
        {notice && (
          <div className="px-3 py-2 rounded-xl bg-emerald-100 border-2 border-[#059669] text-[#064E3B] text-xs font-black flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {notice}
            </span>
            <button
              type="button"
              onClick={onOpenLiveShop}
              className="underline font-black shrink-0 cursor-pointer"
            >
              View →
            </button>
          </div>
        )}

        {/* Matched Channel Switcher Chips */}
        {channelMatches.length > 1 && (
          <div className="space-y-1">
            <p className="text-[10px] font-black uppercase text-slate-700">
              Matching Channels (click to switch):
            </p>
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {channelMatches.map((ch) => {
                const isActive = activeChannel?.channelId === ch.channelId;
                return (
                  <button
                    key={ch.channelId || ch.title}
                    type="button"
                    onClick={() => void runImport(ch.channelId || ch.channelUrl)}
                    className={cn(
                      'px-2.5 py-1.5 rounded-xl border-2 text-[10px] font-black inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition',
                      isActive
                        ? 'bg-[#DC2626] text-white border-[#0F172A]'
                        : 'bg-white text-[#0F172A] border-[#FCA5A5] hover:border-[#DC2626]'
                    )}
                  >
                    {ch.avatarUrl && (
                      <img
                        src={ch.avatarUrl}
                        alt={ch.title}
                        referrerPolicy="no-referrer"
                        className="w-4 h-4 rounded-full object-cover"
                      />
                    )}
                    <span className="max-w-[120px] truncate">{ch.title}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Active Channel Profile Strip */}
        {activeChannel && (
          <div className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-white border-2 border-[#0F172A] shadow-sm">
            <div className="flex items-center gap-2.5 min-w-0">
              {activeChannel.avatarUrl ? (
                <img
                  src={activeChannel.avatarUrl}
                  alt={activeChannel.title}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full border-2 border-[#DC2626] object-cover shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-[#DC2626] text-white flex items-center justify-center shrink-0">
                  <Youtube className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-black text-[#0F172A] truncate">{activeChannel.title}</p>
                <p className="text-[10px] font-bold text-slate-600 truncate">
                  {activeChannel.subscriberText || activeChannel.handle || sourceLabel}
                </p>
              </div>
            </div>
            {activeChannel.channelUrl && (
              <a
                href={activeChannel.channelUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-red-100 border border-slate-300 text-slate-800 shrink-0"
                title="Open YouTube Channel"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        )}

        {/* Fetched Videos Preview + Multi-Select Import */}
        {results.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={toggleSelectAll}
                className="text-[10.5px] font-black uppercase text-[#7F1D1D] underline cursor-pointer"
              >
                {results.every((v) => selectedIds[v.videoId]) ? 'Unselect All' : 'Select All'} (
                {results.length})
              </button>
              <button
                type="button"
                disabled={selectedCount === 0 || isSaving}
                onClick={() =>
                  void addVideosToLiveShop(results.filter((v) => selectedIds[v.videoId]))
                }
                className="h-8 px-3 rounded-xl bg-gradient-to-b from-[#34D399] to-[#059669] border-2 border-b-[4px] border-[#064E3B] text-white font-black text-[10px] uppercase inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                {isSaving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                Add {selectedCount} to Live Shop
              </button>
            </div>

            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1 custom-scrollbar">
              {results.map((vid) => {
                const isSelected = Boolean(selectedIds[vid.videoId]);
                const alreadySaved = savedVideoIds.has(vid.videoId);
                return (
                  <div
                    key={vid.videoId}
                    className={cn(
                      'flex items-center gap-2.5 p-2 rounded-xl border-2 bg-white transition',
                      isSelected ? 'border-[#059669] bg-emerald-50/40' : 'border-slate-200'
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSelect(vid.videoId)}
                      className={cn(
                        'w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 cursor-pointer',
                        isSelected
                          ? 'bg-[#059669] border-[#064E3B] text-white'
                          : 'bg-white border-slate-400'
                      )}
                      aria-label={`Select ${vid.title}`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </button>

                    <img
                      src={vid.thumbnailUrl}
                      alt={vid.title}
                      referrerPolicy="no-referrer"
                      className="w-20 h-12 rounded-lg object-cover border border-slate-300 shrink-0 bg-slate-900"
                    />

                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-black text-[#0F172A] line-clamp-2 leading-tight">
                        {vid.title}
                      </p>
                      <p className="text-[10px] font-extrabold text-[#B91C1C] truncate mt-0.5">
                        {vid.channelName}
                        {vid.viewCount ? ` • ${formatViews(vid.viewCount)}` : ''}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => void addVideosToLiveShop([vid])}
                      className={cn(
                        'h-7 px-2 rounded-lg text-[10px] font-black uppercase border shrink-0 cursor-pointer',
                        alreadySaved
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-400'
                          : 'bg-[#DC2626] text-white border-[#7F1D1D] hover:bg-[#B91C1C]'
                      )}
                    >
                      {alreadySaved ? 'Live ✓' : 'Add'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Currently Live on My Catalogue / Live Shop (Collapsed behind More View button) */}
        <div className="pt-2 border-t-2 border-red-200 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowSavedVideos((prev) => !prev)}
              className="flex-1 h-10 px-3 rounded-xl border-2 border-[#0F172A] border-b-[4px] bg-white hover:bg-red-50 active:translate-y-0.5 active:border-b-2 transition-all flex items-center justify-between gap-2 text-left cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <Youtube className="w-4 h-4 text-[#DC2626] shrink-0" />
                <span className="text-[11px] font-black uppercase text-[#0F172A] truncate">
                  Live Shop Videos ({savedPromos.length})
                </span>
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase text-[#DC2626] shrink-0">
                {showSavedVideos ? (
                  <>
                    Hide <ChevronUp className="w-3.5 h-3.5 stroke-[3]" />
                  </>
                ) : (
                  <>
                    More View <ChevronDown className="w-3.5 h-3.5 stroke-[3]" />
                  </>
                )}
              </span>
            </button>
            <button
              type="button"
              onClick={onOpenLiveShop}
              className="h-10 px-2.5 rounded-xl border-2 border-[#1D4ED8] bg-blue-50 hover:bg-blue-100 text-[10px] font-black uppercase text-[#1D4ED8] shrink-0 cursor-pointer"
            >
              Live →
            </button>
          </div>

          {showSavedVideos && (
            savedPromos.length === 0 ? (
              <p className="text-[11px] font-bold text-slate-600 bg-white/80 rounded-xl border border-dashed border-red-300 p-2.5 text-center">
                Abhi koi video imported nahi hai — upar channel name ya video link daal kar Import karein!
              </p>
            ) : (
              <div className="space-y-1.5 max-h-[260px] overflow-y-auto pr-1 custom-scrollbar">
                {savedPromos.map((p) => {
                  const vid = extractYouTubeVideoId(p.youtubeUrl);
                  const thumb =
                    p.thumbnailUrl || (vid ? `https://i.ytimg.com/vi/${vid}/hqdefault.jpg` : '');
                  return (
                    <div
                      key={p.id}
                      className="flex items-center gap-2 p-1.5 rounded-xl bg-white border border-red-200"
                    >
                      {thumb && (
                        <img
                          src={thumb}
                          alt={p.title}
                          referrerPolicy="no-referrer"
                          className="w-12 h-8 rounded-md object-cover border border-slate-200 shrink-0"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-[10.5px] font-black text-[#0F172A] truncate">{p.title}</p>
                        <p className="text-[9.5px] font-extrabold text-[#B91C1C] truncate">
                          {p.channelName || 'YouTube Video'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => void removeSavedVideo(p.id)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 shrink-0 cursor-pointer"
                        title="Remove from Live Shop"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )
          )}
        </div>
      </div>
    </section>
  );
}
