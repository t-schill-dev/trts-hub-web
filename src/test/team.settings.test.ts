import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import TeamView from '../views/admin/TeamView.vue';
import { useSession } from '../stores/session';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const stubs = { RouterLink: { template: '<a><slot /></a>' } };
const staff = [
  { id: 'a1', email: 'owner@trts.example', role: 'owner', active: true, createdAt: '2026-11-12T12:00:00Z', hasSignedIn: true, lastSignInAt: '2026-11-24T12:00:00Z', you: true },
  { id: 'a2', email: 'helper@trts.example', role: 'assistant', active: true, createdAt: '2026-11-20T12:00:00Z', hasSignedIn: false, lastSignInAt: null, you: false },
];
let posts: { url: string; body: unknown }[] = [];

beforeEach(() => {
  setActivePinia(createPinia());
  posts = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    if (init?.method === 'POST') {
      posts.push({ url: String(url), body: JSON.parse(String(init.body)) });
      return String(url).endsWith('/remove') ? json(200, { ok: true, signedOut: true }) : json(201, { id: 'a3' });
    }
    return json(200, { staff });
  });
});
afterEach(() => vi.restoreAllMocks());
const as = (role: 'owner' | 'assistant') => {
  useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: role };
};

describe('Team and roles', () => {
  it('the owner adds an assistant after confirming the authenticator code', async () => {
    as('owner');
    const w = mount(TeamView, { global: { stubs } });
    await flushPromises();
    expect(w.text()).toContain('owner@trts.example (you)');
    expect(w.text()).toContain('Not signed in yet');
    await w.find('#assistant-email').setValue('new@trts.example');
    await w.find('form[novalidate]:not(.confirm)').trigger('submit');
    await flushPromises();
    expect(posts).toHaveLength(0); // nothing sent before the code
    await w.find('.confirm input').setValue('123456');
    await w.find('.confirm').trigger('submit');
    await flushPromises();
    expect(posts[0]).toEqual({ url: '/api/admin/staff', body: { email: 'new@trts.example', totpCode: '123456' } });
  });

  it('the assistant sees the team with no add or remove controls', async () => {
    as('assistant');
    const w = mount(TeamView, { global: { stubs } });
    await flushPromises();
    expect(w.text()).toContain('helper@trts.example');
    expect(w.find('#assistant-email').exists()).toBe(false);
    expect(w.text()).not.toContain('Remove assistant access');
  });
});
