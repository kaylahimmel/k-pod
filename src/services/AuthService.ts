import {
  autoSignIn,
  confirmResetPassword,
  confirmSignUp as amplifyConfirmSignUp,
  deleteUser,
  fetchAuthSession,
  fetchUserAttributes,
  getCurrentUser,
  resendSignUpCode as amplifyResendSignUpCode,
  resetPassword,
  signIn as amplifySignIn,
  signOut as amplifySignOut,
  signUp as amplifySignUp,
  updatePassword,
} from 'aws-amplify/auth';
import { Hub } from 'aws-amplify/utils';
import { ensureAmplifyConfigured } from '../config/amplify';
import { SYNC_API_URL } from '../config/sync';
import { User, ServiceResult } from '../models';
import { SyncApi } from './SyncApi';

/**
 * Sign-in with AWS Cognito, through AWS Amplify's Auth library.
 *
 * In plain words: Cognito keeps the list of accounts (email + password) and,
 * when someone signs in, hands the app short-lived tokens that prove who they
 * are. Amplify stores those tokens on the phone, quietly swaps them for fresh
 * ones before they expire, and signs in with SRP (Secure Remote Password), a
 * handshake that proves the app knows the password without sending it.
 *
 * Compared with Firebase, Cognito asks two extra things of the app:
 * - New accounts confirm their email with a 6-digit code (confirmSignUp)
 * - "Forgot password" emails a code that's typed into the app
 *   (requestPasswordReset, then confirmPasswordReset), not a link
 */

/** What the sign-up screen should show next. */
export type SignUpOutcome = 'confirmEmail' | 'signedIn';

/** A sign-in either finishes, or the account still needs its email code. */
export type SignInOutcome =
  | { status: 'signedIn'; user: User }
  | { status: 'confirmEmail' };

function mapUser(id: string, email: string): User {
  return {
    id,
    email,
    preferences: {
      theme: 'light',
      notifications: true,
    },
  };
}

/** The signed-in person as our User model, or null when nobody is. */
async function loadCurrentUser(): Promise<User | null> {
  try {
    const { userId, signInDetails } = await getCurrentUser();
    // loginId is the email they typed; the attribute is the source of truth
    // (and the only option after a restart, when signInDetails can be empty)
    let email = signInDetails?.loginId ?? '';
    try {
      const attributes = await fetchUserAttributes();
      email = attributes.email ?? email;
    } catch {
      // Offline: keep the loginId rather than failing the whole sign-in
    }
    return mapUser(userId, email);
  } catch {
    return null; // getCurrentUser throws when nobody is signed in
  }
}

function getUnderlyingError(error: unknown): unknown {
  if (error instanceof Error && 'underlyingError' in error) {
    return error.underlyingError;
  }
  return undefined;
}

/**
 * Converts Cognito / Amplify error names to messages people can act on.
 * Amplify throws AuthError objects whose `name` is Cognito's exception name.
 */
function formatAuthError(error: unknown): string {
  const name = error instanceof Error ? error.name : '';
  switch (name) {
    case 'UsernameExistsException':
      return 'An account with this email already exists.';
    case 'InvalidPasswordException':
      return 'Password must be at least 8 characters and include a lowercase letter and a number.';
    case 'InvalidParameterException':
      return 'Please check the email and password and try again.';
    case 'NotAuthorizedException':
    case 'UserNotFoundException':
      return 'Incorrect email or password.';
    case 'CodeMismatchException':
      return "That code doesn't match. Check the email and try again.";
    case 'ExpiredCodeException':
      return 'That code has expired. Tap "Send a new code".';
    case 'LimitExceededException':
    case 'TooManyRequestsException':
    case 'TooManyFailedAttemptsException':
      return 'Too many attempts. Please try again later.';
    case 'NetworkError':
      return 'Network error. Please check your connection.';
    case 'UserAlreadyAuthenticatedException':
      return "You're already signed in.";
    default:
      // Amplify wraps unexpected failures (a missing native module, a
      // response it can't parse) as "Unknown" and keeps the real cause in
      // underlyingError, so log that too
      console.warn(
        '[AuthService] Unhandled auth error:',
        name,
        error,
        getUnderlyingError(error),
      );
      return 'Something went wrong. Please try again.';
  }
}

/**
 * Creates the account. Cognito then emails a code, and the account can't
 * sign in until confirmSignUp gets it. `autoSignIn` tells Amplify to sign the
 * person in by itself once the code is confirmed, so they don't retype the
 * password
 */
async function signUp(
  email: string,
  password: string,
): Promise<ServiceResult<SignUpOutcome>> {
  try {
    ensureAmplifyConfigured();
    const { nextStep } = await amplifySignUp({
      username: email,
      password,
      options: { userAttributes: { email }, autoSignIn: true },
    });
    return {
      success: true,
      data:
        nextStep.signUpStep === 'CONFIRM_SIGN_UP' ? 'confirmEmail' : 'signedIn',
    };
  } catch (error) {
    return { success: false, error: formatAuthError(error) };
  }
}

/**
 * Checks the emailed code, then finishes the automatic sign-in that signUp
 * set up. Returns the user, or null when the account is confirmed but the
 * person needs to sign in themselves (for example, the app was closed
 * between sign-up and confirming, which drops the remembered password)
 */
async function confirmSignUp(
  email: string,
  code: string,
): Promise<ServiceResult<User | null>> {
  try {
    ensureAmplifyConfigured();
    const { nextStep } = await amplifyConfirmSignUp({
      username: email,
      confirmationCode: code.trim(),
    });
    if (nextStep.signUpStep !== 'COMPLETE_AUTO_SIGN_IN') {
      return { success: true, data: null };
    }
    try {
      await autoSignIn();
      return { success: true, data: await loadCurrentUser() };
    } catch {
      return { success: true, data: null };
    }
  } catch (error) {
    return { success: false, error: formatAuthError(error) };
  }
}

