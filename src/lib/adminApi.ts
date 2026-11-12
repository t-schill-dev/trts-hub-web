// Typed calls to the admin console endpoints (trts-client-portal-service,
// README "Admin console"). The API checks admin + authenticator step on every call.
import { api } from './api';
import { site } from '../config/site';

export type StepType = 'upload_request' | 'external_link' | 'acknowledge' | 'approval' | 'info';
export type ForWhom = 'client_team' | 'approver' | 'owner';
export type LinkSlot = 'agreement' | 'deposit_invoice' | 'kickoff';

export interface StepItem {
  type: StepType;
  forWhom: ForWhom;
  title: string;
  body: string;
  link: string | null;
  linkSlot: LinkSlot | null;
}

export interface Step extends StepItem {
  id: string;
  sortOrder: number;
  dueAt: string | null;
  status: 'open' | 'done' | 'skipped';
}

export interface ClientSummary {
  id: string;
  name: string;
  status: 'draft' | 'active' | 'closed';
  peopleLimit: number;
  peopleActive: number;
  notInvited: number;
  projectId: string | null;
  projectName: string | null;
  phase: string | null;
  lastClientSignIn: string | null;
  codesThisMonth: number;
  signInsThisMonth: number;
  openSteps: number;
  lastActivityAt: string | null;
}

export interface Person {
  id: string;
  email: string;
  displayName: string;
  active: boolean;
  invitedAt: string | null;
  lastInvitedAt: string | null;
  inviteCount: number;
  lastSignInAt: string | null;
  codesThisMonth: number;
  codesLastMonth: number;
  signInsThisMonth: number;
  signInsLastMonth: number;
}

export interface ClientPage {
  organization: { id: string; name: string; status: ClientSummary['status']; peopleLimit: number; createdAt: string };
  projects: { id: string; name: string; phase: string; approverPersonId: string | null; steps: Step[] }[];
  people: Person[];
  notes: { id: string; body: string; createdAt: string; updatedAt: string }[];
  activity: { event: string; targetType: string | null; targetId: string | null; details: Record<string, unknown>; at: string }[];
}

export type InviteResult = { personId: string; result: 'sent' | 'too_soon' | 'failed' };

export interface NewClient {
  organization: { name: string; peopleLimit: number };
  project: { name: string };
  contacts: { displayName: string; email: string }[];
  approverIndex: number;
  links: Partial<Record<LinkSlot, string>>;
  steps: StepItem[];
  send: boolean;
}

export const adminApi = {
  listClients: () => api<{ clients: ClientSummary[] }>('/admin/clients').then((r) => r.clients),
  getClient: (id: string) => api<ClientPage>(`/admin/clients/${id}`),
  createClient: (body: NewClient) =>
    api<{
      organizationId: string;
      status: 'draft' | 'active';
      invitations?: InviteResult[];
      invitationError?: string;
    }>('/admin/clients', { method: 'POST', body }),
  rename: (id: string, name: string) => api(`/admin/clients/${id}`, { method: 'PATCH', body: { name } }),
  sendInvitations: (id: string) =>
    api<{ invitations: InviteResult[] }>(`/admin/clients/${id}/invitations`, { method: 'POST', body: {} }),
  addPerson: (id: string, displayName: string, email: string, sendInvitation: boolean) =>
    api<{ personId: string; invitation?: InviteResult; invitationError?: string }>(`/admin/clients/${id}/people`, {
      method: 'POST',
      body: { displayName, email, sendInvitation },
    }),
  resendInvitation: (personId: string) =>
    api(`/admin/people/${personId}/invitation`, { method: 'POST', body: {} }),
  removePerson: (personId: string, totpCode: string) =>
    api<{ signedOut: boolean }>(`/admin/people/${personId}/remove`, { method: 'POST', body: { totpCode } }),
  setApprover: (projectId: string, personId: string, totpCode: string) =>
    api(`/admin/projects/${projectId}/approver`, { method: 'POST', body: { personId, totpCode } }),
  setPeopleLimit: (id: string, peopleLimit: number, totpCode: string) =>
    api(`/admin/clients/${id}/people-limit`, { method: 'POST', body: { peopleLimit, totpCode } }),
  addNote: (id: string, body: string) => api(`/admin/clients/${id}/notes`, { method: 'POST', body: { body } }),
  updateNote: (noteId: string, body: string) => api(`/admin/notes/${noteId}`, { method: 'PATCH', body: { body } }),
  deleteNote: (noteId: string) => api(`/admin/notes/${noteId}`, { method: 'DELETE', body: {} }),
  getDefaultSteps: () => api<{ items: StepItem[]; updatedAt: string }>('/admin/templates/default'),
  saveDefaultSteps: (items: StepItem[]) => api('/admin/templates/default', { method: 'PUT', body: { items } }),
};

