import { describe, expect, it } from 'vitest';
import { dropTargets } from '../lib/crm';

describe('dropTargets', () => {
  it('lets a card move back from any column', () => {
    const t = dropTargets('meeting_scheduled');
    expect(t).toContain('to_contact');
    expect(t).toContain('contacted');
    expect(t).not.toContain('meeting_scheduled');
  });
});
