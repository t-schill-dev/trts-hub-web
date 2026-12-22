import { describe, expect, it } from 'vitest';
import { dueTone, lastDays, sortByUrgency, taskStats } from '../lib/taskStats';

const today = '2026-12-18';
const t = (id: string, dueOn: string | null, over: Record<string, unknown> = {}) => ({ id, title: id, dueOn, done: false, ...over });

describe('task stats', () => {
  it('tones a due date against today', () => {
    expect(dueTone('2026-12-17', today)).toBe('overdue');
    expect(dueTone(today, today)).toBe('today');
    expect(dueTone('2026-12-19', today)).toBe('upcoming');
    expect(dueTone(null, today)).toBe('none');
  });
  it('orders overdue, today, no date, then later, keeping the oldest overdue first', () => {
    const sorted = sortByUrgency([t('later', '2026-12-30'), t('none', null), t('today', today), t('old', '2026-12-01'), t('recent', '2026-12-17')], today);
    expect(sorted.map((x) => x.id)).toEqual(['old', 'recent', 'today', 'none', 'later']);
  });
  it('lists the last seven days, oldest first', () => {
    expect(lastDays(today, 7)).toEqual(['2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18']);
  });
  it('counts open, overdue, due today and what was finished, by day', () => {
    const day = (iso: string) => iso.slice(0, 10);
    const s = taskStats([
      t('a', '2026-12-10'), t('b', today), t('c', null),
      t('d', null, { done: true, doneAt: '2026-12-18T14:00:00Z' }),
      t('e', null, { done: true, doneAt: '2026-12-16T09:00:00Z' }),
      t('f', null, { done: true, doneAt: '2026-12-16T11:00:00Z' }),
    ], today, day);
    expect(s).toMatchObject({ open: 3, overdue: 1, dueToday: 1, doneWeek: 3, doneToday: 1 });
    expect(s.perDay).toEqual([0, 0, 0, 0, 2, 0, 1]);
  });
});
