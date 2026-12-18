import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ClaudeReports from '../components/ClaudeReports.vue';

const json = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } }));
const ORG = '00000000-0000-4000-8000-000000000001';
const REPORT = { id: '00000000-0000-4000-8000-0000000000b1', createdAt: '2026-12-15T12:00:00Z', source: 'Claude', items: [{ organizationId: ORG, status: 'sent', organizationName: 'Camp One', draftStatus: 'draft' }] };
let state: { connectorOn: boolean; waiting: number };
let reports: unknown[];
let posts: { url: string; body: any }[];
beforeEach(() => {
  setActivePinia(createPinia());
  posts = [];
  state = { connectorOn: true, waiting: 1 };
  reports = [REPORT];
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    const p = String(url);
    if (init?.method === 'POST') {
      posts.push({ url: p, body: JSON.parse(String(init.body)) });
      if (p.endsWith('/connector')) { state = { ...state, connectorOn: JSON.parse(String(init.body)).on }; return json(state); }
      reports = [];
      return json({ applied: 1, skipped: [] });
    }
    if (p.endsWith('/connector')) return json(state);
    if (p.endsWith('/pending')) return json({ reports });
    return json({});
  });
});
afterEach(() => vi.restoreAllMocks());

describe('Claude reports card', () => {
  it('lists a waiting report and changes nothing until Apply is pressed', async () => {
    const w = mount(ClaudeReports);
    await flushPromises();
    expect(w.text()).toContain('Waiting for your OK');
    expect(w.text()).toContain('Camp One');
    expect(w.text()).toContain('Sent: moves to Contacted');
    expect(posts).toHaveLength(0);
    await w.findAll('button').find((b) => b.text() === 'Apply report')!.trigger('click');
    await flushPromises();
    expect(posts[0]!.url).toContain(`/pending/${REPORT.id}`);
    expect(posts[0]!.body).toEqual({ action: 'apply' });
    expect(w.emitted('applied')).toBeTruthy();
    expect(w.text()).toContain('Nothing is waiting');
  });
  it('sets a report aside and switches the connector off', async () => {
    const w = mount(ClaudeReports);
    await flushPromises();
    await w.findAll('button').find((b) => b.text() === 'Set aside')!.trigger('click');
    await flushPromises();
    expect(posts[0]!.body).toEqual({ action: 'reject' });
    expect(w.emitted('applied')).toBeFalsy();
    await w.findAll('button').find((b) => b.text().startsWith('Switch connector off'))!.trigger('click');
    await flushPromises();
    expect(posts[1]!.body).toEqual({ on: false });
  });
  it('offers to switch it on when it is off', async () => {
    state = { connectorOn: false, waiting: 0 }; reports = [];
    const w = mount(ClaudeReports);
    await flushPromises();
    expect(w.text()).toContain('Off.');
    await w.find('button').trigger('click');
    await flushPromises();
    expect(posts[0]!.body).toEqual({ on: true });
  });
});
