import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CrmContactsView from '../views/admin/CrmContactsView.vue';
import { useSession } from '../stores/session';

const row = (id: string, name: string, emails: string[]) => ({
  organizationId: id, name, lifecycle: 'lead', tags: [], source: null, origin: null, contactName: null, stage: null,
  followUpOn: null, lastActivityAt: null, portalStage: null, active: true, emails, people: [], possibleDuplicateOf: null,
});

describe('contacts email filter', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'owner' };
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => Promise.resolve(new Response(
      JSON.stringify({ contacts: [row('1', 'Has Mail Co', ['a@x.org']), row('2', 'Form Only Co', [])] }), { status: 200, headers: { 'Content-Type': 'application/json' } })));
  });
  afterEach(() => vi.restoreAllMocks());
  it('filters by email present or missing and clears the filters', async () => {
    const w = mount(CrmContactsView, { global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });
    await flushPromises();
    expect(w.text()).toContain('2 contacts');
    await w.find('#email-filter').setValue('none');
    expect(w.text()).toContain('1 contacts');
    expect(w.text()).toContain('Form Only Co');
    expect(w.text()).not.toContain('Has Mail Co');
    await w.find('#email-filter').setValue('has');
    expect(w.text()).toContain('Has Mail Co');
    expect(w.text()).not.toContain('Form Only Co');
    await w.findAll('button').find((b) => b.text() === 'Clear filters')!.trigger('click');
    expect(w.text()).toContain('2 contacts');
    expect(w.findAll('button').some((b) => b.text() === 'Clear filters')).toBe(false);
  });
});
