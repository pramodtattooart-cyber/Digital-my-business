import { NextResponse } from 'next/server';
import {
  deleteThread,
  getOrCreateThread,
  isValidChatId,
  listThreadsForVendorIds,
  sanitizeChatId,
} from '@/lib/server/catalogue-chat-store';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const primary = sanitizeChatId(searchParams.get('vendorId'));
    const altsRaw = String(searchParams.get('vendorIds') || '');
    const list = [
      primary,
      ...altsRaw
        .split(',')
        .map((s) => sanitizeChatId(s))
        .filter(Boolean),
    ].filter((id) => isValidChatId(id));

    if (list.length === 0) {
      return NextResponse.json({ error: 'Valid vendorId is required' }, { status: 400 });
    }

    const threads = listThreadsForVendorIds(list.slice(0, 8));
    return NextResponse.json({ threads });
  } catch (err) {
    console.error('GET /api/catalogue-chat/threads error:', err);
    return NextResponse.json({ error: 'Unable to load chat threads' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const vendorId = sanitizeChatId(body?.vendorId);
    if (!isValidChatId(vendorId)) {
      return NextResponse.json({ error: 'Valid vendorId is required' }, { status: 400 });
    }

    const threadId = body?.threadId ? sanitizeChatId(body.threadId) : undefined;
    if (threadId && !isValidChatId(threadId)) {
      return NextResponse.json({ error: 'Invalid threadId' }, { status: 400 });
    }

    const source =
      body?.source === 'contact' || body?.source === 'direct' ? body.source : 'catalogue';

    const result = getOrCreateThread({
      vendorId,
      threadId,
      source,
      clientName: String(body?.clientName || 'Catalogue Visitor'),
      clientPhone: typeof body?.clientPhone === 'string' ? body.clientPhone : undefined,
      clientAvatar: typeof body?.clientAvatar === 'string' ? body.clientAvatar : undefined,
      profileSnapshot: body?.profileSnapshot,
      triggerWelcome: body?.triggerWelcome !== false,
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error('POST /api/catalogue-chat/threads error:', err);
    return NextResponse.json({ error: 'Unable to start chat thread' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const vendorId = sanitizeChatId(searchParams.get('vendorId'));
    const threadId = sanitizeChatId(searchParams.get('threadId'));
    if (!isValidChatId(vendorId) || !isValidChatId(threadId)) {
      return NextResponse.json({ error: 'Valid vendorId and threadId are required' }, { status: 400 });
    }
    const deleted = deleteThread(vendorId, threadId);
    return NextResponse.json({ ok: deleted });
  } catch (err) {
    console.error('DELETE /api/catalogue-chat/threads error:', err);
    return NextResponse.json({ error: 'Unable to delete thread' }, { status: 500 });
  }
}
