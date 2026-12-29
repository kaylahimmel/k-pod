import React from 'react';
import { AgeGateView } from './AgeGateView';
import { AgeGateViewProps } from './AgeGate.types';

// Shown by RootNavigator in place of the whole app, so it takes its reason
// and retry action as props instead of route params
export const AgeGateScreen = (props: AgeGateViewProps) => (
  <AgeGateView {...props} />
);
