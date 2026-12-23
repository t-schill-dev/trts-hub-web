/** The business health check on Today: three counts (open projects, open leads, open invoices), each with one thing that is
 *  going well and one thing worth a look. It states facts in plain words: no scores, no red, no targets. A line is left
 *  out when there is nothing true to say, so a quiet week never reads as a failure. Days are plain YYYY-MM-DD. */
import type { CrmContactRow, InvoiceRecord, ProjectOverviewRow } from '../contract';

/** One slice of a row's bar. `good` is going well, `look` is worth a look, `plain` is neither. */
export type Segment = { label: string; count: number; tone: 'good' | 'plain' | 'look' };
export type HealthTile = {
  segments: Segment[];
  key: 'projects' | 'leads' | 'money';
  label: string;
  count: number;
  unit: string;
  good: string | null;
  look: string | null;
  to: string;
  linkText: string;
};

const OPEN_LEAD_STAGES = new Set(['to_contact', 'contacted', 'meeting_scheduled', 'no_show', 'in_conversation', 'proposal_sent', 'rfp_applied']);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

export function projectsTile(rows: ProjectOverviewRow[]): HealthTile {
  const total = rows.length;
  const overdue = rows.filter((r) => r.overdueSteps > 0).length;
  const onTrack = total - overdue;
  const you = rows.filter((r) => r.waitingOn === 'owner').length;
  const client = rows.filter((r) => r.waitingOn === 'client').length;
  let good: string | null = null;
  if (total && !overdue) good = total === 1 ? 'Nothing is overdue.' : `All ${total} have nothing overdue.`;
  else if (onTrack) good = `${onTrack} of ${total} have nothing overdue.`;
  else if (client) good = `${plural(client, 'project is', 'projects are')} waiting on the client, not on you.`;
  let look: string | null = null;
  if (overdue) look = `${plural(overdue, 'project has', 'projects have')} overdue steps.`;
  else if (you) look = `${plural(you, 'project is', 'projects are')} waiting on you.`;
  const waitingNoOverdue = rows.filter((r) => r.overdueSteps === 0 && r.waitingOn === 'owner').length;
  const segments: Segment[] = [
    { label: 'Nothing overdue', count: onTrack - waitingNoOverdue, tone: 'good' },
    { label: 'Waiting on you', count: waitingNoOverdue, tone: 'plain' },
    { label: 'Overdue steps', count: overdue, tone: 'look' },
  ];
  return { segments, key: 'projects', label: 'Open projects', count: total, unit: total === 1 ? 'project' : 'projects', good, look, to: 'admin-projects', linkText: 'See projects' };
}

export function leadsTile(rows: CrmContactRow[], today: string, dayOf: (iso: string) => string): HealthTile {
  const open = rows.filter((c) => c.active && c.lifecycle === 'lead' && c.stage && OPEN_LEAD_STAGES.has(c.stage));
  const proposals = open.filter((c) => c.stage === 'proposal_sent').length;
  const newWeek = open.filter((c) => c.createdAt && daysBetween(dayOf(c.createdAt), today) <= 7).length;
  const touched = open.filter((c) => c.lastActivityAt && daysBetween(dayOf(c.lastActivityAt), today) <= 14).length;
  const overdue = open.filter((c) => c.followUpOn && c.followUpOn < today).length;
  const noDate = open.filter((c) => c.stage !== 'to_contact' && !c.followUpOn).length;
  const fresh = open.filter((c) => c.stage === 'to_contact').length;
  let good: string | null = null;
  if (proposals) good = `${plural(proposals, 'proposal is', 'proposals are')} out with prospects.`;
  else if (newWeek) good = `${newWeek} new in the last 7 days.`;
  else if (touched) good = `${touched} of ${open.length} had activity in the last 2 weeks.`;
  let look: string | null = null;
  if (overdue) look = `${plural(overdue, 'follow-up is', 'follow-ups are')} past its date.`;
  else if (noDate) look = `${plural(noDate, 'lead has', 'leads have')} no follow-up date yet.`;
  else if (fresh) look = `${plural(fresh, 'lead is', 'leads are')} new and not yet contacted.`;
  const onSchedule = open.filter((c) => c.followUpOn && c.followUpOn >= today).length;
  const segments: Segment[] = [
    { label: 'Follow-up on schedule', count: onSchedule, tone: 'good' },
    { label: 'No date yet', count: open.length - onSchedule - overdue, tone: 'plain' },
    { label: 'Past its date', count: overdue, tone: 'look' },
  ];
  return { segments, key: 'leads', label: 'Open leads', count: open.length, unit: open.length === 1 ? 'lead' : 'leads', good, look, to: 'admin-pipeline', linkText: 'See the pipeline' };
}

/** Invoices sent to clients. Drafts are not counted (nothing has been asked of anyone yet). Paid counts the last 30 days so
 *  old history never swamps the ring. Slices are invoice counts, since amounts can be in different currencies. */
export function moneyTile(invoices: InvoiceRecord[], today: string): HealthTile {
  const sent = invoices.filter((i) => i.status === 'sent');
  const pastDue = sent.filter((i) => i.overdue).length;
  const paidRecently = invoices.filter((i) => i.status === 'paid' && i.paidOn && daysBetween(i.paidOn, today) >= 0 && daysBetween(i.paidOn, today) <= 30).length;
  const waiting = sent.length - pastDue;
  return {
    key: 'money', label: 'Open invoices', count: sent.length, unit: sent.length === 1 ? 'invoice' : 'invoices',
    segments: [
      { label: 'Paid in 30 days', count: paidRecently, tone: 'good' },
      { label: 'Sent, not yet due', count: waiting, tone: 'plain' },
      { label: 'Past due', count: pastDue, tone: 'look' },
    ],
    good: paidRecently ? `${plural(paidRecently, 'invoice was', 'invoices were')} paid in the last 30 days.` : null,
    look: pastDue ? `${plural(pastDue, 'invoice is', 'invoices are')} past due.` : null,
    to: 'admin-accounting-invoices', linkText: 'See invoices',
  };
}
