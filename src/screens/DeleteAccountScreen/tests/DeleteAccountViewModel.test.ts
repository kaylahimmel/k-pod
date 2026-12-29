import { renderHook, act } from '@testing-library/react-native';
import { Alert, AlertButton } from 'react-native';
import { useDeleteAccountViewModel } from '../DeleteAccountViewModel';
import { AuthService } from '../../../services';
import { authStore } from '../../../stores/authStore';
import { stopPlaybackForSignOut } from '../../../hooks/usePlaybackController';

jest.mock('../../../hooks/usePlaybackController', () => ({
  stopPlaybackForSignOut: jest.fn().mockResolvedValue(undefined),
}));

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

const signedInUser = {
  id: 'user-1',
  email: 'test@example.com',
  preferences: { theme: 'light' as const, notifications: true },
};

describe('useDeleteAccountViewModel', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    authStore.getState().setUser(signedInUser);
  });

  it('should start with no error and not loading', () => {
    const { result } = renderHook(() => useDeleteAccountViewModel());

    expect(result.current.errorMessage).toBeNull();
    expect(result.current.isLoading).toBe(false);
  });

  it('should ask to confirm before deleting anything', () => {
    const { result } = renderHook(() => useDeleteAccountViewModel());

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

  it('should delete the account and sign out once confirmed', async () => {
    (AuthService.deleteAccount as jest.Mock).mockResolvedValue({
      success: true,
      data: undefined,
    });
    const { result } = renderHook(() => useDeleteAccountViewModel());
    act(() => result.current.handleDeletePress());

    await confirmDelete();

    expect(AuthService.deleteAccount).toHaveBeenCalledWith();
    expect(stopPlaybackForSignOut).toHaveBeenCalled();
    expect(authStore.getState().isAuthenticated).toBe(false);
  });

  it('should show the error, stop loading and stay signed in when the delete fails', async () => {
    (AuthService.deleteAccount as jest.Mock).mockResolvedValue({
      success: false,
      error: "Your account couldn't be deleted. Please try again.",
    });
    const { result } = renderHook(() => useDeleteAccountViewModel());
    act(() => result.current.handleDeletePress());

    await confirmDelete();

    expect(result.current.errorMessage).toBe(
      "Your account couldn't be deleted. Please try again.",
    );
    expect(result.current.isLoading).toBe(false);
    expect(stopPlaybackForSignOut).not.toHaveBeenCalled();
    expect(authStore.getState().isAuthenticated).toBe(true);
  });
});
