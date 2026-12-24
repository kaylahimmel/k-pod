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
import { useChangePasswordViewModel } from './ChangePasswordViewModel';
import { ChangePasswordViewProps } from './ChangePassword.types';
import { createStyles } from './ChangePassword.styles';
import { createStyles as createAuthStyles } from '../../styles/auth.styles';
import { useThemeColors, useThemedStyles } from '../../hooks';

export const ChangePasswordView = ({ onSuccess }: ChangePasswordViewProps) => {
  const colors = useThemeColors();
  const styles = useThemedStyles(createStyles);
  const authStyles = useThemedStyles(createAuthStyles);
  const viewModel = useChangePasswordViewModel(onSuccess);

  if (viewModel.isSuccess) {
    return (
      <View style={authStyles.container}>
        <View style={authStyles.successContainer}>
          <View style={authStyles.successIconContainer}>
            <Ionicons
              name='checkmark-circle'
              size={36}
              color={colors.onPrimary}
            />
          </View>
          <Text style={styles.successTitle}>Password updated</Text>
          <Text style={styles.successMessage}>
            Your password has been changed successfully.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={authStyles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={authStyles.scrollContent}
        keyboardShouldPersistTaps='handled'
      >
        <View style={authStyles.form}>
          {/* Current password field */}
          <View style={authStyles.fieldContainer}>
            {/* Hidden from VoiceOver: the field below carries the same name */}
            <Text
              style={authStyles.label}
              accessibilityElementsHidden
              importantForAccessibility='no-hide-descendants'
            >
              Current Password
            </Text>
            <View
              style={[
                authStyles.inputWrapper,
                viewModel.errorMessage ? authStyles.inputWrapperError : null,
              ]}
            >
              <TextInput
                style={authStyles.input}
                value={viewModel.currentPassword}
                onChangeText={viewModel.handleCurrentPasswordChange}
                placeholder='Enter current password'
                placeholderTextColor={colors.textSecondary}
                secureTextEntry
                returnKeyType='next'
                accessibilityLabel='Current password'
              />
            </View>
          </View>

          {/* New password field */}
          <View style={authStyles.fieldContainer}>
            {/* Hidden from VoiceOver: the field below carries the same name */}
            <Text
              style={authStyles.label}
              accessibilityElementsHidden
              importantForAccessibility='no-hide-descendants'
            >
              New Password
            </Text>
            <View
              style={[
                authStyles.inputWrapper,
                viewModel.errorMessage ? authStyles.inputWrapperError : null,
              ]}
            >
              <TextInput
                style={authStyles.input}
                value={viewModel.newPassword}
                onChangeText={viewModel.handleNewPasswordChange}
                placeholder='8+ characters, with a number'
                placeholderTextColor={colors.textSecondary}
                secureTextEntry
                returnKeyType='next'
                accessibilityLabel='New password'
              />
            </View>
          </View>

          {/* Confirm new password field */}
          <View style={authStyles.fieldContainer}>
            {/* Hidden from VoiceOver: the field below carries the same name */}
            <Text
              style={authStyles.label}
              accessibilityElementsHidden
              importantForAccessibility='no-hide-descendants'
            >
              Confirm New Password
            </Text>
            <View
              style={[
                authStyles.inputWrapper,
                viewModel.errorMessage ? authStyles.inputWrapperError : null,
              ]}
            >
              <TextInput
                style={authStyles.input}
                value={viewModel.confirmNewPassword}
                onChangeText={viewModel.handleConfirmNewPasswordChange}
                placeholder='Re-enter new password'
                placeholderTextColor={colors.textSecondary}
                secureTextEntry
                returnKeyType='go'
                onSubmitEditing={viewModel.handleSubmit}
                accessibilityLabel='Confirm new password'
              />
            </View>
          </View>

          {/* Inline error */}
          {viewModel.errorMessage ? (
            <View style={authStyles.errorContainer}>
              <Ionicons name='alert-circle' size={16} color={colors.danger} />
              <Text style={authStyles.errorText}>{viewModel.errorMessage}</Text>
            </View>
          ) : null}

          {/* Submit button */}
          <TouchableOpacity
            style={[
              authStyles.button,
              viewModel.isLoading ? authStyles.buttonDisabled : null,
            ]}
            onPress={viewModel.handleSubmit}
            disabled={viewModel.isLoading}
            accessibilityLabel='Change password'
          >
            {viewModel.isLoading ? (
              <ActivityIndicator color={colors.onPrimary} />
            ) : (
              <Text style={authStyles.buttonText}>Change Password</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};
