import { describe, expect, it } from 'vitest';
import { RELOAD_KEY, RELOAD_WINDOW_MS, isStaleFileError, shouldReloadForDeploy } from '../lib/staleTab';
import { router } from '../router';

function memoryStore() {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
}

describe('stale tab recovery', () => {
  it('reloads on the first stale-file error', () => {
    expect(shouldReloadForDeploy(memoryStore(), 1_000_000)).toBe(true);
  });

  it('does not loop: a second failure right after a reload is not reloaded again', () => {
    const store = memoryStore();
    expect(shouldReloadForDeploy(store, 1_000_000)).toBe(true);
    expect(shouldReloadForDeploy(store, 1_000_000 + 5_000)).toBe(false);
  });

  it('recovers again after a later deploy in the same tab', () => {
    const store = memoryStore();
    expect(shouldReloadForDeploy(store, 1_000_000)).toBe(true);
    expect(shouldReloadForDeploy(store, 1_000_000 + RELOAD_WINDOW_MS + 1)).toBe(true);
  });

  it('treats an old one-time flag value ("1") as expired', () => {
    const store = memoryStore();
    store.setItem(RELOAD_KEY, '1');
    expect(shouldReloadForDeploy(store, Date.now())).toBe(true);
  });

  it('still reloads when storage is blocked', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(shouldReloadForDeploy(blocked, 1)).toBe(true);
    expect(shouldReloadForDeploy(null, 1)).toBe(true);
  });

  it('recognises the browser messages for a missing page file', () => {
    expect(isStaleFileError(new TypeError('Failed to fetch dynamically imported module: /assets/Funnel-abc.js'))).toBe(true);
    expect(isStaleFileError(new TypeError('error loading dynamically imported module'))).toBe(true);
    expect(isStaleFileError(new Error('Network down'))).toBe(false);
  });
});

describe('staff tabs', () => {
  it('every staff page file loads (Funnel, contact record and the rest)', async () => {
    const routes = router.getRoutes().filter((r) => r.path.startsWith('/admin') && r.components?.default);
    expect(routes.length).toBeGreaterThan(10);
    for (const r of routes) {
      const load = r.components!.default as () => Promise<{ default: unknown }>;
      const mod = await load();
      expect(mod.default, r.path).toBeTruthy();
    }
  });
});
