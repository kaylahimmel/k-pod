import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useThemedStyles } from '../../hooks';
import { createStyles } from './AgeGate.styles';
import { AgeGateViewProps } from './AgeGate.types';
import { useAgeGateViewModel } from './AgeGateViewModel';

export const AgeGateView = ({ reason, onRetry }: AgeGateViewProps) => {
  const styles = useThemedStyles(createStyles);
  const viewModel = useAgeGateViewModel(reason);

  return (
    <View style={styles.container}>
      <Text style={styles.title} accessibilityRole='header'>
        {viewModel.title}
      </Text>
      <Text style={styles.message}>{viewModel.message}</Text>
      {viewModel.canRetry && (
        <TouchableOpacity
          style={styles.button}
          onPress={onRetry}
          accessibilityRole='button'
        >
          <Text style={styles.buttonText}>Share Age Range</Text>
        </TouchableOpacity>
      )}
      <TouchableOpacity
        style={styles.link}
        onPress={viewModel.handlePrivacyPolicyPress}
        accessibilityRole='link'
      >
        <Text style={styles.linkText}>Privacy Policy</Text>
      </TouchableOpacity>
    </View>
  );
};
