// Typed calls to the admin console endpoints (trts-client-portal-service,
// README "Admin console"). The API checks admin + authenticator step on every call.
import { api, requestBody } from './api';
import * as c from '../contract';
import type { ClientSummary, ForWhom, LinkSlot, NewClient, StepItem, StepType } from '../contract';
import { site } from '../config/site';

// Every shape comes from the shared contract (src/contract), so the types
// here and the API's checks cannot drift apart.
export type {
  ClientPage,
  ClientSummary,
  ForWhom,
  InviteResult,
  LinkSlot,
  NewClient,
  Person,
  Step,
  StepItem,
  StepType,
} from '../contract';

const json = (method: string, body: unknown) => ({ method, body });

export const adminApi = {
  listClients: () => api('/admin/clients', {}, c.listClientsResponse).then((r) => r.clients),
  getClient: (id: string) => api(`/admin/clients/${id}`, {}, c.clientPageResponse),
  createClient: (body: NewClient) =>
    api('/admin/clients', json('POST', requestBody(c.createClientRequest, body)), c.createClientResponse),
  rename: (id: string, name: string) =>
    api(`/admin/clients/${id}`, json('PATCH', requestBody(c.renameClientRequest, { name })), c.okResponse),
  sendInvitations: (id: string) =>
    api(`/admin/clients/${id}/invitations`, json('POST', {}), c.invitationsResponse),
  addPerson: (id: string, displayName: string, email: string, sendInvitation: boolean) =>
    api(
      `/admin/clients/${id}/people`,
      json('POST', requestBody(c.addPersonRequest, { displayName, email, sendInvitation })),
      c.addPersonResponse,
    ),
  resendInvitation: (personId: string) =>
    api(`/admin/people/${personId}/invitation`, json('POST', {}), c.resendInvitationResponse),
  removePerson: (personId: string, totpCode: string) =>
    api(
      `/admin/people/${personId}/remove`,
      json('POST', requestBody(c.removePersonRequest, { totpCode })),
      c.removePersonResponse,
    ),
  setApprover: (projectId: string, personId: string, totpCode: string) =>
    api(
      `/admin/projects/${projectId}/approver`,
      json('POST', requestBody(c.setApproverRequest, { personId, totpCode })),
      c.okResponse,
    ),
  setPeopleLimit: (id: string, peopleLimit: number, totpCode: string) =>
    api(
      `/admin/clients/${id}/people-limit`,
      json('POST', requestBody(c.setPeopleLimitRequest, { peopleLimit, totpCode })),
      c.okResponse,
    ),
  addNote: (id: string, body: string) =>
    api(`/admin/clients/${id}/notes`, json('POST', requestBody(c.noteRequest, { body })), c.addNoteResponse),
  updateNote: (noteId: string, body: string) =>
    api(`/admin/notes/${noteId}`, json('PATCH', requestBody(c.noteRequest, { body })), c.okResponse),
  deleteNote: (noteId: string) => api(`/admin/notes/${noteId}`, json('DELETE', {}), c.okResponse),
  getDefaultSteps: () => api('/admin/templates/default', {}, c.defaultStepsResponse),
  saveDefaultSteps: (items: StepItem[]) =>
    api('/admin/templates/default', json('PUT', requestBody(c.saveDefaultStepsRequest, { items })), c.okResponse),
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
    case 'unexpected_response':
      return 'The portal got an answer it did not expect. Please reload the page; if it keeps happening, the app needs an update.';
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
