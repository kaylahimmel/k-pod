import { Platform } from 'react-native';
import {
  getRequiredRegulatoryFeaturesAsync,
  isEligibleForAgeFeaturesAsync,
  requestAgeRangeAsync,
} from 'expo-age-range';
import { checkAge } from '../AgeCheckService';

jest.mock('expo-age-range', () => ({
  getRequiredRegulatoryFeaturesAsync: jest.fn(),
  isEligibleForAgeFeaturesAsync: jest.fn(),
  requestAgeRangeAsync: jest.fn(),
}));

const mockFeatures = getRequiredRegulatoryFeaturesAsync as jest.Mock;
const mockEligible = isEligibleForAgeFeaturesAsync as jest.Mock;
const mockRequest = requestAgeRangeAsync as jest.Mock;

const declinedError = Object.assign(new Error('declined'), {
  code: 'ERR_AGE_RANGE_USER_DECLINED',
});

describe('checkAge', () => {
  const originalOS = Platform.OS;

  beforeEach(() => {
    jest.clearAllMocks();
    Platform.OS = 'ios';
    // A Texas account on iOS 26.4 or later
    mockFeatures.mockResolvedValue(['declaredAgeRangeRequired']);
    mockEligible.mockResolvedValue(null);
    mockRequest.mockResolvedValue({ lowerBound: 18, upperBound: null });
  });

  afterAll(() => {
    Platform.OS = originalOS;
  });

  it('should skip the check on Android', async () => {
    Platform.OS = 'android';

    await expect(checkAge()).resolves.toBe('allowed');
    expect(mockRequest).not.toHaveBeenCalled();
  });

  it('should not ask for an age range where no law requires it', async () => {
    mockFeatures.mockResolvedValue([]);

    await expect(checkAge()).resolves.toBe('allowed');
    expect(mockRequest).not.toHaveBeenCalled();
  });

  it('should ask with gates at 13 and 18 where the law requires it', async () => {
    await expect(checkAge()).resolves.toBe('allowed');
    expect(mockRequest).toHaveBeenCalledWith({
      threshold1: 13,
      threshold2: 18,
    });
  });

  it('should let a 13 to 17 year old in', async () => {
    mockRequest.mockResolvedValue({ lowerBound: 13, upperBound: 17 });

    await expect(checkAge()).resolves.toBe('allowed');
  });

  it('should stop someone under 13', async () => {
    mockRequest.mockResolvedValue({ lowerBound: null, upperBound: 12 });

    await expect(checkAge()).resolves.toBe('underAge');
  });

  it('should report when the person declines to share', async () => {
    mockRequest.mockRejectedValue(declinedError);

    await expect(checkAge()).resolves.toBe('declined');
  });

  it('should not lock anyone out when the service itself fails', async () => {
    mockRequest.mockRejectedValue(
      Object.assign(new Error('unavailable'), {
        code: 'ERR_AGE_RANGE_NOT_AVAILABLE',
      }),
    );

    await expect(checkAge()).resolves.toBe('allowed');
  });

  it('should fall back to the older eligibility question before iOS 26.4', async () => {
    mockFeatures.mockResolvedValue(null);
    mockEligible.mockResolvedValue(true);

    await expect(checkAge()).resolves.toBe('allowed');
    expect(mockRequest).toHaveBeenCalled();
  });

  it('should treat an unknown answer as no law applying', async () => {
    mockFeatures.mockRejectedValue(new Error('failed'));
    mockEligible.mockResolvedValue(null);

    await expect(checkAge()).resolves.toBe('allowed');
    expect(mockRequest).not.toHaveBeenCalled();
  });
});
