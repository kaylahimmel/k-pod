import { renderHook, act } from '@testing-library/react-native';
import { useForgotPasswordViewModel } from '../ForgotPasswordViewModel';
import { AuthService } from '../../../services';

jest.mock('../../../services', () => ({
  AuthService: {
    requestPasswordReset: jest.fn(),
    confirmPasswordReset: jest.fn(),
  },
}));

/** Fills in step 1 and moves to the code step, as the user would */
async function goToResetStep() {
  (AuthService.requestPasswordReset as jest.Mock).mockResolvedValue({
    success: true,
    data: undefined,
  });
  const hook = renderHook(() => useForgotPasswordViewModel());
  act(() => hook.result.current.handleEmailChange(' test@example.com '));
  await act(async () => {
    await hook.result.current.handleSendCode();
  });
  return hook;
}

describe('useForgotPasswordViewModel', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should start on the email step with no error', () => {
    const { result } = renderHook(() => useForgotPasswordViewModel());

    expect(result.current.step).toBe('request');
    expect(result.current.email).toBe('');
    expect(result.current.errorMessage).toBeNull();
    expect(result.current.isLoading).toBe(false);
  });

  it('should reject an invalid email without calling Cognito', async () => {
    const { result } = renderHook(() => useForgotPasswordViewModel());
    act(() => result.current.handleEmailChange('not-an-email'));
    await act(async () => {
      await result.current.handleSendCode();
    });

    expect(result.current.errorMessage).toBe(
      'Please enter a valid email address.',
    );
    expect(AuthService.requestPasswordReset).not.toHaveBeenCalled();
  });

  it('should request a code for the trimmed email, then show the code step', async () => {
    const { result } = await goToResetStep();

    expect(AuthService.requestPasswordReset).toHaveBeenCalledWith(
      'test@example.com',
    );
    expect(result.current.step).toBe('reset');
  });

  it('should stay on the email step and show the error when the request fails', async () => {
    (AuthService.requestPasswordReset as jest.Mock).mockResolvedValue({
      success: false,
      error: 'Too many attempts. Please try again later.',
    });
    const { result } = renderHook(() => useForgotPasswordViewModel());
    act(() => result.current.handleEmailChange('test@example.com'));
    await act(async () => {
      await result.current.handleSendCode();
    });

    expect(result.current.step).toBe('request');
    expect(result.current.errorMessage).toBe(
      'Too many attempts. Please try again later.',
    );
  });

  it('should check the code and new password before calling Cognito', async () => {
    const { result } = await goToResetStep();
    act(() => result.current.handleCodeChange('12'));
    await act(async () => {
      await result.current.handleResetPassword();
    });

    expect(result.current.errorMessage).toBe(
      'Enter the 6-digit code from your email.',
    );
    expect(AuthService.confirmPasswordReset).not.toHaveBeenCalled();
  });

  it('should reject a new password that breaks the rules', async () => {
    const { result } = await goToResetStep();
    act(() => result.current.handleCodeChange('123456'));
    act(() => result.current.handleNewPasswordChange('short'));
    act(() => result.current.handleConfirmPasswordChange('short'));
    await act(async () => {
      await result.current.handleResetPassword();
    });

    expect(result.current.errorMessage).toContain('8 characters');
  });

  it('should reset the password and show the done step', async () => {
    (AuthService.confirmPasswordReset as jest.Mock).mockResolvedValue({
      success: true,
      data: undefined,
    });
    const { result } = await goToResetStep();
    act(() => result.current.handleCodeChange('123456'));
    act(() => result.current.handleNewPasswordChange('password1'));
    act(() => result.current.handleConfirmPasswordChange('password1'));
    await act(async () => {
      await result.current.handleResetPassword();
    });

    expect(AuthService.confirmPasswordReset).toHaveBeenCalledWith(
      'test@example.com',
      '123456',
      'password1',
    );
    expect(result.current.step).toBe('done');
  });

  it('should show a wrong-code error and stay on the code step', async () => {
    (AuthService.confirmPasswordReset as jest.Mock).mockResolvedValue({
      success: false,
      error: "That code doesn't match. Check the email and try again.",
    });
    const { result } = await goToResetStep();
    act(() => result.current.handleCodeChange('000000'));
    act(() => result.current.handleNewPasswordChange('password1'));
    act(() => result.current.handleConfirmPasswordChange('password1'));
    await act(async () => {
      await result.current.handleResetPassword();
    });

    expect(result.current.step).toBe('reset');
    expect(result.current.errorMessage).toContain("doesn't match");
    expect(result.current.isLoading).toBe(false);
  });

  it('should go back to the email step for a different email', async () => {
    const { result } = await goToResetStep();
    act(() => result.current.handleCodeChange('123456'));
    act(() => result.current.handleUseDifferentEmail());

    expect(result.current.step).toBe('request');
    expect(result.current.code).toBe('');
  });
});
