import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { supabase } from './supabase'
import { addDays, todayIn, TOTAL_DAYS } from './dates'
import { inChallenge, summarize, type Summary } from './stats'
import type { Activity, BoxingLevel, Data, DailyLog, DayPayload, Level, Profile, Review, Settings } from './types'

const TABLES: Record<keyof Data, string> = {
  profiles: 'user_id', user_settings: 'user_id', activities: 'sort_order,id', daily_logs: 'log_date,activity_id',
  exercise_records: 'record_date,activity_id', boxing_records: 'record_date,activity_id',
  meditation_records: 'record_date,activity_id', boxing_levels: 'created_at,id',
  daily_reviews: 'review_date', rest_days: 'rest_date',
}

// The API returns at most 1000 rows per request; a full year of habits is far more, so page through.
async function fetchAll(table: keyof Data) {
  const rows: unknown[] = []
  for (;;) {
    let q = supabase.from(table).select('*', { count: 'exact' })
    for (const c of TABLES[table].split(',')) q = q.order(c)
    const { data, error, count } = await q.range(rows.length, rows.length + 999)
    if (error) throw new Error(error.message)
    rows.push(...data)
    if (!data.length || rows.length >= (count ?? 0)) return rows
  }
}
export async function fetchData(): Promise<Data> {
  const keys = Object.keys(TABLES) as (keyof Data)[]
  const all = await Promise.all(keys.map(fetchAll))
  return Object.fromEntries(keys.map((k, i) => [k, all[i]])) as unknown as Data
}

const DAY_KEYS = { daily_logs: 'log_date', exercise_records: 'record_date', boxing_records: 'record_date', meditation_records: 'record_date' } as const
const pickDay = (d: Data, date: string) =>
  Object.fromEntries(Object.entries(DAY_KEYS).map(([t, col]) =>
    [t, (d[t as keyof DayPayload] as unknown as Record<string, unknown>[]).filter((r) => r[col] === date)])) as unknown as DayPayload
const withDay = (d: Data, date: string, day: DayPayload): Data => ({
  ...d,
  ...Object.fromEntries(Object.entries(DAY_KEYS).map(([t, col]) => [t, [
    ...(d[t as keyof DayPayload] as unknown as Record<string, unknown>[]).filter((r) => r[col] !== date),
    ...day[t as keyof DayPayload],
  ]])),
})

/** The day's checklist: saved rows, or a preview of the current habits if nothing is saved yet. */
export function checklist(data: Data, date: string): DailyLog[] {
  const saved = data.daily_logs.filter((l) => l.log_date === date)
  const order = new Map(data.activities.map((a, i) => [a.id, i]))
  const rows = saved.length ? saved : data.activities.filter((a) => !a.archived_at).map((a): DailyLog => ({
    id: 'new-' + a.id, activity_id: a.id, log_date: date, target_qty: a.target_qty, unit: a.unit,
    is_priority: a.is_priority, actual_qty: null, completed: false, notes: null,
  }))
  return rows.sort((a, b) => (order.get(a.activity_id) ?? 0) - (order.get(b.activity_id) ?? 0))
}

export interface Details { set_values: number[] | null; duration_seconds: number | null; confidence: number | null }
export interface EntryInput { actual: number | null; completed: boolean; notes: string | null; details?: Details }
export type ActivityInput = Omit<Activity, 'id' | 'sort_order' | 'archived_at'>

interface Store {
  /** records inside the 365 days */
  data: Data
  /** every saved record, including any outside the current 365 days */
  raw: Data
  settings: Settings
  today: string
  /** last day that can be logged */
  lastDay: string
  sum: Summary
  saveEntry(date: string, activityId: string, e: EntryInput): Promise<boolean>
  saveActivity(id: string | null, a: ActivityInput): Promise<boolean>
  setArchived(id: string, archived: boolean): Promise<boolean>
  reorder(ids: string[]): Promise<boolean>
  setRest(date: string, rest: boolean): Promise<boolean>
  saveReview(r: Omit<Review, 'id'>): Promise<boolean>
  setLevel(skill: string, level: Level): Promise<boolean>
  saveSettings(s: Partial<Pick<Settings, 'start_date' | 'timezone' | 'reminders'>>): Promise<boolean>
  saveName(name: string): Promise<boolean>
  reload(): Promise<void>
  notify(msg: string, bad?: boolean): void
}
const Ctx = createContext<Store>(null!)
export const useStore = () => useContext(Ctx)

