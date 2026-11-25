// The staff menu (owner and assistant), in the order from DESIGN.md:
// Today, Pipeline, Contacts, Clients, Messages, Funnel, Settings, then the
// bottom group. Every planned item is always shown; items not built yet open
// a "Not built yet" page. Items never move or reorder.
import type { PATHS } from './PortalIcon.vue';

export type StaffItem = { name: string; label: string; icon: keyof typeof PATHS; current: string[] };

export const STAFF_MAIN: StaffItem[] = [
  { name: 'admin-today', label: 'Today', icon: 'calendar', current: ['admin-today'] },
  { name: 'admin-pipeline', label: 'Pipeline', icon: 'board', current: ['admin-pipeline'] },
  { name: 'admin-contacts', label: 'Contacts', icon: 'users', current: ['admin-contacts', 'admin-contact', 'admin-invite'] },
  { name: 'admin', label: 'Clients', icon: 'list', current: ['admin', 'admin-client', 'admin-new-client'] },
  { name: 'admin-messages', label: 'Messages', icon: 'message', current: ['admin-messages'] },
  { name: 'admin-funnel', label: 'Funnel', icon: 'funnel', current: ['admin-funnel'] },
  { name: 'admin-settings', label: 'Settings', icon: 'layers', current: ['admin-settings', 'admin-steps', 'admin-team'] },
];

export const STAFF_BOTTOM: StaffItem[] = [
  { name: 'admin-preview-client', label: 'Preview client view', icon: 'eye', current: ['admin-preview-client'] },
];

/** Phone bottom bar: four main items plus More. */
const TAB_NAMES = ['admin-today', 'admin-pipeline', 'admin-contacts', 'admin'];
export const STAFF_TABS = STAFF_MAIN.filter((i) => TAB_NAMES.includes(i.name));
export const STAFF_MORE = [...STAFF_MAIN.filter((i) => !TAB_NAMES.includes(i.name)), ...STAFF_BOTTOM];
