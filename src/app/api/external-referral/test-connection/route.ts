import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, verifyAdminRequest } from '@/lib/server/firestore-rest';
import {
  JOB_PORTAL_DATABASE_ID,
  JOB_PORTAL_PROJECT_ID,
  probeJobPortalFirestoreBridge,
} from '@/lib/server/job-portal-bridge';
import {
  generateUniqueEventId,
  getExternalConnectionConfig,
  recordSyncLog,
  updateExternalConnectionConfig,
  validateExternalHttpsUrl,
} from '@/lib/server/referral-bridge';

export const dynamic = 'force-dynamic';

/**
 * Admin-authenticated API & Direct Job Portal Bridge connection tester.
 * Tests:
 * 1. Direct Job Portal Firestore bridge (`dukaango-ogv4x` -> `referral_codes/{code}`).
 * 2. Configured External Website HTTP API (`GET /api/referrals/verify?code=...`).
 * 3. Server-side environment & managed API key readiness (boolean flags only, never exposing values).
 */
export async function POST(req: NextRequest) {
  const admin = await verifyAdminRequest(req);
  if (!admin) {
    return NextResponse.json({ error: 'Admin authentication required.' }, { status: 403 });
  }

  const token = extractBearerToken(req) || undefined;

  let body: { apiBaseUrl?: string; testReferralCode?: string } = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const current = await getExternalConnectionConfig(token);
  const targetBase = (body.apiBaseUrl || current.apiBaseUrl || '').trim();
  const testCode = (body.testReferralCode || 'REF-PING').trim().toUpperCase();
  const eventId = generateUniqueEventId('ping');

  const hasWebhookSecret = Boolean(
    process.env.EXTERNAL_AGENT_WEBHOOK_SECRET?.trim() ||
      process.env.REFERRAL_WEBHOOK_SECRET?.trim() ||
      current.hasGeneratedApiKey
  );
  const hasApiKey = Boolean(
    process.env.EXTERNAL_AGENT_API_KEY?.trim() ||
      process.env.REFERRAL_API_KEY?.trim() ||
      current.hasGeneratedApiKey
  );

  // 1. Always probe Direct Job Portal Firestore Bridge
  const directProbe = await probeJobPortalFirestoreBridge(testCode);

  // 2. Also probe HTTP verify endpoint if a valid HTTPS URL is supplied
  let httpReachable = false;
  let httpStatus = 0;
  let httpLatencyMs = 0;
  let isRedirect = false;
  let httpRawSnippet = '';
  let httpJson: any = null;
  let httpError = '';
  let validOrigin = current.apiBaseUrl;

  if (targetBase) {
    const check = validateExternalHttpsUrl(targetBase);
    if (!check.ok) {
      return NextResponse.json({ ok: false, error: check.error }, { status: 400 });
    }
    validOrigin = check.url.origin;
    const verifyEndpoint = `${check.url.origin}/api/referrals/verify?code=${encodeURIComponent(testCode)}`;
    const startedAt = Date.now();
    try {
      const res = await fetch(verifyEndpoint, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        redirect: 'manual',
        signal: AbortSignal.timeout(7000),
      });
      httpLatencyMs = Date.now() - startedAt;
      httpStatus = res.status;
      httpRawSnippet = (await res.text()).slice(0, 400);
      try {
        httpJson = JSON.parse(httpRawSnippet);
      } catch {
        httpJson = null;
      }
      isRedirect = res.status >= 300 && res.status < 400;
      httpReachable =
        (res.status === 200 || res.status === 404) && httpJson !== null && 'valid' in httpJson;
      if (!httpReachable) {
        httpError = isRedirect
          ? `HTTP endpoint redirected (${res.status}); direct Job Portal bridge will be used.`
          : `HTTP endpoint returned status ${res.status}.`;
      }
    } catch (err: any) {
      httpLatencyMs = Date.now() - startedAt;
      httpError = err?.message || 'HTTP endpoint unreachable; direct Job Portal bridge active.';
    }
  }

  const overallOk = directProbe.ok || httpReachable;
  const webhookAuthStatus = hasWebhookSecret || hasApiKey ? 'verified' : 'unconfigured';

  const nextConfig = await updateExternalConnectionConfig(
    {
      apiBaseUrl: validOrigin,
      connectionStatus: overallOk ? 'connected' : 'error',
      apiConnectionStatus: overallOk ? 'ok' : 'failed',
      webhookAuthStatus,
      lastSuccessfulSyncAt: overallOk ? new Date().toISOString() : current.lastSuccessfulSyncAt,
      lastFailedSyncAt: overallOk ? current.lastFailedSyncAt : new Date().toISOString(),
      lastErrorMessage: overallOk
        ? null
        : directProbe.error || httpError || 'Unable to connect to Job Portal.',
    },
    token
  );

  await recordSyncLog(
    {
      eventId,
      direction: 'outbound',
      endpoint: directProbe.ok ? 'firestore:dukaango-ogv4x/referral_codes' : '/api/referrals/verify',
      eventType: 'connection_test',
      sourceWebsite: current.websiteUrl,
      targetUrl: directProbe.ok
        ? `firestore://${JOB_PORTAL_PROJECT_ID}/${JOB_PORTAL_DATABASE_ID}`
        : validOrigin,
      referralId: testCode,
      status: overallOk ? 'success' : 'failed',
      httpStatus: directProbe.ok ? directProbe.httpStatus : httpStatus,
      attempts: 1,
      errorMessage: overallOk ? undefined : nextConfig.lastErrorMessage || undefined,
      responseSnippet: directProbe.foundAgent
        ? `Verified Agent: ${directProbe.foundAgent.agentName} (${directProbe.foundAgent.referralId})`
        : httpRawSnippet || `Direct bridge OK (${directProbe.latencyMs}ms)`,
    },
    token
  );

  return NextResponse.json(
    {
      ok: overallOk,
      eventId,
      httpStatus: directProbe.ok ? directProbe.httpStatus : httpStatus,
      latencyMs: directProbe.ok ? directProbe.latencyMs : httpLatencyMs,
      apiReachable: httpReachable,
      directBridgeReachable: directProbe.ok,
      directBridgeLatencyMs: directProbe.latencyMs,
      directBridgeStatus: directProbe.httpStatus,
      foundAgent: directProbe.foundAgent || null,
      isRedirect,
      httpNote: httpError || undefined,
      webhookSecretConfigured: hasWebhookSecret,
      apiKeyConfigured: hasApiKey,
      response: directProbe.foundAgent || httpJson || httpRawSnippet,
      config: nextConfig,
    },
    { status: 200 }
  );
}
