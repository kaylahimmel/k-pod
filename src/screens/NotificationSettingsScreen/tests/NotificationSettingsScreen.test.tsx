import React from 'react';
import { render } from '@testing-library/react-native';
import { NotificationSettingsScreen } from '../NotificationSettingsScreen';

describe('NotificationSettingsScreen', () => {
  it('should render the view', async () => {
    const { findByLabelText } = render(<NotificationSettingsScreen />);

    expect(await findByLabelText('New episode alerts')).toBeTruthy();
  });
});
