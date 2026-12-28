'use client';

import {
  Auth,
  GoogleAuthProvider,
  User,
  browserLocalPersistence,
  browserSessionPersistence,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
} from 'firebase/auth';

export type GoogleAuthStage =
  | 'idle'
  | 'popup'
  | 'verifying'
  | 'syncing'
  | 'redirecting';

export interface GoogleSessionApiResponse {
  verified: boolean;
  isNewAccount?: boolean;
  error?: string;
  user?: {
    uid: string;
    googleUserId: string;
    email: string;
    displayName: string;
    photoURL: string;
    emailVerified: boolean;
  };
  profile?: {
    businessName: string;
    businessType: string;
    phone: string;
    email: string;
    referralId: string;
    referralAgentName: string;
    referralLocked: boolean;
    hasSubscription: boolean;
    role: string;
  };
}

export interface GoogleOneClickOptions {
  businessName?: string;
  businessType?: string;
  phone?: string;
  referralId?: string;
  agentName?: string;
  agentId?: string;
  onStageChange?: (stage: GoogleAuthStage) => void;
}

export interface GoogleOneClickResult {
  success: boolean;
  cancelled?: boolean;
  redirectStarted?: boolean;
  isNewAccount?: boolean;
  errorCode?: string;
  errorMessage?: string;
  unauthorizedHost?: string;
  firebaseUser?: User;
  verifiedUser?: GoogleSessionApiResponse['user'];
  profile?: GoogleSessionApiResponse['profile'];
}

export const GOOGLE_AUTH_STAGE_LABELS: Record<GoogleAuthStage, string> = {
  idle: '',
  popup: 'Opening Google Account Selector...',
  verifying: 'Verifying Google ID Token...',
  syncing: 'Syncing Your Account & Profile...',
  redirecting: 'Opening Your Dashboard...',
};

/**
 * Formats Firebase Google OAuth errors into clear, actionable messages without falling back to dummy logins.
 */
export function describeGoogleAuthError(error: any): {
  code: string;
  message: string;
  cancelled?: boolean;
  unauthorizedHost?: string;
} {
  const code = String(error?.code || '');

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return {
      code,
      cancelled: true,
      message: 'Google account selection was closed before finishing. Click Continue with Google to try again.',
    };
  }

  if (code === 'auth/popup-blocked') {
    return {
      code,
      message:
        'Your browser blocked the Google Sign-In popup. Please allow popups for this website and click Continue with Google again.',
    };
  }

  if (code === 'auth/unauthorized-domain') {
    const host =
      typeof window !== 'undefined' ? window.location.hostname : 'this website domain';
    return {
      code,
      unauthorizedHost: host,
      message: `Domain "${host}" is not yet authorized in Firebase Authentication. Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains, then retry.`,
    };
  }

  if (code === 'auth/operation-not-allowed') {
    return {
      code,
      message:
        'Google Sign-In provider is disabled in Firebase Console. Enable Google under Authentication → Sign-in method.',
    };
  }

  if (code === 'auth/account-exists-with-different-credential') {
    return {
      code,
      message:
        'This Gmail address is already registered with a different sign-in method. Please sign in with your existing method first.',
    };
  }

  if (code === 'auth/network-request-failed') {
    return {
      code,
      message: 'Network error while connecting to Google. Please check your internet connection and retry.',
    };
  }

  if (code === 'auth/user-disabled') {
    return {
      code,
      message: 'This account has been disabled. Please contact support for assistance.',
    };
  }

  return {
    code: code || 'google-auth-error',
    message:
      typeof error?.message === 'string' && error.message.trim().length > 0
        ? error.message
        : 'Google Sign-In could not be completed. Please try again.',
  };
}

/**
 * Runs the real, end-to-end Google OAuth 2.0 flow via Firebase Authentication:
 * 1. Launches Google's official Account Selector popup (`prompt: 'select_account'`) synchronously on user click.
 * 2. Sends the fresh Firebase ID Token to `/api/auth/google-session` for authoritative backend verification.
 * 3. Automatically loads existing user accounts (no duplicates) OR creates a new account in Firestore.
 */
