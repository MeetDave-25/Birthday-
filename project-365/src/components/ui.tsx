import { useEffect, useId, useRef, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { addDays, dayNumber, fmt, fmtLong } from '../lib/dates'
import { useStore } from '../lib/store'

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-5 flex min-h-11 flex-wrap items-center justify-between gap-3">
      <h1 className="wide text-2xl sm:text-3xl">{title}</h1>
      {children}
    </div>
  )
}

export function Panel({ title, aside, children, className = '' }: {
  title?: string; aside?: ReactNode; children: ReactNode; className?: string
}) {
  return (
    <section className={`panel ${className}`}>
      {title && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <h2 className="text-base font-semibold">{title}</h2>
          {aside}
        </div>
      )}
      {children}
    </section>
  )
}

export interface StatItem { label: string; value: string; note?: string; accent?: boolean }
/** One panel of figures split by hairlines. */
export function Stats({ items, className = '' }: { items: StatItem[]; className?: string }) {
  return (
    <dl className={`grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-panel sm:grid-cols-4 ${className}`}>
      {items.map((s) => (
        <div key={s.label} className="flex flex-col p-4 shadow-[0_0_0_1px_var(--color-line)]">
          <dt className="text-sm text-mute">{s.label}</dt>
          <dd className={`mt-1 text-2xl font-semibold ${s.accent ? 'text-lime' : ''}`}>{s.value}</dd>
          {s.note && <dd className="mt-0.5 text-sm text-mute">{s.note}</dd>}
        </div>
      ))}
    </dl>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="py-6 text-center">
      <p className="font-medium">{title}</p>
      {children && <div className="mx-auto mt-1 max-w-sm text-mute">{children}</div>}
    </div>
  )
}

export function Segmented<T extends string>({ value, options, onChange, label }: {
  value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; label: string
}) {
  return (
    <div role="group" aria-label={label} className="flex rounded-lg bg-raised p-1">
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onChange(o.id)}
          className={`min-h-10 flex-auto rounded-md px-1 text-[13px] sm:px-3 sm:text-sm font-medium whitespace-nowrap transition-colors ${o.id === value ? 'bg-ink text-bg' : 'text-mute hover:text-ink'}`}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog ref={ref} className="sheet" aria-labelledby={id}
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onMouseDown={(e) => { if (e.target === ref.current) onClose() }}>
      <div onMouseDown={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 id={id} className="pt-2 text-lg font-semibold">{title}</h2>
          <button type="button" className="icon-btn -mr-2" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function Confirm({ title, children, action, bad, onYes, onClose }: {
  title: string; children: ReactNode; action: string; bad?: boolean; onYes: () => void; onClose: () => void
}) {
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="text-mute">{children}</div>
      <div className="mt-5 flex justify-end gap-2">
        <button className="btn-soft" onClick={onClose}>Cancel</button>
        <button className={bad ? 'btn-bad' : 'btn-main'} onClick={() => { onClose(); onYes() }}>{action}</button>
      </div>
    </Sheet>
  )
}

/** The day being viewed or edited, kept in the address as ?d=. Always inside the loggable range. */
export function useDay(): [string, (d: string) => void] {
  const { settings, lastDay } = useStore()
  const [params, set] = useSearchParams()
  const d = params.get('d') ?? ''
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= settings.start_date && d <= lastDay
  return [valid ? d : lastDay, (x) => set(x === lastDay ? {} : { d: x }, { replace: true })]
}

export function DateNav({ date, onChange }: { date: string; onChange: (d: string) => void }) {
  const { settings, today, lastDay } = useStore()
  return (
    <div className="mb-4 flex items-center gap-1 rounded-2xl bg-panel p-1.5">
      <button className="icon-btn" aria-label="Previous day" disabled={date <= settings.start_date} onClick={() => onChange(addDays(date, -1))}><ChevronLeft size={20} /></button>
      <label className="relative flex-1 rounded-lg text-center focus-within:outline-2 focus-within:outline-lime">
        <span className="block font-semibold">{date === today ? 'Today' : date === addDays(today, -1) ? 'Yesterday' : fmt(date, { weekday: 'long' })}</span>
        <span className="block text-sm text-mute">Day {dayNumber(settings.start_date, date)} · {fmtLong(date)}</span>
        <input type="date" aria-label="Choose a day" value={date} min={settings.start_date} max={lastDay}
          onClick={(e) => e.currentTarget.showPicker?.()}
          onChange={(e) => { const v = e.target.value; if (v && v >= settings.start_date && v <= lastDay) onChange(v) }}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
      </label>
      <button className="icon-btn" aria-label="Next day" disabled={date >= lastDay} onClick={() => onChange(addDays(date, 1))}><ChevronRight size={20} /></button>
    </div>
  )
}

/** Shown in place of logging controls before Day 1. */
export function NotStarted() {
  const { settings } = useStore()
  return (
    <section className="panel">
      <Empty title={`Day 1 is ${fmtLong(settings.start_date)}`}>Logging opens that day. You can change the start date in Settings.</Empty>
    </section>
  )
}
