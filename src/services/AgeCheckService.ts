import { Platform } from 'react-native';
import {
  getRequiredRegulatoryFeaturesAsync,
  isEligibleForAgeFeaturesAsync,
  requestAgeRangeAsync,
} from 'expo-age-range';

/**
 * K-Pod's minimum age, from the Terms of Use and the Privacy Policy
 * (docs/terms.md, docs/privacy.md). Also the age COPPA protects
 */
export const MINIMUM_AGE = 13;

/** Where an adult starts, for the second age gate Apple can report */
const ADULT_AGE = 18;

/**
 * What the age check found:
 * - `allowed`: no check needed here, or the person is old enough
 * - `underAge`: Apple reported an age range below MINIMUM_AGE
 * - `declined`: the law requires the check here and the person chose not to
 *   share their age range, so the app can't confirm they're old enough
 */
export type AgeCheckResult = 'allowed' | 'underAge' | 'declined';

/**
 * How long to wait for iOS to say whether the check applies. The answer needs
 * no input from the person, so it's normally instant, but iOS can also never
 * answer at all (seen on simulators), and the app shows only a spinner until
 * the check finishes
 */
const REQUIREMENT_TIMEOUT_MS = 3000;

const USER_DECLINED_CODE = 'ERR_AGE_RANGE_USER_DECLINED';

/**
 * Asks iOS whether a law where this Apple Account lives requires apps to check
 * age (Texas since June 4, 2026; California and others from 2027). Apple keeps
 * the list of places, so the app never has to.
 *
 * iOS 26.4+ answers through getRequiredRegulatoryFeaturesAsync. iOS 26.2–26.3
 * answers through isEligibleForAgeFeaturesAsync. Older versions, and any
 * error, give "unknown", which is treated as "not required": Apple's age
 * check needs those newer versions anyway, and prompting everyone would ask
 * adults in places with no such law for their age
 */
const askIfAgeCheckRequired = async (): Promise<boolean> => {
  try {
    const features = await getRequiredRegulatoryFeaturesAsync();
    if (features) {
      return features.includes('declaredAgeRangeRequired');
    }
  } catch {
    // Fall through to the older question
  }
  try {
    return (await isEligibleForAgeFeaturesAsync()) === true;
  } catch {
    return false;
  }
};

/**
 * The question above with a time limit. No answer in time counts as unknown,
 * so it's treated as "not required", and the next launch asks again
 */
const isAgeCheckRequired = async (): Promise<boolean> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeLimit = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), REQUIREMENT_TIMEOUT_MS);
  });
  try {
    return await Promise.race([askIfAgeCheckRequired(), timeLimit]);
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Checks the person is old enough to use K-Pod, using Apple's Declared Age
 * Range (through expo-age-range). It never sees a birth date: Apple shares
 * only a range, such as "13 to 17", and asks the person (or the parent who
 * manages their Apple Account) first. The range is used here and nowhere
 * else: it isn't stored or sent anywhere.
 *
 * Android has no store release yet, so it always passes. Google Play's Age
 * Signals (the same package's Android half) is a follow-up for that release
 */
export const checkAge = async (): Promise<AgeCheckResult> => {
  if (Platform.OS !== 'ios') {
    return 'allowed';
  }
  if (!(await isAgeCheckRequired())) {
    return 'allowed';
  }

  try {
    // Two gates give three possible ranges: under 13, 13 to 17, 18 and over.
    // iOS remembers the answer, so later launches don't ask again.
    // No time limit here: this waits for a person to read Apple's prompt
    const { lowerBound, upperBound } = await requestAgeRangeAsync({
      threshold1: MINIMUM_AGE,
      threshold2: ADULT_AGE,
    });
    if (lowerBound !== null && lowerBound >= MINIMUM_AGE) {
      return 'allowed';
    }
    if (upperBound !== null && upperBound < MINIMUM_AGE) {
      return 'underAge';
    }
    return 'allowed';
  } catch (error) {
    if ((error as { code?: string } | null)?.code === USER_DECLINED_CODE) {
      return 'declined';
    }
    // The service itself failed (for example no Apple Account signed in on
    // the device). The person isn't at fault, so they aren't locked out
    return 'allowed';
  }
};

export const AgeCheckService = { checkAge };
