// Typed calls to the client endpoints (trts-client-portal-service, README
// "Steps and onboarding"). The API decides who the person is from the session
// cookie; nothing here sends an organization or project id.
import { api } from './api';
import * as c from '../contract';

export type { ClientStep, ClientSteps, Overview, StepState, UploadItem } from '../contract';

const post = (body: unknown = {}) => ({ method: 'POST', body });

export const clientApi = {
  overview: () => api('/me/overview', {}, c.overviewResponse),
  steps: () => api('/me/steps', {}, c.clientStepsResponse),
  acknowledge: (stepId: string) => api(`/me/steps/${stepId}/acknowledge`, post(), c.okResponse),
  /** Note that the person opened the step's link (it opens in a new tab). */
  opened: (stepId: string) => api(`/me/steps/${stepId}/opened`, post(), c.okResponse),
};
