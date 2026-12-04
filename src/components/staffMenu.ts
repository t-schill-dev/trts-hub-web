// The staff menu (owner and assistant). Items are grouped into labelled sections
// on the desktop sidebar, in this order. Every planned item is always shown;
// items not built yet open a "Not built yet" page. Items never move or reorder.
// Phone bottom bar: Today, Pipeline, Contacts, Messages and More (everything else).
import type { PATHS } from './PortalIcon.vue';

export type StaffItem = {
  name: string;
  label: string;
  icon: keyof typeof PATHS;
  current: string[];
  /** Sidebar section heading. An empty group is the top, unlabelled section. */
  group: string;
};

export const STAFF_MAIN: StaffItem[] = [
  { name: 'admin-today', label: 'Today', icon: 'calendar', current: ['admin-today'], group: '' },
  { name: 'admin-calendar', label: 'Calendar', icon: 'calendar', current: ['admin-calendar'], group: '' },
  { name: 'admin-pipeline', label: 'Pipeline', icon: 'board', current: ['admin-pipeline'], group: 'Sales' },
  { name: 'admin-funnel', label: 'Funnel', icon: 'funnel', current: ['admin-funnel'], group: 'Sales' },
  { name: 'admin-contacts', label: 'Contacts', icon: 'users', current: ['admin-contacts', 'admin-contact', 'admin-invite'], group: 'Contacts' },
  { name: 'admin', label: 'Clients', icon: 'list', current: ['admin', 'admin-client', 'admin-new-client', 'admin-start-project'], group: 'Contacts' },
  { name: 'admin-projects', label: 'Project stages', icon: 'folder', current: ['admin-projects'], group: 'Projects' },
  { name: 'admin-messages', label: 'Messages', icon: 'message', current: ['admin-messages'], group: 'Communication' },
  { name: 'admin-email', label: 'Email', icon: 'mail', current: ['admin-email'], group: 'Communication' },
  { name: 'admin-marketing', label: 'Marketing', icon: 'flag', current: ['admin-marketing'], group: 'Marketing' },
  { name: 'admin-reports', label: 'Reports', icon: 'chart', current: ['admin-reports'], group: 'Reporting' },
  { name: 'admin-accounting', label: 'Accounting', icon: 'receipt', current: ['admin-accounting'], group: 'Accounting' },
];

export const STAFF_BOTTOM: StaffItem[] = [
  { name: 'admin-settings', label: 'Settings', icon: 'layers', current: ['admin-settings', 'admin-steps', 'admin-team'], group: '' },
  { name: 'admin-preview-client', label: 'Preview client view', icon: 'eye', current: ['admin-preview-client'], group: '' },
];

/** Phone bottom bar: four main items plus More. */
const TAB_NAMES = ['admin-today', 'admin-pipeline', 'admin-contacts', 'admin-messages'];
export const STAFF_TABS = STAFF_MAIN.filter((i) => TAB_NAMES.includes(i.name));
export const STAFF_MORE = [...STAFF_MAIN.filter((i) => !TAB_NAMES.includes(i.name)), ...STAFF_BOTTOM];
