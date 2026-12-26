import { NextResponse } from 'next/server';
import {
  appendLiveShopBooking,
  appendLiveShopContact,
  appendLiveShopOrder,
  incrementLiveShopAnalytics,
  isValidShopVendorId,
  readVendorLiveShopBucket,
  updateLiveShopBookingStatus,
  type LiveShopAnalyticsRecord,
} from '@/lib/server/live-shop-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ANALYTICS_CHANNELS = new Set<
  keyof Omit<LiveShopAnalyticsRecord, 'totalShares' | 'lastSharedAt'>
>([
  'whatsapp',
  'facebook',
  'instagram',
  'telegram',
  'twitter',
  'copy',
  'native',
  'qrOpens',
  'qrDownloads',
  'qrScans',
]);

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const vendorId = String(searchParams.get('vendorId') || '').trim();
    if (!isValidShopVendorId(vendorId)) {
      return NextResponse.json({ ok: false, error: 'Valid vendorId is required' }, { status: 400 });
    }

    const bucket = readVendorLiveShopBucket(vendorId);
    return NextResponse.json(
      { ok: true, ...bucket },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('GET /api/shop/events error:', err);
    return NextResponse.json({ ok: false, error: 'Unable to load shop events' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const vendorId = String(body?.vendorId || '').trim();
    const type = String(body?.type || '').trim().toLowerCase();

    if (!isValidShopVendorId(vendorId)) {
      return NextResponse.json({ ok: false, error: 'Valid vendorId is required' }, { status: 400 });
    }

    if (type === 'booking') {
      const name = String(body?.name || '').trim();
      const mobile = String(body?.mobile || body?.phone || '').trim();
      if (!name || !mobile) {
        return NextResponse.json(
          { ok: false, error: 'Customer name and mobile number are required.' },
          { status: 400 }
        );
      }
      const booking = appendLiveShopBooking(vendorId, body);
      return NextResponse.json({ ok: true, booking });
    }

    if (type === 'order') {
      const customerName = String(body?.customerName || body?.name || '').trim();
      const customerPhone = String(body?.customerPhone || body?.phone || '').trim();
      const items = Array.isArray(body?.items) ? body.items : [];
      if (!customerName || !customerPhone || items.length === 0) {
        return NextResponse.json(
          { ok: false, error: 'Name, mobile number, and at least 1 cart item are required.' },
          { status: 400 }
        );
      }
      const order = appendLiveShopOrder(vendorId, body);
      return NextResponse.json({ ok: true, order });
    }

    if (type === 'contact') {
      const name = String(body?.name || '').trim();
      const phone = String(body?.phone || body?.mobile || '').trim();
      if (!name || !phone) {
        return NextResponse.json(
          { ok: false, error: 'Name and mobile number are required.' },
          { status: 400 }
        );
      }
      const contact = appendLiveShopContact(vendorId, body);
      return NextResponse.json({ ok: true, contact });
    }

    if (type === 'analytics') {
      const channel = String(body?.channel || '').trim() as keyof Omit<
        LiveShopAnalyticsRecord,
        'totalShares' | 'lastSharedAt'
      >;
      if (!ANALYTICS_CHANNELS.has(channel)) {
        return NextResponse.json({ ok: false, error: 'Invalid analytics channel' }, { status: 400 });
      }
      const analytics = incrementLiveShopAnalytics(vendorId, channel);
      return NextResponse.json({ ok: true, analytics });
    }

    return NextResponse.json({ ok: false, error: 'Unsupported event type' }, { status: 400 });
  } catch (err) {
    console.error('POST /api/shop/events error:', err);
    return NextResponse.json({ ok: false, error: 'Unable to save event' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const vendorId = String(body?.vendorId || '').trim();
    const bookingId = String(body?.bookingId || '').trim();
    const status = String(body?.status || '').trim() as 'Pending' | 'Confirmed' | 'Completed';
    if (
      !isValidShopVendorId(vendorId) ||
      !bookingId ||
      !['Pending', 'Confirmed', 'Completed'].includes(status)
    ) {
      return NextResponse.json({ ok: false, error: 'Invalid status update request' }, { status: 400 });
    }

    const updated = updateLiveShopBookingStatus(vendorId, bookingId, status);
    return NextResponse.json({ ok: updated });
  } catch (err) {
    console.error('PATCH /api/shop/events error:', err);
    return NextResponse.json({ ok: false, error: 'Unable to update status' }, { status: 500 });
  }
}
