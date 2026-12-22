import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axe from 'axe-core';
import ImportContactsView from '../views/admin/ImportContactsView.vue';
import { TEMPLATE, buildRows, dateFrom, guessMapping, numberFrom, parseCsv, stageFrom, toCsv } from '../lib/csvImport';
import { useSession } from '../stores/session';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

describe('csv reader', () => {
  it('reads quotes, commas and line breaks inside quotes, a byte mark and blank lines', () => {
    const rows = parseCsv('﻿Name,Notes\r\n"Lee, Dana","said ""hi""\nthen left"\r\n\r\nSam,\r\n');
    expect(rows).toEqual([['Name', 'Notes'], ['Lee, Dana', 'said "hi"\nthen left'], ['Sam', '']]);
  });
  it('writes a cell back out safely: formulas guarded, phone numbers left alone', () => {
    expect(toCsv([['=HYPERLINK("x")', '+1 555 0100', 'a,b']])).toBe(`"'=HYPERLINK(""x"")",+1 555 0100,"a,b"\r\n`);
  });
});

describe('column guess and row building', () => {
  const macro = ['Company', 'Stage', 'Revenue', 'Program / deal', 'Fit', 'Main contact', 'Channel', 'Last contacted', 'Next step', 'Next follow-up', 'Source', 'Do not contact since', 'Owner', 'Outcome'];
  it('guesses the Macro Outreach columns, and leaves Owner and Outcome to Ignore', () => {
    expect(guessMapping(macro)).toEqual(['organization', 'stage', 'valueEstimate', 'need', 'fit', 'contactName', 'channel', 'lastContacted', 'nextStep', 'followUpOn', 'source', 'doNotContact', '', '']);
  });
  it('guesses the template headers', () => {
    expect(guessMapping(TEMPLATE[0]!).filter(Boolean)).toHaveLength(TEMPLATE[0]!.length);
  });
  it('turns Macro words into the portal values, with Fit and Channel as tags', () => {
    const table = [macro, ['Harbor Schools', 'Call booked', '$4,500', 'Training day', 'Strong', 'Dana Lee', 'Contact form', '11/20/2026', 'Call back', '2026-12-15T09:00:00Z', 'Referral', '2026-10-01', 'me', 'Open']];
    expect(buildRows(table, guessMapping(macro), 'RFP')).toEqual([{
      line: 2, organization: 'Harbor Schools', contactName: 'Dana Lee', stage: 'meeting_scheduled', need: 'Training day', valueEstimate: '4500',
      nextStep: 'Call back', followUpOn: '2026-12-15', lastContacted: '2026-11-20', source: 'Referral', doNotContact: 'yes', tags: ['Fit: Strong', 'Channel: Contact form', 'RFP'],
    }]);
  });
  it('maps every Macro stage, keeps an unknown word so the server can say so, and leaves blanks out', () => {
    expect(['New', 'Contacted', 'Call booked', 'Qualified', 'Proposal sent', 'Client', 'Past client', 'Nurture', 'Closed'].map(stageFrom))
      .toEqual(['to_contact', 'contacted', 'meeting_scheduled', 'in_conversation', 'proposal_sent', 'won', 'past_client', 'nurture', 'lost']);
    expect(stageFrom('Maybe')).toBe('Maybe');
    expect(stageFrom('')).toBe('');
    expect(dateFrom('5/3/2026')).toBe('2026-05-03');
    expect(numberFrom('$1,250.50')).toBe('1250.50');
    const table = [['Company', 'Stage'], ['A', ''], ['B', '']];
    expect(buildRows(table, ['organization', 'stage'])).toEqual([{ line: 2, organization: 'A' }, { line: 3, organization: 'B' }]);
  });
  it('does not set Do not contact for no or false, and joins two columns for one field', () => {
    const table = [['Company', 'DNC', 'Notes', 'Comments'], ['A', 'no', 'one', 'two']];
    expect(buildRows(table, ['organization', 'doNotContact', 'note', 'note'])).toEqual([{ line: 2, organization: 'A', note: 'one; two' }]);
  });
});

