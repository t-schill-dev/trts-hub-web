// Sample data for the relationship-management preview. Nothing here is real:
// every organization is described by type and marked "(sample)", and the
// preview screens never call the API (DESIGN.md, PRODUCT.md: Brand Commitments).

import { site } from '../config/site';

export const OWNER = site.ownerFirstName ?? 'Owner';

export type Tone = 'overdue' | 'today' | 'soon';
export type Lifecycle = 'Lead' | 'Client' | 'Past client';

export const toneOf = (due: string): Tone =>
  /overdue/i.test(due) ? 'overdue' : /today|new today|call/i.test(due) ? 'today' : 'soon';

export const followUps = [
  { task: 'Send proposal draft', org: 'County health department (sample)', stage: 'In conversation', due: 'Overdue 1 day' },
  { task: 'Check in after intro call', org: 'Workforce program (sample)', stage: 'Contacted', due: 'Today' },
  { task: 'Ask about budget timing', org: 'Victim services nonprofit (sample)', stage: 'Proposal sent', due: 'Today' },
  { task: 'Share accessibility audit example', org: 'School district (sample)', stage: 'Nurture', due: 'Thu' },
];

export const stages = ['To contact', 'Contacted', 'Meeting scheduled', 'In conversation', 'Proposal sent', 'Won'] as const;

export const board: { stage: (typeof stages)[number]; cards: { org: string; person: string; source: string; due: string }[] }[] = [
  { stage: 'To contact', cards: [
    { org: 'State housing services agency', person: 'Casey M.', source: 'Website form', due: 'New today' },
    { org: 'Reentry program', person: 'Riley T.', source: 'Referral', due: 'Fri' },
    { org: 'Camp association chapter', person: 'Sam K.', source: 'Event', due: 'Next week' },
  ] },
  { stage: 'Contacted', cards: [
    { org: 'Workforce program', person: 'Morgan L.', source: 'LinkedIn', due: 'Today' },
    { org: 'After-school network', person: 'Avery D.', source: 'Website form', due: 'Thu' },
  ] },
  { stage: 'Meeting scheduled', cards: [{ org: 'Youth camp nonprofit', person: 'Jordan P.', source: 'Cal.com', due: 'Call 2:00 pm' }] },
  { stage: 'In conversation', cards: [
    { org: 'County health department', person: 'Taylor B.', source: 'Referral', due: 'Overdue' },
    { org: 'Hospital L&D team', person: 'Quinn H.', source: 'LinkedIn', due: 'Mon' },
  ] },
  { stage: 'Proposal sent', cards: [{ org: 'Victim services nonprofit', person: 'Drew S.', source: 'Website form', due: 'Today' }] },
  { stage: 'Won', cards: [] },
];

export interface ContactRow {
  org: string; tags: string[]; person: string; lifecycle: Lifecycle; stage: string; source: string; due: string; last: string;
}
export const contacts: ContactRow[] = [
  { org: 'Youth camp nonprofit', tags: ['Youth-serving'], person: 'Jordan P.', lifecycle: 'Lead', stage: 'Meeting scheduled', source: 'Cal.com', due: 'Thu', last: 'Call booked, today' },
  { org: 'State housing services agency', tags: ['Government'], person: 'Casey M.', lifecycle: 'Lead', stage: 'To contact', source: 'Website form', due: 'Today', last: 'Form message, 8:12 am' },
  { org: 'County health department', tags: ['Healthcare', 'Government'], person: 'Taylor B.', lifecycle: 'Lead', stage: 'In conversation', source: 'Referral', due: 'Overdue 1 day', last: 'Note, 20 Nov' },
  { org: 'Victim services nonprofit', tags: ['Accessibility'], person: 'Drew S.', lifecycle: 'Lead', stage: 'Proposal sent', source: 'Website form', due: 'Today', last: 'Proposal sent, 19 Nov' },
  { org: 'Workforce program', tags: ['Government'], person: 'Morgan L.', lifecycle: 'Lead', stage: 'Contacted', source: 'LinkedIn post', due: 'Today', last: 'Email logged, 21 Nov' },
  { org: 'Behavioral health clinic', tags: ['Healthcare'], person: 'Robin A.', lifecycle: 'Client', stage: 'Project: Module 2 review', source: 'Referral', due: 'Mon', last: 'Deliverable posted, 22 Nov' },
  { org: 'After-school network', tags: ['Youth-serving'], person: 'Avery D.', lifecycle: 'Lead', stage: 'Contacted', source: 'Newsletter', due: 'Thu', last: 'Newsletter click, 18 Nov' },
  { org: 'School district', tags: ['Youth-serving', 'Accessibility'], person: 'Kai N.', lifecycle: 'Lead', stage: 'Nurture', source: 'Event', due: 'Next month', last: 'Note, 2 Nov' },
  { org: 'Regional food bank', tags: ['Nonprofit'], person: 'Jesse V.', lifecycle: 'Past client', stage: 'Project closed', source: 'Referral', due: 'None set', last: 'Project closed, Aug' },
];

