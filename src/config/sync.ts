import { ACCOUNTS_ENABLED } from './features';

/**
 * Base URL of the cloud sync API (API Gateway), printed as `SyncApiUrl` by
 * `pnpm cdk deploy` in backend/. No trailing slash.
 */
export const SYNC_API_URL = (
  process.env.EXPO_PUBLIC_SYNC_API_URL ?? ''
).replace(/\/+$/, '');

/**
 * Cloud sync needs both an account (someone to sync for) and an API to sync
 * to. Without the URL, for example in a local build that hasn't deployed the
 * backend yet, the app keeps working with on-phone storage only
 */
export const CLOUD_SYNC_ENABLED = ACCOUNTS_ENABLED && SYNC_API_URL.length > 0;
