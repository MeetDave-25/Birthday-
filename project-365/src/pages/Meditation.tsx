import { checklist, useStore } from '../lib/store'
import { num, periodTotals, sum as add } from '../lib/stats'
import { fmtLong } from '../lib/dates'
import { bucket } from '../lib/buckets'
import { ChartPanel } from '../components/Chart'
import { LogButton } from '../components/Entry'
import { DateNav, Empty, NotStarted, PageTitle, Panel, Stats, useDay } from '../components/ui'

export default function Meditation() {
  const { data, sum, today, lastDay, settings } = useStore()
  const [date, setDate] = useDay()
  const med = data.meditation_records.filter((r) => r.kind === 'meditation')
  const br = data.meditation_records.filter((r) => r.kind === 'breathing')
  const m = periodTotals(med, (r) => r.record_date, (r) => r.minutes, today)
  const b = periodTotals(br, (r) => r.record_date, (r) => r.sessions, today)
  const acts = data.activities.filter((a) => a.tracker === 'meditation' || a.tracker === 'breathing')
  const list = checklist(data, date)
  const logged = acts.flatMap((a) => list.filter((l) => l.activity_id === a.id).map((log) => ({ a, log })))
  const dates = [...new Set(data.meditation_records.map((r) => r.record_date))].sort().reverse()
  const before = today < settings.start_date
  return (
    <>
      <PageTitle title="Meditation" />
      <div className="space-y-4">
        <Stats items={[
          { label: 'Meditation streak', value: `${sum.meditationStreak} ${sum.meditationStreak === 1 ? 'day' : 'days'}`, accent: sum.meditationStreak > 0 },
          { label: 'Total meditation', value: `${num(sum.meditationMinutes)} min` },
          { label: 'This week', value: `${num(m.week)} min`, note: `${num(m.lastWeek)} last week` },
          { label: 'This month', value: `${num(m.month)} min`, note: `${num(m.lastMonth)} last month` },
          { label: 'Breathing sessions', value: num(sum.breathingSessions) },
          { label: 'Total breathing', value: `${num(sum.breathingMinutes)} min` },
          { label: 'Breathing this week', value: num(b.week), note: `${num(b.lastWeek)} last week` },
          { label: 'Breathing this month', value: num(b.month), note: `${num(b.lastMonth)} last month` },
        ]} />
        {before ? <NotStarted /> : (
          <>
            <div>
              <DateNav date={date} onChange={setDate} />
              <Panel title="Log practice">
                {!logged.length && <Empty title="Nothing to log">Add a meditation or breathing habit in Edit habits.</Empty>}
                <ul>{logged.map(({ a, log }) => (
                  <li key={a.id} className="flex min-h-16 items-center justify-between gap-3 border-t border-line py-2 first:border-0"><span>{a.name}</span><LogButton key={date} log={log} activity={a} /></li>
                ))}</ul>
              </Panel>
            </div>
            <ChartPanel title="Meditation per week" unit="min" series={[{ key: 'v', name: 'Minutes' }]} empty="Log a session to see your weeks build up."
              points={bucket(med, (r) => r.record_date, (r) => r.minutes, settings.start_date, lastDay, 'week')} />
          </>
        )}
        <Panel title="History">
          {!dates.length ? <Empty title="No sessions yet" /> : (
            <ul className="max-h-96 overflow-y-auto">{dates.map((d) => {
              const on = (k: string) => data.meditation_records.filter((r) => r.record_date === d && r.kind === k)
              const mm = add(on('meditation').map((r) => r.minutes)), bm = add(on('breathing').map((r) => r.minutes)), bs = add(on('breathing').map((r) => r.sessions))
              return <li key={d} className="flex flex-wrap justify-between gap-x-3 border-t border-line py-2.5 first:border-0"><span>{fmtLong(d)}</span><span className="text-mute">{[mm && `${num(mm)} min meditation`, bm && `${num(bm)} min breathing in ${bs} ${bs === 1 ? 'session' : 'sessions'}`].filter(Boolean).join(', ')}</span></li>
            })}</ul>
          )}
        </Panel>
      </div>
    </>
  )
}
