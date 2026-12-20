import { NextRequest, NextResponse } from 'next/server';
import {
  getInstagramAdminSnapshot,
  updateInstagramAdminSettings,
} from '@/lib/server/instagram-oauth';
import { verifyAdminRequest } from '@/lib/server/firestore-rest';

export async function GET(request: NextRequest) {
  const admin = await verifyAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ ok: false, error: 'Admin authorization required.' }, { status: 403 });
  }

  return NextResponse.json({
    ok: true,
    ...getInstagramAdminSnapshot(),
  });
}

export async function POST(request: NextRequest) {
  const admin = await verifyAdminRequest(request);
  if (!admin) {
    return NextResponse.json({ ok: false, error: 'Admin authorization required.' }, { status: 403 });
  }

  let body: Record<string, any> = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON body.' }, { status: 400 });
  }

  const updated = updateInstagramAdminSettings(
    {
      enabled: typeof body.enabled === 'boolean' ? body.enabled : undefined,
      apiVersion: typeof body.apiVersion === 'string' ? body.apiVersion : undefined,
      cacheTtlMinutes:
        typeof body.cacheTtlMinutes === 'number' ? body.cacheTtlMinutes : undefined,
      defaultAutoSyncMinutes:
        typeof body.defaultAutoSyncMinutes === 'number'
          ? body.defaultAutoSyncMinutes
          : undefined,
      maxInsightsPerSync:
        typeof body.maxInsightsPerSync === 'number' ? body.maxInsightsPerSync : undefined,
    },
    admin.email || admin.uid
  );

  return NextResponse.json({
    ok: true,
    settings: updated,
    ...getInstagramAdminSnapshot(),
  });
}
