import { useState } from 'react'
import { checklist, useStore } from '../lib/store'
import { num, periodTotals } from '../lib/stats'
import { dayNumber, fmt, fmtLong } from '../lib/dates'
import { LEVELS, type Level } from '../lib/types'
import { LogButton } from '../components/Entry'
import { ChartPanel } from '../components/Chart'
import { DateNav, Empty, NotStarted, PageTitle, Panel, Segmented, Stats, useDay } from '../components/ui'

const levelName = (l: Level) => LEVELS.find((x) => x.id === l)!.label

export default function Boxing() {
  const { data, sum, today, settings, setLevel } = useStore()
  const [date, setDate] = useDay()
  const records = [...data.boxing_records].sort((a, b) => a.record_date.localeCompare(b.record_date))
  const t = periodTotals(records, (r) => r.record_date, (r) => r.minutes, today)
  const acts = data.activities.filter((a) => a.tracker === 'boxing')
  const live = acts.filter((a) => !a.archived_at)
  const skills = [...new Set([...live.map((a) => a.skill!), ...records.map((r) => r.skill), ...data.boxing_levels.map((l) => l.skill)])]
  const [pick, setPick] = useState(skills[0] ?? '')
  const levelOf = (s: string): Level => data.boxing_levels.filter((l) => l.skill === s).at(-1)?.level ?? 'beginner'
  const list = checklist(data, date)
  const notes = new Map(data.daily_logs.filter((l) => l.notes).map((l) => [l.activity_id + l.log_date, l.notes]))
  const sessions = [...new Set(records.map((r) => r.record_date))].reverse()
  const rated = records.filter((r) => r.skill === pick && r.confidence)
  const before = today < settings.start_date

  return (
    <>
      <PageTitle title="Boxing" />
      <div className="space-y-4">
        <Stats items={[
          { label: 'Total practice', value: `${num(sum.boxingMinutes)} min` }, { label: 'Sessions', value: num(sum.boxingSessions), note: 'days practised' },
          { label: 'This week', value: `${num(t.week)} min`, note: `${num(t.lastWeek)} last week` }, { label: 'This month', value: `${num(t.month)} min`, note: `${num(t.lastMonth)} last month` },
        ]} />

        {before ? <NotStarted /> : (
          <div>
            <DateNav date={date} onChange={setDate} />
            <Panel title="Log a session">
              {!live.length && <Empty title="No boxing drills">Add one under Boxing training in Edit habits.</Empty>}
              <ul>{acts.map((a) => {
                const log = list.find((l) => l.activity_id === a.id)
                const conf = records.findLast((r) => r.skill === a.skill && r.confidence)
                return log && (
                  <li key={a.id} className="flex min-h-16 items-center justify-between gap-3 border-t border-line py-2 first:border-0">
                    <span>{a.name}<span className="block text-sm text-mute">{conf ? `Last confidence ${conf.confidence}/10` : 'Confidence not rated'}</span></span>
                    <LogButton key={date} log={log} activity={a} />
                  </li>
                )
              })}</ul>
            </Panel>
          </div>
        )}

        <Panel title="Skill levels">
          <p className="-mt-2 mb-2 text-mute">Levels change only when you decide you've earned it. Practice time never moves them.</p>
          <ul>{skills.map((s) => {
            const mine = records.filter((r) => r.skill === s)
            return (
              <li key={s} className="items-center justify-between gap-4 border-t border-line py-3 first:border-0 md:flex">
                <p className="mb-2 md:mb-0"><span className="font-medium">{s}</span><span className="block text-sm text-mute">{num(mine.reduce((x, r) => x + r.minutes, 0))} min practised</span></p>
                <Segmented label={`${s} level`} value={levelOf(s)} options={LEVELS} onChange={(l) => l !== levelOf(s) && setLevel(s, l)} />
              </li>
            )
          })}</ul>
        </Panel>

        <div className="grid items-start gap-4 md:grid-cols-2">
          <ChartPanel title="Confidence" note="Your own rating, 1 to 10" unit="/ 10" kind="line" max={10} series={[{ key: 'v', name: pick }]}
            empty="Rate your confidence when you log a drill."
            points={rated.map((r) => ({ label: fmt(r.record_date), full: fmtLong(r.record_date), v: r.confidence }))}
            controls={skills.length > 0 && <select aria-label="Skill" className="field mt-2" value={pick} onChange={(e) => setPick(e.target.value)}>{skills.map((s) => <option key={s}>{s}</option>)}</select>} />
          <Panel title="Your journey">
            {!data.boxing_levels.length ? <Empty title="Every skill starts at Beginner">Level changes you make are dated and kept here.</Empty> : (
              <ol className="max-h-72 overflow-y-auto">{[...data.boxing_levels].reverse().map((l) => (
                <li key={l.id} className="flex justify-between gap-3 border-t border-line py-2.5 first:border-0"><span>{l.skill} → <span className="font-semibold">{levelName(l.level)}</span></span>
                  <span className="text-mute">{l.set_on >= settings.start_date ? `Day ${dayNumber(settings.start_date, l.set_on)}` : fmt(l.set_on)}</span></li>
              ))}</ol>
            )}
          </Panel>
        </div>

        <Panel title="Session history">
          {!sessions.length ? <Empty title="No sessions yet">Log a few minutes of any drill to start.</Empty> : (
            <ul className="max-h-[32rem] overflow-y-auto">{sessions.map((d) => {
              const rs = records.filter((r) => r.record_date === d)
              return (
                <li key={d} className="border-t border-line py-3 first:border-0">
                  <p className="flex justify-between gap-3"><span className="font-medium">{fmtLong(d)}</span><span className="tabular-nums">{num(rs.reduce((x, r) => x + r.minutes, 0))} min</span></p>
                  {rs.map((r) => <p key={r.id} className="text-mute">{r.skill}, {num(r.minutes)} min{r.confidence ? `, confidence ${r.confidence}/10` : ''}{notes.has(r.activity_id + d) && <span className="block text-ink">{notes.get(r.activity_id + d)}</span>}</p>)}
                </li>
              )
            })}</ul>
          )}
        </Panel>
      </div>
    </>
  )
}
