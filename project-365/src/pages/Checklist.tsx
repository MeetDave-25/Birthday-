import { Link } from 'react-router-dom'
import { Moon, Pencil } from 'lucide-react'
import { checklist, useStore } from '../lib/store'
import { scoreOf } from '../lib/stats'
import { CATEGORIES } from '../lib/types'
import { EntryRow } from '../components/Entry'
import { DateNav, Empty, NotStarted, PageTitle, Panel, useDay } from '../components/ui'

export function Checklist() {
  const { data, sum, setRest, today, settings } = useStore()
  const [date, setDate] = useDay()
  const act = new Map(data.activities.map((a) => [a.id, a]))
  const list = checklist(data, date)
  const day = sum.days.find((d) => d.date === date)
  const done = list.filter((l) => l.completed).length
  const rest = data.rest_days.some((r) => r.rest_date === date)
  const title = (
    <PageTitle title="Checklist"><Link to="/habits" className="btn-soft"><Pencil size={16} />Edit habits</Link></PageTitle>
  )
  if (today < settings.start_date) return <>{title}<NotStarted /></>

  return (
    <>
      {title}
      <DateNav date={date} onChange={setDate} />
      {!list.length ? <Panel><Empty title="No habits yet"><Link to="/habits" className="underline">Add your first habit</Link></Empty></Panel> : (
        <>
          <section className="panel mb-4">
            <div className="flex items-end justify-between gap-3">
              <p><span className="text-3xl font-semibold">{done}</span><span className="text-mute"> of {list.length} done</span></p>
              <p className="text-right text-mute">Score <span className="text-xl font-semibold text-ink">{scoreOf(list)}</span></p>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-none" role="progressbar" aria-label="Habits done" aria-valuenow={done} aria-valuemin={0} aria-valuemax={list.length}>
              <div className="h-full rounded-full bg-lime transition-[width] duration-300" style={{ width: `${(done / list.length) * 100}%` }} />
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-mute">{day?.status === 'complete' ? 'Day complete. Every priority is done.' : rest ? "Rest day. It won't break your streak." : `${day?.priorityTotal ? day.priorityDone : 0} of ${day?.priorityTotal || list.filter((l) => l.is_priority).length || list.length} priorities done`}</p>
              <button className={`btn-soft px-3 text-sm ${rest ? 'text-lime' : ''}`} aria-pressed={rest} onClick={() => setRest(date, !rest)}><Moon size={16} />{rest ? 'Rest day on' : 'Mark as rest day'}</button>
            </div>
          </section>
          <div className="grid items-start gap-4 md:grid-cols-2">
            {CATEGORIES.map((c) => {
              const rows = list.filter((l) => act.get(l.activity_id)?.category === c.id)
              return rows.length > 0 && (
                <Panel key={c.id} title={c.label} aside={<span className="text-sm text-mute">{rows.filter((l) => l.completed).length}/{rows.length}</span>}>
                  <ul>{rows.map((l) => <EntryRow key={l.activity_id + date} log={l} activity={act.get(l.activity_id)!} />)}</ul>
                </Panel>
              )
            })}
          </div>
          <p className="mt-4 text-sm text-mute">Ticking a habit logs its target amount. Tap the name to record a different amount, sets or notes.</p>
        </>
      )}
    </>
  )
}
