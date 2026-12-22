import { describe, expect, it } from 'vitest';
import { itemLink } from '../lib/clientItems';

const base = { id: 'c1', organizationId: 'org-1', organizationName: 'Harbor Health', context: null, authorName: 'Dana', preview: 'Hi', createdAt: '2026-12-07T13:00:00Z', read: false };

describe('where a notification opens', () => {
  it('a project message opens the client\'s Messages tab', () => {
    expect(itemLink({ ...base, area: 'message', targetId: null })).toEqual({ name: 'organization-project', params: { id: 'org-1' }, query: { tab: 'messages' } });
  });
  it('a step comment opens that step; a part and a requirement open theirs', () => {
    expect((itemLink({ ...base, area: 'step', targetId: 's1' }) as { query: unknown }).query).toEqual({ tab: 'overview', step: 's1' });
    expect((itemLink({ ...base, area: 'deliverable', targetId: 'd1' }) as { query: unknown }).query).toEqual({ tab: 'overview', deliverable: 'd1' });
    expect((itemLink({ ...base, area: 'requirement', targetId: 'r1' }) as { query: unknown }).query).toEqual({ tab: 'requirements', requirement: 'r1' });
  });
});

describe('project name in the headline', () => {
  it('shows the project beside the area when the row is given one', async () => {
    const { mount } = await import('@vue/test-utils');
    const { default: ClientItemRow } = await import('../components/ClientItemRow.vue');
    const w = mount(ClientItemRow, { props: { item: { ...base, area: 'message', targetId: null }, project: 'Website rebuild' } });
    expect(w.find('.item-project').text()).toBe('Website rebuild');
    const none = mount(ClientItemRow, { props: { item: { ...base, area: 'message', targetId: null } } });
    expect(none.find('.item-project').exists()).toBe(false);
  });
});
