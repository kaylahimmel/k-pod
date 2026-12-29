import React from 'react';
import { View, Text } from 'react-native';
import { createStyles } from './SettingAccountHeader.styles';
import { useThemedStyles } from '../../hooks';

interface SettingAccountHeaderProps {
  initials: string;
  email: string;
}

/**
 * The signed-in user's row at the top of the Settings screen:
 * an initials avatar and the account email.
 *
 * Screen readers get the row as one element, "Signed in as <email>": an
 * email read on its own is hard to follow (Apple's accessibility audit flags
 * it as not human-readable), and the initials only repeat it.
 */
export const SettingAccountHeader = ({
  initials,
  email,
}: SettingAccountHeaderProps) => {
  const styles = useThemedStyles(createStyles);
  return (
    <View
      style={styles.container}
      accessible
      accessibilityRole='text'
      accessibilityLabel={`Signed in as ${email}`}
    >
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{initials}</Text>
      </View>
      <Text style={styles.email} numberOfLines={1}>
        {email}
      </Text>
    </View>
  );
};
