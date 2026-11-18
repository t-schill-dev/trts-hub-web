// Quietly re-runs a refresh while the page is open and visible, so a change
// made by the owner (a step, a comment) appears without a manual reload.
// Pauses while the tab is hidden and runs once when the tab becomes visible again.
import { onMounted, onUnmounted } from 'vue';

export const POLL_MS = 45_000;

export function usePolling(refresh: () => Promise<unknown> | unknown, ms = POLL_MS) {
  let timer: ReturnType<typeof setInterval> | undefined;

  const tick = () => {
    if (document.hidden) return;
    void Promise.resolve(refresh()).catch(() => {
      // A missed refresh is fine; the next tick tries again.
    });
  };
  const onVisible = () => {
    if (!document.hidden) tick();
  };

  onMounted(() => {
    timer = setInterval(tick, ms);
    document.addEventListener('visibilitychange', onVisible);
  });
  onUnmounted(() => {
    if (timer) clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisible);
  });
}
