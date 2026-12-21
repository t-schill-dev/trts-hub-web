import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AskGateView from '../views/admin/AskGateView.vue';

const json = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } }));
const start = (configured: boolean) => ({ configured, models: [{ id: 'claude-sonnet-5-5', name: 'Sonnet 5.5', note: 'x' }], defaultModel: 'claude-sonnet-5-5', maxTokens: 1500, monthCalls: 0, monthCostUsd: 0, drafts: [] });
beforeEach(() => setActivePinia(createPinia()));
afterEach(() => vi.restoreAllMocks());

describe('Ask Claude gate', () => {
  it('shows Coming soon while the API key is missing', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(start(false)));
    const w = mount(AskGateView, { global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });
    await flushPromises();
    expect(w.text()).toContain('Not built yet');
    expect(w.get('h1').text()).toBe('Ask Claude');
  });
  it('opens the real page once the key is set', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(start(true)));
    const w = mount(AskGateView, { global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });
    await flushPromises();
    expect(w.text()).not.toContain('Not built yet');
  });
});
