import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  extractBearerToken,
  getFirestoreDoc,
  patchFirestoreDoc,
  verifyAdminRequest,
} from '@/lib/server/firestore-rest';
import {
  DEFAULT_EXTERNAL_API_BASE_URL,
  DEFAULT_EXTERNAL_WEBSITE_URL,
  dispatchExternalPostWithRetry,
  findAgentByReferralCode,
  generateUniqueEventId,
  getExternalConnectionConfig,
  getRuntimeSyncLogs,
  normalizeReferralCode,
  registerKnownAgentIdentity,
  upsertReferredVendor,
} from '@/lib/server/referral-bridge';
import {
  lookupJobPortalReferralCode,
  syncVendorToJobPortalDirect,
} from '@/lib/server/job-portal-bridge';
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

  const token = extractBearerToken(req) || undefined;

  let body: unknown;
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
    const firestoreLog = (await getFirestoreDoc('referral_sync_logs', parsed.data.logId, token).catch(
      () => null
    )) as ReferralSyncLog | null;
    const runtimeLog = getRuntimeSyncLogs().find((l) => l.id === parsed.data.logId) || null;
    const log = firestoreLog || runtimeLog;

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
    const retryEventId = generateUniqueEventId('retry');

    if (log.direction === 'inbound') {
      const code = normalizeReferralCode(payload.referralId || payload.referralCode || log.referralId || '');
      if (!code) {
        return NextResponse.json({ error: 'Referral ID missing in payload.' }, { status: 400 });
      }
      let agent = await findAgentByReferralCode(code, token);
      if (!agent) {
        const jpAgent = await lookupJobPortalReferralCode(code).catch(() => null);
        if (jpAgent?.found) {
          agent = {
            agentId: jpAgent.candidateUid || jpAgent.workerDocId || `JP_${jpAgent.referralId}`,
            agentName: jpAgent.agentName,
            referralId: jpAgent.referralId,
            role: jpAgent.role || 'Agent',
            status: 'Active',
            sourceCollection: 'external',
          };
          registerKnownAgentIdentity(agent);
        }
      }

      if (!agent) {
        if (firestoreLog) {
          await patchFirestoreDoc(
            'referral_sync_logs',
            log.id,
            {
              attempts: Number(log.attempts || 1) + 1,
              errorMessage: `Retry failed: Referral ID ${code} still not found.`,
              updatedAt: now,
            },
            true,
            token
          ).catch(() => {});
        }
        return NextResponse.json({ ok: false, error: `Referral ID ${code} not found.` }, { status: 404 });
      }

      const result = await upsertReferredVendor(
        {
          ...payload,
          externalVendorId: String(payload.externalVendorId || log.externalVendorId || ''),
          referralId: agent.referralId,
          sourceWebsite: payload.sourceWebsite || log.sourceWebsite || DEFAULT_EXTERNAL_WEBSITE_URL,
          eventId: retryEventId,
          lastUpdatedDate: now,
        },
        agent,
        { bearerToken: token }
      );

      if (runtimeLog) {
        runtimeLog.status = 'success';
        runtimeLog.httpStatus = 200;
        runtimeLog.attempts = Number(log.attempts || 1) + 1;
        runtimeLog.errorMessage = '';
        runtimeLog.responseSnippet = JSON.stringify({ id: result.vendor.id, replayed: true, eventId: retryEventId });
        runtimeLog.updatedAt = now;
      }

      if (firestoreLog) {
        await patchFirestoreDoc(
          'referral_sync_logs',
          log.id,
          {
            status: 'success',
            httpStatus: 200,
            attempts: Number(log.attempts || 1) + 1,
            errorMessage: '',
            agentId: agent.agentId,
            eventId: retryEventId,
            responseSnippet: JSON.stringify({ id: result.vendor.id, replayed: true, eventId: retryEventId }),
            updatedAt: now,
          },
          true,
          token
        ).catch(() => {});
      }

      return NextResponse.json({ ok: true, eventId: retryEventId, vendor: result.vendor, stats: result.stats }, { status: 200 });
    }

    // Outbound replay
    const conn = await getExternalConnectionConfig(token);
    const isTrack = log.endpoint === '/api/track-referral';
    const secret = isTrack
      ? process.env.EXTERNAL_AGENT_API_KEY?.trim() || ''
      : process.env.EXTERNAL_AGENT_WEBHOOK_SECRET?.trim() || process.env.EXTERNAL_AGENT_API_KEY?.trim() || '';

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
      payload: { ...payload, eventId: retryEventId, lastUpdatedDate: now },
      eventType: `retry_${log.eventType}`,
      eventId: retryEventId,
      referralId: log.referralId,
      agentId: log.agentId,
      externalVendorId: log.externalVendorId,
      sourceWebsite: log.sourceWebsite || conn.websiteUrl,
      apiBaseUrl: conn.apiBaseUrl || DEFAULT_EXTERNAL_API_BASE_URL,
      maxAttempts: 2,
      bearerToken: token,
    });

    let finalOk = retryResult.ok;
    let finalStatus = retryResult.status;
    let finalBody = retryResult.bodyText;

    if (!finalOk && !isTrack) {
      const refCode = String(payload.referralId || log.referralId || '');
      const extId = String(payload.externalVendorId || log.externalVendorId || '');
      if (refCode && extId) {
        const directRes = await syncVendorToJobPortalDirect(
          {
            ...payload,
            referralId: refCode,
            externalVendorId: extId,
            eventId: retryEventId,
            lastUpdatedDate: now,
          },
          secret
        );
        if (directRes.ok) {
          finalOk = true;
          finalStatus = directRes.status || 200;
          finalBody = JSON.stringify({
            channel: 'job-portal-direct-firestore',
            vendorDocId: directRes.vendorDocId,
            agentName: directRes.agent?.agentName,
          });
        } else if (directRes.error) {
          finalBody = directRes.error;
        }
      }
    }

    if (runtimeLog) {
      runtimeLog.status = finalOk ? 'success' : 'failed';
      runtimeLog.httpStatus = finalStatus;
      runtimeLog.attempts = Number(log.attempts || 1) + retryResult.attempts;
      runtimeLog.errorMessage = finalOk ? '' : finalBody;
      runtimeLog.responseSnippet = finalBody;
      runtimeLog.updatedAt = new Date().toISOString();
    }

    if (firestoreLog) {
      await patchFirestoreDoc(
        'referral_sync_logs',
        log.id,
        {
          status: finalOk ? 'success' : 'failed',
          httpStatus: finalStatus,
          attempts: Number(log.attempts || 1) + retryResult.attempts,
          errorMessage: finalOk ? '' : finalBody,
          responseSnippet: finalBody,
          updatedAt: new Date().toISOString(),
        },
        true,
        token
      ).catch(() => {});
    }

    if (log.externalVendorId && !isTrack) {
      const updatedAt = new Date().toISOString();
      await patchFirestoreDoc(
        'users',
        log.externalVendorId,
        {
          referralSyncStatus: finalOk ? 'synced' : 'failed',
          referralLastSyncAt: updatedAt,
          referralSyncError: finalOk ? '' : String(finalBody || '').slice(0, 480),
        },
        true,
        token
      ).catch(() => {});
    }

    return NextResponse.json(
      {
        ok: finalOk,
        eventId: retryEventId,
        status: finalStatus,
        error: finalOk ? undefined : finalBody,
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error('POST /api/external-referral/retry-sync error:', err);
    return NextResponse.json({ ok: false, error: err?.message || 'Retry failed.' }, { status: 500 });
  }
}
