// Quick commands: typed shortcuts for notes, tasks and follow-up dates, and a plain summary of open contacts.
// No AI and no server changes: everything here is plain rules. A command only becomes a plan; the owner presses Apply,
// and the plan then uses the same calls as the Contact, Today and Pipeline screens.
import type { CrmContactRow } from '../contract';
import { categoryOf } from './crm';
import { site } from '../config/site';

const eastern = new Intl.DateTimeFormat('en-CA', { timeZone: site.timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
export const todayIso = (now = new Date()) => eastern.format(now);
const plusDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
/** The command text a saved shortcut stands for. The owner still reads the plan and presses Apply. */
export function shortcutCommand(a: { kind: 'note' | 'task' | 'followup'; body: string; dueInDays: number | null }, who: string, now = new Date()): string {
  const name = who.trim();
  const date = a.dueInDays === null ? null : plusDays(todayIso(now), a.dueInDays);
  if (a.kind === 'note') return `note ${name}: ${a.body}`;
  if (a.kind === 'task') return `task ${name}: ${a.body}${date ? ` due ${date}` : ''}`.replace('task :', 'task:');
  return `followup ${name}: ${date ?? todayIso(now)}${a.body ? ` ${a.body}` : ''}`;
}

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

/** Reads "today", "tomorrow", "friday", "in 3 days", "next week", "2026-12-22" or "12/22". Null when it is not a date. */
export function parseDate(text: string, now = new Date()): string | null {
  const t = text.trim().toLowerCase();
  const today = todayIso(now);
  if (t === 'today') return today;
  if (t === 'tomorrow') return plusDays(today, 1);
  if (t === 'next week') return plusDays(today, 7);
  let m = /^in (\d{1,3}) days?$/.exec(t);
  if (m) return plusDays(today, Number(m[1]));
  m = /^(?:next )?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)$/.exec(t);
  if (m) {
    const now0 = new Date(`${today}T12:00:00Z`).getUTCDay();
    let diff = WEEKDAYS.indexOf(m[1]!) - now0;
    if (diff <= 0) diff += 7;
    return plusDays(today, diff);
  }
  m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (m) return Number.isNaN(new Date(`${t}T12:00:00Z`).getTime()) ? null : t;
  m = /^(\d{1,2})\/(\d{1,2})$/.exec(t);
  if (m) {
    const mo = Number(m[1]), da = Number(m[2]);
    if (mo < 1 || mo > 12 || da < 1 || da > 31) return null;
    const year = Number(today.slice(0, 4));
    let iso = `${year}-${String(mo).padStart(2, '0')}-${String(da).padStart(2, '0')}`;
    if (iso < today) iso = `${year + 1}-${iso.slice(5)}`;
    return iso;
  }
  return null;
}

export type Command =
  | { kind: 'note'; who: string; text: string }
  | { kind: 'task'; who: string | null; text: string; dueOn: string | null }
  | { kind: 'followup'; who: string; dueOn: string; nextStep: string };
export type Parsed = { ok: true; command: Command } | { ok: false; help: string };

export const COMMAND_HELP = [
  'note Pat Lee: wants a call on Friday',
  'task Sunrise Camps: send the course outline due friday',
  'task: renew the domain due 2026-12-30',
  'followup Sunrise Camps: tomorrow check in about March dates',
];

/** The date at the end of a task ("... due friday") or at the start of a follow-up ("tomorrow ..."). */
function trailingDue(text: string, now: Date): { text: string; dueOn: string | null } {
  const m = /^(.*?)\s+due\s+(.+)$/i.exec(text);
  if (!m) return { text: text.trim(), dueOn: null };
  const d = parseDate(m[2]!, now);
  return d ? { text: m[1]!.trim(), dueOn: d } : { text: text.trim(), dueOn: null };
}
function leadingDate(text: string, now: Date): { dueOn: string | null; rest: string } {
  const words = text.trim().split(/\s+/);
  for (const n of [2, 1]) {
    const d = parseDate(words.slice(0, n).join(' '), now);
    if (d) return { dueOn: d, rest: words.slice(n).join(' ') };
  }
  return { dueOn: null, rest: text.trim() };
}

export function parseCommand(input: string, now = new Date()): Parsed {
  const line = input.trim();
  const m = /^(note|task|follow[\s-]?up)\b\s*(.*)$/is.exec(line);
  if (!m) return { ok: false, help: 'Start with note, task or followup.' };
  const verb = m[1]!.toLowerCase().replace(/[\s-]/g, '');
  const rest = m[2]!;
  const colon = rest.indexOf(':');
  const who = colon >= 0 ? rest.slice(0, colon).trim() : '';
  const text = (colon >= 0 ? rest.slice(colon + 1) : rest).trim();
  if (verb === 'note') {
    if (!who || !text) return { ok: false, help: 'Write it like: note Pat Lee: wants a call on Friday' };
    return { ok: true, command: { kind: 'note', who, text } };
  }
  if (verb === 'task') {
    if (!text) return { ok: false, help: 'Write it like: task Sunrise Camps: send the outline due friday' };
    const t = trailingDue(text, now);
    return { ok: true, command: { kind: 'task', who: who || null, text: t.text, dueOn: t.dueOn } };
  }
  if (!who || !text) return { ok: false, help: 'Write it like: followup Sunrise Camps: tomorrow check in' };
  const d = leadingDate(text, now);
  if (!d.dueOn) return { ok: false, help: 'Start the part after the colon with a date: today, tomorrow, friday, in 3 days, 12/22 or 2026-12-22.' };
  return { ok: true, command: { kind: 'followup', who, dueOn: d.dueOn, nextStep: d.rest } };
}

/** Records that match what was typed, best match first: exact name, then starts with, then contains. Organization or person. */
export function findContacts(who: string, rows: CrmContactRow[]): CrmContactRow[] {
  const q = who.trim().toLowerCase();
  if (!q) return [];
  const score = (r: CrmContactRow) => {
    const names = [r.name, ...r.people.map((p) => p.name)].map((n) => n.toLowerCase());
    if (names.some((n) => n === q)) return 3;
    if (names.some((n) => n.startsWith(q))) return 2;
    if (names.some((n) => n.includes(q))) return 1;
    return 0;
  };
  return rows.map((r) => ({ r, s: score(r) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || a.r.name.localeCompare(b.r.name)).map((x) => x.r);
}

// ---------------------------------------------------------------- open contacts
export interface OpenGroup { key: string; title: string; hint: string; rows: CrmContactRow[] }
export const QUIET_DAYS = 14;

/** Open leads and opportunities, sorted into what needs you first. A record appears once, in its first matching group. */
export function openContacts(rows: CrmContactRow[], now = new Date()): { groups: OpenGroup[]; total: number } {
  const today = todayIso(now);
  const open = rows.filter((r) => {
    if (!r.active) return false;
    const c = categoryOf(r.lifecycle, r.stage);
    return c === 'lead' || c === 'opportunity';
  });
  const weekEnd = plusDays(today, 7);
  const quietBefore = plusDays(today, -QUIET_DAYS);
  const defs: { key: string; title: string; hint: string; test: (r: CrmContactRow) => boolean }[] = [
    { key: 'overdue', title: 'Overdue follow-ups', hint: 'The follow-up date has passed.', test: (r) => !!r.followUpOn && r.followUpOn < today },
    { key: 'today', title: 'Due today', hint: 'Follow up today.', test: (r) => r.followUpOn === today },
    { key: 'week', title: 'Coming up this week', hint: 'A follow-up date in the next 7 days.', test: (r) => !!r.followUpOn && r.followUpOn <= weekEnd },
    { key: 'nodate', title: 'No follow-up date', hint: 'Open, but nothing is planned. Set a date.', test: (r) => !r.followUpOn },
    { key: 'quiet', title: `Quiet for ${QUIET_DAYS}+ days`, hint: 'Has a later follow-up date but no activity for a while.', test: (r) => !!r.lastActivityAt && r.lastActivityAt.slice(0, 10) < quietBefore },
    { key: 'later', title: 'Planned later', hint: 'A follow-up date further out.', test: () => true },
  ];
  const left = [...open].sort((a, b) => (a.followUpOn ?? '9999').localeCompare(b.followUpOn ?? '9999') || a.name.localeCompare(b.name));
  const groups: OpenGroup[] = [];
  for (const d of defs) {
    const rowsIn = left.filter(d.test);
    for (const r of rowsIn) left.splice(left.indexOf(r), 1);
    if (rowsIn.length) groups.push({ key: d.key, title: d.title, hint: d.hint, rows: rowsIn });
  }
  return { groups, total: open.length };
}
