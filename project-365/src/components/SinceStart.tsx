import { useStore } from '../lib/store'
import { exerciseStats, num, unitShort } from '../lib/stats'
import { dayNumber } from '../lib/dates'
import { Empty, Panel } from './ui'

/** First recorded performance against the latest, exercise by exercise. */
export function SinceStart({ className = '' }: { className?: string }) {
  const { data, today, settings } = useStore()
  const rows = exerciseStats(data, today).filter((s) => s.entries.length > 1)
  return (
    <Panel title="Since you started" className={className}>
      {!rows.length ? <Empty title="No comparison yet">Log any exercise on two different days to see how far you've come.</Empty> : (
        <table className="w-full text-left tabular-nums">
          <thead className="text-sm text-mute"><tr><th className="pb-1 font-normal">Exercise</th><th className="pb-1 pl-2 text-right font-normal">First</th><th className="pb-1 pl-2 text-right font-normal">Latest</th><th className="pb-1 pl-2 text-right font-normal">Change</th></tr></thead>
          <tbody>{rows.map((s) => {
            const diff = s.latest!.amount - s.first!.amount
            return (
              <tr key={s.activity.id} className="border-t border-line">
                <td className="py-2.5">{s.activity.name}<span className="block text-sm text-mute">{unitShort(s.activity.unit)}, from day {dayNumber(settings.start_date, s.first!.date)}</span></td>
                <td className="pl-2 text-right text-mute">{num(s.first!.amount)}</td>
                <td className="pl-2 text-right font-semibold">{num(s.latest!.amount)}</td>
                <td className={`pl-2 text-right ${diff > 0 ? 'text-lime' : 'text-mute'}`}>{diff > 0 ? '+' : ''}{num(diff)}</td>
              </tr>
            )
          })}</tbody>
        </table>
      )}
    </Panel>
  )
}
