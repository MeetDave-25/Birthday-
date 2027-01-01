import { useState } from 'react'
import { Check, Minus, Plus, Star, X } from 'lucide-react'
import { useStore, type Details } from '../lib/store'
import { num, qty, unitShort } from '../lib/stats'
import { fmtLong } from '../lib/dates'
import type { Activity, DailyLog } from '../lib/types'
import { Sheet } from './ui'

/** One checklist line: tick to log the target, or open it to record exactly what was done. */
export function EntryRow({ log, activity }: { log: DailyLog; activity: Activity }) {
  const { saveEntry } = useStore()
  const [open, setOpen] = useState(false)
  const actual = log.actual_qty ?? 0
  const toggle = () =>
    saveEntry(log.log_date, activity.id, {
      completed: !log.completed,
      // Ticking with nothing recorded logs the target; a recorded amount is never changed by a tick.
      actual: log.completed ? (log.actual_qty === log.target_qty ? null : log.actual_qty) : actual > 0 ? log.actual_qty : log.target_qty,
      notes: log.notes,
    })
  return (
    <li className="flex items-center gap-1 border-t border-line first:border-0">
      <button type="button" role="checkbox" aria-checked={log.completed} aria-label={activity.name} onClick={toggle}
        className="-ml-2 grid size-12 shrink-0 place-items-center rounded-lg">
        <span key={String(log.completed)} className={`grid size-6 place-items-center rounded-md border-2 transition-colors ${log.completed ? 'ticked border-lime bg-lime text-bg' : 'border-edge'}`}>
          {log.completed && <Check size={16} strokeWidth={3.5} />}
        </span>
      </button>
      <button type="button" onClick={() => setOpen(true)} aria-label={`Edit ${activity.name}`}
        className="flex min-h-14 min-w-0 flex-1 items-center justify-between gap-3 py-2 text-left">
        <span className="min-w-0">
          <span className={log.completed ? 'text-mute' : ''}>{activity.name}</span>
          {log.is_priority && <Star size={12} className="ml-1.5 inline -translate-y-px fill-lime text-lime" aria-label="Priority" />}
          {log.notes && <span className="block truncate text-sm text-mute">{log.notes}</span>}
        </span>
        <span className="shrink-0 rounded-md bg-raised px-2.5 py-1 text-sm tabular-nums">
          <span className={actual > 0 ? 'font-semibold' : 'text-mute'}>{num(actual)}</span>
          <span className="text-mute"> / {qty(log.target_qty, log.unit)}</span>
        </span>
      </button>
      {open && <EntrySheet log={log} activity={activity} onClose={() => setOpen(false)} />}
    </li>
  )
}

