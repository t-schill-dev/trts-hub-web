// Words for the CRM screens (stages, status) and the follow-up tone.
import type { CrmStage } from '../contract';
import { site } from '../config/site';

export const STAGE_LABEL: Record<CrmStage, string> = {
  to_contact: 'To contact',
  contacted: 'Contacted',
  meeting_scheduled: 'Meeting scheduled',
  in_conversation: 'In conversation',
  proposal_sent: 'Proposal sent',
  won: 'Won',
  nurture: 'Nurture',
  partner_referral: 'Partner / referral',
  lost: 'Lost',
};
export const BOARD_STAGES: CrmStage[] = ['to_contact', 'contacted', 'meeting_scheduled', 'in_conversation', 'proposal_sent', 'won'];
export const OTHER_STAGES: CrmStage[] = ['nurture', 'partner_referral'];
export const LIFECYCLE_LABEL = { lead: 'Lead', client: 'Client', past_client: 'Past client' } as const;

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
