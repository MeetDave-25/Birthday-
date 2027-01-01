// Dates are plain 'YYYY-MM-DD' strings. Maths is done in UTC so daylight saving can't shift a day.
export const TOTAL_DAYS = 365

const toMs = (d: string) => Date.parse(d + 'T00:00:00Z')
const fromMs = (ms: number) => new Date(ms).toISOString().slice(0, 10)

export const addDays = (d: string, n: number) => fromMs(toMs(d) + n * 86400000)
export const diffDays = (from: string, to: string) => Math.round((toMs(to) - toMs(from)) / 86400000)

function zoned(timezone: string, now: Date) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(now).map((x) => [x.type, x.value]),
  )
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` }
}
export const todayIn = (timezone: string, now = new Date()) => zoned(timezone, now).date
export const timeIn = (timezone: string, now = new Date()) => zoned(timezone, now).time

export const browserTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

/** 1 on the start date. Below 1 before the challenge, above 365 after it. */
export const dayNumber = (start: string, date: string) => diffDays(start, date) + 1

/** Monday of the date's week. */
export const weekStart = (d: string) => addDays(d, -((new Date(toMs(d)).getUTCDay() + 6) % 7))
export const monthStart = (d: string) => d.slice(0, 8) + '01'
export const prevMonthStart = (d: string) => monthStart(addDays(monthStart(d), -1))

export const fmt = (d: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) =>
  new Intl.DateTimeFormat('en-GB', { ...opts, timeZone: 'UTC' }).format(toMs(d))
export const fmtLong = (d: string) => fmt(d, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
export const fmtMonth = (d: string) => fmt(d, { month: 'short', year: '2-digit' })

export const pad3 = (n: number) => String(n).padStart(3, '0')
