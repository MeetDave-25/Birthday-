import { useState } from 'react'
import { Link } from 'react-router-dom'
import { checklist, useStore } from '../lib/store'
import { addDays, fmt, fmtLong, monthStart, weekStart } from '../lib/dates'
import { num, periods, qty, type Period } from '../lib/stats'
import { Heatmap, Legend, STATUS } from '../components/Year'
import { Empty, PageTitle, Panel, Stats } from '../components/ui'

export function CalendarPage() {
  const { data, sum, today, lastDay } = useStore()
  const [sel, setSel] = useState(lastDay >= sum.days[0].date ? lastDay : sum.days[0].date)
  const day = sum.days.find((d) => d.date === sel) ?? sum.days[0]
  const logs = data.daily_logs.some((l) => l.log_date === day.date) ? checklist(data, day.date) : []
  const act = new Map(data.activities.map((a) => [a.id, a]))
  const review = data.daily_reviews.some((r) => r.review_date === day.date)
  return (
    <>
      <PageTitle title="Calendar" />
      <div className="space-y-4">
        <Panel>
          <Heatmap days={sum.days} today={today} selected={day.date} onSelect={setSel} />
          <Legend />
        </Panel>
        <Panel title={`Day ${day.n} · ${fmtLong(day.date)}`} aside={<span className={day.status === 'complete' ? 'font-semibold text-lime' : 'text-mute'}>{STATUS[day.status].label}</span>}>
          {day.status === 'future' ? <p className="text-mute">This day hasn't happened yet.</p> : (
            <>
              {logs.length ? (
                <><p className="mb-2 text-mute">{day.completed} of {day.total} habits done, score {day.score}</p>
                  <ul className="grid gap-x-8 sm:grid-cols-2">{logs.filter((l) => l.completed || l.actual_qty || l.is_priority).map((l) => (
                    <li key={l.activity_id} className="flex justify-between gap-3 border-t border-line py-2">
                      <span className={l.completed ? '' : 'text-mute'}>{act.get(l.activity_id)?.name}</span>
                      <span className={l.completed ? 'text-lime' : 'text-mute'}>{l.actual_qty ? qty(l.actual_qty, l.unit) : l.completed ? 'Done' : 'Not done'}</span>
                    </li>
                  ))}</ul></>
              ) : day.status !== 'open' && <p className="text-mute">Nothing was logged.</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                <Link className="btn-soft" to={`/checklist?d=${day.date}`}>Edit this day</Link>
                <Link className="btn-soft" to={`/journal?d=${day.date}`}>{review ? 'Read review' : 'Write review'}</Link>
              </div>
            </>
          )}
        </Panel>
        <Stats items={[
          { label: 'Current streak', value: `${sum.current}`, accent: sum.current > 0 }, { label: 'Longest streak', value: `${sum.longest}` },
          { label: 'Active days', value: `${sum.active}` }, { label: 'Missed days', value: `${sum.missed}` },
        ]} />
        <div className="grid items-start gap-4 md:grid-cols-2">
          <PeriodList title="Weekly completion" rows={periods(sum.days, weekStart)} name={(s) => `${fmt(s)} – ${fmt(addDays(s, 6))}`} />
          <PeriodList title="Monthly completion" rows={periods(sum.days, monthStart)} name={(s) => fmt(s, { month: 'long', year: 'numeric' })} />
        </div>
        <p className="text-sm text-mute">Completion is the average share of habits ticked each day. Missed days count as 0%; rest days are left out.</p>
      </div>
    </>
  )
}

function PeriodList({ title, rows, name }: { title: string; rows: Period[]; name: (start: string) => string }) {
  return (
    <Panel title={title}>
      {!rows.length ? <Empty title="No days to show yet" /> : (
        <ul className="max-h-96 overflow-y-auto">{[...rows].reverse().map((r) => (
          <li key={r.start} className="border-t border-line py-3 first:border-0">
            <div className="flex justify-between gap-3"><span>{name(r.start)}</span><span className="font-semibold tabular-nums">{r.pct == null ? 'Rest' : `${Math.round(r.pct)}%`}</span></div>
            <div className="my-1.5 h-1.5 overflow-hidden rounded-full bg-none"><div className="h-full rounded-full bg-lime" style={{ width: `${r.pct ?? 0}%` }} /></div>
            <p className="text-sm text-mute">{num(r.complete)} complete {r.complete === 1 ? 'day' : 'days'} of {r.counted}</p>
          </li>
        ))}</ul>
      )}
    </Panel>
  )
}
