'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  Film,
  ImagePlus,
  Instagram,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAppState } from '@/context/app-state-provider';
import { useFirebase, useUser } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import {
  buildInstagramProfileEmbedUrl,
  buildInstagramProfileUrl,
  formatCompactCount,
  normalizeInstagramUsername,
  parseBulkInstagramVideoUrls,
  parseInstagramVideoUrl,
  resolveVideoThumbnailSrc,
  type InstagramShowcase,
  type InstagramVideoItem,
} from '@/lib/instagram-utils';

const MAX_VIDEOS_PER_SLIDER = 10;

function VideoThumbnailCard({
  video,
  index,
  rankLabel,
  username,
  onPlay,
}: {
  video: InstagramVideoItem;
  index: number;
  rankLabel?: string;
  username?: string;
  onPlay: (video: InstagramVideoItem) => void;
}) {
  const [thumbFailed, setThumbFailed] = useState(false);
  const thumbSrc = useMemo(() => resolveVideoThumbnailSrc(video), [video]);

  useEffect(() => {
    setThumbFailed(false);
  }, [thumbSrc]);

  const viewsText = formatCompactCount(video.viewsCount);
  const likesText = formatCompactCount(video.likesCount);

  return (
    <article className="w-[196px] sm:w-[224px] shrink-0 snap-start rounded-2xl overflow-hidden bg-white dark:bg-[#0d1117] border border-slate-200 dark:border-white/10 flex flex-col group transition-transform duration-200 hover:-translate-y-0.5">
      <button
        type="button"
        onClick={() => onPlay(video)}
        className="relative w-full aspect-[9/14] bg-slate-900 overflow-hidden text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-600"
        aria-label={`Play ${video.title || `Instagram video ${index + 1}`}`}
      >
        {!thumbFailed ? (
          <img
            src={thumbSrc}
            alt={video.title || `Instagram reel ${index + 1}`}
            loading="lazy"
            onError={() => setThumbFailed(true)}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 bg-gradient-to-br from-slate-900 via-slate-800 to-pink-950 text-white/90 gap-2.5 text-center">
            <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center">
              <Instagram className="w-6 h-6 text-pink-400" />
            </div>
            <p className="text-xs font-semibold line-clamp-2 px-2">
              {video.title || (username ? `@${username}` : 'Instagram Reel')}
            </p>
            <span className="text-[10px] font-mono text-white/60">
              {video.shortcode}
            </span>
          </div>
        )}

        {/* Bottom Scrim for Legible Text */}
        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/85 via-black/40 to-transparent pointer-events-none" />

        {/* Top Row: Rank / Index */}
        <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
          <span className="px-2 py-0.5 rounded-md bg-black/70 backdrop-blur-sm text-white text-[10px] font-bold font-mono tabular-nums tracking-tight">
            {rankLabel || `#${index + 1}`}
          </span>
          <span className="px-2 py-0.5 rounded-md bg-black/65 backdrop-blur-sm text-white/90 text-[10px] font-semibold uppercase tracking-wide">
            {video.mediaType === 'reel' ? 'Reel' : 'Video'}
          </span>
        </div>

        {/* Center Play Trigger */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className="w-12 h-12 rounded-full bg-black/55 group-hover:bg-pink-600 text-white border border-white/30 backdrop-blur-sm flex items-center justify-center shadow-lg transition-all duration-200 group-hover:scale-110">
            <Play className="w-5 h-5 fill-current ml-0.5" />
          </span>
        </div>

        {/* Bottom Overlay Stats inside Thumbnail */}
        <div className="absolute inset-x-3 bottom-2.5 flex items-center justify-between gap-2 text-white pointer-events-none">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold font-mono tabular-nums">
            <Eye className="w-3.5 h-3.5 text-white/90 shrink-0" />
            <span>
              {viewsText
                ? `${viewsText} views`
                : likesText
                ? `${likesText} likes`
                : 'Watch Reel'}
            </span>
          </div>
        </div>
      </button>

      {/* Clean Footer Caption */}
      <div className="p-3 flex items-center justify-between gap-2 border-t border-slate-100 dark:border-white/10">
        <div className="min-w-0 text-left">
          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
            {video.title || video.caption || `Instagram ${video.mediaType === 'reel' ? 'Reel' : 'Video'} ${index + 1}`}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
            {video.caption && video.title && video.caption !== video.title
              ? video.caption
              : username
              ? `@${username}`
              : 'Instagram Video'}
          </p>
        </div>

        <a
          href={video.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-slate-500 hover:text-pink-600 hover:bg-slate-100 dark:hover:bg-white/10 shrink-0 transition-colors"
          title="Open on Instagram"
          aria-label="Open on Instagram"
        >
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </article>
  );
}

function VideoThumbnailSliderRow({
  sectionIndex,
  title,
  subtitle,
  videos,
  isMostViewed,
  username,
  emptyNote,
  onPlayVideo,
  onImportClick,
}: {
  sectionIndex: string;
  title: string;
  subtitle: string;
  videos: InstagramVideoItem[];
  isMostViewed?: boolean;
  username?: string;
  emptyNote: string;
  onPlayVideo: (video: InstagramVideoItem) => void;
  onImportClick: () => void;
}) {
  const sliderRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const visibleVideos = useMemo(() => videos.slice(0, MAX_VIDEOS_PER_SLIDER), [videos]);

  const updateScrollButtons = () => {
    const el = sliderRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  };

  useEffect(() => {
    updateScrollButtons();
    const timer = setTimeout(updateScrollButtons, 250);
    window.addEventListener('resize', updateScrollButtons);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', updateScrollButtons);
    };
  }, [visibleVideos.length]);

  const slide = (direction: 'left' | 'right') => {
    const el = sliderRef.current;
    if (!el) return;
    const distance = Math.max(240, Math.round(el.clientWidth * 0.75));
    el.scrollBy({
      left: direction === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-4 border-b border-slate-200 dark:border-white/10 pb-3">
        <div className="space-y-0.5 text-left">
          <h3 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {sectionIndex}. {title}
          </h3>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>{subtitle}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300">
              {visibleVideos.length}/{MAX_VIDEOS_PER_SLIDER} videos
            </span>
          </div>
        </div>

        {visibleVideos.length > 1 && (
          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => slide('left')}
              disabled={!canScrollLeft}
              className="h-9 w-9 rounded-xl border-slate-200 dark:border-white/15 bg-white dark:bg-[#0d1117] disabled:opacity-40"
              aria-label={`Previous ${title}`}
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => slide('right')}
              disabled={!canScrollRight}
              className="h-9 w-9 rounded-xl border-slate-200 dark:border-white/15 bg-white dark:bg-[#0d1117] disabled:opacity-40"
              aria-label={`Next ${title}`}
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        )}
      </div>

      {visibleVideos.length > 0 ? (
        <div className="relative">
          <div
            ref={sliderRef}
            onScroll={updateScrollButtons}
            className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory scroll-smooth no-scrollbar"
          >
            {visibleVideos.map((video, idx) => (
              <VideoThumbnailCard
                key={`${sectionIndex}-${video.shortcode}`}
                video={video}
                index={idx}
                rankLabel={isMostViewed ? `Top #${idx + 1}` : `#${idx + 1}`}
                username={username}
                onPlay={onPlayVideo}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 bg-slate-50/70 dark:bg-white/[0.02] px-6 py-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 text-left">
            {emptyNote}
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={onImportClick}
            className="h-9 px-4 rounded-xl border-slate-300 dark:border-white/20 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 mr-1.5" /> Import Videos
          </Button>
        </div>
      )}
    </div>
  );
}

export type InstagramSliderLocation = 'businessProfile' | 'catalogue' | 'liveShop';

export function InstagramVideosShowcase({
  location = 'liveShop',
}: {
  location?: InstagramSliderLocation;
} = {}) {
  const { businessDetails, setBusinessDetails, currentUser } = useAppState();
  const { firestore } = useFirebase();
  const { user } = useUser();
  const { toast } = useToast();

  const showcaseConfig = businessDetails.instagramShowcase;
  const isLocationEnabled =
    showcaseConfig?.displayLocations?.[location] !== undefined
      ? Boolean(showcaseConfig.displayLocations[location])
      : true;
  const isLatestEnabled = showcaseConfig?.enableLatestSlider !== false;
  const isTopEnabled = showcaseConfig?.enableTopSlider !== false;

  const configuredUsername = useMemo(() => {
    return normalizeInstagramUsername(
      businessDetails.instagramShowcase?.username || businessDetails.socialLinks?.instagram || ''
    );
  }, [businessDetails.instagramShowcase?.username, businessDetails.socialLinks?.instagram]);

  const savedLatest = businessDetails.instagramShowcase?.latestVideos || [];
  const savedTop = businessDetails.instagramShowcase?.topVideos || [];
  const bgSyncAttemptedRef = useRef<string | null>(null);

  const [autoFetched, setAutoFetched] = useState<{
    username: string;
    latestVideos: InstagramVideoItem[];
    topVideos: InstagramVideoItem[];
  } | null>(null);
  const [isAutoLoading, setIsAutoLoading] = useState(false);

  // Video Player Modal
  const [playingVideo, setPlayingVideo] = useState<InstagramVideoItem | null>(null);

  // Import & Manage Dialog State
  const [isManageOpen, setIsManageOpen] = useState(false);
  const [draftUsername, setDraftUsername] = useState('');
  const [draftLatest, setDraftLatest] = useState<InstagramVideoItem[]>([]);
  const [draftTop, setDraftTop] = useState<InstagramVideoItem[]>([]);

  // Single-add inputs
  const [newLatestUrl, setNewLatestUrl] = useState('');
  const [newLatestTitle, setNewLatestTitle] = useState('');
  const [newLatestViews, setNewLatestViews] = useState('');
  const [newTopUrl, setNewTopUrl] = useState('');
  const [newTopTitle, setNewTopTitle] = useState('');
  const [newTopViews, setNewTopViews] = useState('');

  // Bulk import inputs (up to 10 links at once)
  const [showBulkLatest, setShowBulkLatest] = useState(false);
  const [bulkLatestText, setBulkLatestText] = useState('');
  const [showBulkTop, setShowBulkTop] = useState(false);
  const [bulkTopText, setBulkTopText] = useState('');

  const [isFetchingModal, setIsFetchingModal] = useState(false);
  const [isAddingRow, setIsAddingRow] = useState<'latest' | 'top' | null>(null);
  const [isSavingModal, setIsSavingModal] = useState(false);
  const [modalNotice, setModalNotice] = useState<string | null>(null);

  // Automatically attempt public video import once when vendor has an Instagram ID but no saved videos yet
  useEffect(() => {
    if (!configuredUsername) return;
    if (savedLatest.length > 0 || savedTop.length > 0) return;
    if (autoFetched?.username === configuredUsername) return;

    let cancelled = false;
    setIsAutoLoading(true);

    fetch(`/api/instagram/profile-videos?username=${encodeURIComponent(configuredUsername)}`, {
      cache: 'no-store',
    })
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        setAutoFetched({
          username: configuredUsername,
          latestVideos: Array.isArray(data?.latestVideos)
            ? data.latestVideos.slice(0, MAX_VIDEOS_PER_SLIDER)
            : [],
          topVideos: Array.isArray(data?.topVideos)
            ? data.topVideos.slice(0, MAX_VIDEOS_PER_SLIDER)
            : [],
        });
      })
      .catch(() => {
        if (!cancelled) {
          setAutoFetched({ username: configuredUsername, latestVideos: [], topVideos: [] });
        }
      })
      .finally(() => {
        if (!cancelled) setIsAutoLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [configuredUsername, savedLatest.length, savedTop.length, autoFetched?.username]);

  // Automatic Background Sync when connected via Official Instagram OAuth and cache is stale
  useEffect(() => {
    if (!isLocationEnabled) return;
    if (showcaseConfig?.connectionStatus !== 'connected') return;
    if (showcaseConfig?.autoSyncEnabled === false) return;

    const intervalMinutes = Math.max(5, Number(showcaseConfig?.autoSyncIntervalMinutes) || 30);
    const lastSyncedMs = showcaseConfig?.lastSyncedAt
      ? new Date(showcaseConfig.lastSyncedAt).getTime()
      : 0;
    const isStale = !lastSyncedMs || Date.now() - lastSyncedMs >= intervalMinutes * 60 * 1000;
    const syncKey = `${configuredUsername}_${Math.floor(Date.now() / (intervalMinutes * 60 * 1000))}`;

    if (!isStale || bgSyncAttemptedRef.current === syncKey) return;
    bgSyncAttemptedRef.current = syncKey;

    let cancelled = false;
    (async () => {
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (user && typeof user.getIdToken === 'function') {
          const tok = await user.getIdToken().catch(() => '');
          if (tok) headers['Authorization'] = `Bearer ${tok}`;
        }
        const res = await fetch('/api/instagram/sync', {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({ force: false, trigger: 'auto' }),
        });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (!data?.ok || cancelled) return;

        const nextLatest = Array.isArray(data.latestVideos)
          ? data.latestVideos.slice(0, MAX_VIDEOS_PER_SLIDER)
          : savedLatest;
        const nextTop = Array.isArray(data.topVideos)
          ? data.topVideos.slice(0, MAX_VIDEOS_PER_SLIDER)
          : savedTop;

        const nextShowcase: InstagramShowcase = {
          ...(showcaseConfig || { username: configuredUsername, latestVideos: [], topVideos: [] }),
          username: data.username || configuredUsername,
          profileUrl: data.profileUrl || buildInstagramProfileUrl(data.username || configuredUsername),
          latestVideos: nextLatest,
          topVideos: nextTop,
          lastSyncedAt: data.lastSyncedAt || new Date().toISOString(),
          metricsAvailable: Boolean(data.metricsAvailable),
          metricsMessage: data.metricsMessage,
          connectionStatus: 'connected',
          syncSource: 'oauth',
        };
        const nextBusinessDetails = {
          ...businessDetails,
          instagramShowcase: nextShowcase,
        };
        setBusinessDetails(nextBusinessDetails);

        const effectiveUid = user?.uid || currentUser?.uid;
        if (firestore && effectiveUid && user && !user.isAnonymous) {
          await setDoc(
            doc(firestore, 'users', effectiveUid),
            { businessDetails: nextBusinessDetails, updatedAt: serverTimestamp() },
            { merge: true }
          );
        }
      } catch {
        // Silent background sync failure — keep cached videos visible
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    businessDetails,
    configuredUsername,
    currentUser?.uid,
    firestore,
    isLocationEnabled,
    savedLatest,
    savedTop,
    setBusinessDetails,
    showcaseConfig,
    user,
  ]);

  const latestVideos = useMemo(() => {
    const list =
      savedLatest.length > 0
        ? savedLatest
        : autoFetched?.username === configuredUsername
        ? autoFetched.latestVideos
        : [];
    return [...list]
      .sort((a, b) => {
        const ta = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
        const tb = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
        return tb - ta;
      })
      .slice(0, MAX_VIDEOS_PER_SLIDER);
  }, [savedLatest, autoFetched, configuredUsername]);

  const topVideos = useMemo(() => {
    const list =
      savedTop.length > 0
        ? savedTop
        : autoFetched?.username === configuredUsername
        ? autoFetched.topVideos
        : [];
    return [...list]
      .sort((a, b) => (b.viewsCount || 0) - (a.viewsCount || 0))
      .slice(0, MAX_VIDEOS_PER_SLIDER);
  }, [savedTop, autoFetched, configuredUsername]);

  const profileUrl = buildInstagramProfileUrl(configuredUsername);
  const profileEmbedUrl = buildInstagramProfileEmbedUrl(configuredUsername);

  const openManageDialog = () => {
    setDraftUsername(configuredUsername || businessDetails.socialLinks?.instagram || '');
    setDraftLatest([...latestVideos].slice(0, MAX_VIDEOS_PER_SLIDER));
    setDraftTop([...topVideos].slice(0, MAX_VIDEOS_PER_SLIDER));
    setNewLatestUrl('');
    setNewLatestTitle('');
    setNewLatestViews('');
    setNewTopUrl('');
    setNewTopTitle('');
    setNewTopViews('');
    setShowBulkLatest(false);
    setBulkLatestText('');
    setShowBulkTop(false);
    setBulkTopText('');
    setModalNotice(null);
    setIsManageOpen(true);
  };

  const enrichVideoMeta = async (
    item: InstagramVideoItem,
    customTitle?: string,
    customViews?: number
  ): Promise<InstagramVideoItem> => {
    try {
      const res = await fetch(
        `/api/instagram/video-meta?url=${encodeURIComponent(item.url)}`,
        { cache: 'no-store' }
      );
      if (res.ok) {
        const data = await res.json();
        if (data?.ok && data.video) {
          return {
            ...item,
            title: customTitle?.trim() || data.video.title || item.title,
            thumbnailUrl: data.video.thumbnailUrl || item.thumbnailUrl,
            viewsCount: customViews || data.video.viewsCount || item.viewsCount,
            likesCount: data.video.likesCount || item.likesCount,
          };
        }
      }
    } catch {
      // Keep parsed fallback thumbnail URL
    }
    return {
      ...item,
      title: customTitle?.trim() || item.title,
      viewsCount: customViews || item.viewsCount,
    };
  };

  const handleModalAutoFetch = async () => {
    const clean = normalizeInstagramUsername(draftUsername);
    if (!clean) {
      toast({
        variant: 'destructive',
        title: 'Instagram ID Required',
        description: 'Valid Instagram username enter karein (e.g. @yourshop).',
      });
      return;
    }

    setIsFetchingModal(true);
    setModalNotice(null);
    try {
      const res = await fetch(
        `/api/instagram/profile-videos?username=${encodeURIComponent(clean)}`,
        { cache: 'no-store' }
      );
      const data = await res.json();
      if (data?.ok) {
        const fetchedLatest: InstagramVideoItem[] = Array.isArray(data.latestVideos)
          ? data.latestVideos.slice(0, MAX_VIDEOS_PER_SLIDER)
          : [];
        const fetchedTop: InstagramVideoItem[] = Array.isArray(data.topVideos)
          ? data.topVideos.slice(0, MAX_VIDEOS_PER_SLIDER)
          : [];

        if (fetchedLatest.length > 0) setDraftLatest(fetchedLatest);
        if (fetchedTop.length > 0) setDraftTop(fetchedTop);

        if (fetchedLatest.length > 0 || fetchedTop.length > 0) {
          toast({
            title: 'Instagram Videos Imported',
            description: `${fetchedLatest.length} Latest & ${fetchedTop.length} Most Viewed videos thumbnail ke sath import ho gaye.`,
          });
        } else {
          setModalNotice(
            `@${clean} verified. Instagram direct auto-import server se restricted hai — neeche 10 Latest aur 10 Most Viewed Reel links paste karke import karein (thumbnails automatically fetch ho jayenge).`
          );
        }
      }
    } catch {
      setModalNotice('Auto-import abhi available nahi hai — neeche Reel links paste karke import karein.');
    } finally {
      setIsFetchingModal(false);
    }
  };

  const addDraftVideo = async (row: 'latest' | 'top') => {
    const url = row === 'latest' ? newLatestUrl : newTopUrl;
    const title = row === 'latest' ? newLatestTitle : newTopTitle;
    const viewsRaw = row === 'latest' ? newLatestViews : newTopViews;
    const parsedViews = Number(viewsRaw.replace(/[^\d]/g, ''));
    const validViews = Number.isFinite(parsedViews) && parsedViews > 0 ? parsedViews : undefined;

    const parsed = parseInstagramVideoUrl(url, title, { viewsCount: validViews });
    if (!parsed) {
      toast({
        variant: 'destructive',
        title: 'Invalid Instagram Link',
        description: 'Valid Instagram Reel ya Video URL paste karein (instagram.com/reel/...).',
      });
      return;
    }

    const currentList = row === 'latest' ? draftLatest : draftTop;
    if (currentList.some((v) => v.shortcode === parsed.shortcode)) {
      toast({ title: 'Already Added', description: 'Yeh video is slider me pehle se added hai.' });
      return;
    }
    if (currentList.length >= MAX_VIDEOS_PER_SLIDER) {
      toast({
        variant: 'destructive',
        title: `Max ${MAX_VIDEOS_PER_SLIDER} Videos`,
        description: `Is slider me maximum ${MAX_VIDEOS_PER_SLIDER} videos rakh sakte hain.`,
      });
      return;
    }

    setIsAddingRow(row);
    try {
      const enriched = await enrichVideoMeta(parsed, title, validViews);
      if (row === 'latest') {
        setDraftLatest((prev) => [enriched, ...prev].slice(0, MAX_VIDEOS_PER_SLIDER));
        setNewLatestUrl('');
        setNewLatestTitle('');
        setNewLatestViews('');
      } else {
        setDraftTop((prev) =>
          [...prev, enriched]
            .sort((a, b) => (b.viewsCount || 0) - (a.viewsCount || 0))
            .slice(0, MAX_VIDEOS_PER_SLIDER)
        );
        setNewTopUrl('');
        setNewTopTitle('');
        setNewTopViews('');
      }
    } finally {
      setIsAddingRow(null);
    }
  };

  const handleBulkImport = async (row: 'latest' | 'top') => {
    const rawText = row === 'latest' ? bulkLatestText : bulkTopText;
    const currentList = row === 'latest' ? draftLatest : draftTop;
    const remainingSlots = MAX_VIDEOS_PER_SLIDER - currentList.length;

    if (remainingSlots <= 0) {
      toast({
        variant: 'destructive',
        title: `Limit Reached (${MAX_VIDEOS_PER_SLIDER}/${MAX_VIDEOS_PER_SLIDER})`,
        description: 'Naya video import karne ke liye pehle koi purana video remove karein.',
      });
      return;
    }

    const parsedItems = parseBulkInstagramVideoUrls(rawText, MAX_VIDEOS_PER_SLIDER).filter(
      (item) => !currentList.some((existing) => existing.shortcode === item.shortcode)
    ).slice(0, remainingSlots);

    if (parsedItems.length === 0) {
      toast({
        variant: 'destructive',
        title: 'No Valid Reel Links Found',
        description: 'Har line me ek valid Instagram Reel/Video URL paste karein.',
      });
      return;
    }

    setIsAddingRow(row);
    try {
      const enriched = await Promise.all(parsedItems.map((item) => enrichVideoMeta(item)));
      if (row === 'latest') {
        setDraftLatest((prev) => [...enriched, ...prev].slice(0, MAX_VIDEOS_PER_SLIDER));
        setBulkLatestText('');
        setShowBulkLatest(false);
      } else {
        setDraftTop((prev) =>
          [...prev, ...enriched]
            .sort((a, b) => (b.viewsCount || 0) - (a.viewsCount || 0))
            .slice(0, MAX_VIDEOS_PER_SLIDER)
        );
        setBulkTopText('');
        setShowBulkTop(false);
      }
      toast({
        title: `${enriched.length} Videos Imported`,
        description: 'Thumbnails ke sath slider list me add ho gaye. Save to My Catalogue click karein.',
      });
    } finally {
      setIsAddingRow(null);
    }
  };

  const handleCustomThumbnailUpload = (
    row: 'latest' | 'top',
    shortcode: string,
    file: File | undefined
  ) => {
    if (!file) return;
    if (file.size > 1_500_000) {
      toast({
        variant: 'destructive',
        title: 'Image Too Large',
        description: 'Thumbnail image 1.5 MB se kam rakhein.',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      if (row === 'latest') {
        setDraftLatest((prev) =>
          prev.map((v) => (v.shortcode === shortcode ? { ...v, thumbnailUrl: dataUrl } : v))
        );
      } else {
        setDraftTop((prev) =>
          prev.map((v) => (v.shortcode === shortcode ? { ...v, thumbnailUrl: dataUrl } : v))
        );
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveModal = async () => {
    const clean = normalizeInstagramUsername(draftUsername);
    const sortedTop = [...draftTop]
      .sort((a, b) => (b.viewsCount || 0) - (a.viewsCount || 0))
      .slice(0, MAX_VIDEOS_PER_SLIDER);

    const nextShowcase: InstagramShowcase = {
      username: clean,
      profileUrl: buildInstagramProfileUrl(clean),
      latestVideos: draftLatest.slice(0, MAX_VIDEOS_PER_SLIDER),
      topVideos: sortedTop,
      lastSyncedAt: new Date().toISOString(),
      syncSource: 'hybrid',
    };

    const nextBusinessDetails = {
      ...businessDetails,
      socialLinks: {
        ...(businessDetails.socialLinks || {}),
        instagram: clean || draftUsername.trim(),
      },
      instagramShowcase: nextShowcase,
    };

    setIsSavingModal(true);
    try {
      setBusinessDetails(nextBusinessDetails);
      const effectiveUid = user?.uid || currentUser?.uid;
      if (firestore && effectiveUid && user && !user.isAnonymous) {
        const userRef = doc(firestore, 'users', effectiveUid);
        await setDoc(
          userRef,
          { businessDetails: nextBusinessDetails, updatedAt: serverTimestamp() },
          { merge: true }
        );
      }
      setIsManageOpen(false);
      toast({
        title: 'Instagram Sliders Saved',
        description: '10 Latest aur 10 Most Viewed videos thumbnail slider me update ho gaye.',
      });
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Save Failed',
        description: err?.message || 'Could not save Instagram videos.',
      });
    } finally {
      setIsSavingModal(false);
    }
  };

  const hasAnyConfig = Boolean(
    configuredUsername || latestVideos.length > 0 || topVideos.length > 0
  );

  // Respect per-location and per-slider vendor visibility controls
  if (!isLocationEnabled || (!isLatestEnabled && !isTopEnabled)) {
    return null;
  }

  // On Business Profile and Catalogue, only show the showcase block once Instagram is configured
  if (location !== 'liveShop' && !hasAnyConfig) {
    return null;
  }

  return (
    <section className={location === 'liveShop' ? 'max-w-[1400px] mx-auto px-4 sm:px-10 py-10 sm:py-14' : 'w-full py-4'}>
      <div className="rounded-3xl bg-white dark:bg-[#161b22] border-2 border-black dark:border-white/15 p-5 sm:p-8 space-y-8 shadow-[4px_4px_0px_#0f172a]">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 text-left">
            <div className="flex items-center gap-2.5 flex-wrap">
              <Instagram className="w-5 h-5 text-pink-600 shrink-0" />
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Instagram Video Showcase
              </h2>
              {showcaseConfig?.connectionStatus === 'connected' && (
                <span className="px-2 py-0.5 rounded-md bg-emerald-100 border border-emerald-700 text-emerald-900 text-[10px] font-black uppercase">
                  Auto-Sync Active
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {configuredUsername ? (
                <>
                  <a
                    href={profileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-pink-600 dark:text-pink-400 hover:underline"
                  >
                    @{configuredUsername}
                  </a>
                  <span aria-hidden="true">·</span>
                  <span>Latest 10 Instagram Videos &amp; Top 10 Most Viewed Videos</span>
                </>
              ) : (
                <span>
                  Connect Instagram in Business Profile Settings to auto-sync 10 Latest Videos and 10 Most Viewed Videos
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {configuredUsername && profileUrl && (
              <Button
                type="button"
                variant="outline"
                asChild
                className="h-10 px-4 rounded-xl border-slate-200 dark:border-white/15 text-xs font-semibold whitespace-nowrap"
              >
                <a href={profileUrl} target="_blank" rel="noopener noreferrer">
                  Open Instagram <ExternalLink className="w-3.5 h-3.5 ml-1.5" />
                </a>
              </Button>
            )}
            <Button
              type="button"
              onClick={openManageDialog}
              className="h-10 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 text-white text-xs font-semibold whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 mr-1.5" />
              {hasAnyConfig ? 'Import / Manage Videos' : 'Import Instagram Videos'}
            </Button>
          </div>
        </div>

        {/* Loading indicator during first automatic check */}
        {isAutoLoading && latestVideos.length === 0 && topVideos.length === 0 && (
          <div className="flex items-center gap-3 py-4 text-sm text-slate-500 dark:text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin text-pink-600" />
            <span>Syncing Instagram videos for @{configuredUsername}...</span>
          </div>
        )}

        {/* Main 2-Line Thumbnail Sliders (Strictly Maximum 10 Videos per Slider) */}
        {hasAnyConfig ? (
          <div className="space-y-10">
            {/* SLIDER 1: LATEST 10 INSTAGRAM VIDEOS */}
            {isLatestEnabled && (
              <VideoThumbnailSliderRow
                sectionIndex="01"
                title="Latest 10 Instagram Videos"
                subtitle={
                  configuredUsername
                    ? `Newest Instagram videos & Reels from @${configuredUsername} (newest first · max 10)`
                    : 'Newest Instagram videos & Reels (max 10)'
                }
                videos={latestVideos}
                username={configuredUsername}
                emptyNote="Connect your Instagram Professional account or click Manage Videos to display up to 10 latest videos here."
                onPlayVideo={setPlayingVideo}
                onImportClick={openManageDialog}
              />
            )}

            {/* SLIDER 2: TOP 10 MOST VIEWED INSTAGRAM VIDEOS */}
            {isTopEnabled && (
              <VideoThumbnailSliderRow
                sectionIndex="02"
                title="Top 10 Most Viewed Instagram Videos"
                subtitle="Sorted by real Instagram view counts (highest views first · max 10)"
                videos={topVideos}
                isMostViewed
                username={configuredUsername}
                emptyNote={
                  showcaseConfig?.metricsAvailable === false
                    ? showcaseConfig?.metricsMessage ||
                      'Video view metrics are currently unavailable from Instagram for this account. Real view counts will appear automatically once Instagram Insights data is available.'
                    : 'No videos with available view metrics yet. Connect an eligible Instagram Business or Creator account with Insights permission, or add top reels with real view counts.'
                }
                onPlayVideo={setPlayingVideo}
                onImportClick={openManageDialog}
              />
            )}

            {/* Official Instagram Profile Embed Fallback when only username is saved without Reel links yet */}
            {configuredUsername &&
              profileEmbedUrl &&
              latestVideos.length === 0 &&
              topVideos.length === 0 &&
              !isAutoLoading && (
                <div className="pt-4 border-t border-slate-200 dark:border-white/10 space-y-3">
                  <div className="flex items-center justify-between gap-2 text-left">
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Instagram Profile Preview · @{configuredUsername}
                    </p>
                    <a
                      href={profileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-pink-600 dark:text-pink-400 hover:underline whitespace-nowrap"
                    >
                      View Full Profile
                    </a>
                  </div>
                  <div className="w-full h-[440px] rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-black/50">
                    <iframe
                      src={profileEmbedUrl}
                      title={`Instagram profile @${configuredUsername}`}
                      className="w-full h-full border-0"
                      loading="lazy"
                    />
                  </div>
                </div>
              )}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 bg-slate-50/80 dark:bg-white/[0.02] p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5 text-left">
            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Import Instagram Videos to My Catalogue
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-xl">
                Connect your Instagram ID to show 10 Latest Videos (Slider 1) and 10 Most Viewed Videos (Slider 2) with thumbnails right here.
              </p>
            </div>
            <Button
              type="button"
              onClick={openManageDialog}
              className="h-10 px-5 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Instagram className="w-4 h-4 mr-2" /> Import Instagram Videos
            </Button>
          </div>
        )}
      </div>

      {/* Inline Video Player Dialog when clicking any Thumbnail Card */}
      <Dialog open={Boolean(playingVideo)} onOpenChange={(open) => !open && setPlayingVideo(null)}>
        <DialogContent className="sm:max-w-md p-0 overflow-hidden bg-white dark:bg-[#161b22] border border-slate-200 dark:border-white/15 rounded-2xl">
          {playingVideo && (
            <div className="flex flex-col">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-3 pr-12 text-left">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                    {playingVideo.title || 'Instagram Video'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {configuredUsername ? `@${configuredUsername}` : 'Instagram Reel'}
                    {playingVideo.viewsCount
                      ? ` · ${formatCompactCount(playingVideo.viewsCount)} views`
                      : ''}
                  </p>
                </div>
                <a
                  href={playingVideo.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-pink-600 dark:text-pink-400 hover:underline whitespace-nowrap shrink-0"
                >
                  Instagram <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              <div className="w-full h-[520px] bg-black flex items-center justify-center">
                {playingVideo.mediaUrl && /^https:\/\//i.test(playingVideo.mediaUrl) ? (
                  <video
                    src={playingVideo.mediaUrl}
                    poster={resolveVideoThumbnailSrc(playingVideo)}
                    controls
                    autoPlay
                    playsInline
                    className="w-full h-full object-contain bg-black"
                  />
                ) : (
                  <iframe
                    src={playingVideo.embedUrl}
                    title={playingVideo.title || 'Instagram Reel Player'}
                    className="w-full h-full border-0"
                    allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                    allowFullScreen
                  />
                )}
              </div>
              {playingVideo.caption && (
                <div className="px-5 py-3 border-t border-slate-200 dark:border-white/10 text-xs text-slate-600 dark:text-slate-300 max-h-24 overflow-y-auto text-left">
                  {playingVideo.caption}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Import & Manage Videos Dialog (10 Latest + 10 Most Viewed with Thumbnails) */}
      <Dialog open={isManageOpen} onOpenChange={setIsManageOpen}>
        <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#161b22] border border-slate-200 dark:border-white/15 rounded-2xl text-left">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-slate-100">
              <Instagram className="w-5 h-5 text-pink-600" />
              Import Instagram Videos (10 Latest · 10 Most Viewed)
            </DialogTitle>
            <DialogDescription className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Auto-import from your Instagram ID or paste up to 10 Reel links per slider. Real thumbnails are fetched automatically, or you can upload custom thumbnails.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 py-2">
            {/* Username + Auto-Import */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Instagram ID / Username
              </Label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <Input
                  value={draftUsername}
                  onChange={(e) => setDraftUsername(e.target.value)}
                  placeholder="@your_instagram_id"
                  className="h-11 flex-1 rounded-xl"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleModalAutoFetch}
                  disabled={isFetchingModal || !draftUsername.trim()}
                  className="h-11 px-4 rounded-xl text-xs font-semibold whitespace-nowrap"
                >
                  {isFetchingModal ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <RefreshCw className="w-4 h-4 mr-2 text-pink-600" />
                  )}
                  Import from Instagram
                </Button>
              </div>
              {modalNotice && (
                <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl px-3.5 py-2.5">
                  {modalNotice}
                </p>
              )}
            </div>

            {/* SLIDER 1 MANAGER: 10 LATEST VIDEOS */}
            <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-white/10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                  <Film className="w-4 h-4 text-pink-600" /> Slider 1 · Latest 10 Videos
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowBulkLatest((v) => !v)}
                    className="text-xs font-semibold text-pink-600 dark:text-pink-400 hover:underline"
                  >
                    {showBulkLatest ? 'Single Link Mode' : 'Bulk Paste (10 Links)'}
                  </button>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {draftLatest.length}/{MAX_VIDEOS_PER_SLIDER}
                  </span>
                </div>
              </div>

              {showBulkLatest ? (
                <div className="space-y-2">
                  <Textarea
                    value={bulkLatestText}
                    onChange={(e) => setBulkLatestText(e.target.value)}
                    rows={4}
                    placeholder={'Paste up to 10 Instagram Reel links (one per line):\nhttps://www.instagram.com/reel/...\nhttps://www.instagram.com/reel/...'}
                    className="text-xs rounded-xl"
                  />
                  <Button
                    type="button"
                    onClick={() => handleBulkImport('latest')}
                    disabled={isAddingRow === 'latest'}
                    className="h-9 px-4 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-semibold"
                  >
                    {isAddingRow === 'latest' ? (
                      <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5 mr-1.5" />
                    )}
                    Import Links with Thumbnails
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <Input
                    value={newLatestUrl}
                    onChange={(e) => setNewLatestUrl(e.target.value)}
                    placeholder="https://www.instagram.com/reel/..."
                    className="sm:col-span-5 h-10 text-xs rounded-lg"
                  />
                  <Input
                    value={newLatestTitle}
                    onChange={(e) => setNewLatestTitle(e.target.value)}
                    placeholder="Title (auto if blank)"
                    className="sm:col-span-3 h-10 text-xs rounded-lg"
                  />
                  <Input
                    value={newLatestViews}
                    onChange={(e) => setNewLatestViews(e.target.value)}
                    placeholder="Views (e.g. 12500)"
                    className="sm:col-span-2 h-10 text-xs rounded-lg"
                  />
                  <Button
                    type="button"
                    onClick={() => addDraftVideo('latest')}
                    disabled={isAddingRow === 'latest'}
                    className="sm:col-span-2 h-10 rounded-lg bg-pink-600 hover:bg-pink-700 text-white text-xs font-semibold"
                  >
                    {isAddingRow === 'latest' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5 mr-1" /> Add
                      </>
                    )}
                  </Button>
                </div>
              )}

              {draftLatest.length > 0 && (
                <div className="space-y-1.5 max-h-44 overflow-y-auto">
                  {draftLatest.map((v, i) => (
                    <div
                      key={v.shortcode}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={resolveVideoThumbnailSrc(v)}
                          alt=""
                          className="w-8 h-10 rounded-md object-cover bg-slate-200 dark:bg-slate-800 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">
                            #{i + 1} · {v.title || v.url}
                          </p>
                          <p className="text-[10px] text-slate-500 font-mono tabular-nums">
                            {v.viewsCount ? `${formatCompactCount(v.viewsCount)} views` : v.shortcode}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <label
                          className="inline-flex items-center justify-center h-7 w-7 rounded-md text-slate-500 hover:text-pink-600 hover:bg-slate-200/60 dark:hover:bg-white/10 cursor-pointer"
                          title="Upload custom thumbnail"
                        >
                          <ImagePlus className="w-3.5 h-3.5" />
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) =>
                              handleCustomThumbnailUpload('latest', v.shortcode, e.target.files?.[0])
                            }
                          />
                        </label>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() =>
                            setDraftLatest(draftLatest.filter((x) => x.shortcode !== v.shortcode))
                          }
                          className="h-7 w-7 text-slate-500 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* SLIDER 2 MANAGER: 10 MOST VIEWED VIDEOS */}
            <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-white/10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                  <TrendingUp className="w-4 h-4 text-amber-600" /> Slider 2 · Top 10 Most Viewed Videos
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowBulkTop((v) => !v)}
                    className="text-xs font-semibold text-pink-600 dark:text-pink-400 hover:underline"
                  >
                    {showBulkTop ? 'Single Link Mode' : 'Bulk Paste (10 Links)'}
                  </button>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {draftTop.length}/{MAX_VIDEOS_PER_SLIDER}
                  </span>
                </div>
              </div>

              {showBulkTop ? (
                <div className="space-y-2">
                  <Textarea
                    value={bulkTopText}
                    onChange={(e) => setBulkTopText(e.target.value)}
                    rows={4}
                    placeholder={'Paste up to 10 Most Viewed Instagram Reel links (one per line):\nhttps://www.instagram.com/reel/...\nhttps://www.instagram.com/reel/...'}
                    className="text-xs rounded-xl"
                  />
                  <Button
                    type="button"
                    onClick={() => handleBulkImport('top')}
                    disabled={isAddingRow === 'top'}
                    className="h-9 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 text-white text-xs font-semibold"
                  >
                    {isAddingRow === 'top' ? (
                      <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5 mr-1.5" />
                    )}
                    Import Links with Thumbnails
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <Input
                    value={newTopUrl}
                    onChange={(e) => setNewTopUrl(e.target.value)}
                    placeholder="https://www.instagram.com/reel/..."
                    className="sm:col-span-5 h-10 text-xs rounded-lg"
                  />
                  <Input
                    value={newTopTitle}
                    onChange={(e) => setNewTopTitle(e.target.value)}
                    placeholder="Title (auto if blank)"
                    className="sm:col-span-3 h-10 text-xs rounded-lg"
                  />
                  <Input
                    value={newTopViews}
                    onChange={(e) => setNewTopViews(e.target.value)}
                    placeholder="Views (e.g. 50000)"
                    className="sm:col-span-2 h-10 text-xs rounded-lg"
                  />
                  <Button
                    type="button"
                    onClick={() => addDraftVideo('top')}
                    disabled={isAddingRow === 'top'}
                    className="sm:col-span-2 h-10 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 text-white text-xs font-semibold"
                  >
                    {isAddingRow === 'top' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5 mr-1" /> Add
                      </>
                    )}
                  </Button>
                </div>
              )}

              {draftTop.length > 0 && (
                <div className="space-y-1.5 max-h-44 overflow-y-auto">
                  {draftTop.map((v, i) => (
                    <div
                      key={v.shortcode}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={resolveVideoThumbnailSrc(v)}
                          alt=""
                          className="w-8 h-10 rounded-md object-cover bg-slate-200 dark:bg-slate-800 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">
                            Top #{i + 1} · {v.title || v.url}
                          </p>
                          <p className="text-[10px] text-slate-500 font-mono tabular-nums">
                            {v.viewsCount ? `${formatCompactCount(v.viewsCount)} views` : v.shortcode}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <label
                          className="inline-flex items-center justify-center h-7 w-7 rounded-md text-slate-500 hover:text-pink-600 hover:bg-slate-200/60 dark:hover:bg-white/10 cursor-pointer"
                          title="Upload custom thumbnail"
                        >
                          <ImagePlus className="w-3.5 h-3.5" />
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) =>
                              handleCustomThumbnailUpload('top', v.shortcode, e.target.files?.[0])
                            }
                          />
                        </label>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() =>
                            setDraftTop(draftTop.filter((x) => x.shortcode !== v.shortcode))
                          }
                          className="h-7 w-7 text-slate-500 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsManageOpen(false)}
              className="rounded-xl text-xs font-semibold"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleSaveModal}
              disabled={isSavingModal}
              className="rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 text-white text-xs font-semibold"
            >
              {isSavingModal ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Save className="w-4 h-4 mr-2" />
              )}
              Save to My Catalogue
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
