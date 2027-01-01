import { useState } from 'react'
import { useStore } from '../lib/store'
import { addDays, diffDays, fmt, fmtLong, monthStart, weekStart } from '../lib/dates'
import { avg, countable, exerciseStats, num, periods, sum as add, type ExerciseStats } from '../lib/stats'
import { bucket, labels, type Size } from '../lib/buckets'
import { ChartPanel, type Point } from '../components/Chart'
import { SinceStart } from '../components/SinceStart'
import { NotStarted, PageTitle, Segmented, Stats } from '../components/ui'

type Range = '7' | '30' | '90' | 'all' | 'custom'

export default function Analytics() {
  const { data, sum, today, settings, lastDay } = useStore()
  const start = settings.start_date
  const [range, setRange] = useState<Range>('30')
  const [cFrom, setFrom] = useState(start)
  const [cTo, setTo] = useState(lastDay)
  const all = exerciseStats(data, today)
  const [pick, setPick] = useState(all[0]?.activity.id ?? '')
  if (today < start) return <><PageTitle title="Analytics" /><NotStarted /></>

  let from = range === 'custom' ? cFrom || start : range === 'all' ? start : addDays(lastDay, 1 - Number(range))
  let to = range === 'custom' ? cTo || lastDay : lastDay
  if (from > to) [from, to] = [to, from]
  if (from < start) from = start
  if (to > lastDay) to = lastDay
  const within = (d: string) => d >= from && d <= to
  const size: Size = diffDays(from, to) < 31 ? 'day' : 'week'
  const per = size === 'day' ? 'per day' : 'per week'

  const days = sum.days.filter((d) => within(d.date))
  const counted = days.filter(countable)
  const ex = (s: ExerciseStats) => s.entries.filter((e) => within(e.date))
  const chosen = all.find((s) => s.activity.id === pick) ?? all[0]
  const boxing = data.boxing_records.filter((r) => within(r.record_date))
  const med = data.meditation_records.filter((r) => within(r.record_date) && r.kind === 'meditation')
  const mean = avg(counted.map((d) => d.pct))

  const improvement = (match: RegExp) => {
    const list = all.filter((s) => match.test(s.activity.name) && s.activity.unit === 'reps' && ex(s).length).slice(0, 3)
    const dates = [...new Set(list.flatMap((s) => ex(s).map((e) => e.date)))].sort()
    return {
      series: list.map((s) => ({ key: s.activity.id, name: s.activity.name })),
      points: dates.map((d): Point => ({ label: fmt(d), full: fmtLong(d), ...Object.fromEntries(list.map((s) => [s.activity.id, ex(s).find((e) => e.date === d)?.amount ?? null])) })),
    }
  }
  let done = 0
  const annual = sum.days.filter((d) => d.date <= lastDay).map((d): Point => {
    if (d.status === 'complete') done++
    return { label: fmt(d.date), full: `Day ${d.n} · ${fmtLong(d.date)}`, done, pace: d.n }
  })

  return (
    <>
      <PageTitle title="Analytics" />
      <div className="sticky top-14 z-10 -mx-4 mb-4 bg-bg px-4 pb-2 lg:top-0 lg:mx-0 lg:px-0 lg:pt-2">
        <div className="max-w-md">
          <Segmented label="Date range" value={range} onChange={setRange} options={[{ id: '7', label: '7 d' }, { id: '30', label: '30 d' }, { id: '90', label: '90 d' }, { id: 'all', label: 'All' }, { id: 'custom', label: 'Custom' }]} />
          {range === 'custom' && (
            <div className="mt-2 grid grid-cols-2 gap-2">
              <input aria-label="From" type="date" className="field" min={start} max={lastDay} value={cFrom} onChange={(e) => setFrom(e.target.value)} />
              <input aria-label="To" type="date" className="field" min={start} max={lastDay} value={cTo} onChange={(e) => setTo(e.target.value)} />
            </div>
          )}
        </div>
      </div>
      <p className="mb-3 text-mute">{fmtLong(from)} to {fmtLong(to)}</p>
      <div className="grid gap-4 md:grid-cols-2">
        <Stats className="md:col-span-2" items={[
          { label: 'Average completion', value: mean == null ? '–' : `${Math.round(mean)}%` },
          { label: 'Complete days', value: `${days.filter((d) => d.status === 'complete').length}`, note: `of ${days.length}` },
          { label: 'Boxing', value: `${num(add(boxing.map((r) => r.minutes)))} min` },
          { label: 'Meditation', value: `${num(add(med.map((r) => r.minutes)))} min`, note: `on ${new Set(med.map((r) => r.record_date)).size} of ${days.length} days` },
        ]} />
        <ChartPanel title="Daily completion" note="Share of habits ticked; rest days left blank" unit="%" max={100} kind={days.length > 31 ? 'line' : 'bar'} series={[{ key: 'v', name: 'Completion' }]}
          empty="Tick a habit to start this chart." points={days.map((d) => ({ ...labels(d.date, 'day'), v: countable(d) ? d.pct : null }))} />
        <ChartPanel title="Weekly completion" note="Average of each week's days" unit="%" max={100} series={[{ key: 'v', name: 'Completion' }]}
          empty="Weeks appear once you log a day." points={periods(days, weekStart).map((p) => ({ ...labels(p.start, 'week'), v: p.pct }))} />
        <ChartPanel title="Monthly completion" note="Average of each month's days" unit="%" max={100} series={[{ key: 'v', name: 'Completion' }]}
          empty="Months appear once you log a day." points={periods(days, monthStart).map((p) => ({ ...labels(p.start, 'month'), v: p.pct }))} />
        <ChartPanel title="Exercise volume" note={`Total ${per}, one exercise at a time`} unit={chosen?.activity.unit ?? ''} series={[{ key: 'v', name: chosen?.activity.name ?? '' }]}
          empty="No entries for this exercise in this range." points={chosen ? bucket(ex(chosen), (e) => e.date, (e) => e.amount, from, to, size) : []}
          controls={all.length > 0 && <select aria-label="Exercise" className="field mt-2" value={chosen?.activity.id} onChange={(e) => setPick(e.target.value)}>{all.map((s) => <option key={s.activity.id} value={s.activity.id}>{s.activity.name}</option>)}</select>} />
        <ChartPanel title="Push-up improvement" note="Reps per day, each type separately" unit="reps" kind="line" empty="No push-ups logged in this range." {...improvement(/push.?up/i)} />
        <ChartPanel title="Squat improvement" note="Reps per day" unit="reps" kind="line" empty="No squats logged in this range." {...improvement(/squat/i)} />
        <ChartPanel title="Boxing practice" note={`Minutes ${per}`} unit="min" series={[{ key: 'v', name: 'Minutes' }]} empty="No boxing logged in this range."
          points={bucket(boxing, (r) => r.record_date, (r) => r.minutes, from, to, size)} />
        <ChartPanel title="Meditation" note={`Minutes ${per}`} unit="min" series={[{ key: 'v', name: 'Minutes' }]} empty="No meditation logged in this range."
          points={bucket(med, (r) => r.record_date, (r) => r.minutes, from, to, size)} />
        <div className="md:col-span-2">
          <ChartPanel title="The whole year" note="Completed days so far, whatever range is selected" unit="days" kind="line" empty="Your first complete day starts this line." points={done ? annual : []}
            series={[{ key: 'done', name: 'Completed' }, { key: 'pace', name: 'Days elapsed', color: '#6f766d' }]} />
        </div>
        <SinceStart className="md:col-span-2" />
      </div>
    </>
  )
}
