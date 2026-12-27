import {
  autoSignIn,
  confirmResetPassword,
  confirmSignUp,
  deleteUser,
  fetchAuthSession,
  fetchUserAttributes,
  getCurrentUser,
  resendSignUpCode,
  resetPassword,
  signIn,
  signOut,
  signUp,
  updatePassword,
} from 'aws-amplify/auth';
import { Hub } from 'aws-amplify/utils';
import { AuthService } from '../AuthService';
import { SyncApi } from '../SyncApi';

// Toggled per test: '' means "no sync API configured"
const mockSyncConfig = { SYNC_API_URL: 'https://sync.example.com' };
jest.mock('../../config/sync', () => ({
  get SYNC_API_URL() {
    return mockSyncConfig.SYNC_API_URL;
  },
  CLOUD_SYNC_ENABLED: false,
}));

jest.mock('../SyncApi', () => ({
  SyncApi: { deleteMe: jest.fn() },
}));

/** Amplify throws errors whose `name` is Cognito's exception name */
const cognitoError = (name: string) => Object.assign(new Error(name), { name });

const expectedUser = {
  id: 'cognito-sub-123',
  email: 'test@example.com',
  preferences: { theme: 'light', notifications: true },
};

function signedInAs(email = 'test@example.com') {
  (getCurrentUser as jest.Mock).mockResolvedValue({
    userId: 'cognito-sub-123',
    username: 'cognito-sub-123',
    signInDetails: { loginId: email },
  });
  (fetchUserAttributes as jest.Mock).mockResolvedValue({ email });
}

