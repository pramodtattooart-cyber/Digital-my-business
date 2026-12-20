'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  Film,
  Instagram,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Store,
  Trash2,
  TrendingUp,
  Unlink,
  LayoutGrid,
  Building2,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useFirebase, useUser } from '@/firebase';
import { useAppState } from '@/context/app-state-provider';
import { useToast } from '@/hooks/use-toast';
import {
  buildInstagramProfileUrl,
  formatCompactCount,
  normalizeInstagramUsername,
  parseInstagramVideoUrl,
  resolveVideoThumbnailSrc,
  type InstagramDisplayLocations,
  type InstagramShowcase,
  type InstagramVideoItem,
} from '@/lib/instagram-utils';

interface InstagramProfileSettingsProps {
  localDetails: any;
  onUpdateField: (path: string, value: any) => void;
  onPersisted?: (nextDetails: any) => void;
}

interface OAuthStatusResponse {
  ok: boolean;
  enabledByAdmin?: boolean;
  credentialsConfigured?: boolean;
  redirectUri?: string;
  connected: boolean;
  connectionStatus: 'connected' | 'disconnected' | 'expired' | 'error';
  username?: string;
  accountType?: string;
  instagramUserId?: string;
  profileUrl?: string;
  connectedAt?: string;
  lastSyncedAt?: string | null;
  tokenExpiresAt?: string;
  lastSyncError?: string | null;
  defaultAutoSyncMinutes?: number;
  cacheTtlMinutes?: number;
}

const MAX_VIDEOS_PER_LINE = 10;

function formatSyncTimestamp(iso?: string | null): string {
  if (!iso) return 'Not synced yet';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Not synced yet';
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Not synced yet';
  }
}

