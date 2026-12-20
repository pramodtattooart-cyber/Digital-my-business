import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/server/firestore-rest';
import {
  getExternalConnectionConfig,
  recordSyncLog,
  updateExternalConnectionConfig,
  validateExternalHttpsUrl,
} from '@/lib/server/referral-bridge';

export const dynamic = 'force-dynamic';

/**
 * Admin-authenticated API connection tester.
 * Tests reachability of the configured External Website API (GET /api/referrals/verify)
 * and verifies whether server-side webhook & API secrets are configured.
 */
export async function POST(req: NextRequest) {
  const admin = await verifyAdminRequest(req);
  if (!admin) {
    return NextResponse.json({ error: 'Admin authentication required.' }, { status: 403 });
  }

  let body: { apiBaseUrl?: string; testReferralCode?: string } = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const current = await getExternalConnectionConfig();
  const targetBase = (body.apiBaseUrl || current.apiBaseUrl || '').trim();
  const testCode = (body.testReferralCode || 'REF-PING').trim().toUpperCase();

  const check = validateExternalHttpsUrl(targetBase);
  if (!check.ok) {
    return NextResponse.json({ ok: false, error: check.error }, { status: 400 });
  }

  const hasWebhookSecret = Boolean(
    process.env.EXTERNAL_AGENT_WEBHOOK_SECRET?.trim() || process.env.REFERRAL_WEBHOOK_SECRET?.trim()
  );
  const hasApiKey = Boolean(
    process.env.EXTERNAL_AGENT_API_KEY?.trim() || process.env.REFERRAL_API_KEY?.trim()
  );

  const verifyEndpoint = `${check.url.origin}/api/referrals/verify?code=${encodeURIComponent(testCode)}`;
  const startedAt = Date.now();

  try {
    const res = await fetch(verifyEndpoint, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      redirect: 'manual',
      signal: AbortSignal.timeout(9000),
    });

    const latencyMs = Date.now() - startedAt;
    const rawText = (await res.text()).slice(0, 400);

    // 200 (found) or 404 (valid JSON response from verify endpoint) confirms live API reachability
    let jsonBody: any = null;
    try {
      jsonBody = JSON.parse(rawText);
    } catch {
      jsonBody = null;
    }

    const isRedirect = res.status >= 300 && res.status < 400;
    const apiReachable = (res.status === 200 || res.status === 404) && jsonBody !== null && 'valid' in jsonBody;

    const webhookAuthStatus = hasWebhookSecret && hasApiKey ? 'verified' : 'unconfigured';
    const nextConfig = await updateExternalConnectionConfig({
      apiBaseUrl: check.url.origin,
      connectionStatus: apiReachable ? 'connected' : 'error',
      apiConnectionStatus: apiReachable ? 'ok' : 'failed',
      webhookAuthStatus,
      lastSuccessfulSyncAt: apiReachable ? new Date().toISOString() : current.lastSuccessfulSyncAt,
      lastFailedSyncAt: apiReachable ? current.lastFailedSyncAt : new Date().toISOString(),
      lastErrorMessage: apiReachable
        ? null
        : isRedirect
        ? `Target returned HTTP ${res.status} redirect (AI Studio preview auth wall). Deploy and use the public Cloud Run / custom domain URL.`
        : `Unexpected response HTTP ${res.status}`,
    });

    await recordSyncLog({
      direction: 'outbound',
      endpoint: '/api/referrals/verify',
      eventType: 'connection_test',
      sourceWebsite: current.websiteUrl,
      targetUrl: verifyEndpoint,
      referralId: testCode,
      status: apiReachable ? 'success' : 'failed',
      httpStatus: res.status,
      attempts: 1,
      errorMessage: apiReachable ? undefined : nextConfig.lastErrorMessage || undefined,
      responseSnippet: rawText,
    });

    return NextResponse.json(
      {
        ok: apiReachable,
        httpStatus: res.status,
        latencyMs,
        apiReachable,
        isRedirect,
        webhookSecretConfigured: hasWebhookSecret,
        apiKeyConfigured: hasApiKey,
        response: jsonBody || rawText,
        config: nextConfig,
      },
      { status: 200 }
    );
  } catch (err: any) {
    const errMsg = err?.message || 'Unable to reach external API server.';
    const nextConfig = await updateExternalConnectionConfig({
      connectionStatus: 'error',
      apiConnectionStatus: 'failed',
      webhookAuthStatus: hasWebhookSecret && hasApiKey ? 'verified' : 'unconfigured',
      lastFailedSyncAt: new Date().toISOString(),
      lastErrorMessage: errMsg,
    });

    await recordSyncLog({
      direction: 'outbound',
      endpoint: '/api/referrals/verify',
      eventType: 'connection_test',
      sourceWebsite: current.websiteUrl,
      targetUrl: verifyEndpoint,
      referralId: testCode,
      status: 'failed',
      httpStatus: 0,
      attempts: 1,
      errorMessage: errMsg,
    });

    return NextResponse.json(
      {
        ok: false,
        apiReachable: false,
        error: errMsg,
        config: nextConfig,
      },
      { status: 200 }
    );
  }
}
