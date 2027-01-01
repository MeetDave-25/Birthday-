import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { checklist, useStore } from '../lib/store'
import { exerciseStats, num, qty, type Entry, type ExerciseStats } from '../lib/stats'
import { dayNumber, fmt } from '../lib/dates'
import { ChartPanel } from '../components/Chart'
import { LogButton } from '../components/Entry'
import { DateNav, Empty, NotStarted, PageTitle, Panel, Stats, useDay } from '../components/ui'

export default function Workout() {
  const { data, sum, today, settings } = useStore()
  const [date, setDate] = useDay()
  const stats = exerciseStats(data, today)
  const logs = new Map(checklist(data, date).map((l) => [l.activity_id, l]))
  const reps = stats.filter((s) => s.activity.unit === 'reps' && s.total > 0)
  const pushups = stats.filter((s) => /push.?up/i.test(s.activity.name) && s.activity.unit === 'reps')
  const squats = stats.filter((s) => /squat/i.test(s.activity.name) && s.activity.unit === 'reps')
  if (today < settings.start_date) return <><PageTitle title="Workout" /><NotStarted /></>
  return (
    <>
      <PageTitle title="Workout" />
      <div className="space-y-4">
        <Stats items={[
          { label: 'Workout sessions', value: num(sum.workoutSessions), note: 'days with exercise logged' },
          { label: 'Timed exercise', value: `${num(sum.workoutMinutes)} min`, note: 'entries with a duration' },
          ...[...squats, ...pushups].map((s) => ({ label: s.activity.name, value: num(s.total), note: 'total reps' })),
        ]} />
        <div>
          <DateNav date={date} onChange={setDate} />
          <Panel title="Exercises">
            {!stats.length && <Empty title="No exercises">Add one under Physical fitness in Edit habits.</Empty>}
            <ul>{stats.map((s) => <Row key={s.activity.id} s={s} button={logs.has(s.activity.id) && <LogButton key={date} log={logs.get(s.activity.id)!} activity={s.activity} />} />)}</ul>
          </Panel>
        </div>
        <Panel title="Total reps, by exercise">
          {!reps.length ? <Empty title="No reps logged yet">Totals appear here one exercise at a time.</Empty> : (
            <ul className="grid gap-x-8 sm:grid-cols-2">{reps.map((s) => (
              <li key={s.activity.id} className="flex justify-between gap-3 border-t border-line py-2.5"><span>{s.activity.name}</span><span className="font-semibold tabular-nums">{num(s.total)}</span></li>
            ))}</ul>
          )}
        </Panel>
      </div>
    </>
  )
}

const describe = (e: Entry | undefined, unit: string) => (e ? `${qty(e.amount, unit)}` : '–')
const sub = (e?: Entry) => (e ? fmt(e.date) + (e.setValues ? `, ${e.setValues.join(' + ')}` : e.sets ? `, ${e.sets} sets` : '') : undefined)

function Row({ s, button }: { s: ExerciseStats; button: React.ReactNode }) {
  const { settings } = useStore()
  const [open, setOpen] = useState(false)
  const u = s.activity.unit
  const isBest = s.entries.length > 1 && s.latest === s.best
  return (
    <li className="border-t border-line first:border-0">
      <div className="flex items-center gap-3 py-2">
        <button className="flex min-h-12 min-w-0 flex-1 items-center gap-2 text-left" aria-expanded={open} onClick={() => setOpen(!open)}>
          <ChevronDown size={18} className={`shrink-0 text-mute transition-transform ${open ? 'rotate-180' : ''}`} />
          <span className="min-w-0">{s.activity.name}<span className="block text-sm text-mute">{s.best ? <>Best {qty(s.best.amount, u)}{isBest && <span className="text-lime">, set {fmt(s.best.date)}</span>}</> : 'Not logged yet'}</span></span>
        </button>
        {button}
      </div>
      {open && (!s.entries.length ? <Empty title="No sessions yet">Log this exercise to start its history.</Empty> : (
        <div className="pb-4">
          <Stats className="mb-3 border border-line" items={[
            { label: 'Current', value: describe(s.latest, u), note: sub(s.latest) },
            { label: 'Previous', value: describe(s.previous, u), note: sub(s.previous) },
            { label: 'Personal record', value: describe(s.best, u), note: sub(s.best), accent: true },
            { label: 'Best single set', value: s.bestSet ? qty(s.bestSet, u) : '–', note: s.bestSet ? undefined : 'split an entry into sets' },
            { label: 'This week', value: qty(s.week, u), note: `${qty(s.lastWeek, u)} last week` },
            { label: 'This month', value: qty(s.month, u), note: `${qty(s.lastMonth, u)} last month` },
            { label: 'Total', value: qty(s.total, u) },
            { label: 'Sessions', value: num(s.entries.length) },
          ]} />
          <ChartPanel title="Amount per day" unit={u} kind="line" series={[{ key: 'v', name: s.activity.name }]} empty=""
            points={s.entries.map((e) => ({ label: fmt(e.date), full: `Day ${dayNumber(settings.start_date, e.date)} · ${fmt(e.date)}`, v: e.amount }))} />
        </div>
      ))}
    </li>
  )
}
