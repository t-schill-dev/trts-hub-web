import { describe, expect, it } from 'vitest';
import { itemLink } from '../lib/clientItems';

const base = { id: 'c1', organizationId: 'org-1', organizationName: 'Harbor Health', context: null, authorName: 'Dana', preview: 'Hi', createdAt: '2026-12-07T13:00:00Z', read: false };

describe('where a notification opens', () => {
  it('a project message opens the client\'s Messages tab', () => {
    expect(itemLink({ ...base, area: 'message', targetId: null })).toEqual({ name: 'admin-client', params: { id: 'org-1' }, query: { tab: 'messages' } });
  });
  it('a step comment opens that step; a part and a requirement open theirs', () => {
    expect((itemLink({ ...base, area: 'step', targetId: 's1' }) as { query: unknown }).query).toEqual({ tab: 'start', step: 's1' });
    expect((itemLink({ ...base, area: 'deliverable', targetId: 'd1' }) as { query: unknown }).query).toEqual({ tab: 'project', deliverable: 'd1' });
    expect((itemLink({ ...base, area: 'requirement', targetId: 'r1' }) as { query: unknown }).query).toEqual({ tab: 'requirements', requirement: 'r1' });
  });
});
