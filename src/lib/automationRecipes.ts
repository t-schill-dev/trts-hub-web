// Recipes: ready-made rules for the Automations screen. Choosing one fills the new-rule form; nothing is saved until
// the owner presses Save, and every new rule starts Off. A recipe that sends an email names the starter email it
// wants; if the owner has renamed or removed it, the form simply asks them to pick one.
import type { Action, Trigger } from './automationWords';

export interface Recipe {
  id: string;
  title: string;
  /** One calm sentence for the card. */
  about: string;
  name: string;
  trigger: Trigger;
  triggerStage?: string;
  waitDays: number;
  /** Timing row the rule follows, when it has one. */
  timingKey?: string;
  action: Action;
  /** Name of the starter email to pick. */
  templateName?: string;
  taskTitle?: string;
  actionConfig?: { phase: 'project' };
  /** Wording for the card: what it does for clients. */
  clientNote?: string;
}

export const RECIPES: Recipe[] = [
  {
    id: 'stage-notify', title: 'Tell me when a stage is done', about: 'You get a bell and an email when every step of a project stage is finished.',
    name: 'Tell me when a stage is completed', trigger: 'stage_completed', waitDays: 0, action: 'notify_owner',
  },
  {
    id: 'stage-next', title: 'Start the next stage', about: 'When every step of the first stage is done, the project moves on to the Project stage.',
    name: 'Start the next stage when a stage is completed', trigger: 'stage_completed', waitDays: 0, action: 'change_stage', actionConfig: { phase: 'project' },
  },
  {
    id: 'message-task', title: 'A task when a client writes', about: 'A client message adds a task to Today, so a reply does not get lost.',
    name: 'Task when a client message arrives', trigger: 'client_message', waitDays: 0, action: 'create_task', taskTitle: 'Reply to {organization}',
  },
  {
    id: 'step-staff', title: 'Tell me when a client step has passed its date', about: 'A bell and an email to you only, a couple of days after a step waiting on a client passes its date. Nothing goes to the client.',
    name: 'Tell me when a client step has passed its date', trigger: 'step_overdue', waitDays: 2, timingKey: 'step_nudge', action: 'notify_owner',
  },
  {
    id: 'step-nudge', title: 'A gentle nudge for a waiting step', about: 'One kind reminder to the client, a couple of days after a step passes its date. Never more than one for a step.',
    name: 'Gentle nudge about a waiting step', trigger: 'step_overdue', waitDays: 2, timingKey: 'step_nudge', action: 'send_email',
    templateName: 'Gentle nudge about a waiting step', clientNote: 'One email per step, in calm words.',
  },
  {
    id: 'file-notify', title: 'Tell me when a file arrives', about: 'You get a bell and an email when a client uploads a file.',
    name: 'Tell me when a file is uploaded', trigger: 'file_uploaded', waitDays: 0, action: 'notify_owner',
  },
  {
    id: 'proposal-checkin', title: 'Check in after a proposal', about: 'A short, friendly email a few days after you send a proposal.',
    name: 'Follow up after a proposal is sent', trigger: 'proposal_sent', waitDays: 5, timingKey: 'proposal_checkin', action: 'send_email',
    templateName: 'Follow-up after a proposal is sent',
  },
];
