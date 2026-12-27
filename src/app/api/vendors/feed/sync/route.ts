import { NextRequest, NextResponse } from 'next/server';
import {
  extractBearerToken,
  listFirestoreDocs,
  verifyAdminRequest,
  verifyFirebaseIdToken,
} from '@/lib/server/firestore-rest';
import {
  getMergedExportVendors,
  upsertExportVendors,
} from '@/lib/server/vendor-feed-store';
import { dispatchAgentWebhookEvent } from '@/lib/server/agent-webhook-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Authenticated Sync Endpoint for the Vendor Data Feed Store
 * - Verified Admin: can bulk-sync vendor records passed in body OR trigger direct Firestore pull.
 * - Signed-in Vendor: can upsert ONLY their own vendor profile (`vendorId === signedInUser.uid`).
 */
export async function POST(req: NextRequest) {
  let body: any = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const admin = await verifyAdminRequest(req);
  if (admin) {
    const incomingList = Array.isArray(body?.vendors) ? body.vendors.slice(0, 500) : [];
    let syncedCount = 0;

    if (incomingList.length > 0) {
      const res = upsertExportVendors(incomingList);
      syncedCount += res.addedOrUpdated;
    }

    // If Admin also provided a Firebase ID token, pull latest Firestore users & referred_vendors
    const token = extractBearerToken(req);
    if (token && !token.startsWith('dkg_') && (body?.pullFromFirestore !== false || incomingList.length === 0)) {
      const [usersDocs, referredDocs] = await Promise.all([
        listFirestoreDocs('users', 250, token).catch(() => []),
        listFirestoreDocs('referred_vendors', 250, token).catch(() => []),
      ]);
      const combined = [...usersDocs, ...referredDocs];
      if (combined.length > 0) {
        const res = upsertExportVendors(combined);
        syncedCount = Math.max(syncedCount, res.addedOrUpdated);
      }
    }

    const total = getMergedExportVendors().length;
    return NextResponse.json(
      {
        success: true,
        synced: syncedCount,
        total,
        syncedAt: new Date().toISOString(),
      },
      { status: 200 }
    );
  }

  // Non-admin caller: must be a signed-in Firebase user syncing strictly their own vendor profile
  const token = extractBearerToken(req);
  const signedInUser = token ? await verifyFirebaseIdToken(token) : null;
  if (!signedInUser) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const singleVendor = body?.vendor && typeof body.vendor === 'object' ? body.vendor : null;
  if (!singleVendor) {
    return NextResponse.json({ error: 'Vendor payload is required.' }, { status: 400 });
  }

  const mergedSingleVendor = {
    ...singleVendor,
    vendorId: signedInUser.uid,
    uid: signedInUser.uid,
    id: signedInUser.uid,
  };
  const res = upsertExportVendors([mergedSingleVendor]);

  // Non-blocking outbound webhook dispatch to configured Agent Website
  void dispatchAgentWebhookEvent({
    event: 'vendor.profile_updated',
    vendor: mergedSingleVendor,
  }).catch(() => {});

  return NextResponse.json(
    {
      success: true,
      synced: res.addedOrUpdated,
      total: res.total,
      syncedAt: new Date().toISOString(),
    },
    { status: 200 }
  );
}
