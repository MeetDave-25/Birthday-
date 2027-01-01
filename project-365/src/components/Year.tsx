import { useEffect, useRef } from 'react'
import { fmt, fmtLong, pad3, weekStart, diffDays } from '../lib/dates'
import type { Day, DayStatus } from '../lib/stats'

export const STATUS: Record<DayStatus, { label: string; color: string }> = {
  complete: { label: 'Complete', color: 'var(--color-lime)' },
  partial: { label: 'Partial', color: 'var(--color-partial)' },
  rest: { label: 'Rest day', color: 'transparent' },
  missed: { label: 'No activity', color: 'var(--color-none)' },
  open: { label: 'Nothing logged yet', color: 'var(--color-none)' },
  future: { label: 'Ahead', color: 'var(--color-none)' },
}

/** The year as a ring: one mark per day, coloured by what was actually done. */
export function YearRing({ days, today, n, pct }: { days: Day[]; today: string; n: number; pct: number }) {
  const shown = Math.min(Math.max(n, 1), 365)
  return (
    <div className="relative mx-auto aspect-square w-full max-w-80">
      <svg viewBox="-160 -160 320 320" className="size-full" role="img"
        aria-label={`${pct.toFixed(1)}% of 365 days completed. Day ${shown}.`}>
        {days.map((d) => {
          const isToday = d.date === today
          const on = d.status === 'complete' || d.status === 'partial'
          return (
            <line key={d.date} x1={0} x2={0} y1={isToday ? -158 : -152} y2={on || isToday ? -126 : -136}
              transform={`rotate(${(d.n - 1) * (360 / 365)})`} strokeWidth={isToday ? 2.6 : 1.7}
              stroke={isToday && !on ? 'var(--color-ink)' : d.status === 'rest' ? 'var(--color-mute)' : STATUS[d.status].color} />
          )
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <p className="text-mute">Day</p>
        <p className="wide text-7xl leading-none">{pad3(shown)}</p>
        <p className="mt-2 text-mute">of 365</p>
        <p className="mt-2 font-semibold text-lime">{pct.toFixed(1)}% complete</p>
      </div>
    </div>
  )
}

const CELL = 13, GAP = 3, STEP = CELL + GAP

export function Heatmap({ days, today, selected, onSelect }: {
  days: Day[]; today: string; selected?: string; onSelect: (date: string) => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const first = weekStart(days[0].date)
  const at = (d: string) => { const i = diffDays(first, d); return { col: Math.floor(i / 7), row: i % 7 } }
  const cols = at(days.at(-1)!.date).col + 1
  const months = days.filter((d, i) => i === 0 || d.date.endsWith('-01'))
    .filter((d, i, a) => i > 0 || !a[1] || at(a[1].date).col - at(d.date).col > 1)
    .filter((d) => at(d.date).col < cols - 1) // no room for a label on the last week

  useEffect(() => {
    const el = box.current
    if (el && today >= days[0].date) el.scrollLeft = at(today).col * STEP - el.clientWidth / 2
    // only when first shown
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const move = (e: React.KeyboardEvent, i: number) => {
    const by = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }[e.key]
    const next = by && days[i + by]
    if (!next) return
    e.preventDefault()
    onSelect(next.date)
    box.current?.querySelector<HTMLElement>(`[data-date="${next.date}"]`)?.focus()
  }
  const tab = selected ?? (days.some((d) => d.date === today) ? today : days[0].date)

  return (
    <div className="flex gap-2">
      <div aria-hidden className="grid shrink-0 pt-6 text-xs text-mute" style={{ gridTemplateRows: `repeat(7, ${STEP}px)` }}>
        {['Mon', '', 'Wed', '', 'Fri', '', 'Sun'].map((d, i) => <span key={i} className="leading-3">{d}</span>)}
      </div>
      <div ref={box} className="overflow-x-auto pb-2">
        <svg width={cols * STEP + 2} height={7 * STEP + 24} role="group" aria-label="Calendar of 365 days">
          {months.map((d) => (
            <text key={d.date} x={at(d.date).col * STEP} y={12} className="fill-mute text-xs">{fmt(d.date, { month: 'short' })}</text>
          ))}
          {days.map((d, i) => {
            const { col, row } = at(d.date)
            const x = col * STEP + 1, y = row * STEP + 23
            return (
              <g key={d.date} data-date={d.date} role="button" tabIndex={d.date === tab ? 0 : -1}
                aria-pressed={d.date === selected}
                aria-label={`Day ${d.n}, ${fmtLong(d.date)}: ${STATUS[d.status].label}`}
                className="cursor-pointer outline-none [&:focus-visible>rect:last-of-type]:stroke-ink"
                onClick={() => onSelect(d.date)} onKeyDown={(e) => move(e, i)}>
                <title>{`Day ${d.n} · ${fmtLong(d.date)} · ${STATUS[d.status].label}`}</title>
                <rect x={x - GAP / 2} y={y - GAP / 2} width={STEP} height={STEP} fill="transparent" />
                <rect x={x} y={y} width={CELL} height={CELL} rx={3} fill={STATUS[d.status].color}
                  opacity={d.status === 'future' ? 0.45 : 1} strokeWidth={1.5}
                  stroke={d.date === selected || d.date === today ? 'var(--color-ink)' : d.status === 'rest' ? 'var(--color-edge)' : 'none'} />
                {d.status === 'rest' && <circle cx={x + CELL / 2} cy={y + CELL / 2} r={2} className="pointer-events-none fill-mute" />}
              </g>
            )
          })}
        </svg>
      </div>
    </div>
  )
}

export function Legend() {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-mute">
      {(['missed', 'partial', 'complete', 'rest'] as const).map((s) => (
        <li key={s} className="flex items-center gap-1.5">
          <span className="grid size-3 place-items-center rounded-[3px]"
            style={{ background: STATUS[s].color, border: s === 'rest' ? '1.5px solid var(--color-edge)' : undefined }}>
            {s === 'rest' && <span className="size-1 rounded-full bg-mute" />}
          </span>
          {s === 'complete' ? 'All priority habits' : STATUS[s].label}
        </li>
      ))}
    </ul>
  )
}
