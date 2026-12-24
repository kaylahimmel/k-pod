import {
  DELETE_ACCOUNT_EXPLANATION,
  validateDeletePassword,
} from '../DeleteAccountPresenter';

describe('DeleteAccountPresenter', () => {
  describe('validateDeletePassword', () => {
    it('should ask for the password when the field is empty', () => {
      expect(validateDeletePassword('')).toBe(
        'Enter your password to delete your account.',
      );
    });

    it('should accept any password that was typed', () => {
      expect(validateDeletePassword('a')).toBeNull();
    });
  });

  it('should say on-device data stays and the delete is permanent', () => {
    expect(DELETE_ACCOUNT_EXPLANATION).toContain('stay here');
    expect(DELETE_ACCOUNT_EXPLANATION).toContain("can't be undone");
  });
});
