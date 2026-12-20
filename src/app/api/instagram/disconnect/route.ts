import { NextRequest, NextResponse } from 'next/server';
import {
  IG_SESSION_COOKIE_NAME,
  deleteInstagramSession,
  getInstagramSession,
  isAllowedRequestOrigin,
  recordInstagramLog,
} from '@/lib/server/instagram-oauth';
import { verifyFirebaseIdToken } from '@/lib/server/firestore-rest';

export async function POST(request: NextRequest) {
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
  const existing = getInstagramSession(sessionId, vendorUid);

  deleteInstagramSession(sessionId, vendorUid);

  recordInstagramLog({
    vendorUid: vendorUid || existing?.vendorUid,
    username: existing?.username,
    action: 'disconnect',
    status: 'success',
    apiCalls: 0,
  });

  const response = NextResponse.json({ ok: true, disconnected: true });
  response.cookies.set(IG_SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: '/',
    maxAge: 0,
  });
  return response;
}
