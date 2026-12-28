// The links section of Add client and Start project: where each link is made, opened beside its field,
// and the kickoff call booking page filled in already.
import { site } from '../config/site';
import type { LinkSlot, SigningProvider } from './adminApi';

export function emptyLinks(): Record<LinkSlot, string> {
  return { agreement: '', deposit_invoice: '', kickoff: site.kickoffCallUrl };
}

export function makeLinkFor(slot: LinkSlot, provider: SigningProvider): { label: string; href: string } | null {
  if (slot === 'agreement')
    return provider === 'documenso' ? { label: 'Open Documenso', href: site.documensoUrl } : { label: 'Open PandaDoc', href: site.pandadocUrl };
  if (slot === 'deposit_invoice') return { label: 'Open Mercury', href: site.mercuryInvoicesUrl };
  return null;
}

export const LINK_HINT: Record<LinkSlot, string> = {
  agreement: 'Make the agreement there, then paste its signing link here.',
  deposit_invoice: 'Make the deposit invoice in Mercury, then paste its pay link here.',
  kickoff: 'Filled in with your kickoff call booking page. Change it if this client should book a different call.',
};
