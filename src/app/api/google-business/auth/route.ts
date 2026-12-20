import { NextResponse } from 'next/server';
import { getGoogleAuthUrl } from '@/lib/google-api-helper';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get('userId');

  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 });
  }

  try {
    const authUrl = await getGoogleAuthUrl(userId);
    return NextResponse.redirect(authUrl);
  } catch (error) {
    console.error("Google Business auth URL error:", error);
    return NextResponse.json({ error: 'Failed to generate auth URL' }, { status: 500 });
  }
}