async function resendSignUpCode(email: string): Promise<ServiceResult<void>> {
  try {
    ensureAmplifyConfigured();
    await amplifyResendSignUpCode({ username: email });
    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: formatAuthError(error) };
  }
}

async function signIn(
  email: string,
  password: string,
): Promise<ServiceResult<SignInOutcome>> {
  try {
    ensureAmplifyConfigured();
    const { isSignedIn, nextStep } = await amplifySignIn({
      username: email,
      password,
    });
    if (nextStep.signInStep === 'CONFIRM_SIGN_UP') {
      // Signed up but never entered the code: send a fresh one
      await amplifyResendSignUpCode({ username: email });
      return { success: true, data: { status: 'confirmEmail' } };
    }
    const user = isSignedIn ? await loadCurrentUser() : null;
    if (!user) {
      console.warn(
        '[AuthService] Unexpected sign-in step:',
        nextStep.signInStep,
      );
      return {
        success: false,
        error: 'Something went wrong. Please try again.',
      };
    }
    return { success: true, data: { status: 'signedIn', user } };
  } catch (error) {
    return { success: false, error: formatAuthError(error) };
  }
}

async function signOut(): Promise<ServiceResult<void>> {
  try {
    ensureAmplifyConfigured();
    await amplifySignOut();
    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: formatAuthError(error) };
  }
}

/**
 * Changes the password. Cognito checks the current password itself, so
 * there's no separate re-authentication step like Firebase needed
 */
async function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<ServiceResult<void>> {
  try {
    ensureAmplifyConfigured();
    await updatePassword({ oldPassword: currentPassword, newPassword });
    return { success: true, data: undefined };
  } catch (error) {
    // Here NotAuthorizedException means the *current* password was wrong
    if (error instanceof Error && error.name === 'NotAuthorizedException') {
      return { success: false, error: 'Your current password is incorrect.' };
    }
    return { success: false, error: formatAuthError(error) };
  }
}

/**
 * Permanently deletes the account and everything synced to the cloud.
 *
 * The sync API's DELETE /me removes the person's data first and then their
 * Cognito account, in that order, on the server. Doing both there means a
 * dropped connection can't leave data behind with no account to remove it
 * from. Without a sync API (local builds) there's no cloud data, so the app
 * deletes just the account. Either way the person ends up signed out; the
 * caller clears authStore so RootNavigator shows the sign-in screens.
 * Apple requires in-app account deletion for any app that lets people create
 * an account (App Review Guideline 5.1.1(v))
 */
async function deleteAccount(): Promise<ServiceResult<void>> {
  try {
    ensureAmplifyConfigured();
    if (SYNC_API_URL) {
      const token = await getAccessToken();
      if (!token) {
        return {
          success: false,
          error: 'Please sign in again, then try deleting your account.',
        };
      }
      const result = await SyncApi.deleteMe(token);
      if (!result.success) return result;
      // The account no longer exists, so this only clears the saved tokens.
      // Revoking them can fail for the same reason, which is fine
      // The caller also clears authStore, in case this fails before Amplify
      // announces the sign-out
      await amplifySignOut().catch(() => undefined);
    } else {
      await deleteUser(); // Also signs out
    }
    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: formatAuthError(error) };
  }
}

/** Step 1 of "forgot password": Cognito emails a reset code. */
async function requestPasswordReset(
  email: string,
): Promise<ServiceResult<void>> {
  try {
    ensureAmplifyConfigured();
    await resetPassword({ username: email });
    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: formatAuthError(error) };
  }
}

/** Step 2 of "forgot password": the emailed code plus the new password. */
async function confirmPasswordReset(
  email: string,
  code: string,
  newPassword: string,
): Promise<ServiceResult<void>> {
  try {
    ensureAmplifyConfigured();
    await confirmResetPassword({
      username: email,
      confirmationCode: code.trim(),
      newPassword,
    });
    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: formatAuthError(error) };
  }
}

/**
 * The signed-in person's Cognito access token, for the Authorization header
 * of sync API calls. Amplify refreshes it first if it's about to expire.
 * Null when nobody is signed in or the refresh failed (for example, offline)
 */
async function getAccessToken(): Promise<string | null> {
  try {
    ensureAmplifyConfigured();
    const { tokens } = await fetchAuthSession();
    return tokens?.accessToken?.toString() ?? null;
  } catch {
    return null;
  }
}

/**
 * Calls back with the current user right away (or null), then again whenever
 * someone signs in or out. Amplify announces those on its "Hub" event bus.
 * Returns an unsubscribe function: call it on cleanup to prevent leaks
 */
function onAuthStateChanged(callback: (user: User | null) => void): () => void {
  ensureAmplifyConfigured();
  let active = true;
  const report = async () => {
    const user = await loadCurrentUser();
    if (active) callback(user);
  };

  report();
  const stopListening = Hub.listen('auth', ({ payload }) => {
    switch (payload.event) {
      case 'signedIn':
        report();
        break;
      // Not 'tokenRefresh_failure': Amplify sends that when a refresh fails
      // offline too, and a podcast app has to keep working on the subway
      case 'signedOut':
        if (active) callback(null);
        break;
    }
  });

  return () => {
    active = false;
    stopListening();
  };
}

export const AuthService = {
  signUp,
  confirmSignUp,
  resendSignUpCode,
  signIn,
  signOut,
  changePassword,
  deleteAccount,
  requestPasswordReset,
  confirmPasswordReset,
  getAccessToken,
  onAuthStateChanged,
};
