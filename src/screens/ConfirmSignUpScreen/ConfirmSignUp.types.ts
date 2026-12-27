import { AuthFormBase, AuthTextChangeHandler } from '../../models';

export interface ConfirmSignUpViewProps {
  email: string;
  // The account is confirmed but Amplify couldn't sign in by itself
  // (for example the app was closed after sign-up): go sign in by hand
  onConfirmedNeedsSignIn: () => void;
  onBackToSignInPress: () => void;
}

export interface ConfirmSignUpViewModelReturn extends AuthFormBase {
  code: string;
  infoMessage: string | null; // "We sent a new code", shown in place of an error
  isResending: boolean;
  handleCodeChange: AuthTextChangeHandler;
  handleConfirm: () => Promise<void>;
  handleResendCode: () => Promise<void>;
}
