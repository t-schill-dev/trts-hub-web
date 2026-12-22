import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import InvoicesPanel from '../components/InvoicesPanel.vue';
import ClientInvoices from '../components/ClientInvoices.vue';
import { formatInvoiceAmount, parseAmountCents } from '../lib/format';

// Phase 6a screens: the staff invoice list and the client's read-only view.
const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
type Call = { method: string; path: string; body: any };
let calls: Call[];
function mockApi(routes: Record<string, (body: any) => Promise<Response>>) {
  calls = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    const method = init?.method ?? 'GET';
    const path = String(url);
    calls.push({ method, path, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    const h = routes[`${method} ${path}`];
    return h ? h(init?.body ? JSON.parse(String(init.body)) : undefined) : json(404, { error: 'not_found' });
  });
}
const inv = (o: Record<string, unknown> = {}) => ({
  id: 'i1', organizationId: 'o1', organizationName: 'Harbor Co', projectId: 'p1', projectName: 'Harbor course',
  deliverableId: null, deliverableTitle: null, label: 'Deposit (25%)', amountCents: 125000, currency: 'USD', status: 'sent',
  sentOn: '2026-12-08', followUpOn: '2026-12-15', paidOn: null, link: 'https://pay.example/1', document: null, overdue: false,
  createdAt: '2026-12-08T15:00:00Z', ...o,
});
const clientInv = (o: Record<string, unknown> = {}) => {
  const { organizationId: _a, organizationName: _b, projectId: _c, followUpOn: _d, overdue: _e, ...rest } = inv(o) as any;
  return rest;
};
const suggestionRow = { id: 's1', invoiceId: 'i1', txnDate: '2026-12-10', amountCents: 125000, payee: 'HARBOR CO', description: 'ACH', strength: 'strong', reasons: ['Same amount'] };
afterEach(() => vi.restoreAllMocks());

describe('money helpers', () => {
  it('shows the currency code so US and Canadian dollars are never confused', () => {
    expect(formatInvoiceAmount(125000, 'CAD')).toBe('CAD 1,250.00');
    expect(formatInvoiceAmount(5, 'USD')).toBe('USD 0.05');
  });
  it('reads plain amounts into whole cents and refuses the rest', () => {
    expect(parseAmountCents('1,250.50')).toBe(125050);
    expect(parseAmountCents('1250')).toBe(125000);
    for (const bad of ['', '0', '-5', '12.345', 'abc', '$100']) expect(parseAmountCents(bad)).toBeNull();
  });
});

describe('staff invoices', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('lists invoices with status in words, marks one paid, and shows every currency apart', async () => {
    let list = [inv({ overdue: true }), inv({ id: 'i2', label: 'Module 1', currency: 'CAD', amountCents: 250000, status: 'draft', sentOn: null, followUpOn: null })];
    mockApi({
      'GET /api/admin/invoices': () => json(200, { invoices: list }),
      'POST /api/admin/invoices/i1/status': () => {
        list = [inv({ status: 'paid', paidOn: '2026-12-10' }), list[1]!];
        return json(200, list[0]);
      },
    });
    const w = mount(InvoicesPanel, { props: { canWrite: true } });
    await flushPromises();
    const rows = w.findAll('.invoice-row');
    expect(rows).toHaveLength(2);
    expect(rows[0]!.text()).toContain('Harbor Co');
    expect(rows[0]!.text()).toContain('USD 1,250.00');
    expect(rows[0]!.text()).toContain('Overdue');
    expect(rows[1]!.text()).toContain('CAD 2,500.00');
    expect(rows[1]!.text()).toContain('Draft');
    await rows[0]!.findAll('button').find((b) => b.text() === 'Mark paid')!.trigger('click');
    await flushPromises();
    expect(calls.find((c) => c.path === '/api/admin/invoices/i1/status')!.body).toEqual({ status: 'paid' });
    expect(w.findAll('.invoice-row')[0]!.text()).toContain('Paid');
  });

  it('the assistant sees no buttons to change anything', async () => {
    mockApi({ 'GET /api/admin/invoices': () => json(200, { invoices: [inv()] }) });
    const w = mount(InvoicesPanel, { props: { canWrite: false } });
    await flushPromises();
    expect(w.findAll('button:not(.th-sort)')).toHaveLength(0);
    expect(w.text()).not.toContain('Add invoice');
  });

  it('adds a draft in Canadian dollars with the amount in cents, and refuses a bad amount before sending', async () => {
    mockApi({
      'GET /api/admin/invoices?organizationId=o1': () => json(200, { invoices: [] }),
      'POST /api/admin/projects/p1/invoices': (b) => json(201, inv({ ...b, status: 'draft', sentOn: null })),
    });
    const w = mount(InvoicesPanel, { props: { organizationId: 'o1', projects: [{ id: 'p1', name: 'Harbor course' }], canWrite: true } });
    await flushPromises();
    await w.findAll('button').find((b) => b.text() === 'Add invoice')!.trigger('click');
    const inputs = w.findAll('input');
    await inputs[0]!.setValue('Module 1');
    await inputs[1]!.setValue('twelve');
    await w.find('select').setValue('CAD');
    await w.find('form').trigger('submit');
    expect(w.find('[role=alert]').text()).toContain('Enter the amount');
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
    await inputs[1]!.setValue('2,500.00');
    await w.find('form').trigger('submit');
    await flushPromises();
    const post = calls.find((c) => c.method === 'POST')!;
    expect(post.body).toMatchObject({ label: 'Module 1', amountCents: 250000, currency: 'CAD' });
  });

  it('explains a refused change in plain words', async () => {
    mockApi({
      'GET /api/admin/invoices': () => json(200, { invoices: [inv({ status: 'draft', sentOn: null })] }),
      'POST /api/admin/invoices/i1/status': () => json(400, { error: 'invoice_needs_link' }),
    });
    const w = mount(InvoicesPanel, { props: { canWrite: true } });
    await flushPromises();
    await w.findAll('button').find((b) => b.text() === 'Mark sent')!.trigger('click');
    await flushPromises();
    expect(w.find('[role=alert]').text()).toContain('payment link or an invoice file');
  });
});

