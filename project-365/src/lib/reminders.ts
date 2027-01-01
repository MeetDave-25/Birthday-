import { useEffect, useMemo, useState } from 'react'
import { useStore } from './store'
import { timeIn } from './dates'
import { REMINDER_LABELS } from './export'
import type { ReminderKey } from './types'

const ROUTE: Record<ReminderKey, string> = { workout: '/workout', boxing: '/boxing', meditation: '/meditation', review: '/journal' }

async function show(key: ReminderKey) {
  const title = `${REMINDER_LABELS[key]} time`
  const options = { body: 'Not logged yet today.', tag: 'p365-' + key, icon: './icon-192.png' }
  const reg = await navigator.serviceWorker?.getRegistration()
  if (reg) await reg.showNotification(title, options) // Android Chrome only allows this form
  else new Notification(title, options)
}

/**
 * Reminders that are due: switched on, past their time, and not already logged today.
 * Each sends at most one notification a day, and only if it came due in the last hour.
 */
export function useReminders() {
  const { settings, data, today, lastDay, sum } = useStore()
  const [now, setNow] = useState(() => timeIn(settings.timezone))
  useEffect(() => {
    const t = setInterval(() => setNow(timeIn(settings.timezone)), 30000)
    return () => clearInterval(t)
  }, [settings.timezone])

  const due = useMemo(() => {
    if (today < settings.start_date || today > lastDay) return []
    const resting = sum.today?.status === 'rest'
    const done: Record<ReminderKey, boolean> = {
      workout: resting || data.exercise_records.some((r) => r.record_date === today),
      boxing: resting || data.boxing_records.some((r) => r.record_date === today),
      meditation: data.meditation_records.some((r) => r.record_date === today && r.kind === 'meditation'),
      review: data.daily_reviews.some((r) => r.review_date === today),
    }
    return (Object.keys(ROUTE) as ReminderKey[])
      .filter((k) => settings.reminders[k]?.on && settings.reminders[k]!.time <= now && !done[k])
      .map((k) => ({ key: k, label: REMINDER_LABELS[k], to: ROUTE[k] }))
  }, [settings, data, today, lastDay, sum, now])

  useEffect(() => {
    if (!('Notification' in window) || Notification.permission !== 'granted') return
    const mins = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5)
    for (const { key } of due) {
      const seen = 'p365-notified-' + key
      if (mins(now) - mins(settings.reminders[key]!.time) > 60 || localStorage.getItem(seen) === today) continue
      localStorage.setItem(seen, today)
      show(key).catch(() => {})
    }
  }, [due, now, today, settings.reminders])

  return due
}
export type Due = ReturnType<typeof useReminders>
