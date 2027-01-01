import { useState, type ReactNode } from 'react'
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { num } from '../lib/stats'
import { Empty } from './ui'

export const SERIES = ['#86a92a', '#338ced', '#e24d8b']
export interface Series { key: string; name: string; color?: string }
export type Point = { label: string; full?: string } & Record<string, string | number | null | undefined>

export function ChartPanel({ title, note, points, series, unit, kind = 'bar', max, controls, empty }: {
  title: string; note?: string; points: Point[]; series: Series[]; unit: string
  kind?: 'bar' | 'line'; max?: number; controls?: ReactNode; empty: string
}) {
  const [table, setTable] = useState(false)
  const has = points.some((p) => series.some((s) => p[s.key]))
  const color = (s: Series, i: number) => s.color ?? SERIES[i]
  const val = (v: unknown) => (typeof v === 'number' ? (unit === '%' ? `${Math.round(v)}%` : `${num(v)} ${unit}`) : '–')
  return (
    <section className="panel min-w-0">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">{title}</h2>
          {note && <p className="text-sm text-mute">{note}</p>}
        </div>
        {has && <button className="-mt-2 -mr-2 min-h-11 shrink-0 rounded-lg px-2 text-sm text-mute hover:text-ink" onClick={() => setTable(!table)}>{table ? 'Show chart' : 'Show table'}</button>}
      </div>
      {controls}
      {has && series.length > 1 && !table && (
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-mute">
          {series.map((s, i) => <li key={s.key} className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded" style={{ background: color(s, i) }} />{s.name}</li>)}
        </ul>
      )}
      {!has ? <Empty title="Nothing here yet">{empty}</Empty> : table ? (
        <div className="mt-3 max-h-64 overflow-auto">
          <table className="w-full text-left text-sm tabular-nums">
            <thead className="sticky top-0 bg-panel text-mute"><tr><th className="py-2 font-medium">Date</th>{series.map((s) => <th key={s.key} className="py-2 pl-3 text-right font-medium">{s.name}</th>)}</tr></thead>
            <tbody>{[...points].reverse().map((p, i) => (
              <tr key={i} className="border-t border-line"><td className="py-2">{p.full ?? p.label}</td>{series.map((s) => <td key={s.key} className="py-2 pl-3 text-right">{val(p[s.key])}</td>)}</tr>
            ))}</tbody>
          </table>
        </div>
      ) : (
        <div className="mt-3 h-52">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} accessibilityLayer>
              <CartesianGrid vertical={false} stroke="#292d29" />
              <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: '#474747' }} tick={{ fill: '#a3a99f', fontSize: 12 }} minTickGap={24} tickMargin={6} />
              <YAxis width={unit === '%' ? 44 : 36} ticks={unit === '%' ? [0, 50, 100] : undefined} tickLine={false} axisLine={false} tick={{ fill: '#a3a99f', fontSize: 12 }} tickCount={4}
                allowDecimals={false} domain={[0, max ?? 'auto']} tickFormatter={(v) => (unit === '%' ? `${v}%` : num(v))} />
              <Tooltip isAnimationActive={false} cursor={kind === 'bar' ? { fill: '#ffffff0d' } : { stroke: '#6f766d' }}
                content={({ active, payload }) => active && payload?.length ? (
                  <div className="rounded-lg bg-raised px-3 py-2 text-sm shadow-lg">
                    <p className="text-mute">{(payload[0].payload as Point).full ?? (payload[0].payload as Point).label}</p>
                    {payload.map((p) => <p key={String(p.dataKey)} className="font-semibold">{val(p.value)}{series.length > 1 && <span className="font-normal text-mute"> {p.name}</span>}</p>)}
                  </div>
                ) : null} />
              {series.map((s, i) => kind === 'bar'
                ? <Bar key={s.key} dataKey={s.key} name={s.name} fill={color(s, i)} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
                : <Line key={s.key} dataKey={s.key} name={s.name} stroke={color(s, i)} strokeWidth={2} connectNulls isAnimationActive={false}
                    dot={points.length <= 31 ? { r: 4, fill: color(s, i), stroke: '#141614', strokeWidth: 2 } : false} activeDot={{ r: 5 }} />)}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  )
}
