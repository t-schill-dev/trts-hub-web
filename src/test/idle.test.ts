import { afterEach, describe, expect, it, vi } from 'vitest';
import { IDLE_MS, watchIdle } from '../lib/idle';

afterEach(() => vi.useRealTimers());

describe('idle sign-out', () => {
  it('fires after 30 minutes without use', () => {
    vi.useFakeTimers();
    const onIdle = vi.fn();
    const stop = watchIdle(onIdle);
    vi.advanceTimersByTime(IDLE_MS - 1);
    expect(onIdle).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onIdle).toHaveBeenCalledOnce();
    stop();
  });

  it('is pushed back by real use', () => {
    vi.useFakeTimers();
    const onIdle = vi.fn();
    const stop = watchIdle(onIdle);
    vi.advanceTimersByTime(IDLE_MS - 1000);
    window.dispatchEvent(new Event('keydown'));
    vi.advanceTimersByTime(IDLE_MS - 1000);
    expect(onIdle).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(onIdle).toHaveBeenCalledOnce();
    stop();
  });
});
