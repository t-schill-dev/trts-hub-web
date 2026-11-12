// The only way this app reaches the outside world: our own API, same address.
// No keys live here. The session is an httpOnly cookie the page cannot read.

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    /** Which input the API refused, for invalid_input. */
    public readonly field?: string,
  ) {
    super(code);
  }
}

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: init.method ?? 'GET',
    credentials: 'same-origin',
    headers: init.body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string; field?: string };
  if (!res.ok) throw new ApiError(res.status, data.error ?? 'unknown_error', data.field);
  return data as T;
}