describe('client invoices', () => {
  it('shows only when there are invoices, with Unpaid and Paid in words and no staff details', async () => {
    mockApi({ 'GET /api/me/invoices': () => json(200, { invoices: [clientInv(), clientInv({ id: 'i2', label: 'Module 1', status: 'paid', paidOn: '2026-12-10', currency: 'CAD' })] }) });
    const w = mount(ClientInvoices);
    await flushPromises();
    const text = w.text();
    expect(text).toContain('Unpaid');
    expect(text).toContain('Paid');
    expect(text).toContain('CAD 1,250.00');
    expect(text).not.toContain('Follow up');
    expect(w.find('a').attributes('href')).toBe('https://pay.example/1');
    expect(w.findAll('a')).toHaveLength(1); // a paid invoice has no pay link
  });

  it('renders nothing when there are no invoices or the list cannot load', async () => {
    mockApi({ 'GET /api/me/invoices': () => json(200, { invoices: [] }) });
    const empty = mount(ClientInvoices);
    await flushPromises();
    expect(empty.find('section').exists()).toBe(false);
    mockApi({ 'GET /api/me/invoices': () => json(500, { error: 'x' }) });
    const failed = mount(ClientInvoices);
    await flushPromises();
    expect(failed.find('section').exists()).toBe(false);
  });
});

describe('accounting', () => {
  it('the menu has Invoices and Books, each one click under Finance, and the old invoices address redirects', async () => {
    const { router } = await import('../router');
    const rec = (path: string) => router.getRoutes().find((r) => r.path === path)!;
    expect(rec('/admin/invoices').redirect).toEqual({ name: 'admin-accounting-invoices' });
    expect(router.resolve('/admin/accounting/invoices').name).toBe('admin-accounting-invoices');
    expect(router.resolve('/admin/accounting/books').name).toBe('admin-accounting-books');
    const { STAFF_MAIN } = await import('../components/staffMenu');
    for (const [name, label] of [['admin-accounting-invoices', 'Invoices'], ['admin-accounting-books', 'Books']] as const) {
      const item = STAFF_MAIN.find((i) => i.name === name)!;
      expect(item.label).toBe(label);
      expect(item.group).toBe('Finance');
      expect(item.planned).toBeFalsy();
    }
    expect(STAFF_MAIN.some((i) => i.label === 'Accounting')).toBe(false);
  });

  it('Books shows a read-only view and a button that opens the full app in a new tab', async () => {
    const urls: string[] = [];
    vi.stubGlobal('fetch', async (u: string) => {
      urls.push(u);
      const body = u.includes('/summary')
        ? { from: '2026-12-01', to: '2026-12-12', transactions: 2, money_in: '100.00', money_out: '-40.00', net: '60.00', by_category: [{ category: 'Software', total: '-40.00' }] }
        : { count: 1, transactions: [{ id: 't1', txn_date: '2026-12-10', amount: '-40.00', payee_name: 'Cloud Co', description_raw: null }] };
      return new Response(JSON.stringify(body), { status: 200 });
    });
    const Books = (await import('../views/admin/AccountingBooksView.vue')).default;
    const w = mount(Books, { global: { stubs: { 'router-link': true } } });
    await flushPromises();
    const a = w.find('a[target=_blank]');
    expect(a.attributes('href')).toBe('https://books.traumaresponsive-trainingsolutions.com');
    expect(a.attributes('rel')).toContain('noopener');
    expect(a.get('.sr-only').text()).toContain('opens in a new tab');
    expect(urls.some((u) => u.startsWith('/api/admin/books/summary?from='))).toBe(true);
    expect(w.text()).toContain('$60.00');
    expect(w.text()).toContain('Cloud Co');
    vi.unstubAllGlobals();
  });

  it('Books shows one line about unpaid invoices, each currency apart, and the payments waiting to be confirmed', async () => {
    vi.stubGlobal('fetch', async (u: string) => {
      if (u === '/api/admin/invoices') return new Response(JSON.stringify({ invoices: [inv(), inv({ id: 'i2', amountCents: 50000, currency: 'CAD' }), inv({ id: 'i3', status: 'paid', paidOn: '2026-12-10' })] }), { status: 200 });
      if (u === '/api/admin/payment-suggestions') return new Response(JSON.stringify({ suggestions: [suggestionRow] }), { status: 200 });
      return new Response(JSON.stringify({ count: 0, transactions: [], from: '2026-12-01', to: '2026-12-12', transactions_: 0, money_in: '0', money_out: '0', net: '0', by_category: [] }), { status: 200 });
    });
    const Books = (await import('../views/admin/AccountingBooksView.vue')).default;
    const w = mount(Books, { global: { stubs: { 'router-link': true } } });
    await flushPromises();
    expect(w.text()).toContain('2 unpaid invoices, USD 1,250.00 and CAD 500.00.');
    expect(w.text()).toContain('1 possible payment found in Books to review.');
    vi.unstubAllGlobals();
  });

  it('Books says plainly when the hub is not connected yet', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ error: 'not_configured' }), { status: 503 }));
    const Books = (await import('../views/admin/AccountingBooksView.vue')).default;
    const w = mount(Books, { global: { stubs: { 'router-link': true } } });
    await flushPromises();
    expect(w.get('[role=alert]').text()).toContain('LEDGERLINE_API_TOKEN');
    vi.unstubAllGlobals();
  });

  it('the shell for Email lists their planned sections as Soon', async () => {
    const Soon = (await import('../views/admin/StaffComingSoonView.vue')).default;
    const w = mount(Soon, { props: { area: 'email' }, global: { stubs: { 'router-link': true } } });
    expect(w.findAll('.shell-tab').map((t) => t.text())).toEqual(['Inbox Soon', 'Sent Soon', 'Templates Soon']);
  });
});

