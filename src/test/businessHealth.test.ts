import { describe, expect, it } from 'vitest';
import { leadsTile, moneyTile, projectsTile } from '../lib/businessHealth';

const today = '2026-12-18';
const dayOf = (iso: string) => iso.slice(0, 10);
const proj = (over: Record<string, unknown> = {}) => ({ projectId: 'p', organizationId: 'o', clientName: 'C', projectName: 'P', openSteps: 2, overdueSteps: 0, waitingOn: null, ...over }) as never;
const lead = (over: Record<string, unknown> = {}) => ({ organizationId: 'o', name: 'L', lifecycle: 'lead', active: true, stage: 'contacted', followUpOn: null, createdAt: null, lastActivityAt: null, ...over }) as never;

describe('business health', () => {
  it('projects: names what is on track and what is overdue, in plain words', () => {
    const t = projectsTile([proj(), proj(), proj({ overdueSteps: 2 })]);
    expect(t.count).toBe(3);
    expect(t.good).toBe('2 of 3 have nothing overdue.');
    expect(t.look).toBe('1 project has overdue steps.');
    expect(t.segments.map((x) => [x.label, x.count])).toEqual([['Nothing overdue', 2], ['Waiting on you', 0], ['Overdue steps', 1]]);
    expect(projectsTile([proj(), proj()]).good).toBe('All 2 have nothing overdue.');
    expect(projectsTile([proj({ waitingOn: 'owner' })]).look).toBe('1 project is waiting on you.');
  });

  it('leads: counts only open leads and always has a true line or none at all', () => {
    const t = leadsTile([
      lead({ stage: 'proposal_sent', followUpOn: '2026-12-10' }), lead({ stage: 'to_contact', createdAt: '2026-12-16T10:00:00Z' }),
      lead({ lifecycle: 'client' }), lead({ stage: 'lost' }), lead({ active: false }),
    ], today, dayOf);
    expect(t.count).toBe(2);
    expect(t.good).toBe('1 proposal is out with prospects.');
    expect(t.look).toBe('1 follow-up is past its date.');
    expect(t.segments.map((x) => x.count)).toEqual([0, 1, 1]);
    const quiet = leadsTile([], today, dayOf);
    expect(quiet).toMatchObject({ count: 0, good: null, look: null });
  });

  it('money: counts sent invoices, paid in the last 30 days, and past due; drafts and old payments stay out', () => {
    const inv = (over: Record<string, unknown>) => ({ status: 'sent', overdue: false, paidOn: null, ...over }) as never;
    const t = moneyTile([
      inv({}), inv({ overdue: true }), inv({ status: 'paid', paidOn: '2026-12-10' }), inv({ status: 'paid', paidOn: '2026-09-01' }), inv({ status: 'draft' }),
    ], today);
    expect(t.count).toBe(2);
    expect(t.segments.map((x) => x.count)).toEqual([1, 1, 1]);
    expect(t.good).toBe('1 invoice was paid in the last 30 days.');
    expect(t.look).toBe('1 invoice is past due.');
    expect(moneyTile([], today)).toMatchObject({ count: 0, good: null, look: null });
  });
});
