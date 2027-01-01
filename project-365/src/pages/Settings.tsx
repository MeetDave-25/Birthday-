import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarPlus, Download, LogOut, Upload } from 'lucide-react'
import { fetchData, useStore } from '../lib/store'
import { supabase } from '../lib/supabase'
import { addDays, fmtLong, TOTAL_DAYS } from '../lib/dates'
import { backupJson, csvFor, download, parseBackup, REMINDER_DEFAULTS, REMINDER_LABELS, remindersIcs, type CsvKind } from '../lib/export'
import type { ReminderKey } from '../lib/types'
import { Confirm, PageTitle, Panel } from '../components/ui'
import { TimezoneSelect } from './Onboarding'

const CSV: [CsvKind, string][] = [['habits', 'Habits'], ['workouts', 'Workouts'], ['boxing', 'Boxing'], ['meditation', 'Meditation'], ['journal', 'Journal']]

export function SettingsPage() {
  const { raw, settings, today, saveSettings, saveName, reload, notify } = useStore()
  const [name, setName] = useState(raw.profiles[0]?.display_name ?? '')
  const [start, setStart] = useState(settings.start_date)
  const [tz, setTz] = useState(settings.timezone)
  const [ask, setAsk] = useState(false)
  const [busy, setBusy] = useState(false)
  const [restore, setRestore] = useState<ReturnType<typeof parseBackup> | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const [perm, setPerm] = useState(() => ('Notification' in window ? Notification.permission : 'unsupported'))

  const end = start && addDays(start, TOTAL_DAYS - 1)
  const outside = start ? new Set(raw.daily_logs.filter((l) => (l.completed || l.actual_qty) && (l.log_date < start || l.log_date > end)).map((l) => l.log_date)).size : 0
  const changed = name !== (raw.profiles[0]?.display_name ?? '') || start !== settings.start_date || tz !== settings.timezone
  const save = async () => {
    setBusy(true)
    let ok = true
    if (start !== settings.start_date || tz !== settings.timezone) ok = await saveSettings({ start_date: start, timezone: tz })
    if (ok && name !== (raw.profiles[0]?.display_name ?? '')) ok = await saveName(name)
    if (ok) notify('Settings saved.')
    setBusy(false)
  }

  const setReminder = (k: ReminderKey, patch: { on?: boolean; time?: string }) =>
    saveSettings({ reminders: { ...settings.reminders, [k]: { on: false, time: REMINDER_DEFAULTS[k], ...settings.reminders[k], ...patch } } })
  const anyOn = Object.values(settings.reminders).some((r) => r?.on)

  // Exports read the database again, so they never miss something saved on another device.
  const withData = async (f: (d: Awaited<ReturnType<typeof fetchData>>) => void) => {
    setBusy(true)
    try { f(await fetchData()) } catch (e) { notify(`Export failed: ${(e as Error).message}`, true) }
    setBusy(false)
  }
  const doRestore = async () => {
    setBusy(true)
    const { error } = await supabase.rpc('restore_backup', { p_backup: restore })
    if (error) notify(`Nothing was changed: ${error.message}`, true)
    else {
      await reload().catch(() => {})
      const r = restore!.data
      setName(r.profiles[0]?.display_name ?? '')
      setStart(r.user_settings[0].start_date)
      setTz(r.user_settings[0].timezone)
      notify('Backup restored.')
    }
    setBusy(false)
  }

  return (
    <>
      <PageTitle title="Settings" />
      <div className="grid items-start gap-4 md:grid-cols-2">
        <Panel title="Challenge">
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (start !== settings.start_date) setAsk(true); else save() }}>
            <label className="block"><span className="mb-1.5 block font-medium">Name</span><input className="field" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label className="block"><span className="mb-1.5 block font-medium">Day 1</span><input className="field" type="date" required value={start} onChange={(e) => setStart(e.target.value)} />
              {end && <span className="mt-1 block text-sm text-mute">Day 365 is {fmtLong(end)}</span>}</label>
            <div><label htmlFor="tz" className="mb-1.5 block font-medium">Timezone</label><TimezoneSelect id="tz" value={tz} onChange={setTz} />
              <span className="mt-1 block text-sm text-mute">Decides when a new day begins.</span></div>
            <button className="btn-main w-full" disabled={!changed || busy}>Save</button>
          </form>
          <Link to="/habits" className="btn-soft mt-3 w-full">Edit habits and priorities</Link>
        </Panel>

        <Panel title="Reminders">
          <ul>{(Object.keys(REMINDER_LABELS) as ReminderKey[]).map((k) => {
            const r = settings.reminders[k]
            return (
              <li key={k} className="flex min-h-14 items-center gap-3 border-t border-line first:border-0">
                <label className="flex min-h-11 flex-1 items-center gap-3"><input type="checkbox" className="size-5 accent-lime" checked={r?.on ?? false} onChange={(e) => setReminder(k, { on: e.target.checked })} />{REMINDER_LABELS[k]}</label>
                <input type="time" aria-label={`${REMINDER_LABELS[k]} time`} className="field w-32" key={r?.time} defaultValue={r?.time ?? REMINDER_DEFAULTS[k]} onBlur={(e) => e.target.value && e.target.value !== (r?.time ?? REMINDER_DEFAULTS[k]) && setReminder(k, { time: e.target.value })} />
              </li>
            )
          })}</ul>
          <p className="mt-3 text-mute">One nudge a day each, skipped if you've already logged it. Browser notifications only arrive while the app is open, so add the reminders to your phone's calendar for alarms that always ring.</p>
          <div className="mt-3 grid gap-2">
            <button className="btn-soft" disabled={!anyOn} onClick={() => download('project-365-reminders.ics', remindersIcs(settings.reminders, settings.start_date, today), 'text/calendar')}><CalendarPlus size={18} />Add to my calendar</button>
            {perm === 'default' && <button className="btn-soft" onClick={async () => setPerm(await Notification.requestPermission())}>Allow notifications</button>}
            {perm === 'granted' && <p className="text-sm text-mute">Notifications are allowed on this device.</p>}
            {perm === 'denied' && <p className="text-sm text-mute">Notifications are blocked. Allow them for this site in your browser settings.</p>}
          </div>
        </Panel>

        <Panel title="Export to CSV">
          <p className="mb-3 text-mute">Spreadsheet files with your full history.</p>
          <div className="grid grid-cols-2 gap-2">{CSV.map(([k, label]) => (
            <button key={k} className="btn-soft" disabled={busy} onClick={() => withData((d) => download(`project-365-${k}-${today}.csv`, csvFor(k, d), 'text/csv;charset=utf-8'))}><Download size={17} />{label}</button>
          ))}</div>
        </Panel>

        <Panel title="Backup and restore">
          <p className="mb-3 text-mute">A backup holds everything: habits, history, journal and settings. Restoring replaces what's in your account.</p>
          <div className="grid gap-2">
            <button className="btn-soft" disabled={busy} onClick={() => withData((d) => download(`project-365-backup-${today}.json`, backupJson(d), 'application/json'))}><Download size={18} />Download backup</button>
            <button className="btn-soft" disabled={busy} onClick={() => file.current?.click()}><Upload size={18} />Restore from backup</button>
            <input ref={file} type="file" accept=".json,application/json" className="hidden" aria-label="Backup file" onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              try { setRestore(parseBackup(await f.text())) } catch (err) { notify((err as Error).message, true) }
            }} />
          </div>
        </Panel>

        <Panel title="Account" className="md:col-span-2">
          <button className="btn-soft" onClick={() => supabase.auth.signOut({ scope: 'local' })}><LogOut size={18} />Sign out</button>
        </Panel>
      </div>

      {ask && (
        <Confirm title="Change Day 1?" action="Change it" onClose={() => setAsk(false)} onYes={save}>
          Your 365 days will run from {fmtLong(start)} to {fmtLong(end)}. {outside > 0 ? `${outside} logged ${outside === 1 ? 'day falls' : 'days fall'} outside that range. They stay saved and exported, but won't count in your stats.` : 'All your logged days still count.'}
        </Confirm>
      )}
      {restore && (
        <Confirm title="Replace your data with this backup?" action="Replace my data" bad onClose={() => setRestore(null)} onYes={doRestore}>
          The backup{restore.exported_at ? ` from ${fmtLong(restore.exported_at.slice(0, 10))}` : ''} has {restore.data.activities.length} habits, {new Set(restore.data.daily_logs.map((l) => l.log_date)).size} logged days and {restore.data.daily_reviews?.length ?? 0} reviews. Your account now has {new Set(raw.daily_logs.map((l) => l.log_date)).size} logged days, which will be removed. Download a backup first if you might want them.
        </Confirm>
      )}
    </>
  )
}
