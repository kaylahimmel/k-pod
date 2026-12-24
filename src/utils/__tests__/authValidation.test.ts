import {
  validateEmail,
  validatePasswordMinLength,
  validatePasswordsMatch,
  PASSWORD_RULES_MESSAGE,
} from '../authValidation';

describe('validateEmail', () => {
  it('returns error for empty string', () => {
    expect(validateEmail('')).toBe('Email is required.');
  });

  it('returns error for whitespace-only string', () => {
    expect(validateEmail('   ')).toBe('Email is required.');
  });

  it('returns error for string without @', () => {
    expect(validateEmail('notanemail')).toBe(
      'Please enter a valid email address.',
    );
  });

  it('returns error for string without domain extension', () => {
    expect(validateEmail('user@nodomain')).toBe(
      'Please enter a valid email address.',
    );
  });

  it('returns error for string with @ but no local part', () => {
    expect(validateEmail('@example.com')).toBe(
      'Please enter a valid email address.',
    );
  });

  it('returns null for a valid email', () => {
    expect(validateEmail('user@example.com')).toBeNull();
  });

  it('trims whitespace before validating', () => {
    expect(validateEmail('  user@example.com  ')).toBeNull();
  });
});

describe('validatePasswordMinLength', () => {
  // Matches the Cognito user pool's policy in backend/lib/backend-stack.ts
  it.each([
    ['shorter than 8 characters', 'abc123'],
    ['without a number', 'longpassword'],
    ['without a lowercase letter', 'PASSWORD1'],
  ])('rejects a password %s', (_label, password) => {
    expect(validatePasswordMinLength(password)).toBe(PASSWORD_RULES_MESSAGE);
  });

  it('accepts 8 characters with a lowercase letter and a number', () => {
    expect(validatePasswordMinLength('password1')).toBeNull();
  });
});

describe('validatePasswordsMatch', () => {
  it('returns error when passwords do not match', () => {
    expect(validatePasswordsMatch('password1', 'password2')).toBe(
      'Passwords do not match.',
    );
  });

  it('returns error when one password is a substring of the other', () => {
    expect(validatePasswordsMatch('pass', 'password')).toBe(
      'Passwords do not match.',
    );
  });

  it('returns null when both passwords are identical', () => {
    expect(validatePasswordsMatch('mypassword', 'mypassword')).toBeNull();
  });
});
