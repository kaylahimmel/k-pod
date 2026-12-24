import React, { useCallback } from 'react';
import { LoginScreenProps } from '../../navigation/types';
import { LoginView } from './LoginView';

export const LoginScreen = ({ navigation }: LoginScreenProps) => {
  const handleSignUpPress = useCallback(() => {
    navigation.navigate('SignUp');
  }, [navigation]);

  const handleForgotPasswordPress = useCallback(() => {
    navigation.navigate('ForgotPassword');
  }, [navigation]);

  const handleNeedsConfirmation = useCallback(
    (email: string) => {
      navigation.navigate('ConfirmSignUp', { email });
    },
    [navigation],
  );

  return (
    <LoginView
      onNeedsConfirmation={handleNeedsConfirmation}
      onSignUpPress={handleSignUpPress}
      onForgotPasswordPress={handleForgotPasswordPress}
    />
  );
};
