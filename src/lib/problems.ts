// What a client is told when something goes wrong, in one place.
// Two kinds of trouble:
//  - the client can fix it (a wrong code, a typo, a dropped connection, an expired link):
//    say what to do next, and nothing else;
//  - only we can fix it (the server failed, a save was not kept, storage is down, the app and
//    the server are out of step): say so calmly and show the support address.
import { ApiError } from './api';
import { site } from '../config/site';

/** Codes that mean "this is on our side", whatever the status. */
const OUR_SIDE = new Set([
  'unexpected_response',
  'unknown_error',
  'storage_unavailable',
  'upload_start_failed',
  'upload_check_failed',
  'upload_refused',
  'upload_failed',
]);

/** True when the person cannot fix this themselves and we need to look at it. */
export function needsSupport(e: unknown): boolean {
  if (!(e instanceof ApiError)) return false;
  return e.status >= 500 || OUR_SIDE.has(e.code);
}

export const OFFLINE_TEXT = 'We could not reach the portal. Please check your internet connection and try again.';

export interface Problem {
  text: string;
  /** Show the support note under the text. */
  help: boolean;
}

/**
 * The words for a failed request. `known` maps API codes to their own wording; otherwise
 * `fallback` is used. A dropped connection always gets the connection wording and no support note.
 */
export function describe(e: unknown, fallback: string, known: Record<string, string> = {}): Problem {
  if (e instanceof ApiError) {
    if (e.code === 'network_error' || e.code === 'upload_connection_lost') {
      return { text: known[e.code] ?? OFFLINE_TEXT, help: false };
    }
    const help = needsSupport(e);
    if (help) noteFailure(e);
    return { text: known[e.code] ?? fallback, help };
  }
  return { text: fallback, help: false };
}

/** The details of the latest failure that needs support, for the email the client can send. No personal data. */
let last: { code: string; status: number; at: string } | null = null;
export function noteFailure(e: unknown) {
  if (e instanceof ApiError) last = { code: e.code, status: e.status, at: new Date().toISOString() };
}

/** The details sent with a report: what was shown, where, which error, when. No cookie, no sign-in detail. */
export function reportDetails(shown: string) {
  return {
    message: shown.trim().slice(0, 300) || 'A problem was shown',
    page: (typeof location === 'undefined' ? '' : location.pathname).slice(0, 200),
    code: (last?.code ?? '').slice(0, 80),
    status: last?.status ?? 0,
    at: last?.at ?? new Date().toISOString(),
    browser: (typeof navigator === 'undefined' ? '' : navigator.userAgent).slice(0, 300),
  };
}

/** A prefilled email (the fallback when sending the report from the page fails): the person adds a few words about what they were doing, then sends it from their own mail app. */
export function supportMailto(shown = ''): string {
  const lines = [
    'Hello,',
    '',
    'Something went wrong in the portal.',
    '',
    'What I was doing (a few words help us a lot):',
    '',
    '',
    '---- Details for support (please leave these in) ----',
    shown ? `Message shown: ${shown}` : '',
    `Page: ${typeof location === 'undefined' ? '' : location.pathname}`,
    `Time: ${last?.at ?? new Date().toISOString()}`,
    last ? `Error: ${last.code} (${last.status || 'no answer'})` : '',
    `Browser: ${typeof navigator === 'undefined' ? '' : navigator.userAgent}`,
  ].filter((l, i, a) => l !== '' || a[i - 1] !== '' || i === 0);
  // The subject names the problem: the first line of what was shown, and the error code when there is one.
  const short = shown.length > 70 ? `${shown.slice(0, 67).trimEnd()}...` : shown;
  const subject = ['Portal problem', short, last ? `(${last.code})` : ''].filter(Boolean).join(': ').replace(': (', ' (');
  return `mailto:${site.supportEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`;
}
