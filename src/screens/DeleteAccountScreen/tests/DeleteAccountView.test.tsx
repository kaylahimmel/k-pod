import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { DeleteAccountView } from '../DeleteAccountView';
import { DELETE_ACCOUNT_EXPLANATION } from '../DeleteAccountPresenter';

jest.mock('../../../services', () => ({
  AuthService: {
    deleteAccount: jest.fn(),
  },
}));

const alertSpy = jest.spyOn(Alert, 'alert');

describe('DeleteAccountView', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should explain what gets deleted and what stays', () => {
    const { getByText } = render(<DeleteAccountView />);

    expect(getByText(DELETE_ACCOUNT_EXPLANATION)).toBeTruthy();
  });

  it('should name the button for VoiceOver, with no password field', () => {
    const { getByLabelText, queryByLabelText } = render(<DeleteAccountView />);

    expect(getByLabelText('Delete account')).toBeTruthy();
    expect(queryByLabelText('Password')).toBeNull();
  });

  it('should ask to confirm when Delete is pressed', () => {
    const { getByLabelText } = render(<DeleteAccountView />);

    fireEvent.press(getByLabelText('Delete account'));

    expect(alertSpy).toHaveBeenCalledWith(
      'Delete Account?',
      expect.any(String),
      expect.any(Array),
    );
  });
});
