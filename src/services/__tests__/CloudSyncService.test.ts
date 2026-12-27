import { AppState, AppStateStatus } from 'react-native';
import { CloudSyncService } from '../CloudSyncService';
import { SyncApi } from '../SyncApi';
import { AuthService } from '../AuthService';
import { RefreshService } from '../RefreshService';
import {
  historyStore,
  playbackPositionStore,
  podcastStore,
  queueStore,
  settingsStore,
  syncStore,
} from '../../stores';
import {
  SIGN_OUT_UPLOAD_TIMEOUT_MS,
  SYNC_POSITIONS_MIN_INTERVAL_MS,
  SYNC_PUSH_DEBOUNCE_MS,
} from '../../constants';
import { SyncCategory, SyncDocuments } from '../../models';
import { toSyncedSubscriptions } from '../../utils/syncUtils';
import { makeEpisode, makePodcast } from '../../__mocks__/mockSync';

jest.mock('../../config/sync', () => ({
  SYNC_API_URL: 'https://sync.example.com',
  CLOUD_SYNC_ENABLED: true,
}));

jest.mock('../SyncApi', () => ({
  SyncApi: {
    getDocuments: jest.fn(),
    putDocument: jest.fn(),
    deleteMe: jest.fn(),
  },
}));

jest.mock('../AuthService', () => ({
  AuthService: { getAccessToken: jest.fn() },
}));

jest.mock('../RefreshService', () => ({
  RefreshService: { refreshPodcast: jest.fn() },
}));

const getDocuments = SyncApi.getDocuments as jest.Mock;
const putDocument = SyncApi.putDocument as jest.Mock;

/** Lets pending promises (the pull and its uploads) finish */
const settle = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};

const pushedCategories = (): SyncCategory[] =>
  putDocument.mock.calls.map(([, category]) => category);

function cloudHas(documents: SyncDocuments) {
  getDocuments.mockResolvedValue({ success: true, data: documents });
}

