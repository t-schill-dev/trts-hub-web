// Motion helpers for staff screens. One switch: the device's "reduce motion" setting.
import { onBeforeUnmount, onMounted, ref } from 'vue';

export const reducedMotion = (): boolean =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A reactive flag that follows the setting while the screen is open. */
export function useReducedMotion() {
  const reduced = ref(reducedMotion());
  let mq: MediaQueryList | null = null;
  const onChange = () => { reduced.value = reducedMotion(); };
  onMounted(() => {
    if (typeof window.matchMedia !== 'function') return;
    mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    mq.addEventListener?.('change', onChange);
    onChange();
  });
  onBeforeUnmount(() => mq?.removeEventListener?.('change', onChange));
  return reduced;
}

/**
 * Count from one number to another. With reduced motion (or a zero length) it jumps straight to the end.
 * Returns a cancel function; cancelling also jumps to the end, so a click never waits for it.
 */
export function countUp(from: number, to: number, onTick: (n: number) => void, ms = 600): () => void {
  if (reducedMotion() || ms <= 0 || from === to) { onTick(to); return () => {}; }
  let frame = 0;
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / ms);
    const eased = 1 - Math.pow(1 - t, 3);
    onTick(Math.round(from + (to - from) * eased));
    if (t < 1) frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  return () => { cancelAnimationFrame(frame); onTick(to); };
}
