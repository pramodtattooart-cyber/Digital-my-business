import { NextRequest, NextResponse } from 'next/server';
import {
  IG_SESSION_COOKIE_NAME,
  getInstagramAdminSettings,
  getInstagramSession,
  isAllowedRequestOrigin,
  syncInstagramVideosFromGraphApi,
} from '@/lib/server/instagram-oauth';
import { verifyFirebaseIdToken } from '@/lib/server/firestore-rest';

export async function POST(request: NextRequest) {
  const adminSettings = getInstagramAdminSettings();
  if (!adminSettings.enabled) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Instagram integration is currently disabled by the administrator.',
      },
      { status: 403 }
    );
  }

  // Enforce CSRF protection on cookie-authenticated mutations (either valid Firebase Bearer OR exact APP_URL Origin)
  const authHeader = request.headers.get('authorization') || '';
  let vendorUid: string | undefined;
  if (authHeader.startsWith('Bearer ')) {
    const verified = await verifyFirebaseIdToken(authHeader.slice(7).trim());
    if (verified?.uid) vendorUid = verified.uid;
  }

  const originHeader = request.headers.get('origin');
  if (!vendorUid && !isAllowedRequestOrigin(originHeader)) {
    return NextResponse.json({ ok: false, error: 'Forbidden origin' }, { status: 403 });
  }

  const sessionId = request.cookies.get(IG_SESSION_COOKIE_NAME)?.value;
  const session = getInstagramSession(sessionId, vendorUid);

  if (!session) {
    return NextResponse.json(
      {
        ok: false,
        requiresReauth: true,
        error: 'No connected Instagram Professional account found. Please connect Instagram first.',
      },
      { status: 401 }
    );
  }

  let body: { force?: boolean; trigger?: string } = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const trigger = body.trigger === 'auto' ? 'sync_auto' : 'sync_manual';
  const result = await syncInstagramVideosFromGraphApi(session, {
    force: Boolean(body.force),
    trigger,
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        ok: false,
        requiresReauth: Boolean(result.requiresReauth),
        error: result.error || 'Instagram sync failed',
        latestVideos: result.latestVideos,
        topVideos: result.topVideos,
        lastSyncedAt: result.lastSyncedAt,
      },
      { status: result.requiresReauth ? 401 : 400 }
    );
  }

  return NextResponse.json({
    ok: true,
    cached: Boolean(result.cached),
    username: session.username,
    profileUrl: session.profileUrl,
    accountType: session.accountType,
    instagramUserId: session.instagramUserId,
    tokenExpiresAt: new Date(session.tokenExpiresAt).toISOString(),
    lastSyncedAt: result.lastSyncedAt,
    metricsAvailable: result.metricsAvailable,
    metricsMessage: result.metricsMessage,
    latestVideos: result.latestVideos,
    topVideos: result.topVideos,
  });
}
