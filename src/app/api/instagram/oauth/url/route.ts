import { NextRequest, NextResponse } from 'next/server';
import {
  IG_CALLBACK_PATH,
  IG_STATE_COOKIE_NAME,
  createInstagramOAuthState,
  getInstagramAdminSettings,
  getInstagramAppCredentials,
  getInstagramRedirectUri,
} from '@/lib/server/instagram-oauth';
import { verifyFirebaseIdToken } from '@/lib/server/firestore-rest';

const INSTAGRAM_AUTHORIZE_URL = 'https://www.instagram.com/oauth/authorize';
const INSTAGRAM_OAUTH_SCOPES = 'instagram_business_basic,instagram_business_manage_insights';

export async function GET(request: NextRequest) {
  const adminSettings = getInstagramAdminSettings();
  if (!adminSettings.enabled) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Instagram integration is currently disabled by the platform administrator.',
      },
      { status: 403 }
    );
  }

  const { appId, isConfigured } = getInstagramAppCredentials();
  if (!isConfigured || !appId) {
    return NextResponse.json(
      {
        ok: false,
        configured: false,
        redirectUri: getInstagramRedirectUri(),
        error:
          'INSTAGRAM_APP_ID and INSTAGRAM_APP_SECRET are not configured yet in Settings > Secrets.',
      },
      { status: 400 }
    );
  }

  // Bind optional verified Firebase vendor UID so the server can index the session to the vendor
  let vendorUid: string | undefined;
  const authHeader = request.headers.get('authorization') || '';
  if (authHeader.startsWith('Bearer ')) {
    const idToken = authHeader.slice(7).trim();
    if (idToken) {
      const verified = await verifyFirebaseIdToken(idToken);
      if (verified?.uid) {
        vendorUid = verified.uid;
      }
    }
  }

  const { state, nonce } = createInstagramOAuthState(vendorUid);
  const redirectUri = getInstagramRedirectUri();

  const params = new URLSearchParams({
    enable_fb_login: '0',
    force_authentication: '1',
    client_id: appId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: INSTAGRAM_OAUTH_SCOPES,
    state,
  });

  const response = NextResponse.json({
    ok: true,
    url: `${INSTAGRAM_AUTHORIZE_URL}?${params.toString()}`,
    redirectUri,
  });

  response.cookies.set(IG_STATE_COOKIE_NAME, nonce, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: IG_CALLBACK_PATH,
    maxAge: 600,
  });

  return response;
}
