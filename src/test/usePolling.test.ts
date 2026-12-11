// The client's open page re-checks for owner changes on a timer, but only while visible.
import { describe, expect, it, vi, afterEach } from 'vitest';
import { defineComponent, h } from 'vue';
import { mount } from '@vue/test-utils';
import { usePolling } from '../lib/usePolling';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function setHidden(hidden: boolean) {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
}

describe('usePolling', () => {
  it('refreshes on the interval while visible, and stops after unmount', () => {
    vi.useFakeTimers();
    setHidden(false);
    const refresh = vi.fn();
    const wrapper = mount(defineComponent({ setup() { usePolling(refresh, 1000); return () => h('div'); } }));
    vi.advanceTimersByTime(3000);
    expect(refresh).toHaveBeenCalledTimes(3);
    wrapper.unmount();
    vi.advanceTimersByTime(3000);
    expect(refresh).toHaveBeenCalledTimes(3);
  });

  it('skips ticks while hidden and refreshes once when the tab is shown again', () => {
    vi.useFakeTimers();
    setHidden(true);
    const refresh = vi.fn();
    const wrapper = mount(defineComponent({ setup() { usePolling(refresh, 1000); return () => h('div'); } }));
    vi.advanceTimersByTime(2000);
    expect(refresh).not.toHaveBeenCalled();
    setHidden(false);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(refresh).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });
});
