import React from 'react';
import { render } from '@testing-library/react-native';
import { LoginView } from '../LoginView';

// The view's own logic is covered in LoginViewModel.test.ts; here only the
// rendered fields matter, so the view model is a plain empty form
jest.mock('../LoginViewModel', () => ({
  useLoginViewModel: () => ({
    email: '',
    password: '',
    isLoading: false,
    errorMessage: null,
    handleEmailChange: jest.fn(),
    handlePasswordChange: jest.fn(),
    handleSignIn: jest.fn(),
  }),
}));

describe('LoginView accessibility', () => {
  const renderView = () =>
    render(
      <LoginView
        onSignUpPress={jest.fn()}
        onForgotPasswordPress={jest.fn()}
        onNeedsConfirmation={jest.fn()}
      />,
    );

  // VoiceOver read the visible "Password" label and then the field named
  // "Password", and Maestro tapped the label instead of the field. Only the
  // field should carry each name.
  it.each(['Email address', 'Password'])(
    'exposes exactly one element named %s',
    (name) => {
      expect(renderView().getAllByLabelText(name)).toHaveLength(1);
    },
  );

  it('keeps the visible field labels on screen', () => {
    const { getByText } = renderView();
    expect(getByText('Password', { includeHiddenElements: true })).toBeTruthy();
  });

  it('hides the visible field labels from VoiceOver', () => {
    expect(renderView().queryByText('Password')).toBeNull();
  });
});
