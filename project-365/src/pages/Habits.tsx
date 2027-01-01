import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowLeft, ArrowUp, Pencil, Plus, RotateCcw, Star, Trash2 } from 'lucide-react'
import { useStore, type ActivityInput } from '../lib/store'
import { qty } from '../lib/stats'
import { BOXING_SKILLS } from '../lib/defaults'
import { CATEGORIES, type Activity, type Category, type Tracker, type Unit } from '../lib/types'
import { Confirm, Empty, PageTitle, Panel, Sheet } from '../components/ui'

export function Habits() {
  const { data, reorder, setArchived } = useStore()
  const [edit, setEdit] = useState<Activity | Category | null>(null)
  const [remove, setRemove] = useState<Activity | null>(null)
  const live = data.activities.filter((a) => !a.archived_at)
  const gone = data.activities.filter((a) => a.archived_at)

  const move = (a: Activity, by: -1 | 1) => {
    const peers = live.filter((x) => x.category === a.category)
    const other = peers[peers.indexOf(a) + by]
    const ids = data.activities.map((x) => x.id)
    const i = ids.indexOf(a.id), j = ids.indexOf(other.id)
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    reorder(ids)
  }

  return (
    <>
      <Link to="/checklist" className="inline-flex min-h-11 items-center gap-2 text-mute hover:text-ink"><ArrowLeft size={17} />Checklist</Link>
      <PageTitle title="Your habits" />
      <p className="-mt-2 mb-5 max-w-prose text-mute">Starred habits are your priorities: a day counts as complete when all of them are ticked. Changes apply from today and never alter past days.</p>
      <div className="grid items-start gap-4 md:grid-cols-2">
        {CATEGORIES.map((c) => {
          const rows = live.filter((a) => a.category === c.id)
          return (
            <Panel key={c.id} title={c.label} aside={<button className="btn-soft px-3 text-sm" aria-label={`Add to ${c.label}`} onClick={() => setEdit(c.id)}><Plus size={16} />Add</button>}>
              {!rows.length && <Empty title="No habits here" />}
              <ul>{rows.map((a, i) => (
                <li key={a.id} className="flex min-h-14 items-center border-t border-line first:border-0">
                  <div className="min-w-0 flex-1 py-2">{a.name}{a.is_priority && <Star size={12} className="ml-1.5 inline -translate-y-px fill-lime text-lime" aria-label="Priority" />}
                    <span className="block text-sm text-mute">{qty(a.target_qty, a.unit)}</span></div>
                  <button className="icon-btn w-9" aria-label={`Move ${a.name} up`} disabled={i === 0} onClick={() => move(a, -1)}><ArrowUp size={17} /></button>
                  <button className="icon-btn w-9" aria-label={`Move ${a.name} down`} disabled={i === rows.length - 1} onClick={() => move(a, 1)}><ArrowDown size={17} /></button>
                  <button className="icon-btn w-9" aria-label={`Edit ${a.name}`} onClick={() => setEdit(a)}><Pencil size={17} /></button>
                  <button className="icon-btn -mr-2 w-9" aria-label={`Delete ${a.name}`} onClick={() => setRemove(a)}><Trash2 size={17} /></button>
                </li>
              ))}</ul>
            </Panel>
          )
        })}
        {gone.length > 0 && (
          <Panel title="Deleted habits">
            <ul>{gone.map((a) => (
              <li key={a.id} className="flex min-h-14 items-center justify-between gap-3 border-t border-line first:border-0">
                <span className="text-mute">{a.name}</span>
                <button className="btn-soft px-3 text-sm" aria-label={`Restore ${a.name}`} onClick={() => setArchived(a.id, false)}><RotateCcw size={16} />Restore</button>
              </li>
            ))}</ul>
          </Panel>
        )}
      </div>
      {edit && <HabitSheet start={edit} onClose={() => setEdit(null)} />}
      {remove && (
        <Confirm title={`Delete ${remove.name}?`} action="Delete" bad onClose={() => setRemove(null)} onYes={() => setArchived(remove.id, true)}>
          It leaves your checklist from today. Everything you already logged stays in your history, and you can restore it here.
        </Confirm>
      )}
    </>
  )
}

