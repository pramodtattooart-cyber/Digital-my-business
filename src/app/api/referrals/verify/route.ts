import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken } from '@/lib/server/firestore-rest';
import {
  findAgentByReferralCode,
  normalizeReferralCode,
  registerKnownAgentIdentity,
} from '@/lib/server/referral-bridge';
import { lookupJobPortalReferralCode } from '@/lib/server/job-portal-bridge';

export const dynamic = 'force-dynamic';

/**
 * Referral ID Verification API
 * GET /api/referrals/verify?code=REF-XXXXXX
 *
 * Publicly verifies whether an Agent Referral ID exists across local Firestore
 * and the JobConnect Pro directory, returning only non-sensitive agent identity fields.
 */
export async function GET(req: NextRequest) {
  try {
    const rawCode =
      req.nextUrl.searchParams.get('code') ||
      req.nextUrl.searchParams.get('referralId') ||
      req.nextUrl.searchParams.get('ref') ||
      '';

    const code = normalizeReferralCode(rawCode);
    if (!code) {
      return NextResponse.json(
        {
          valid: false,
          error: 'A valid referral code query parameter (?code=REF-XXXXXX) is required.',
        },
        { status: 400 }
      );
    }

    const token = extractBearerToken(req) || undefined;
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
      return NextResponse.json(
        {
          valid: false,
          referralId: code,
          error: 'Referral ID not found.',
        },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        valid: true,
        referralId: agent.referralId,
        agentId: agent.agentId,
        agentName: agent.agentName,
        role: agent.role,
        status: agent.status,
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error('GET /api/referrals/verify error:', err);
    return NextResponse.json(
      {
        valid: false,
        error: 'Unable to verify referral ID at this time.',
      },
      { status: 500 }
    );
  }
}
