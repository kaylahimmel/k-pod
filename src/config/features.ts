/**
 * Switches for whole features.
 *
 * ACCOUNTS_ENABLED: the sign-in wall and everything behind it: sign-in,
 * sign-up, password reset, change password, sign out and delete account
 * (Amazon Cognito). On for the first App Store release, by Kayla's choice.
 * Apple can reject a sign-in wall when the account adds no account-based
 * features (App Review Guideline 5.1.1(v)); if review does, setting this to
 * false opens the app straight to the tabs and hides the account rows in
 * Settings. While it's off, Amplify is never configured and cloud sync stays
 * off, so builds don't need the EXPO_PUBLIC_COGNITO_* values. Keep Delete Account whenever it's
 * on: Apple requires in-app deletion in any app that creates accounts.
 */
export const ACCOUNTS_ENABLED = true;
