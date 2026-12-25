import { NextResponse } from 'next/server';
import {
  appendThreadMessage,
  getThreadMessages,
  isValidChatId,
  sanitizeChatId,
} from '@/lib/server/catalogue-chat-store';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const vendorId = sanitizeChatId(searchParams.get('vendorId'));
    const threadId = sanitizeChatId(searchParams.get('threadId'));
    const readerRoleParam = searchParams.get('readerRole');
    const readerRole =
      readerRoleParam === 'vendor' || readerRoleParam === 'client' ? readerRoleParam : undefined;

    if (!isValidChatId(vendorId) || !isValidChatId(threadId)) {
      return NextResponse.json({ error: 'Valid vendorId and threadId are required' }, { status: 400 });
    }

    const result = getThreadMessages({ vendorId, threadId, readerRole });
    if (!result.thread) {
      return NextResponse.json({ thread: null, messages: [] });
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error('GET /api/catalogue-chat/messages error:', err);
    return NextResponse.json({ error: 'Unable to fetch messages' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const vendorId = sanitizeChatId(body?.vendorId);
    const threadId = sanitizeChatId(body?.threadId);

    if (!isValidChatId(vendorId) || !isValidChatId(threadId)) {
      return NextResponse.json({ error: 'Valid vendorId and threadId are required' }, { status: 400 });
    }

    const senderRole =
      body?.senderRole === 'vendor' || body?.senderRole === 'bot' ? body.senderRole : 'client';
    const type =
      body?.type === 'image' || body?.type === 'voice' || body?.type === 'profile'
        ? body.type
        : 'text';

    const result = appendThreadMessage({
      vendorId,
      threadId,
      senderRole,
      senderName: String(body?.senderName || (senderRole === 'vendor' ? 'Shop' : 'Visitor')),
      type,
      text: typeof body?.text === 'string' ? body.text : undefined,
      mediaDataUrl: typeof body?.mediaDataUrl === 'string' ? body.mediaDataUrl : undefined,
      mediaMime: typeof body?.mediaMime === 'string' ? body.mediaMime : undefined,
      durationSec: typeof body?.durationSec === 'number' ? body.durationSec : undefined,
      profileCard: body?.profileCard,
      clientName: typeof body?.clientName === 'string' ? body.clientName : undefined,
      clientPhone: typeof body?.clientPhone === 'string' ? body.clientPhone : undefined,
      source:
        body?.source === 'contact' || body?.source === 'direct' ? body.source : 'catalogue',
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error('POST /api/catalogue-chat/messages error:', err);
    return NextResponse.json({ error: 'Unable to send message' }, { status: 500 });
  }
}
