import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AddLeadForm from '../components/AddLeadForm.vue';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
let bodies: Record<string, unknown>[] = [];

beforeEach(() => {
  setActivePinia(createPinia());
  bodies = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation((_url, init) => {
    const b = JSON.parse(String(init?.body ?? '{}'));
    bodies.push(b);
    return b.force
      ? json(201, { created: true, organizationId: 'o1', dealId: 'd1' })
      : json(200, { created: false, duplicates: [{ organizationId: '11111111-1111-4111-8111-111111111111', name: 'Camp Co', lifecycle: 'lead', reasons: ['same_name'] }] });
  });
});
afterEach(() => vi.restoreAllMocks());

describe('Add contact form', () => {
  it('does not close or say saved when the API found a duplicate, and saves with Create anyway', async () => {
    const w = mount(AddLeadForm, { global: { stubs: { 'router-link': { template: '<a><slot /></a>' } } } });
    await w.find('#al-org').setValue('Camp Co');
    await w.find('#al-contact').setValue('Jo');
    await w.find('input[value="inbound"]').setValue(true);
    await w.find('form').trigger('submit');
    await flushPromises();
    expect(w.emitted('saved')).toBeUndefined();
    expect(w.text()).toContain('Not saved yet');
    expect(w.text()).toContain('Camp Co');
    const anyway = w.findAll('button').find((b) => b.text() === 'Create anyway')!;
    await anyway.trigger('click');
    await flushPromises();
    expect(bodies[1]?.force).toBe(true);
    expect(w.emitted('saved')).toHaveLength(1);
  });
});
