import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { extractBearerToken, verifyAdminRequest } from '@/lib/server/firestore-rest';
import {
  generateVendorApiKey,
  getExternalConnectionConfig,
  getRuntimeAllInboundVendors,
  getRuntimeSyncLogs,
  updateExternalConnectionConfig,
  validateExternalHttpsUrl,
} from '@/lib/server/referral-bridge';

export const dynamic = 'force-dynamic';

const updateConfigSchema = z.object({
  websiteName: z.string().trim().min(1).max(120).optional(),
  websiteUrl: z.string().trim().min(1).max(300).optional(),
  apiBaseUrl: z.string().trim().min(1).max(300).optional(),
  enabled: z.boolean().optional(),
  referralIdRequired: z.boolean().optional(),
  defaultCommission: z.number().min(0).max(1000000).optional(),
  action: z.enum(['generate_api_key', 'revoke_api_key']).optional(),
});

function getSecretConfigurationFlags(hasGeneratedApiKey?: boolean) {
  return {
    hasInboundApiKey: Boolean(process.env.REFERRAL_API_KEY?.trim() || hasGeneratedApiKey),
    hasGeneratedApiKey: Boolean(hasGeneratedApiKey),
    hasEnvInboundApiKey: Boolean(process.env.REFERRAL_API_KEY?.trim()),
    hasInboundWebhookSecret: Boolean(process.env.REFERRAL_WEBHOOK_SECRET?.trim()),
    hasOutboundApiKey: Boolean(process.env.EXTERNAL_AGENT_API_KEY?.trim()),
    hasOutboundWebhookSecret: Boolean(process.env.EXTERNAL_AGENT_WEBHOOK_SECRET?.trim()),
  };
}

export async function GET(req: NextRequest) {
  const admin = await verifyAdminRequest(req);
  if (!admin) {
    return NextResponse.json({ error: 'Admin authentication required.' }, { status: 403 });
  }

  const token = extractBearerToken(req) || undefined;

  try {
    const config = await getExternalConnectionConfig(token);
    return NextResponse.json(
      {
        config,
        secrets: getSecretConfigurationFlags(config.hasGeneratedApiKey),
        runtimeVendors: getRuntimeAllInboundVendors(),
        runtimeLogs: getRuntimeSyncLogs(),
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error('GET /api/external-referral/config error:', err);
    return NextResponse.json({ error: 'Failed to load external connection config.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const admin = await verifyAdminRequest(req);
  if (!admin) {
    return NextResponse.json({ error: 'Admin authentication required.' }, { status: 403 });
  }

  const token = extractBearerToken(req) || undefined;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = updateConfigSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed.', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const data = parsed.data;

  if (data.websiteUrl) {
    const urlCheck = validateExternalHttpsUrl(data.websiteUrl);
    if (!urlCheck.ok) {
      return NextResponse.json({ error: `Website URL rejected: ${urlCheck.error}` }, { status: 400 });
    }
  }

  if (data.apiBaseUrl) {
    const apiCheck = validateExternalHttpsUrl(data.apiBaseUrl);
    if (!apiCheck.ok) {
      return NextResponse.json({ error: `API Base URL rejected: ${apiCheck.error}` }, { status: 400 });
    }
  }

  try {
    if (data.action === 'generate_api_key') {
      const generated = generateVendorApiKey();
      const updated = await updateExternalConnectionConfig(
        {
          apiKeyHash: generated.hash,
          apiKeyPrefix: generated.prefix,
          apiKeyUpdatedAt: new Date().toISOString(),
          webhookAuthStatus: 'verified',
        },
        token
      );
      return NextResponse.json(
        {
          success: true,
          generatedApiKey: generated.rawKey,
          config: updated,
          secrets: getSecretConfigurationFlags(updated.hasGeneratedApiKey),
        },
        { status: 200 }
      );
    }

    if (data.action === 'revoke_api_key') {
      const updated = await updateExternalConnectionConfig(
        {
          apiKeyHash: null,
          apiKeyPrefix: null,
          apiKeyUpdatedAt: null,
          webhookAuthStatus:
            process.env.REFERRAL_API_KEY?.trim() || process.env.REFERRAL_WEBHOOK_SECRET?.trim()
              ? 'verified'
              : 'unconfigured',
        },
        token
      );
      return NextResponse.json(
        {
          success: true,
          revoked: true,
          config: updated,
          secrets: getSecretConfigurationFlags(updated.hasGeneratedApiKey),
        },
        { status: 200 }
      );
    }

    const updated = await updateExternalConnectionConfig(
      {
        ...(data.websiteName !== undefined ? { websiteName: data.websiteName } : {}),
        ...(data.websiteUrl !== undefined ? { websiteUrl: data.websiteUrl } : {}),
        ...(data.apiBaseUrl !== undefined ? { apiBaseUrl: data.apiBaseUrl } : {}),
        ...(data.enabled !== undefined ? { enabled: data.enabled } : {}),
        ...(data.referralIdRequired !== undefined ? { referralIdRequired: data.referralIdRequired } : {}),
        ...(data.defaultCommission !== undefined ? { defaultCommission: data.defaultCommission } : {}),
      },
      token
    );

    return NextResponse.json(
      {
        success: true,
        config: updated,
        secrets: getSecretConfigurationFlags(updated.hasGeneratedApiKey),
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error('POST /api/external-referral/config error:', err);
    return NextResponse.json({ error: 'Failed to update external connection config.' }, { status: 500 });
  }
}
