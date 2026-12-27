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
import { useDeleteAccountViewModel } from './DeleteAccountViewModel';
import { DELETE_ACCOUNT_EXPLANATION } from './DeleteAccountPresenter';
import { createStyles } from './DeleteAccount.styles';
import { createStyles as createAuthStyles } from '../../styles/auth.styles';
import { useThemeColors, useThemedStyles } from '../../hooks';

export const DeleteAccountView = () => {
  const colors = useThemeColors();
  const styles = useThemedStyles(createStyles);
  const authStyles = useThemedStyles(createAuthStyles);
  const viewModel = useDeleteAccountViewModel();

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
          <Text style={styles.explanation}>{DELETE_ACCOUNT_EXPLANATION}</Text>

          {/* Inline error */}
          {viewModel.errorMessage ? (
            <View style={authStyles.errorContainer}>
              <Ionicons name='alert-circle' size={16} color={colors.danger} />
              <Text style={authStyles.errorText}>{viewModel.errorMessage}</Text>
            </View>
          ) : null}

          <TouchableOpacity
            style={[
              authStyles.button,
              styles.deleteButton,
              viewModel.isLoading ? authStyles.buttonDisabled : null,
            ]}
            onPress={viewModel.handleDeletePress}
            disabled={viewModel.isLoading}
            accessibilityRole='button'
            accessibilityLabel='Delete account'
          >
            {viewModel.isLoading ? (
              <ActivityIndicator color={colors.onPrimary} />
            ) : (
              <Text style={authStyles.buttonText}>Delete Account</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};
