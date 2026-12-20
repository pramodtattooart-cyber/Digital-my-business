import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  IG_CALLBACK_PATH,
  IG_SESSION_COOKIE_NAME,
  IG_STATE_COOKIE_NAME,
  consumeInstagramOAuthState,
  getInstagramAdminSettings,
  getInstagramAppCredentials,
  getInstagramRedirectUri,
  recordInstagramLog,
  renderInstagramOAuthCallbackHtml,
  saveInstagramSession,
} from '@/lib/server/instagram-oauth';
import { buildInstagramProfileUrl } from '@/lib/instagram-utils';

const INSTAGRAM_TOKEN_URL = 'https://api.instagram.com/oauth/access_token';
const INSTAGRAM_LONG_LIVED_TOKEN_URL = 'https://graph.instagram.com/access_token';

function clearStateCookie(response: NextResponse): NextResponse {
  response.cookies.set(IG_STATE_COOKIE_NAME, '', {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: IG_CALLBACK_PATH,
    maxAge: 0,
  });
  return response;
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code') ?? undefined;
  const state = request.nextUrl.searchParams.get('state') ?? undefined;
  const oauthError =
    request.nextUrl.searchParams.get('error_description') ||
    request.nextUrl.searchParams.get('error') ||
    undefined;
  const stateNonce = request.cookies.get(IG_STATE_COOKIE_NAME)?.value;

  if (oauthError) {
    recordInstagramLog({
      action: 'oauth_connect',
      status: 'error',
      apiCalls: 0,
      errorMessage: oauthError,
    });
    return clearStateCookie(
      new NextResponse(renderInstagramOAuthCallbackHtml(false, { error: oauthError }), {
        status: 400,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      })
    );
  }

  const stateCheck = consumeInstagramOAuthState(state, stateNonce);
  if (!code || !stateCheck.valid) {
    recordInstagramLog({
      action: 'oauth_connect',
      status: 'error',
      apiCalls: 0,
      errorMessage: 'Invalid or expired OAuth state token.',
    });
    return clearStateCookie(
      new NextResponse(
        renderInstagramOAuthCallbackHtml(false, {
          error: 'Invalid or expired OAuth session. Please click Connect Instagram again.',
        }),
        {
          status: 400,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        }
      )
    );
  }

  const { appId, appSecret, isConfigured } = getInstagramAppCredentials();
  if (!isConfigured) {
    return clearStateCookie(
      new NextResponse(
        renderInstagramOAuthCallbackHtml(false, {
          error: 'Instagram OAuth credentials are not configured on the server.',
        }),
        {
          status: 500,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        }
      )
    );
  }

  const redirectUri = getInstagramRedirectUri();
  const adminSettings = getInstagramAdminSettings();
  const version = adminSettings.apiVersion || 'v21.0';
  const startedAt = Date.now();
  let apiCalls = 0;

  try {
    // 1. Exchange authorization code for short-lived Instagram access token
    apiCalls += 1;
    const shortRes = await fetch(INSTAGRAM_TOKEN_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: appId,
        client_secret: appSecret,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
        code,
      }),
      cache: 'no-store',
    });

    const shortData = (await shortRes.json()) as {
      access_token?: string;
      user_id?: string | number;
      error_message?: string;
      error?: { message?: string };
    };

    if (!shortRes.ok || !shortData.access_token) {
      throw new Error(
        shortData.error_message || shortData.error?.message || 'Instagram token exchange failed'
      );
    }

    let finalToken = shortData.access_token;
    let expiresInSec = 3600;

    // 2. Exchange for 60-day long-lived token (official Graph API)
    try {
      apiCalls += 1;
      const longUrl = new URL(INSTAGRAM_LONG_LIVED_TOKEN_URL);
      longUrl.searchParams.set('grant_type', 'ig_exchange_token');
      longUrl.searchParams.set('client_secret', appSecret);
      longUrl.searchParams.set('access_token', shortData.access_token);
      const longRes = await fetch(longUrl.toString(), { cache: 'no-store' });
      const longData = (await longRes.json()) as {
        access_token?: string;
        expires_in?: number;
      };
      if (longRes.ok && longData.access_token) {
        finalToken = longData.access_token;
        expiresInSec = longData.expires_in || 60 * 24 * 3600;
      }
    } catch {
      // Fall back to short-lived token if long-lived exchange fails transiently
    }

    // 3. Fetch official Instagram profile & verify Business/Creator eligibility
    apiCalls += 1;
    const profileUrlApi = new URL(`https://graph.instagram.com/${version}/me`);
    profileUrlApi.searchParams.set(
      'fields',
      'user_id,username,name,account_type,profile_picture_url,media_count'
    );
    profileUrlApi.searchParams.set('access_token', finalToken);

    const profileRes = await fetch(profileUrlApi.toString(), { cache: 'no-store' });
    const profileData = (await profileRes.json()) as {
      id?: string;
      user_id?: string;
      username?: string;
      name?: string;
      account_type?: string;
      profile_picture_url?: string;
      error?: { message?: string };
    };

    if (!profileRes.ok || !profileData.username) {
      throw new Error(
        profileData.error?.message ||
          'Unable to load Instagram Professional account profile. Ensure you connected a Business or Creator account.'
      );
    }

    const accountType = String(profileData.account_type || 'BUSINESS').toUpperCase();
    const eligibleTypes = ['BUSINESS', 'MEDIA_CREATOR', 'CREATOR'];
    if (profileData.account_type && !eligibleTypes.includes(accountType)) {
      throw new Error(
        'Only Instagram Professional Business and Creator accounts are supported by the official Instagram Graph API.'
      );
    }

    const sessionId = crypto.randomBytes(32).toString('hex');
    const cleanUsername = String(profileData.username).trim();

    saveInstagramSession({
      sessionId,
      vendorUid: stateCheck.vendorUid,
      instagramUserId: String(profileData.user_id || profileData.id || shortData.user_id || ''),
      username: cleanUsername,
      name: profileData.name,
      accountType,
      profileUrl: buildInstagramProfileUrl(cleanUsername),
      profilePictureUrl: profileData.profile_picture_url,
      accessToken: finalToken,
      tokenExpiresAt: Date.now() + expiresInSec * 1000,
      connectedAt: new Date().toISOString(),
      status: 'connected',
      lastSyncError: null,
    });

    recordInstagramLog({
      vendorUid: stateCheck.vendorUid,
      username: cleanUsername,
      action: 'oauth_connect',
      status: 'success',
      apiCalls,
      durationMs: Date.now() - startedAt,
    });

    const response = new NextResponse(
      renderInstagramOAuthCallbackHtml(true, {
        username: cleanUsername,
        accountType,
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      }
    );

    response.cookies.set(IG_SESSION_COOKIE_NAME, sessionId, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/',
      maxAge: Math.min(expiresInSec, 60 * 60 * 24 * 60),
    });

    return clearStateCookie(response);
  } catch (err: any) {
    const errMsg = err instanceof Error ? err.message : 'Instagram OAuth connection failed';
    console.error('Instagram OAuth callback error:', errMsg);
    recordInstagramLog({
      vendorUid: stateCheck.vendorUid,
      action: 'oauth_connect',
      status: 'error',
      apiCalls,
      durationMs: Date.now() - startedAt,
      errorMessage: errMsg,
    });
    // Avoid 502/503/504 (intercepted by AI Studio proxy)
    return clearStateCookie(
      new NextResponse(renderInstagramOAuthCallbackHtml(false, { error: errMsg }), {
        status: 500,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      })
    );
  }
}