describe('AuthService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSyncConfig.SYNC_API_URL = 'https://sync.example.com';
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  describe('signUp', () => {
    it('asks for the emailed code when Cognito needs it', async () => {
      (signUp as jest.Mock).mockResolvedValue({
        isSignUpComplete: false,
        nextStep: { signUpStep: 'CONFIRM_SIGN_UP' },
      });

      const result = await AuthService.signUp('test@example.com', 'password1');

      expect(result).toEqual({ success: true, data: 'confirmEmail' });
      expect(signUp).toHaveBeenCalledWith({
        username: 'test@example.com',
        password: 'password1',
        options: {
          userAttributes: { email: 'test@example.com' },
          autoSignIn: true,
        },
      });
    });

    it('explains a taken email', async () => {
      (signUp as jest.Mock).mockRejectedValue(
        cognitoError('UsernameExistsException'),
      );
      const result = await AuthService.signUp('test@example.com', 'password1');
      expect(result).toEqual({
        success: false,
        error: 'An account with this email already exists.',
      });
    });

    it('explains the password rules', async () => {
      (signUp as jest.Mock).mockRejectedValue(
        cognitoError('InvalidPasswordException'),
      );
      const result = await AuthService.signUp('test@example.com', 'short');
      expect(result).toMatchObject({
        success: false,
        error: expect.stringContaining('8 characters'),
      });
    });
  });

  describe('confirmSignUp', () => {
    it('finishes the automatic sign-in and returns the user', async () => {
      (confirmSignUp as jest.Mock).mockResolvedValue({
        nextStep: { signUpStep: 'COMPLETE_AUTO_SIGN_IN' },
      });
      (autoSignIn as jest.Mock).mockResolvedValue({ isSignedIn: true });
      signedInAs();

      const result = await AuthService.confirmSignUp(
        'test@example.com',
        ' 123456 ',
      );

      expect(confirmSignUp).toHaveBeenCalledWith({
        username: 'test@example.com',
        confirmationCode: '123456',
      });
      expect(result).toEqual({ success: true, data: expectedUser });
    });

    it('returns no user when the person has to sign in by hand', async () => {
      (confirmSignUp as jest.Mock).mockResolvedValue({
        nextStep: { signUpStep: 'DONE' },
      });
      expect(
        await AuthService.confirmSignUp('test@example.com', '123456'),
      ).toEqual({
        success: true,
        data: null,
      });
      expect(autoSignIn).not.toHaveBeenCalled();
    });

    it('returns no user when the automatic sign-in fails', async () => {
      (confirmSignUp as jest.Mock).mockResolvedValue({
        nextStep: { signUpStep: 'COMPLETE_AUTO_SIGN_IN' },
      });
      (autoSignIn as jest.Mock).mockRejectedValue(
        new Error('no stored password'),
      );
      expect(
        await AuthService.confirmSignUp('test@example.com', '123456'),
      ).toEqual({
        success: true,
        data: null,
      });
    });

    it('explains a wrong code', async () => {
      (confirmSignUp as jest.Mock).mockRejectedValue(
        cognitoError('CodeMismatchException'),
      );
      const result = await AuthService.confirmSignUp(
        'test@example.com',
        '000000',
      );
      expect(result).toMatchObject({
        success: false,
        error: expect.stringContaining("doesn't match"),
      });
    });
  });

  describe('resendSignUpCode', () => {
    it('asks Cognito for a new code', async () => {
      (resendSignUpCode as jest.Mock).mockResolvedValue({});
      expect(await AuthService.resendSignUpCode('test@example.com')).toEqual({
        success: true,
        data: undefined,
      });
      expect(resendSignUpCode).toHaveBeenCalledWith({
        username: 'test@example.com',
      });
    });
  });

  describe('signIn', () => {
    it('returns the signed-in user', async () => {
      (signIn as jest.Mock).mockResolvedValue({
        isSignedIn: true,
        nextStep: { signInStep: 'DONE' },
      });
      signedInAs();

      const result = await AuthService.signIn('test@example.com', 'password1');

      expect(result).toEqual({
        success: true,
        data: { status: 'signedIn', user: expectedUser },
      });
    });

    it('sends a fresh code to an account that never confirmed its email', async () => {
      (signIn as jest.Mock).mockResolvedValue({
        isSignedIn: false,
        nextStep: { signInStep: 'CONFIRM_SIGN_UP' },
      });
      (resendSignUpCode as jest.Mock).mockResolvedValue({});

      const result = await AuthService.signIn('test@example.com', 'password1');

      expect(result).toEqual({
        success: true,
        data: { status: 'confirmEmail' },
      });
      expect(resendSignUpCode).toHaveBeenCalledWith({
        username: 'test@example.com',
      });
    });

    it('gives one message for a wrong password or unknown email', async () => {
      (signIn as jest.Mock).mockRejectedValue(
        cognitoError('NotAuthorizedException'),
      );
      expect(await AuthService.signIn('test@example.com', 'nope')).toEqual({
        success: false,
        error: 'Incorrect email or password.',
      });
    });

    it('logs the cause Amplify hides inside an Unknown error', async () => {
      const cause = new Error("'@aws-amplify/react-native' isn't linked");
      const unknown = Object.assign(new Error('An unknown error'), {
        name: 'Unknown',
        underlyingError: cause,
      });
      (signIn as jest.Mock).mockRejectedValue(unknown);
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});

      expect(await AuthService.signIn('test@example.com', 'password1')).toEqual(
        { success: false, error: 'Something went wrong. Please try again.' },
      );
      expect(warn).toHaveBeenCalledWith(
        '[AuthService] Unhandled auth error:',
        'Unknown',
        unknown,
        cause,
      );
      warn.mockRestore();
    });

    it('fails on a sign-in step the app does not support', async () => {
      (signIn as jest.Mock).mockResolvedValue({
        isSignedIn: false,
        nextStep: { signInStep: 'CONFIRM_SIGN_IN_WITH_TOTP_CODE' },
      });
      expect(
        await AuthService.signIn('test@example.com', 'password1'),
      ).toMatchObject({
        success: false,
      });
    });

    it('keeps the typed email when attributes cannot load offline', async () => {
      (signIn as jest.Mock).mockResolvedValue({
        isSignedIn: true,
        nextStep: { signInStep: 'DONE' },
      });
      signedInAs('typed@example.com');
      (fetchUserAttributes as jest.Mock).mockRejectedValue(
        cognitoError('NetworkError'),
      );

      const result = await AuthService.signIn('typed@example.com', 'password1');

      expect(result).toMatchObject({
        data: { user: { email: 'typed@example.com' } },
      });
    });
  });

  describe('signOut', () => {
    it('signs out through Amplify', async () => {
      (signOut as jest.Mock).mockResolvedValue(undefined);
      expect(await AuthService.signOut()).toEqual({
        success: true,
        data: undefined,
      });
    });
  });

  describe('changePassword', () => {
    it('sends the old and new passwords to Cognito', async () => {
      (updatePassword as jest.Mock).mockResolvedValue(undefined);
      expect(
        await AuthService.changePassword('old-pass1', 'new-pass1'),
      ).toEqual({
        success: true,
        data: undefined,
      });
      expect(updatePassword).toHaveBeenCalledWith({
        oldPassword: 'old-pass1',
        newPassword: 'new-pass1',
      });
    });

    it('says when the current password is wrong', async () => {
      (updatePassword as jest.Mock).mockRejectedValue(
        cognitoError('NotAuthorizedException'),
      );
      expect(await AuthService.changePassword('wrong', 'new-pass1')).toEqual({
        success: false,
        error: 'Your current password is incorrect.',
      });
    });
  });

  describe('deleteAccount', () => {
    it('deletes through the sync API, then clears the saved sign-in', async () => {
      (fetchAuthSession as jest.Mock).mockResolvedValue({
        tokens: { accessToken: { toString: () => 'access-token' } },
      });
      (SyncApi.deleteMe as jest.Mock).mockResolvedValue({
        success: true,
        data: undefined,
      });
      (signOut as jest.Mock).mockRejectedValue(
        new Error('token already revoked'),
      );

      const result = await AuthService.deleteAccount();

      expect(SyncApi.deleteMe).toHaveBeenCalledWith('access-token');
      expect(signOut).toHaveBeenCalled();
      expect(deleteUser).not.toHaveBeenCalled();
      expect(result).toEqual({ success: true, data: undefined });
    });

    it('keeps the person signed in when the API delete fails', async () => {
      (fetchAuthSession as jest.Mock).mockResolvedValue({
        tokens: { accessToken: { toString: () => 'access-token' } },
      });
      (SyncApi.deleteMe as jest.Mock).mockResolvedValue({
        success: false,
        error: 'try again',
      });

      const result = await AuthService.deleteAccount();

      expect(result).toEqual({ success: false, error: 'try again' });
      expect(signOut).not.toHaveBeenCalled();
    });

    it('asks to sign in again when there is no token', async () => {
      (fetchAuthSession as jest.Mock).mockResolvedValue({ tokens: undefined });
      const result = await AuthService.deleteAccount();
      expect(result).toMatchObject({ success: false });
      expect(SyncApi.deleteMe).not.toHaveBeenCalled();
    });

    it('deletes just the Cognito user when no sync API is configured', async () => {
      mockSyncConfig.SYNC_API_URL = '';
      (deleteUser as jest.Mock).mockResolvedValue(undefined);

      expect(await AuthService.deleteAccount()).toEqual({
        success: true,
        data: undefined,
      });
      expect(deleteUser).toHaveBeenCalled();
      expect(SyncApi.deleteMe).not.toHaveBeenCalled();
    });
  });

  describe('password reset', () => {
    it('asks Cognito to email a code', async () => {
      (resetPassword as jest.Mock).mockResolvedValue({});
      expect(
        await AuthService.requestPasswordReset('test@example.com'),
      ).toEqual({
        success: true,
        data: undefined,
      });
      expect(resetPassword).toHaveBeenCalledWith({
        username: 'test@example.com',
      });
    });

    it('sends the code with the new password', async () => {
      (confirmResetPassword as jest.Mock).mockResolvedValue(undefined);
      await AuthService.confirmPasswordReset(
        'test@example.com',
        ' 123456',
        'new-pass1',
      );
      expect(confirmResetPassword).toHaveBeenCalledWith({
        username: 'test@example.com',
        confirmationCode: '123456',
        newPassword: 'new-pass1',
      });
    });

    it('explains an expired code', async () => {
      (confirmResetPassword as jest.Mock).mockRejectedValue(
        cognitoError('ExpiredCodeException'),
      );
      const result = await AuthService.confirmPasswordReset(
        'test@example.com',
        '123456',
        'new-pass1',
      );
      expect(result).toMatchObject({
        success: false,
        error: expect.stringContaining('expired'),
      });
    });
  });

  describe('getAccessToken', () => {
    it('returns the access token as a string', async () => {
      (fetchAuthSession as jest.Mock).mockResolvedValue({
        tokens: { accessToken: { toString: () => 'abc' } },
      });
      expect(await AuthService.getAccessToken()).toBe('abc');
    });

    it('returns null when the session cannot load', async () => {
      (fetchAuthSession as jest.Mock).mockRejectedValue(new Error('offline'));
      expect(await AuthService.getAccessToken()).toBeNull();
    });
  });

  describe('onAuthStateChanged', () => {
    const flush = () => new Promise((resolve) => setImmediate(resolve));

    it('reports the current user straight away', async () => {
      signedInAs();
      const callback = jest.fn();
      AuthService.onAuthStateChanged(callback);
      await flush();
      expect(callback).toHaveBeenCalledWith(expectedUser);
    });

    it('reports null when nobody is signed in', async () => {
      (getCurrentUser as jest.Mock).mockRejectedValue(new Error('none'));
      const callback = jest.fn();
      AuthService.onAuthStateChanged(callback);
      await flush();
      expect(callback).toHaveBeenCalledWith(null);
    });

    it('reports sign-in and sign-out events from Amplify Hub', async () => {
      (getCurrentUser as jest.Mock).mockRejectedValue(new Error('none'));
      const callback = jest.fn();
      AuthService.onAuthStateChanged(callback);
      const listener = (Hub.listen as jest.Mock).mock.calls[0][1];
      await flush();

      signedInAs();
      listener({ payload: { event: 'signedIn' } });
      await flush();
      expect(callback).toHaveBeenLastCalledWith(expectedUser);

      listener({ payload: { event: 'signedOut' } });
      expect(callback).toHaveBeenLastCalledWith(null);
    });

    it('stays signed in when a token refresh fails (for example offline)', async () => {
      signedInAs();
      const callback = jest.fn();
      AuthService.onAuthStateChanged(callback);
      const listener = (Hub.listen as jest.Mock).mock.calls[0][1];
      await flush();
      listener({ payload: { event: 'tokenRefresh_failure' } });
      expect(callback).not.toHaveBeenCalledWith(null);
    });

    it('stops calling back after unsubscribe', async () => {
      const stopListening = jest.fn();
      (Hub.listen as jest.Mock).mockReturnValueOnce(stopListening);
      signedInAs();
      const callback = jest.fn();
      const unsubscribe = AuthService.onAuthStateChanged(callback);
      unsubscribe();
      await flush();
      expect(callback).not.toHaveBeenCalled();
      expect(stopListening).toHaveBeenCalled();
    });
  });
});
