import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axe from 'axe-core';
import EmailView from '../views/admin/EmailView.vue';
import TodayView from '../views/admin/TodayView.vue';
import { routeLocationKey } from 'vue-router';
import { useSession } from '../stores/session';

// A5 and A9: drafts for the owner to review, on the Email page (Drafts). Today only says how many wait. Nothing is sent; Sent and Discard only tidy the list.
const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const draft = (over: Record<string, unknown> = {}) => ({
  id: 'd1', kind: 'welcome', organizationId: 'o1', organizationName: 'Camp Example', projectId: null, title: 'Welcome draft for Camp Example',
  subject: 'Welcome, and what happens next', body: 'Hello Jordan,\n\nThank you for choosing to work with us.', details: {}, status: 'draft', createdAt: '2026-12-08T15:00:00Z', ...over,
});
const stubs = { RouterLink: { template: '<a><slot /></a>' } };
const onDrafts = { stubs, provide: { [routeLocationKey as symbol]: { name: 'admin-email', query: { tab: 'drafts' } } } };
let resolved: { path: string; body: unknown }[];
let drafts: unknown[];

beforeEach(() => {
  setActivePinia(createPinia());
  resolved = [];
  drafts = [draft(), draft({ id: 'd2', kind: 'weekly_update', title: 'Weekly update draft for Harbor', subject: 'This week on Harbor course', body: 'Hello Dana,' })];
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    const p = String(url);
    if (p === '/api/admin/drafts') return json({ drafts });
    if (p.startsWith('/api/admin/drafts/') && init?.method === 'POST') {
      resolved.push({ path: p, body: JSON.parse(String(init.body)) });
      return json({ status: JSON.parse(String(init.body)).status });
    }
    if (p === '/api/admin/crm/today') return json({ tasks: [], followUps: [], calls: [], clientSteps: [] });
    if (p === '/api/admin/crm/todays-few') return json({ limit: 5, addedToday: 0, items: [] });
    if (p.startsWith('/api/admin/crm/contacts')) return json({ contacts: [] });
    return json({ events: [], items: [], overdue: [] });
  });
});
afterEach(() => vi.restoreAllMocks());

describe('drafts in Email', () => {
  it('lists each draft with its text, says nothing is sent, and has no alarming words', async () => {
    useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'owner' };
    const w = mount(EmailView, { global: onDrafts, attachTo: document.body });
    await flushPromises();
    const card = w.get('.drafts-card');
    expect(card.get('h2').text()).toBe('Drafts to review');
    expect(card.text()).toContain('Nothing is sent');
    expect(card.text()).toContain('Welcome draft for Camp Example');
    expect(card.text()).toContain('This week on Harbor course');
    await card.findAll('button.mp-pick')[0]!.trigger('click');
    expect((card.get('#draft-text').element as HTMLTextAreaElement).value).toContain('Hello Jordan,');
    expect((card.get('#draft-subject').element as HTMLInputElement).value).toBe('Welcome, and what happens next');
    expect(card.text()).not.toMatch(/overdue|missing/i);
    const r = await axe.run(card.element as HTMLElement, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations.map((v) => v.id)).toEqual([]);
    w.unmount();
  });

  it('the owner marks one sent or discards it, and it leaves the list', async () => {
    useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'owner' };
    const w = mount(EmailView, { global: onDrafts, attachTo: document.body });
    await flushPromises();
    await w.get('.drafts-card').findAll('button.mp-pick')[0]!.trigger('click');
    const sent = w.get('.drafts-card').findAll('button').find((b) => b.text().startsWith('Sent'))!;
    await sent.trigger('click');
    await flushPromises();
    expect(resolved).toEqual([{ path: '/api/admin/drafts/d1', body: { status: 'sent' } }]);
    expect(w.get('.drafts-card').text()).not.toContain('Welcome draft for Camp Example');
    await w.get('.drafts-card').findAll('button.mp-pick')[0]!.trigger('click');
    const discard = w.get('.drafts-card').findAll('button').find((b) => b.text().startsWith('Discard'))!;
    await discard.trigger('click');
    await flushPromises();
    expect(resolved[1]).toEqual({ path: '/api/admin/drafts/d2', body: { status: 'discarded' } });
    expect(w.find('.drafts-card').exists()).toBe(false);
    w.unmount();
  });

  it('the assistant can read and copy but not change drafts; no card when there are none', async () => {
    useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'assistant' };
    const w = mount(EmailView, { global: onDrafts, attachTo: document.body });
    await flushPromises();
    await w.get('.drafts-card').findAll('button.mp-pick')[0]!.trigger('click');
    const names = w.get('.drafts-card').findAll('button').map((b) => b.text());
    expect(names.some((n) => n.startsWith('Copy text'))).toBe(true);
    expect(names.some((n) => n.startsWith('Sent') || n.startsWith('Discard'))).toBe(false);
    w.unmount();
    drafts = [];
    const w2 = mount(EmailView, { global: onDrafts, attachTo: document.body });
    await flushPromises();
    expect(w2.find('.drafts-card').exists()).toBe(false);
    w2.unmount();
  });
});

describe('drafts on Today', () => {
  it('only says how many drafts wait, with a link to Email', async () => {
    useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'owner' };
    const w = mount(TodayView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    expect(w.find('.drafts-card').exists()).toBe(false);
    expect(w.text()).toContain('2 drafts to review');
    w.unmount();
  });
});
