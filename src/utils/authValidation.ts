/**
 * Validates an email address format.
 * Returns an error message string, or null if valid.
 */
export function validateEmail(email: string): string | null {
  if (!email.trim()) return 'Email is required.';
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email.trim()))
    return 'Please enter a valid email address.';
  return null;
}

export const PASSWORD_RULES_MESSAGE =
  'Password must be at least 8 characters and include a lowercase letter and a number.';

/**
 * Checks a new password against the Cognito user pool's password policy
 * (backend/lib/backend-stack.ts: 8+ characters, a lowercase letter, a digit).
 * Cognito checks again on its side; this just catches it before a network
 * round trip. Returns an error message string, or null if valid.
 */
export function validatePasswordMinLength(password: string): string | null {
  if (password.length < 8 || !/[a-z]/.test(password) || !/\d/.test(password)) {
    return PASSWORD_RULES_MESSAGE;
  }
  return null;
}

/**
 * Validates that two password strings match.
 * Returns an error message string, or null if they match.
 */
export function validatePasswordsMatch(
  password: string,
  confirmPassword: string,
): string | null {
  if (password !== confirmPassword) return 'Passwords do not match.';
  return null;
}
