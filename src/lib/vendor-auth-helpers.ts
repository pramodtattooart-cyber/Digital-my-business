export const MOBILE_AUTH_DOMAIN = 'mobile.digitalmybusiness.app';

export interface ResolvedVendorIdentifier {
  ok: true;
  kind: 'email' | 'mobile';
  displayId: string;
  authEmail: string;
  publicEmail: string;
  phoneNumber: string;
}

export interface InvalidVendorIdentifier {
  ok: false;
  error: string;
}

export function formatPhoneToE164(raw: string): string | null {
  const trimmed = String(raw || '').trim().replace(/[\s\-()]/g, '');
  if (!trimmed) return null;

  if (trimmed.startsWith('+')) {
    const digits = trimmed.slice(1).replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 15) return null;
    return `+${digits}`;
  }

  let digits = trimmed.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  } else if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  }

  if (digits.length !== 10) return null;
  return `+91${digits}`;
}

export function mobileToAuthEmail(rawOrE164: string): string | null {
  const e164 = formatPhoneToE164(rawOrE164);
  if (!e164) return null;
  const digits = e164.replace(/\D/g, '');
  return `${digits}@${MOBILE_AUTH_DOMAIN}`;
}

export function isSyntheticMobileEmail(email?: string | null): boolean {
  return Boolean(email && email.toLowerCase().endsWith(`@${MOBILE_AUTH_DOMAIN}`));
}

export function extractDisplayUserId(email?: string | null, phone?: string | null): string {
  if (email && !isSyntheticMobileEmail(email)) return email;
  if (phone) return phone;
  if (email && isSyntheticMobileEmail(email)) {
    const digits = email.split('@')[0] || '';
    if (digits.length === 12 && digits.startsWith('91')) {
      return `+91 ${digits.slice(2)}`;
    }
    return digits ? `+${digits}` : email;
  }
  return '';
}

export function resolveVendorLoginIdentifier(raw: string): ResolvedVendorIdentifier | InvalidVendorIdentifier {
  const trimmed = String(raw || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Please enter a valid Email ID or 10-digit Mobile Number.' };
  }

  if (trimmed.includes('@')) {
    const normalizedEmail = trimmed.toLowerCase();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(normalizedEmail)) {
      return { ok: false, error: 'Please enter a valid Email address.' };
    }
    return {
      ok: true,
      kind: 'email',
      displayId: normalizedEmail,
      authEmail: normalizedEmail,
      publicEmail: isSyntheticMobileEmail(normalizedEmail) ? '' : normalizedEmail,
      phoneNumber: '',
    };
  }

  const e164 = formatPhoneToE164(trimmed);
  if (!e164) {
    return { ok: false, error: 'Enter a valid 10-digit Mobile Number or Email address.' };
  }
  const authEmail = mobileToAuthEmail(e164);
  if (!authEmail) {
    return { ok: false, error: 'Could not convert mobile number into a Login ID.' };
  }

  return {
    ok: true,
    kind: 'mobile',
    displayId: e164,
    authEmail,
    publicEmail: '',
    phoneNumber: e164,
  };
}

export function mapVendorAuthError(error: any): string {
  const code = String(error?.code || '');
  switch (code) {
    case 'auth/email-already-in-use':
      return 'This Email / Mobile Login ID already has an account. Please use Login or Forgot Password.';
    case 'auth/invalid-email':
      return 'Invalid Email / Mobile Login ID format.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect User ID or Password. Please check and try again.';
    case 'auth/user-not-found':
      return 'No account found for this User ID. Create an account first.';
    case 'auth/provider-already-linked':
      return 'Password login is already enabled for this account. You can change your password below.';
    case 'auth/requires-recent-login':
      return 'For security, please enter your current password or sign out and sign in again before changing your password.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is disabled in Firebase Console. Enable Email/Password under Authentication → Sign-in method.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes and try again.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection and try again.';
    default:
      return error?.message || 'Authentication action failed. Please try again.';
  }
}

/**
 * Generates a readable, strong password using browser CSPRNG (window.crypto.getRandomValues).
 * Never uses Math.random(). Avoids visually ambiguous characters (0/O, 1/l/I).
 */
export function generateStrongVendorPassword(length = 10): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '@#&*';
  const all = upper + lower + digits + symbols;
  const targetLen = Math.max(8, Math.min(20, length));

  const randomIndex = (max: number): number => {
    if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
      const limit = Math.floor(256 / max) * max;
      const buf = new Uint8Array(1);
      let val = 256;
      do {
        window.crypto.getRandomValues(buf);
        val = buf[0];
      } while (val >= limit);
      return val % max;
    }
    // Non-browser fallback (only if invoked outside browser)
    return Date.now() % max;
  };

  // Guarantee at least one character from each category
  const chars: string[] = [
    upper[randomIndex(upper.length)],
    upper[randomIndex(upper.length)],
    lower[randomIndex(lower.length)],
    lower[randomIndex(lower.length)],
    digits[randomIndex(digits.length)],
    digits[randomIndex(digits.length)],
    symbols[randomIndex(symbols.length)],
  ];

  while (chars.length < targetLen) {
    chars.push(all[randomIndex(all.length)]);
  }

  // Fisher-Yates shuffle using CSPRNG
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join('');
}

export function validateVendorPassword(
  rawPassword: string,
  rawConfirmPassword: string
): { ok: true; password: string } | { ok: false; error: string } {
  const cleanPassword = String(rawPassword || '').trim();
  const cleanConfirm = String(rawConfirmPassword || '').trim();

  if (!cleanPassword) {
    return {
      ok: false,
      error: 'Kripya password banayein (kam se kam 6 characters) ya "Auto Generate" par click karein.',
    };
  }
  if (/\s/.test(cleanPassword)) {
    return {
      ok: false,
      error: 'Password ke beech mein space na dalein (e.g. Shop@1234).',
    };
  }
  if (cleanPassword.length < 6) {
    return {
      ok: false,
      error: 'Password kam se kam 6 characters ka hona chahiye.',
    };
  }
  if (cleanPassword !== cleanConfirm) {
    return {
      ok: false,
      error: 'Password aur Confirm Password match nahi kar rahe. Dono box mein same password dalein.',
    };
  }

  return { ok: true, password: cleanPassword };
}

