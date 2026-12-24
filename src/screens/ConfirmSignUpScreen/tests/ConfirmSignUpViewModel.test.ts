import { renderHook, act } from '@testing-library/react-native';
import { useConfirmSignUpViewModel } from '../ConfirmSignUpViewModel';
import {
  CODE_RESENT_MESSAGE,
  validateConfirmationCode,
} from '../ConfirmSignUpPresenter';
import { AuthService } from '../../../services';
import { useAuthStore } from '../../../hooks';

jest.mock('../../../services', () => ({
  AuthService: {
    confirmSignUp: jest.fn(),
    resendSignUpCode: jest.fn(),
  },
}));

jest.mock('../../../hooks', () => ({
  useAuthStore: jest.fn(),
}));

const mockSetUser = jest.fn();
const mockNeedsSignIn = jest.fn();
const user = {
  id: 'sub-1',
  email: 'test@example.com',
  preferences: { theme: 'light', notifications: true },
};

const render = () =>
  renderHook(() =>
    useConfirmSignUpViewModel('test@example.com', mockNeedsSignIn),
  );

async function submit(
  result: ReturnType<typeof render>['result'],
  code: string,
) {
  act(() => result.current.handleCodeChange(code));
  await act(async () => {
    await result.current.handleConfirm();
  });
}

describe('validateConfirmationCode', () => {
  it.each([
    ['', 'Enter the code from your email.'],
    ['12345', 'The code is 6 digits.'],
    ['abcdef', 'The code is 6 digits.'],
  ])('rejects %p', (code, message) => {
    expect(validateConfirmationCode(code)).toBe(message);
  });

  it('accepts 6 digits, ignoring spaces around them', () => {
    expect(validateConfirmationCode(' 123456 ')).toBeNull();
  });
});

describe('useConfirmSignUpViewModel', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useAuthStore as jest.Mock).mockReturnValue({ setUser: mockSetUser });
  });

  it('does not call Cognito with a malformed code', async () => {
    const { result } = render();
    await submit(result, '12');
    expect(result.current.errorMessage).toBe('The code is 6 digits.');
    expect(AuthService.confirmSignUp).not.toHaveBeenCalled();
  });

  it('signs the person in when Cognito confirms and auto signs in', async () => {
    (AuthService.confirmSignUp as jest.Mock).mockResolvedValue({
      success: true,
      data: user,
    });
    const { result } = render();
    await submit(result, '123456');

    expect(AuthService.confirmSignUp).toHaveBeenCalledWith(
      'test@example.com',
      '123456',
    );
    expect(mockSetUser).toHaveBeenCalledWith(user);
    expect(mockNeedsSignIn).not.toHaveBeenCalled();
  });

  it('sends the person to sign in when the automatic sign-in did not happen', async () => {
    (AuthService.confirmSignUp as jest.Mock).mockResolvedValue({
      success: true,
      data: null,
    });
    const { result } = render();
    await submit(result, '123456');

    expect(mockNeedsSignIn).toHaveBeenCalled();
    expect(mockSetUser).not.toHaveBeenCalled();
  });

  it('shows the error for a wrong code', async () => {
    (AuthService.confirmSignUp as jest.Mock).mockResolvedValue({
      success: false,
      error: "That code doesn't match. Check the email and try again.",
    });
    const { result } = render();
    await submit(result, '000000');

    expect(result.current.errorMessage).toContain("doesn't match");
    expect(result.current.isLoading).toBe(false);
  });

  it('resends the code and says so', async () => {
    (AuthService.resendSignUpCode as jest.Mock).mockResolvedValue({
      success: true,
      data: undefined,
    });
    const { result } = render();
    await act(async () => {
      await result.current.handleResendCode();
    });

    expect(AuthService.resendSignUpCode).toHaveBeenCalledWith(
      'test@example.com',
    );
    expect(result.current.infoMessage).toBe(CODE_RESENT_MESSAGE);
    expect(result.current.isResending).toBe(false);
  });
});
