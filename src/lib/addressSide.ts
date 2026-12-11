// Two front doors on one app (owner decision, 5 December 2026): staff on `hub.`, clients on `portal.`.
// Each address shows only its own side. Any other address (workers.dev previews, local) shows both.

export type Side = 'staff' | 'client' | 'both';

/** Which side a hostname belongs to, by its first label. */
export function sideOfHost(hostname: string): Side {
  const h = hostname.toLowerCase();
  if (h.startsWith('hub.')) return 'staff';
  if (h.startsWith('portal.')) return 'client';
  return 'both';
}

/** The side of the address in the browser now. */
export function currentSide(): Side {
  return sideOfHost(window.location.hostname);
}

/** The sign-in address of one side, built from the address now (hub.x.com <-> portal.x.com). Null when this address is not one of the two. */
export function addressOfSide(side: 'staff' | 'client', loc: Pick<Location, 'protocol' | 'hostname' | 'port'> = window.location): string | null {
  if (sideOfHost(loc.hostname) === 'both') return null;
  const rest = loc.hostname.slice(loc.hostname.indexOf('.') + 1);
  const label = side === 'staff' ? 'hub' : 'portal';
  return `${loc.protocol}//${label}.${rest}${loc.port ? `:${loc.port}` : ''}`;
}
