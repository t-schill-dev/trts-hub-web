// The staff menu (owner and assistant). Items are grouped into labelled sections
// on the desktop sidebar (Productivity, Pipeline and contacts, Clients, Finance, Communication, Planned), in this order. Unbuilt
// items sit together under Planned so the working ones read first. Every planned item is always shown;
// items not built yet open a "Not built yet" page. Within a group, items keep their order.
// Phone bottom bar: Today, Pipeline, Contacts, Messages and More (everything else).
import type { PATHS } from './PortalIcon.vue';

export type StaffItem = {
  name: string;
  label: string;
  icon: keyof typeof PATHS;
  current: string[];
  /** Sidebar section heading. An empty group is the top, unlabelled section. */
  group: string;
  /** Not built yet: listed last under Planned, muted, with a "Soon" note. */
  planned?: boolean;
};

export const STAFF_MAIN: StaffItem[] = [
  { name: 'admin-today', label: 'Today', icon: 'sun', current: ['admin-today'], group: 'Productivity' },
  { name: 'admin-tasks', label: 'Tasks', icon: 'tasks', current: ['admin-tasks'], group: 'Productivity' },
  { name: 'admin-calendar', label: 'Calendar', icon: 'calendar', current: ['admin-calendar'], group: 'Productivity' },
  { name: 'admin-ask', label: 'Ask Claude', icon: 'bulb', current: ['admin-ask'], group: 'Productivity' },
  { name: 'admin-pipeline', label: 'Pipeline', icon: 'board', current: ['admin-pipeline'], group: 'Pipeline and contacts' },
  { name: 'admin-funnel', label: 'Funnel', icon: 'funnel', current: ['admin-funnel'], group: 'Pipeline and contacts' },
  { name: 'admin-contacts', label: 'Contacts', icon: 'users', current: ['admin-contacts', 'admin-contact', 'admin-invite'], group: 'Pipeline and contacts' },
  { name: 'admin-marketing', label: 'Marketing', icon: 'flag', current: ['admin-marketing'], group: 'Pipeline and contacts' },
  { name: 'admin', label: 'All clients', icon: 'list', current: ['admin', 'admin-client', 'admin-new-client', 'admin-start-project'], group: 'Clients' },
  { name: 'admin-projects', label: 'All projects', icon: 'folder', current: ['admin-projects'], group: 'Clients' },
  { name: 'admin-inbox', label: 'Client inbox', icon: 'message', current: ['admin-inbox', 'admin-notifications'], group: 'Clients' },
  { name: 'admin-accounting-invoices', label: 'Invoices', icon: 'receipt', current: ['admin-accounting', 'admin-accounting-invoices'], group: 'Finance' },
  { name: 'admin-accounting-books', label: 'Books', icon: 'folder', current: ['admin-accounting-books'], group: 'Finance' },
  { name: 'admin-reports', label: 'Reports', icon: 'chart', current: ['admin-reports'], group: 'Finance' },
  { name: 'admin-messages', label: 'Messages', icon: 'message', current: ['admin-messages'], group: 'Communication' },
  { name: 'admin-email', label: 'Email', icon: 'mail', current: ['admin-email'], group: 'Communication' },
];

export const STAFF_BOTTOM: StaffItem[] = [
  { name: 'admin-settings', label: 'Settings', icon: 'gear', current: ['admin-settings', 'admin-steps', 'admin-templates', 'admin-team', 'admin-security', 'admin-follow-up-timing', 'admin-automations', 'admin-settings-later'], group: '' },
  { name: 'admin-preview-client', label: 'Preview client view', icon: 'eye', current: ['admin-preview-client'], group: '' },
];

/** Phone bottom bar: four main items plus More. */
const TAB_NAMES = ['admin-today', 'admin-pipeline', 'admin-contacts', 'admin-messages'];
export const STAFF_TABS = STAFF_MAIN.filter((i) => TAB_NAMES.includes(i.name));
export const STAFF_MORE = [...STAFF_MAIN.filter((i) => !TAB_NAMES.includes(i.name)), ...STAFF_BOTTOM];

/** Phone More page: the items sit under the bottom tab they belong with, in the tab order. */
const MORE_GROUPS: { heading: string; names: string[] }[] = [
  { heading: 'Productivity', names: ['admin-tasks', 'admin-calendar', 'admin-ask'] },
  { heading: 'Pipeline and contacts', names: ['admin-funnel', 'admin-marketing'] },
  { heading: 'Clients', names: ['admin', 'admin-projects', 'admin-inbox'] },
  { heading: 'Finance', names: ['admin-accounting-invoices', 'admin-accounting-books', 'admin-reports'] },
  { heading: 'Communication', names: ['admin-email'] },
  { heading: 'Account', names: STAFF_BOTTOM.map((i) => i.name) },
];
export const STAFF_MORE_GROUPS = MORE_GROUPS.map((g) => ({
  heading: g.heading,
  items: g.names.map((n) => STAFF_MORE.find((i) => i.name === n)).filter((i): i is StaffItem => !!i),
})).filter((g) => g.items.length);
