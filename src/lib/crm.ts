// Words for the CRM screens (stages, status) and the follow-up tone.
import type { CrmStage, Lifecycle, Origin, PortalStage } from '../contract';
import { PHASES } from '../copy/client';
import { site } from '../config/site';

// The simple lifecycle (docs/client-lifecycle.md): a contact's category comes from
// what has happened, never from who reached out first (that is the origin).
export const STAGE_LABEL: Record<CrmStage, string> = {
  to_contact: 'New',
  contacted: 'Contacted',
  meeting_scheduled: 'Get to know call',
  no_show: 'No show',
  in_conversation: 'Qualified',
  proposal_sent: 'Proposal',
  won: 'Won',
  nurture: 'Nurture',
  lost: 'Lost',
  rfp_applied: 'RFP applied',
  rfp_expired: 'RFP expired',
};
export type Category = 'lead' | 'opportunity' | 'client' | 'past_client' | 'later' | 'closed';
export const CATEGORY_LABEL: Record<Category, string> = {
  lead: 'Lead', opportunity: 'Opportunity', client: 'Client', past_client: 'Past client', later: 'Later', closed: 'Lost',
};
/** Which category a stage belongs to. Nurture is Later (as on the board and the Later tab); Lost is closed. */
export const STAGE_CATEGORY: Record<CrmStage, Category> = {
  to_contact: 'lead', contacted: 'lead', meeting_scheduled: 'lead', no_show: 'lead',
  in_conversation: 'opportunity', proposal_sent: 'opportunity',
  won: 'client', nurture: 'later', lost: 'closed',
  rfp_applied: 'opportunity', rfp_expired: 'closed',
};
/** A record's category: clients and past clients by lifecycle, leads by their deal's stage. */
export function categoryOf(lifecycle: Lifecycle, stage: CrmStage | null): Category {
  if (lifecycle !== 'lead') return lifecycle;
  return stage ? STAGE_CATEGORY[stage] : 'lead';
}
/** Board columns, grouped by category. */
export const BOARD_GROUPS: { category: Category; label: string; stages: CrmStage[] }[] = [
  { category: 'lead', label: 'Lead', stages: ['to_contact', 'contacted', 'meeting_scheduled', 'no_show'] },
  { category: 'opportunity', label: 'Opportunity', stages: ['in_conversation', 'proposal_sent'] },
  { category: 'client', label: 'Client', stages: ['won'] },
  { category: 'later', label: 'Later', stages: ['nurture'] },
];
export const BOARD_STAGES: CrmStage[] = ['to_contact', 'contacted', 'meeting_scheduled', 'no_show', 'in_conversation', 'proposal_sent', 'won'];
export const OTHER_STAGES: CrmStage[] = ['nurture'];
/** Every stage a deal can be moved to, in order. */
export const MOVE_STAGES: CrmStage[] = [...BOARD_STAGES, ...OTHER_STAGES, 'lost'];
/** A contact with the RFP label uses its own stages. Lost needs a reason, so it is asked for like everywhere else. */
export const RFP_STAGES: CrmStage[] = ['rfp_applied', 'rfp_expired', 'won', 'lost'];
/** Where a card can be dropped: any other column, forward or back, from any column. Lost is not a drop target: it needs a reason. */
export function dropTargets(from: CrmStage, isRfp = false): CrmStage[] {
  if (isRfp) return RFP_STAGES.filter((s) => s !== from && s !== 'lost');
  return [...BOARD_STAGES, ...OTHER_STAGES].filter((s) => s !== from);
}
/**
 * A stage-change title from the timeline ("Stage: Call booked to Proposal sent") with the same
 * names the stage pills use. Older titles were written with earlier names; they map across.
 */
const OLD_STAGE_NAME: Record<string, string> = {
  'Call booked': STAGE_LABEL.meeting_scheduled,
  'Proposal sent': STAGE_LABEL.proposal_sent,
  'Partner / referral': STAGE_LABEL.nurture,
  'To contact': STAGE_LABEL.to_contact,
  'In conversation': STAGE_LABEL.in_conversation,
};
export function stageTitle(title: string): string {
  const m = /^Stage: (.+?) to (.+?)(\s\(.*\))?$/.exec(title);
  if (!m) return title;
  const name = (x: string) => OLD_STAGE_NAME[x] ?? x;
  return `Stage: ${name(m[1]!)} to ${name(m[2]!)}${m[3] ?? ''}`;
}
export const LIFECYCLE_LABEL = { lead: 'Lead', client: 'Client', past_client: 'Past client' } as const;
export const ORIGIN_LABEL: Record<Origin | 'unknown', string> = {
  inbound: 'Inbound (they reached out)', outbound: 'Outbound (you reached out)', unknown: 'Not set',
};
export const ORIGIN_SHORT: Record<Origin, string> = { inbound: 'Inbound', outbound: 'Outbound' };
/** Reasons offered when a deal is marked Lost. */
export const LOST_REASONS = ['Not a fit', 'No reply', 'Chose someone else', 'Budget or timing'] as const;

const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: site.timeZone }); // YYYY-MM-DD
const shortFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });

/** A follow-up date in words, and a tone for its colour (the word always comes first). */
export function followUp(on: string | null, now = new Date()): { text: string; tone: 'overdue' | 'today' | 'soon' | 'none' } {
  if (!on) return { text: 'None set', tone: 'none' };
  const today = dayFmt.format(now);
  if (on < today) return { text: 'Overdue', tone: 'overdue' };
  if (on === today) return { text: 'Today', tone: 'today' };
  return { text: shortFmt.format(new Date(`${on}T00:00:00Z`)), tone: 'soon' };
}

/**
 * The portal stage in a few words, as the client sees it: their phase and who
 * has the ball. Shown on the pipeline's Client cards and in the contacts list,
 * read live from the same steps and phase as the client's own portal.
 */
export function portalStageText(ps: PortalStage | null | undefined): string {
  if (!ps) return '';
  if (ps.status === 'draft') return 'Portal not sent yet';
  if (ps.status === 'closed') return 'Portal closed';
  const phase = PHASES.find((p) => p.key === ps.phase)?.label ?? 'No open project';
  if (ps.phase === 'closed' || !ps.phase) return phase;
  const ball = ps.waitingOn === 'client' ? 'waiting on the client'
    : ps.waitingOn === 'owner' ? 'waiting on you'
    : ps.phase === 'onboarding' ? 'all steps done' : 'nothing open';
  const late = ps.overdueSteps ? ` · ${ps.overdueSteps} overdue` : '';
  return `${phase} · ${ball}${late}`;
}
