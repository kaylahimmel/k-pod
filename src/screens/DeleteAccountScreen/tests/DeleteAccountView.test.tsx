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

  it('should name the password field and the button for VoiceOver', () => {
    const { getByLabelText } = render(<DeleteAccountView />);

    expect(getByLabelText('Password')).toBeTruthy();
    expect(getByLabelText('Delete account')).toBeTruthy();
  });

  it('should show an inline error when Delete is pressed with no password', () => {
    const { getByLabelText, getByText } = render(<DeleteAccountView />);

    fireEvent.press(getByLabelText('Delete account'));

    expect(
      getByText('Enter your password to delete your account.'),
    ).toBeTruthy();
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('should ask to confirm once a password is typed', () => {
    const { getByLabelText } = render(<DeleteAccountView />);

    fireEvent.changeText(getByLabelText('Password'), 'secret1');
    fireEvent.press(getByLabelText('Delete account'));

    expect(alertSpy).toHaveBeenCalledWith(
      'Delete Account?',
      expect.any(String),
      expect.any(Array),
    );
  });
});
