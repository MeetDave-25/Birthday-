import { useState } from 'react'
import { Star } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { STARTER } from '../lib/defaults'
import { CATEGORIES } from '../lib/types'
import { browserTimezone, todayIn } from '../lib/dates'
import { qty } from '../lib/stats'
import { Logo } from '../App'

export function TimezoneSelect({ value, onChange, id }: { value: string; onChange: (v: string) => void; id?: string }) {
  const all = Intl.supportedValuesOf('timeZone')
  return (
    <select id={id} className="field" value={value} onChange={(e) => onChange(e.target.value)}>
      {(all.includes(value) ? all : [value, ...all]).map((z) => <option key={z} value={z}>{z.replaceAll('_', ' ')}</option>)}
    </select>
  )
}

export function Onboarding({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState('')
  const [tz, setTz] = useState(browserTimezone)
  const [start, setStart] = useState(() => todayIn(browserTimezone()))
  const [priority, setPriority] = useState(() => new Set(STARTER.filter((a) => a.is_priority).map((a) => a.name)))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const flip = (n: string) => setPriority((p) => { const s = new Set(p); if (!s.delete(n)) s.add(n); return s })
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { error } = await supabase.rpc('setup_challenge', {
      p_name: name, p_start: start, p_timezone: tz,
      p_activities: STARTER.map((a, i) => ({ ...a, is_priority: priority.has(a.name), sort_order: i + 1 })),
    })
    if (error) { setError(error.message); setBusy(false) } else onDone()
  }

  return (
    <main className="mx-auto max-w-lg px-5 py-10">
      <div className="flex items-center justify-between">
        <Logo />
        <button className="min-h-11 text-mute hover:text-ink" onClick={() => supabase.auth.signOut({ scope: 'local' })}>Sign out</button>
      </div>
      <h1 className="wide mt-8 text-3xl">Set up your 365 days</h1>
      <form onSubmit={submit} className="mt-6 space-y-6">
        <label className="block"><span className="mb-1.5 block font-medium">Your name <span className="font-normal text-mute">(optional)</span></span>
          <input className="field" maxLength={60} autoComplete="given-name" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block"><span className="mb-1.5 block font-medium">Day 1</span>
            <input className="field" type="date" required value={start} onChange={(e) => setStart(e.target.value)} /></label>
          <div><label htmlFor="tz" className="mb-1.5 block font-medium">Timezone</label><TimezoneSelect id="tz" value={tz} onChange={setTz} /></div>
        </div>
        <section>
          <h2 className="font-semibold">Pick your priority habits</h2>
          <p className="mt-1 mb-3 text-mute">A day counts as complete, and keeps your streak going, when every starred habit is ticked. Start with a few. You can edit everything later.</p>
          {CATEGORIES.map((c) => (
            <div key={c.id} className="mb-5">
              <h3 className="mb-1 text-mute">{c.label}</h3>
              <ul>
                {STARTER.filter((a) => a.category === c.id).map((a) => (
                  <li key={a.name} className="border-t border-line first:border-0">
                    <button type="button" aria-pressed={priority.has(a.name)} onClick={() => flip(a.name)} className="flex min-h-12 w-full items-center gap-3 text-left">
                      <Star size={18} className={`shrink-0 ${priority.has(a.name) ? 'fill-lime text-lime' : 'text-edge'}`} />
                      <span className="flex-1">{a.name}</span>
                      <span className="text-sm text-mute">{qty(a.target_qty, a.unit)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
        {error && <p role="alert" className="text-bad">{error}</p>}
        <button className="btn-main sticky bottom-4 w-full" disabled={busy || !start}>Start with {priority.size} {priority.size === 1 ? 'priority' : 'priorities'}</button>
      </form>
    </main>
  )
}
