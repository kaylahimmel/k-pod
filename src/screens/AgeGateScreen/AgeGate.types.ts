export type AgeGateReason = 'underAge' | 'declined';

export interface AgeGateViewProps {
  reason: AgeGateReason;
  /** Asks for the age range again. Only offered when the person declined */
  onRetry: () => void;
}

export interface AgeGateViewModelReturn {
  title: string;
  message: string;
  /** Whether to show the "Share Age Range" button */
  canRetry: boolean;
  handlePrivacyPolicyPress: () => void;
}
