import { mount } from '@vue/test-utils';
import { routeLocationKey } from 'vue-router';
import { describe, expect, it } from 'vitest';
import AccountingView from '../views/admin/AccountingView.vue';

// Invoices and Books are menu entries under Finance, so the page does not repeat them in a bar of its own.
describe('Finance pages', () => {
  const stubs = { 'router-view': true, RouterLink: { template: '<a><slot /></a>' } };
  const at = (name: string) => mount(AccountingView, { global: { stubs, provide: { [routeLocationKey as symbol]: { name } } } });

  it('shows only the page title, with no second bar of Invoices and Books', () => {
    expect(at('admin-accounting-invoices').get('h1').text()).toBe('Invoices');
    expect(at('admin-accounting-books').get('h1').text()).toBe('Books');
    expect(at('admin-accounting-books').find('.section-link').exists()).toBe(false);
  });
});
