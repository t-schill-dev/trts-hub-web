// Dates in the portal's time zone (VITE_TIME_ZONE), for admin and client screens.
import { site } from '../config/site';

const dateFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: site.timeZone,
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});
const dateTimeFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: site.timeZone,
  timeZoneName: 'short',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

/** Money as "CAD 1,250.00": the code is always shown, so US and Canadian dollars are never mixed up. */
export const formatInvoiceAmount = (cents: number, currency: string) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency, currencyDisplay: 'code' }).format(cents / 100).replace(/\u00a0/g, ' ');
/** "1,250.50" or "1250" to whole cents; null when it is not a plain amount. */
export const parseAmountCents = (text: string): number | null => {
  const t = text.trim().replace(/,/g, '');
  return /^\d{1,9}(\.\d{1,2})?$/.test(t) && Number(t) > 0 ? Math.round(Number(t) * 100) : null;
};

export const formatDate = (iso: string | null) => (iso ? dateFmt.format(new Date(iso)) : 'Never');
// A date with no time of day ("2026-12-14", a due date) is a calendar day, not a moment: formatting it
// in the portal's time zone would show the day before. Format it as the same day everywhere.
const calendarFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' });
export const formatCalendarDate = (ymd: string | null) => (ymd ? calendarFmt.format(new Date(`${ymd.slice(0, 10)}T00:00:00Z`)) : 'No date');
export const formatDateTime = (iso: string | null) => (iso ? dateTimeFmt.format(new Date(iso)) : 'Never');

const moneyFmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
/** Whole dollars, for proposal values and revenue. */
export const formatMoney = (n: number) => moneyFmt.format(n);
