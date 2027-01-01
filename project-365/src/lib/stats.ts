// Every number in the app comes from here, computed from saved records only.
import { TOTAL_DAYS, addDays, dayNumber, monthStart, prevMonthStart, weekStart } from './dates'
import type { Activity, DailyLog, Data } from './types'

/** open = today with nothing logged yet (not a miss until the day is over) */
export type DayStatus = 'complete' | 'partial' | 'rest' | 'missed' | 'open' | 'future'

export interface Day {
  date: string
  n: number
  status: DayStatus
  total: number
  completed: number
  priorityTotal: number
  priorityDone: number
  /** habits completed / habits on that day's list, 0-100 */
  pct: number
  /** discipline score 0-100: progress toward each target, priority habits weighted double */
  score: number
}

const progress = (l: DailyLog) => (l.completed ? 1 : Math.min((l.actual_qty ?? 0) / l.target_qty, 1))
export const hasProgress = (l: DailyLog) => l.completed || (l.actual_qty ?? 0) > 0

export function scoreOf(logs: DailyLog[]) {
  let got = 0, max = 0
  for (const l of logs) {
    const w = l.is_priority ? 2 : 1
    got += w * progress(l)
    max += w
  }
  return max ? Math.round((got / max) * 100) : 0
}

export function groupLogs(logs: DailyLog[]) {
  const m = new Map<string, DailyLog[]>()
  for (const l of logs) {
    const a = m.get(l.log_date)
    if (a) a.push(l)
    else m.set(l.log_date, [l])
  }
  return m
}

/** A day is complete when every priority habit on its list is ticked. With no priority habits, all of them. */
export function buildDays(data: Data, start: string, today: string): Day[] {
  const byDate = groupLogs(data.daily_logs)
  const rest = new Set(data.rest_days.map((r) => r.rest_date))
  return Array.from({ length: TOTAL_DAYS }, (_, i) => {
    const date = addDays(start, i)
    const logs = byDate.get(date) ?? []
    const completed = logs.filter((l) => l.completed).length
    const flagged = logs.filter((l) => l.is_priority)
    const must = flagged.length ? flagged : logs
    const priorityDone = must.filter((l) => l.completed).length
    let status: DayStatus
    if (date > today) status = 'future'
    else if (must.length && priorityDone === must.length) status = 'complete'
    else if (rest.has(date)) status = 'rest'
    else if (logs.some(hasProgress)) status = 'partial'
    else status = date === today ? 'open' : 'missed'
    return {
      date, n: i + 1, status, total: logs.length, completed,
      priorityTotal: must.length, priorityDone,
      pct: logs.length ? (completed / logs.length) * 100 : 0,
      score: scoreOf(logs),
    }
  })
}

/** Rest days neither extend nor break a streak. Today can't break one until it is over. */
export function streaks(days: Day[], today: string) {
  let longest = 0, run = 0
  for (const d of days) {
    if (d.status === 'future') break
    if (d.status === 'complete') longest = Math.max(longest, ++run)
    else if (d.status !== 'rest' && d.date !== today) run = 0
  }
  return { current: run, longest }
}

/** Consecutive dates in `dates`, counting back from today (or yesterday, if today isn't in yet). */
export function dateStreak(dates: Iterable<string>, today: string) {
  const s = new Set(dates)
  let d = s.has(today) ? today : addDays(today, -1)
  let n = 0
  while (s.has(d)) { n++; d = addDays(d, -1) }
  return n
}

/** Days that count toward an average: past days, plus today once something is logged. Rest days don't. */
export const countable = (d: Day) => d.status === 'complete' || d.status === 'partial' || d.status === 'missed'

export const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)
export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

export interface Period { start: string; pct: number | null; complete: number; counted: number }
export function periods(days: Day[], key: (date: string) => string): Period[] {
  const m = new Map<string, Day[]>()
  for (const d of days) {
    if (d.status === 'future' || d.status === 'open') continue
    const k = key(d.date)
    const a = m.get(k)
    if (a) a.push(d)
    else m.set(k, [d])
  }
  return [...m].map(([start, ds]) => {
    const c = ds.filter(countable)
    return { start, pct: avg(c.map((d) => d.pct)), complete: ds.filter((d) => d.status === 'complete').length, counted: c.length }
  })
}

export interface Entry { date: string; amount: number; sets: number | null; setValues: number[] | null; seconds: number | null }
export interface ExerciseStats {
  activity: Activity
  entries: Entry[]
  total: number
  first?: Entry; latest?: Entry; previous?: Entry; best?: Entry
  bestSet: number | null
  week: number; lastWeek: number; month: number; lastMonth: number
}

