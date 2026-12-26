/**
 * Text and validation for the Delete Account screen
 */

export const DELETE_ACCOUNT_EXPLANATION =
  'This permanently deletes your K-Pod account: your email address and ' +
  'password are removed from our sign-in service. Your podcasts, queue and ' +
  'listening history are stored only on this phone, so they stay here ' +
  "until you delete the app. This can't be undone.";

export const DELETE_ACCOUNT_CONFIRM_TITLE = 'Delete Account?';
export const DELETE_ACCOUNT_CONFIRM_MESSAGE =
  "Your account will be deleted right away and you'll be signed out. " +
  "This can't be undone.";

/**
 * Firebase only deletes an account after the user proves it's them, so the
 * password is required. Returns an error message, or null if valid
 */
export function validateDeletePassword(password: string): string | null {
  if (!password) return 'Enter your password to delete your account.';
  return null;
}
