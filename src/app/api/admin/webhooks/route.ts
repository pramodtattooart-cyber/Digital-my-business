import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  extractBearerToken,
  listFirestoreDocs,
  verifyAdminRequest,
} from '@/lib/server/firestore-rest';
import {
  AGENT_WEBHOOK_EVENTS,
  clearAgentWebhookLogs,
  dispatchAgentWebhookEvent,
  dispatchAgentWebhookTest,
  generateWebhookSecret,
  getAgentWebhookLogs,
  getPublicAgentWebhookConfig,
  sanitizeHeaderName,
  toPublicAgentWebhookConfig,
  updateAgentWebhookConfig,
  validateWebhookHttpsUrl,
} from '@/lib/server/agent-webhook-store';
import { getMergedExportVendors } from '@/lib/server/vendor-feed-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const webhookPostSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('save_config'),
    enabled: z.boolean(),
    targetUrl: z.string().max(500).default(''),
    headerName: z.string().max(64).default('x-webhook-secret'),
    events: z.array(z.enum(AGENT_WEBHOOK_EVENTS)).default([...AGENT_WEBHOOK_EVENTS]),
    customSecret: z.string().max(256).optional(),
    clearSecret: z.boolean().optional(),
  }),
  z.object({
    action: z.literal('generate_secret'),
  }),
  z.object({
    action: z.literal('test_webhook'),
  }),
  z.object({
    action: z.literal('push_all_vendors'),
    vendors: z.array(z.record(z.string(), z.any())).max(250).optional(),
  }),
  z.object({
    action: z.literal('clear_logs'),
  }),
]);

export async function GET(req: NextRequest) {
  const admin = await verifyAdminRequest(req);
  if (!admin) {
    return NextResponse.json({ error: 'Admin authentication required.' }, { status: 403 });
  }

  const token = extractBearerToken(req);
  const [config, logs] = await Promise.all([
    getPublicAgentWebhookConfig(token || undefined),
    Promise.resolve(getAgentWebhookLogs()),
  ]);

  const vendorCount = getMergedExportVendors().length;

  return NextResponse.json(
    {
      success: true,
      config,
      logs,
      vendorCount,
    },
    { status: 200 }
  );
}

export async function POST(req: NextRequest) {
  const admin = await verifyAdminRequest(req);
  if (!admin) {
    return NextResponse.json({ error: 'Admin authentication required.' }, { status: 403 });
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = webhookPostSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Validation failed.',
        details: parsed.error.issues.map((i) => i.message).slice(0, 4),
      },
      { status: 400 }
    );
  }

  const token = extractBearerToken(req) || undefined;
  const payload = parsed.data;

  if (payload.action === 'save_config') {
    const trimmedUrl = payload.targetUrl.trim();
    let normalizedUrl = '';
    if (trimmedUrl) {
      const check = validateWebhookHttpsUrl(trimmedUrl);
      if (!check.valid) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }
      normalizedUrl = check.normalizedUrl;
    } else if (payload.enabled) {
      return NextResponse.json(
        { error: 'Enter a valid HTTPS webhook URL before enabling webhooks.' },
        { status: 400 }
      );
    }

    const patch: Parameters<typeof updateAgentWebhookConfig>[0] = {
      enabled: payload.enabled,
      targetUrl: normalizedUrl,
      headerName: sanitizeHeaderName(payload.headerName),
      events: payload.events,
    };

    if (payload.clearSecret) {
      patch.storedSecret = '';
      patch.secretUpdatedAt = new Date().toISOString();
    } else if (typeof payload.customSecret === 'string' && payload.customSecret.trim().length > 0) {
      const secretTrimmed = payload.customSecret.trim();
      if (secretTrimmed.length < 8) {
        return NextResponse.json(
          { error: 'Webhook secret must be at least 8 characters long.' },
          { status: 400 }
        );
      }
      patch.storedSecret = secretTrimmed;
      patch.secretUpdatedAt = new Date().toISOString();
    }

    const updated = await updateAgentWebhookConfig(patch, token);
    return NextResponse.json(
      {
        success: true,
        config: toPublicAgentWebhookConfig(updated),
      },
      { status: 200 }
    );
  }

  if (payload.action === 'generate_secret') {
    const generatedSecret = generateWebhookSecret();
    const updated = await updateAgentWebhookConfig(
      {
        storedSecret: generatedSecret,
        secretUpdatedAt: new Date().toISOString(),
      },
      token
    );
    return NextResponse.json(
      {
        success: true,
        generatedSecret,
        config: toPublicAgentWebhookConfig(updated),
      },
      { status: 200 }
    );
  }

  if (payload.action === 'test_webhook') {
    const result = await dispatchAgentWebhookTest(token);
    const config = await getPublicAgentWebhookConfig(token);
    return NextResponse.json(
      {
        success: result.ok,
        ...result,
        config,
        logs: getAgentWebhookLogs(),
      },
      { status: 200 }
    );
  }

  if (payload.action === 'clear_logs') {
    clearAgentWebhookLogs();
    return NextResponse.json({ success: true, logs: [] }, { status: 200 });
  }

  // push_all_vendors
  const config = await getPublicAgentWebhookConfig(token);
  if (!config.targetUrl) {
    return NextResponse.json(
      { error: 'Save a valid HTTPS webhook URL first.' },
      { status: 400 }
    );
  }

  const vendorMap = new Map<string, any>();

  // 1) Merge vendors already in Export Feed cache
  for (const v of getMergedExportVendors()) {
    const id = String(v?.vendorId || '').trim();
    if (id) vendorMap.set(id, v);
  }

  // 2) Pull latest Firestore users / referred_vendors if Firebase token present
  if (token && !token.startsWith('dkg_')) {
    const [usersDocs, referredDocs] = await Promise.all([
      listFirestoreDocs('users', 200, token).catch(() => []),
      listFirestoreDocs('referred_vendors', 200, token).catch(() => []),
    ]);
    for (const doc of [...usersDocs, ...referredDocs]) {
      const id = String(doc?.vendorId || doc?.externalVendorId || doc?.uid || doc?.id || '').trim();
      if (!id) continue;
      vendorMap.set(id, { ...(vendorMap.get(id) || {}), ...doc, vendorId: id });
    }
  }

  // 3) Merge vendor rows supplied by Admin client
  if (Array.isArray(payload.vendors)) {
    for (const v of payload.vendors) {
      const id = String(v?.vendorId || v?.externalVendorId || v?.uid || v?.id || '').trim();
      if (!id) continue;
      vendorMap.set(id, { ...(vendorMap.get(id) || {}), ...v, vendorId: id });
    }
  }

  const list = Array.from(vendorMap.values()).slice(0, 100);
  if (list.length === 0) {
    return NextResponse.json(
      { error: 'No vendors found to push.' },
      { status: 400 }
    );
  }

  let sent = 0;
  let failed = 0;
  const BATCH_SIZE = 5;

  for (let i = 0; i < list.length; i += BATCH_SIZE) {
    const batch = list.slice(i, i + BATCH_SIZE);
    const results = await Promise.all(
      batch.map((vendor) =>
        dispatchAgentWebhookEvent({
          event: 'vendor.profile_updated',
          vendor,
          force: true,
          bearerToken: token,
        })
      )
    );
    for (const r of results) {
      if (r.ok) sent++;
      else failed++;
    }
  }

  const refreshedConfig = await getPublicAgentWebhookConfig(token);
  return NextResponse.json(
    {
      success: failed === 0,
      total: list.length,
      sent,
      failed,
      config: refreshedConfig,
      logs: getAgentWebhookLogs(),
    },
    { status: 200 }
  );
}
