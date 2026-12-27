import React, { useCallback } from 'react';
import { SignUpScreenProps } from '../../navigation/types';
import { SignUpView } from './SignUpView';

export const SignUpScreen = ({ navigation }: SignUpScreenProps) => {
  const handleSignInPress = useCallback(() => {
    navigation.navigate('Login');
  }, [navigation]);

  const handleNeedsConfirmation = useCallback(
    (email: string) => {
      navigation.navigate('ConfirmSignUp', { email });
    },
    [navigation],
  );

  return (
    <SignUpView
      onSignInPress={handleSignInPress}
      onNeedsConfirmation={handleNeedsConfirmation}
    />
  );
};
