import { useState } from 'react'
import { useStore } from '../lib/store'
import { checklist } from '../lib/store'
import { dayNumber, fmtLong } from '../lib/dates'
import type { Review } from '../lib/types'
import { DateNav, Empty, NotStarted, PageTitle, Panel, useDay } from '../components/ui'

const QUESTIONS = [
  ['accomplished', 'What did I accomplish today?'],
  ['missed', 'What did I fail to complete?'],
  ['learned', 'What did I learn?'],
  ['feeling', 'How did I feel today?'],
  ['improve', 'What should I improve tomorrow?'],
] as const
type Answers = Record<(typeof QUESTIONS)[number][0], string>

// Unsaved text survives moving between days and pages.
const drafts = new Map<string, Answers>()
const from = (r?: Review): Answers => Object.fromEntries(QUESTIONS.map(([k]) => [k, r?.[k] ?? ''])) as Answers

export function Journal() {
  const { data, settings, today } = useStore()
  const [date, setDate] = useDay()
  if (today < settings.start_date) return <><PageTitle title="Journal" /><NotStarted /></>
  const past = [...data.daily_reviews].sort((a, b) => b.review_date.localeCompare(a.review_date))
  return (
    <>
      <PageTitle title="Journal" />
      <DateNav date={date} onChange={setDate} />
      <div className="grid items-start gap-4 md:grid-cols-[3fr_2fr]">
        <Form key={settings.user_id + date} date={date} saved={data.daily_reviews.find((r) => r.review_date === date)} />
        <Panel title="Past reviews">
          {!past.length ? <Empty title="No reviews yet">Your saved reviews collect here.</Empty> : (
            <ul className="max-h-[36rem] overflow-y-auto">{past.map((r) => (
              <li key={r.review_date} className="border-t border-line first:border-0">
                <button className="w-full py-3 text-left" aria-current={r.review_date === date} onClick={() => { setDate(r.review_date); window.scrollTo({ top: 0 }) }}>
                  <span className={`font-medium ${r.review_date === date ? 'text-lime' : ''}`}>Day {dayNumber(settings.start_date, r.review_date)}</span><span className="text-mute"> · {fmtLong(r.review_date)}</span>
                  <span className="mt-0.5 line-clamp-2 text-mute">{r.accomplished ?? r.learned ?? r.feeling ?? r.missed ?? r.improve}</span>
                </button>
              </li>
            ))}</ul>
          )}
        </Panel>
      </div>
    </>
  )
}

function Form({ date, saved }: { date: string; saved?: Review }) {
  const { data, saveReview, notify, settings } = useStore()
  const key = settings.user_id + date
  const [a, setA] = useState(() => drafts.get(key) ?? from(saved))
  const [busy, setBusy] = useState(false)
  const base = from(saved)
  const dirty = QUESTIONS.some(([k]) => a[k] !== base[k])
  const change = (k: keyof Answers, v: string) => { const next = { ...a, [k]: v }; drafts.set(key, next); setA(next) }
  const list = data.daily_logs.some((l) => l.log_date === date) ? checklist(data, date) : []
  const names = (done: boolean) => {
    const all = list.filter((l) => l.completed === done).sort((x, y) => Number(y.is_priority) - Number(x.is_priority))
      .map((l) => data.activities.find((x) => x.id === l.activity_id)?.name)
    return all.slice(0, 6).join(', ') + (all.length > 6 ? ` and ${all.length - 6} more` : '')
  }

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    const clean = Object.fromEntries(QUESTIONS.map(([k]) => [k, a[k].trim() || null])) as Omit<Review, 'id' | 'review_date'>
    if (await saveReview({ review_date: date, ...clean })) {
      drafts.delete(key)
      setA(Object.fromEntries(QUESTIONS.map(([k]) => [k, a[k].trim()])) as Answers)
      notify('Review saved.')
    }
    setBusy(false)
  }
  return (
    <form onSubmit={save} className="panel space-y-5">
      {QUESTIONS.map(([k, q]) => (
        <div key={k}>
          <label htmlFor={k} className="mb-1.5 block font-medium">{q}</label>
          {k === 'accomplished' && names(true) && <p className="mb-2 text-sm text-mute">Ticked: {names(true)}</p>}
          {k === 'missed' && names(false) && <p className="mb-2 text-sm text-mute">Not ticked: {names(false)}</p>}
          <textarea id={k} rows={3} maxLength={5000} className="field" value={a[k]} onChange={(e) => change(k, e.target.value)} />
        </div>
      ))}
      <button className="btn-main w-full" disabled={busy || !dirty || (!saved && QUESTIONS.every(([k]) => !a[k].trim()))}>{dirty || !saved ? 'Save review' : 'Saved'}</button>
    </form>
  )
}
