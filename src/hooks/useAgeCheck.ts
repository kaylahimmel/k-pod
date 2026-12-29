import { useCallback, useEffect, useState } from 'react';
import { AgeCheckResult, checkAge } from '../services/AgeCheckService';

export type AgeCheckStatus = 'checking' | AgeCheckResult;

export interface UseAgeCheckReturn {
  status: AgeCheckStatus;
  /** Runs the check again, for example after the person declined sharing */
  retry: () => void;
}

/**
 * Runs the age check once when the app starts (see AgeCheckService). The
 * root navigator waits for it, so nobody reaches sign-up before it passes
 */
export const useAgeCheck = (): UseAgeCheckReturn => {
  const [status, setStatus] = useState<AgeCheckStatus>('checking');
  // Bumped by retry, which re-runs the effect below
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    checkAge().then((result) => {
      if (!cancelled) {
        setStatus(result);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setStatus('checking');
    setAttempt((count) => count + 1);
  }, []);

  return { status, retry };
};
