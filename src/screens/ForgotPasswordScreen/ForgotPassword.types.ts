import { AuthFormBase, AuthTextChangeHandler } from '../../models';

export interface ForgotPasswordViewProps {
  onBackToSignInPress: () => void;
}

/**
 * Cognito resets a password in two steps:
 * 'request': enter the email, and Cognito emails a 6-digit code
 * 'reset':   enter that code and a new password
 * 'done':    the password changed; go sign in
 */
export type ForgotPasswordStep = 'request' | 'reset' | 'done';

export interface ForgotPasswordViewModelReturn extends AuthFormBase {
  step: ForgotPasswordStep;
  email: string;
  code: string;
  newPassword: string;
  confirmPassword: string;
  handleEmailChange: AuthTextChangeHandler;
  handleCodeChange: AuthTextChangeHandler;
  handleNewPasswordChange: AuthTextChangeHandler;
  handleConfirmPasswordChange: AuthTextChangeHandler;
  handleSendCode: () => Promise<void>;
  handleResetPassword: () => Promise<void>;
  handleUseDifferentEmail: () => void;
}
