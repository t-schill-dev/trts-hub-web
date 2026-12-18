// The four kinds of step, named by what the client does (the setup form, the preview line and the client's own
// words all come from here). Under the hood a kind is a step type, and for a client action the link slot says
// whether it is signing, paying or booking.
import type { LinkSlot, StepType } from '../contract';

export type StepKind = 'info' | 'approval' | 'upload_request' | 'client_action';
export type ActionKind = 'sign' | 'pay' | 'book' | 'other';

export const KINDS: { key: StepKind; label: string; hint: string }[] = [
  { key: 'info', label: 'Information', hint: 'Nothing for the client to do. Add a link if they should look at something.' },
  { key: 'approval', label: 'Review and approve', hint: 'The client opens what you give them, then approves it or asks for changes.' },
  { key: 'upload_request', label: 'Send documents', hint: 'The client uploads what you list. The step closes by itself when the last one arrives.' },
  { key: 'client_action', label: 'Client action', hint: 'The client does something in another tool, such as signing or paying. You confirm it happened.' },
];

export const ACTIONS: { key: ActionKind; label: string; slot: LinkSlot | null; button: string; waiting: string }[] = [
  { key: 'sign', label: 'Sign', slot: 'agreement', button: 'Sign', waiting: 'Waiting for your signature' },
  { key: 'pay', label: 'Pay', slot: 'deposit_invoice', button: 'Pay the invoice', waiting: 'Waiting for your payment' },
  { key: 'book', label: 'Book a time', slot: 'kickoff', button: 'Book a time', waiting: 'Waiting for you to book' },
  { key: 'other', label: 'Other', slot: null, button: 'Open the link', waiting: 'Waiting for you' },
];

type Shape = { type: StepType; linkSlot?: LinkSlot | null };

export const kindOf = (s: Shape): StepKind =>
  s.type === 'info' ? 'info' : s.type === 'upload_request' ? 'upload_request' : s.type === 'external_link' ? 'client_action' : 'approval';
export const actionOf = (s: Shape): ActionKind => ACTIONS.find((a) => a.slot === (s.linkSlot ?? null))?.key ?? 'other';
export const actionInfo = (s: Shape) => ACTIONS.find((a) => a.key === actionOf(s))!;

/** The step fields to change when a kind is chosen. */
export function patchForKind(kind: StepKind, current: Shape): { type: StepType; linkSlot: LinkSlot | null; link?: null } {
  if (kind === 'client_action') return { type: 'external_link', linkSlot: current.type === 'external_link' ? current.linkSlot ?? null : null };
  if (kind === 'upload_request') return { type: 'upload_request', linkSlot: null, link: null };
  return { type: kind, linkSlot: null };
}

/** Does this kind carry a link the owner types in? */
export const takesLink = (kind: StepKind) => kind === 'info' || kind === 'approval' || kind === 'client_action';

/** One line: what the client will see and do, so both sides know what this step means. */
export function previewLine(s: Shape & { title: string; link?: string | null }): string {
  const t = s.title.trim() || 'this step';
  switch (kindOf(s)) {
    case 'info':
      return `The client reads "${t}"${s.link ? ' and can open your link' : ''}. Nothing to do. It shows as done.`;
    case 'approval':
      return `The client opens what you gave them, then clicks Approve or Request changes. The step closes when they approve.`;
    case 'upload_request':
      return `The client uploads each document you list. The step closes by itself when the last one arrives.`;
    default: {
      const a = actionInfo(s);
      return `The client sees "${t}" with a "${a.button}" button, and the status reads "${a.waiting}". You mark it done once it happened.`;
    }
  }
}
