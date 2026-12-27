import { Amplify } from 'aws-amplify';

let configured = false;

/**
 * Points Amplify's Auth library at K-Pod's Cognito user pool, the first time
 * it's called.
 *
 * Both values are printed by `pnpm cdk deploy` in backend/ and reach the app
 * through EXPO_PUBLIC_* environment variables (a local .env, or EAS
 * environment variables for store builds). Neither is a secret: a user pool
 * id and an app client id only say *where* to sign in, the same way a
 * website's login URL isn't secret. The app client has no client secret on
 * purpose, because anything shipped inside an app can be read out of it.
 *
 * Lazy on purpose, like Firebase was: importing AuthService (which every
 * screen does indirectly, through the services index) must not start Amplify.
 * With accounts switched off (see features.ts) a build has no Cognito values
 */
export function ensureAmplifyConfigured(): void {
  if (configured) return;
  Amplify.configure({
    Auth: {
      Cognito: {
        userPoolId: process.env.EXPO_PUBLIC_COGNITO_USER_POOL_ID ?? '',
        userPoolClientId: process.env.EXPO_PUBLIC_COGNITO_CLIENT_ID ?? '',
        loginWith: { email: true },
        signUpVerificationMethod: 'code',
      },
    },
  });
  configured = true;
}
