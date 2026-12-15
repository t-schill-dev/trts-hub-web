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
  it('open as an addressed Gmail compose window and offer Do not contact', () => {
    const draft = { id: 'd1', kind: 'outreach', organizationId: 'o1', organizationName: 'Camp 1', projectId: null, title: 'First note to Camp 1', subject: 'Hello', body: 'Hi Pat', details: { to: 'p1@x.example', fit: 'Tagged Youth camp', research: [] }, status: 'draft', createdAt: '2026-12-15T15:00:00Z' };
    const w = mount(DraftsCard, { props: { drafts: [draft as any], busy: '', canEdit: true } });
    const href = w.find('a.button-link').attributes('href')!;
    expect(href).toContain('mail.google.com/mail/?view=cm');
    expect(href).toContain('to=p1%40x.example');
    expect(w.text()).toContain('Why this lead: Tagged Youth camp');
    expect(w.text()).toContain('Do not contact');
  });
});
