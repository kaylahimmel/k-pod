import { useState, useCallback } from 'react';
import { AuthService } from '../../services';
import { useAuthStore } from '../../hooks';
import {
  CODE_RESENT_MESSAGE,
  validateConfirmationCode,
} from './ConfirmSignUpPresenter';
import { ConfirmSignUpViewModelReturn } from './ConfirmSignUp.types';

/**
 * ViewModel for the Confirm Email screen, shown after sign-up (or after
 * signing in to an account that never entered its code).
 * On success Amplify signs the person in by itself, and setting the user
 * makes RootNavigator swap to the main app
 */
export const useConfirmSignUpViewModel = (
  email: string,
  onConfirmedNeedsSignIn: () => void,
): ConfirmSignUpViewModelReturn => {
  const [code, setCode] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);

  const { setUser } = useAuthStore();

  const handleCodeChange = useCallback((text: string) => {
    setCode(text);
    setErrorMessage(null);
  }, []);

  const handleConfirm = useCallback(async () => {
    const codeError = validateConfirmationCode(code);
    if (codeError) {
      setErrorMessage(codeError);
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    setInfoMessage(null);
    const result = await AuthService.confirmSignUp(email, code);
    setIsLoading(false);

    if (!result.success) {
      setErrorMessage(result.error);
    } else if (result.data) {
      setUser(result.data);
    } else {
      onConfirmedNeedsSignIn();
    }
  }, [code, email, setUser, onConfirmedNeedsSignIn]);

  const handleResendCode = useCallback(async () => {
    setIsResending(true);
    setErrorMessage(null);
    setInfoMessage(null);
    const result = await AuthService.resendSignUpCode(email);
    setIsResending(false);
    if (result.success) {
      setInfoMessage(CODE_RESENT_MESSAGE);
    } else {
      setErrorMessage(result.error);
    }
  }, [email]);

  return {
    code,
    errorMessage,
    infoMessage,
    isLoading,
    isResending,
    handleCodeChange,
    handleConfirm,
    handleResendCode,
  };
};
