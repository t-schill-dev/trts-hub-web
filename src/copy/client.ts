// Every word the client screens show, in one place (plain language, calm,
// never urgent). Names come from .env through site, never from here.
import { site } from '../config/site';
import type { ClientStep, StepState } from '../contract';
import type { LinkSlot, SigningProvider } from '../contract';

const owner = site.ownerFirstName;

export const PROVIDER_NAME: Record<SigningProvider, string> = {
  pandadoc: 'PandaDoc',
  documenso: 'Documenso',
};

/** Status words (DESIGN.md: Colors, Status pairs). Colour is never the only signal. */
export function stateWord(step: Pick<ClientStep, 'state' | 'lockedBySlot'> & { type?: ClientStep['type']; linkSlot?: LinkSlot | null; changesRequested?: boolean }): string {
  // Say what the client is expected to do, in the words of the step.
  if (step.state === 'not_started') {
    if (step.type === 'approval' || step.type === 'acknowledge') return 'Needs your approval';
    if (step.type === 'external_link') {
      if (step.linkSlot === 'agreement') return 'Waiting for your signature';
      if (step.linkSlot === 'deposit_invoice') return 'Waiting for your payment';
      if (step.linkSlot === 'kickoff') return 'Waiting for you to book';
    }
  }
  if (step.state === 'waiting_on_owner' && step.changesRequested) return 'Changes requested';
  const words: Record<StepState, string> = {
    not_started: 'Not started',
    waiting_on_owner: `Waiting on ${owner}`,
    in_progress: 'In progress',
    locked: step.lockedBySlot === 'deposit_invoice' ? 'Can start after your deposit' : 'Cannot start yet',
    done: 'Done',
    skipped: 'Not needed',
  };
  return words[step.state];
}

/** The tone of a status tag, named after its token pair: done, waiting (on you), working (owner), later. */
export function stateTone(state: StepState): 'done' | 'waiting' | 'working' | 'later' {
  // Skipped is set aside, not finished: grey, never the green of done or paid.
  if (state === 'done') return 'done';
  if (state === 'skipped') return 'later';
  if (state === 'waiting_on_owner') return 'working';
  if (state === 'locked') return 'later';
  return 'waiting';
}

/** Where an external step happens, for the "Opens outside the portal" note. */
export function whereItHappens(step: { linkSlot?: LinkSlot | null; signingProvider: SigningProvider | null }): string {
  if (step.signingProvider) return `Opens in ${PROVIDER_NAME[step.signingProvider]}, outside the portal`;
  if (step.linkSlot === 'deposit_invoice') return 'Opens the invoice page, outside the portal';
  if (step.linkSlot === 'kickoff') return 'Opens the booking calendar, outside the portal';
  return 'Opens outside the portal';
}

/** The button on an external step: a specific verb, never "Go". */
export function linkButton(step: { linkSlot?: LinkSlot | null; signingProvider: SigningProvider | null; title: string }): string {
  if (step.linkSlot === 'agreement') {
    return step.signingProvider ? `Open the agreement in ${PROVIDER_NAME[step.signingProvider]}` : 'Open the agreement';
  }
  if (step.linkSlot === 'deposit_invoice') return 'Open the invoice';
  if (step.linkSlot === 'kickoff') return 'Book your kickoff';
  return `Open: ${step.title}`;
}

/** What the owner is doing on a step that waits on them, in the owner's words
 *  ("Checking your agreement"), so a client task title never sits under
 *  "<owner> is working on it". Falls back to the title when the step type is unknown. */
export function ownerDoing(step: { title: string; type?: ClientStep['type']; linkSlot?: LinkSlot | null }): string {
  if (step.linkSlot === 'agreement') return 'Checking your agreement';
  if (step.linkSlot === 'deposit_invoice') return 'Confirming your deposit payment';
  if (step.linkSlot === 'kickoff') return 'Checking your kickoff booking';
  if (step.type === 'upload_request') return 'Marking your documents Received as they arrive';
  if (step.type === 'approval' || step.type === 'acknowledge') return 'Making the changes you asked for';
  if (step.type === 'info') return `Reviewing “${step.title}”`;
  return step.title;
}

export const PHASES = [
  { key: 'onboarding', label: 'Onboarding' },
  { key: 'project', label: 'Project' },
  { key: 'closed', label: 'Wrap-up' },
] as const;

