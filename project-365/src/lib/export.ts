import { addDays, TOTAL_DAYS } from './dates'
import type { Data, ReminderKey, Reminders } from './types'

export function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

function cell(v: unknown) {
  if (v == null) return ''
  let s = String(v)
  // A note such as "=1+1" must open as text in a spreadsheet, not run as a formula.
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s
  return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
}
export const toCsv = (head: string[], rows: unknown[][]) =>
  '\uFEFF' + [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n'

export type CsvKind = 'habits' | 'workouts' | 'boxing' | 'meditation' | 'journal'
export function csvFor(kind: CsvKind, d: Data) {
  const act = new Map(d.activities.map((a) => [a.id, a]))
  const log = new Map(d.daily_logs.map((l) => [l.activity_id + l.log_date, l]))
  const by = <T,>(xs: T[], k: (x: T) => string) => [...xs].sort((a, b) => k(a).localeCompare(k(b)))
  switch (kind) {
    case 'habits':
      return toCsv(
        ['date', 'activity', 'category', 'target', 'actual', 'unit', 'completed', 'priority', 'notes'],
        by(d.daily_logs, (l) => l.log_date).map((l) => {
          const a = act.get(l.activity_id)
          return [l.log_date, a?.name, a?.category, l.target_qty, l.actual_qty, l.unit, l.completed, l.is_priority, l.notes]
        }))
    case 'workouts':
      return toCsv(
        ['date', 'exercise', 'amount', 'unit', 'reps', 'sets', 'set_values', 'duration_seconds', 'notes'],
        by(d.exercise_records, (r) => r.record_date).map((r) => {
          const l = log.get(r.activity_id + r.record_date)
          return [r.record_date, act.get(r.activity_id)?.name, l?.actual_qty, l?.unit, r.reps, r.sets, r.set_values?.join(' + '), r.duration_seconds, l?.notes]
        }))
    case 'boxing':
      return toCsv(
        ['date', 'skill', 'activity', 'minutes', 'confidence', 'notes'],
        by(d.boxing_records, (r) => r.record_date).map((r) =>
          [r.record_date, r.skill, act.get(r.activity_id)?.name, r.minutes, r.confidence, log.get(r.activity_id + r.record_date)?.notes]))
    case 'meditation':
      return toCsv(
        ['date', 'type', 'minutes', 'sessions', 'notes'],
        by(d.meditation_records, (r) => r.record_date).map((r) =>
          [r.record_date, r.kind, r.minutes, r.sessions, log.get(r.activity_id + r.record_date)?.notes]))
    case 'journal':
      return toCsv(
        ['date', 'accomplished', 'did_not_complete', 'learned', 'felt', 'improve_tomorrow'],
        by(d.daily_reviews, (r) => r.review_date).map((r) =>
          [r.review_date, r.accomplished, r.missed, r.learned, r.feeling, r.improve]))
  }
}

export const backupJson = (data: Data) =>
  JSON.stringify({ app: 'project-365', version: 1, exported_at: new Date().toISOString(), data })

/** Quick shape check, so a wrong file is caught before anything is sent. The database validates fully. */
export function parseBackup(text: string): { app: string; version: number; exported_at?: string; data: Data } {
  let b
  try { b = JSON.parse(text) } catch { throw new Error('That file is not valid JSON.') }
  if (b?.app !== 'project-365' || b.version !== 1 || !Array.isArray(b.data?.activities) || !Array.isArray(b.data?.daily_logs))
    throw new Error('That file is not a Project 365 backup.')
  return b
}

export const REMINDER_LABELS: Record<ReminderKey, string> = {
  workout: 'Workout', boxing: 'Boxing practice', meditation: 'Meditation', review: 'Daily review',
}
export const REMINDER_DEFAULTS: Record<ReminderKey, string> = { workout: '07:00', boxing: '18:00', meditation: '21:00', review: '21:30' }

/** Daily repeating alarms for the phone's own calendar, which fire even when the app is closed. */
export function remindersIcs(reminders: Reminders, start: string, today: string) {
  const end = addDays(start, TOTAL_DAYS - 1)
  const from = today > start ? today : start
  const day = (d: string) => d.replaceAll('-', '')
  const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '')
  const events = (Object.keys(REMINDER_LABELS) as ReminderKey[]).flatMap((k) => {
    const r = reminders[k]
    if (!r?.on) return []
    return ['BEGIN:VEVENT', `UID:project365-${k}-${day(start)}`, `DTSTAMP:${stamp}`,
      `DTSTART:${day(from)}T${r.time.replace(':', '')}00`, 'DURATION:PT15M',
      `RRULE:FREQ=DAILY;UNTIL=${day(end)}T235959`, `SUMMARY:${REMINDER_LABELS[k]} · Project 365`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${REMINDER_LABELS[k]}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT']
  })
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Project 365//EN', ...events, 'END:VCALENDAR', ''].join('\r\n')
}