/** Plain-language messages for the API's error codes. Never alarming, always a way forward. */
export function explain(code: string, field?: string): string {
  switch (code) {
    case 'email_in_use':
      return 'That email address already belongs to someone in the portal. Each person can belong to one client only.';
    case 'people_limit':
      return "This would go over the client's people limit. Raise the limit first, or remove someone.";
    case 'limit_below_active':
      return 'The limit cannot be lower than the number of people who have access now.';
    case 'is_approver':
      return 'This person is the named approver. Choose a different approver first, then remove them.';
    case 'authenticator_code_wrong':
      return 'That authenticator code did not work. Use the newest 6 digits from your app.';
    case 'too_soon':
      return 'An invitation went to this person less than a minute ago. Please wait a moment before sending another.';
    case 'email_not_configured':
      return 'Email is not set up yet (the Resend key is missing), so invitations cannot go out. Everything else is saved.';
    case 'email_failed':
      return 'The email could not be sent just now. Please try again in a few minutes.';
    case 'not_found':
      return 'We could not find that. It may have been changed. Reload the page to see the latest.';
    case 'second_step_required':
      return 'Please confirm your authenticator code on the Admin page first.';
    case 'invalid_input':
      return field ? `Please check this field: ${fieldLabel(field)}.` : 'Please check the form.';
    default:
      return 'Something went wrong on our side. Your changes were not saved. Please try again.';
  }
}

function fieldLabel(field: string): string {
  if (field.startsWith('contacts')) return 'contacts (name and a valid email for each)';
  if (field.startsWith('links')) return 'links (they must start with https://)';
  if (field.startsWith('steps') || field.startsWith('items')) return 'onboarding steps (each needs a title; links must start with https://)';
  const labels: Record<string, string> = {
    'organization.name': 'client name',
    'organization.peopleLimit': 'people limit',
    'project.name': 'project name',
    approverIndex: 'approver',
    displayName: 'name',
    email: 'email',
    body: 'note',
    totpCode: 'authenticator code',
    peopleLimit: 'people limit',
  };
  return labels[field] ?? field;
}

export const STEP_TYPE_LABEL: Record<StepType, string> = {
  info: 'Information',
  external_link: 'Link (happens outside the portal)',
  upload_request: 'Upload request',
  acknowledge: '"I\'ve reviewed this"',
  approval: 'Approval',
};

export const FOR_WHOM_LABEL: Record<ForWhom, string> = {
  client_team: 'Client team',
  approver: 'Named approver',
  owner: `You (${site.ownerFirstName})`,
};

export const LINK_SLOT_LABEL: Record<LinkSlot, string> = {
  agreement: 'Services Agreement link (PandaDoc)',
  deposit_invoice: 'Deposit invoice link',
  kickoff: 'Kickoff booking link (Cal.com)',
};

const dateFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: site.timeZone,
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});
const dateTimeFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: site.timeZone,
  timeZoneName: 'short',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

export const formatDate = (iso: string | null) => (iso ? dateFmt.format(new Date(iso)) : 'Never');
export const formatDateTime = (iso: string | null) => (iso ? dateTimeFmt.format(new Date(iso)) : 'Never');

export const STATUS_LABEL: Record<ClientSummary['status'], string> = {
  draft: 'Draft (not invited yet)',
  active: 'Invited',
  closed: 'Closed',
};

export const ACTIVITY_LABEL: Record<string, string> = {
  client_created: 'Client added',
  client_renamed: 'Client renamed',
  invitation_sent: 'Invitation sent',
  invitation_resent: 'Invitation sent again',
  person_added: 'Person added',
  person_removed: 'Access removed',
  approver_changed: 'Approver changed',
  people_limit_changed: 'People limit changed',
};
