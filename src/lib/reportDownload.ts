import { explain } from './adminApi';
import type { ReportName } from '../contract';

// One way to download a report CSV, used by the Reports page (money, clients, projects, invoices) and the Funnel
// page (pipeline lists). The owner only; the service checks again. Dates are YYYY-MM-DD, US Eastern.
export interface ReportParams { from?: string; to?: string; days?: number }
export type ReportOutcome = { ok: true } | { ok: false; message: string };

export async function downloadReport(name: ReportName, params: ReportParams = {}): Promise<ReportOutcome> {
  const qs = new URLSearchParams();
  if (params.from) qs.set('from', params.from);
  if (params.to) qs.set('to', params.to);
  if (params.days) qs.set('days', String(params.days));
  try {
    const res = await fetch(`/api/admin/reports/${name}.csv${qs.size ? `?${qs}` : ''}`, { credentials: 'same-origin' });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string; field?: string };
      return {
        ok: false,
        message: data.error === 'too_many_rows'
          ? 'That report has more than 10,000 rows. Choose a shorter date range and try again.'
          : data.error === 'invalid_input' ? 'Check the dates: the first date must not be after the last.' : explain(data.error ?? 'unknown_error', data.field),
      };
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = (res.headers.get('Content-Disposition') ?? '').match(/filename="([^"]+)"/)?.[1] ?? `${name}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return { ok: true };
  } catch {
    return { ok: false, message: 'We could not build that report. Please try again.' };
  }
}

const pad = (n: number) => String(n).padStart(2, '0');
/** The first and last day of a year, or of one month in it. Nothing picked means no limit. */
export function periodDates(year: number | null, month: number | null): { from?: string; to?: string } {
  if (!year) return {};
  if (!month) return { from: `${year}-01-01`, to: `${year}-12-31` };
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { from: `${year}-${pad(month)}-01`, to: `${year}-${pad(month)}-${pad(last)}` };
}