const parse = (s: string) => { const n = parseFloat(s.replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : 0 }
const show = (n: number | null | undefined) => (n ? String(n) : '')

export function EntrySheet({ log, activity, onClose }: { log: DailyLog; activity: Activity; onClose: () => void }) {
  const { data, saveEntry } = useStore()
  const same = (r: { activity_id: string; record_date: string }) => r.activity_id === log.activity_id && r.record_date === log.log_date
  const ex = data.exercise_records.find(same)
  const box = data.boxing_records.find(same)
  const med = data.meditation_records.find(same)
  const t = activity.tracker
  const boxing = t === 'boxing'
  const mindful = t === 'meditation' || t === 'breathing'
  const splittable = (t === 'exercise' && log.unit !== 'sets') || mindful
  const setWord = mindful ? 'session' : 'set'

  const [amount, setAmount] = useState(show(log.actual_qty))
  const [sets, setSets] = useState<string[]>(((ex ?? med)?.set_values ?? []).map(String))
  const [minutes, setMinutes] = useState(ex?.duration_seconds ? String(Math.round((ex.duration_seconds / 60) * 10) / 10) : '')
  const [confidence, setConfidence] = useState<number | null>(box?.confidence ?? null)
  const [notes, setNotes] = useState(log.notes ?? '')
  const [done, setDone] = useState(log.completed)

  const split = sets.length > 0
  const total = split ? Math.round(sets.reduce((a, s) => a + parse(s), 0) * 100) / 100 : parse(amount)
  const reach = (n: number) => setDone(n >= log.target_qty)
  const changeAmount = (s: string) => { setAmount(s); reach(parse(s)) }
  const changeSets = (next: string[]) => { setSets(next); reach(next.reduce((a, s) => a + parse(s), 0)) }
  const step = log.target_qty >= 10 ? 5 : 1

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    const values = sets.map(parse).filter((n) => n > 0)
    const details: Details = {
      set_values: values.length ? values : null,
      duration_seconds: t === 'exercise' && parse(minutes) > 0 ? Math.round(parse(minutes) * 60) : null,
      confidence: boxing ? confidence : null,
    }
    saveEntry(log.log_date, activity.id, { actual: total || null, completed: done, notes: notes.trim() || null, details })
    onClose()
  }

  return (
    <Sheet title={activity.name} onClose={onClose}>
      <form onSubmit={save} className="space-y-5">
        <p className="-mt-3 text-mute">{fmtLong(log.log_date)} · target {qty(log.target_qty, log.unit)}</p>

        {!split ? (
          <div>
            <label htmlFor="amount" className="mb-1.5 block font-medium">How much did you do? ({log.unit})</label>
            <div className="flex gap-2">
              <button type="button" className="btn-soft px-3" aria-label={`Subtract ${step}`} onClick={() => changeAmount(show(Math.max(0, parse(amount) - step)))}><Minus size={18} /></button>
              <input id="amount" inputMode="decimal" className="field text-center text-xl font-semibold" placeholder="0" value={amount} onChange={(e) => changeAmount(e.target.value)} />
              <button type="button" className="btn-soft px-3" aria-label={`Add ${step}`} onClick={() => changeAmount(show(parse(amount) + step))}><Plus size={18} /></button>
            </div>
          </div>
        ) : (
          <fieldset>
            <legend className="mb-1.5 font-medium">{log.unit[0].toUpperCase() + log.unit.slice(1)} per {setWord}</legend>
            <div className="grid grid-cols-3 gap-2">
              {sets.map((s, i) => (
                <div key={i} className="relative">
                  <input inputMode="decimal" aria-label={`${setWord} ${i + 1}`} className="field pr-9" placeholder="0" value={s}
                    onChange={(e) => changeSets(sets.map((x, j) => (j === i ? e.target.value : x)))} />
                  <button type="button" aria-label={`Remove ${setWord} ${i + 1}`} className="absolute inset-y-0 right-0 grid w-9 place-items-center text-mute hover:text-ink"
                    onClick={() => { const next = sets.filter((_, j) => j !== i); if (!next.length) setAmount(''); changeSets(next) }}><X size={16} /></button>
                </div>
              ))}
            </div>
            <p className="mt-2 text-mute">Total <span className="font-semibold text-ink">{qty(total, log.unit)}</span></p>
          </fieldset>
        )}
        {splittable && (
          <button type="button" className="btn-soft -mt-2 w-full" onClick={() => changeSets(split ? [...sets, ''] : [amount, ''])}>
            <Plus size={18} /> {split ? `Add ${setWord}` : `Split into ${setWord}s`}
          </button>
        )}

        {t === 'exercise' && (log.unit === 'reps' || log.unit === 'sets') && (
          <div>
            <label htmlFor="minutes" className="mb-1.5 block font-medium">Time spent <span className="font-normal text-mute">(minutes, optional)</span></label>
            <input id="minutes" inputMode="decimal" className="field" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
          </div>
        )}

        {boxing && (
          <fieldset>
            <legend className="mb-1.5 font-medium">Confidence in {activity.skill?.toLowerCase()} <span className="font-normal text-mute">(optional)</span></legend>
            <div className="grid grid-cols-10 gap-1">
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                <button key={n} type="button" aria-pressed={confidence === n} onClick={() => setConfidence(confidence === n ? null : n)}
                  className={`min-h-11 rounded-md text-sm font-semibold transition-colors ${confidence && n <= confidence ? 'bg-lime text-bg' : 'bg-raised text-mute'}`}>{n}</button>
              ))}
            </div>
          </fieldset>
        )}

        <div>
          <label htmlFor="notes" className="mb-1.5 block font-medium">Notes <span className="font-normal text-mute">(optional)</span></label>
          <textarea id="notes" rows={2} maxLength={2000} className="field" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>

        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" className="size-5 accent-lime" checked={done} onChange={(e) => setDone(e.target.checked)} />
          Count this as completed
        </label>
        <button className="btn-main w-full">Save</button>
      </form>
    </Sheet>
  )
}

/** Compact log button for the training pages. */
export function LogButton({ log, activity }: { log: DailyLog; activity: Activity }) {
  const [open, setOpen] = useState(false)
  const a = log.actual_qty ?? 0
  return (
    <>
      <button className="btn-soft shrink-0 px-3 text-sm" aria-label={`Log ${activity.name}`} onClick={() => setOpen(true)}>
        {a > 0 ? <><Check size={16} className="text-lime" />{num(a)} {unitShort(log.unit)}</> : <><Plus size={16} />Log</>}
      </button>
      {open && <EntrySheet log={log} activity={activity} onClose={() => setOpen(false)} />}
    </>
  )
}
