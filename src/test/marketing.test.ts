import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axe from 'axe-core';
import MarketingView from '../views/admin/MarketingView.vue';
import { useSession } from '../stores/session';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const acc = (id: string, platform: string, extra: Record<string, unknown> = {}) => ({ id, platform, name: null, handle: null, url: null, manager: null, note: null, status: 'not_connected', updatedAt: '2026-12-05T12:00:00Z', ...extra });
let list: any[] = [];
const calls: { method: string; path: string; body: any }[] = [];
const as = (role: 'owner' | 'assistant') => { useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: role }; };

beforeEach(() => {
  setActivePinia(createPinia());
  calls.length = 0;
  list = [acc('00000000-0000-4000-8000-000000000001', 'instagram', { handle: '@zz_test', url: 'https://instagram.com/zz_test', manager: 'ZZ Test' }), acc('00000000-0000-4000-8000-000000000002', 'other', { name: 'ZZ Test YouTube' })];
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    const path = String(url);
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) : null;
    if (method !== 'GET') calls.push({ method, path, body });
    if (path === '/api/admin/marketing/accounts' && method === 'GET') return json(200, { accounts: list });
    if (method === 'POST') return json(201, acc('00000000-0000-4000-8000-000000000009', body.platform, body));
    if (method === 'PUT') return json(200, acc('00000000-0000-4000-8000-000000000001', body.platform, body));
    return json(200, { ok: true });
  });
});
afterEach(() => vi.restoreAllMocks());

describe('Marketing accounts', () => {
  it('lists every platform as not connected; the owner adds an account and it is sent', async () => {
    as('owner');
    const w = mount(MarketingView, { attachTo: document.body });
    await flushPromises();
    expect(w.text()).toContain('Instagram');
    expect(w.text()).toContain('@zz_test');
    expect(w.text()).toContain('LinkedIn company page');
    expect(w.text()).toContain('ZZ Test YouTube');
    expect(w.findAll('.tag').every((t) => t.text() === 'Not connected')).toBe(true);
    await w.findAll('button').find((b) => b.text() === 'Add Facebook Page')!.trigger('click');
    await w.find('#mk-handle').setValue('ZZ Test Page');
    await w.find('#mk-url').setValue('http://facebook.com/zz');
    await w.find('form.mk-form').trigger('submit');
    await flushPromises();
    expect(w.text()).toContain('A link must start with https://');
    expect(calls).toHaveLength(0);
    await w.find('#mk-url').setValue('https://facebook.com/zz');
    await w.find('form.mk-form').trigger('submit');
    await flushPromises();
    expect(calls[0]).toMatchObject({ method: 'POST', path: '/api/admin/marketing/accounts', body: { platform: 'facebook', handle: 'ZZ Test Page', url: 'https://facebook.com/zz' } });
    const r = await axe.run(w.element as HTMLElement, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([]);
    w.unmount();
  });

  it('Other needs a name; editing sends a PUT; Remove sends a DELETE', async () => {
    as('owner');
    const w = mount(MarketingView);
    await flushPromises();
    await w.findAll('button').find((b) => b.text() === 'Add another account')!.trigger('click');
    await w.find('#mk-name').setValue('');
    await w.find('form.mk-form').trigger('submit');
    expect(w.text()).toContain('Give the account a name');
    await w.findAll('button').find((b) => b.text().startsWith('Cancel'))!.trigger('click');
    await w.findAll('button').find((b) => b.text().startsWith('Edit') && b.text().includes('Instagram'))!.trigger('click');
    await w.find('#mk-handle').setValue('@zz_new');
    await w.find('form.mk-form').trigger('submit');
    await flushPromises();
    expect(calls[0]).toMatchObject({ method: 'PUT', path: '/api/admin/marketing/accounts/00000000-0000-4000-8000-000000000001', body: { platform: 'instagram', handle: '@zz_new' } });
    await w.findAll('button').find((b) => b.text().startsWith('Remove') && b.text().includes('ZZ Test YouTube'))!.trigger('click');
    await flushPromises();
    expect(calls[1]).toMatchObject({ method: 'DELETE', path: '/api/admin/marketing/accounts/00000000-0000-4000-8000-000000000002' });
  });

  it('the assistant reads the list and sees no change buttons; wording has no em dash or rejected', async () => {
    as('assistant');
    const w = mount(MarketingView);
    await flushPromises();
    expect(w.text()).toContain('@zz_test');
    expect(w.text()).toContain('Only the owner can change it');
    expect(w.findAll('button')).toHaveLength(0);
    const src = MarketingView.toString();
    expect(src).not.toContain('—');
    expect(src.toLowerCase()).not.toContain('rejected');
  });
});
