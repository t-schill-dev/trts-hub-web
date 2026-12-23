// Words for the Automations screen: a rule reads like a sentence, built from the same small fixed lists the
// API accepts. No free text goes into a sentence except the names the owner typed (a source, a tag, a task).
import type { z } from 'zod';
import type { automationLogRow, automationRule } from '../contract';

export type AutomationRule = z.output<typeof automationRule>;
export type AutomationLogRow = z.output<typeof automationLogRow>;
export type Trigger = AutomationRule['trigger'];
export type Action = AutomationRule['action'];

export const TRIGGER_LABEL: Record<Trigger, string> = {
  lead_stage: 'a lead moves to a stage',
  call_booked: 'a discovery call is booked',
  proposal_sent: 'a proposal is sent',
  step_done: 'a portal step is completed',
  deliverable_approved: 'a deliverable is approved',
  project_closed: 'a project is closed',
  invoice_sent: 'an invoice is marked sent',
  invoice_paid: 'an invoice is marked paid',
  call_cancelled: 'a call is cancelled',
  call_missed: 'you mark a call as missed',
  deal_quiet: 'a deal goes quiet',
  file_uploaded: 'a client uploads a file',
  step_overdue: 'a step waiting on a client passes its date',
  client_message: 'a client sends a message',
  stage_completed: 'a project stage is completed (all its steps are done)',
};
export const ACTION_LABEL: Record<Action, string> = {
  send_email: 'send an email',
  create_task: 'create a task on Today',
  notify_owner: 'notify me (bell and email)',
  change_stage: 'move the project to the next stage',
  add_steps_from_template: 'add the steps from a step list',
};
export const STAGE_WORDS: Record<string, string> = {
  to_contact: 'New', contacted: 'Contacted', meeting_scheduled: 'Call booked', no_show: 'No show', in_conversation: 'Qualified',
  proposal_sent: 'Proposal sent', won: 'Won', nurture: 'Nurture', lost: 'Lost',
};
export const STAGES = Object.keys(STAGE_WORDS);
/** The two stages a "deal goes quiet" rule can watch. */
export const QUIET_STAGES = ['in_conversation', 'proposal_sent'];
/** Triggers that carry a stage. */
export const hasStage = (t: Trigger) => t === 'lead_stage' || t === 'deal_quiet';
const LEAD_STAGES = ['to_contact', 'contacted', 'meeting_scheduled', 'no_show'];
const day = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

/** "When a proposal is sent, wait 5 days, then send the email "Name"." One sentence per rule. */
export function ruleSentence(r: Pick<AutomationRule, 'trigger' | 'triggerStage' | 'waitDays' | 'condLifecycle' | 'condStage' | 'condSource' | 'condTag' | 'action' | 'templateName' | 'taskTitle'> & { actionTemplateName?: string | null }): string {
  const when = `When ${TRIGGER_LABEL[r.trigger]}${hasStage(r.trigger) && r.triggerStage ? `: ${STAGE_WORDS[r.triggerStage] ?? r.triggerStage}` : ''}`;
  const conditions: string[] = [];
  // A condition that only repeats the trigger adds nothing, so it is left out of the sentence.
  const stageTrigger = hasStage(r.trigger) ? r.triggerStage : null;
  const repeatsLifecycle = r.condLifecycle === 'lead' && !!stageTrigger && LEAD_STAGES.includes(stageTrigger);
  if (r.condLifecycle && !repeatsLifecycle) conditions.push(`the contact is a ${r.condLifecycle}`);
  if (r.condStage && r.condStage !== stageTrigger) conditions.push(`their stage is ${STAGE_WORDS[r.condStage] ?? r.condStage}`);
  if (r.condSource) conditions.push(`the source is "${r.condSource}"`);
  if (r.condTag) conditions.push(`the tag is "${r.condTag}"`);
  const wait = r.waitDays > 0 ? `wait ${day(r.waitDays)}${r.trigger === 'call_booked' ? ' after the call' : ''}` : 'right away';
  const then =
    r.action === 'send_email' ? `send the email "${r.templateName ?? 'no email chosen'}"`
    : r.action === 'create_task' ? `create the task ${r.taskTitle ? `"${r.taskTitle}"` : '(no task text)'} on Today`
    : r.action === 'change_stage' ? 'move the project to the Project stage'
    : r.action === 'add_steps_from_template' ? `add the steps from "${r.actionTemplateName ?? 'no step list chosen'}"`
    : 'tell me (bell and email)';
  return `${when}${conditions.length ? `, and ${conditions.join(' and ')}` : ''}. Then ${wait}, and ${then}.`;
}

