import crypto from 'crypto';

export const ADMIN_OWNER_EMAIL = 'pramodmehandiarts@gmail.com';
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

type ClaimedCredential = {
  email: string;
  salt: string;
  hashHex: string;
  claimedAt: number;
};

type AdminAuthGlobal = typeof globalThis & {
  __dmbAdminSessionSecret?: string;
  __dmbAdminClaimedCredential?: ClaimedCredential;
};

const g = globalThis as AdminAuthGlobal;

function getSessionSecret(): string {
  const configured =
    (process.env.ADMIN_SESSION_SECRET || '').trim() ||
    (process.env.ADMIN_ACCESS_PASSCODE || '').trim();
  if (configured) return configured;
  if (!g.__dmbAdminSessionSecret) {
    g.__dmbAdminSessionSecret = crypto.randomBytes(32).toString('hex');
  }
  return g.__dmbAdminSessionSecret;
}

function getEnvPasscode(): string {
  return (process.env.ADMIN_ACCESS_PASSCODE || '').trim();
}

function constantTimeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function getAdminAuthConfigStatus(): {
  source: 'env' | 'claimed' | 'unclaimed';
  configured: boolean;
  needsSetup: boolean;
  adminEmail: string;
} {
  if (getEnvPasscode().length > 0) {
    return {
      source: 'env',
      configured: true,
      needsSetup: false,
      adminEmail: ADMIN_OWNER_EMAIL,
    };
  }
  if (g.__dmbAdminClaimedCredential) {
    return {
      source: 'claimed',
      configured: true,
      needsSetup: false,
      adminEmail: g.__dmbAdminClaimedCredential.email,
    };
  }
  return {
    source: 'unclaimed',
    configured: false,
    needsSetup: true,
    adminEmail: ADMIN_OWNER_EMAIL,
  };
}

export function issueAdminSessionToken(email: string): string {
  const now = Date.now();
  const payload = {
    email: email.trim().toLowerCase(),
    role: 'admin',
    iat: now,
    exp: now + TOKEN_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function verifyAdminSessionToken(token: string | null | undefined): {
  valid: boolean;
  email?: string;
} {
  if (!token || typeof token !== 'string') return { valid: false };
  const parts = token.trim().split('.');
  if (parts.length !== 2) return { valid: false };
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return { valid: false };

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');

  const sigBufA = Buffer.from(providedSig, 'utf8');
  const sigBufB = Buffer.from(expectedSig, 'utf8');
  if (sigBufA.length !== sigBufB.length || !crypto.timingSafeEqual(sigBufA, sigBufB)) {
    return { valid: false };
  }

  try {
    const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.email !== 'string' || parsed.role !== 'admin') {
      return { valid: false };
    }
    if (typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return { valid: false };
    }
    return { valid: true, email: parsed.email };
  } catch {
    return { valid: false };
  }
}

export function claimFirstRunAdminPasscode(
  emailInput: string,
  passwordInput: string
): { ok: true; token: string; adminEmail: string } | { ok: false; status: number; error: string } {
  if (getEnvPasscode().length > 0 || g.__dmbAdminClaimedCredential) {
    return {
      ok: false,
      status: 409,
      error: 'Admin password is already configured. Please use Password Login or Google Sign-In.',
    };
  }

  const email = (emailInput || '').trim().toLowerCase();
  if (email !== ADMIN_OWNER_EMAIL) {
    return {
      ok: false,
      status: 403,
      error: `First-time admin setup is restricted to ${ADMIN_OWNER_EMAIL}.`,
    };
  }

  const password = String(passwordInput || '');
  if (password.length < 6 || password.length > 128) {
    return {
      ok: false,
      status: 400,
      error: 'Admin password must be between 6 and 128 characters.',
    };
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64);

  g.__dmbAdminClaimedCredential = {
    email,
    salt,
    hashHex: derived.toString('hex'),
    claimedAt: Date.now(),
  };

  const token = issueAdminSessionToken(email);
  return { ok: true, token, adminEmail: email };
}

export function verifyAdminPasscodeLogin(
  emailInput: string,
  passwordInput: string
): { ok: true; token: string; adminEmail: string } | { ok: false; status: number; error: string } {
  const email = (emailInput || '').trim().toLowerCase();
  const password = String(passwordInput || '');

  if (!email || !password || password.length > 128) {
    return { ok: false, status: 400, error: 'Please enter both admin email and password.' };
  }

  if (email !== ADMIN_OWNER_EMAIL) {
    return { ok: false, status: 401, error: 'Invalid admin email or password.' };
  }

  const envPasscode = getEnvPasscode();
  if (envPasscode.length > 0) {
    if (!constantTimeStringEqual(password, envPasscode)) {
      return { ok: false, status: 401, error: 'Invalid admin email or password.' };
    }
    return { ok: true, token: issueAdminSessionToken(email), adminEmail: email };
  }

  const claimed = g.__dmbAdminClaimedCredential;
  if (!claimed) {
    return {
      ok: false,
      status: 409,
      error: 'No admin password has been set yet. Use "First-Time Admin Setup" or sign in with Google.',
    };
  }

  const derived = crypto.scryptSync(password, claimed.salt, 64);
  const storedBuf = Buffer.from(claimed.hashHex, 'hex');
  if (derived.length !== storedBuf.length || !crypto.timingSafeEqual(derived, storedBuf)) {
    return { ok: false, status: 401, error: 'Invalid admin email or password.' };
  }

  return { ok: true, token: issueAdminSessionToken(claimed.email), adminEmail: claimed.email };
}
