// The only way this app reaches the outside world: our own API, same address.
// No keys live here. The session is an httpOnly cookie the page cannot read.
//
// Shapes come from the shared contract (src/contract, copied from the API):
// a request body is checked before it is sent, and a response is checked
// before the page uses it. A response that does not match means the web app
// and the API are out of step; it fails as 'unexpected_response' instead of
// showing half-wrong data.

import type { z } from 'zod';
import { fieldName } from '../contract';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    /** Which input was refused, for invalid_input. */
    public readonly field?: string,
  ) {
    super(code);
  }
}

/** Check a request body against its contract schema, the same way the API will. */
export function requestBody<S extends z.ZodType>(schema: S, value: z.input<S>): z.output<S> {
  const r = schema.safeParse(value);
  if (r.success) return r.data;
  throw new ApiError(400, 'invalid_input', fieldName(r.error.issues[0]?.path ?? []));
}

/** Called when a signed-in page gets 401 (the session ended). Set once in main.ts. */
let expiredHandler: (() => void) | null = null;
export function onSessionExpired(fn: () => void) {
  expiredHandler = fn;
}
// Paths where 401 is an ordinary answer (checking who is signed in, or signing in), not an ended session.
const NOT_EXPIRY = /^\/(me$|auth\/|health)/;

export function api<S extends z.ZodType>(
  path: string,
  init: { method?: string; body?: unknown },
  response: S,
): Promise<z.output<S>>;
export function api(path: string, init?: { method?: string; body?: unknown }): Promise<unknown>;
export async function api(
  path: string,
  init: { method?: string; body?: unknown } = {},
  response?: z.ZodType,
): Promise<unknown> {
  const method = init.method ?? 'GET';
  // The API refuses every write that is not JSON, even one with nothing to send (a DELETE).
  const body = init.body === undefined && method !== 'GET' ? {} : init.body;
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    // No answer at all: the connection dropped or the person is offline.
    throw new ApiError(0, 'network_error');
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string; field?: string };
  if (res.status === 401 && !NOT_EXPIRY.test(path)) expiredHandler?.();
  if (!res.ok) throw new ApiError(res.status, data.error ?? 'unknown_error', data.field);
  if (!response) return data;
  const r = response.safeParse(data);
  if (!r.success) {
    console.error('unexpected API response at', path, fieldName(r.error.issues[0]?.path ?? []));
    throw new ApiError(res.status, 'unexpected_response');
  }
  return r.data;
}
