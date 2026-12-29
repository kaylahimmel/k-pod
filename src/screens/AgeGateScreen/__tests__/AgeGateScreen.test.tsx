import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { AgeGateScreen } from '../AgeGateScreen';
import { PRIVACY_POLICY_URL } from '../../LegalScreen/LegalViewModel';

const mockOpenURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);

describe('AgeGateScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should explain the minimum age, with no way to retry, when under 13', () => {
    const { getByText, queryByText } = render(
      <AgeGateScreen reason='underAge' onRetry={jest.fn()} />,
    );

    expect(getByText('K-Pod is for ages 13 and up')).toBeTruthy();
    expect(queryByText('Share Age Range')).toBeNull();
  });

  it('should offer to share the age range again after declining', () => {
    const onRetry = jest.fn();
    const { getByText } = render(
      <AgeGateScreen reason='declined' onRetry={onRetry} />,
    );

    expect(getByText('Share your age range to continue')).toBeTruthy();
    fireEvent.press(getByText('Share Age Range'));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('should open the privacy policy', async () => {
    const { getByText } = render(
      <AgeGateScreen reason='declined' onRetry={jest.fn()} />,
    );

    fireEvent.press(getByText('Privacy Policy'));

    await waitFor(() =>
      expect(mockOpenURL).toHaveBeenCalledWith(PRIVACY_POLICY_URL),
    );
  });
});
