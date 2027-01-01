import { addDays, fmt, fmtLong, fmtMonth, monthStart, weekStart } from './dates'

export type Size = 'day' | 'week' | 'month'
const keyOf = { day: (d: string) => d, week: weekStart, month: monthStart }

export function labels(start: string, size: Size) {
  return size === 'month' ? { label: fmtMonth(start), full: fmt(start, { month: 'long', year: 'numeric' }) }
    : size === 'week' ? { label: fmt(start), full: `Week of ${fmtLong(start)}` } : { label: fmt(start), full: fmtLong(start) }
}

/** Sum values per day, week or month over a date range, keeping empty periods as real zeros. */
export function bucket<T>(xs: T[], date: (x: T) => string, value: (x: T) => number, from: string, to: string, size: Size) {
  const totals = new Map<string, number>()
  for (let d = from; d <= to; d = addDays(d, 1)) totals.set(keyOf[size](d), 0)
  for (const x of xs) if (date(x) >= from && date(x) <= to) {
    const k = keyOf[size](date(x))
    totals.set(k, (totals.get(k) ?? 0) + value(x))
  }
  return [...totals].map(([start, v]) => ({ ...labels(start, size), v }))
}