describe('payment suggestions', () => {
  beforeEach(() => setActivePinia(createPinia()));
  const suggestion = { id: 's1', invoiceId: 'i1', txnDate: '2026-12-10', amountCents: 125000, payee: 'HARBOR CO', description: 'ACH', strength: 'strong', reasons: ['Same amount', 'Payer text mentions "harbor"'] };

  it('shows a found payment on the unpaid invoice and confirms it only when the owner presses the button', async () => {
    let list: any[] = [inv()];
    let open: any[] = [suggestion];
    mockApi({
      'GET /api/admin/invoices': () => json(200, { invoices: list }),
      'GET /api/admin/payment-suggestions': () => json(200, { suggestions: open }),
      'POST /api/admin/payment-suggestions/s1': (b) => {
        expect(b).toEqual({ decision: 'confirm' });
        list = [inv({ status: 'paid', paidOn: '2026-12-10' })];
        open = [];
        return json(200, list[0]);
      },
    });
    const w = mount(InvoicesPanel, { props: { canWrite: true } });
    await flushPromises();
    expect(w.text()).toContain('Payment found:');
    expect(w.text()).toContain('HARBOR CO');
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
    await w.findAll('button').find((b) => b.text().includes('Confirm paid'))!.trigger('click');
    await flushPromises();
    expect(w.text()).not.toContain('Payment found:');
    expect(w.text()).toContain('Paid');
  });

  it('the assistant can confirm a found payment but cannot say Not a match', async () => {
    mockApi({ 'GET /api/admin/invoices': () => json(200, { invoices: [inv()] }), 'GET /api/admin/payment-suggestions': () => json(200, { suggestions: [suggestion] }) });
    const w = mount(InvoicesPanel, { props: { canWrite: false, canConfirm: true } });
    await flushPromises();
    expect(w.text()).toContain('Confirm paid');
    expect(w.text()).not.toContain('Not a match');
  });

  it('a reader with no accounting role sees a found payment but has no buttons', async () => {
    mockApi({ 'GET /api/admin/invoices': () => json(200, { invoices: [inv()] }), 'GET /api/admin/payment-suggestions': () => json(200, { suggestions: [suggestion] }) });
    const w = mount(InvoicesPanel, { props: { canWrite: false } });
    await flushPromises();
    expect(w.text()).toContain('Payment found:');
    expect(w.text()).not.toContain('Confirm paid');
    expect(w.text()).not.toContain('Not a match');
  });

  it('a failed suggestions call leaves the invoice list working', async () => {
    mockApi({ 'GET /api/admin/invoices': () => json(200, { invoices: [inv()] }), 'GET /api/admin/payment-suggestions': () => json(500, { error: 'x' }) });
    const w = mount(InvoicesPanel, { props: { canWrite: true } });
    await flushPromises();
    expect(w.text()).toContain('Deposit (25%)');
    expect(w.text()).not.toContain('Possible payment');
  });
});
