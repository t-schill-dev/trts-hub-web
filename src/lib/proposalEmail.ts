// The proposal email draft. The portal never sends mail itself: the SEND button
// opens a prefilled compose window in the owner's own mailbox, so it goes out
// from her address and she attaches the proposal file by hand (a link cannot attach files).
import { site } from '../config/site';

export interface ProposalEmailInput {
  contactName: string | null;
  organizationName: string;
  /** Leave the name and business off after "Warmly,": the hub adds the chosen signature under the message instead. */
  noSignOff?: boolean;
}

/** Subject and plain-text body, with the contact's first name and organization filled in. */
export function proposalEmail(i: ProposalEmailInput): { subject: string; body: string } {
  const first = i.contactName?.trim().split(/\s+/)[0];
  const body = [
    `Hi ${first || 'there'},`,
    '',
    `Thank you for talking with me about ${i.organizationName}. As promised, my proposal is attached.`,
    '',
    'It covers what we discussed: the goals, how I would approach the learning design, the timeline and the investment. Please read it at your own pace.',
    '',
    `If you would like to go through it together or have questions, you can book a time here: ${site.projectCallUrl}`,
    '',
    'Warmly,',
    ...(i.noSignOff ? [] : [site.ownerName, site.brandName]),
  ].join('\n');
  return { subject: `Proposal for ${i.organizationName}`, body };
}

/** Gmail's compose window with to, subject and body filled in. */
export function gmailComposeUrl(to: string | null, subject: string, body: string): string {
  const q = new URLSearchParams({ view: 'cm', fs: '1', su: subject, body });
  if (to) q.set('to', to);
  return `https://mail.google.com/mail/?${q.toString()}`;
}

/** The same draft for whatever mail app the device uses. */
export function mailtoUrl(to: string | null, subject: string, body: string): string {
  return `mailto:${to ?? ''}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
