import { useCallback } from 'react';
import { useExternalLink } from '../../hooks';
import { MINIMUM_AGE } from '../../services/AgeCheckService';
import { PRIVACY_POLICY_URL } from '../LegalScreen/LegalViewModel';
import { AgeGateReason, AgeGateViewModelReturn } from './AgeGate.types';

const COPY: Record<AgeGateReason, { title: string; message: string }> = {
  underAge: {
    title: `K-Pod is for ages ${MINIMUM_AGE} and up`,
    message: `Apple says the person using this Apple Account is under ${MINIMUM_AGE}, so K-Pod can't be used on it.`,
  },
  declined: {
    title: 'Share your age range to continue',
    message:
      "The law where you live asks apps to check your age. K-Pod asks Apple for your age range only, never your birthday, and doesn't keep it.",
  },
};

/**
 * ViewModel hook for the screen shown when the age check doesn't pass
 * (see AgeCheckService). It replaces the whole app, so there's no navigation
 */
export const useAgeGateViewModel = (
  reason: AgeGateReason,
): AgeGateViewModelReturn => {
  const { openUrl } = useExternalLink();

  const handlePrivacyPolicyPress = useCallback(
    () => openUrl(PRIVACY_POLICY_URL),
    [openUrl],
  );

  return {
    ...COPY[reason],
    canRetry: reason === 'declined',
    handlePrivacyPolicyPress,
  };
};
