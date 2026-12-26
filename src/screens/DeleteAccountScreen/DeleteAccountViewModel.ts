import { useState, useCallback } from 'react';
import { Alert } from 'react-native';
import { AuthService } from '../../services';
import {
  DELETE_ACCOUNT_CONFIRM_MESSAGE,
  DELETE_ACCOUNT_CONFIRM_TITLE,
  validateDeletePassword,
} from './DeleteAccountPresenter';
import { DeleteAccountViewModelReturn } from './DeleteAccount.types';

/**
 * ViewModel for the Delete Account screen.
 * Checks the password field, confirms with an Alert, then asks AuthService
 * to re-authenticate and delete the account. A successful delete also signs
 * the user out, and RootNavigator swaps to the sign-in screens on its own,
 * so there's no success state or navigation here
 */
export const useDeleteAccountViewModel = (): DeleteAccountViewModelReturn => {
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handlePasswordChange = useCallback((text: string) => {
    setPassword(text);
    setErrorMessage(null);
  }, []);

  const deleteAccount = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    const result = await AuthService.deleteAccount(password);
    // On success this screen is about to unmount with the signed-in app,
    // so only a failure needs the form back
    if (!result.success) {
      setIsLoading(false);
      setErrorMessage(result.error);
    }
  }, [password]);

  const handleDeletePress = useCallback(() => {
    const passwordError = validateDeletePassword(password);
    if (passwordError) {
      setErrorMessage(passwordError);
      return;
    }
    Alert.alert(DELETE_ACCOUNT_CONFIRM_TITLE, DELETE_ACCOUNT_CONFIRM_MESSAGE, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: deleteAccount },
    ]);
  }, [password, deleteAccount]);

  return {
    password,
    errorMessage,
    isLoading,
    handlePasswordChange,
    handleDeletePress,
  };
};