const UNITS: Record<Tracker, Unit[]> = {
  exercise: ['reps', 'seconds', 'minutes', 'sets'], boxing: ['minutes'], meditation: ['minutes'], breathing: ['minutes'],
  general: ['minutes', 'pages', 'times', 'reps', 'sets', 'seconds'],
}

function HabitSheet({ start, onClose }: { start: Activity | Category; onClose: () => void }) {
  const { saveActivity, raw } = useStore()
  const old = typeof start === 'string' ? null : start
  const [name, setName] = useState(old?.name ?? '')
  const [category, setCategory] = useState<Category>(old?.category ?? (start as Category))
  const [mental, setMental] = useState<Tracker>(old?.category === 'mental' ? old.tracker : 'general')
  const [skill, setSkill] = useState(old?.skill ?? BOXING_SKILLS[0])
  const [target, setTarget] = useState(String(old?.target_qty ?? ''))
  const [unit, setUnit] = useState<Unit>(old?.unit ?? 'minutes')
  const [priority, setPriority] = useState(old?.is_priority ?? false)
  const [busy, setBusy] = useState(false)
  // Once a habit has amounts, changing what they measure would corrupt its totals.
  const locked = Boolean(old && raw.daily_logs.some((l) => l.activity_id === old.id && (l.actual_qty != null || l.completed)))

  const tracker: Tracker = category === 'fitness' ? 'exercise' : category === 'boxing' ? 'boxing' : category === 'mental' ? mental : 'general'
  const units = UNITS[tracker]
  const u = units.includes(unit) ? unit : units[0]
  const skills = BOXING_SKILLS.includes(skill) ? BOXING_SKILLS : [...BOXING_SKILLS, skill]

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    const a: ActivityInput = { name: name.trim(), category, tracker, skill: tracker === 'boxing' ? skill : null, unit: u, target_qty: Number(target), is_priority: priority }
    if (await saveActivity(old?.id ?? null, a)) onClose()
    else setBusy(false)
  }
  return (
    <Sheet title={old ? 'Edit habit' : 'New habit'} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <label className="block"><span className="mb-1.5 block font-medium">Name</span>
          <input className="field" required maxLength={80} pattern=".*\S.*" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="block"><span className="mb-1.5 block font-medium">Category</span>
          <select className="field" disabled={locked} value={category} onChange={(e) => setCategory(e.target.value as Category)}>{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
        {category === 'mental' && (
          <label className="block"><span className="mb-1.5 block font-medium">Adds to</span>
            <select className="field" disabled={locked} value={mental} onChange={(e) => setMental(e.target.value as Tracker)}>
              <option value="general">Checklist only</option><option value="meditation">Meditation minutes</option><option value="breathing">Breathing sessions</option>
            </select></label>
        )}
        {category === 'boxing' && (
          <label className="block"><span className="mb-1.5 block font-medium">Boxing skill</span>
            <select className="field" disabled={locked} value={skill} onChange={(e) => setSkill(e.target.value)}>{skills.map((s) => <option key={s}>{s}</option>)}</select></label>
        )}
        <div className="grid grid-cols-2 gap-3">
          <label className="block"><span className="mb-1.5 block font-medium">Daily target</span>
            <input className="field" type="number" inputMode="decimal" required min="0.1" max="100000" step="any" value={target} onChange={(e) => setTarget(e.target.value)} /></label>
          <label className="block"><span className="mb-1.5 block font-medium">Unit</span>
            <select className="field" disabled={locked || units.length === 1} value={u} onChange={(e) => setUnit(e.target.value as Unit)}>{units.map((x) => <option key={x}>{x}</option>)}</select></label>
        </div>
        {locked && <p className="text-sm text-mute">Category and unit are fixed because this habit already has logged amounts. Add a new habit to track something different.</p>}
        <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5 accent-lime" checked={priority} onChange={(e) => setPriority(e.target.checked)} />Priority: needed for a complete day</label>
        <button className="btn-main w-full" disabled={busy}>{old ? 'Save changes' : 'Add habit'}</button>
      </form>
    </Sheet>
  )
}
