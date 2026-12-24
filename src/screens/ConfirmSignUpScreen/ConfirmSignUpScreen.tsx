import React, { useCallback } from 'react';
import { Alert } from 'react-native';
import { ConfirmSignUpScreenProps } from '../../navigation/types';
import { ConfirmSignUpView } from './ConfirmSignUpView';

export const ConfirmSignUpScreen = ({
  navigation,
  route,
}: ConfirmSignUpScreenProps) => {
  const handleBackToSignInPress = useCallback(() => {
    navigation.navigate('Login');
  }, [navigation]);

  const handleConfirmedNeedsSignIn = useCallback(() => {
    Alert.alert('Email confirmed', 'Your account is ready. Please sign in.');
    navigation.navigate('Login');
  }, [navigation]);

  return (
    <ConfirmSignUpView
      email={route.params.email}
      onConfirmedNeedsSignIn={handleConfirmedNeedsSignIn}
      onBackToSignInPress={handleBackToSignInPress}
    />
  );
};
