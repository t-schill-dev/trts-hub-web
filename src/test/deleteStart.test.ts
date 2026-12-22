import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DeleteClientPanel from '../components/DeleteClientPanel.vue';
import CrmContactsView from '../views/admin/CrmContactsView.vue';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

const ORG = '11111111-1111-4111-8111-111111111111';
let calls: string[] = [];
let deleteStatus = 200;

beforeEach(() => {
  setActivePinia(createPinia());
  calls = [];
  deleteStatus = 200;
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    const path = String(url);
    if (path.endsWith('/delete-summary'))
      return json(200, { name: 'Harbor Health', lifecycle: 'client', people: 2, projects: 1, openProjects: 1, files: 3, deals: 1, contacts: 2 });
    if (path.endsWith('/delete') && init?.method === 'POST') {
      calls.push(`${path} ${init.body}`);
      return deleteStatus === 200 ? json(200, { ok: true }) : json(409, { error: 'name_mismatch' });
    }
    if (path === '/api/admin/organizations') return json(200, { contacts: [] });
    return json(404, { error: 'not_found' });
  });
});
afterEach(() => vi.restoreAllMocks());

describe('delete a client for good', () => {
  it('shows what goes, needs the typed name, then the code', async () => {
    const w = mount(DeleteClientPanel, { props: { organizationId: ORG, name: 'Harbor Health' } });
    await w.find('button').trigger('click');
    await flushPromises();
    expect(w.text()).toContain('3 files, also from storage');
    expect(w.text()).toContain('1 project (1 still open)');
    expect(w.find('input[inputmode="numeric"]').exists()).toBe(false);
    await w.find('#delete-name').setValue('harbor health');
    const code = w.find('input[inputmode="numeric"]');
    expect(code.exists()).toBe(true);
    await code.setValue('123456');
    await w.find('form').trigger('submit');
    await flushPromises();
    expect(calls).toEqual([`/api/admin/organizations/${ORG}/delete {"name":"harbor health","totpCode":"123456"}`]);
    expect(w.emitted('deleted')).toHaveLength(1);
  });

  it('says so when the server refuses the name', async () => {
    deleteStatus = 409;
    const w = mount(DeleteClientPanel, { props: { organizationId: ORG, name: 'Harbor Health' } });
    await w.find('button').trigger('click');
    await flushPromises();
    await w.find('#delete-name').setValue('Harbor Health');
    await w.find('input[inputmode="numeric"]').setValue('123456');
    await w.find('form').trigger('submit');
    await flushPromises();
    expect(w.text()).toContain('does not match');
    expect(w.emitted('deleted')).toBeUndefined();
  });
});

describe('add contact', () => {
  it('opens the add form for the owner', async () => {
    const { useSession } = await import('../stores/session');
    const session = useSession();
    vi.spyOn(session, 'isOwner', 'get').mockReturnValue(true);
    const w = mount(CrmContactsView, { global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });
    await flushPromises();
    await w.findAll('button').find((b) => b.text() === 'Add organization')!.trigger('click');
    expect(w.text()).toContain('Save');
  });
});
