import { describe, expect, it } from 'vitest'
import { addDays, dayNumber, monthStart, prevMonthStart, timeIn, todayIn, weekStart } from '../src/lib/dates'
import { buildDays, dateStreak, exerciseStats, periods, streaks, summarize } from '../src/lib/stats'
import { csvFor, parseBackup, backupJson, remindersIcs, toCsv } from '../src/lib/export'
import type { Activity, DailyLog, Data } from '../src/lib/types'

const S = '2027-01-01'
const act = (id: string, over: Partial<Activity> = {}): Activity => ({
  id, name: id, category: 'fitness', tracker: 'exercise', skill: null, unit: 'reps', target_qty: 10,
  is_priority: true, sort_order: 0, archived_at: null, ...over,
})
const log = (activity_id: string, n: number, actual: number | null, completed: boolean, is_priority = true): DailyLog => ({
  id: activity_id + n, activity_id, log_date: addDays(S, n - 1), target_qty: 10, unit: 'reps',
  is_priority, actual_qty: actual, completed, notes: null,
})
const make = (over: Partial<Data> = {}): Data => ({
  profiles: [], user_settings: [], activities: [act('sq'), act('pu')], daily_logs: [], exercise_records: [],
  boxing_records: [], meditation_records: [], boxing_levels: [], daily_reviews: [], rest_days: [], ...over,
})
const done = (...ns: number[]) => ns.map((n) => log('sq', n, 10, true))
const on = (n: number) => addDays(S, n - 1)

describe('dates', () => {
  it('uses the configured timezone, not the device one', () => {
    const t = new Date('2027-01-01T20:00:00Z')
    expect(todayIn('Asia/Kolkata', t)).toBe('2027-01-02')
    expect(todayIn('America/Los_Angeles', t)).toBe('2027-01-01')
    expect(timeIn('Asia/Kolkata', t)).toBe('01:30')
    expect(timeIn('UTC', new Date('2027-01-01T00:05:00Z'))).toBe('00:05')
  })
  it('numbers days across leap years and DST', () => {
    expect(dayNumber(S, S)).toBe(1)
    expect(dayNumber(S, '2027-12-31')).toBe(365)
    expect(dayNumber('2028-01-01', '2028-12-30')).toBe(365)
    expect(dayNumber('2027-03-27', '2027-03-29')).toBe(3)
  })
  it('finds week and month starts', () => {
    expect(weekStart('2027-01-03')).toBe('2026-12-28')
    expect(weekStart('2027-01-04')).toBe('2027-01-04')
    expect(monthStart('2027-01-31')).toBe('2027-01-01')
    expect(prevMonthStart('2027-01-31')).toBe('2026-12-01')
  })
})

describe('day status', () => {
  it('follows priority habits only', () => {
    const d = make({
      daily_logs: [log('sq', 1, 10, true), log('pu', 1, null, false, false), log('sq', 2, 4, false), log('sq', 3, null, false)],
      rest_days: [{ rest_date: on(4) }],
    })
    const days = buildDays(d, S, on(6))
    expect(days.slice(0, 7).map((x) => x.status)).toEqual(['complete', 'partial', 'missed', 'rest', 'missed', 'open', 'future'])
    expect(days[0].pct).toBe(50)
    expect(days[0].score).toBe(67)
    expect(days[1].score).toBe(40)
    expect(days).toHaveLength(365)
  })
  it('needs every habit when none is a priority', () => {
    const d = make({ daily_logs: [log('sq', 1, 10, true, false), log('pu', 1, null, false, false)] })
    expect(buildDays(d, S, S)[0].status).toBe('partial')
  })
})

