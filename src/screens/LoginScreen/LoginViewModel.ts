import { useState, useCallback } from 'react';
import { AuthService } from '../../services';
import { useAuthStore } from '../../hooks';
import { validateEmail, validateSignInPassword } from './LoginPresenter';
import { LoginViewModelReturn } from './Login.types';

/**
 * ViewModel for the Login screen.
 * Manages form state and calls AuthService.signIn().
 * On success, authStore updates which triggers RootNavigator to show the main app.
 * An account that never confirmed its email gets a fresh code and goes to
 * the Confirm Email screen instead.
 */
export const useLoginViewModel = (
  onNeedsConfirmation: (email: string) => void,
): LoginViewModelReturn => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const { setUser } = useAuthStore();

  const handleEmailChange = useCallback((text: string) => {
    setEmail(text);
    setErrorMessage(null);
  }, []);

  const handlePasswordChange = useCallback((text: string) => {
    setPassword(text);
    setErrorMessage(null);
  }, []);

  const handleSignIn = useCallback(async () => {
    // Client-side validation
    const emailError = validateEmail(email);
    if (emailError) {
      setErrorMessage(emailError);
      return;
    }
    const passwordError = validateSignInPassword(password);
    if (passwordError) {
      setErrorMessage(passwordError);
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    const result = await AuthService.signIn(email.trim(), password);

    setIsLoading(false);

    if (!result.success) {
      setErrorMessage(result.error);
    } else if (result.data.status === 'signedIn') {
      setUser(result.data.user);
    } else {
      onNeedsConfirmation(email.trim());
    }
  }, [email, password, setUser, onNeedsConfirmation]);

  return {
    email,
    password,
    errorMessage,
    isLoading,
    handleEmailChange,
    handlePasswordChange,
    handleSignIn,
  };
};