describe('CloudSyncService', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    CloudSyncService.stop();
    podcastStore.setState({ podcasts: [] });
    queueStore.setState({ queue: [], currentIndex: 0 });
    historyStore.setState({ history: [] });
    settingsStore.getState().resetSettings();
    syncStore.getState().reset();
    playbackPositionStore.setState({ positions: {} });
    (AuthService.getAccessToken as jest.Mock).mockResolvedValue('token');
    putDocument.mockResolvedValue({ success: true, data: { status: 'saved' } });
    (RefreshService.refreshPodcast as jest.Mock).mockResolvedValue({
      success: true,
    });
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    CloudSyncService.stop();
    jest.useRealTimers();
  });

  it('uploads everything the first time a phone syncs to an empty account', async () => {
    podcastStore.setState({ podcasts: [makePodcast('a')] });
    cloudHas({});

    CloudSyncService.start('user-1');
    await settle();

    expect(pushedCategories().sort()).toEqual([
      'history',
      'played',
      'positions',
      'queue',
      'settings',
      'subscriptions',
    ]);
    expect(syncStore.getState().userId).toBe('user-1');
  });

  it('never uploads before the first download finishes', async () => {
    let finishDownload: (value: unknown) => void = () => undefined;
    getDocuments.mockReturnValue(
      new Promise((resolve) => (finishDownload = resolve)),
    );

    CloudSyncService.start('user-1');
    podcastStore.setState({ podcasts: [makePodcast('a')] });
    jest.advanceTimersByTime(SYNC_PUSH_DEBOUNCE_MS * 2);
    await settle();

    expect(putDocument).not.toHaveBeenCalled();
    finishDownload({ success: true, data: {} });
    await settle();
    expect(putDocument).toHaveBeenCalled();
  });

  it('adds cloud subscriptions on a new phone and fetches their episodes', async () => {
    podcastStore.setState({ podcasts: [makePodcast('local')] });
    const cloudPodcast = makePodcast('cloud');
    cloudHas({
      subscriptions: {
        data: toSyncedSubscriptions([cloudPodcast]),
        updatedAt: 100,
      },
      played: { data: { cloud: ['e1'] }, updatedAt: 100 },
    });

    CloudSyncService.start('user-1');
    await settle();

    expect(podcastStore.getState().podcasts.map((p) => p.id)).toEqual([
      'cloud',
      'local',
    ]);
    expect(RefreshService.refreshPodcast).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'cloud' }),
    );
    // The merged list (cloud + local) differs from the cloud's, so it goes up
    expect(pushedCategories()).toContain('subscriptions');
  });

  it('uploads only what changed, a few seconds after the change', async () => {
    cloudHas({});
    CloudSyncService.start('user-1');
    await settle();
    putDocument.mockClear();

    settingsStore.getState().updateSetting('defaultSpeed', 1.5);
    await settle();
    expect(putDocument).not.toHaveBeenCalled();

    jest.advanceTimersByTime(SYNC_PUSH_DEBOUNCE_MS);
    await settle();
    expect(pushedCategories()).toEqual(['settings']);
  });

  it('takes a newer cloud copy when this phone has not changed it', async () => {
    cloudHas({});
    CloudSyncService.start('user-1');
    await settle();

    cloudHas({
      settings: {
        data: { ...settingsStore.getState().settings, defaultSpeed: 2 },
        updatedAt: Date.now() + 1000,
      },
    });
    await CloudSyncService.syncNow();
    await settle();

    expect(settingsStore.getState().settings.defaultSpeed).toBe(2);
  });

  it('uses the newer copy the server sends back after a conflict', async () => {
    cloudHas({});
    CloudSyncService.start('user-1');
    await settle();

    const newerQueue = {
      items: [
        {
          id: 'q',
          episode: makeEpisode('1'),
          podcast: makePodcast('a'),
          position: 0,
        },
      ],
      currentIndex: 0,
    };
    putDocument.mockResolvedValueOnce({
      success: true,
      data: {
        status: 'conflict',
        document: { data: newerQueue, updatedAt: Date.now() + 5000 },
      },
    });
    queueStore.getState().addToQueue({
      id: 'mine',
      episode: makeEpisode('2'),
      podcast: makePodcast('b'),
      position: 0,
    });
    jest.advanceTimersByTime(SYNC_PUSH_DEBOUNCE_MS);
    await settle();

    expect(queueStore.getState().queue.map((item) => item.id)).toEqual(['q']);
  });

  it("clears the previous person's data when someone else signs in", async () => {
    syncStore.getState().setUserId('someone-else');
    podcastStore.setState({ podcasts: [makePodcast('theirs')] });
    cloudHas({});

    CloudSyncService.start('user-2');
    await settle();

    expect(podcastStore.getState().podcasts).toEqual([]);
    expect(syncStore.getState().userId).toBe('user-2');
    const uploadedSubs = putDocument.mock.calls.find(
      ([, category]) => category === 'subscriptions',
    );
    expect(uploadedSubs?.[2].data).toEqual([]);
  });

  it('uploads playback positions at most once a minute while listening', async () => {
    cloudHas({});
    CloudSyncService.start('user-1');
    await settle();

    playbackPositionStore.getState().setPosition('ep-1', 10);
    jest.advanceTimersByTime(SYNC_PUSH_DEBOUNCE_MS);
    await settle();
    // The first sync just uploaded positions, so this one waits
    expect(pushedCategories().filter((c) => c === 'positions')).toHaveLength(1);

    jest.advanceTimersByTime(SYNC_POSITIONS_MIN_INTERVAL_MS);
    await settle();
    const uploads = putDocument.mock.calls.filter(([, c]) => c === 'positions');
    expect(uploads).toHaveLength(2);
    expect(uploads[1][2].data['ep-1'].seconds).toBe(10);
  });

  it('keeps the newest position per episode from either phone', async () => {
    playbackPositionStore.setState({
      positions: {
        mine: { seconds: 50, savedAt: 2000 },
        shared: { seconds: 10, savedAt: 1000 },
      },
    });
    cloudHas({
      positions: {
        data: {
          shared: { seconds: 900, savedAt: 3000 },
          theirs: { seconds: 5, savedAt: 1500 },
        },
        updatedAt: 3000,
      },
    });

    CloudSyncService.start('user-1');
    await settle();

    const { positions } = playbackPositionStore.getState();
    expect(positions.mine.seconds).toBe(50);
    expect(positions.shared.seconds).toBe(900);
    expect(positions.theirs.seconds).toBe(5);
  });

  it('uploads the latest position before sign-out instead of waiting out the minute', async () => {
    cloudHas({});
    CloudSyncService.start('user-1');
    await settle();
    putDocument.mockClear();

    // Within a minute of the first upload, so a normal flush would wait
    playbackPositionStore.getState().setPosition('ep-1', 1234);
    const done = CloudSyncService.uploadBeforeSignOut();
    await settle();
    await done;

    const uploads = putDocument.mock.calls.filter(([, c]) => c === 'positions');
    expect(uploads).toHaveLength(1);
    expect(uploads[0][2].data['ep-1'].seconds).toBe(1234);
  });

  it('signs out anyway when the upload before sign-out hangs', async () => {
    cloudHas({});
    CloudSyncService.start('user-1');
    await settle();
    putDocument.mockReturnValue(new Promise(() => undefined));
    settingsStore.getState().updateSetting('defaultSpeed', 1.5);

    let finished = false;
    CloudSyncService.uploadBeforeSignOut().then(() => {
      finished = true;
    });
    await settle();
    expect(finished).toBe(false);

    jest.advanceTimersByTime(SIGN_OUT_UPLOAD_TIMEOUT_MS);
    await settle();
    expect(finished).toBe(true);
  });

  it('still uploads a change made while an earlier upload was in flight', async () => {
    cloudHas({});
    CloudSyncService.start('user-1');
    await settle();
    putDocument.mockClear();

    // Hold the next upload open, and save a newer position meanwhile
    let finishUpload: (value: unknown) => void = () => undefined;
    putDocument.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishUpload = resolve;
        }),
    );
    playbackPositionStore.getState().setPosition('ep-1', 10);
    const first = CloudSyncService.flush(true);
    await settle();
    playbackPositionStore.getState().setPosition('ep-1', 20);
    finishUpload({ success: true, data: { status: 'saved' } });
    await first;

    // The 20 was never sent, so it must still count as a local change
    await CloudSyncService.flush(true);
    const uploads = putDocument.mock.calls.filter(([, c]) => c === 'positions');
    expect(uploads).toHaveLength(2);
    expect(uploads[1][2].data['ep-1'].seconds).toBe(20);
  });

  describe('leaving the app', () => {
    let onAppStateChange: (state: AppStateStatus) => void = () => undefined;

    beforeEach(() => {
      // React Native's jest setup already made this a mock, so it isn't
      // restored afterwards (that would leave it returning undefined)
      jest
        .spyOn(AppState, 'addEventListener')
        .mockImplementation((_event, handler) => {
          onAppStateChange = handler as (state: AppStateStatus) => void;
          return { remove: jest.fn() } as unknown as ReturnType<
            typeof AppState.addEventListener
          >;
        });
    });

    const positionUploads = () =>
      putDocument.mock.calls.filter(([, c]) => c === 'positions');

    it('uploads a spot saved as the app leaves, even with no upload waiting', async () => {
      cloudHas({});
      CloudSyncService.start('user-1');
      await settle();
      putDocument.mockClear();

      // Playback saves its spot on the same app-state event
      onAppStateChange('inactive');
      playbackPositionStore.getState().setPosition('ep-1', 845);
      jest.advanceTimersByTime(0);
      await settle();

      expect(positionUploads()).toHaveLength(1);
      expect(positionUploads()[0][2].data['ep-1'].seconds).toBe(845);
    });

    it("uploads once when iOS sends 'inactive' and then 'background'", async () => {
      cloudHas({});
      CloudSyncService.start('user-1');
      await settle();
      putDocument.mockClear();

      playbackPositionStore.getState().setPosition('ep-1', 846);
      onAppStateChange('inactive');
      onAppStateChange('background');
      jest.advanceTimersByTime(0);
      await settle();

      expect(positionUploads()).toHaveLength(1);
    });
  });

  it('stops listening for changes after sign-out', async () => {
    cloudHas({});
    CloudSyncService.start('user-1');
    await settle();
    CloudSyncService.stop();
    putDocument.mockClear();

    settingsStore.getState().updateSetting('defaultSpeed', 1.25);
    jest.advanceTimersByTime(SYNC_PUSH_DEBOUNCE_MS);
    await settle();

    expect(putDocument).not.toHaveBeenCalled();
  });
});
