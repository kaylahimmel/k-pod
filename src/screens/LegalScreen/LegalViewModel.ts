import { useCallback } from 'react';
import { useExternalLink } from '../../hooks';
import { LegalViewModelReturn } from './Legal.types';

// Served by GitHub Pages from the repo's docs/ folder. The App Store listing
// links the same privacy page, so change both together if the pages move
const LEGAL_SITE_URL = 'https://kaylahimmel.github.io/k-pod';
export const PRIVACY_POLICY_URL = `${LEGAL_SITE_URL}/privacy/`;
export const TERMS_OF_SERVICE_URL = `${LEGAL_SITE_URL}/terms/`;

/**
 * ViewModel hook for the Legal screen (opened from Settings -> Legal).
 * Each row opens its page in the device browser through useExternalLink,
 * which shows an Alert if the page can't open
 */
export const useLegalViewModel = (): LegalViewModelReturn => {
  const { openUrl } = useExternalLink();

  const handlePrivacyPolicyPress = useCallback(
    () => openUrl(PRIVACY_POLICY_URL),
    [openUrl],
  );

  const handleTermsOfServicePress = useCallback(
    () => openUrl(TERMS_OF_SERVICE_URL),
    [openUrl],
  );

  return { handlePrivacyPolicyPress, handleTermsOfServicePress };
};
