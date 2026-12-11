// Cloudflare Turnstile, the bot check on the sign-in screen. The page asks the API for the (public) site key on
// GET /api/health; no key means no check (your own computer).
import { api } from './api';
import { healthResponse } from '../contract';

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

export interface TurnstileApi {
  render(el: HTMLElement, options: Record<string, unknown>): string;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let site: Promise<string | null> | null = null;
/** The site key of the sign-in widget, or null when the check is off or the API cannot say. */
export function signInSiteKey(): Promise<string | null> {
  site ??= api('/health', {}, healthResponse)
    .then((h) => h.turnstileSiteKey || null)
    .catch(() => null);
  return site;
}
/** Tests only. */
export function forgetSiteKey() {
  site = null;
}

let loading: Promise<TurnstileApi> | null = null;
/** Load Cloudflare's script once. Rejects if it cannot load (blocked network, ad blocker). */
export function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise<TurnstileApi>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SCRIPT;
    s.async = true;
    s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('turnstile missing')));
    s.onerror = () => {
      loading = null;
      reject(new Error('turnstile blocked'));
    };
    document.head.appendChild(s);
  });
  return loading;
}
