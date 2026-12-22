/** Counting and ordering tasks for the Tasks page and the status strip on Today. Dates are plain days (YYYY-MM-DD). */
export type TaskLike = { id: string; title: string; dueOn: string | null; done: boolean; doneAt?: string | null };
export type DueTone = 'overdue' | 'today' | 'upcoming' | 'none';

export const dueTone = (dueOn: string | null, today: string): DueTone =>
  !dueOn ? 'none' : dueOn < today ? 'overdue' : dueOn === today ? 'today' : 'upcoming';

/** Most urgent first: overdue, then due today, then no date, then later. */
const RANK: Record<DueTone, number> = { overdue: 0, today: 1, none: 2, upcoming: 3 };
export function sortByUrgency<T extends TaskLike>(tasks: T[], today: string): T[] {
  return tasks
    .map((t, i) => ({ t, i }))
    .sort((a, b) => RANK[dueTone(a.t.dueOn, today)] - RANK[dueTone(b.t.dueOn, today)] || (a.t.dueOn ?? '').localeCompare(b.t.dueOn ?? '') || a.i - b.i)
    .map((x) => x.t);
}

/** The last `n` days ending today, oldest first. */
export function lastDays(today: string, n: number): string[] {
  const end = Date.parse(`${today}T00:00:00Z`);
  return Array.from({ length: n }, (_, i) => new Date(end - (n - 1 - i) * 86_400_000).toISOString().slice(0, 10));
}

export function taskStats(tasks: TaskLike[], today: string, dayOf: (iso: string) => string) {
  const open = tasks.filter((t) => !t.done);
  const days = lastDays(today, 7);
  const doneOn = tasks.filter((t) => t.done && t.doneAt).map((t) => dayOf(t.doneAt!));
  return {
    open: open.length,
    overdue: open.filter((t) => dueTone(t.dueOn, today) === 'overdue').length,
    dueToday: open.filter((t) => dueTone(t.dueOn, today) === 'today').length,
    doneWeek: doneOn.filter((d) => days.includes(d)).length,
    doneToday: doneOn.filter((d) => d === today).length,
    days,
    perDay: days.map((d) => doneOn.filter((x) => x === d).length),
  };
}
