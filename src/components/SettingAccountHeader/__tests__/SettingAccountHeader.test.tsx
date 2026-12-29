import React from 'react';
import { render } from '@testing-library/react-native';
import { SettingAccountHeader } from '../SettingAccountHeader';

describe('SettingAccountHeader', () => {
  it('shows the initials and email', () => {
    const { getByText } = render(
      <SettingAccountHeader initials='KH' email='kayla@example.com' />,
    );

    expect(getByText('KH')).toBeTruthy();
    expect(getByText('kayla@example.com')).toBeTruthy();
  });

  it('reads as one element that says who is signed in', () => {
    const { getByLabelText, queryByLabelText } = render(
      <SettingAccountHeader initials='KH' email='kayla@example.com' />,
    );

    expect(getByLabelText('Signed in as kayla@example.com')).toBeTruthy();
    // The initials aren't a separate stop for VoiceOver
    expect(queryByLabelText('KH')).toBeNull();
  });
});
