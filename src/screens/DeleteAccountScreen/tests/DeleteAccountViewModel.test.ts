import { renderHook, act } from '@testing-library/react-native';
import { Alert, AlertButton } from 'react-native';
import { useDeleteAccountViewModel } from '../DeleteAccountViewModel';
import { AuthService } from '../../../services';

jest.mock('../../../services', () => ({
  AuthService: {
    deleteAccount: jest.fn(),
  },
}));

const alertSpy = jest.spyOn(Alert, 'alert');

// Presses the Alert's "Delete" button, as the user would
const confirmDelete = async () => {
  const buttons = alertSpy.mock.calls[0][2] as AlertButton[];
  const deleteButton = buttons.find((button) => button.text === 'Delete');
  await act(async () => {
    await deleteButton?.onPress?.();
  });
};

describe('useDeleteAccountViewModel', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should start with an empty field, no error and not loading', () => {
    const { result } = renderHook(() => useDeleteAccountViewModel());

    expect(result.current.password).toBe('');
    expect(result.current.errorMessage).toBeNull();
    expect(result.current.isLoading).toBe(false);
  });

  it('should show an error and not ask to confirm when the password is empty', () => {
    const { result } = renderHook(() => useDeleteAccountViewModel());

    act(() => result.current.handleDeletePress());

    expect(result.current.errorMessage).toBe(
      'Enter your password to delete your account.',
    );
    expect(alertSpy).not.toHaveBeenCalled();
    expect(AuthService.deleteAccount).not.toHaveBeenCalled();
  });

  it('should clear the error when the password changes', () => {
    const { result } = renderHook(() => useDeleteAccountViewModel());
    act(() => result.current.handleDeletePress());

    act(() => result.current.handlePasswordChange('secret1'));

    expect(result.current.password).toBe('secret1');
    expect(result.current.errorMessage).toBeNull();
  });

  it('should ask to confirm before deleting anything', () => {
    const { result } = renderHook(() => useDeleteAccountViewModel());
    act(() => result.current.handlePasswordChange('secret1'));

    act(() => result.current.handleDeletePress());

    expect(alertSpy).toHaveBeenCalledWith(
      'Delete Account?',
      expect.stringContaining("can't be undone"),
      [
        expect.objectContaining({ text: 'Cancel', style: 'cancel' }),
        expect.objectContaining({ text: 'Delete', style: 'destructive' }),
      ],
    );
    expect(AuthService.deleteAccount).not.toHaveBeenCalled();
  });

  it('should delete the account with the typed password once confirmed', async () => {
    (AuthService.deleteAccount as jest.Mock).mockResolvedValue({
      success: true,
      data: undefined,
    });
    const { result } = renderHook(() => useDeleteAccountViewModel());
    act(() => result.current.handlePasswordChange('secret1'));
    act(() => result.current.handleDeletePress());

    await confirmDelete();

    expect(AuthService.deleteAccount).toHaveBeenCalledWith('secret1');
    expect(result.current.errorMessage).toBeNull();
  });

  it('should show the error and stop loading when the delete fails', async () => {
    (AuthService.deleteAccount as jest.Mock).mockResolvedValue({
      success: false,
      error: 'Incorrect email or password.',
    });
    const { result } = renderHook(() => useDeleteAccountViewModel());
    act(() => result.current.handlePasswordChange('wrong'));
    act(() => result.current.handleDeletePress());

    await confirmDelete();

    expect(result.current.errorMessage).toBe('Incorrect email or password.');
    expect(result.current.isLoading).toBe(false);
  });
});
