import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken } from '@/lib/server/firestore-rest';
import { lookupJobPortalReferralCode } from '@/lib/server/job-portal-bridge';
import {
  DEFAULT_EXTERNAL_API_BASE_URL,
  JOB_PORTAL_API_BASE_URL,
  findAgentByReferralCode,
  getExternalConnectionConfig,
  normalizeReferralCode,
  validateExternalHttpsUrl,
} from '@/lib/server/referral-bridge';

export const dynamic = 'force-dynamic';

/**
 * Authoritative referral verification endpoint for Homepage, Vendor Signup, and Settings.
 * Priority lookup:
 * 1. Local Firestore (`sena_members` / `users`) when authenticated.
 * 2. Official JobConnect Pro HTTP `GET <apiBaseUrl>/api/referrals/verify?code=...` (no secret header needed).
 * 3. Direct Job Portal Firestore registry (`dukaango-ogv4x` -> `referral_codes/{CODE}`) fallback.
 *
 * Returns 404 when the Referral ID does not exist (never fabricates a fake agent).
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
    const token = extractBearerToken(req) || undefined;
    const conn = await getExternalConnectionConfig(token);

    // 1. Check authoritative local Agent database first if caller is authorized
    const localAgent = await findAgentByReferralCode(code, token).catch(() => null);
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

    // 2. Query official JobConnect Pro HTTP GET /api/referrals/verify?code=... (no secret header required)
    let externalWarning = '';
    if (conn.enabled) {
      const currentOrigin = req.nextUrl.origin;
      const candidateBaseUrls = Array.from(
        new Set(
          [conn.apiBaseUrl, DEFAULT_EXTERNAL_API_BASE_URL, JOB_PORTAL_API_BASE_URL]
            .map((u) => String(u || '').trim())
            .filter(Boolean)
        )
      );

      for (const baseUrl of candidateBaseUrls) {
        const check = validateExternalHttpsUrl(baseUrl);
        if (!check.ok || check.url.origin === currentOrigin) continue;

        const verifyUrl = `${check.url.origin}/api/referrals/verify?code=${encodeURIComponent(code)}`;
        try {
          const extRes = await fetch(verifyUrl, {
            method: 'GET',
            headers: { Accept: 'application/json' },
            redirect: 'manual',
            signal: AbortSignal.timeout(4500),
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
                  role: extJson.role ? String(extJson.role) : 'Job Portal Agent',
                  source: check.url.hostname,
                },
                { status: 200 }
              );
            }
          } else if (extRes.status === 404) {
            const extJson = await extRes.json().catch(() => null);
            if (extJson && extJson.valid === false) {
              return NextResponse.json(
                {
                  valid: false,
                  referralId: code,
                  error: 'Invalid Referral ID. Agent not found on Job Portal.',
                },
                { status: 404 }
              );
            }
          } else if (extRes.status >= 300 && extRes.status < 400) {
            externalWarning = 'Job Portal HTTP verify redirected; checked direct registry.';
          }
        } catch {
          // Continue to direct registry fallback
        }
      }
    }

    // 3. Fallback: Check Job Portal live Firestore `referral_codes/{CODE}` directly (<200ms)
    const jobPortalAgent = await lookupJobPortalReferralCode(code).catch(() => null);
    if (jobPortalAgent) {
      return NextResponse.json(
        {
          valid: true,
          referralId: jobPortalAgent.referralId,
          agentId: jobPortalAgent.agentId,
          agentName: jobPortalAgent.agentName,
          role: jobPortalAgent.role,
          source: 'job_portal_firestore',
        },
        { status: 200 }
      );
    }

    return NextResponse.json(
      {
        valid: false,
        referralId: code,
        error: `Referral ID "${code}" not found on Job Portal. Please verify the code with your agent.`,
        ...(externalWarning ? { detail: externalWarning } : {}),
      },
      { status: 404 }
    );
  } catch (err) {
    console.error('GET /api/external-referral/verify error:', err);
    return NextResponse.json(
      { valid: false, error: 'Referral verification failed. Please retry.' },
      { status: 500 }
    );
  }
}
