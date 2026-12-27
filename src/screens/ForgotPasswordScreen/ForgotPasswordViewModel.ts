import { useState, useCallback } from 'react';
import { AuthService } from '../../services';
import { validateEmail, validateResetForm } from './ForgotPasswordPresenter';
import {
  ForgotPasswordStep,
  ForgotPasswordViewModelReturn,
} from './ForgotPassword.types';

/**
 * ViewModel for the Forgot Password screen.
 * Step 1 asks Cognito to email a reset code; step 2 sends that code with the
 * new password. Cognito answers step 1 the same way whether or not the email
 * has an account (the user pool's "prevent user existence errors" setting),
 * so the screen can't be used to find out who has signed up
 */
export const useForgotPasswordViewModel = (): ForgotPasswordViewModelReturn => {
  const [step, setStep] = useState<ForgotPasswordStep>('request');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // One handler per field; each clears a stale error as the person types
  const handleEmailChange = useCallback((text: string) => {
    setEmail(text);
    setErrorMessage(null);
  }, []);
  const handleCodeChange = useCallback((text: string) => {
    setCode(text);
    setErrorMessage(null);
  }, []);
  const handleNewPasswordChange = useCallback((text: string) => {
    setNewPassword(text);
    setErrorMessage(null);
  }, []);
  const handleConfirmPasswordChange = useCallback((text: string) => {
    setConfirmPassword(text);
    setErrorMessage(null);
  }, []);

  const handleSendCode = useCallback(async () => {
    const emailError = validateEmail(email);
    if (emailError) {
      setErrorMessage(emailError);
      return;
    }
    setIsLoading(true);
    setErrorMessage(null);
    const result = await AuthService.requestPasswordReset(email.trim());
    setIsLoading(false);
    if (result.success) {
      setStep('reset');
    } else {
      setErrorMessage(result.error);
    }
  }, [email]);

  const handleResetPassword = useCallback(async () => {
    const formError = validateResetForm(code, newPassword, confirmPassword);
    if (formError) {
      setErrorMessage(formError);
      return;
    }
    setIsLoading(true);
    setErrorMessage(null);
    const result = await AuthService.confirmPasswordReset(
      email.trim(),
      code,
      newPassword,
    );
    setIsLoading(false);
    if (result.success) {
      setStep('done');
    } else {
      setErrorMessage(result.error);
    }
  }, [email, code, newPassword, confirmPassword]);

  // Back to step 1, for a typo in the email
  const handleUseDifferentEmail = useCallback(() => {
    setStep('request');
    setCode('');
    setErrorMessage(null);
  }, []);

  return {
    step,
    email,
    code,
    newPassword,
    confirmPassword,
    errorMessage,
    isLoading,
    handleEmailChange,
    handleCodeChange,
    handleNewPasswordChange,
    handleConfirmPasswordChange,
    handleSendCode,
    handleResetPassword,
    handleUseDifferentEmail,
  };
};
