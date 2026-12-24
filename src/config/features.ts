/**
 * Switches for features that are built but not shipped yet.
 *
 * ACCOUNTS_ENABLED: sign-in, sign-up, password reset, change password and
 * sign out (Firebase Auth). Off for the first App Store release: everything
 * K-Pod stores lives on the phone, so an account wouldn't give people
 * anything yet, and Apple rejects apps that make people sign in without
 * account-based features (App Review Guideline 5.1.1(v)). Turn it back on
 * together with cloud sync, and add in-app account deletion first, which
 * Apple requires of any app that lets people create an account (5.1.1(v)).
 * While it's off, Firebase is never initialized, so builds don't need the
 * EXPO_PUBLIC_FIREBASE_* values.
 */
export const ACCOUNTS_ENABLED = false;
