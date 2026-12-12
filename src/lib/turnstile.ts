import { api } from './api';
import { healthResponse } from '../contract';

// The Cloudflare Turnstile check on the sign-in screen. The API (src/lib/signInCaptcha.ts) wants a token before it
// emails a code on uat and prod. It reports its site key in GET /health; no key (local, previews) means no widget.

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

interface TurnstileApi {
  render(
    el: HTMLElement,
    options: {
      sitekey: string;
      callback: (token: string) => void;
      'expired-callback': () => void;
      'error-callback': () => void;
    },
  ): string;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let siteKey: Promise<string | null> | null = null;
let script: Promise<TurnstileApi> | null = null;

/** The site key the API gave, or null when this address needs no check. */
export function turnstileSiteKey(): Promise<string | null> {
  siteKey ??= api('/health', {}, healthResponse)
    .then((h) => h.turnstileSiteKey ?? null)
    .catch(() => null);
  return siteKey;
}

function loadScript(): Promise<TurnstileApi> {
  script ??= new Promise<TurnstileApi>((resolve, reject) => {
    if (window.turnstile) return resolve(window.turnstile);
    const el = document.createElement('script');
    el.src = SCRIPT;
    el.async = true;
    el.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('turnstile_missing')));
    el.onerror = () => reject(new Error('turnstile_blocked'));
    document.head.appendChild(el);
  }).catch((e) => {
    script = null; // a later try may work (network back)
    throw e;
  });
  return script;
}

export interface TurnstileHandle {
  /** The current token, or '' until the visitor has passed the check (tokens work once). */
  token(): string;
  /** Ask for a new token after one was used. */
  reset(): void;
  remove(): void;
}

/** Shows the check inside `el`. Rejects when the script cannot load (blocked, offline). */
export async function mountTurnstile(el: HTMLElement, key: string): Promise<TurnstileHandle> {
  const api = await loadScript();
  let token = '';
  const id = api.render(el, {
    sitekey: key,
    callback: (t) => (token = t),
    'expired-callback': () => (token = ''),
    'error-callback': () => (token = ''),
  });
  return {
    token: () => token,
    reset() {
      token = '';
      api.reset(id);
    },
    remove: () => api.remove(id),
  };
}

/** Tests only: forget the cached key and script. */
export function forgetTurnstile() {
  siteKey = null;
  script = null;
}