export function InstagramProfileSettings({
  localDetails,
  onUpdateField,
  onPersisted,
}: InstagramProfileSettingsProps) {
  const { firestore } = useFirebase();
  const { user } = useUser();
  const { currentUser, setBusinessDetails } = useAppState();
  const { toast } = useToast();

  const showcase: InstagramShowcase = {
    username: normalizeInstagramUsername(
      localDetails?.instagramShowcase?.username || localDetails?.socialLinks?.instagram || ''
    ),
    profileUrl:
      localDetails?.instagramShowcase?.profileUrl ||
      buildInstagramProfileUrl(localDetails?.socialLinks?.instagram || ''),
    latestVideos: Array.isArray(localDetails?.instagramShowcase?.latestVideos)
      ? localDetails.instagramShowcase.latestVideos.slice(0, MAX_VIDEOS_PER_LINE)
      : [],
    topVideos: Array.isArray(localDetails?.instagramShowcase?.topVideos)
      ? localDetails.instagramShowcase.topVideos.slice(0, MAX_VIDEOS_PER_LINE)
      : [],
    enableLatestSlider: localDetails?.instagramShowcase?.enableLatestSlider !== false,
    enableTopSlider: localDetails?.instagramShowcase?.enableTopSlider !== false,
    autoSyncEnabled: localDetails?.instagramShowcase?.autoSyncEnabled !== false,
    autoSyncIntervalMinutes: localDetails?.instagramShowcase?.autoSyncIntervalMinutes || 30,
    displayLocations: {
      businessProfile:
        localDetails?.instagramShowcase?.displayLocations?.businessProfile !== false,
      catalogue: localDetails?.instagramShowcase?.displayLocations?.catalogue !== false,
      liveShop: localDetails?.instagramShowcase?.displayLocations?.liveShop !== false,
    },
    ...(localDetails?.instagramShowcase || {}),
  };

  // OAuth & Sync State
  const [oauthStatus, setOauthStatus] = useState<OAuthStatusResponse | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSyncingOAuth, setIsSyncingOAuth] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [oauthError, setOauthError] = useState<string | null>(null);
  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  // Manual Link Controls State (100% preserved)
  const [latestUrlInput, setLatestUrlInput] = useState('');
  const [latestTitleInput, setLatestTitleInput] = useState('');
  const [topUrlInput, setTopUrlInput] = useState('');
  const [topTitleInput, setTopTitleInput] = useState('');
  const [isSavingNow, setIsSavingNow] = useState(false);
  const [showManualTools, setShowManualTools] = useState(false);

  const rawHandle = localDetails?.socialLinks?.instagram || showcase.username || '';
  const cleanUsername = normalizeInstagramUsername(rawHandle);
  const displayLocations: Required<InstagramDisplayLocations> = {
    businessProfile: showcase.displayLocations?.businessProfile !== false,
    catalogue: showcase.displayLocations?.catalogue !== false,
    liveShop: showcase.displayLocations?.liveShop !== false,
  };

  const getAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = {};
    try {
      if (user && typeof user.getIdToken === 'function') {
        const token = await user.getIdToken();
        if (token) headers['Authorization'] = `Bearer ${token}`;
      }
    } catch {
      // Proceed with session cookie
    }
    return headers;
  }, [user]);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const persistShowcase = useCallback(
    async (nextShowcase: InstagramShowcase, toastTitle?: string, toastDesc?: string) => {
      const effectiveUid = user?.uid || currentUser?.uid;
      const nextDetails = {
        ...localDetails,
        socialLinks: {
          ...(localDetails?.socialLinks || {}),
          instagram: nextShowcase.username || localDetails?.socialLinks?.instagram || '',
        },
        instagramShowcase: nextShowcase,
      };
      onUpdateField('instagramShowcase', nextShowcase);
      if (nextShowcase.username) {
        onUpdateField('socialLinks.instagram', nextShowcase.username);
      }
      setBusinessDetails(nextDetails);

      if (firestore && effectiveUid && user && !user.isAnonymous) {
        const userRef = doc(firestore, 'users', effectiveUid);
        await setDoc(
          userRef,
          { businessDetails: nextDetails, updatedAt: serverTimestamp() },
          { merge: true }
        );
      }
      onPersisted?.(nextDetails);
      if (toastTitle) {
        toast({ title: toastTitle, description: toastDesc });
      }
    },
    [currentUser?.uid, firestore, localDetails, onPersisted, onUpdateField, setBusinessDetails, toast, user]
  );

  const checkOAuthStatus = useCallback(async (): Promise<OAuthStatusResponse | null> => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/instagram/status', {
        credentials: 'include',
        headers,
        cache: 'no-store',
      });
      if (!res.ok) return null;
      const data = (await res.json()) as OAuthStatusResponse;
      setOauthStatus(data);
      return data;
    } catch {
      return null;
    }
  }, [getAuthHeaders]);

  const handleManualOAuthSync = useCallback(
    async (force = true, trigger: 'manual' | 'auto' = 'manual') => {
      setIsSyncingOAuth(true);
      setOauthError(null);
      try {
        const headers = await getAuthHeaders();
        const res = await fetch('/api/instagram/sync', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            ...headers,
          },
          body: JSON.stringify({ force, trigger }),
        });
        const data = await res.json();

        if (!res.ok || !data.ok) {
          const errText = data.error || 'Instagram sync could not be completed.';
          setOauthError(errText);
          if (data.requiresReauth) {
            setOauthStatus((prev) =>
              prev ? { ...prev, connected: false, connectionStatus: 'expired' } : prev
            );
          }
          if (trigger === 'manual') {
            toast({
              variant: 'destructive',
              title: data.requiresReauth ? 'Instagram Reconnection Required' : 'Sync Failed',
              description: errText,
            });
          }
          return;
        }

        const syncedLatest: InstagramVideoItem[] = Array.isArray(data.latestVideos)
          ? data.latestVideos.slice(0, MAX_VIDEOS_PER_LINE)
          : [];
        const syncedTop: InstagramVideoItem[] = Array.isArray(data.topVideos)
          ? data.topVideos.slice(0, MAX_VIDEOS_PER_LINE)
          : [];

        const nextShowcase: InstagramShowcase = {
          ...showcase,
          username: data.username || showcase.username,
          profileUrl: data.profileUrl || buildInstagramProfileUrl(data.username || showcase.username),
          accountType: data.accountType || showcase.accountType,
          instagramUserId: data.instagramUserId || showcase.instagramUserId,
          connectionStatus: 'connected',
          tokenExpiresAt: data.tokenExpiresAt || showcase.tokenExpiresAt,
          latestVideos: syncedLatest,
          topVideos: syncedTop,
          lastSyncedAt: data.lastSyncedAt || new Date().toISOString(),
          lastSyncError: null,
          syncSource: 'oauth',
          metricsAvailable: Boolean(data.metricsAvailable),
          metricsMessage: data.metricsMessage,
        };

        await persistShowcase(
          nextShowcase,
          trigger === 'manual' ? 'Instagram Synced Successfully' : undefined,
          trigger === 'manual'
            ? `${syncedLatest.length} Latest & ${syncedTop.length} Most Viewed videos updated${data.cached ? ' (cached)' : ''}.`
            : undefined
        );
        await checkOAuthStatus();
      } catch (err: any) {
        const msg = err?.message || 'Network error while syncing Instagram.';
        setOauthError(msg);
        if (trigger === 'manual') {
          toast({ variant: 'destructive', title: 'Sync Error', description: msg });
        }
      } finally {
        setIsSyncingOAuth(false);
      }
    },
    [checkOAuthStatus, getAuthHeaders, persistShowcase, showcase, toast]
  );

  // Load initial server connection status
  useEffect(() => {
    void checkOAuthStatus();
  }, [checkOAuthStatus]);

  // Listen for OAuth popup completion via strict same-origin postMessage
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!popupRef.current || event.source !== popupRef.current) return;

      if (event.data?.type === 'INSTAGRAM_OAUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setIsConnecting(false);
        setOauthError(null);
        toast({
          title: 'Instagram Account Connected',
          description: event.data.username
            ? `Connected @${event.data.username}. Syncing your Latest 10 and Top 10 videos...`
            : 'Syncing your Latest 10 and Top 10 Instagram videos...',
        });
        void checkOAuthStatus().then(() => handleManualOAuthSync(true, 'manual'));
      } else if (event.data?.type === 'INSTAGRAM_OAUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setIsConnecting(false);
        const msg = event.data.error || 'Instagram authentication failed.';
        setOauthError(msg);
        toast({ variant: 'destructive', title: 'Connection Failed', description: msg });
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [checkOAuthStatus, handleManualOAuthSync, stopPolling, toast]);

  const handleConnectInstagramOAuth = async () => {
    setOauthError(null);
    setIsConnecting(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/instagram/oauth/url', {
        credentials: 'include',
        headers,
        cache: 'no-store',
      });
      const data = await res.json();

      if (!res.ok || !data.ok || !data.url) {
        setIsConnecting(false);
        const errMsg = data.error || 'Unable to start Instagram OAuth flow.';
        setOauthError(errMsg);
        toast({ variant: 'destructive', title: 'Instagram OAuth Setup Needed', description: errMsg });
        return;
      }

      // Open Instagram's official OAuth URL directly in popup (never a container route)
      const popup = window.open(data.url, 'instagram_oauth_popup', 'width=600,height=720');
      if (!popup) {
        setIsConnecting(false);
        const blockedMsg = 'Popups are blocked in your browser. Please allow popups and try again.';
        setOauthError(blockedMsg);
        toast({ variant: 'destructive', title: 'Popup Blocked', description: blockedMsg });
        return;
      }

      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setIsConnecting(false);
        const status = await checkOAuthStatus();
        if (status?.connected) {
          void handleManualOAuthSync(true, 'manual');
        }
      }, 600);
    } catch (err: any) {
      setIsConnecting(false);
      setOauthError(err?.message || 'Unable to connect to Instagram.');
    }
  };

  const handleDisconnectInstagram = async () => {
    setIsDisconnecting(true);
    setOauthError(null);
    try {
      const headers = await getAuthHeaders();
      await fetch('/api/instagram/disconnect', {
        method: 'POST',
        credentials: 'include',
        headers,
      });

      const nextShowcase: InstagramShowcase = {
        ...showcase,
        connectionStatus: 'disconnected',
        tokenExpiresAt: undefined,
        autoSyncEnabled: false,
        lastSyncError: null,
      };
      await persistShowcase(
        nextShowcase,
        'Instagram Disconnected',
        'Your Instagram OAuth connection has been disconnected securely.'
      );
      await checkOAuthStatus();
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Disconnect Failed',
        description: err?.message || 'Could not disconnect Instagram account.',
      });
    } finally {
      setIsDisconnecting(false);
    }
  };

  const updateShowcase = (next: InstagramShowcase) => {
    onUpdateField('instagramShowcase', next);
    if (next.username) {
      onUpdateField('socialLinks.instagram', next.username);
    }
  };

  const handleToggleDisplayLocation = (
    key: keyof InstagramDisplayLocations,
    checked: boolean
  ) => {
    updateShowcase({
      ...showcase,
      displayLocations: {
        ...displayLocations,
        [key]: checked,
      },
    });
  };

  const handleUsernameChange = (value: string) => {
    onUpdateField('socialLinks.instagram', value);
    const normalized = normalizeInstagramUsername(value);
    onUpdateField('instagramShowcase', {
      ...showcase,
      username: normalized,
      profileUrl: buildInstagramProfileUrl(normalized),
    });
  };

  const handleAddVideo = async (targetRow: 'latest' | 'top') => {
    const rawUrl = targetRow === 'latest' ? latestUrlInput : topUrlInput;
    const rawTitle = targetRow === 'latest' ? latestTitleInput : topTitleInput;
    const parsed = parseInstagramVideoUrl(rawUrl, rawTitle);

    if (!parsed) {
      toast({
        variant: 'destructive',
        title: 'Invalid Instagram Video Link',
        description: 'Paste a valid Instagram Reel or Video URL (e.g. https://www.instagram.com/reel/XXXXXXXX/).',
      });
      return;
    }

    const existingList =
      targetRow === 'latest' ? showcase.latestVideos || [] : showcase.topVideos || [];

    if (existingList.some((v) => v.shortcode === parsed.shortcode)) {
      toast({ title: 'Already Added', description: 'This video is already in this slider.' });
      return;
    }

    if (existingList.length >= MAX_VIDEOS_PER_LINE) {
      toast({
        variant: 'destructive',
        title: 'Maximum 10 Videos Reached',
        description: `Each slider supports a maximum of ${MAX_VIDEOS_PER_LINE} videos.`,
      });
      return;
    }

    let enriched = parsed;
    try {
      const metaRes = await fetch(
        `/api/instagram/video-meta?url=${encodeURIComponent(parsed.url)}`,
        { cache: 'no-store' }
      );
      if (metaRes.ok) {
        const metaData = await metaRes.json();
        if (metaData?.ok && metaData.video) {
          enriched = {
            ...parsed,
            title: rawTitle.trim() || metaData.video.title || parsed.title,
            thumbnailUrl: metaData.video.thumbnailUrl || parsed.thumbnailUrl,
            viewsCount: metaData.video.viewsCount || parsed.viewsCount,
            likesCount: metaData.video.likesCount || parsed.likesCount,
          };
        }
      }
    } catch {
      // Keep fallback parsed thumbnail
    }

    const nextShowcase: InstagramShowcase = {
      ...showcase,
      username: cleanUsername || showcase.username || '',
      profileUrl: buildInstagramProfileUrl(cleanUsername || showcase.username || ''),
      latestVideos:
        targetRow === 'latest'
          ? [enriched, ...existingList].slice(0, MAX_VIDEOS_PER_LINE)
          : showcase.latestVideos || [],
      topVideos:
        targetRow === 'top'
          ? [...existingList, enriched]
              .sort((a, b) => (b.viewsCount || 0) - (a.viewsCount || 0))
              .slice(0, MAX_VIDEOS_PER_LINE)
          : showcase.topVideos || [],
      lastSyncedAt: new Date().toISOString(),
      syncSource: showcase.syncSource === 'oauth' ? 'hybrid' : 'manual',
    };

    updateShowcase(nextShowcase);
    if (targetRow === 'latest') {
      setLatestUrlInput('');
      setLatestTitleInput('');
    } else {
      setTopUrlInput('');
      setTopTitleInput('');
    }
    toast({
      title: targetRow === 'latest' ? 'Added to Latest 10 Videos' : 'Added to Top 10 Most Viewed',
      description: 'Click Save Instagram Settings to publish.',
    });
  };

  const handleRemoveVideo = (targetRow: 'latest' | 'top', shortcode: string) => {
    const nextShowcase: InstagramShowcase = {
      ...showcase,
      latestVideos:
        targetRow === 'latest'
          ? (showcase.latestVideos || []).filter((v) => v.shortcode !== shortcode)
          : showcase.latestVideos || [],
      topVideos:
        targetRow === 'top'
          ? (showcase.topVideos || []).filter((v) => v.shortcode !== shortcode)
          : showcase.topVideos || [],
    };
    updateShowcase(nextShowcase);
  };

  const handleSaveInstagramNow = async () => {
    const normalized = normalizeInstagramUsername(rawHandle);
    const nextShowcase: InstagramShowcase = {
      ...showcase,
      username: normalized || oauthStatus?.username || showcase.username || '',
      profileUrl: buildInstagramProfileUrl(
        normalized || oauthStatus?.username || showcase.username || ''
      ),
      latestVideos: (showcase.latestVideos || []).slice(0, MAX_VIDEOS_PER_LINE),
      topVideos: (showcase.topVideos || []).slice(0, MAX_VIDEOS_PER_LINE),
      displayLocations,
    };

    setIsSavingNow(true);
    try {
      await persistShowcase(
        nextShowcase,
        'Instagram Settings Saved',
        'Slider visibility, display locations, and synced videos are live.'
      );
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Save Failed',
        description: err?.message || 'Unable to save Instagram settings.',
      });
    } finally {
      setIsSavingNow(false);
    }
  };

  const isConnected = Boolean(oauthStatus?.connected);
  const isExpired =
    oauthStatus?.connectionStatus === 'expired' || showcase.connectionStatus === 'expired';
  const isDisabledByAdmin = oauthStatus?.enabledByAdmin === false;
  const displayUsername = oauthStatus?.username || cleanUsername || showcase.username || '';
  const displayProfileUrl =
    oauthStatus?.profileUrl || buildInstagramProfileUrl(displayUsername);
  const effectiveLastSync = oauthStatus?.lastSyncedAt || showcase.lastSyncedAt || null;
  const callbackDisplayUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/auth/instagram/callback`
      : oauthStatus?.redirectUri || '/auth/instagram/callback';

  return (
    <div className="space-y-5 pt-4 border-t border-slate-200 text-left">
      {/* ============================================================
          1. OFFICIAL INSTAGRAM AUTO SYNC (OAUTH 2.0) CONNECTION CARD
      ============================================================ */}
      <div className="rounded-2xl border-2 border-black bg-gradient-to-br from-pink-50/80 via-white to-purple-50/70 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="h-11 w-11 rounded-xl bg-gradient-to-tr from-amber-500 via-pink-600 to-purple-600 border-2 border-black flex items-center justify-center text-white shrink-0 shadow-[2px_2px_0px_#000]">
              <Instagram className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-black uppercase tracking-tight text-black">
                  Instagram Auto Sync (Official API)
                </h3>
                {isDisabledByAdmin ? (
                  <span className="px-2 py-0.5 rounded-md bg-slate-200 border border-slate-500 text-slate-800 text-[10px] font-black uppercase">
                    Disabled by Admin
                  </span>
                ) : isConnected ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 border border-emerald-700 text-emerald-900 text-[10px] font-black uppercase">
                    <CheckCircle2 className="w-3 h-3" /> Connected
                  </span>
                ) : isExpired ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 border border-amber-700 text-amber-900 text-[10px] font-black uppercase">
                    <AlertCircle className="w-3 h-3" /> Token Expired
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-400 text-slate-700 text-[10px] font-black uppercase">
                    Not Connected
                  </span>
                )}
              </div>
              <p className="text-[11px] font-medium text-slate-600 mt-0.5">
                Connect an eligible Instagram Professional Business or Creator account to auto-sync your 10 Latest &amp; 10 Most Viewed videos.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isConnected ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => handleManualOAuthSync(true, 'manual')}
                  disabled={isSyncingOAuth || isDisabledByAdmin}
                  className="h-9 px-3.5 rounded-xl border-2 border-black bg-pink-600 hover:bg-pink-700 text-white font-black text-xs uppercase shadow-[2px_2px_0px_#000]"
                >
                  {isSyncingOAuth ? (
                    <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                  )}
                  Sync Now
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleDisconnectInstagram}
                  disabled={isDisconnecting}
                  className="h-9 px-3 rounded-xl border-2 border-black bg-white hover:bg-red-50 text-red-700 font-black text-xs uppercase"
                >
                  {isDisconnecting ? (
                    <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
                  ) : (
                    <Unlink className="w-3.5 h-3.5 mr-1.5" />
                  )}
                  Disconnect
                </Button>
              </>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={handleConnectInstagramOAuth}
                disabled={isConnecting || isDisabledByAdmin}
                className="h-10 px-4 rounded-xl border-2 border-black bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-700 hover:to-purple-700 text-white font-black text-xs uppercase shadow-[2px_2px_0px_#000]"
              >
                {isConnecting ? (
                  <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                ) : (
                  <Instagram className="w-4 h-4 mr-1.5" />
                )}
                {isExpired ? 'Reconnect Instagram' : 'Connect Instagram Account'}
              </Button>
            )}
          </div>
        </div>

        {/* Connected Account Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="p-2.5 rounded-xl border border-slate-200 bg-white">
            <p className="text-[10px] font-black uppercase text-slate-500">Instagram Account</p>
            {displayUsername ? (
              <a
                href={displayProfileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-black text-pink-600 hover:underline inline-flex items-center gap-1 mt-0.5 truncate max-w-full"
              >
                @{displayUsername}
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
            ) : (
              <p className="text-xs font-bold text-slate-400 mt-0.5">Not linked</p>
            )}
            {oauthStatus?.accountType && (
              <p className="text-[10px] font-bold text-slate-500 uppercase mt-0.5">
                {oauthStatus.accountType} Account
              </p>
            )}
          </div>

          <div className="p-2.5 rounded-xl border border-slate-200 bg-white">
            <p className="text-[10px] font-black uppercase text-slate-500 flex items-center gap-1">
              <Clock className="w-3 h-3" /> Last Sync Time
            </p>
            <p className="text-xs font-black text-black mt-0.5">
              {formatSyncTimestamp(effectiveLastSync)}
            </p>
            <p className="text-[10px] font-semibold text-slate-500 mt-0.5">
              {(showcase.latestVideos || []).length}/10 Latest · {(showcase.topVideos || []).length}/10 Top
            </p>
          </div>

          <div className="p-2.5 rounded-xl border border-slate-200 bg-white flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-black uppercase text-slate-500">Auto Background Sync</p>
              <p className="text-[11px] font-bold text-black mt-0.5">
                {showcase.autoSyncEnabled !== false ? `Every ${showcase.autoSyncIntervalMinutes || 30} min` : 'Paused'}
              </p>
            </div>
            <Switch
              checked={showcase.autoSyncEnabled !== false}
              onCheckedChange={(v) => updateShowcase({ ...showcase, autoSyncEnabled: v })}
            />
          </div>
        </div>

        {/* Auto-sync interval selector when enabled */}
        {showcase.autoSyncEnabled !== false && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200">
            <span className="text-[11px] font-bold text-slate-700">
              Background Sync Interval (respects server cache &amp; Instagram API rate limits)
            </span>
            <Select
              value={String(showcase.autoSyncIntervalMinutes || 30)}
              onValueChange={(v) =>
                updateShowcase({ ...showcase, autoSyncIntervalMinutes: Number(v) || 30 })
              }
            >
              <SelectTrigger className="h-8 w-36 text-xs font-bold border border-slate-300 rounded-lg bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="15">Every 15 mins</SelectItem>
                <SelectItem value="30">Every 30 mins</SelectItem>
                <SelectItem value="60">Every 1 hour</SelectItem>
                <SelectItem value="360">Every 6 hours</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}

        {/* OAuth Error / Setup Info */}
        {oauthError && (
          <div className="p-3 rounded-xl border border-red-400 bg-red-50 text-xs font-semibold text-red-800 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{oauthError}</span>
          </div>
        )}

        {oauthStatus && !oauthStatus.credentialsConfigured && (
          <div className="p-3 rounded-xl border border-amber-400 bg-amber-50 text-[11px] text-amber-950 space-y-1.5">
            <p className="font-black uppercase flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-700" />
              Meta / Instagram App Credentials Required on Server
            </p>
            <p className="font-medium leading-relaxed">
              Add <code className="px-1 py-0.5 rounded bg-amber-200/70 font-mono">INSTAGRAM_APP_ID</code> and{' '}
              <code className="px-1 py-0.5 rounded bg-amber-200/70 font-mono">INSTAGRAM_APP_SECRET</code> in{' '}
              <strong>Settings &gt; Secrets</strong> and register this OAuth Callback URL in Meta Developer Console:
            </p>
            <div className="flex items-center gap-2 bg-white border border-amber-300 rounded-lg px-2.5 py-1.5">
              <code className="text-[10px] font-mono text-slate-800 truncate flex-1">
                {callbackDisplayUrl}
              </code>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(callbackDisplayUrl);
                  toast({ title: 'Callback URL Copied' });
                }}
                className="text-[10px] font-black uppercase text-pink-700 hover:underline inline-flex items-center gap-1 shrink-0"
              >
                <Copy className="w-3 h-3" /> Copy
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ============================================================
          2. SLIDER VISIBILITY & DISPLAY LOCATION CONTROLS
      ============================================================ */}
      <div className="rounded-2xl border-2 border-black bg-white p-4 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h4 className="text-xs font-black uppercase tracking-wider text-black flex items-center gap-1.5">
            <Eye className="w-4 h-4 text-pink-600" /> Slider &amp; Display Location Controls
          </h4>
          <Button
            type="button"
            size="sm"
            onClick={handleSaveInstagramNow}
            disabled={isSavingNow}
            className="h-8 px-3.5 rounded-lg border-2 border-black bg-black hover:bg-slate-800 text-white font-black text-[11px] uppercase"
          >
            {isSavingNow ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Save className="w-3.5 h-3.5 mr-1" />}
            Save Controls
          </Button>
        </div>

        {/* Enable/Disable Latest 10 & Top 10 Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50">
            <div className="min-w-0">
              <p className="text-xs font-black text-black flex items-center gap-1.5">
                <Film className="w-3.5 h-3.5 text-pink-600" /> Latest 10 Instagram Videos
              </p>
              <p className="text-[11px] text-slate-500">Slider 1 · Newest video first (max 10)</p>
            </div>
            <Switch
              checked={showcase.enableLatestSlider !== false}
              onCheckedChange={(v) => updateShowcase({ ...showcase, enableLatestSlider: v })}
            />
          </div>

          <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50">
            <div className="min-w-0">
              <p className="text-xs font-black text-black flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-purple-600" /> Top 10 Most Viewed Videos
              </p>
              <p className="text-[11px] text-slate-500">Slider 2 · Highest views first (max 10)</p>
            </div>
            <Switch
              checked={showcase.enableTopSlider !== false}
              onCheckedChange={(v) => updateShowcase({ ...showcase, enableTopSlider: v })}
            />
          </div>
        </div>

        {/* Display Locations: Business Profile, Catalogue, Live Shop */}
        <div className="space-y-2">
          <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">
            Show Sliders On These Locations
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 bg-slate-50">
              <span className="text-xs font-bold text-black flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-blue-600" /> Business Profile
              </span>
              <Switch
                checked={displayLocations.businessProfile}
                onCheckedChange={(v) => handleToggleDisplayLocation('businessProfile', v)}
              />
            </div>

            <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 bg-slate-50">
              <span className="text-xs font-bold text-black flex items-center gap-1.5">
                <LayoutGrid className="w-3.5 h-3.5 text-orange-600" /> Vendor Catalogue
              </span>
              <Switch
                checked={displayLocations.catalogue}
                onCheckedChange={(v) => handleToggleDisplayLocation('catalogue', v)}
              />
            </div>

            <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 bg-slate-50">
              <span className="text-xs font-bold text-black flex items-center gap-1.5">
                <Store className="w-3.5 h-3.5 text-emerald-600" /> Vendor Live Shop
              </span>
              <Switch
                checked={displayLocations.liveShop}
                onCheckedChange={(v) => handleToggleDisplayLocation('liveShop', v)}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ============================================================
          3. EXISTING USERNAME & MANUAL REEL LINK OVERRIDE (PRESERVED)
      ============================================================ */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex-1 min-w-[200px]">
            <Label className="text-[11px] font-black uppercase text-slate-700 flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5 text-pink-600" /> Instagram Username / Profile URL
            </Label>
            <Input
              value={rawHandle}
              onChange={(e) => handleUsernameChange(e.target.value)}
              placeholder="@your_instagram_id or https://instagram.com/your_id"
              className="mt-1 h-9 bg-white border-2 border-slate-300 focus:border-black rounded-xl text-xs font-semibold"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowManualTools((v) => !v)}
            className="h-9 px-3 rounded-xl border border-slate-300 bg-white text-[11px] font-bold mt-4 sm:mt-5"
          >
            {showManualTools ? 'Hide Manual Reel Links' : 'Manage Manual Reel Links'}
          </Button>
        </div>

        {showManualTools && (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
            {/* Manual Latest 10 */}
            <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <h5 className="text-xs font-black text-black flex items-center gap-1.5">
                  <Film className="w-3.5 h-3.5 text-pink-600" /> Latest 10 Videos
                </h5>
                <span className="text-[11px] font-mono text-slate-500">
                  {(showcase.latestVideos || []).length} / {MAX_VIDEOS_PER_LINE}
                </span>
              </div>
              <div className="flex gap-2">
                <Input
                  value={latestUrlInput}
                  onChange={(e) => setLatestUrlInput(e.target.value)}
                  placeholder="https://www.instagram.com/reel/..."
                  className="h-9 text-xs flex-1"
                />
                <Input
                  value={latestTitleInput}
                  onChange={(e) => setLatestTitleInput(e.target.value)}
                  placeholder="Title"
                  className="h-9 text-xs w-28"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={() => handleAddVideo('latest')}
                  className="h-9 bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5" />
                </Button>
              </div>
              {(showcase.latestVideos || []).length > 0 && (
                <div className="space-y-1.5 max-h-44 overflow-y-auto">
                  {(showcase.latestVideos || []).map((video, idx) => (
                    <div
                      key={video.shortcode || video.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <img
                          src={resolveVideoThumbnailSrc(video)}
                          alt={video.title || `Latest ${idx + 1}`}
                          className="w-8 h-10 rounded object-cover shrink-0 bg-slate-200"
                        />
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold text-black truncate">
                            #{idx + 1} · {video.title || video.shortcode}
                          </p>
                          {typeof video.viewsCount === 'number' && (
                            <p className="text-[10px] text-slate-500">
                              {formatCompactCount(video.viewsCount)} views
                            </p>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveVideo('latest', video.shortcode)}
                        className="p-1.5 rounded hover:bg-red-100 text-red-600 shrink-0"
                        title="Remove"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Manual Top 10 */}
            <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <h5 className="text-xs font-black text-black flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-purple-600" /> Top 10 Most Viewed
                </h5>
                <span className="text-[11px] font-mono text-slate-500">
                  {(showcase.topVideos || []).length} / {MAX_VIDEOS_PER_LINE}
                </span>
              </div>
              <div className="flex gap-2">
                <Input
                  value={topUrlInput}
                  onChange={(e) => setTopUrlInput(e.target.value)}
                  placeholder="https://www.instagram.com/reel/..."
                  className="h-9 text-xs flex-1"
                />
                <Input
                  value={topTitleInput}
                  onChange={(e) => setTopTitleInput(e.target.value)}
                  placeholder="Title"
                  className="h-9 text-xs w-28"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={() => handleAddVideo('top')}
                  className="h-9 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5" />
                </Button>
              </div>
              {(showcase.topVideos || []).length > 0 && (
                <div className="space-y-1.5 max-h-44 overflow-y-auto">
                  {(showcase.topVideos || []).map((video, idx) => (
                    <div
                      key={video.shortcode || video.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <img
                          src={resolveVideoThumbnailSrc(video)}
                          alt={video.title || `Top ${idx + 1}`}
                          className="w-8 h-10 rounded object-cover shrink-0 bg-slate-200"
                        />
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold text-black truncate">
                            Top #{idx + 1} · {video.title || video.shortcode}
                          </p>
                          {typeof video.viewsCount === 'number' && (
                            <p className="text-[10px] text-slate-500">
                              {formatCompactCount(video.viewsCount)} views
                            </p>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveVideo('top', video.shortcode)}
                        className="p-1.5 rounded hover:bg-red-100 text-red-600 shrink-0"
                        title="Remove"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