describe('import screen', () => {
  const calls: { path: string; body: any }[] = [];
  const check = {
    batchId: null, dryRun: true,
    summary: { rows: 3, add: 1, duplicate: 1, problem: 1, organizations: 1, contacts: 1, deals: 0 },
    rows: [
      { line: 2, status: 'add', problems: [], warnings: [], match: null },
      { line: 3, status: 'duplicate', problems: [], warnings: [], match: { organizationId: 'o1', name: 'Harbor Schools', reasons: ['same_email'] } },
      { line: 4, status: 'problem', problems: ['bad_date'], warnings: [], match: null },
    ],
  };
  beforeEach(() => {
    calls.length = 0;
    setActivePinia(createPinia());
    useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'owner' };
    vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
      const path = String(url);
      const body = init?.body ? JSON.parse(String(init.body)) : null;
      calls.push({ path, body });
      if (path === '/api/admin/organizations/imports' && init?.method === 'POST') {
        return json(body.dryRun ? 200 : 201, body.dryRun ? check : { ...check, dryRun: false, batchId: 'b1', summary: { ...check.summary, deals: 0 } });
      }
      if (path === '/api/admin/organizations/imports') return json(200, []);
      return json(404, { error: 'not_found' });
    });
  });
  afterEach(() => vi.restoreAllMocks());

  const stubs = { RouterLink: { template: '<a><slot /></a>' } };
  async function chooseFile(w: ReturnType<typeof mount>, text: string) {
    const input = w.find('input[type=file]');
    const file = new File([text], 'macro.csv', { type: 'text/csv' });
    Object.defineProperty(file, 'text', { value: () => Promise.resolve(text) });
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true });
    await input.trigger('change');
    await flushPromises();
  }

  it('walks choose, match, check, import without saving anything until Import', async () => {
    const w = mount(ImportContactsView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    await chooseFile(w, 'Company,Main contact,Stage\nHarbor Schools,Dana Lee,Contacted\nPine Clinic,Sam,Maybe\n');
    expect(w.text()).toContain('2. Match the columns');
    const selects = w.findAll('select');
    expect(selects.map((s) => (s.element as HTMLSelectElement).value)).toEqual(['organization', 'contactName', 'stage']);
    await w.find('#imp-tag').setValue('RFP');
    await w.findAll('button').find((b) => b.text() === 'Check')!.trigger('click');
    await flushPromises();
    const dry = calls.find((c) => c.path === '/api/admin/organizations/imports' && c.body)!;
    expect(dry.body).toMatchObject({ fileName: 'macro.csv', dryRun: true });
    expect(dry.body.rows[0]).toMatchObject({ line: 2, organization: 'Harbor Schools', stage: 'contacted', tags: ['RFP'] });
    expect(dry.body.rows[1]).toMatchObject({ stage: 'Maybe' });
    expect(w.text()).toContain('Nothing has been saved yet');
    expect(w.text()).toContain('A date is not in the form YYYY-MM-DD');
    expect(w.text()).toContain('Already in the portal as Harbor Schools (same email)');
    expect(calls.filter((c) => c.body && c.body.dryRun === false)).toHaveLength(0);
    await w.findAll('button').find((b) => b.text() === 'Import 1 rows')!.trigger('click');
    await flushPromises();
    expect(calls.filter((c) => c.body && c.body.dryRun === false)).toHaveLength(1);
    expect(w.text()).toContain('No emails were sent');
    const r = await axe.run(w.element as HTMLElement, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([]);
    w.unmount();
  });

  it('will not check a file with no name column, and refuses an empty file', async () => {
    const w = mount(ImportContactsView, { global: { stubs } });
    await flushPromises();
    await chooseFile(w, 'Phone\n555\n');
    expect(w.text()).toContain('Choose a column for Organization or Contact name');
    expect((w.findAll('button').find((b) => b.text() === 'Check')!.element as HTMLButtonElement).disabled).toBe(true);
    const w2 = mount(ImportContactsView, { global: { stubs } });
    await flushPromises();
    await chooseFile(w2, 'Company\n');
    expect(w2.text()).toContain('We could not find any rows');
  });

  it('shows the owner-only notice to the assistant, and no import steps', async () => {
    useSession().me = { role: 'admin', email: 'a@trts.example', needsSecondStep: false, staffRole: 'assistant' };
    const w = mount(ImportContactsView, { global: { stubs } });
    await flushPromises();
    expect(w.text()).toContain('Only the owner can import');
    expect(w.find('input[type=file]').exists()).toBe(false);
  });

  it('wording has no em dash and never says rejected', () => {
    const src = [ImportContactsView.toString(), TEMPLATE.flat().join(' ')].join(' ');
    expect(src).not.toContain('—');
    expect(src.toLowerCase()).not.toContain('rejected');
  });
});
