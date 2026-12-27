import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useConfirmSignUpViewModel } from './ConfirmSignUpViewModel';
import {
  CONFIRM_CODE_LENGTH,
  confirmSignUpSubtitle,
} from './ConfirmSignUpPresenter';
import { ConfirmSignUpViewProps } from './ConfirmSignUp.types';
import { createStyles } from './ConfirmSignUp.styles';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AUTH_SAFE_AREA_EDGES,
  createStyles as createAuthStyles,
} from '../../styles/auth.styles';
import { AuthTextField } from '../../components';
import { useThemeColors, useThemedStyles } from '../../hooks';

export const ConfirmSignUpView = ({
  email,
  onConfirmedNeedsSignIn,
  onBackToSignInPress,
}: ConfirmSignUpViewProps) => {
  const colors = useThemeColors();
  const styles = useThemedStyles(createStyles);
  const authStyles = useThemedStyles(createAuthStyles);
  const viewModel = useConfirmSignUpViewModel(email, onConfirmedNeedsSignIn);

  return (
    <SafeAreaView style={authStyles.container} edges={AUTH_SAFE_AREA_EDGES}>
      <KeyboardAvoidingView
        style={authStyles.keyboardAvoider}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={authStyles.scrollContent}
          keyboardShouldPersistTaps='handled'
        >
          <View style={styles.header}>
            <Text style={styles.title} accessibilityRole='header'>
              Check your email
            </Text>
            <Text style={styles.subtitle}>{confirmSignUpSubtitle(email)}</Text>
          </View>

          <View style={authStyles.form}>
            <AuthTextField
              label='Verification code'
              value={viewModel.code}
              onChangeText={viewModel.handleCodeChange}
              placeholder='123456'
              keyboardType='number-pad'
              // iOS offers the code from Mail above the keyboard
              textContentType='oneTimeCode'
              autoComplete='one-time-code'
              maxLength={CONFIRM_CODE_LENGTH}
              returnKeyType='go'
              onSubmitEditing={viewModel.handleConfirm}
              hasError={Boolean(viewModel.errorMessage)}
            />

            {viewModel.errorMessage ? (
              <View style={authStyles.errorContainer}>
                <Ionicons name='alert-circle' size={16} color={colors.danger} />
                <Text style={authStyles.errorText}>
                  {viewModel.errorMessage}
                </Text>
              </View>
            ) : null}
            {viewModel.infoMessage ? (
              <Text style={styles.subtitle} accessibilityLiveRegion='polite'>
                {viewModel.infoMessage}
              </Text>
            ) : null}

            <TouchableOpacity
              style={[
                authStyles.button,
                viewModel.isLoading ? authStyles.buttonDisabled : null,
              ]}
              onPress={viewModel.handleConfirm}
              disabled={viewModel.isLoading}
              accessibilityRole='button'
              accessibilityLabel='Confirm email'
            >
              {viewModel.isLoading ? (
                <ActivityIndicator color={colors.onPrimary} />
              ) : (
                <Text style={authStyles.buttonText}>Confirm Email</Text>
              )}
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.backLink}
            onPress={viewModel.handleResendCode}
            disabled={viewModel.isResending}
            accessibilityRole='button'
            accessibilityLabel='Send a new code'
          >
            <Text style={styles.backLinkText}>
              {viewModel.isResending ? 'Sending…' : 'Send a new code'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.backLink}
            onPress={onBackToSignInPress}
            accessibilityRole='button'
            accessibilityLabel='Back to sign in'
          >
            <Text style={styles.backLinkText}>Back to Sign In</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};
