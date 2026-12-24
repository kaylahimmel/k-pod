import React from 'react';
import { render } from '@testing-library/react-native';
import { DeleteAccountScreen } from '../DeleteAccountScreen';
import { createMockNavigation, createMockRoute } from '../../../__mocks__';

jest.mock('../../../services', () => ({
  AuthService: {
    deleteAccount: jest.fn(),
  },
}));

type Props = Parameters<typeof DeleteAccountScreen>[0];

describe('DeleteAccountScreen', () => {
  it('should render the delete account form', () => {
    const { getByLabelText } = render(
      <DeleteAccountScreen
        navigation={createMockNavigation() as unknown as Props['navigation']}
        route={createMockRoute('DeleteAccount') as Props['route']}
      />,
    );

    expect(getByLabelText('Delete account')).toBeTruthy();
  });
});
