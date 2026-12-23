import { NextResponse } from 'next/server';
import { getExternalConnectionConfig } from '@/lib/server/referral-bridge';

export const dynamic = 'force-dynamic';

/**
 * Public non-sensitive Vendor API registration settings.
 * Used by Dukaango vendor signup flow to know whether the Agent Referral ID
 * field is mandatory or optional according to Admin settings.
 * Never exposes API keys, hashes, internal URLs, or secrets.
 */
export async function GET() {
  try {
    const config = await getExternalConnectionConfig();
    return NextResponse.json(
      {
        enabled: Boolean(config.enabled),
        referralIdRequired: Boolean(config.referralIdRequired),
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      {
        enabled: true,
        referralIdRequired: false,
      },
      { status: 200 }
    );
  }
}
