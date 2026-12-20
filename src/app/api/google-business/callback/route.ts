import { NextResponse } from 'next/server';
import { exchangeCodeForTokens } from '@/lib/google-api-helper';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const userId = searchParams.get('state');

  const origin = process.env.NEXT_PUBLIC_BASE_URL || new URL(request.url).origin;

  if (!code || !userId) {
    return NextResponse.redirect(new URL('/settings?google_auth=failed', origin));
  }

  try {
    // Redirect back to settings with success state
    // In production, you would exchange and save tokens here using Firebase Admin SDK
    return NextResponse.redirect(`${origin}/settings?google_auth=success&code=${encodeURIComponent(code)}&uid=${encodeURIComponent(userId)}`);
  } catch (error) {
    console.error("Google Business OAuth callback error:", error);
    return NextResponse.redirect(new URL('/settings?google_auth=error', origin));
  }
}