export function between<T>(xs: T[], date: (x: T) => string, value: (x: T) => number, from: string, to: string) {
  return sum(xs.filter((x) => date(x) >= from && date(x) <= to).map(value))
}
export function periodTotals<T>(xs: T[], date: (x: T) => string, value: (x: T) => number, today: string) {
  const w = weekStart(today), m = monthStart(today)
  return {
    week: between(xs, date, value, w, today),
    lastWeek: between(xs, date, value, addDays(w, -7), addDays(w, -1)),
    month: between(xs, date, value, m, today),
    lastMonth: between(xs, date, value, prevMonthStart(today), addDays(m, -1)),
  }
}

/** One result per exercise. Different exercises are never added together. */
export function exerciseStats(data: Data, today: string): ExerciseStats[] {
  const amounts = new Map(data.daily_logs.map((l) => [l.activity_id + l.log_date, l.actual_qty ?? 0]))
  return data.activities
    .filter((a) => a.tracker === 'exercise')
    .map((activity) => {
      const entries = data.exercise_records
        .filter((r) => r.activity_id === activity.id)
        .map((r): Entry => ({
          date: r.record_date, amount: amounts.get(r.activity_id + r.record_date) ?? 0,
          sets: r.sets, setValues: r.set_values, seconds: r.duration_seconds,
        }))
        .filter((e) => e.amount > 0)
        .sort((a, b) => a.date.localeCompare(b.date))
      const best = entries.reduce<Entry | undefined>((b, e) => (!b || e.amount > b.amount ? e : b), undefined)
      const sets = entries.flatMap((e) => e.setValues ?? [])
      return {
        activity, entries, best, total: sum(entries.map((e) => e.amount)),
        first: entries[0], latest: entries.at(-1), previous: entries.at(-2),
        bestSet: sets.length ? Math.max(...sets) : null,
        ...periodTotals(entries, (e) => e.date, (e) => e.amount, today),
      }
    })
    .filter((s) => s.entries.length || !s.activity.archived_at)
}

/** Keep only records inside the 365 days, so moving the start date can't mix in outside data. */
export function inChallenge(data: Data, start: string): Data {
  const end = addDays(start, TOTAL_DAYS - 1)
  const ok = (d: string) => d >= start && d <= end
  return {
    ...data,
    daily_logs: data.daily_logs.filter((x) => ok(x.log_date)),
    exercise_records: data.exercise_records.filter((x) => ok(x.record_date)),
    boxing_records: data.boxing_records.filter((x) => ok(x.record_date)),
    meditation_records: data.meditation_records.filter((x) => ok(x.record_date)),
    daily_reviews: data.daily_reviews.filter((x) => ok(x.review_date)),
    rest_days: data.rest_days.filter((x) => ok(x.rest_date)),
  }
}

export function summarize(data: Data, start: string, today: string) {
  const days = buildDays(data, start, today)
  const count = (s: DayStatus) => days.filter((d) => d.status === s).length
  const n = dayNumber(start, today)
  const completeDays = count('complete')
  const workoutDates = new Set(data.exercise_records.map((r) => r.record_date))
  const timed = data.exercise_records.filter((r) => r.duration_seconds)
  const med = data.meditation_records
  return {
    days, n, completeDays,
    annualPct: (completeDays / TOTAL_DAYS) * 100,
    remaining: Math.min(TOTAL_DAYS, Math.max(0, TOTAL_DAYS - n)),
    missed: count('missed'), rest: count('rest'), partial: count('partial'),
    active: days.filter((d) => d.status === 'complete' || d.status === 'partial' || (d.status === 'rest' && d.completed > 0)).length,
    ...streaks(days, today),
    habitsCompleted: data.daily_logs.filter((l) => l.completed).length,
    workoutSessions: workoutDates.size,
    workoutMinutes: sum(timed.map((r) => r.duration_seconds ?? 0)) / 60,
    boxingMinutes: sum(data.boxing_records.map((r) => r.minutes)),
    boxingSessions: new Set(data.boxing_records.filter((r) => r.minutes > 0).map((r) => r.record_date)).size,
    meditationMinutes: sum(med.filter((r) => r.kind === 'meditation').map((r) => r.minutes)),
    breathingMinutes: sum(med.filter((r) => r.kind === 'breathing').map((r) => r.minutes)),
    breathingSessions: sum(med.filter((r) => r.kind === 'breathing').map((r) => r.sessions)),
    meditationStreak: dateStreak(med.filter((r) => r.kind === 'meditation').map((r) => r.record_date), today),
    today: days.find((d) => d.date === today),
  }
}
export type Summary = ReturnType<typeof summarize>

/** 1234.5 → "1,234.5" */
export const num = (n: number) => new Intl.NumberFormat('en', { maximumFractionDigits: 1 }).format(n)
const SHORT: Record<string, string> = { minutes: 'min', seconds: 'sec', times: '×' }
export const qty = (n: number, unit: string) => (unit === 'times' ? `${num(n)}×` : `${num(n)} ${SHORT[unit] ?? unit}`)
export const unitShort = (unit: string) => SHORT[unit] ?? unit
