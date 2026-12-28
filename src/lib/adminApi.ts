import { PROBLEMS } from '../copy/problems';
// Typed calls to the admin console endpoints (trts-hub-service,
// README "Admin console"). The API checks admin + authenticator step on every call.
import type { z } from 'zod';
import { api, requestBody } from './api';
import * as c from '../contract';
import { z as zod } from 'zod';
const approveResponse = zod.object({ redirect: zod.string().url() });
import type { ReactionEmoji, Step, ClientSummary, ForWhom, LinkSlot, NewClient, SigningProvider, StepItem, StepState, StepType } from '../contract';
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
  SigningCounter,
  SigningProvider,
  StepState,
  UploadItem,
} from '../contract';

const json = (method: string, body: unknown) => ({ method, body });

export const adminApi = {
  listClients: () => api('/admin/projects', {}, c.listClientsResponse).then((r) => r.clients),
  /** Every client project in one read, with milestones. Active only unless told otherwise. */
  projectsOverview: (activeOnly = true) => api(`/admin/projects/overview?activeOnly=${activeOnly ? 1 : 0}`, {}, c.projectsOverviewResponse).then((r) => r.projects),
  getClient: (id: string) => api(`/admin/organizations/${id}/project`, {}, c.clientPageResponse),
  createClient: (body: NewClient) =>
    api('/admin/projects', json('POST', requestBody(c.createClientRequest, body)), c.createClientResponse),
  rename: (id: string, name: string) =>
    api(`/admin/organizations/${id}`, json('PATCH', requestBody(c.renameClientRequest, { name })), c.okResponse),
  sendInvitations: (id: string) =>
    api(`/admin/organizations/${id}/invitations`, json('POST', {}), c.invitationsResponse),
  addPerson: (id: string, displayName: string, email: string, sendInvitation: boolean) =>
    api(
      `/admin/organizations/${id}/project/people`,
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
  reactivatePerson: (personId: string, totpCode: string) =>
    api(
      `/admin/people/${personId}/reactivate`,
      json('POST', requestBody(c.reactivatePersonRequest, { totpCode })),
      c.okResponse,
    ),
  closeProject: (projectId: string) => api(`/admin/projects/${projectId}/close`, json('POST', {}), c.okResponse),
  deleteSummary: (id: string) => api(`/admin/organizations/${id}/delete-summary`, {}, c.deleteSummaryResponse),
  deleteClient: (id: string, name: string, totpCode: string) =>
    api(`/admin/organizations/${id}/delete`, json('POST', requestBody(c.deleteClientRequest, { name, totpCode })), c.okResponse),
  startProject: (id: string, body: z.input<typeof c.startProjectRequest>) =>
    api(`/admin/organizations/${id}/start-project`, json('POST', requestBody(c.startProjectRequest, body)), c.startProjectResponse),
  crmAddPerson: (organizationId: string, body: z.input<typeof c.crmContactPersonRequest>) =>
    api(`/admin/organizations/${organizationId}/people`, json('POST', requestBody(c.crmContactPersonRequest, body)), c.okResponse),
  crmUpdatePerson: (organizationId: string, personId: string, body: z.input<typeof c.crmContactPersonRequest>) =>
    api(`/admin/organizations/${organizationId}/people/${personId}`, json('POST', requestBody(c.crmContactPersonRequest, body)), c.okResponse),
  /** Edit a portal person from the Client portal tab: portal name plus their sales contact details. */
  crmEditPortalPerson: (organizationId: string, personId: string, body: z.input<typeof c.crmPortalPersonRequest>) =>
    api(`/admin/organizations/${organizationId}/portal-people/${personId}`, json('POST', requestBody(c.crmPortalPersonRequest, body)), c.okResponse),
  crmUpdateOrganization: (organizationId: string, body: z.input<typeof c.updateOrganizationRequest>) =>
    api(`/admin/organizations/${organizationId}/organization`, json('POST', requestBody(c.updateOrganizationRequest, body)), c.okResponse),
  crmRemovePerson: (organizationId: string, personId: string) =>
    api(`/admin/organizations/${organizationId}/people/${personId}/remove`, json('POST', {}), c.okResponse),
  actions: (organizationId: string) => api(`/admin/organizations/${organizationId}/actions`, {}, c.actionsResponse),
  sendAction: (organizationId: string, body: z.input<typeof c.createActionRequest>) =>
    api(`/admin/organizations/${organizationId}/actions`, json('POST', requestBody(c.createActionRequest, body)), c.actionRecord),
  /** Send an onboarding step to the client as an action (one open action per step). */
  sendStepAction: (stepId: string, documentId?: string) =>
    api(`/admin/steps/${stepId}/action`, json('POST', requestBody(c.sendStepActionRequest, documentId ? { documentId } : {})), c.actionRecord),
  setActionStatus: (actionId: string, status: 'open' | 'done' | 'cancelled') =>
    api(`/admin/actions/${actionId}/status`, json('POST', requestBody(c.setActionStatusRequest, { status })), c.actionRecord),
  deliverables: (projectId: string) => api(`/admin/projects/${projectId}/deliverables`, {}, c.adminDeliverablesResponse),
  addDeliverable: (projectId: string, body: z.input<typeof c.addDeliverableRequest>) =>
    api(`/admin/projects/${projectId}/deliverables`, json('POST', requestBody(c.addDeliverableRequest, body)), c.deliverablesResponse),
  updateDeliverable: (id: string, body: z.input<typeof c.updateDeliverableRequest>) =>
    api(`/admin/deliverables/${id}`, json('PATCH', requestBody(c.updateDeliverableRequest, body)), c.deliverablesResponse),
  invoices: (organizationId?: string) =>
    api(`/admin/invoices${organizationId ? `?organizationId=${encodeURIComponent(organizationId)}` : ''}`, {}, c.invoicesResponse),
  addInvoice: (projectId: string, body: z.input<typeof c.addInvoiceRequest>) =>
    api(`/admin/projects/${projectId}/invoices`, json('POST', requestBody(c.addInvoiceRequest, body)), c.invoiceRecord),
  updateInvoice: (id: string, body: z.input<typeof c.updateInvoiceRequest>) =>
    api(`/admin/invoices/${id}`, json('PATCH', requestBody(c.updateInvoiceRequest, body)), c.invoiceRecord),
  setInvoiceStatus: (id: string, status: 'sent' | 'paid') =>
    api(`/admin/invoices/${id}/status`, json('POST', requestBody(c.setInvoiceStatusRequest, { status })), c.invoiceRecord),
  paymentSuggestions: () => api('/admin/payment-suggestions', {}, c.paymentSuggestionsResponse),
  decidePaymentSuggestion: (id: string, decision: 'confirm' | 'dismiss') =>
    api(`/admin/payment-suggestions/${id}`, json('POST', requestBody(c.decidePaymentSuggestionRequest, { decision })), c.invoiceRecord),
  checkPayments: () => api('/admin/invoices/check-payments', json('POST', {}), c.checkPaymentsResponse),
  removeInvoice: (id: string) => api(`/admin/invoices/${id}`, json('DELETE', {}), c.okResponse),
  requirements: (organizationId?: string) =>
    api(`/admin/requirements${organizationId ? `?organizationId=${encodeURIComponent(organizationId)}` : ''}`, {}, c.adminRequirementsResponse),
  triageRequirement: (id: string, body: z.input<typeof c.triageRequirementRequest>) =>
    api(`/admin/requirements/${id}/status`, json('POST', requestBody(c.triageRequirementRequest, body)), c.requirementRecord),
  commentRequirement: (id: string, body: string) =>
    api(`/admin/requirements/${id}/comments`, json('POST', requestBody(c.addRoundCommentRequest, { body })), c.requirementRecord),
  // Automations: everyone on staff reads, only the owner changes.
  automations: () => api('/admin/automations', {}, c.automationsResponse),
  setAutomationsPaused: (paused: boolean) =>
    api('/admin/automations/paused', json('POST', requestBody(c.setAutomationsPausedRequest, { paused })), c.automationsResponse),
  setLostKeepDays: (days: number) =>
    api('/admin/automations/lost-keep-days', json('POST', requestBody(c.setLostKeepDaysRequest, { days })), c.automationsResponse),
  saveAutomationRule: (body: z.input<typeof c.saveAutomationRuleRequest>, id?: string) =>
    api(id ? `/admin/automations/rules/${id}` : '/admin/automations/rules', json(id ? 'PUT' : 'POST', requestBody(c.saveAutomationRuleRequest, body)), c.automationsResponse),
  setAutomationEnabled: (id: string, enabled: boolean) =>
    api(`/admin/automations/rules/${id}/enabled`, json('POST', requestBody(c.setAutomationEnabledRequest, { enabled })), c.automationsResponse),
  removeAutomationRule: (id: string) => api(`/admin/automations/rules/${id}`, json('DELETE', {}), c.automationsResponse),
  saveAutomationTemplate: (body: z.input<typeof c.saveAutomationTemplateRequest>, id?: string) =>
    api(id ? `/admin/automations/templates/${id}` : '/admin/automations/templates', json(id ? 'PUT' : 'POST', requestBody(c.saveAutomationTemplateRequest, body)), c.automationsResponse),
  removeAutomationTemplate: (id: string) => api(`/admin/automations/templates/${id}`, json('DELETE', {}), c.automationsResponse),
  // Daily brief: everyone on staff reads the card; only the owner switches the morning email.
  dailyBrief: () => api('/admin/daily-brief', {}, c.dailyBriefResponse),
  setDailyBrief: (emailOn: boolean) => api('/admin/daily-brief', json('POST', requestBody(c.setDailyBriefRequest, { emailOn })), c.dailyBriefResponse),
  // Staff drafts (Won welcome, weekly update): text for the owner to review and send by hand. Nothing is sent from here.
  staffDrafts: () => api('/admin/drafts', {}, c.staffDraftsResponse),
  /** The owner's read-only copy of the Workspace mailbox (inbox or sent), newest conversation first. */
  mailThreads: (folder: string, q = '') => api(`/admin/email/threads?folder=${folder}&q=${encodeURIComponent(q)}`, {}, c.mailThreadsResponse),
  /** Star, read, unread, Trash or restore one conversation: changed in Gmail first, then in the hub's copy. */
  mailAction: (id: string, action: c.MailAction) => api(`/admin/email/threads/${encodeURIComponent(id)}/action`, json('POST', requestBody(c.mailActionRequest, { action }))),
  /** Folders are Gmail labels; filters are hub rules run on new mail. */
  mailLabels: () => api('/admin/email/labels', {}, c.mailLabelsResponse).then((r) => r.items),
  mailCreateLabel: (name: string) => api('/admin/email/labels', json('POST', requestBody(c.mailCreateLabelRequest, { name }))),
  mailDeleteLabel: (id: string) => api(`/admin/email/labels/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  mailThreadLabel: (id: string, labelId: string, on: boolean) =>
    api(`/admin/email/threads/${encodeURIComponent(id)}/label`, json('POST', requestBody(c.mailThreadLabelRequest, { labelId, on }))),
  mailRules: () => api('/admin/email/rules', {}, c.mailRulesResponse).then((r) => r.items),
  mailSaveRule: (rule: c.MailRuleRequest) => api('/admin/email/rules', json('POST', requestBody(c.mailRuleRequest, rule))),
  mailDeleteRule: (id: string) => api(`/admin/email/rules/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  mailThread: (id: string) => api(`/admin/email/threads/${encodeURIComponent(id)}`, {}, c.mailThreadResponse),
  /** Lead check: senders of new mail who are not contacts yet ('pending' waits for you, 'decided' is the rest). */
  mailLeads: (state: 'pending' | 'decided') => api(`/admin/email/leads?state=${state}`, {}, c.mailLeadsResponse),
  mailLeadDecide: (body: c.MailLeadDecideRequest) => api('/admin/email/leads/decide', json('POST', requestBody(c.mailLeadDecideRequest, body)), c.mailLeadDecideResponse),
  /** Unread inbox conversations, for the number beside Email in the menu (owner only). */
  mailUnread: () => api('/admin/email/unread', {}, c.mailUnreadResponse),
  /** "Check now": the same read the schedule runs. */
  mailSync: () => api('/admin/email/sync', { method: 'POST', body: {} }),
  /** Send a message from the mailbox, or reply in a conversation. The owner has always pressed Send. */
  mailSend: (body: c.MailSendRequest) => api('/admin/email/send', json('POST', requestBody(c.mailSendRequest, body)), c.mailSendResponse),
  /** The HTML of each message in a conversation, read live from Gmail (never stored). Sanitize before showing. */
  mailThreadHtml: (id: string) => api(`/admin/email/threads/${encodeURIComponent(id)}/html`, {}, c.mailThreadHtmlResponse),
  /** Templates kept in the hub (Gmail has no templates API). */
  mailSignatures: () => api('/admin/email/signatures', {}, c.mailSignaturesResponse).then((r) => r.signatures),
  mailSaveSignature: (key: string, body: c.SaveMailSignatureRequest) =>
    api(`/admin/email/signatures/${encodeURIComponent(key)}`, json('PUT', requestBody(c.saveMailSignatureRequest, body)), c.saveMailSignatureResponse),
  mailTemplates: () => api('/admin/email/templates', {}, c.mailTemplatesResponse).then((r) => r.templates),
  mailSaveTemplate: (body: c.SaveMailTemplateRequest, id?: string) =>
    api(id ? `/admin/email/templates/${id}` : '/admin/email/templates', json(id ? 'PUT' : 'POST', requestBody(c.saveMailTemplateRequest, body)), c.saveMailTemplateResponse),
  mailDeleteTemplate: (id: string) => api(`/admin/email/templates/${id}`, json('DELETE', {})),
  /** Save the owner's edits to a draft. Nothing is sent. */
  updateDraft: (id: string, body: c.UpdateDraftRequest) => api(`/admin/drafts/${id}`, json('PUT', requestBody(c.updateDraftRequest, body))),
  /** A reworded version of the text (a suggestion only; nothing is saved or sent). */
  refineDraft: (id: string, body: c.RefineDraftRequest) => api(`/admin/drafts/${id}/refine`, json('POST', requestBody(c.refineDraftRequest, body)), c.refineDraftResponse),
  resolveDraft: (id: string, status: 'draft' | 'sent' | 'discarded') =>
    api(`/admin/drafts/${id}`, json('POST', requestBody(c.resolveDraftRequest, { status })), c.resolveDraftResponse),
  // AI start page: preview first (sends nothing), then send only after the owner approves the exact text.
  aiStart: () => api('/admin/ai', {}, c.aiStartResponse),
  aiPreview: (text: string, organizationId: string | null) =>
    api('/admin/ai/preview', json('POST', requestBody(c.aiPreviewRequest, { text, organizationId })), c.aiPreviewResponse),
  aiSend: (body: { outgoing: string; restore: Record<string, string>; model: (typeof c.AI_MODELS)[number]; organizationId: string | null }) =>
    api('/admin/ai/send', json('POST', requestBody(c.aiSendRequest, { ...body, approved: true })), c.aiSendResponse),
  aiDiscard: (id: string) => api(`/admin/ai/drafts/${id}/discard`, json('POST', {}), c.aiDiscardResponse),
  // Cold outreach: pick leads from not contacted, approve, get drafts. Nothing is sent from here.
  outreach: () => api('/admin/outreach', {}, c.outreachOverviewResponse),
  setOutreach: (body: { paused?: boolean; dailyCap?: number }) =>
    api('/admin/outreach/settings', json('POST', requestBody(c.outreachSettingsRequest, body)), c.outreachSettingsResponse),
  draftOutreach: (organizationIds: string[], writer: 'hub' | 'claude' = 'hub') =>
    api('/admin/outreach/drafts', json('POST', requestBody(c.outreachDraftRequest, { organizationIds, writer })), c.outreachDraftResponse),
  applyOutreachReport: (items: c.OutreachReportItem[]) =>
    api('/admin/outreach/report', json('POST', requestBody(c.outreachReportRequest, { items })), c.outreachReportResponse),
  // Claude connector: reports Claude leaves wait here until the owner applies them. Nothing changes before that.
  connector: () => api('/admin/outreach/connector', {}, c.connectorStateResponse),
  setConnector: (on: boolean) => api('/admin/outreach/connector', json('POST', requestBody(c.connectorSetRequest, { on })), c.connectorStateResponse),
  pendingReports: () => api('/admin/outreach/pending', {}, c.pendingReportsResponse),
  resolvePending: (id: string, action: 'apply' | 'reject') =>
    api(`/admin/outreach/pending/${id}`, json('POST', requestBody(c.resolvePendingRequest, { action })), c.outreachReportResponse),
  approveConnector: (req: string) =>
    api('/admin/connector/approve', json('POST', { req }), approveResponse),
  // Scheduled job flags: everyone on staff reads them and presses Got it; only the owner switches the daily email.
  jobFlags: () => api('/admin/job-flags', {}, c.jobFlagsResponse),
  ackJobFlag: (job: string) => api(`/admin/job-flags/${job}/ack`, json('POST', {}), c.jobFlagsResponse),
  setJobAlertEmail: (emailOn: boolean) => api('/admin/job-flags/email', json('POST', requestBody(c.setJobAlertEmailRequest, { emailOn })), c.jobFlagsResponse),
  doNotContact: (organizationId: string) => api(`/admin/organizations/${organizationId}/do-not-contact`, {}, c.doNotContactResponse),
  setDoNotContact: (organizationId: string, value: boolean) =>
    api(`/admin/organizations/${organizationId}/do-not-contact`, json('POST', requestBody(c.setDoNotContactRequest, { value })), c.doNotContactResponse),
  // Follow-up timing: everyone on staff reads, only the owner changes.
  followUpTiming: () => api('/admin/follow-up-timing', {}, c.followUpScreenResponse),
  setFollowUpDefault: (key: string, days: number) =>
    api(`/admin/follow-up-timing/${key}`, json('PUT', requestBody(c.setFollowUpDefaultRequest, { days })), c.followUpScreenResponse),
  addFollowUpTiming: (label: string, days: number) =>
    api('/admin/follow-up-timing', json('POST', requestBody(c.addFollowUpTimingRequest, { label, days })), c.followUpScreenResponse),
  deleteFollowUpTiming: (key: string) => api(`/admin/follow-up-timing/${key}`, json('DELETE', {}), c.followUpScreenResponse),
  resetFollowUpDefault: (key: string) => api(`/admin/follow-up-timing/${key}/reset`, json('POST', {}), c.followUpScreenResponse),
  resetAllContactFollowUp: () => api('/admin/follow-up-timing/reset-all-contacts', json('POST', {}), c.followUpScreenResponse),
  contactFollowUp: (organizationId: string) => api(`/admin/organizations/${organizationId}/follow-up`, {}, c.contactFollowUpCard),
  setContactFollowUp: (organizationId: string, key: string, body: z.input<typeof c.setContactFollowUpRequest>) =>
    api(`/admin/organizations/${organizationId}/follow-up/${key}`, json('PUT', requestBody(c.setContactFollowUpRequest, body)), c.contactFollowUpCard),
  resetContactFollowUp: (organizationId: string, key?: string) =>
    api(`/admin/organizations/${organizationId}/follow-up${key ? `/${key}` : ''}`, json('DELETE', {}), c.contactFollowUpCard),
  markCallMissed: (organizationId: string) => api(`/admin/organizations/${organizationId}/call-missed`, json('POST', {}), c.callMissedResponse),
  /** "No show" on one booked call that has started: timeline note, follow-up task, and the rebooking rule's event. */
  markBookingNoShow: (uid: string) => api(`/admin/bookings/${encodeURIComponent(uid)}/no-show`, json('POST', {}), c.callMissedResponse),
  /** Items 3 or more business days overdue, most overdue first. */
  overdue: () => api('/admin/overdue', {}, c.overdueResponse),
  reminderSettings: (organizationId: string) => api(`/admin/reminders?organizationId=${encodeURIComponent(organizationId)}`, {}, c.reminderSettingsResponse),
  setReminderDays: (body: z.input<typeof c.setReminderDaysRequest>) =>
    api('/admin/reminders', json('POST', requestBody(c.setReminderDaysRequest, body)), c.reminderSettingsResponse),
  weeklyUpdates: (projectId: string) => api(`/admin/projects/${projectId}/weekly-updates`, {}, c.weeklyUpdatesResponse),
  publishWeeklyUpdate: (projectId: string, body: z.input<typeof c.publishWeeklyUpdateRequest>) =>
    api(`/admin/projects/${projectId}/weekly-updates`, json('POST', requestBody(c.publishWeeklyUpdateRequest, body)), c.weeklyUpdatesResponse),
  projectComments: (projectId: string) => api(`/admin/projects/${projectId}/comments`, {}, c.projectCommentsResponse),
  addProjectComment: (projectId: string, body: string) =>
    api(`/admin/projects/${projectId}/comments`, json('POST', requestBody(c.addRoundCommentRequest, { body })), c.projectCommentsResponse),
  commentRound: (roundId: string, body: string) =>
    api(`/admin/rounds/${roundId}/comments`, json('POST', requestBody(c.addRoundCommentRequest, { body })), c.deliverablesResponse),
  postRound: (deliverableId: string, body: z.input<typeof c.postRoundRequest>) =>
    api(`/admin/deliverables/${deliverableId}/rounds`, json('POST', requestBody(c.postRoundRequest, body)), c.deliverablesResponse),
  moveDeliverable: (id: string, to: { direction: 'up' | 'down' } | { toIndex: number }) =>
    api(`/admin/deliverables/${id}/move`, json('POST', requestBody(c.moveDeliverableRequest, to)), c.deliverablesResponse),
  approveDeliverable: (id: string) => api(`/admin/deliverables/${id}/approve`, json('POST', {}), c.deliverablesResponse),
  removeDeliverable: (id: string) => api(`/admin/deliverables/${id}`, json('DELETE', {}), c.deliverablesResponse),
  archiveClient: (id: string, archived: boolean) =>
    api(`/admin/organizations/${id}/archive`, json('POST', requestBody(c.archiveClientRequest, { archived })), c.okResponse),
  setApprover: (projectId: string, personId: string, totpCode: string) =>
    api(
      `/admin/projects/${projectId}/approver`,
      json('POST', requestBody(c.setApproverRequest, { personId, totpCode })),
      c.okResponse,
    ),
  setPeopleLimit: (id: string, peopleLimit: number, totpCode: string) =>
    api(
      `/admin/organizations/${id}/people-limit`,
      json('POST', requestBody(c.setPeopleLimitRequest, { peopleLimit, totpCode })),
      c.okResponse,
    ),
  addNote: (id: string, body: string) =>
    api(`/admin/organizations/${id}/project/notes`, json('POST', requestBody(c.noteRequest, { body })), c.addNoteResponse),
  updateNote: (noteId: string, body: string) =>
    api(`/admin/notes/${noteId}`, json('PATCH', requestBody(c.noteRequest, { body })), c.okResponse),
  deleteNote: (noteId: string) => api(`/admin/notes/${noteId}`, json('DELETE', {}), c.okResponse),
  getDefaultSteps: () => api('/admin/templates/default', {}, c.defaultStepsResponse),
  saveDefaultSteps: (items: StepItem[]) =>
    api('/admin/templates/default', json('PUT', requestBody(c.saveDefaultStepsRequest, { items })), c.okResponse),
  // Project templates (one step list per service), stage windows, intake answers
  templates: (stage: 'project' | 'onboarding' = 'project') => api(`/admin/templates${stage === 'onboarding' ? '?stage=onboarding' : ''}`, {}, c.templatesResponse).then((r) => r.templates),
  template: (id: string) => api(`/admin/templates/${id}`, {}, c.templateResponse),
  createTemplate: (body: z.input<typeof c.saveTemplateRequest>) =>
    api('/admin/templates', json('POST', requestBody(c.saveTemplateRequest, body)), c.saveTemplateResponse),
  saveTemplate: (id: string, body: z.input<typeof c.saveTemplateRequest>) =>
    api(`/admin/templates/${id}`, json('PUT', requestBody(c.saveTemplateRequest, body)), c.saveTemplateResponse),
  deleteTemplate: (id: string) => api(`/admin/templates/${id}`, json('DELETE', {}), c.okResponse),
  applyTemplate: (projectId: string, templateId: string, kickoffDate?: string) =>
    api(`/admin/projects/${projectId}/apply-template`, json('POST', requestBody(c.applyTemplateRequest, { templateId, kickoffDate })), c.applyTemplateResponse),
  addStep: (projectId: string, body: { title: string; type: StepType; forWhom: ForWhom; body?: string; link?: string | null; linkSlot?: LinkSlot | null; dueOn?: string | null }) =>
    api(`/admin/projects/${projectId}/steps`, json('POST', requestBody(c.addStepRequest, body)), c.addStepResponse),
  stageWindows: (projectId: string) => api(`/admin/projects/${projectId}/stage-windows`, {}, c.stageWindowsResponse).then((r) => r.windows),
  setStageWindow: (projectId: string, phase: (typeof c.STAGE_KEYS)[number], text: string) =>
    api(`/admin/projects/${projectId}/stage-windows/${phase}`, json('PUT', requestBody(c.setStageWindowRequest, { text })), c.stageWindowsResponse).then((r) => r.windows),
  intakeAnswers: (organizationId: string) => api(`/admin/organizations/${organizationId}/intake-answers`, {}, c.intakeAnswersResponse).then((r) => r.submissions),
  // Phase 3: step controls
  updateStep: (stepId: string, body: z.input<typeof c.updateStepRequest>) =>
    api(`/admin/steps/${stepId}`, json('PATCH', requestBody(c.updateStepRequest, body)), c.okResponse),
  /** One place up or down (keyboard), or to a place in the list counted from 0 (drag and drop). */
  resubmitStep: (stepId: string) => api(`/admin/steps/${stepId}/resubmit`, json('POST', {}), c.okResponse),
  moveStep: (stepId: string, to: { direction: 'up' | 'down' } | { toIndex: number }) =>
    api(`/admin/steps/${stepId}/move`, json('POST', requestBody(c.moveStepRequest, to)), c.okResponse),
  removeStep: (stepId: string, force = false) =>
    api(`/admin/steps/${stepId}/remove`, json('POST', requestBody(c.removeStepRequest, { force })), c.okResponse),
  signingCounter: (organizationId?: string) =>
    api(organizationId ? `/admin/organizations/${organizationId}/signing-counter` : '/admin/signing-counter', {}, c.signingCounterResponse),
  saveUploadItems: (stepId: string, items: { id?: string; label: string }[]) =>
    api(`/admin/steps/${stepId}/upload-items`, json('PUT', requestBody(c.saveUploadItemsRequest, { items })), c.uploadItemsResponse),
  stepComments: (stepId: string) =>
    api(`/admin/steps/${stepId}/comments`, {}, c.commentsResponse),
  addStepComment: (stepId: string, body: string) =>
    api(`/admin/steps/${stepId}/comments`, json('POST', requestBody(c.addCommentRequest, { body })), c.commentsResponse),
  setStepComments: (stepId: string, enabled: boolean) =>
    api(`/admin/steps/${stepId}/comments-on`, json('PUT', requestBody(c.setCommentsRequest, { enabled })), c.okResponse),
  markItemReceived: (itemId: string, received: boolean) =>
    api(`/admin/upload-items/${itemId}/received`, json('POST', requestBody(c.itemReceivedRequest, { received })), c.okResponse),
  // CRM Phase 1: leads, contacts and the pipeline
  crmBoard: () => api('/admin/pipeline/board', {}, c.crmBoardResponse).then((r) => r.cards),
  crmContacts: () => api('/admin/organizations', {}, c.crmContactsResponse).then((r) => r.contacts),
  crmRecord: (organizationId: string) => api(`/admin/organizations/${organizationId}`, {}, c.crmRecordResponse),
  crmAddLead: (body: z.input<typeof c.createLeadRequest>) =>
    api('/admin/organizations', json('POST', requestBody(c.createLeadRequest, body)), c.createLeadResponse),
  // Contacts import: check (dry run), import, past imports, undo
  crmImport: (body: z.input<typeof c.importContactsRequest>) =>
    api('/admin/organizations/imports', json('POST', requestBody(c.importContactsRequest, body)), c.importContactsResponse),
  crmImports: () => api('/admin/organizations/imports', {}, c.importBatchesResponse),
  crmUndoImport: (batchId: string) => api(`/admin/organizations/imports/${batchId}/undo`, json('POST', {}), c.undoImportResponse),
  // Today's few: suggestions only; one click adds one person to New
  crmTodaysFew: () => api('/admin/today/picks', {}, c.todaysFewResponse),
  crmAddTodaysFew: (organizationId: string, force = false) =>
    api('/admin/today/picks/add', json('POST', requestBody(c.addTodaysFewRequest, { organizationId, force })), c.addToPipelineResponse),
  // Marketing, Stage A: the list of social accounts (no platform calls)
  marketingAccounts: () => api('/admin/marketing/accounts', {}, c.marketingAccountsResponse).then((r) => r.accounts),
  marketingSaveAccount: (id: string | null, body: z.input<typeof c.saveMarketingAccountRequest>) =>
    api(id ? `/admin/marketing/accounts/${id}` : '/admin/marketing/accounts', json(id ? 'PUT' : 'POST', requestBody(c.saveMarketingAccountRequest, body)), c.marketingAccount),
  marketingRemoveAccount: (id: string) => api(`/admin/marketing/accounts/${id}`, json('DELETE', {}), c.okResponse),
  // Pipeline intake and limits: settings, add contacts to the board, quiet leads, batch stage move
  crmPipelineSettings: () => api('/admin/pipeline/settings', {}, c.pipelineSettingsResponse),
  crmBulkUpdateOrganizations: (body: z.input<typeof c.bulkUpdateOrganizationsRequest>) =>
    api('/admin/organizations/bulk-update', json('POST', requestBody(c.bulkUpdateOrganizationsRequest, body)), c.bulkUpdateOrganizationsResponse),
  crmAddToPipeline: (body: z.input<typeof c.addToPipelineRequest>) =>
    api('/admin/pipeline/add', json('POST', requestBody(c.addToPipelineRequest, body)), c.addToPipelineResponse),
  crmQuietLeads: () => api('/admin/quiet-leads', {}, c.quietLeadsResponse).then((r) => r.leads),
  crmMoveStages: (body: z.input<typeof c.moveStagesRequest>) =>
    api('/admin/pipeline/move', json('POST', requestBody(c.moveStagesRequest, body)), c.moveStagesResponse),
  crmInviteLead: (organizationId: string, body: NewClient) =>
    api(`/admin/organizations/${organizationId}/invite`, json('POST', requestBody(c.inviteLeadRequest, body)), c.createClientResponse),
  crmSetRfp: (organizationId: string, value: boolean) =>
    api(`/admin/organizations/${organizationId}/rfp`, json('POST', requestBody(c.setRfpRequest, { value })), c.setRfpResponse),
  crmMoveStage: (dealId: string, stage: c.CrmStage, lostReason?: string) =>
    api(`/admin/deals/${dealId}/stage`, json('POST', requestBody(c.moveStageRequest, { stage, lostReason })), c.okResponse),
  crmMarkProposalSent: (dealId: string, sent: boolean) =>
    api(`/admin/deals/${dealId}/proposal-sent`, json('POST', requestBody(c.proposalSentRequest, { sent })), c.proposalSentResponse),
  crmSetProposal: (dealId: string, value: number | null, url: string | null) =>
    api(`/admin/deals/${dealId}/proposal`, json('POST', requestBody(c.setProposalRequest, { value, url })), c.setProposalResponse),
  crmRevenue: () => api('/admin/revenue', {}, c.crmRevenueResponse),
  crmSetFollowUp: (dealId: string, followUpOn: string | null, nextStep: string) =>
    api(`/admin/deals/${dealId}/follow-up`, json('POST', requestBody(c.setFollowUpRequest, { followUpOn, nextStep })), c.okResponse),
  quickActions: () => api('/admin/quick-actions', {}, c.quickActionsResponse),
  quickActionSave: (body: z.input<typeof c.quickActionSaveRequest>) =>
    api('/admin/quick-actions', json('POST', requestBody(c.quickActionSaveRequest, body)), c.quickActionSaveResponse),
  quickActionDelete: (id: string) => api(`/admin/quick-actions/${id}`, json('DELETE', {}), c.quickActionDeleteResponse),
  crmAddNote: (organizationId: string, body: string) =>
    api(`/admin/organizations/${organizationId}/notes`, json('POST', requestBody(c.addCrmNoteRequest, { body })), c.okResponse),
  clientPreview: (organizationId: string, personId?: string) =>
    api(`/admin/organizations/${organizationId}/preview${personId ? `?personId=${encodeURIComponent(personId)}` : ''}`, {}, c.clientPreviewResponse),
  staffList: () => api('/admin/staff', {}, c.staffListResponse),
  staffAddAssistant: (email: string, totpCode: string) =>
    api('/admin/staff', json('POST', requestBody(c.addAssistantRequest, { email, totpCode })), c.addAssistantResponse),
  staffRemove: (id: string, totpCode: string) =>
    api(`/admin/staff/${id}/remove`, json('POST', requestBody(c.removeStaffRequest, { totpCode })), c.removePersonResponse),
  crmTasks: () => api('/admin/tasks', {}, c.crmTasksOverviewResponse),
  crmToday: () => api('/admin/today', {}, c.crmTodayResponse),
  crmAddTask: (body: z.input<typeof c.addTaskRequest>) =>
    api('/admin/tasks', json('POST', requestBody(c.addTaskRequest, body)), c.addTaskResponse),
  crmUpdateTask: (id: string, body: z.input<typeof c.updateTaskRequest>) =>
    api(`/admin/tasks/${id}`, json('PATCH', body), c.okResponse),
  crmSetTaskDone: (id: string, done: boolean) =>
    api(`/admin/tasks/${id}/done`, json('POST', requestBody(c.setTaskDoneRequest, { done })), c.okResponse),
  /** The Inbox: one row per client conversation. status = all | unread | waiting, q = search text. */
  inbox: (status: 'all' | 'unread' | 'waiting' = 'all', q = '') =>
    api(`/admin/inbox?${new URLSearchParams({ status, ...(q ? { q } : {}) })}`, {}, c.inboxListResponse),
  /** The Inbox table: single items (comments, messages, tasks), each with its own read and done mark. */
  inboxItems: (tab: c.InboxItemsTab = 'all', filter: c.InboxItemsFilter = 'open', q = '') =>
    api(`/admin/inbox/items?${new URLSearchParams({ tab, filter, ...(q ? { q } : {}) })}`, {}, c.inboxItemsResponse),
  inboxItemState: (id: string, state: { read?: boolean; done?: boolean }) =>
    api(`/admin/inbox/items/${id}/state`, json('POST', state), c.okResponse),
  inboxUpdateTask: (id: string, change: { title?: string; dueOn?: string | null; done?: boolean }) =>
    api(`/admin/inbox/tasks/${id}`, json('PUT', change), c.okResponse),
  inboxEditNote: (id: string, body: string) => api(`/admin/inbox/notes/${id}`, json('PUT', { body }), c.okResponse),
  inboxDeleteNote: (id: string) => api(`/admin/inbox/notes/${id}`, json('DELETE', {}), c.okResponse),
  inboxThread: (projectId: string) => api(`/admin/inbox/${projectId}`, {}, c.inboxThreadResponse),
  inboxRead: (projectId: string, read: boolean) => api(`/admin/inbox/${projectId}/read`, json('POST', { read }), c.okResponse),
  inboxDone: (projectId: string, done: boolean) => api(`/admin/inbox/${projectId}/done`, json('POST', { done }), c.okResponse),
  inboxNote: (projectId: string, body: string) =>
    api(`/admin/inbox/${projectId}/notes`, json('POST', requestBody(c.inboxNoteRequest, { body })), c.inboxNoteResponse),
  inboxMakeTask: (commentId: string, dueOn: string | null = null) =>
    api(`/admin/inbox/messages/${commentId}/task`, json('POST', { dueOn }), c.inboxTaskResponse),
  inboxTaskLinks: () => api('/admin/inbox/task-links', {}, c.inboxTaskLinksResponse),
  clientItems: () => api('/admin/notifications', {}, c.clientItemsResponse),
  clientItemsMark: (ids: string[], read: boolean) => api('/admin/notifications/read', json('POST', { ids, read }), c.okResponse),
  clientItemsDelete: (ids: string[]) => api('/admin/notifications/delete', json('POST', { ids }), c.okResponse),
  teamSummary: () => api('/admin/team/summary', {}, c.teamSummaryResponse),
  mutes: () => api('/admin/team/mutes', {}, c.mutesResponse),
  setMute: (kind: 'channel' | 'project', targetId: string, muted: boolean) => api('/admin/team/mutes', json('PUT', { kind, targetId, muted }), c.okResponse),
  /** A contact's comments (organizationId), a channel (channelId) or, with neither, General. */
  teamMessages: (organizationId?: string, channelId?: string) => {
    const q = organizationId ? `?organizationId=${encodeURIComponent(organizationId)}` : channelId ? `?channelId=${encodeURIComponent(channelId)}` : '';
    return api(`/admin/team/messages${q}`, {}, c.teamListResponse);
  },
  teamPost: (body: string, organizationId?: string, channelId?: string) =>
    api('/admin/team/messages', json('POST', requestBody(c.postTeamMessageRequest, { body, organizationId, channelId })), c.okResponse),
  teamReact: (messageId: string, emoji: ReactionEmoji) =>
    api(`/admin/team/messages/${messageId}/reactions`, json('POST', requestBody(c.reactRequest, { emoji })), c.reactResponse),
  teamCreateChannel: (name: string) =>
    api('/admin/team/channels', json('POST', requestBody(c.createChannelRequest, { name })), c.createChannelResponse),
  teamRenameChannel: (id: string, name: string) =>
    api(`/admin/team/channels/${id}`, json('PATCH', requestBody(c.renameChannelRequest, { name })), c.okResponse),
  teamArchiveChannel: (id: string) => api(`/admin/team/channels/${id}`, json('DELETE', {}), c.okResponse),
  /** Optional period: a deal counts in the month it was created. No year and no month means everything. */
  crmFunnel: (period: { year?: number | null; month?: number | null } = {}) => {
    const q = new URLSearchParams();
    if (period.year) q.set('year', String(period.year));
    if (period.month) q.set('month', String(period.month));
    return api(`/admin/funnel${q.size ? `?${q}` : ''}`, {}, c.crmFunnelResponse);
  },

  // Calendar (hub plan step 1b): each person's own iCal links, plus Cal.com calls.
  calendarEvents: (from: string, to: string) =>
    api(`/admin/calendar?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, {}, c.calendarEventsResponse),
  calendarAddLink: (url: string) =>
    api('/admin/calendar/links', json('POST', requestBody(c.addCalendarLinkRequest, { url })), c.calendarLink),
  calendarUpdateLink: (id: string, body: z.input<typeof c.updateCalendarLinkRequest>) =>
    api(`/admin/calendar/links/${id}`, json('PATCH', requestBody(c.updateCalendarLinkRequest, body)), c.calendarLink),
  calendarRemoveLink: (id: string) => api(`/admin/calendar/links/${id}`, json('DELETE', {}), c.okResponse),
  crmAddLink: (label: string) =>
    api('/admin/links', json('POST', requestBody(c.addLinkRequest, { label })), c.addLinkResponse),
  moveToProjectPhase: (projectId: string) =>
    api(`/admin/projects/${projectId}/phase`, json('POST', requestBody(c.movePhaseRequest, { to: 'project' })), c.okResponse),
};

/** Plain-language messages for the API's error codes. Never alarming, always a way forward. */
export function explain(code: string, field?: string): string {
  switch (code) {
    case 'ai_unavailable':
      return 'Claude did not answer. Nothing was saved and nothing was changed. Please try again in a minute.';
    case 'ai_refused':
      return 'Claude declined to answer this one. Try rewording the question.';
    case 'already_undone':
      return 'That import was already undone.';
    case 'undo_expired':
      return 'Imports can be undone for 7 days, and that time has passed.';
    case 'too_many_rows':
      return 'A file can have up to 2,000 rows. Split it and import the parts one at a time.';
    case 'round_closed':
      return 'That round is already closed.';
    case 'invoice_locked':
      return 'A sent or paid invoice keeps its amount and currency, and only a draft can be removed. For a different amount, add a new invoice.';
    case 'impact_note_required':
      return 'Write the impact note first: the extra time and the price, so the approver knows what they are approving.';
    case 'cr_approved':
      return 'This change request is approved, so its note and number are fixed. The only change left is marking it Done.';
    case 'cr_not_approved':
      return 'This change request is waiting for the approver. It can be marked Done after it is approved.';
    case 'invoice_needs_link':
      return 'Add a payment link or an invoice file first, so the client has something to open.';
    case 'not_your_turn':
      return 'This deliverable is with the client for review. You can post the next round after they decide.';
    case 'deliverable_locked':
      return 'This deliverable starts after the one before it is approved.';
    case 'has_rounds':
      return 'This deliverable already has a round, so that cannot change.';
    case 'file_in_use':
      return 'A round uses this file, so it cannot be removed.';
    case 'link_not_allowed':
      return 'This could not be posted as a link. Use a file instead.';
    case 'final_exists':
      return 'This project already has a final delivery. Change that one first.';
    case 'already_approved':
      return 'An approved deliverable cannot be changed.';
    case 'email_in_use':
      return 'That email address already belongs to someone in the portal. Each person can belong to one client only.';
    case 'channel_exists':
      return 'A channel with that name already exists. Choose a different name.';
    case 'already_staff':
      return 'That person is already on your team.';
    case 'quick_action_limit':
      return 'You can keep up to 30 saved quick actions. Remove one first.';
    case 'people_limit':
      return "This would go over the client's people limit. Raise the limit first, or remove someone.";
    case 'limit_below_active':
      return 'The limit cannot be lower than the number of people who have access now.';
    case 'portal_email':
      return 'This person signs in with that email, so it cannot change here. To use a new email, remove their access and add them again.';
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
    case 'link_missing':
      return 'Add the link first, then send this step to the client.';
    case 'provider_required':
      return 'Choose which signing tool this agreement link is from (PandaDoc or Documenso).';
    case 'info_step':
      return 'Information steps are always shown as done; there is nothing to change.';
    case 'step_has_history':
      return 'Something already happened on this step, so it was not removed. Confirm the warning to remove it anyway.';
    case 'invalid_title':
      return PROBLEMS.typeATitleForThe2;
    case 'steps_open':
      return 'Some steps are still open. Mark each one done or skip it first.';
    case 'wrong_phase':
      return 'This project has already moved on from onboarding.';
    case 'wrong_step_type':
      return 'That does not apply to this kind of step.';
    case 'name_mismatch':
      return 'The name you typed does not match. Type the client name exactly as shown.';
    case 'project_open':
      return 'This client already has an open project. Close it first to start a new one.';
    case 'not_a_client':
      return 'This contact is still a lead. Use Invite to portal to set them up as a client first.';
    case 'client_archived':
      return 'This client is archived. Restore them from Contacts, Past clients first.';
    case 'approver_required':
      return 'Choose a person with portal access as the approver.';
    case 'already_closed':
      return 'This project is already closed.';
    case 'connector_off':
      return 'The Claude connector is switched off. Switch it on first.';
    case 'outreach_paused':
      return 'Outreach is paused. Switch it on in the Reach out window first.';
    case 'outreach_cap':
      return 'Today\'s outreach limit is reached. More drafts can be made tomorrow, or raise the limit.';
    case 'do_not_contact':
      return 'That contact is marked do not contact.';
    case 'template_in_use':
      return 'A rule still uses this email. Change or remove that rule first.';
    case 'not_owner':
    case 'forbidden':
      return 'Only the owner can change this. You can read everything and comment.';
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
    organizationName: 'organization name',
    contactName: 'contact name',
    followUpOn: 'follow-up date',
    body: 'note',
    totpCode: 'authenticator code',
    peopleLimit: 'people limit',
  };
  return labels[field] ?? field;
}

export const STEP_TYPE_LABEL: Record<StepType, string> = {
  info: 'Information',
  external_link: 'Client action',
  upload_request: 'Send documents',
  acknowledge: 'Review and approve',
  approval: 'Review and approve',
};

export const FOR_WHOM_LABEL: Record<ForWhom, string> = {
  client_team: 'Client team',
  approver: 'Named approver',
  owner: `You (${site.ownerFirstName})`,
};

export const LINK_SLOT_LABEL: Record<LinkSlot, string> = {
  agreement: 'Services Agreement signing link',
  deposit_invoice: 'Deposit invoice link',
  kickoff: 'Kickoff booking link (Cal.com)',
};

export { formatDate, formatDateTime } from './format';

export const STATUS_LABEL: Record<ClientSummary['status'], string> = {
  draft: 'Draft (not invited yet)',
  active: 'Invited',
  closed: 'Closed',
};

/**
 * One plain status for a client, from what is already known: not invited, invitation pending (nobody has signed in),
 * then the project's phase once someone has. "Invited" alone told the owner nothing about the client.
 */
export type ClientStageTone = 'notinvited' | 'pending' | 'signedin' | 'onboarding' | 'project' | 'projectclosed' | 'closed';
export function clientProgress(c: { status: 'draft' | 'active' | 'closed'; signedIn: boolean; phase: 'onboarding' | 'project' | 'closed' | null }): { label: string; tone: ClientStageTone } {
  if (c.status === 'closed') return { label: 'Closed', tone: 'closed' };
  if (c.status === 'draft') return { label: 'Not invited yet', tone: 'notinvited' };
  if (!c.signedIn) return { label: 'Invitation pending', tone: 'pending' };
  if (c.phase === 'closed') return { label: 'Project closed', tone: 'projectclosed' };
  if (c.phase === 'project') return { label: 'Project in progress', tone: 'project' };
  if (c.phase === 'onboarding') return { label: 'Onboarding in progress', tone: 'onboarding' };
  return { label: 'Signed in, no project yet', tone: 'signedin' };
}

export const ACTIVITY_LABEL: Record<string, string> = {
  client_created: 'Client added',
  client_renamed: 'Client renamed',
  invitation_sent: 'Invitation sent',
  invitation_resent: 'Invitation sent again',
  person_added: 'Person added',
  person_removed: 'Access removed',
  approver_changed: 'Approver changed',
  people_limit_changed: 'People limit changed',
  step_done: 'Step done',
  step_skipped: 'Step skipped',
  step_reopened: 'Step reopened',
  step_added: 'Step added',
  step_edited: 'Step edited',
  step_moved: 'Step moved',
  step_removed: 'Step removed',
  step_link_changed: 'Step link changed',
  step_link_opened: 'Client opened the link',
  step_acknowledged: 'Client confirmed the review',
  step_approved: 'Client approved',
  step_changes_requested: 'Client asked for changes',
  step_resubmitted: 'Sent for review again',
  upload_items_saved: 'Document list saved',
  item_received: 'Document received',
  item_still_needed: 'Document back to still needed',
  phase_changed: 'Moved to the Project phase',
  person_reactivated: 'Access given back',
  comment_added: 'Comment on a step',
  client_archived: 'Client archived (now a past client, portal access ended)',
  project_closed: 'Project closed',
  client_restored: 'Client restored',
  client_deleted: 'Client deleted for good',
  project_started: 'Project started',
  file_removed_by_client: 'Client removed a file',
  file_renamed_by_client: 'Client renamed a file',
  link_added_by_client: 'Client added a link in Files',
  link_removed_by_client: 'Client removed a link in Files',
  link_removed: 'Link removed from Files',
  first_sign_in: 'First sign-in',
  lead_created: 'Lead added',
  lead_invited: 'Lead set up as a client',
  crm_note_added: 'Sales note added',
  crm_task_added: 'Task added',
  deal_stage_changed: 'Deal stage changed',
};

/** How a step stands, from the owner's side. */
export const ADMIN_STATE_LABEL: Record<StepState, string> = {
  not_started: 'Waiting on the client',
  waiting_on_owner: 'Your turn',
  in_progress: 'In progress',
  locked: 'Can start after an earlier step',
  done: 'Done',
  skipped: 'Skipped',
};

/** The word and tint for a step's badge: "Your turn" and "Waiting on the client" each have their own tint. */
export function stepBadge(s: Step): { word: string; tone: 'waiting' | 'working' | 'plain' } {
  if (s.type === 'info') return { word: 'Shown to the client', tone: 'plain' };
  // Only Mark paid makes an invoice paid. A skipped invoice says so, so it never reads like a paid one.
  if (s.linkSlot === 'deposit_invoice' && s.status === 'done') return { word: 'Paid', tone: 'plain' };
  if (s.linkSlot === 'deposit_invoice' && s.status === 'skipped') return { word: 'Skipped, not paid', tone: 'plain' };
  // A review the client asked changes on is the owner's turn; a review not yet decided is the client's.
  if (s.changesRequested && s.state === 'waiting_on_owner') return { word: 'Changes requested', tone: 'waiting' };
  if ((s.type === 'approval' || s.type === 'acknowledge') && s.state === 'not_started') return { word: 'Waiting for approval', tone: 'working' };
  if (s.type === 'upload_request' && s.state === 'waiting_on_owner') return { word: 'Waiting on the client', tone: 'working' };
  if (s.state === 'waiting_on_owner') return { word: 'Your turn', tone: 'waiting' };
  if (s.state === 'not_started') return { word: 'Waiting on the client', tone: 'working' };
  return { word: ADMIN_STATE_LABEL[s.state], tone: 'plain' };
}

export const PROVIDER_LABEL: Record<SigningProvider, string> = { pandadoc: 'PandaDoc', documenso: 'Documenso' };
