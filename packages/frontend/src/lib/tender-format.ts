export const tenderButton = 'inline-flex items-center justify-center gap-200 rounded-md border border-border px-300 py-200 text-200 font-semibold focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50';
export function procurementDate(value: string | null): string {
  return value ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`)) : 'Not published';
}
/** Whole days from today (UTC) to a YYYY-MM-DD date; negative when past. */
export function daysUntil(value: string, today = new Date().toISOString().slice(0, 10)): number {
  return Math.round((Date.parse(`${value}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}
export function deadlineHint(value: string | null): string {
  if (!value) return '';
  const days = daysUntil(value);
  return days < 0 ? 'Past deadline' : days === 0 ? 'Closes today' : `${days} day${days === 1 ? '' : 's'} left`;
}
export function fitTone(score: number): string {
  return score >= 70 ? 'bg-primary/15 text-primary' : score >= 40 ? 'bg-muted text-foreground' : 'bg-muted text-muted-foreground';
}
