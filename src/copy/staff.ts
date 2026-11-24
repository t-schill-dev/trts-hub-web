// Wording for staff areas that are planned but not built yet. The staff menu
// always shows every planned item (PRODUCT.md: keep the menu still), so each
// unbuilt area opens a short, honest page instead of being hidden.
// Order of the build: docs/phases/crm-phases-2026-11-24.md, section 5.

export type StaffSoon = { title: string; text: string; parts: string[] };

export const STAFF_COMING_SOON: Record<string, StaffSoon> = {
  today: {
    title: 'Today',
    text: 'One list of what needs you today, so nothing sits without a next step.',
    parts: [
      'Follow-ups due today and overdue next steps, from the pipeline',
      'Your own tasks, with a due date and the contact they belong to',
      "Today's calls from Cal.com",
    ],
  },
  messages: {
    title: 'Messages',
    text: 'Team messages between you and your assistant, so talk about a lead stays with the lead. Clients never see these.',
    parts: [
      'One shared team conversation',
      'Comments on a contact or a deal',
      '@mentions, unread counts and an email alert for messages left unread',
    ],
  },
  funnel: {
    title: 'Funnel',
    text: 'Where leads come from and how far they get.',
    parts: [
      'Tracked links for social posts, carried through the website form and Cal.com',
      'Counts by source and stage, with the lead-to-won rate per source',
      'The opt-in newsletter, sent through Resend',
    ],
  },
  'preview-client': {
    title: 'Preview client view',
    text: 'See the portal exactly as one client sees it, without signing in as them.',
    parts: ['Pick a client and open their Home, Getting started and project screens, read only'],
  },
};

/** Settings rows that are planned but not built yet. */
export const SETTINGS_SOON: { title: string; text: string }[] = [
  { title: 'Team and roles', text: 'Invite your assistant and see who has owner or read-only access.' },
  { title: 'Lead sources and tags', text: 'The source list used on contacts and in the funnel.' },
  { title: 'Website form and Cal.com', text: 'Connection status for the website contact form and Cal.com bookings.' },
];
