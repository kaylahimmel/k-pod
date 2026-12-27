import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import {
  CompositeScreenProps,
  NavigatorScreenParams,
} from '@react-navigation/native';
import { Episode, Podcast, DiscoveryPodcast } from '../models';

export type AuthStackParamList = {
  Login: undefined;
  SignUp: undefined;
  ForgotPassword: undefined;
  ConfirmSignUp: { email: string }; // The address the code was sent to
};

export type LibraryStackParamList = {
  Library: undefined;
  PodcastDetail: { podcastId: string };
  CompletedEpisodes: { podcastId: string };
  EpisodeDetail: { episodeId: string; podcastId: string };
  Discover: undefined;
};

export type DiscoverStackParamList = {
  Discover: undefined;
  PodcastPreview: { podcast: DiscoveryPodcast };
  EpisodeDetail: {
    episodeId: string;
    podcastId: string;
    episode: Episode;
    podcast: DiscoveryPodcast;
  };
};

export type QueueStackParamList = {
  Queue: undefined;
  EpisodeDetail: { episodeId: string; podcastId: string };
};

export type SettingsStackParamList = {
  Settings: undefined;
  NotificationSettings: undefined;
  PlayerControls: undefined;
  Legal: undefined;
  AppInfo: undefined;
  ListeningHistory: undefined;
  ChangePassword: undefined;
  DeleteAccount: undefined;
};

// Every Settings stack screen except Settings itself: the pages its rows open
export type SettingsSubPage = Exclude<keyof SettingsStackParamList, 'Settings'>;

export type BottomTabParamList = {
  LibraryTab: NavigatorScreenParams<LibraryStackParamList>;
  DiscoverTab: NavigatorScreenParams<DiscoverStackParamList>;
  QueueTab: NavigatorScreenParams<QueueStackParamList>;
  SettingsTab: NavigatorScreenParams<SettingsStackParamList>;
};

export type RootStackParamList = {
  Main: NavigatorScreenParams<BottomTabParamList>;
  FullPlayer: { episode: Episode; podcast: Podcast };
  AddPodcastModal: undefined;
};

export type LibraryScreenProps = CompositeScreenProps<
  NativeStackScreenProps<LibraryStackParamList, 'Library'>,
  CompositeScreenProps<
    BottomTabScreenProps<BottomTabParamList, 'LibraryTab'>,
    NativeStackScreenProps<RootStackParamList>
  >
>;

export type CompletedEpisodesScreenProps = CompositeScreenProps<
  NativeStackScreenProps<LibraryStackParamList, 'CompletedEpisodes'>,
  CompositeScreenProps<
    BottomTabScreenProps<BottomTabParamList, 'LibraryTab'>,
    NativeStackScreenProps<RootStackParamList>
  >
>;

export type PodcastDetailScreenProps = CompositeScreenProps<
  NativeStackScreenProps<LibraryStackParamList, 'PodcastDetail'>,
  CompositeScreenProps<
    BottomTabScreenProps<BottomTabParamList, 'LibraryTab'>,
    NativeStackScreenProps<RootStackParamList>
  >
>;

export type EpisodeDetailScreenProps = CompositeScreenProps<
  NativeStackScreenProps<LibraryStackParamList, 'EpisodeDetail'>,
  CompositeScreenProps<
    BottomTabScreenProps<BottomTabParamList, 'LibraryTab'>,
    NativeStackScreenProps<RootStackParamList>
  >
>;

export type DiscoverScreenProps = CompositeScreenProps<
  NativeStackScreenProps<DiscoverStackParamList, 'Discover'>,
  CompositeScreenProps<
    BottomTabScreenProps<BottomTabParamList, 'DiscoverTab'>,
    NativeStackScreenProps<RootStackParamList>
  >
>;

export type PodcastPreviewScreenProps = CompositeScreenProps<
  NativeStackScreenProps<DiscoverStackParamList, 'PodcastPreview'>,
  CompositeScreenProps<
    BottomTabScreenProps<BottomTabParamList, 'DiscoverTab'>,
    NativeStackScreenProps<RootStackParamList>
  >
>;

export type QueueScreenProps = CompositeScreenProps<
  NativeStackScreenProps<QueueStackParamList, 'Queue'>,
  CompositeScreenProps<
    BottomTabScreenProps<BottomTabParamList, 'QueueTab'>,
    NativeStackScreenProps<RootStackParamList>
  >
>;

export type ListeningHistoryScreenProps = CompositeScreenProps<
  NativeStackScreenProps<SettingsStackParamList, 'ListeningHistory'>,
  CompositeScreenProps<
    BottomTabScreenProps<BottomTabParamList, 'SettingsTab'>,
    NativeStackScreenProps<RootStackParamList>
  >
>;

export type ChangePasswordScreenProps = CompositeScreenProps<
  NativeStackScreenProps<SettingsStackParamList, 'ChangePassword'>,
  CompositeScreenProps<
    BottomTabScreenProps<BottomTabParamList, 'SettingsTab'>,
    NativeStackScreenProps<RootStackParamList>
  >
>;

export type DeleteAccountScreenProps = CompositeScreenProps<
  NativeStackScreenProps<SettingsStackParamList, 'DeleteAccount'>,
  CompositeScreenProps<
    BottomTabScreenProps<BottomTabParamList, 'SettingsTab'>,
    NativeStackScreenProps<RootStackParamList>
  >
>;

export type SettingsScreenProps = CompositeScreenProps<
  NativeStackScreenProps<SettingsStackParamList, 'Settings'>,
  CompositeScreenProps<
    BottomTabScreenProps<BottomTabParamList, 'SettingsTab'>,
    NativeStackScreenProps<RootStackParamList>
  >
>;

export type FullPlayerScreenProps = NativeStackScreenProps<
  RootStackParamList,
  'FullPlayer'
>;

export type AddPodcastModalScreenProps = NativeStackScreenProps<
  RootStackParamList,
  'AddPodcastModal'
>;

export type LoginScreenProps = NativeStackScreenProps<
  AuthStackParamList,
  'Login'
>;

export type SignUpScreenProps = NativeStackScreenProps<
  AuthStackParamList,
  'SignUp'
>;

export type ForgotPasswordScreenProps = NativeStackScreenProps<
  AuthStackParamList,
  'ForgotPassword'
>;

export type ConfirmSignUpScreenProps = NativeStackScreenProps<
  AuthStackParamList,
  'ConfirmSignUp'
>;

declare global {
  namespace ReactNavigation {
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    interface RootParamList extends RootStackParamList {}
  }
}
