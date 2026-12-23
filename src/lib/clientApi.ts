// Typed calls to the client endpoints (trts-hub-service, README
// "Steps and onboarding"). The API decides who the person is from the session
// cookie; nothing here sends an organization or project id.
import type { z } from 'zod';
import { api, requestBody } from './api';
import * as c from '../contract';

export type { ClientStep, ClientSteps, Overview, StepState, UploadItem } from '../contract';

const post = (body: unknown = {}) => ({ method: 'POST', body });

export const clientApi = {
  overview: () => api('/me/overview', {}, c.overviewResponse),
  steps: () => api('/me/steps', {}, c.clientStepsResponse),
  /** Note that the person opened the step's link (it opens in a new tab). */
  opened: (stepId: string) => api(`/me/steps/${stepId}/opened`, post(), c.okResponse),
  /** Review and approve: approve it, or ask for changes with a note. */
  decide: (stepId: string, body: { decision: 'approve' | 'changes'; comment?: string }) => api(`/me/steps/${stepId}/decide`, post(body), c.okResponse),
  /** Actions the owner asked this client to do. */
  actions: () => api('/me/actions', {}, c.actionsResponse),
  completeAction: (id: string) => api(`/me/actions/${id}/done`, post(), c.okResponse),
  /** The deliverables of this client's current project, in order. Empty during onboarding. */
  deliverables: () => api('/me/deliverables', {}, c.clientDeliverablesResponse),
  /** Note that this person opened a round (recorded once per person). */
  /** The named approver decides the open round. Request changes needs a comment. */
  decideRound: (roundId: string, outcome: 'approved' | 'changes_requested', comment = '') =>
    api(`/me/rounds/${roundId}/decision`, post({ outcome, comment }), c.clientDeliverablesResponse),
  commentRound: (roundId: string, body: string) =>
    api(`/me/rounds/${roundId}/comments`, post({ body }), c.clientDeliverablesResponse),
  /** Sent and paid invoices of this client's organization, read only. */
  invoices: () => api('/me/invoices', {}, c.clientInvoicesResponse),
  /** Requirements of this client's current project, and whether this person approves change requests. */
  requirements: () => api('/me/requirements', {}, c.clientRequirementsResponse),
  addRequirement: (body: z.input<typeof c.addRequirementRequest>) =>
    api('/me/requirements', post(requestBody(c.addRequirementRequest, body)), c.clientRequirementsResponse),
  commentRequirement: (id: string, body: string) => api(`/me/requirements/${id}/comments`, post({ body }), c.clientRequirementsResponse),
  /** Only the named approver. */
  approveRequirement: (id: string) => api(`/me/requirements/${id}/approve`, post(), c.clientRequirementsResponse),
  /** The bell: this person's notifications (newest first) and how many are unread. */
  notifications: () => api('/me/notifications', {}, c.notificationsResponse),
  /** Mark one notification read, or all of them when no id is given. */
  readNotifications: (notificationId?: string) =>
    api('/me/notifications/read', post(requestBody(c.readNotificationsRequest, notificationId ? { notificationId } : {})), c.notificationsResponse),
  /** Tell us about a problem only we can fix. We email it to support; the client never needs a mail app. */
  sendProblemReport: (body: z.input<typeof c.problemReportRequest>) =>
    api('/me/problem-report', post(requestBody(c.problemReportRequest, body)), c.okResponse),
  stagePlan: () => api('/me/stage-plan', {}, c.stagePlanResponse),
  stageEmail: () => api('/me/stage-email', {}, c.stageEmailSetting),
  setStageEmail: (choice: (typeof c.STAGE_EMAIL_CHOICES)[number]) =>
    api('/me/stage-email', { method: 'PUT', body: requestBody(c.setStageEmailRequest, { choice }) }, c.stageEmailSetting),
  reminders: () => api('/me/reminders', {}, c.remindersSetting),
  setReminders: (on: boolean) => api('/me/reminders', { method: 'PUT', body: requestBody(c.setRemindersRequest, { on }) }, c.remindersSetting),
  /** The "This week" notes of this client's current project, newest first. */
  weeklyUpdates: () => api('/me/weekly-updates', {}, c.weeklyUpdatesResponse),
  /** The project conversation: questions that belong to no deliverable. */
  projectComments: () => api('/me/project-comments', {}, c.projectCommentsResponse),
  addProjectComment: (body: string) => api('/me/project-comments', post({ body }), c.projectCommentsResponse),
  roundViewed: (roundId: string) => api(`/me/rounds/${roundId}/viewed`, post(), c.okResponse),
  /** The comment thread on a step. enabled is false while the owner has it off. */
  comments: (stepId: string) => api(`/me/steps/${stepId}/comments`, {}, c.commentsResponse),
  addComment: (stepId: string, body: string) =>
    api(`/me/steps/${stepId}/comments`, { method: 'POST', body: { body } }, c.commentsResponse),
};
