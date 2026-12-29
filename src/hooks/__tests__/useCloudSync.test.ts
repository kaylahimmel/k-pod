import { renderHook, act } from '@testing-library/react-native';
import { useCloudSync } from '../useCloudSync';
import { restoreLastEpisode } from '../usePlaybackController';
import { CloudSyncService } from '../../services/CloudSyncService';
import { authStore } from '../../stores/authStore';
import { createMockUser } from '../../__mocks__';

jest.mock('../../services/CloudSyncService', () => ({
  CloudSyncService: {
    start: jest.fn(),
    stop: jest.fn(),
    syncNow: jest.fn(),
  },
}));

jest.mock('../usePlaybackController', () => ({
  restoreLastEpisode: jest.fn().mockResolvedValue(undefined),
}));

const syncNow = CloudSyncService.syncNow as jest.Mock;

/** A download the test finishes by hand */
function downloadInFlight() {
  let finish: () => void = () => undefined;
  let fail: (error: Error) => void = () => undefined;
  syncNow.mockReturnValue(
    new Promise<void>((resolve, reject) => {
      finish = resolve;
      fail = reject;
    }),
  );
  return { finish: () => finish(), fail: (error: Error) => fail(error) };
}

describe('useCloudSync', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    act(() => authStore.getState().clearAuth());
  });

  it('does nothing while signed out', () => {
    renderHook(() => useCloudSync());

    expect(CloudSyncService.start).not.toHaveBeenCalled();
    expect(restoreLastEpisode).not.toHaveBeenCalled();
  });

  it('puts the queue episode back in the player once the sign-in download finishes', async () => {
    const download = downloadInFlight();
    renderHook(() => useCloudSync());

    act(() => authStore.getState().setUser(createMockUser({ id: 'user-1' })));
    expect(CloudSyncService.start).toHaveBeenCalledWith('user-1');
    // Not before the download: the queue and positions may be about to change
    expect(restoreLastEpisode).not.toHaveBeenCalled();

    await act(async () => download.finish());
    expect(restoreLastEpisode).toHaveBeenCalledTimes(1);
  });

  it("restores from the phone's copy when the download fails", async () => {
    const download = downloadInFlight();
    renderHook(() => useCloudSync());

    act(() => authStore.getState().setUser(createMockUser({ id: 'user-1' })));
    await act(async () => download.fail(new Error('offline')));

    expect(restoreLastEpisode).toHaveBeenCalledTimes(1);
  });

  it('stops syncing on sign-out', () => {
    downloadInFlight();
    renderHook(() => useCloudSync());
    act(() => authStore.getState().setUser(createMockUser({ id: 'user-1' })));

    act(() => authStore.getState().clearAuth());

    expect(CloudSyncService.stop).toHaveBeenCalled();
  });
});
