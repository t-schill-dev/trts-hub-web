/** Where a later date sits relative to today, for the Calendar's Upcoming list. Weeks run Monday to Sunday. */
export type UpcomingGroup = 'tomorrow' | 'this_week' | 'next_week' | 'later';

export const UPCOMING_LABEL: Record<UpcomingGroup, string> = {
  tomorrow: 'Tomorrow',
  this_week: 'Later this week',
  next_week: 'Next week',
  later: 'Later',
};
export const UPCOMING_ORDER: UpcomingGroup[] = ['tomorrow', 'this_week', 'next_week', 'later'];

const DAY = 86_400_000;
const ms = (key: string) => Date.parse(`${key}T00:00:00Z`);

/** `on` and `today` are plain dates (YYYY-MM-DD). Today and earlier are not upcoming, so they return null. */
export function upcomingGroup(on: string, today: string): UpcomingGroup | null {
  const d = Math.round((ms(on) - ms(today)) / DAY);
  if (d <= 0) return null;
  if (d === 1) return 'tomorrow';
  const sinceMonday = (new Date(ms(today)).getUTCDay() + 6) % 7;
  const daysToNextMonday = 7 - sinceMonday;
  if (d < daysToNextMonday) return 'this_week';
  if (d < daysToNextMonday + 7) return 'next_week';
  return 'later';
}
