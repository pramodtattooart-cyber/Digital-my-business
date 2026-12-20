import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getFirestoreDoc, patchFirestoreDoc, verifyAdminRequest } from '@/lib/server/firestore-rest';
import {
  DEFAULT_EXTERNAL_WEBSITE_URL,
  dispatchExternalPostWithRetry,
  findAgentByReferralCode,
  getExternalConnectionConfig,
  normalizeReferralCode,
  upsertReferredVendor,
} from '@/lib/server/referral-bridge';
import type { ReferralSyncLog } from '@/lib/referral-types';

export const dynamic = 'force-dynamic';

const retrySchema = z.object({
  logId: z.string().min(3).max(120),
});

/**
 * Admin-authenticated manual retry endpoint for failed inbound or outbound sync logs.
 */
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

  const parsed = retrySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'logId is required.' }, { status: 400 });
  }

  try {
    const log = (await getFirestoreDoc('referral_sync_logs', parsed.data.logId)) as ReferralSyncLog | null;
    if (!log) {
      return NextResponse.json({ error: 'Sync log not found.' }, { status: 404 });
    }

    if (!log.payloadSnapshot) {
      return NextResponse.json(
        { error: 'This log entry has no saved payload snapshot to replay.' },
        { status: 400 }
      );
    }

    let payload: Record<string, any>;
    try {
      payload = JSON.parse(log.payloadSnapshot);
    } catch {
      return NextResponse.json({ error: 'Saved payload snapshot is malformed.' }, { status: 400 });
    }

    const now = new Date().toISOString();

    if (log.direction === 'inbound') {
      const code = normalizeReferralCode(payload.referralId || payload.referralCode || log.referralId || '');
      if (!code) {
        return NextResponse.json({ error: 'Referral ID missing in payload.' }, { status: 400 });
      }
      const agent = await findAgentByReferralCode(code);
      if (!agent) {
        await patchFirestoreDoc('referral_sync_logs', log.id, {
          attempts: Number(log.attempts || 1) + 1,
          errorMessage: `Retry failed: Referral ID ${code} still not found.`,
          updatedAt: now,
        });
        return NextResponse.json({ ok: false, error: `Referral ID ${code} not found.` }, { status: 404 });
      }

      const result = await upsertReferredVendor(
        {
          ...payload,
          externalVendorId: String(payload.externalVendorId || log.externalVendorId || ''),
          referralId: agent.referralId,
          sourceWebsite: payload.sourceWebsite || log.sourceWebsite || DEFAULT_EXTERNAL_WEBSITE_URL,
        },
        agent
      );

      await patchFirestoreDoc('referral_sync_logs', log.id, {
        status: 'success',
        httpStatus: 200,
        attempts: Number(log.attempts || 1) + 1,
        errorMessage: '',
        agentId: agent.agentId,
        responseSnippet: JSON.stringify({ id: result.vendor.id, replayed: true }),
        updatedAt: now,
      });

      return NextResponse.json({ ok: true, vendor: result.vendor, stats: result.stats }, { status: 200 });
    }

    // Outbound replay
    const conn = await getExternalConnectionConfig();
    const isTrack = log.endpoint === '/api/track-referral';
    const secret = isTrack
      ? process.env.EXTERNAL_AGENT_API_KEY?.trim() || ''
      : process.env.EXTERNAL_AGENT_WEBHOOK_SECRET?.trim() || '';

    if (!secret) {
      return NextResponse.json(
        {
          ok: false,
          error: isTrack
            ? 'EXTERNAL_AGENT_API_KEY is not configured in server environment.'
            : 'EXTERNAL_AGENT_WEBHOOK_SECRET is not configured in server environment.',
        },
        { status: 503 }
      );
    }

    const retryResult = await dispatchExternalPostWithRetry({
      endpointPath: isTrack ? '/api/track-referral' : '/api/referrals/vendor-sync',
      headerName: isTrack ? 'x-api-key' : 'x-webhook-secret',
      secretValue: secret,
      payload,
      eventType: `retry_${log.eventType}`,
      referralId: log.referralId,
      agentId: log.agentId,
      externalVendorId: log.externalVendorId,
      sourceWebsite: log.sourceWebsite || conn.websiteUrl,
      apiBaseUrl: conn.apiBaseUrl,
      maxAttempts: 2,
    });

    await patchFirestoreDoc('referral_sync_logs', log.id, {
      status: retryResult.ok ? 'success' : 'failed',
      httpStatus: retryResult.status,
      attempts: Number(log.attempts || 1) + retryResult.attempts,
      errorMessage: retryResult.ok ? '' : retryResult.bodyText,
      responseSnippet: retryResult.bodyText,
      updatedAt: new Date().toISOString(),
    });

    return NextResponse.json(
      {
        ok: retryResult.ok,
        status: retryResult.status,
        error: retryResult.ok ? undefined : retryResult.bodyText,
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error('POST /api/external-referral/retry-sync error:', err);
    return NextResponse.json({ ok: false, error: err?.message || 'Retry failed.' }, { status: 500 });
  }
}