type Brief = Omit<Parameters<typeof ruleSentence>[0], 'actionTemplateName'>;
/** The short "When" cell of the rules table: the trigger, with the stage if it has one. */
export function whenWords(r: Brief): string {
  const t = TRIGGER_LABEL[r.trigger];
  return `${t.charAt(0).toUpperCase()}${t.slice(1)}${hasStage(r.trigger) && r.triggerStage ? `: ${STAGE_WORDS[r.triggerStage] ?? r.triggerStage}` : ''}`;
}
/** Only if: the optional conditions, or an empty string when there are none. */
export function onlyIfWords(r: Brief): string {
  const c: string[] = [];
  if (r.condLifecycle) c.push(`a ${r.condLifecycle}`);
  if (r.condStage) c.push(`stage ${STAGE_WORDS[r.condStage] ?? r.condStage}`);
  if (r.condSource) c.push(`source "${r.condSource}"`);
  if (r.condTag) c.push(`tag "${r.condTag}"`);
  return c.join(', ');
}
/** The short "Then" cell: the wait and the action. */
export function thenWords(r: Brief & { actionTemplateName?: string | null }): string {
  const wait = r.waitDays > 0 ? `After ${day(r.waitDays)}${r.trigger === 'call_booked' ? ' (from the call)' : ''}` : 'Right away';
  const what =
    r.action === 'send_email' ? `send "${r.templateName ?? 'no email chosen'}"`
    : r.action === 'create_task' ? `task "${r.taskTitle ?? '(no text)'}"`
    : r.action === 'change_stage' ? 'move to the Project stage'
    : r.action === 'add_steps_from_template' ? `add steps from "${r.actionTemplateName ?? 'no step list chosen'}"`
    : 'tell me';
  return `${wait}: ${what}`;
}

export const RESULT_WORDS: Record<AutomationLogRow['result'], string> = {
  sent: 'Email sent',
  task_created: 'Task created',
  owner_notified: 'You were notified',
  skipped: 'Skipped',
  failed: 'Failed',
  stage_changed: 'Project moved to the next stage',
  steps_added: 'Steps added',
};
export const REASON_WORDS: Record<string, string> = {
  do_not_contact: 'the contact is marked do not contact',
  not_opted_in: 'this lead has not reached out or booked a call',
  no_email: 'there is no email address on file',
  no_contact: 'the contact was not found',
  rule_off: 'the rule was switched off',
  call_cancelled: 'the call was cancelled',
  no_follow_up: 'this contact is set to no follow-up for this',
  stage_changed: 'the deal is no longer in that stage',
  already_rebooked: 'they have booked a new call',
  no_longer_quiet: 'the deal has had activity since',
  follow_up_date_set: 'a follow-up date is set on the deal',
  already_done: 'this rule already ran for this contact',
  gave_up_after_3_tries: 'the email could not be sent after 3 tries',
  step_no_longer_waiting: 'the step was done or is no longer waiting on the client',
  steps_open: 'the project still has steps to finish',
  wrong_phase: 'the project is not in the stage this moves it from',
  no_project: 'there is no open project for this contact',
  not_available: 'adding steps from a list is not switched on yet',
};
export const reasonWords = (reason: string | null) => (reason ? (REASON_WORDS[reason] ?? 'a safety rule') : '');

/** What the owner sees for the run log: the result in words, with the reason after it for a skip or a failure. */
export const resultLine = (row: Pick<AutomationLogRow, 'result' | 'reason'>) =>
  row.reason ? `${RESULT_WORDS[row.result]}: ${reasonWords(row.reason)}` : RESULT_WORDS[row.result];
