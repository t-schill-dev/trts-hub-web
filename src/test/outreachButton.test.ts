import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import OutreachButton from '../components/OutreachButton.vue';
import DraftsCard from '../components/DraftsCard.vue';

const json = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } }));
const cand = (n: number) => ({ organizationId: `00000000-0000-4000-8000-00000000000${n}`, organizationName: `Camp ${n}`, contactName: `Pat ${n}`, contactEmail: `p${n}@x.example`, title: 'Director', source: 'LinkedIn', tags: ['Youth camp'], need: null, fit: 'Tagged Youth camp' });
let overview: any;
let posts: { url: string; body: any }[] = [];
beforeEach(() => {
  setActivePinia(createPinia());
  posts = [];
  overview = { paused: false, dailyCap: 10, usedToday: 0, leftToday: 10, optOutLine: 'x', notContacted: 3, candidates: [cand(1), cand(2)], researchOn: false };
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    const p = String(url);
    if (init?.method === 'POST') {
      posts.push({ url: p, body: JSON.parse(String(init.body)) });
      if (p.endsWith('/report')) return json({ applied: 1, skipped: [] });
      if (p.endsWith('/drafts')) return json({ drafted: JSON.parse(String(init.body)).organizationIds.map((o: string) => ({ organizationId: o, draftId: `00000000-0000-4000-8000-0000000000a${o.slice(-1)}` })), skipped: [] });
      return json({ ok: true });
    }
    if (p === '/api/admin/outreach') return json(overview);
    return json({});
  });
});
afterEach(() => vi.restoreAllMocks());

describe('Reach out button', () => {
  it('shows the recommended leads with why, and drafts only the ones left ticked', async () => {
    const w = mount(OutreachButton, { props: { isOwner: true } });
    await flushPromises();
    expect(w.text()).toContain('Reach out to 2 cold leads');
    await w.find('button').trigger('click');
    await flushPromises();
    expect(w.find('.outreach-pop').text()).toContain('Why: Tagged Youth camp');
    await w.findAll('input[type=checkbox]')[1]!.setValue(false);
    const make = w.findAll('button').find((b) => b.text().startsWith('Make 1 draft'))!;
    await make.trigger('click');
    await flushPromises();
    expect(posts.at(-1)!.url).toBe('/api/admin/outreach/drafts');
    expect(posts.at(-1)!.body.organizationIds).toEqual([cand(1).organizationId]);
    expect(w.emitted('drafted')).toBeTruthy();
    expect(w.text()).toContain('1 draft is ready');
  });

  it('cannot make drafts while paused', async () => {
    overview.paused = true;
    const w = mount(OutreachButton, { props: { isOwner: true } });
    await flushPromises();
    await w.find('button').trigger('click');
    await flushPromises();
    const make = w.findAll('button').find((b) => b.text().startsWith('Make'))!;
    expect(make.attributes('disabled')).toBeDefined();
  });
});

describe('outreach drafts on Today', () => {
  it('open as an addressed Gmail compose window and offer Do not contact', async () => {
    const draft = { id: 'd1', kind: 'outreach', organizationId: 'o1', organizationName: 'Camp 1', projectId: null, title: 'First note to Camp 1', subject: 'Hello', body: 'Hi Pat', details: { to: 'p1@x.example', fit: 'Tagged Youth camp', research: [] }, status: 'draft', createdAt: '2026-12-15T15:00:00Z' };
    const w = mount(DraftsCard, { props: { drafts: [draft as any], busy: '', canEdit: true }, global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });
    await w.get('button.mp-pick').trigger('click');
    const href = w.find('a.button-link').attributes('href')!;
    expect(href).toContain('mail.google.com/mail/?view=cm');
    expect(href).toContain('to=p1%40x.example');
    expect(w.text()).toContain('Why this lead: Tagged Youth camp');
    expect(w.text()).toContain('Do not contact');
  });
});

import { draftPrompt, readReport, statusPrompt } from '../lib/outreachPrompt';
describe('Claude prompts and report', () => {
  const id = '00000000-0000-4000-8000-000000000001';
  it('the draft prompt names the leads, the opt-out line and never allows sending', () => {
    const p = draftPrompt([{ organizationId: id, organizationName: 'Camp 1', contactName: 'Pat', contactEmail: 'p@x.example', title: null, fit: 'Tagged Youth camp' }], 'Reply "no thanks".');
    expect(p).toContain(id);
    expect(p).toContain('Reply "no thanks".');
    expect(p).toContain('Never send anything');
  });
  it('the status prompt only reads mail', () => {
    expect(statusPrompt([{ organizationId: id, organizationName: 'Camp 1', to: 'p@x.example', subject: 'Hi' }])).toContain('Only read mail');
  });
  it('reads a report from a code block and refuses a bad one', () => {
    const ok = readReport('Done!\n```json\n{"items":[{"organizationId":"' + id + '","status":"sent","note":"ok"}]}\n```');
    expect(ok.ok && ok.items[0]!.status).toBe('sent');
    expect(readReport('not json').ok).toBe(false);
    expect(readReport('{"items":[{"organizationId":"' + id + '","status":"deleted"}]}').ok).toBe(false);
  });
});

describe('Copy for Claude and the pasted report', () => {
  it('reserves the leads with the claude writer, copies the prompt, then previews and applies a report', async () => {
    const copied: string[] = [];
    Object.assign(navigator, { clipboard: { writeText: async (t: string) => { copied.push(t); } } });
    const w = mount(OutreachButton, { props: { isOwner: true } });
    await flushPromises();
    await w.find('button').trigger('click');
    await flushPromises();
    await w.findAll('button').find((b) => b.text().startsWith('Copy for Claude'))!.trigger('click');
    await flushPromises();
    const reserve = posts.find((p) => p.url === '/api/admin/outreach/drafts')!;
    expect(reserve.body.writer).toBe('claude');
    expect(copied[0]).toContain('Camp 1');
    await w.find('#report-text').setValue('```json\n{"items":[{"organizationId":"' + cand(1).organizationId + '","status":"replied","note":"Wants a call"}]}\n```');
    await w.findAll('button').find((b) => b.text() === 'Check report')!.trigger('click');
    expect(w.text()).toContain('Replied: moves to Contacted');
    expect(posts.some((p) => p.url.endsWith('/report'))).toBe(false);
    await w.findAll('button').find((b) => b.text() === 'Apply report')!.trigger('click');
    await flushPromises();
    expect(posts.at(-1)!.url).toBe('/api/admin/outreach/report');
  });
});
