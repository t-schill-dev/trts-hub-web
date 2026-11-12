// Signs the person out after 30 minutes without real use (clicks, keys, touch).
// Background checks do not count. The API also slides its cookie on real use.

export const IDLE_MS = 30 * 60 * 1000;
const EVENTS = ['pointerdown', 'keydown', 'touchstart', 'scroll'] as const;

export function watchIdle(onIdle: () => void, idleMs = IDLE_MS) {
  let timer: ReturnType<typeof setTimeout>;
  const reset = () => {
    clearTimeout(timer);
    timer = setTimeout(onIdle, idleMs);
  };
  EVENTS.forEach((e) => window.addEventListener(e, reset, { passive: true }));
  reset();
  return () => {
    clearTimeout(timer);
    EVENTS.forEach((e) => window.removeEventListener(e, reset));
  };
}
