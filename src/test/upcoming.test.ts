import { describe, expect, it } from 'vitest';
import { upcomingGroup } from '../lib/upcoming';

// 2026-12-16 is a Wednesday.
describe('upcoming groups', () => {
  it('splits later dates into tomorrow, later this week, next week and later', () => {
    const today = '2026-12-16';
    expect(upcomingGroup('2026-12-16', today)).toBeNull();
    expect(upcomingGroup('2026-12-10', today)).toBeNull();
    expect(upcomingGroup('2026-12-17', today)).toBe('tomorrow');
    expect(upcomingGroup('2026-12-20', today)).toBe('this_week'); // Sunday
    expect(upcomingGroup('2026-12-21', today)).toBe('next_week'); // Monday
    expect(upcomingGroup('2026-12-27', today)).toBe('next_week'); // the Sunday after
    expect(upcomingGroup('2026-12-28', today)).toBe('later');
  });
  it('on a Sunday, tomorrow is next week\'s Monday and still reads as tomorrow', () => {
    expect(upcomingGroup('2026-12-21', '2026-12-20')).toBe('tomorrow');
    expect(upcomingGroup('2026-12-22', '2026-12-20')).toBe('next_week');
  });
});
