import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, verifyFirebaseIdToken } from '@/lib/server/firestore-rest';
import {
  JOB_PORTAL_DATABASE_ID,
  JOB_PORTAL_ORIGIN,
  JOB_PORTAL_PROJECT_ID,
  probeJobPortalFirestoreBridge,
} from '@/lib/server/job-portal-bridge';
import {
  AGENT_DASHBOARD_PORTAL_URL,
  getExternalConnectionConfig,
} from '@/lib/server/referral-bridge';

export const dynamic = 'force-dynamic';

/**
 * Authenticated live bridge diagnostics for Dukaango <-> JobConnect Pro (Pramodtattoostudio-).
 * Never exposes secret values — returns only boolean configuration status and live reachability.
 */
export async function GET(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!token) {
    return NextResponse.json({ ok: false, error: 'Authentication required.' }, { status: 401 });
  }

  const user = await verifyFirebaseIdToken(token);
  if (!user) {
    return NextResponse.json({ ok: false, error: 'Invalid or expired auth token.' }, { status: 401 });
  }

  const testCode = (req.nextUrl.searchParams.get('code') || 'REF-PING').trim();

  try {
    const [probe, conn] = await Promise.all([
      probeJobPortalFirestoreBridge(testCode),
      getExternalConnectionConfig(token).catch(() => null),
    ]);

    const webhookSecretConfigured = Boolean(
      process.env.EXTERNAL_AGENT_WEBHOOK_SECRET?.trim() ||
        process.env.EXTERNAL_AGENT_API_KEY?.trim() ||
        process.env.REFERRAL_WEBHOOK_SECRET?.trim() ||
        process.env.REFERRAL_API_KEY?.trim()
    );

    const inboundAuthConfigured = Boolean(
      process.env.REFERRAL_API_KEY?.trim() ||
        process.env.REFERRAL_WEBHOOK_SECRET?.trim() ||
        conn?.hasGeneratedApiKey
    );

    return NextResponse.json(
      {
        ok: probe.ok,
        jobPortalUrl: AGENT_DASHBOARD_PORTAL_URL,
        jobPortalApiOrigin: conn?.apiBaseUrl || JOB_PORTAL_ORIGIN,
        jobPortalProjectId: JOB_PORTAL_PROJECT_ID,
        jobPortalDatabaseId: JOB_PORTAL_DATABASE_ID,
        firestoreBridgeReachable: probe.ok,
        firestoreLatencyMs: probe.latencyMs,
        webhookSecretConfigured,
        inboundAuthConfigured,
        bridgeEnabled: conn ? conn.enabled !== false : true,
        foundAgent: probe.foundAgent
          ? {
              referralId: probe.foundAgent.referralId,
              agentName: probe.foundAgent.agentName,
            }
          : null,
        error: probe.error || undefined,
      },
      { status: 200 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Failed to check Job Portal bridge status.' },
      { status: 500 }
    );
  }
}
