import { describe, expect, it } from 'vitest';
import { findContacts, openContacts, parseCommand, parseDate } from '../lib/quickCommands';
import type { CrmContactRow } from '../contract';

const NOW = new Date('2026-12-17T15:00:00Z'); // Thursday
const row = (name: string, over: Partial<CrmContactRow> = {}): CrmContactRow => ({
  organizationId: `id-${name}`, name, lifecycle: 'lead', tags: [], source: null, origin: null, contactName: null, stage: 'contacted', followUpOn: null,
  createdAt: null, lastActivityAt: null, portalStage: null, active: true, emails: [], people: [], possibleDuplicateOf: null, ...over,
} as CrmContactRow);

describe('dates', () => {
  it('reads words, weekdays and numbers', () => {
    expect(parseDate('tomorrow', NOW)).toBe('2026-12-18');
    expect(parseDate('friday', NOW)).toBe('2026-12-18');
    expect(parseDate('thursday', NOW)).toBe('2026-12-24');
    expect(parseDate('in 3 days', NOW)).toBe('2026-12-20');
    expect(parseDate('12/22', NOW)).toBe('2026-12-22');
    expect(parseDate('1/5', NOW)).toBe('2027-01-05');
    expect(parseDate('2026-12-30', NOW)).toBe('2026-12-30');
    expect(parseDate('banana', NOW)).toBeNull();
  });
});

describe('commands', () => {
  it('parses a note, a task and a follow-up', () => {
    expect(parseCommand('note Pat Lee: wants a call Friday', NOW)).toEqual({ ok: true, command: { kind: 'note', who: 'Pat Lee', text: 'wants a call Friday' } });
    expect(parseCommand('task Sunrise Camps: send outline due friday', NOW)).toEqual({ ok: true, command: { kind: 'task', who: 'Sunrise Camps', text: 'send outline', dueOn: '2026-12-18' } });
    expect(parseCommand('task: renew domain', NOW)).toEqual({ ok: true, command: { kind: 'task', who: null, text: 'renew domain', dueOn: null } });
    expect(parseCommand('follow-up Sunrise Camps: next week check in about March', NOW)).toEqual({ ok: true, command: { kind: 'followup', who: 'Sunrise Camps', dueOn: '2026-12-24', nextStep: 'check in about March' } });
  });
  it('explains what is missing', () => {
    expect(parseCommand('hello', NOW).ok).toBe(false);
    expect(parseCommand('note Pat', NOW).ok).toBe(false);
    expect(parseCommand('followup Pat: soonish', NOW).ok).toBe(false);
  });
  it('finds contacts by organization or person, best match first', () => {
    const rows = [row('Sunrise Camps', { people: [{ name: 'Pat Lee', email: null, title: null, isMain: true, portalAccess: false }] }), row('Sunrise Camps East')];
    expect(findContacts('pat lee', rows).map((r) => r.name)).toEqual(['Sunrise Camps']);
    expect(findContacts('sunrise camps', rows).map((r) => r.name)).toEqual(['Sunrise Camps', 'Sunrise Camps East']);
    expect(findContacts('zzz', rows)).toEqual([]);
  });
});

describe('open contacts', () => {
  it('sorts open leads into groups and skips clients and archived ones', () => {
    const rows = [
      row('A overdue', { followUpOn: '2026-12-10' }),
      row('B today', { followUpOn: '2026-12-17' }),
      row('C week', { followUpOn: '2026-12-20' }),
      row('D nodate'),
      row('E quiet', { followUpOn: '2027-02-01', lastActivityAt: '2026-11-01T10:00:00Z' }),
      row('F later', { followUpOn: '2027-02-01', lastActivityAt: '2026-12-15T10:00:00Z' }),
      row('G client', { lifecycle: 'client', stage: 'won' }),
      row('H archived', { active: false }),
      row('I lost', { stage: 'lost' }),
    ];
    const r = openContacts(rows, NOW);
    expect(r.total).toBe(6);
    expect(r.groups.map((g) => [g.key, g.rows.map((x) => x.name[0])])).toEqual([
      ['overdue', ['A']], ['today', ['B']], ['week', ['C']], ['nodate', ['D']], ['quiet', ['E']], ['later', ['F']],
    ]);
  });
});

describe('calendar dates are shown on the same day', () => {
  it('shows a plain date without shifting it a day back', async () => {
    const { formatCalendarShort } = await import('../lib/format');
    const year = new Date().getFullYear();
    expect(formatCalendarShort(`${year}-12-18`)).toBe('Dec 18');
    expect(formatCalendarShort(`${year}-01-01`)).toBe('Jan 1');
  });
});
