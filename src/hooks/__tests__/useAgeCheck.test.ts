import { act, renderHook, waitFor } from '@testing-library/react-native';
import { checkAge } from '../../services/AgeCheckService';
import { useAgeCheck } from '../useAgeCheck';

jest.mock('../../services/AgeCheckService', () => ({
  checkAge: jest.fn(),
}));

const mockCheckAge = checkAge as jest.Mock;

describe('useAgeCheck', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should start as checking, then report the result', async () => {
    mockCheckAge.mockResolvedValue('allowed');
    const { result } = renderHook(() => useAgeCheck());

    expect(result.current.status).toBe('checking');
    await waitFor(() => expect(result.current.status).toBe('allowed'));
    expect(mockCheckAge).toHaveBeenCalledTimes(1);
  });

  it('should check again on retry', async () => {
    mockCheckAge.mockResolvedValueOnce('declined');
    mockCheckAge.mockResolvedValueOnce('allowed');
    const { result } = renderHook(() => useAgeCheck());
    await waitFor(() => expect(result.current.status).toBe('declined'));

    act(() => result.current.retry());

    await waitFor(() => expect(result.current.status).toBe('allowed'));
    expect(mockCheckAge).toHaveBeenCalledTimes(2);
  });
});
