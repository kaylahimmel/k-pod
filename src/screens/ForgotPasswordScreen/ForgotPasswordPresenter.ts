import {
  validatePasswordMinLength,
  validatePasswordsMatch,
} from '../../utils/authValidation';

export { validateEmail } from '../../utils/authValidation';

export const resetCodeSubtitle = (email: string) =>
  `If ${email} has a K-Pod account, we emailed it a 6-digit code. Enter the code and a new password.`;

/**
 * Checks the reset form before calling Cognito.
 * Returns an error message, or null if everything's filled in correctly
 */
export function validateResetForm(
  code: string,
  newPassword: string,
  confirmPassword: string,
): string | null {
  if (!/^\d{6}$/.test(code.trim()))
    return 'Enter the 6-digit code from your email.';
  if (!newPassword) return 'Enter a new password.';
  const rulesError = validatePasswordMinLength(newPassword);
  if (rulesError) return rulesError;
  if (!confirmPassword) return 'Please confirm your new password.';
  return validatePasswordsMatch(newPassword, confirmPassword);
}