export async function signInWithGoogleOneClick(
  auth: Auth | null,
  options: GoogleOneClickOptions = {}
): Promise<GoogleOneClickResult> {
  const setStage = (s: GoogleAuthStage) => options.onStageChange?.(s);

  if (!auth) {
    return {
      success: false,
      errorCode: 'auth/not-initialized',
      errorMessage: 'Authentication service is still initializing. Please wait a second and try again.',
    };
  }

  const provider = new GoogleAuthProvider();
  provider.addScope('email');
  provider.addScope('profile');
  provider.setCustomParameters({
    prompt: 'select_account',
  });

  setStage('popup');

  try {
    // Launch popup synchronously before any await so browsers never block the OAuth window.
    const credential = await signInWithPopup(auth, provider);
    const fbUser = credential.user;

    if (!fbUser || !fbUser.email) {
      return {
        success: false,
        errorCode: 'auth/no-email',
        errorMessage: 'Google did not return a verified Gmail address. Please select a Google account with an email.',
      };
    }

    // Persist session securely across reloads (non-blocking fallback to session persistence)
    void setPersistence(auth, browserLocalPersistence).catch(() =>
      setPersistence(auth, browserSessionPersistence).catch(() => {})
    );

    setStage('verifying');
    const idToken = await fbUser.getIdToken(true);

    setStage('syncing');
    const res = await fetch('/api/auth/google-session', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        businessName: options.businessName || '',
        businessType: options.businessType || '',
        phone: options.phone || fbUser.phoneNumber || '',
        referralId: options.referralId || '',
        agentName: options.agentName || '',
        agentId: options.agentId || '',
      }),
      cache: 'no-store',
    });

    const data: GoogleSessionApiResponse = await res.json().catch(() => ({
      verified: false,
      error: 'Invalid response from verification server.',
    }));

    if (!res.ok || !data.verified || !data.user || !data.profile) {
      return {
        success: false,
        errorCode: `backend/${res.status}`,
        errorMessage:
          data.error || 'Could not verify your Google account on the server. Please try again.',
      };
    }

    setStage('redirecting');
    return {
      success: true,
      isNewAccount: Boolean(data.isNewAccount),
      firebaseUser: fbUser,
      verifiedUser: data.user,
      profile: data.profile,
    };
  } catch (err: any) {
    const mapped = describeGoogleAuthError(err);
    const redirectFallbackCodes = new Set([
      'auth/popup-blocked',
      'auth/internal-error',
      'auth/operation-not-supported-in-this-environment',
    ]);

    // Mobile/in-app browsers can fail the popup handshake. Preserve the signup
    // details and retry through Firebase's supported full-page redirect flow.
    if (
      typeof window !== 'undefined' &&
      redirectFallbackCodes.has(mapped.code)
    ) {
      try {
        window.sessionStorage.setItem('pending_google_redirect', '1');
        window.sessionStorage.setItem(
          'pending_google_signup',
          JSON.stringify({
            businessName: options.businessName || '',
            businessType: options.businessType || '',
            phone: options.phone || '',
            referralId: options.referralId || '',
            agentName: options.agentName || '',
            agentId: options.agentId || '',
          })
        );
        setStage('redirecting');
        await signInWithRedirect(auth, provider);
        return {
          success: false,
          redirectStarted: true,
          errorCode: 'auth/redirect-started',
          errorMessage: 'Opening Google sign-in securely. Please wait…',
        };
      } catch (redirectError: any) {
        try {
          window.sessionStorage.removeItem('pending_google_redirect');
          window.sessionStorage.removeItem('pending_google_signup');
        } catch {
          // ignore storage errors
        }
        const redirectMapped = describeGoogleAuthError(redirectError);
        return {
          success: false,
          errorCode: redirectMapped.code,
          errorMessage: redirectMapped.message,
          unauthorizedHost: redirectMapped.unauthorizedHost,
        };
      }
    }

    return {
      success: false,
      cancelled: mapped.cancelled,
      errorCode: mapped.code,
      errorMessage: mapped.message,
      unauthorizedHost: mapped.unauthorizedHost,
    };
  }
}
