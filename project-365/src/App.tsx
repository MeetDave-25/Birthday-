import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { HashRouter, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { BarChart3, CalendarDays, Dumbbell, LayoutDashboard, ListChecks, NotebookPen, Settings as Gear, Swords, Wind, type LucideIcon } from 'lucide-react'
import { configured, supabase } from './lib/supabase'
import { fetchData, StoreProvider } from './lib/store'
import type { Data } from './lib/types'
import { useReminders } from './lib/reminders'
import { Login, NewPassword } from './pages/Login'
import { Onboarding } from './pages/Onboarding'
import { Dashboard } from './pages/Dashboard'
import { Checklist } from './pages/Checklist'
import { Habits } from './pages/Habits'
import { Journal } from './pages/Journal'
import { SettingsPage } from './pages/Settings'
import { CalendarPage } from './pages/Calendar'

// The charting library is large, so the pages that use it load on demand.
const Workout = lazy(() => import('./pages/Workout'))
const Boxing = lazy(() => import('./pages/Boxing'))
const Meditation = lazy(() => import('./pages/Meditation'))
const Analytics = lazy(() => import('./pages/Analytics'))

export function Logo({ className = '' }: { className?: string }) {
  return <p className={`wide text-lg ${className}`}>PROJECT <span className="text-lime">365</span></p>
}

const Centered = ({ children }: { children: React.ReactNode }) => (
  <main className="mx-auto grid min-h-dvh max-w-sm place-content-center gap-3 px-5 text-center">{children}</main>
)

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>()
  const [recovering, setRecovering] = useState(false)
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [toast, setToast] = useState<{ msg: string; bad?: boolean; id: number } | null>(null)
  const timer = useRef(0)
  const notify = useCallback((msg: string, bad?: boolean) => {
    clearTimeout(timer.current)
    setToast({ msg, bad, id: Date.now() })
    timer.current = window.setTimeout(() => setToast(null), bad ? 7000 : 3500)
  }, [])

  useEffect(() => {
    if (!configured) return
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      setSession(s)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  const uid = session?.user.id
  const load = useCallback(() => {
    setError('')
    fetchData().then(setData, (e: Error) => setError(e.message))
  }, [])
  useEffect(() => {
    setData(null)
    if (uid) load()
  }, [uid, load])

  let view
  if (!configured) view = (
    <Centered>
      <Logo />
      <h1 className="text-xl font-semibold">Connect your database</h1>
      <p className="text-mute">Copy <code>.env.example</code> to <code>.env</code>, add your Supabase URL and anon key, then restart or redeploy. The README has the steps.</p>
    </Centered>
  )
  else if (session === undefined) view = <Centered><Logo /></Centered>
  else if (!session) view = <Login />
  else if (recovering) view = <NewPassword onDone={() => { setRecovering(false); notify('Password changed.') }} />
  else if (error) view = (
    <Centered>
      <h1 className="text-xl font-semibold">Your records didn't load</h1>
      <p className="text-mute">{/could not find the table|does not exist|schema cache/i.test(error) ? 'The database tables are missing. Run supabase/schema.sql in the Supabase SQL Editor, then try again.' : error}</p>
      <div className="mt-2 flex justify-center gap-2">
        <button className="btn-main" onClick={load}>Try again</button>
        <button className="btn-soft" onClick={() => supabase.auth.signOut({ scope: 'local' })}>Sign out</button>
      </div>
    </Centered>
  )
  else if (!data) view = <Centered><Logo /><p className="text-mute" role="status">Loading your records…</p></Centered>
  else if (!data.user_settings.length) view = <Onboarding onDone={load} />
  else view = (
    <StoreProvider key={uid} initial={data} notify={notify}>
      <HashRouter><Shell /></HashRouter>
    </StoreProvider>
  )

  return (
    <>
      {view}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 lg:bottom-6">
        {toast && <p key={toast.id} className={`rounded-lg bg-ink px-4 py-3 font-medium shadow-xl ${toast.bad ? 'text-[#a02a14]' : 'text-bg'}`}>{toast.msg}</p>}
      </div>
    </>
  )
}

interface NavItem { to: string; label: string; icon: LucideIcon }
const NAV: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/checklist', label: 'Checklist', icon: ListChecks },
  { to: '/workout', label: 'Workout', icon: Dumbbell },
  { to: '/boxing', label: 'Boxing', icon: Swords },
  { to: '/meditation', label: 'Meditation', icon: Wind },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/journal', label: 'Journal', icon: NotebookPen },
  { to: '/settings', label: 'Settings', icon: Gear },
]
// On phones the nine pages fold into five tabs; Train and Progress have sub-tabs.
const TRAIN = ['/workout', '/boxing', '/meditation']
const PROGRESS = ['/calendar', '/analytics']
const TABS: (NavItem & { group: string[] })[] = [
  { to: '/', label: 'Home', icon: LayoutDashboard, group: ['/'] },
  { to: '/checklist', label: 'Checklist', icon: ListChecks, group: ['/checklist', '/habits'] },
  { to: '/workout', label: 'Train', icon: Dumbbell, group: TRAIN },
  { to: '/calendar', label: 'Progress', icon: BarChart3, group: PROGRESS },
  { to: '/journal', label: 'Journal', icon: NotebookPen, group: ['/journal'] },
]

function Shell() {
  const { pathname } = useLocation()
  const due = useReminders()
  const sub = [TRAIN, PROGRESS].find((g) => g.includes(pathname))
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return (
    <div className="lg:flex">
      <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r border-line p-4 lg:flex">
        <Logo className="mb-6 px-3 pt-2" />
        <nav className="space-y-1" aria-label="Main">
          {NAV.map(({ to, label, icon: I }) => (
            <NavLink key={to} to={to} end className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-lg px-3 font-medium transition-colors ${isActive ? 'bg-raised text-ink [&>svg]:text-lime' : 'text-mute hover:text-ink'}`}>
              <I size={19} />{label}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex items-center justify-between bg-bg/95 pt-[env(safe-area-inset-top)] pr-2 pl-4 backdrop-blur lg:hidden">
          <Logo />
          <NavLink to="/settings" aria-label="Settings" className={({ isActive }) => `icon-btn my-1.5 ${isActive ? 'text-lime' : ''}`}><Gear size={21} /></NavLink>
        </header>
        <main className="mx-auto max-w-5xl px-4 pt-3 pb-28 lg:px-8 lg:pt-8 lg:pb-12">
          {sub && (
            <nav aria-label="Section" className="mb-4 flex rounded-lg bg-raised p-1 lg:hidden">
              {NAV.filter((n) => sub.includes(n.to)).map((n) => (
                <NavLink key={n.to} to={n.to} className={({ isActive }) => `grid min-h-10 flex-1 place-items-center rounded-md text-sm font-medium ${isActive ? 'bg-ink text-bg' : 'text-mute'}`}>{n.label}</NavLink>
              ))}
            </nav>
          )}
          <Suspense fallback={<p role="status" className="py-10 text-center text-mute">Loading…</p>}>
            <Routes>
              <Route path="/" element={<Dashboard due={due} />} />
              <Route path="/checklist" element={<Checklist />} />
              <Route path="/habits" element={<Habits />} />
              <Route path="/workout" element={<Workout />} />
              <Route path="/boxing" element={<Boxing />} />
              <Route path="/meditation" element={<Meditation />} />
              <Route path="/calendar" element={<CalendarPage />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/journal" element={<Journal />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </main>
      </div>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-panel pb-[env(safe-area-inset-bottom)] lg:hidden">
        {TABS.map(({ to, label, icon: I, group }) => {
          const on = group.includes(pathname)
          return (
            <NavLink key={to} to={to} className={`flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium ${on ? 'text-lime' : 'text-mute'}`}>
              <I size={21} />{label}
            </NavLink>
          )
        })}
      </nav>
    </div>
  )
}
