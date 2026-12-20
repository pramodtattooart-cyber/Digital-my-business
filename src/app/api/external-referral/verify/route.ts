import { NextRequest, NextResponse } from 'next/server';
import {
  findAgentByReferralCode,
  getExternalConnectionConfig,
  normalizeReferralCode,
  validateExternalHttpsUrl,
} from '@/lib/server/referral-bridge';

export const dynamic = 'force-dynamic';

/**
 * Server-side referral verification proxy for Vendor Registration & URL capture (?ref=...).
 * Verifies against the configured External Agent Website API first, and falls back to
 * authoritative local `sena_members` lookup when operating in same-project/hybrid mode.
 */
export async function GET(req: NextRequest) {
  const rawCode =
    req.nextUrl.searchParams.get('code') ||
    req.nextUrl.searchParams.get('ref') ||
    req.nextUrl.searchParams.get('referralId') ||
    '';

  const code = normalizeReferralCode(rawCode);
  if (!code) {
    return NextResponse.json(
      { valid: false, error: 'Enter a valid Agent Referral ID (e.g. REF-SUP884).' },
      { status: 400 }
    );
  }

  try {
    const conn = await getExternalConnectionConfig();

    // 1. Check authoritative local Agent database first if agent exists here
    const localAgent = await findAgentByReferralCode(code).catch(() => null);
    if (localAgent) {
      return NextResponse.json(
        {
          valid: true,
          referralId: localAgent.referralId,
          agentId: localAgent.agentId,
          agentName: localAgent.agentName,
          role: localAgent.role,
          source: 'local',
        },
        { status: 200 }
      );
    }

    // 2. Query external Agent Website GET /api/referrals/verify?code=...
    let externalWarning = '';
    if (conn.enabled && conn.apiBaseUrl) {
      const check = validateExternalHttpsUrl(conn.apiBaseUrl);
      const currentOrigin = req.nextUrl.origin;

      if (check.ok && check.url.origin !== currentOrigin) {
        const verifyUrl = `${check.url.origin}/api/referrals/verify?code=${encodeURIComponent(code)}`;
        try {
          const extRes = await fetch(verifyUrl, {
            method: 'GET',
            headers: { Accept: 'application/json' },
            redirect: 'manual',
            signal: AbortSignal.timeout(8000),
          });

          if (extRes.status >= 200 && extRes.status < 300) {
            const extJson = await extRes.json().catch(() => null);
            if (extJson && extJson.valid === true) {
              return NextResponse.json(
                {
                  valid: true,
                  referralId: String(extJson.referralId || code).toUpperCase(),
                  agentId: extJson.agentId ? String(extJson.agentId) : undefined,
                  agentName: String(extJson.agentName || 'Verified Agent'),
                  role: extJson.role ? String(extJson.role) : 'Agent',
                  source: check.url.hostname,
                },
                { status: 200 }
              );
            }
          } else if (extRes.status === 404) {
            return NextResponse.json(
              { valid: false, referralId: code, error: 'Invalid Referral ID. Agent not found on Agent Dashboard.' },
              { status: 404 }
            );
          } else if (extRes.status >= 300 && extRes.status < 400) {
            externalWarning =
              'External Agent Website API redirected (preview login wall). Set EXTERNAL_AGENT_API_BASE_URL to the deployed public HTTPS URL of the Agent Dashboard.';
          } else {
            externalWarning = `External Agent Website returned HTTP ${extRes.status}.`;
          }
        } catch (extErr: any) {
          console.error('External referral verify call failed:', extErr);
          externalWarning = 'Could not reach the External Agent Website API. Check EXTERNAL_AGENT_API_BASE_URL.';
        }
      }
    }

    return NextResponse.json(
      {
        valid: false,
        referralId: code,
        error: externalWarning || 'Invalid Referral ID. Please check with your agent.',
        externalUnavailable: Boolean(externalWarning),
      },
      { status: externalWarning ? 502 : 404 }
    );
  } catch (err) {
    console.error('GET /api/external-referral/verify error:', err);
    return NextResponse.json(
      { valid: false, error: 'Referral verification failed. Please retry.' },
      { status: 500 }
    );
  }
}
