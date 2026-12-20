import { NextRequest, NextResponse } from 'next/server';
import {
  findAgentByReferralCode,
  normalizeReferralCode,
} from '@/lib/server/referral-bridge';

export const dynamic = 'force-dynamic';

/**
 * API 3 – Referral ID Verification
 * GET /api/referrals/verify?code=REF-XXXXXX
 *
 * Publicly verifies whether an agent referral ID exists and returns only
 * non-sensitive agent identity fields (valid, agentName, agentId, referralId).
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

    const agent = await findAgentByReferralCode(code);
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
