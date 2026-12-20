import { NextRequest, NextResponse } from 'next/server';
import {
  IG_SESSION_COOKIE_NAME,
  getInstagramAdminSettings,
  getInstagramAppCredentials,
  getInstagramRedirectUri,
  getInstagramSession,
} from '@/lib/server/instagram-oauth';
import { verifyFirebaseIdToken } from '@/lib/server/firestore-rest';

export async function GET(request: NextRequest) {
  const adminSettings = getInstagramAdminSettings();
  const { isConfigured } = getInstagramAppCredentials();
  const sessionId = request.cookies.get(IG_SESSION_COOKIE_NAME)?.value;

  let vendorUid: string | undefined;
  const authHeader = request.headers.get('authorization') || '';
  if (authHeader.startsWith('Bearer ')) {
    const verified = await verifyFirebaseIdToken(authHeader.slice(7).trim());
    if (verified?.uid) vendorUid = verified.uid;
  }

  const session = getInstagramSession(sessionId, vendorUid);

  if (!session) {
    return NextResponse.json({
      ok: true,
      enabledByAdmin: adminSettings.enabled,
      credentialsConfigured: isConfigured,
      redirectUri: getInstagramRedirectUri(),
      connected: false,
      connectionStatus: 'disconnected',
      defaultAutoSyncMinutes: adminSettings.defaultAutoSyncMinutes,
      cacheTtlMinutes: adminSettings.cacheTtlMinutes,
    });
  }

  const isExpired = session.tokenExpiresAt <= Date.now() || session.status === 'expired';

  // NEVER expose session.accessToken to frontend
  return NextResponse.json({
    ok: true,
    enabledByAdmin: adminSettings.enabled,
    credentialsConfigured: isConfigured,
    redirectUri: getInstagramRedirectUri(),
    connected: !isExpired,
    connectionStatus: isExpired ? 'expired' : session.status,
    username: session.username,
    accountType: session.accountType,
    instagramUserId: session.instagramUserId,
    profileUrl: session.profileUrl,
    connectedAt: session.connectedAt,
    lastSyncedAt: session.lastSyncedAt || null,
    tokenExpiresAt: new Date(session.tokenExpiresAt).toISOString(),
    lastSyncError: session.lastSyncError || null,
    defaultAutoSyncMinutes: adminSettings.defaultAutoSyncMinutes,
    cacheTtlMinutes: adminSettings.cacheTtlMinutes,
    cachedCounts: {
      latest: session.cachedSync?.latestVideos.length ?? 0,
      top: session.cachedSync?.topVideos.length ?? 0,
    },
  });
}
