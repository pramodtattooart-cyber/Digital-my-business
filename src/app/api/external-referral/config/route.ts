import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyAdminRequest } from '@/lib/server/firestore-rest';
import {
  getExternalConnectionConfig,
  updateExternalConnectionConfig,
  validateExternalHttpsUrl,
} from '@/lib/server/referral-bridge';

export const dynamic = 'force-dynamic';

const updateConfigSchema = z.object({
  websiteName: z.string().trim().min(1).max(120).optional(),
  websiteUrl: z.string().trim().min(1).max(300).optional(),
  apiBaseUrl: z.string().trim().min(1).max(300).optional(),
  enabled: z.boolean().optional(),
  defaultCommission: z.number().min(0).max(1000000).optional(),
});

function getSecretConfigurationFlags() {
  return {
    hasInboundApiKey: Boolean(process.env.REFERRAL_API_KEY?.trim()),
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

  try {
    const config = await getExternalConnectionConfig();
    return NextResponse.json(
      {
        config,
        secrets: getSecretConfigurationFlags(),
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

  let body: any;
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
    const updated = await updateExternalConnectionConfig({
      websiteName: data.websiteName,
      websiteUrl: data.websiteUrl,
      apiBaseUrl: data.apiBaseUrl,
      enabled: data.enabled,
      defaultCommission: data.defaultCommission,
    });
    return NextResponse.json(
      {
        success: true,
        config: updated,
        secrets: getSecretConfigurationFlags(),
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error('POST /api/external-referral/config error:', err);
    return NextResponse.json({ error: 'Failed to update external connection config.' }, { status: 500 });
  }
}
