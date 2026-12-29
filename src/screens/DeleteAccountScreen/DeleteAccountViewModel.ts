import { useState, useCallback } from 'react';
import { Alert } from 'react-native';
import { AuthService } from '../../services';
import { stopPlaybackForSignOut, useAuthStore } from '../../hooks';
import {
  DELETE_ACCOUNT_CONFIRM_MESSAGE,
  DELETE_ACCOUNT_CONFIRM_TITLE,
} from './DeleteAccountPresenter';
import { DeleteAccountViewModelReturn } from './DeleteAccount.types';

/**
 * ViewModel for the Delete Account screen.
 * Confirms with an Alert, then asks AuthService to delete the cloud data and
 * the account. Clearing authStore afterwards makes RootNavigator swap to the
 * sign-in screens, so there's no success state or navigation here.
 *
 * Firebase needed the password typed again before it would delete an
 * account. Cognito's signed-in token is enough, so the "are you sure?"
 * Alert is the only check, as in most iPhone apps
 */
export const useDeleteAccountViewModel = (): DeleteAccountViewModelReturn => {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { clearAuth } = useAuthStore();

  const deleteAccount = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    const result = await AuthService.deleteAccount();
    if (result.success) {
      // The episode would otherwise keep playing behind the sign-in screen.
      // No upload first: the account's cloud data is already gone
      await stopPlaybackForSignOut();
      // This screen unmounts with the signed-in app, so no state to reset
      clearAuth();
    } else {
      setIsLoading(false);
      setErrorMessage(result.error);
    }
  }, [clearAuth]);

  const handleDeletePress = useCallback(() => {
    Alert.alert(DELETE_ACCOUNT_CONFIRM_TITLE, DELETE_ACCOUNT_CONFIRM_MESSAGE, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: deleteAccount },
    ]);
  }, [deleteAccount]);

  return {
    errorMessage,
    isLoading,
    handleDeletePress,
  };
};
