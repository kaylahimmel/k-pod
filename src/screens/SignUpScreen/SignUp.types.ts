import { AuthFormBase, AuthTextChangeHandler } from '../../models';

export interface SignUpViewProps {
  onSignInPress: () => void;
  // Cognito emailed a code; go and enter it
  onNeedsConfirmation: (email: string) => void;
}

export interface SignUpViewModelReturn extends AuthFormBase {
  email: string;
  password: string;
  confirmPassword: string;
  handleEmailChange: AuthTextChangeHandler;
  handlePasswordChange: AuthTextChangeHandler;
  handleConfirmPasswordChange: AuthTextChangeHandler;
  handleSignUp: () => Promise<void>;
}