/** Getting started groups (DESIGN.md: Components). */
export const GROUPS = {
  portal: 'Get to know your portal',
  official: 'Make it official',
  ready: 'Get ready to start',
} as const;
export type GroupKey = keyof typeof GROUPS;
export function groupOf(step: Pick<ClientStep, 'type' | 'linkSlot'>): GroupKey {
  if (step.type === 'info') return 'portal';
  if (step.linkSlot === 'agreement' || step.linkSlot === 'deposit_invoice') return 'official';
  return 'ready';
}

export const copy = {
  owner,
  nothingNeeded: `Nothing needs you right now. ${owner} is working on the next part, and it will show up here when it is ready.`,
  setUp: 'Your project space is being set up. There is nothing you need to do yet.',
  allSet: `You're all set. ${owner} will move your project to the next phase.`,
  ownerWorking: `${owner} is working on it`,
  linkComing: `${owner} will add the link here.`,
  itemsComing: `You can upload your documents at any time. ${owner} can add a list of what is needed, and each item shows Received once it is here.`,
  uploadAnytime: 'Upload any document here, or on the Files page, at any time.',
  sendItems: (email: string) =>
    `Upload each item here. If you prefer, email it to ${email} and ${owner} marks it Received.`,
  approverOnly: 'This step is for your named approver.',
  approverNext: 'This step is for your named approver. It is here so you can see where things stand. Nothing needs you for it.',
  waitingOnApprover: 'Waiting on your approver',
  nothingElse: 'Only your next step, shown above.',
  stepsBelow: (n: number) => (n === 1 ? 'You have one step waiting. It is listed under Where things stand.' : `You have ${n} steps waiting. They are listed under Where things stand.`),
  wrappedUp: `Your project is wrapped up. Thank you for working with ${owner}. You can still reach ${owner} with the contact details here.`,
  loadProblem: 'We could not load your project just now. Nothing you did caused this.',
  changesSent: (o: string) => `You asked for changes. ${o} will update it and send it to you again.`,
  newTab: '(opens in a new tab)',
} as const;

/** "Good morning" in the portal's time zone. */
export function greeting(now: Date, name: string | undefined): string {
  const hour = Number(new Intl.DateTimeFormat('en-US', { timeZone: site.timeZone, hour: 'numeric', hourCycle: 'h23' }).format(now));
  const part = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  return name?.trim() ? `${part}, ${name.trim()}.` : `${part}.`;
}

/** "Coming soon" pages: what each later area will hold. */
export const COMING_SOON: Record<string, { title: string; text: string }> = {
  project: { title: 'Your project', text: 'This is where your modules, reviews and sign-offs will be, in order.' },
  messages: { title: 'Messages', text: `This is where you and ${owner} will talk about the project in one conversation.` },
  files: { title: 'Files', text: `This is where your files, files from ${owner} and your signed documents will be.` },
  invoices: { title: 'Invoices', text: 'This is where each invoice and its status will be listed.' },
  updates: { title: 'Updates', text: 'This is where you will see what changed since your last visit.' },
};

/** Rounds are only counted: "Round 3". Whether more than the usual two is charged for is the owner's call, not shown to the client. */
export const roundLabel = (r: { roundNo: number }) => `Round ${r.roundNo}`;

/** "Your project": what each deliverable state says, in words (status is never colour alone). */
export const DELIVERABLE_STATE = {
  approved: { label: 'Done', tag: 'tag-done' },
  locked: { label: 'Starts after approval', tag: 'tag-later' },
  waiting_owner: { label: 'is working on it', tag: 'tag-working', named: true },
  in_review: { label: 'Waiting on you', tag: 'tag-waiting' },
} as const;

/** Requirement statuses in words (never colour alone). Wording stays calm: nothing is "rejected". */
export const REQUIREMENT_STATUS: Record<'new' | 'small' | 'in_scope' | 'change_request' | 'done', { word: string; tone: 'done' | 'waiting' | 'working' | 'later'; help: string }> = {
  new: { word: 'New', tone: 'later', help: `${site.ownerFirstName} will read this soon.` },
  small: { word: 'Small', tone: 'working', help: 'A small change that is part of the work.' },
  in_scope: { word: 'In scope', tone: 'working', help: 'Already part of what was agreed.' },
  change_request: { word: 'Change request', tone: 'waiting', help: 'Needs your approver to approve it before the work starts.' },
  done: { word: 'Done', tone: 'done', help: 'Finished.' },
};