describe('streaks', () => {
  const run = (d: Partial<Data>, today: number) => streaks(buildDays(make(d), S, on(today)), on(today))
  it('does not break on an unfinished today', () => {
    expect(run({ daily_logs: done(1, 2, 3) }, 4)).toEqual({ current: 3, longest: 3 })
    expect(run({ daily_logs: [...done(1, 2, 3), log('sq', 4, 2, false)] }, 4).current).toBe(3)
  })
  it('breaks on a missed day but keeps the longest', () => {
    expect(run({ daily_logs: done(1, 2, 3, 5) }, 5)).toEqual({ current: 1, longest: 3 })
    expect(run({ daily_logs: done(1, 2, 3) }, 5)).toEqual({ current: 0, longest: 3 })
  })
  it('bridges rest days without counting them', () => {
    expect(run({ daily_logs: done(1, 2, 4), rest_days: [{ rest_date: on(3) }] }, 4)).toEqual({ current: 3, longest: 3 })
  })
  it('is zero with no data', () => expect(run({}, 1)).toEqual({ current: 0, longest: 0 }))
  it('counts plain date streaks', () => {
    expect(dateStreak([on(1), on(2), on(3)], on(4))).toBe(3)
    expect(dateStreak([on(1), on(3)], on(3))).toBe(1)
    expect(dateStreak([on(1)], on(3))).toBe(0)
  })
})

describe('totals', () => {
  const rec = (activity_id: string, n: number, set_values: number[] | null = null) =>
    ({ id: activity_id + n, activity_id, record_date: on(n), reps: null, sets: null, set_values, duration_seconds: null })
  it('keeps exercises separate and finds records', () => {
    const d = make({
      daily_logs: [log('sq', 1, 20, true), log('sq', 2, 35, true), log('sq', 5, 30, true), log('pu', 1, 5, false)],
      exercise_records: [rec('sq', 5), rec('sq', 1, [12, 8]), rec('sq', 2), rec('pu', 1)],
    })
    const [sq, pu] = exerciseStats(d, on(5))
    expect(sq).toMatchObject({ total: 85, bestSet: 12, week: 30, lastWeek: 55, month: 85, lastMonth: 0 })
    expect([sq.first!.amount, sq.previous!.amount, sq.latest!.amount, sq.best!.amount]).toEqual([20, 35, 30, 35])
    expect(pu.total).toBe(5)
    expect(summarize(d, S, on(5)).workoutSessions).toBe(3)
  })
  it('reports Day 1 of 365 correctly', () => {
    const s = summarize(make({ daily_logs: done(1) }), S, S)
    expect(s).toMatchObject({ n: 1, completeDays: 1, remaining: 364, current: 1 })
    expect(s.annualPct).toBeCloseTo(100 / 365)
  })
  it('handles before the start and after the end', () => {
    expect(summarize(make(), S, '2026-12-25')).toMatchObject({ n: -6, remaining: 365, missed: 0 })
    expect(summarize(make(), S, '2028-02-01')).toMatchObject({ remaining: 0, missed: 365 })
  })
  it('averages misses as 0 and leaves rest days out', () => {
    const days = buildDays(make({ daily_logs: done(1, 2), rest_days: [{ rest_date: on(3) }] }), S, on(5))
    const [jan] = periods(days, monthStart)
    expect(jan).toMatchObject({ complete: 2, counted: 3 })
    expect(jan.pct).toBeCloseTo(66.67, 1)
  })
})

describe('export', () => {
  it('escapes CSV and defuses formulas', () => {
    expect(toCsv(['a'], [['x,"y"\nz'], ['=1+1'], [-5], [null]])).toBe('\uFEFFa\r\n"x,""y""\nz"\r\n\'=1+1\r\n-5\r\n\r\n')
    expect(csvFor('habits', make({ daily_logs: done(1) }))).toContain('2027-01-01,sq,fitness,10,10,reps,true,true,')
  })
  it('round-trips a backup and rejects other files', () => {
    const d = make({ daily_logs: done(1) })
    expect(parseBackup(backupJson(d)).data).toEqual(d)
    expect(() => parseBackup('{}')).toThrow(/not a Project 365/)
    expect(() => parseBackup('nope')).toThrow(/valid JSON/)
  })
  it('writes only enabled reminders to the calendar file', () => {
    const ics = remindersIcs({ workout: { on: true, time: '07:15' }, boxing: { on: false, time: '18:00' } }, S, on(3))
    expect(ics).toContain('DTSTART:20270103T071500')
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1)
  })
})
