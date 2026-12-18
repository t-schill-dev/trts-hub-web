import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SignInView from '../views/SignInView.vue';
import { router } from '../router';
import { useSession } from '../stores/session';
import * as side from '../lib/addressSide';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

describe('sideOfHost and addressOfSide', () => {
  it('hub. is staff, portal. is clients, anything else shows both', () => {
    expect(side.sideOfHost('hub.traumaresponsive-trainingsolutions.com')).toBe('staff');
    expect(side.sideOfHost('portal.traumaresponsive-trainingsolutions.com')).toBe('client');
    expect(side.sideOfHost('PORTAL.example.test')).toBe('client');
    expect(side.sideOfHost('trts-hub-web-uat.account.workers.dev')).toBe('both');
    expect(side.sideOfHost('localhost')).toBe('both');
    expect(side.sideOfHost('hubspot.example.test')).toBe('both');
    expect(side.sideOfHost('hub-qa.traumaresponsive-trainingsolutions.com')).toBe('staff');
    expect(side.sideOfHost('portal-qa.traumaresponsive-trainingsolutions.com')).toBe('client');
    expect(side.sideOfHost('hub-qax.example.test')).toBe('both');
  });

  it('builds the other address from the one in the browser', () => {
    const loc = { protocol: 'https:', hostname: 'hub.example.test', port: '' };
    expect(side.addressOfSide('client', loc)).toBe('https://portal.example.test');
    expect(side.addressOfSide('staff', { ...loc, hostname: 'portal.example.test' })).toBe('https://hub.example.test');
    expect(side.addressOfSide('client', { ...loc, hostname: 'localhost', port: '5173' })).toBeNull();
    expect(side.addressOfSide('client', { ...loc, hostname: 'hub-qa.example.test' })).toBe('https://portal-qa.example.test');
    expect(side.addressOfSide('staff', { ...loc, hostname: 'portal-qa.example.test' })).toBe('https://hub-qa.example.test');
  });
});

describe('each address shows only its own side', () => {
  const admin = { role: 'admin', email: 'o@x.test', needsSecondStep: false, staffRole: 'owner' };
  const client = { role: 'client', email: 'c@x.test', isApprover: false, displayName: 'C' };

  beforeEach(() => setActivePinia(createPinia()));
  afterEach(() => vi.restoreAllMocks());

  /** The browser is on `at`, and GET /me answers `me` (null: signed out). Other calls answer empty. */
  function on(at: side.Side, me: unknown) {
    vi.spyOn(side, 'currentSide').mockReturnValue(at);
    return vi.spyOn(globalThis, 'fetch').mockImplementation((url) =>
      String(url) === '/api/me' ? (me ? json(200, me) : json(401, { error: 'unauthorized' })) : json(200, {}),
    );
  }
  const go = async (path: string) => {
    await router.push(path);
    await flushPromises();
    return router.currentRoute.value;
  };

  it('hub: a client page is "not found", with the address kept', async () => {
    on('staff', admin);
    const r = await go('/files');
    expect(r.name).toBe('not-found');
    expect(r.path).toBe('/files');
  });

  it('portal: a staff page is "not found", even before signing in', async () => {
    on('client', null);
    const r = await go('/admin/pipeline');
    expect(r.name).toBe('not-found');
    expect(r.path).toBe('/admin/pipeline');
  });

  it('hub: the start page still sends staff to their own screen; signed out goes to sign-in', async () => {
    on('staff', admin);
    expect((await go('/')).name).toBe('admin-today');
    setActivePinia(createPinia());
    on('staff', null);
    expect((await go('/')).name).toBe('sign-in');
  });

  it('portal: a client signs in and sees their own pages', async () => {
    on('client', client);
    expect((await go('/files')).name).toBe('files');
  });

  it('a client who signs in on the hub is signed out and told where to go', async () => {
    const fetchMock = on('staff', client);
    const r = await go('/');
    expect(r.name).toBe('sign-in');
    expect(r.query.wrong).toBe('client');
    expect(fetchMock.mock.calls.map((c) => String(c[0]))).toContain('/api/auth/sign-out');
    expect(useSession().signedIn).toBe(false);
  });

  it('staff who sign in on the portal are signed out and told where to go', async () => {
    on('client', admin);
    const r = await go('/admin');
    expect(r.name).toBe('sign-in');
    expect(r.query.wrong).toBe('staff');
  });

  it('previews and local show both sides, as before', async () => {
    on('both', admin);
    expect((await go('/admin/pipeline')).name).toBe('admin-pipeline');
  });

  it('the sign-in screen names the right address', async () => {
    on('staff', null);
    await router.push({ name: 'sign-in', query: { wrong: 'client' } });
    await flushPromises();
    vi.spyOn(side, 'addressOfSide').mockReturnValue('https://portal.example.test');
    const w = mount(SignInView, { global: { plugins: [router] } });
    expect(w.text()).toContain('Clients sign in at');
    expect(w.get('a[href="https://portal.example.test"]').text()).toBe('portal.example.test');
  });
});

describe('the browser tab name', () => {
  it('says Client Portal on the client side and TRTS Hub everywhere else', async () => {
    const { tabTitleFor } = await import('../lib/addressSide');
    expect(tabTitleFor('client')).toBe('Client Portal');
    expect(tabTitleFor('staff')).toBe('TRTS Hub');
    expect(tabTitleFor('both')).toBe('TRTS Hub');
  });
});
