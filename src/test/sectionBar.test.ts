import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import SectionBar from '../components/SectionBar.vue';

const stubs = { RouterLink: { props: ['to'], template: '<a><slot /></a>' } };
const items = [
  { key: 'a', label: 'Overview', to: { name: 'a' } },
  { key: 'b', label: 'Messages', to: { name: 'b' }, count: { n: 2, words: 'waiting on you' } },
  { key: 'c', label: 'Files', to: { name: 'c' } },
];

describe('SectionBar', () => {
  it('lists the sub-pages in a labelled nav and marks only the current one', () => {
    const w = mount(SectionBar, { props: { items, current: 'b', label: 'Client sections' }, global: { stubs } });
    expect(w.get('nav').attributes('aria-label')).toBe('Client sections');
    expect(w.findAll('.section-link').map((a) => a.text().split(/\d/)[0]!.trim())).toEqual(['Overview', 'Messages', 'Files']);
    expect(w.get('.section-count .sr-only').text()).toBe('2 waiting on you');
    expect(w.findAll('[aria-current="page"]')).toHaveLength(1);
    expect(w.get('[aria-current="page"]').text()).toContain('Messages');
  });

  it('shows a count only above zero', () => {
    const w = mount(SectionBar, { props: { items: [{ key: 'a', label: 'Overview', to: '/', count: null }], current: 'a', label: 'x' }, global: { stubs } });
    expect(w.find('.section-count').exists()).toBe(false);
  });
});
