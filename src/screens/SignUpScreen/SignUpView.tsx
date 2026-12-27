import React from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSignUpViewModel } from './SignUpViewModel';
import { SignUpViewProps } from './SignUp.types';
import { createStyles } from './SignUp.styles';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AUTH_SAFE_AREA_EDGES,
  createStyles as createAuthStyles,
} from '../../styles/auth.styles';
import { useThemeColors, useThemedStyles } from '../../hooks';

export const SignUpView = ({
  onSignInPress,
  onNeedsConfirmation,
}: SignUpViewProps) => {
  const colors = useThemeColors();
  const styles = useThemedStyles(createStyles);
  const authStyles = useThemedStyles(createAuthStyles);
  const viewModel = useSignUpViewModel(onNeedsConfirmation);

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
            <Text style={styles.title}>Create account</Text>
            <Text style={styles.subtitle}>
              Start listening to your podcasts
            </Text>
          </View>

          <View style={authStyles.form}>
            {/* Email field */}
            <View style={authStyles.fieldContainer}>
              {/* Hidden from VoiceOver: the field below carries the same name */}
              <Text
                style={authStyles.label}
                accessibilityElementsHidden
                importantForAccessibility='no-hide-descendants'
              >
                Email
              </Text>
              <View
                style={[
                  authStyles.inputWrapper,
                  viewModel.errorMessage ? authStyles.inputWrapperError : null,
                ]}
              >
                <TextInput
                  style={authStyles.input}
                  value={viewModel.email}
                  onChangeText={viewModel.handleEmailChange}
                  placeholder='you@example.com'
                  placeholderTextColor={colors.textSecondary}
                  autoCapitalize='none'
                  autoCorrect={false}
                  keyboardType='email-address'
                  returnKeyType='next'
                  accessibilityLabel='Email address'
                />
              </View>
            </View>

            {/* Password field */}
            <View style={authStyles.fieldContainer}>
              {/* Hidden from VoiceOver: the field below carries the same name */}
              <Text
                style={authStyles.label}
                accessibilityElementsHidden
                importantForAccessibility='no-hide-descendants'
              >
                Password
              </Text>
              <View
                style={[
                  authStyles.inputWrapper,
                  viewModel.errorMessage ? authStyles.inputWrapperError : null,
                ]}
              >
                <TextInput
                  style={authStyles.input}
                  value={viewModel.password}
                  onChangeText={viewModel.handlePasswordChange}
                  placeholder='8+ characters, with a number'
                  placeholderTextColor={colors.textSecondary}
                  secureTextEntry
                  returnKeyType='next'
                  accessibilityLabel='Password'
                />
              </View>
            </View>

            {/* Confirm password field */}
            <View style={authStyles.fieldContainer}>
              {/* Hidden from VoiceOver: the field below carries the same name */}
              <Text
                style={authStyles.label}
                accessibilityElementsHidden
                importantForAccessibility='no-hide-descendants'
              >
                Confirm Password
              </Text>
              <View
                style={[
                  authStyles.inputWrapper,
                  viewModel.errorMessage ? authStyles.inputWrapperError : null,
                ]}
              >
                <TextInput
                  style={authStyles.input}
                  value={viewModel.confirmPassword}
                  onChangeText={viewModel.handleConfirmPasswordChange}
                  placeholder='Re-enter your password'
                  placeholderTextColor={colors.textSecondary}
                  secureTextEntry
                  returnKeyType='go'
                  onSubmitEditing={viewModel.handleSignUp}
                  accessibilityLabel='Confirm password'
                />
              </View>
            </View>

            {/* Inline error */}
            {viewModel.errorMessage ? (
              <View style={authStyles.errorContainer}>
                <Ionicons name='alert-circle' size={16} color={colors.danger} />
                <Text style={authStyles.errorText}>
                  {viewModel.errorMessage}
                </Text>
              </View>
            ) : null}

            {/* Sign Up button */}
            <TouchableOpacity
              style={[
                authStyles.button,
                viewModel.isLoading ? authStyles.buttonDisabled : null,
              ]}
              onPress={viewModel.handleSignUp}
              disabled={viewModel.isLoading}
              accessibilityLabel='Create account'
            >
              {viewModel.isLoading ? (
                <ActivityIndicator color={colors.onPrimary} />
              ) : (
                <Text style={authStyles.buttonText}>Create Account</Text>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.divider} />

          {/* Sign in link */}
          <View style={styles.signInContainer}>
            <Text style={styles.signInText}>Already have an account?</Text>
            <TouchableOpacity
              onPress={onSignInPress}
              accessibilityLabel='Sign in'
            >
              <Text style={styles.signInLinkText}>Sign In</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};
