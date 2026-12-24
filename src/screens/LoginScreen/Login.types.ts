import { AuthFormBase, AuthTextChangeHandler } from '../../models';

export interface LoginViewProps {
  onSignUpPress: () => void;
  onForgotPasswordPress: () => void;
  // The account exists but its email was never confirmed
  onNeedsConfirmation: (email: string) => void;
}

export interface LoginViewModelReturn extends AuthFormBase {
  email: string;
  password: string;
  handleEmailChange: AuthTextChangeHandler;
  handlePasswordChange: AuthTextChangeHandler;
  handleSignIn: () => Promise<void>;
}
