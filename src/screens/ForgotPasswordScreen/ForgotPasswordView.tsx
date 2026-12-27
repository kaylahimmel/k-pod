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
import { useForgotPasswordViewModel } from './ForgotPasswordViewModel';
import { resetCodeSubtitle } from './ForgotPasswordPresenter';
import { ForgotPasswordViewProps } from './ForgotPassword.types';
import { createStyles } from './ForgotPassword.styles';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AUTH_SAFE_AREA_EDGES,
  createStyles as createAuthStyles,
} from '../../styles/auth.styles';
import { AuthTextField } from '../../components';
import { useThemeColors, useThemedStyles } from '../../hooks';

export const ForgotPasswordView = ({
  onBackToSignInPress,
}: ForgotPasswordViewProps) => {
  const colors = useThemeColors();
  const styles = useThemedStyles(createStyles);
  const authStyles = useThemedStyles(createAuthStyles);
  const viewModel = useForgotPasswordViewModel();
  const hasError = Boolean(viewModel.errorMessage);

  if (viewModel.step === 'done') {
    return (
      <View
        style={[
          authStyles.container,
          { justifyContent: 'center', padding: 24 },
        ]}
      >
        <View style={authStyles.successContainer}>
          <View style={authStyles.successIconContainer}>
            <Ionicons name='checkmark' size={36} color={colors.onPrimary} />
          </View>
          <Text style={styles.successTitle}>Password changed</Text>
          <Text style={styles.successMessage}>
            Sign in to{' '}
            <Text style={styles.successEmail}>{viewModel.email}</Text> with your
            new password.
          </Text>
          <TouchableOpacity
            style={styles.backLink}
            onPress={onBackToSignInPress}
            accessibilityRole='button'
            accessibilityLabel='Back to sign in'
          >
            <Text style={styles.backLinkText}>Back to Sign In</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const isResetStep = viewModel.step === 'reset';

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
              Reset password
            </Text>
            <Text style={styles.subtitle}>
              {isResetStep
                ? resetCodeSubtitle(viewModel.email.trim())
                : "Enter your email and we'll send you a code to reset your password."}
            </Text>
          </View>

          <View style={authStyles.form}>
            {isResetStep ? (
              <>
                <AuthTextField
                  label='Reset code'
                  value={viewModel.code}
                  onChangeText={viewModel.handleCodeChange}
                  placeholder='123456'
                  keyboardType='number-pad'
                  textContentType='oneTimeCode'
                  autoComplete='one-time-code'
                  maxLength={6}
                  hasError={hasError}
                />
                <AuthTextField
                  label='New password'
                  value={viewModel.newPassword}
                  onChangeText={viewModel.handleNewPasswordChange}
                  placeholder='8+ characters, with a number'
                  secureTextEntry
                  textContentType='newPassword'
                  autoComplete='new-password'
                  hasError={hasError}
                />
                <AuthTextField
                  label='Confirm new password'
                  value={viewModel.confirmPassword}
                  onChangeText={viewModel.handleConfirmPasswordChange}
                  placeholder='Re-enter your new password'
                  secureTextEntry
                  textContentType='newPassword'
                  returnKeyType='go'
                  onSubmitEditing={viewModel.handleResetPassword}
                  hasError={hasError}
                />
              </>
            ) : (
              <AuthTextField
                label='Email address'
                value={viewModel.email}
                onChangeText={viewModel.handleEmailChange}
                placeholder='you@example.com'
                keyboardType='email-address'
                textContentType='emailAddress'
                autoComplete='email'
                returnKeyType='go'
                onSubmitEditing={viewModel.handleSendCode}
                hasError={hasError}
              />
            )}

            {viewModel.errorMessage ? (
              <View style={authStyles.errorContainer}>
                <Ionicons name='alert-circle' size={16} color={colors.danger} />
                <Text style={authStyles.errorText}>
                  {viewModel.errorMessage}
                </Text>
              </View>
            ) : null}

            <TouchableOpacity
              style={[
                authStyles.button,
                viewModel.isLoading ? authStyles.buttonDisabled : null,
              ]}
              onPress={
                isResetStep
                  ? viewModel.handleResetPassword
                  : viewModel.handleSendCode
              }
              disabled={viewModel.isLoading}
              accessibilityRole='button'
              accessibilityLabel={
                isResetStep ? 'Reset password' : 'Send reset code'
              }
            >
              {viewModel.isLoading ? (
                <ActivityIndicator color={colors.onPrimary} />
              ) : (
                <Text style={authStyles.buttonText}>
                  {isResetStep ? 'Reset Password' : 'Send Reset Code'}
                </Text>
              )}
            </TouchableOpacity>
          </View>

          {isResetStep ? (
            <TouchableOpacity
              style={styles.backLink}
              onPress={viewModel.handleUseDifferentEmail}
              accessibilityRole='button'
              accessibilityLabel='Use a different email'
            >
              <Text style={styles.backLinkText}>Use a different email</Text>
            </TouchableOpacity>
          ) : null}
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
