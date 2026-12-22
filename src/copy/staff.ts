// Wording for staff areas that are planned but not built yet. The staff menu
// always shows every planned item (PRODUCT.md: keep the menu still), so each
// unbuilt area opens a short, honest page instead of being hidden.
// Order of the build: docs/phases/crm-phases-2026-11-24.md, section 5.

export type StaffSoon = { title: string; text: string; parts: string[]; tabs?: string[] };

export const STAFF_COMING_SOON: Record<string, StaffSoon> = {
  email: {
    title: 'Email',
    text: 'Your business mailbox, inside the hub.',
    parts: ['Read and send from your business mailbox, with each thread kept on the client record'],
    tabs: ['Inbox', 'Sent', 'Templates'],
  },
  ask: {
    title: 'Ask Claude',
    text: 'Ask Claude a question about a contact or your day, after you approve exactly what is sent.',
    parts: ['Pick a contact, see a preview of the text that leaves the hub, then approve it', 'Answers are saved as drafts for you to read'],
  },
  marketing: {
    title: 'Marketing',
    text: 'Your social accounts and marketing reports in one place.',
    parts: ['Social accounts and handles', 'Reports on what is working'],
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
