import { logoutDevice, settle } from './push';

function subscription(unsubscribe: () => Promise<boolean>): PushSubscription {
  return {
    endpoint: 'https://push.example.test/this-device',
    unsubscribe,
  } as unknown as PushSubscription;
}

describe('logoutDevice (E-137)', () => {
  it('names the endpoint of this device and unsubscribes it', async () => {
    const unsubscribe = vi.fn().mockResolvedValue(true);
    const logout = vi.fn().mockResolvedValue(undefined);
    await logoutDevice(logout, async () => subscription(unsubscribe));
    expect(logout).toHaveBeenCalledWith('https://push.example.test/this-device');
    expect(unsubscribe).toHaveBeenCalled();
  });

  it('logs out without an endpoint when the device has no push', async () => {
    const logout = vi.fn().mockResolvedValue(undefined);
    await logoutDevice(logout, async () => null);
    expect(logout).toHaveBeenCalledWith(null);
  });

  it('still logs out when the browser cannot tell the subscription', async () => {
    const logout = vi.fn().mockResolvedValue(undefined);
    await logoutDevice(logout, () => Promise.reject(new DOMException('no', 'InvalidStateError')));
    expect(logout).toHaveBeenCalledWith(null);
    await logoutDevice(logout, () => {
      throw new Error('sync failure');
    });
    expect(logout).toHaveBeenCalledTimes(2);
  });

  it('never waits longer than the limit for a hanging browser', async () => {
    vi.useFakeTimers();
    try {
      const logout = vi.fn().mockResolvedValue(undefined);
      const never = new Promise<never>(() => undefined);
      const done = logoutDevice(logout, () => never, 3000);
      await vi.advanceTimersByTimeAsync(3000);
      expect(logout).toHaveBeenCalledWith(null);
      const hangingUnsubscribe = logoutDevice(logout, async () => subscription(() => never), 3000);
      await vi.advanceTimersByTimeAsync(3000);
      await expect(Promise.all([done, hangingUnsubscribe])).resolves.toBeDefined();
    } finally {
      vi.useRealTimers();
    }
  });

  it('a failing unsubscribe does not fail the logout', async () => {
    const logout = vi.fn().mockResolvedValue(undefined);
    await expect(
      logoutDevice(logout, async () =>
        subscription(() => Promise.reject(new Error('push service'))),
      ),
    ).resolves.toBeUndefined();
    expect(logout).toHaveBeenCalledWith('https://push.example.test/this-device');
  });

  it('unsubscribes also when the logout request fails, and reports the failure', async () => {
    const unsubscribe = vi.fn().mockResolvedValue(true);
    const logout = vi.fn().mockRejectedValue(new Error('offline'));
    await expect(logoutDevice(logout, async () => subscription(unsubscribe))).rejects.toThrow(
      'offline',
    );
    expect(unsubscribe).toHaveBeenCalled();
  });
});

describe('settle', () => {
  it('gives the value, or the fallback on an error', async () => {
    await expect(settle(Promise.resolve(1), 100, 0)).resolves.toBe(1);
    await expect(settle(Promise.reject(new Error('x')), 100, 0)).resolves.toBe(0);
  });
});
