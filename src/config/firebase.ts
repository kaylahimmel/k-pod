import { initializeApp } from 'firebase/app';
import { Auth, initializeAuth, getReactNativePersistence } from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

let authInstance: Auth | null = null;

/**
 * Returns the Firebase Auth instance, starting Firebase on the first call.
 *
 * Lazy on purpose: importing this file (which every screen does indirectly,
 * through the services index) must not start Firebase. With accounts
 * switched off (see features.ts) a build has no Firebase keys, and
 * initializeAuth throws auth/invalid-api-key without them
 */
export function getFirebaseAuth(): Auth {
  if (!authInstance) {
    const app = initializeApp(firebaseConfig);
    authInstance = initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  }
  return authInstance;
}
