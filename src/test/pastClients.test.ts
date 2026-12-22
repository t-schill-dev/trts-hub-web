import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CrmContactsView from '../views/admin/CrmContactsView.vue';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

const row = (over: Record<string, unknown>) => ({
  organizationId: '11111111-1111-4111-8111-111111111111', name: 'Harbor Health', lifecycle: 'past_client', tags: [], source: null, origin: null,
  contactName: 'Dana Reyes', stage: null, followUpOn: null, lastActivityAt: null, portalStage: null, active: false, emails: ['dana@harbor.example'], people: [], possibleDuplicateOf: null, ...over,
});
let posted: string[] = [];

beforeEach(() => {
  setActivePinia(createPinia());
  posted = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    const path = String(url);
    if (path === '/api/admin/organizations') return json(200, { contacts: [row({}), row({ organizationId: '22222222-2222-4222-8222-222222222222', name: 'Pine Camp', emails: ['sam@pine.example'], people: [], possibleDuplicateOf: null, contactName: 'Sam' })] });
    if (path.endsWith('/archive') && init?.method === 'POST') {
      posted.push(`${path} ${init.body}`);
      return json(200, { ok: true });
    }
    return json(404, { error: 'not_found' });
  });
});
afterEach(() => vi.restoreAllMocks());

const stubs = { RouterLink: { template: '<a><slot /></a>' } };

describe('past clients', () => {
  it('can be found by email and restored', async () => {
    const w = mount(CrmContactsView, { global: { stubs } });
    await flushPromises();
    await w.findAll('.seg button').find((b) => b.text().startsWith('Past clients'))!.trigger('click');
    await w.find('#q').setValue('sam@pine');
    expect(w.text()).toContain('Pine Camp');
    expect(w.text()).not.toContain('Harbor Health');
    await w.findAll('button').find((b) => b.text().startsWith('Restore'))!.trigger('click');
    await flushPromises();
    expect(posted).toEqual(['/api/admin/organizations/22222222-2222-4222-8222-222222222222/archive {"archived":false}']);
    expect(w.text()).toContain('is a client again');
  });
});
