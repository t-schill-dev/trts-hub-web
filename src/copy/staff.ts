// Wording for staff areas that are planned but not built yet. The staff menu
// always shows every planned item (PRODUCT.md: keep the menu still), so each
// unbuilt area opens a short, honest page instead of being hidden.
// Order of the build: docs/phases/crm-phases-2026-11-24.md, section 5.

export type StaffSoon = { title: string; text: string; parts: string[] };

export const STAFF_COMING_SOON: Record<string, StaffSoon> = {
  projects: {
    title: 'Project stages',
    text: 'Every client\'s project stages in one place, next to their sales record.',
    parts: ['The stages of each client project, with the next step for each', 'Open a client to see or change their steps'],
  },
  email: {
    title: 'Email',
    text: 'Your hello@ mailbox, inside the hub. Email is planned for later.',
    parts: ['Read and send from hello@, with each thread kept on the client record'],
  },
  marketing: {
    title: 'Marketing',
    text: 'Tracked links and a log of posts, so you can see which places bring people in.',
    parts: ['Tracked links for posts and profiles', 'A log of what was posted and when', 'Social platform connections come later, once approved'],
  },
  reports: {
    title: 'Reports',
    text: 'Numbers from the funnel and the pipeline in one place.',
    parts: ['Leads, deals and clients by source and stage'],
  },
  accounting: {
    title: 'Accounting',
    text: 'Your books live in Ledgerline. This page will link to it.',
    parts: ['A link to Ledgerline, which opens in a new tab'],
  },
  'preview-client': {
    title: 'Preview client view',
    text: 'See the portal exactly as one client sees it, without signing in as them.',
    parts: ['Pick a client and open their Home, Getting started and project screens, read only'],
  },
};

/** Settings rows that are planned but not built yet. */
export const SETTINGS_SOON: { title: string; text: string }[] = [
  { title: 'Lead sources and tags', text: 'The source list used on contacts and in the funnel.' },
  { title: 'Website form and Cal.com', text: 'Connection status for the website contact form and Cal.com bookings.' },
];
