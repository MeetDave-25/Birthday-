import { Link } from 'react-router-dom'
import { ArrowRight, Bell } from 'lucide-react'
import { checklist, useStore } from '../lib/store'
import { addDays, fmtLong } from '../lib/dates'
import { num } from '../lib/stats'
import type { Due } from '../lib/reminders'
import { YearRing, STATUS } from '../components/Year'
import { EntryRow } from '../components/Entry'
import { SinceStart } from '../components/SinceStart'
import { Empty, Panel, Stats } from '../components/ui'

export function Dashboard({ due }: { due: Due }) {
  const { data, sum, today, settings } = useStore()
  const act = new Map(data.activities.map((a) => [a.id, a]))
  const before = sum.n < 1
  const after = sum.n > 365
  const list = checklist(data, today)
  const flagged = list.some((l) => l.is_priority)
  const must = flagged ? list.filter((l) => l.is_priority) : list
  const other = list.filter((l) => !must.includes(l))

  const yDate = addDays(today, -1)
  const yesterday = sum.days.find((d) => d.date === yDate)
  const yMissed = yesterday && yesterday.status !== 'rest'
    ? checklist(data, yDate).filter((l) => !l.completed && (l.is_priority || !flagged)) : []
  const plural = (n: number, w: string) => `${num(n)} ${w}${n === 1 ? '' : 's'}`

  return (
    <div className="space-y-4">
      <h1 className="sr-only">Dashboard</h1>
      {due.length > 0 && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-raised px-4 py-2">
          <Bell size={17} className="text-lime" />Still to do:
          {due.map((d) => <Link key={d.key} to={d.to} className="py-1 font-semibold underline decoration-edge underline-offset-4">{d.label}</Link>)}
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <section className="panel flex flex-col justify-between gap-5">
          <div>
            <p className="font-semibold">{fmtLong(today)}</p>
            <p className="text-mute">{before ? `Day 1 is in ${plural(1 - sum.n, 'day')}` : after ? 'Your 365 days are done' : data.profiles[0]?.display_name ? `Keep going, ${data.profiles[0].display_name}` : '365-day journey'}</p>
          </div>
          <YearRing days={sum.days} today={today} n={sum.n} pct={sum.annualPct} />
          <dl className="grid grid-cols-2 text-center">
            <div className="flex flex-col-reverse"><dt className="text-mute">{sum.completeDays === 1 ? 'day' : 'days'} completed</dt><dd className="text-2xl font-semibold">{sum.completeDays}</dd></div>
            <div className="flex flex-col-reverse border-l border-line"><dt className="text-mute">{sum.remaining === 1 ? 'day' : 'days'} remaining</dt><dd className="text-2xl font-semibold">{sum.remaining}</dd></div>
          </dl>
        </section>

        <Panel title={flagged ? "Today's priorities" : "Today's habits"}
          aside={!before && !after && must.length > 0 && <span className="text-mute">{must.filter((l) => l.completed).length} of {must.length} done</span>}>
          {before ? <Empty title="Not started yet">Logging opens on {fmtLong(settings.start_date)}.</Empty>
            : after ? <Empty title="Challenge finished">Your full history stays in Calendar and Analytics.</Empty>
            : !must.length ? <Empty title="No habits yet"><Link to="/habits" className="underline">Add your first habit</Link></Empty>
            : <ul>{must.map((l) => <EntryRow key={l.activity_id} log={l} activity={act.get(l.activity_id)!} />)}</ul>}
          {!before && !after && must.length > 0 && (
            <Link to="/checklist" className="btn-soft mt-3 w-full">
              {other.length ? `Full checklist, ${other.filter((l) => !l.completed).length} more to do` : 'Open checklist'}<ArrowRight size={17} />
            </Link>
          )}
        </Panel>
      </div>

      <Stats items={[
        { label: 'Current streak', value: plural(sum.current, 'day'), accent: sum.current > 0 },
        { label: 'Longest streak', value: plural(sum.longest, 'day') },
        { label: 'Discipline score today', value: `${sum.today?.score ?? 0}`, note: 'out of 100' },
        { label: 'Habits completed', value: num(sum.habitsCompleted) },
        { label: 'Workout sessions', value: num(sum.workoutSessions) },
        { label: 'Boxing practice', value: `${num(sum.boxingMinutes)} min` },
        { label: 'Meditation', value: `${num(sum.meditationMinutes)} min` },
        { label: 'Days missed', value: num(sum.missed) },
      ]} />

      <div className="grid items-start gap-4 md:grid-cols-2">
        {yesterday && (
          <Panel title="Yesterday" aside={<Link to={`/checklist?d=${yDate}`} className="py-1 text-mute hover:text-ink">{STATUS[yesterday.status].label} · Edit</Link>}>
            {yesterday.status === 'rest' ? <p className="text-mute">You took a rest day.</p>
              : yMissed.length ? (
                <><p className="mb-1 text-mute">{flagged ? 'Priority habits you missed' : 'Habits you missed'}</p>
                  <ul>{yMissed.map((l) => <li key={l.activity_id} className="border-t border-line py-2.5 first:border-0">{act.get(l.activity_id)?.name}</li>)}</ul></>
              ) : <p className="text-mute">Nothing missed. {flagged ? 'Every priority habit was done.' : 'Every habit was done.'}</p>}
          </Panel>
        )}
        <SinceStart className={yesterday ? '' : 'md:col-span-2'} />
      </div>
    </div>
  )
}
