/**
 * Text and validation for the Confirm Email screen
 */

export const CONFIRM_CODE_LENGTH = 6;

export const confirmSignUpSubtitle = (email: string) =>
  `We emailed a ${CONFIRM_CODE_LENGTH}-digit code to ${email}. Enter it below to finish creating your account.`;

export const CODE_RESENT_MESSAGE =
  'We sent a new code. It can take a minute to arrive.';

/**
 * Cognito's codes are 6 digits. Checking here saves a network round trip
 * for an obvious typo. Returns an error message, or null if valid
 */
export function validateConfirmationCode(code: string): string | null {
  const trimmed = code.trim();
  if (!trimmed) return 'Enter the code from your email.';
  if (!new RegExp(`^\\d{${CONFIRM_CODE_LENGTH}}$`).test(trimmed)) {
    return `The code is ${CONFIRM_CODE_LENGTH} digits.`;
  }
  return null;
}
