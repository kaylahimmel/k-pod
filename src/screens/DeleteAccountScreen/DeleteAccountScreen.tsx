import React from 'react';
import { DeleteAccountScreenProps } from '../../navigation/types';
import { DeleteAccountView } from './DeleteAccountView';

// No navigation handlers: a successful delete signs the user out, and
// RootNavigator replaces the whole signed-in app with the sign-in screens
export const DeleteAccountScreen = (_props: DeleteAccountScreenProps) => (
  <DeleteAccountView />
);
