// Two front doors on one app (owner decision, 5 December 2026): staff on `hub.`, clients on `portal.`.
// Each address shows only its own side. Any other address (workers.dev previews, local) shows both.

export type Side = 'staff' | 'client' | 'both';

/** The first label of a hostname split into the side word and an optional environment suffix: hub, hub-qa, portal, portal-qa. */
function labelParts(hostname: string): { word: 'hub' | 'portal'; suffix: string } | null {
  const m = /^(hub|portal)(-qa)?\./.exec(hostname.toLowerCase());
  return m ? { word: m[1] as 'hub' | 'portal', suffix: m[2] ?? '' } : null;
}

/** Which side a hostname belongs to, by its first label (hub. and hub-qa. are staff, portal. and portal-qa. are clients). */
export function sideOfHost(hostname: string): Side {
  const parts = labelParts(hostname);
  if (!parts) return 'both';
  return parts.word === 'hub' ? 'staff' : 'client';
}

/** The name in the browser tab: clients see "Client portal", staff (and any other address) "TRTS Hub". */
export function tabTitleFor(side: Side): string {
  return side === 'client' ? 'Client portal' : 'TRTS Hub';
}

/** The side of the address in the browser now. */
export function currentSide(): Side {
  return sideOfHost(window.location.hostname);
}

/** The sign-in address of one side, built from the address now (hub.x.com <-> portal.x.com, hub-qa.x.com <-> portal-qa.x.com). Null when this address is not one of the two. */
export function addressOfSide(side: 'staff' | 'client', loc: Pick<Location, 'protocol' | 'hostname' | 'port'> = window.location): string | null {
  const parts = labelParts(loc.hostname);
  if (!parts) return null;
  const rest = loc.hostname.slice(loc.hostname.indexOf('.') + 1);
  const label = side === 'staff' ? 'hub' : 'portal';
  return `${loc.protocol}//${label}${parts.suffix}.${rest}${loc.port ? `:${loc.port}` : ''}`;
}
