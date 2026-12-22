import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import ChoiceTabs from '../components/ChoiceTabs.vue';

const items = [
  { key: 'all', label: 'All', count: 11 },
  { key: 'lead', label: 'Leads', count: 2 },
  { key: 'closed', label: 'Later' },
];

describe('ChoiceTabs', () => {
  it('shows pills for wide screens and one drop-down with counts for phones', () => {
    const w = mount(ChoiceTabs, { props: { items, modelValue: 'lead', label: 'Show' } });
    const pills = w.findAll('.glass-pill');
    expect(pills.map((p) => p.text())).toEqual(['All 11', 'Leads 2', 'Later']);
    expect(pills[1]!.attributes('aria-pressed')).toBe('true');
    expect(pills[0]!.attributes('aria-pressed')).toBe('false');
    expect(w.findAll('option').map((o) => o.text())).toEqual(['All (11)', 'Leads (2)', 'Later']);
    expect(w.get('label').text()).toBe('Show');
  });

  it('reports the choice from either control', async () => {
    const w = mount(ChoiceTabs, { props: { items, modelValue: 'all', label: 'Show' } });
    await w.findAll('.glass-pill')[1]!.trigger('click');
    await w.get('select').setValue('closed');
    expect(w.emitted('update:modelValue')).toEqual([['lead'], ['closed']]);
  });
});
