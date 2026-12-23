import { NextRequest, NextResponse } from 'next/server';
import {
  claimFirstRunAdminPasscode,
  getAdminAuthConfigStatus,
  verifyAdminPasscodeLogin,
  verifyAdminSessionToken,
} from '@/lib/server/admin-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function extractBearerToken(req: NextRequest): string | null {
  const authHeader = req.headers.get('authorization') || '';
  if (!authHeader.toLowerCase().startsWith('bearer ')) return null;
  return authHeader.slice(7).trim() || null;
}

export async function GET(req: NextRequest) {
  const status = getAdminAuthConfigStatus();
  const token = extractBearerToken(req);
  const verified = verifyAdminSessionToken(token);

  return NextResponse.json(
    {
      ...status,
      authenticated: verified.valid,
      sessionEmail: verified.valid ? verified.email : null,
    },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ ok: false, error: 'Invalid request payload.' }, { status: 400 });
    }

    const action = typeof body.action === 'string' ? body.action.trim().toLowerCase() : 'login';
    const email = typeof body.email === 'string' ? body.email : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (action === 'setup') {
      const result = claimFirstRunAdminPasscode(email, password);
      if (!result.ok) {
        return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
      }
      return NextResponse.json(
        {
          ok: true,
          token: result.token,
          adminEmail: result.adminEmail,
          source: 'claimed',
        },
        { status: 200, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    if (action === 'login') {
      const result = verifyAdminPasscodeLogin(email, password);
      if (!result.ok) {
        return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
      }
      return NextResponse.json(
        {
          ok: true,
          token: result.token,
          adminEmail: result.adminEmail,
        },
        { status: 200, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return NextResponse.json({ ok: false, error: 'Unsupported action.' }, { status: 400 });
  } catch (err) {
    console.error('Admin auth route error:', err);
    return NextResponse.json(
      { ok: false, error: 'Admin authentication service error.' },
      { status: 500 }
    );
  }
}
