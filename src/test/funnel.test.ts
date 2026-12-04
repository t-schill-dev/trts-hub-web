import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FunnelView from '../views/admin/FunnelView.vue';
import { useSession } from '../stores/session';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const data = {
  sources: [
    { source: 'Website form', lead: 2, opportunity: 1, client: 1, closed: 0, later: 0, total: 4, clientValue: 0 },
    { source: 'No source', lead: 1, opportunity: 0, client: 0, closed: 0, later: 0, total: 1, clientValue: 0 },
  ],
  origins: [
    { origin: 'inbound', lead: 2, opportunity: 1, client: 1, closed: 0, later: 0, total: 4, clientValue: 0 },
    { origin: 'outbound', lead: 1, opportunity: 0, client: 0, closed: 0, later: 0, total: 1, clientValue: 0 },
  ],
  links: [{ id: 'l1', slug: 'linkedin-post-accessibility', label: 'LinkedIn post: accessibility', createdAt: '2026-11-24T12:00:00Z', leads: 3 }],
};

beforeEach(() => {
  setActivePinia(createPinia());
  vi.spyOn(globalThis, 'fetch').mockImplementation((url) =>
    String(url) === '/api/admin/crm/funnel' ? json(200, data) : json(404, { error: 'not_found' }));
});
afterEach(() => vi.restoreAllMocks());
const as = (role: 'owner' | 'assistant') => {
  useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: role };
};

describe('Funnel', () => {
  it('shows counts by source, the won share and tracked links with a copy button', async () => {
    as('owner');
    const w = mount(FunnelView);
    await flushPromises();
    expect(w.text()).toContain('Website form');
    expect(w.text()).toContain('25%');
    expect(w.text()).toContain('3 leads');
    expect(w.text()).toContain('Opportunity');
    expect(w.text()).toContain('Inbound (they reached out)');
    expect(w.text()).toContain('Outbound (you reached out)');
    expect(w.text()).toContain('?src=linkedin-post-accessibility');
    expect(w.find('#link-label').exists()).toBe(true);
  });

  it('the assistant reads it and cannot create links', async () => {
    as('assistant');
    const w = mount(FunnelView);
    await flushPromises();
    expect(w.text()).toContain('Website form');
    expect(w.find('#link-label').exists()).toBe(false);
  });
});
