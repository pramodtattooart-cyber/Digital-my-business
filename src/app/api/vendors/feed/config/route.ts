import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { extractBearerToken, verifyAdminRequest } from '@/lib/server/firestore-rest';
import {
  generateVendorFeedApiKey,
  getVendorFeedConfig,
  normalizeOrigin,
  updateVendorFeedConfig,
} from '@/lib/server/vendor-feed-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const updateSchema = z.object({
  action: z.enum(['generate_api_key', 'revoke_api_key', 'update_settings']).optional(),
  enabled: z.boolean().optional(),
  allowedOrigins: z.array(z.string().trim().min(1).max(300)).max(25).optional(),
});

function buildPublicConfigResponse(config: Awaited<ReturnType<typeof getVendorFeedConfig>>) {
  const hasEnvKey = Boolean(
    process.env.DUKAANGO_API_KEY?.trim() ||
      process.env.VENDOR_SOURCE_API_KEY?.trim() ||
      process.env.VENDOR_FEED_API_KEY?.trim() ||
      process.env.REFERRAL_API_KEY?.trim()
  );
  const hasGeneratedKey = Boolean(config.apiKeyHash);
  return {
    enabled: config.enabled,
    hasApiKey: hasEnvKey || hasGeneratedKey,
    hasGeneratedKey,
    hasEnvKey,
    apiKeyPrefix: config.apiKeyPrefix,
    apiKeyUpdatedAt: config.apiKeyUpdatedAt,
    allowedOrigins: config.allowedOrigins,
    lastSyncedAt: config.lastSyncedAt,
    syncedVendorCount: config.syncedVendorCount,
    updatedAt: config.updatedAt,
  };
}

export async function GET(req: NextRequest) {
  const admin = await verifyAdminRequest(req);
  if (!admin) {
    return NextResponse.json({ error: 'Admin authentication required.' }, { status: 403 });
  }

  const token = extractBearerToken(req) || undefined;
  const firebaseToken = token && !token.startsWith('dkg_') ? token : undefined;

  try {
    const config = await getVendorFeedConfig(firebaseToken);
    return NextResponse.json(
      {
        success: true,
        config: buildPublicConfigResponse(config),
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error('GET /api/vendors/feed/config error:', err);
    return NextResponse.json({ error: 'Failed to load Vendor Export API config.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const admin = await verifyAdminRequest(req);
  if (!admin) {
    return NextResponse.json({ error: 'Admin authentication required.' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid request payload.', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const token = extractBearerToken(req) || undefined;
  const firebaseToken = token && !token.startsWith('dkg_') ? token : undefined;

  try {
    if (data.action === 'generate_api_key') {
      const generated = generateVendorFeedApiKey();
      const updated = await updateVendorFeedConfig(
        {
          apiKeyHash: generated.hash,
          apiKeyPrefix: generated.prefix,
          apiKeyUpdatedAt: new Date().toISOString(),
          enabled: true,
        },
        firebaseToken
      );

      return NextResponse.json(
        {
          success: true,
          generatedApiKey: generated.rawKey,
          config: buildPublicConfigResponse(updated),
        },
        { status: 200 }
      );
    }

    if (data.action === 'revoke_api_key') {
      const updated = await updateVendorFeedConfig(
        {
          apiKeyHash: null,
          apiKeyPrefix: null,
          apiKeyUpdatedAt: null,
        },
        firebaseToken
      );
      return NextResponse.json(
        {
          success: true,
          revoked: true,
          config: buildPublicConfigResponse(updated),
        },
        { status: 200 }
      );
    }

    if (data.allowedOrigins) {
      const invalidOrigins = data.allowedOrigins.filter((o) => !normalizeOrigin(o));
      if (invalidOrigins.length > 0) {
        return NextResponse.json(
          {
            error: `Invalid website origin URL(s): ${invalidOrigins.join(', ')}. Use full https://domain.com format.`,
          },
          { status: 400 }
        );
      }
    }

    const updated = await updateVendorFeedConfig(
      {
        ...(data.enabled !== undefined ? { enabled: data.enabled } : {}),
        ...(data.allowedOrigins !== undefined ? { allowedOrigins: data.allowedOrigins } : {}),
      },
      firebaseToken
    );

    return NextResponse.json(
      {
        success: true,
        config: buildPublicConfigResponse(updated),
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error('POST /api/vendors/feed/config error:', err);
    return NextResponse.json({ error: 'Failed to update Vendor Export API config.' }, { status: 500 });
  }
}