const friendly = (m: string) => (/failed to fetch|networkerror|load failed/i.test(m) ? 'You seem to be offline. That change was not saved.' : m)

export function StoreProvider({ initial, notify, children }: {
  initial: Data; notify: Store['notify']; children: ReactNode
}) {
  const [data, setData] = useState(initial)
  const latest = useRef(data)
  const apply = useCallback((f: (d: Data) => Data) => {
    latest.current = f(latest.current)
    setData(latest.current)
  }, [])

  const settings = data.user_settings[0]
  const [today, setToday] = useState(() => todayIn(settings.timezone))

  // Writes run one at a time, so quick taps reach the database in order.
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const pending = useRef(0)
  const loadedAt = useRef(Date.now())
  const enqueue = useCallback(<T,>(job: () => Promise<T>) => {
    pending.current++
    const p = queue.current.then(job).finally(() => { pending.current-- })
    queue.current = p.catch(() => {})
    return p
  }, [])

  const reload = useCallback(async () => {
    const fresh = await fetchData()
    if (pending.current || !fresh.user_settings.length) return
    loadedAt.current = Date.now()
    apply(() => fresh)
  }, [apply])

  // Roll over at midnight, and pick up changes from other devices when coming back to the app.
  useEffect(() => {
    const tick = () => setToday(todayIn(settings.timezone))
    const back = () => {
      tick()
      if (document.visibilityState === 'visible' && Date.now() - loadedAt.current > 120000) reload().catch(() => {})
    }
    tick()
    const t = setInterval(tick, 20000)
    document.addEventListener('visibilitychange', back)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', back) }
  }, [settings.timezone, reload])

  const actions = useMemo(() => {
    const attempt = async (job: () => Promise<void>) => {
      try {
        await enqueue(job)
        return true
      } catch (e) {
        notify(friendly((e as Error).message), true)
        return false
      }
    }
    const check = <T,>(r: { data: T; error: { message: string } | null }) => {
      if (r.error) throw new Error(r.error.message)
      return r.data
    }
    // Last state of each day confirmed by the database, to fall back to if a save fails.
    const confirmed = new Map<string, DayPayload>()
    const waiting = new Map<string, number>()

    const syncToday = async () => {
      const date = todayIn(latest.current.user_settings[0].timezone)
      const day = check(await supabase.rpc('sync_today')) as DayPayload
      if (!waiting.get(date)) apply((d) => withDay(d, date, day))
    }

    return {
      async saveEntry(date: string, activityId: string, e: EntryInput) {
        if (!waiting.get(date)) confirmed.set(date, pickDay(latest.current, date))
        waiting.set(date, (waiting.get(date) ?? 0) + 1)
        apply((d) => {
          const rows = checklist(d, date)
          const a = d.activities.find((x) => x.id === activityId)!
          if (!rows.some((r) => r.activity_id === activityId))
            rows.push({ id: 'new-' + a.id, activity_id: a.id, log_date: date, target_qty: a.target_qty, unit: a.unit, is_priority: a.is_priority, actual_qty: null, completed: false, notes: null })
          return withDay(d, date, {
            ...pickDay(d, date),
            daily_logs: rows.map((r) => r.activity_id === activityId ? { ...r, actual_qty: e.actual, completed: e.completed, notes: e.notes } : r),
          })
        })
        const ok = await attempt(async () => {
          try {
            confirmed.set(date, check(await supabase.rpc('log_entry', {
              p_date: date, p_activity: activityId, p_actual: e.actual, p_completed: e.completed,
              p_notes: e.notes, p_details: e.details ?? null,
            })) as DayPayload)
          } finally {
            waiting.set(date, waiting.get(date)! - 1)
            if (!waiting.get(date)) apply((d) => withDay(d, date, confirmed.get(date)!))
          }
        })
        return ok
      },
      saveActivity: (id: string | null, a: ActivityInput) => attempt(async () => {
        if (id) {
          const row = check(await supabase.from('activities').update(a).eq('id', id).select().single()) as Activity
          apply((d) => ({ ...d, activities: d.activities.map((x) => (x.id === id ? row : x)) }))
        } else {
          const sort_order = Math.max(0, ...latest.current.activities.map((x) => x.sort_order)) + 1
          const row = check(await supabase.from('activities').insert({ ...a, sort_order }).select().single()) as Activity
          apply((d) => ({ ...d, activities: [...d.activities, row] }))
        }
        await syncToday()
      }),
      setArchived: (id: string, archived: boolean) => attempt(async () => {
        const row = check(await supabase.from('activities')
          .update({ archived_at: archived ? new Date().toISOString() : null }).eq('id', id).select().single()) as Activity
        apply((d) => ({ ...d, activities: d.activities.map((x) => (x.id === id ? row : x)) }))
        await syncToday()
      }),
      async reorder(ids: string[]) {
        const place = (order: string[]) => apply((d) => {
          const pos = new Map(order.map((id, i) => [id, i + 1]))
          return { ...d, activities: d.activities.map((a) => ({ ...a, sort_order: pos.get(a.id) ?? a.sort_order })).sort((a, b) => a.sort_order - b.sort_order) }
        })
        const before = latest.current.activities.map((a) => a.id)
        place(ids)
        const ok = await attempt(async () => { check(await supabase.rpc('reorder_activities', { p_ids: ids })) })
        if (!ok) place(before)
        return ok
      },
      setRest: (date: string, rest: boolean) => attempt(async () => {
        if (rest) check(await supabase.from('rest_days').upsert({ rest_date: date }, { onConflict: 'user_id,rest_date' }))
        else check(await supabase.from('rest_days').delete().eq('rest_date', date))
        apply((d) => ({ ...d, rest_days: [...d.rest_days.filter((r) => r.rest_date !== date), ...(rest ? [{ rest_date: date }] : [])] }))
      }),
      saveReview: (r: Omit<Review, 'id'>) => attempt(async () => {
        const row = check(await supabase.from('daily_reviews').upsert(r, { onConflict: 'user_id,review_date' }).select().single()) as Review
        apply((d) => ({ ...d, daily_reviews: [...d.daily_reviews.filter((x) => x.review_date !== r.review_date), row] }))
      }),
      setLevel: (skill: string, level: Level) => attempt(async () => {
        const set_on = todayIn(latest.current.user_settings[0].timezone)
        const row = check(await supabase.from('boxing_levels').insert({ skill, level, set_on }).select().single()) as BoxingLevel
        apply((d) => ({ ...d, boxing_levels: [...d.boxing_levels, row] }))
      }),
      async saveSettings(s: Partial<Settings>) {
        const before = latest.current.user_settings[0]
        const undo = Object.fromEntries(Object.keys(s).map((k) => [k, before[k as keyof Settings]]))
        const put = (x: Partial<Settings>) => apply((d) => ({ ...d, user_settings: [{ ...d.user_settings[0], ...x }] }))
        put(s)
        const ok = await attempt(async () => {
          check(await supabase.from('user_settings').update(s).eq('user_id', before.user_id).select().single())
        })
        if (!ok) put(undo)
        return ok
      },
      saveName: (name: string) => attempt(async () => {
        const row = check(await supabase.from('profiles')
          .upsert({ user_id: latest.current.user_settings[0].user_id, display_name: name.trim() || null }).select().single()) as Profile
        apply((d) => ({ ...d, profiles: [row] }))
      }),
    }
  }, [apply, enqueue, notify])

  const value = useMemo<Store>(() => {
    const scoped = inChallenge(data, settings.start_date)
    const end = addDays(settings.start_date, TOTAL_DAYS - 1)
    return {
      data: scoped, raw: data, settings, today, lastDay: today < end ? today : end,
      sum: summarize(scoped, settings.start_date, today), reload, notify, ...actions,
    }
  }, [data, settings, today, reload, notify, actions])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
