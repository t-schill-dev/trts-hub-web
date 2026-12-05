// Reading a CSV file for the contacts import, and matching its columns to the portal's fields.
// Everything here runs in the browser; nothing is sent until the owner presses Check. The server checks
// every row again, so this file only has to be helpful, not the last line of defence.
import type { z } from 'zod';
import type { importRow } from '../contract';

export type ImportRow = z.input<typeof importRow>;

export const MAX_ROWS = 2000;
export const MAX_BYTES = 1024 * 1024;

/** A small CSV reader: quotes, doubled quotes, commas and line breaks inside quotes, a leading byte mark. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      rows.push(row); row = [];
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  // A blank line is not a row.
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

/** A CSV cell, written back out. Formula starters are guarded so a spreadsheet does not run them. */
const out = (v: string) => {
  const s = /^[=+\-@\t\r]/.test(v) && !/^[+-]?[\d\s().-]+$/.test(v) ? `'${v}` : v;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export const toCsv = (rows: string[][]) => rows.map((r) => r.map(out).join(',')).join('\r\n') + '\r\n';

/** The portal fields a column can go to. `tag` fields become a tag such as "Fit: Strong". */
export type FieldKey =
  | 'organization' | 'contactName' | 'email' | 'title' | 'phone' | 'stage' | 'need' | 'valueEstimate'
  | 'nextStep' | 'followUpOn' | 'lastContacted' | 'source' | 'fit' | 'channel' | 'doNotContact' | 'note' | 'tags';

export const FIELDS: { key: FieldKey; label: string; hint: string; words: string[] }[] = [
  { key: 'organization', label: 'Organization', hint: 'Company name. Blank uses the person\'s name.', words: ['organization', 'organisation', 'company', 'companyname', 'org', 'account', 'business'] },
  { key: 'contactName', label: 'Contact name', hint: 'The person.', words: ['contactname', 'maincontact', 'contact', 'name', 'fullname', 'person'] },
  { key: 'email', label: 'Email', hint: 'Optional. Used to spot people already in the portal.', words: ['email', 'emailaddress', 'mail', 'contactemail'] },
  { key: 'title', label: 'Role', hint: 'Job title.', words: ['title', 'role', 'jobtitle', 'position', 'theirrole'] },
  { key: 'phone', label: 'Phone', hint: '', words: ['phone', 'phonenumber', 'mobile', 'tel', 'telephone'] },
  { key: 'stage', label: 'Stage', hint: 'Blank keeps the person in Contacts, out of the Pipeline.', words: ['stage', 'status', 'pipelinestage'] },
  { key: 'need', label: 'What they need', hint: '', words: ['programdeal', 'program', 'deal', 'need', 'whattheyneed', 'dealname'] },
  { key: 'valueEstimate', label: 'Value', hint: 'A number in US dollars.', words: ['revenue', 'value', 'valueestimate', 'dealvalue', 'amount'] },
  { key: 'nextStep', label: 'Next step', hint: '', words: ['nextstep', 'next'] },
  { key: 'followUpOn', label: 'Next follow-up', hint: 'A date.', words: ['nextfollowup', 'followup', 'followupon', 'followupdate'] },
  { key: 'lastContacted', label: 'Last contacted', hint: 'Kept in the import note on the timeline.', words: ['lastcontacted', 'lastcontact', 'lastcontactdate'] },
  { key: 'source', label: 'Source', hint: 'Blank uses the file name.', words: ['source', 'leadsource'] },
  { key: 'fit', label: 'Fit (becomes a tag)', hint: 'For example "Fit: Strong".', words: ['fit', 'fitrating'] },
  { key: 'channel', label: 'Channel (becomes a tag)', hint: 'For example "Channel: Email".', words: ['channel'] },
  { key: 'doNotContact', label: 'Do not contact', hint: 'Any value, such as a date, sets the flag.', words: ['donotcontact', 'donotcontactsince', 'dnc', 'optout', 'unsubscribed'] },
  { key: 'note', label: 'Notes', hint: 'Kept as a note on the timeline.', words: ['notes', 'note', 'comments', 'comment', 'description'] },
  { key: 'tags', label: 'Tags', hint: 'Separate several with a semicolon.', words: ['tags', 'tag', 'labels'] },
];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** The best guess for each header; a field is guessed for at most one column. */
export function guessMapping(headers: string[]): (FieldKey | '')[] {
  const taken = new Set<FieldKey>();
  return headers.map((h) => {
    const n = norm(h);
    const hit = FIELDS.find((f) => !taken.has(f.key) && f.words.includes(n));
    if (hit) taken.add(hit.key);
    return hit ? hit.key : '';
  });
}

const STAGE_WORDS: Record<string, string> = {
  new: 'to_contact', tocontact: 'to_contact', contacted: 'contacted', callbooked: 'meeting_scheduled', meetingscheduled: 'meeting_scheduled',
  qualified: 'in_conversation', inconversation: 'in_conversation', proposalsent: 'proposal_sent', proposal: 'proposal_sent',
  client: 'won', won: 'won', pastclient: 'past_client', nurture: 'nurture', closed: 'lost', lost: 'lost',
};
export const stageFrom = (s: string): string => {
  const t = s.trim();
  return t === '' ? '' : STAGE_WORDS[norm(t)] ?? t;
};
/** A date as YYYY-MM-DD when it is plainly one of the common forms; anything else goes through unchanged. */
export function dateFrom(s: string): string {
  const t = s.trim();
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
  if (us) return `${us[3]}-${us[1]!.padStart(2, '0')}-${us[2]!.padStart(2, '0')}`;
  const iso = /^(\d{4}-\d{2}-\d{2})[T ]/.exec(t);
  return iso ? iso[1]! : t;
}
export const numberFrom = (s: string): string => s.trim().replace(/[$,\s]/g, '');
const flag = (s: string) => (s.trim() !== '' && !/^(no|n|false|0)$/i.test(s.trim()) ? 'yes' : '');

/**
 * The file's rows, as the API wants them. `mapping[i]` is the field for column i. `extraTag` goes on every row
 * (for example "RFP"). `line` is the row's line number in the file, counting the header as line 1.
 */
export function buildRows(table: string[][], mapping: (FieldKey | '')[], extraTag = ''): ImportRow[] {
  return table.slice(1).map((cells, i) => {
    const v: Partial<Record<FieldKey, string>> = {};
    mapping.forEach((k, col) => {
      if (k && (cells[col] ?? '').trim() !== '') v[k] = (v[k] ? v[k] + '; ' : '') + (cells[col] ?? '').trim();
    });
    const tags = [
      ...(v.tags ? v.tags.split(';').map((t) => t.trim()).filter(Boolean) : []),
      ...(v.fit ? [`Fit: ${v.fit}`] : []),
      ...(v.channel ? [`Channel: ${v.channel}`] : []),
      ...(extraTag.trim() ? [extraTag.trim()] : []),
    ];
    const row: ImportRow = { line: i + 2 };
    if (v.organization) row.organization = v.organization;
    if (v.contactName) row.contactName = v.contactName;
    if (v.email) row.email = v.email;
    if (v.title) row.title = v.title;
    if (v.phone) row.phone = v.phone;
    if (v.stage) row.stage = stageFrom(v.stage);
    if (v.need) row.need = v.need;
    if (v.valueEstimate) row.valueEstimate = numberFrom(v.valueEstimate);
    if (v.nextStep) row.nextStep = v.nextStep;
    if (v.followUpOn) row.followUpOn = dateFrom(v.followUpOn);
    if (v.lastContacted) row.lastContacted = dateFrom(v.lastContacted);
    if (v.source) row.source = v.source;
    if (v.doNotContact && flag(v.doNotContact)) row.doNotContact = 'yes';
    if (v.note) row.note = v.note;
    if (tags.length) row.tags = tags;
    return row;
  });
}

/** The words the screen shows for the server's problem and warning codes. */
export const PROBLEM_WORDS: Record<string, string> = {
  no_name: 'No organization and no contact name',
  too_long: 'A value is too long',
  too_many_tags: 'More than 10 tags',
  bad_email: 'The email does not look right',
  bad_date: 'A date is not in the form YYYY-MM-DD',
  bad_stage: 'The stage is not one we know (New, Contacted, Call booked, Qualified, Proposal sent, Client, Past client, Nurture, Closed)',
  bad_number: 'The value is not a number',
  bad_origin: 'Who reached out first must be inbound or outbound',
};
export const WARNING_WORDS: Record<string, string> = {
  stage_from_first_row: 'Rows of one organization disagree on the stage: the first stage is used',
  no_stage_no_deal: 'No stage, so the next step, date and value are not kept',
  possible_duplicate: 'Someone at the same work address is already in the portal',
  same_person_twice: 'The same email appears twice for this organization: one person is made',
};
export const DUPLICATE_WORDS: Record<string, string> = {
  same_email: 'same email',
  same_name: 'same organization name',
  same_domain: 'same work address',
};

/** The template: the headers the guess understands, and one example row. */
export const TEMPLATE: string[][] = [
  ['Organization', 'Contact name', 'Email', 'Role', 'Phone', 'Stage', 'What they need', 'Value', 'Next step', 'Next follow-up', 'Last contacted', 'Source', 'Fit', 'Channel', 'Do not contact', 'Notes', 'Tags'],
  ['Harbor Schools', 'Dana Lee', 'dana@harbor.example', 'Principal', '', 'Contacted', 'Staff training day', '4500', 'Call back', '2026-12-15', '2026-11-20', 'Referral', 'Strong', 'Email', '', 'Met at the fall conference', 'education; district'],
];
