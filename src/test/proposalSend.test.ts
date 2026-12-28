import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axe from 'axe-core';
import ProposalSend from '../components/ProposalSend.vue';

// The proposal on a deal: 1. the file (from Files, or added here), 2. a draft in the hub with the file attached.
// Sending marks the deal sent on the server (API migration 0129); without the mailbox the Gmail way stays.

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const proposalFile = {
  id: '00000000-0000-4000-8000-0000000000f1', folder: 'from_owner', name: 'Proposal - Camp.pdf', size: 900, contentType: 'application/pdf',
  readOnly: false, addedAt: '2026-12-28T15:00:00Z', purpose: 'proposal',
};
let posts: { path: string; body: any }[];
function mockApi(opts: { files: unknown[]; connected: boolean }) {
  posts = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    const p = String(url);
    const method = init?.method ?? 'GET';
    if (method === 'POST') posts.push({ path: p, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    if (p === '/api/admin/organizations/o1/files') return json(200, { files: opts.files });
    if (p === '/api/admin/email/connection') return opts.connected ? json(200, { mailbox: 'saige@mail.example' }) : json(503, { error: 'not_configured' });
    if (p === '/api/admin/email/signatures') return json(200, { signatures: [] });
    if (p === '/api/admin/email/send') return json(200, { ok: true, id: 's1', threadId: 't1' });
    return json(404, { error: 'not_found' });
  });
}
const props = { dealId: '00000000-0000-4000-8000-0000000000d1', organizationId: 'o1', organizationName: 'Pine Camp', contactName: 'Jordan Pike', contactEmail: 'jordan@pine.example', proposalSentAt: null };

beforeEach(() => setActivePinia(createPinia()));
afterEach(() => vi.restoreAllMocks());

describe('sending the proposal', () => {
  it('asks for the proposal file first, and the draft warns when none is attached', async () => {
    mockApi({ files: [], connected: true });
    const w = mount(ProposalSend, { props, attachTo: document.body });
    await flushPromises();
    expect(w.get('.proposal-warn').text()).toContain('Add the proposal file first');
    expect(w.findAll('button').some((b) => b.text().startsWith('Add the proposal file'))).toBe(true);
    await w.findAll('button').find((b) => b.text().startsWith('Create draft'))!.trigger('click');
    await flushPromises();
    expect(w.text()).toContain('No proposal file is attached');
    const r = await axe.run(w.element, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations.map((v) => v.id)).toEqual([]);
    w.unmount();
  });

  it('Create draft fills in the contact and text, attaches the file, and Send records it on the deal', async () => {
    mockApi({ files: [proposalFile], connected: true });
    const w = mount(ProposalSend, { props });
    await flushPromises();
    expect(w.text()).toContain('Proposal - Camp.pdf');
    expect(w.find('.proposal-warn').exists()).toBe(false);
    await w.findAll('button').find((b) => b.text().startsWith('Create draft'))!.trigger('click');
    await flushPromises();
    expect((w.get('input[aria-label="To"]').element as HTMLInputElement).value).toBe('jordan@pine.example');
    expect((w.get('input[aria-label="Subject"]').element as HTMLInputElement).value).toBe('Proposal for Pine Camp');
    expect(w.get('.attached').text()).toContain('Proposal - Camp.pdf');
    await w.get('form.compose').trigger('submit');
    await flushPromises();
    const send = posts.find((x) => x.path === '/api/admin/email/send')!;
    expect(send.body).toMatchObject({ to: ['jordan@pine.example'], attachmentIds: [proposalFile.id], proposalDealId: props.dealId });
    expect(send.body.body).toContain('Hi Jordan,');
    expect(w.emitted('changed')).toHaveLength(1);
  });

  it('without the mailbox it keeps the Gmail way and asks afterwards', async () => {
    mockApi({ files: [proposalFile], connected: false });
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const w = mount(ProposalSend, { props });
    await flushPromises();
    expect(w.findAll('button').some((b) => b.text().startsWith('Create draft'))).toBe(false);
    await w.findAll('button').find((b) => b.text().startsWith('Send proposal'))!.trigger('click');
    expect(open).toHaveBeenCalled();
    expect(w.text()).toContain('attach the proposal in the email yourself');
  });
});