export const timeline = [
  { title: 'Call booked: Intro call, 30 min', meta: 'Cal.com · Today 2:00 pm · added automatically' },
  { title: 'Stage: Contacted → Meeting scheduled', meta: 'Automatic, from the booking · 20 Nov' },
  { title: 'Note: referred by a past client', meta: `${OWNER} · 18 Nov` },
  { title: 'Website message received', meta: 'Contact form · 17 Nov · "Looking for help with our counselor training…"' },
  { title: 'Lead created', meta: 'From website form · 17 Nov' },
];

export const comments = [
  { who: 'Assistant', when: 'yesterday', text: "Their camp season starts in June, so they'd want the course live by May." },
  { who: OWNER, when: '9:15 am', text: "Thanks. I'll ask about counselor roles and content warnings on the call." },
];

export const messages = [
  { who: OWNER, when: 'Mon 4:30 pm', text: 'Can you pull together the open follow-ups for this week? I am out Wednesday.', link: '' },
  { who: 'Assistant', when: 'Mon 4:52 pm', text: 'Done, they are all on the Today page. Two are overdue.', link: '' },
  { who: 'Assistant', when: '9:40 am', text: `@${OWNER} the housing agency lead asked about timing. Want me to pull the 8 to 12 week answer from the FAQ for your reply?`, link: 'State housing services agency' },
  { who: OWNER, when: '9:46 am', text: 'Yes please, add it as a comment on the record and I will send it after my 2 pm call.', link: '' },
  { who: 'Assistant', when: '9:52 am', text: 'Kickoff call notes for the camp project are on its record.', link: 'Youth camp nonprofit' },
];

export const funnelSteps = [
  { name: 'Lead', n: 24, pct: 70, note: '' },
  { name: 'Meeting', n: 9, pct: 45, note: '38% of leads' },
  { name: 'Proposal', n: 4, pct: 28, note: '44% of meetings' },
  { name: 'Won', n: 2, pct: 16, note: '50% of proposals' },
];
export const bySource = [
  { src: 'Website form', how: 'automatic', lead: 8, meet: 3, prop: 1, won: 1, rate: '13%' },
  { src: 'LinkedIn posts', how: 'tracked links', lead: 5, meet: 2, prop: 1, won: 0, rate: '0%' },
  { src: 'Newsletter', how: 'sign-up form', lead: 3, meet: 1, prop: 0, won: 0, rate: '0%' },
  { src: 'Referral', how: 'added by you', lead: 4, meet: 2, prop: 2, won: 1, rate: '25%' },
  { src: 'Cal.com booking', how: 'automatic', lead: 2, meet: 1, prop: 0, won: 0, rate: '0%' },
  { src: 'Event', how: 'added by you', lead: 2, meet: 0, prop: 0, won: 0, rate: '0%' },
];
export const trackedLinks = [
  { name: 'linkedin-post-accessibility', where: 'LinkedIn post, 12 Nov', stats: '41 visits · 2 leads' },
  { name: 'linkedin-post-trauma-design', where: 'LinkedIn post, 3 Nov', stats: '28 visits · 1 lead' },
  { name: 'instagram-bio', where: 'Instagram profile link', stats: '9 visits · 0 leads' },
];
