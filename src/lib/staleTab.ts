// A tab that was open during a deploy asks for a page file that no longer exists, and the
// server answers with the app's HTML instead. Then the screen change fails. Reload the page
// to get the new files.
//
// The guard is a time window, not a one-time flag. A one-time flag stayed set for the life of
// the tab, so a second deploy could never recover that tab. A reload inside the window means
// the new files failed too, so we stop instead of looping.

export const RELOAD_KEY = 'trts-reloaded-for-deploy';
export const RELOAD_WINDOW_MS = 60_000;

type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** True when the page should reload now. Records the reload time when it says yes. */
export function shouldReloadForDeploy(store: Store | null, now: number): boolean {
  if (!store) return true;
  try {
    const last = Number(store.getItem(RELOAD_KEY));
    if (Number.isFinite(last) && last > 0 && now - last >= 0 && now - last < RELOAD_WINDOW_MS) return false;
    store.setItem(RELOAD_KEY, String(now));
  } catch {
    // Storage blocked: reload anyway, a loop is only possible if the new files fail too.
  }
  return true;
}

export function isStaleFileError(error: unknown): boolean {
  const text = error instanceof Error ? `${error.name} ${error.message}` : String(error);
  return /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS/i.test(
    text,
  );
}

function sessionStore(): Store | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function reloadForDeploy(): boolean {
  if (!shouldReloadForDeploy(sessionStore(), Date.now())) return false;
  window.location.reload();
  return true;
}
