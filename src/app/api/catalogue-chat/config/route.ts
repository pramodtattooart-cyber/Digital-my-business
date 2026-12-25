import { NextResponse } from 'next/server';
import {
  getAutomationConfig,
  isValidChatId,
  sanitizeChatId,
  saveAutomationConfig,
} from '@/lib/server/catalogue-chat-store';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const vendorId = sanitizeChatId(searchParams.get('vendorId'));
    if (!isValidChatId(vendorId)) {
      return NextResponse.json({ error: 'Valid vendorId is required' }, { status: 400 });
    }
    const config = getAutomationConfig(vendorId);
    return NextResponse.json({ config });
  } catch (err) {
    console.error('GET /api/catalogue-chat/config error:', err);
    return NextResponse.json({ error: 'Unable to load automation config' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const vendorId = sanitizeChatId(body?.vendorId);
    if (!isValidChatId(vendorId)) {
      return NextResponse.json({ error: 'Valid vendorId is required' }, { status: 400 });
    }

    const config = saveAutomationConfig(vendorId, {
      isWelcomeActive: body?.isWelcomeActive,
      welcomeMessage: body?.welcomeMessage,
      autoSendProfileOnWelcome: body?.autoSendProfileOnWelcome,
      autoReplies: body?.autoReplies,
      profileSnapshot: body?.profileSnapshot,
    });

    // Optional mirror sync to alias vendor IDs (e.g. slug / uid)
    if (Array.isArray(body?.aliasVendorIds)) {
      for (const alias of body.aliasVendorIds.slice(0, 5)) {
        const cleanAlias = sanitizeChatId(alias);
        if (isValidChatId(cleanAlias) && cleanAlias !== vendorId) {
          saveAutomationConfig(cleanAlias, {
            isWelcomeActive: config.isWelcomeActive,
            welcomeMessage: config.welcomeMessage,
            autoSendProfileOnWelcome: config.autoSendProfileOnWelcome,
            autoReplies: config.autoReplies,
            profileSnapshot: config.profileSnapshot,
          });
        }
      }
    }

    return NextResponse.json({ config });
  } catch (err) {
    console.error('POST /api/catalogue-chat/config error:', err);
    return NextResponse.json({ error: 'Unable to save automation config' }, { status: 500 });
  }
}
