import React from 'react';
import { View, Text, TextInput, TextInputProps } from 'react-native';
import { createStyles as createAuthStyles } from '../../styles/auth.styles';
import { useThemeColors, useThemedStyles } from '../../hooks';

interface AuthTextFieldProps extends Pick<
  TextInputProps,
  | 'value'
  | 'onChangeText'
  | 'placeholder'
  | 'secureTextEntry'
  | 'keyboardType'
  | 'returnKeyType'
  | 'onSubmitEditing'
  | 'autoComplete'
  | 'textContentType'
  | 'maxLength'
> {
  label: string; // Shown above the field, and read by VoiceOver/TalkBack as the field's name
  hasError?: boolean;
}

/**
 * A labeled text field in the sign-in screens' style.
 *
 * The visible label is hidden from screen readers because the field itself
 * carries the same name (accessibilityLabel). Without that, VoiceOver reads
 * the name twice, and Maestro e2e tests found two matches and typed into the
 * wrong field
 */
export const AuthTextField = ({
  label,
  hasError,
  ...inputProps
}: AuthTextFieldProps) => {
  const colors = useThemeColors();
  const authStyles = useThemedStyles(createAuthStyles);

  return (
    <View style={authStyles.fieldContainer}>
      <Text
        style={authStyles.label}
        accessibilityElementsHidden
        importantForAccessibility='no-hide-descendants'
      >
        {label}
      </Text>
      <View
        style={[
          authStyles.inputWrapper,
          hasError ? authStyles.inputWrapperError : null,
        ]}
      >
        <TextInput
          style={authStyles.input}
          placeholderTextColor={colors.textSecondary}
          autoCapitalize='none'
          autoCorrect={false}
          accessibilityLabel={label}
          {...inputProps}
        />
      </View>
    </View>
  );
};
