/**
 * Local-calendar-day helpers.
 *
 * PHASE 3: day boundaries come from `profiles.home_timezone`, not the device, and every
 * written row stores both `local_date` and `tz_at_write`. Here we just use the device.
 */

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export { WEEKDAYS_SHORT, DAY_LETTERS }

/** Local midnight today. */
export function todayDate(): Date {
  const n = new Date()
  return new Date(n.getFullYear(), n.getMonth(), n.getDate())
}

export function toISO(d: Date): string {
  const m = `${d.getMonth() + 1}`.padStart(2, '0')
  const day = `${d.getDate()}`.padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

export function fromISO(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
}

export function addISO(s: string, n: number): string {
  return toISO(addDays(fromISO(s), n))
}

export function daysBetween(a: string, b: string): number {
  const ms = fromISO(b).getTime() - fromISO(a).getTime()
  return Math.round(ms / 86400000)
}

export function dowOf(iso: string): number {
  return fromISO(iso).getDay()
}

/** "Sunday, 26 July" */
export function formatLongDate(d: Date): string {
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`
}

/** "Aug 21" */
export function formatShort(iso: string): string {
  const d = fromISO(iso)
  return `${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}`
}

/** "Jun 4, 2026" */
export function formatMedium(iso: string): string {
  const d = fromISO(iso)
  return `${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`
}

export function monthLabel(iso: string): string {
  return MONTHS_SHORT[fromISO(iso).getMonth()]
}

/** "6:30 am" from "06:30" */
export function formatTime(t?: string): string | null {
  if (!t) return null
  const [h, m] = t.split(':').map(Number)
  const suffix = h >= 12 ? 'pm' : 'am'
  const hour = h % 12 === 0 ? 12 : h % 12
  return m === 0 ? `${hour} ${suffix}` : `${hour}:${`${m}`.padStart(2, '0')} ${suffix}`
}

/** "Mon Wed Fri" / "Daily" / "Weekends" */
export function formatSchedule(days: number[]): string {
  if (days.length === 7) return 'Daily'
  if (days.length === 5 && !days.includes(0) && !days.includes(6)) return 'Weekdays'
  if (days.length === 2 && days.includes(0) && days.includes(6)) return 'Weekends'
  return days
    .slice()
    .sort((a, b) => a - b)
    .map((d) => WEEKDAYS_SHORT[d])
    .join(' ')
}

/** Most recent occurrence of month/day on or before today. */
export function lastOccurrence(month: number, day: number): string {
  const t = todayDate()
  const thisYear = new Date(t.getFullYear(), month - 1, day)
  if (thisYear.getTime() <= t.getTime()) return toISO(thisYear)
  return toISO(new Date(t.getFullYear() - 1, month - 1, day))
}

// --- Calendar months (budget) -------------------------------------------------

/** 'YYYY-MM' from a 'YYYY-MM-DD'. */
export function monthKeyOf(iso: string): string {
  return iso.slice(0, 7)
}

export function daysInMonth(key: string): number {
  const [y, m] = key.split('-').map(Number)
  return new Date(y, m, 0).getDate()
}

export function addMonths(key: string, n: number): string {
  const [y, m] = key.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1)
  return `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}`
}

/** A day inside a month, clamped so a 31st bill still lands in February. */
export function dayInMonth(key: string, day: number): string {
  return `${key}-${`${Math.min(day, daysInMonth(key))}`.padStart(2, '0')}`
}

/** "July 2026" */
export function monthTitle(key: string): string {
  const [y, m] = key.split('-').map(Number)
  return `${MONTHS[m - 1]} ${y}`
}

/** "July" */
export function monthName(key: string): string {
  return MONTHS[Number(key.split('-')[1]) - 1]
}

/** 1 → "1st", 22 → "22nd" */
export function ordinal(n: number): string {
  const rem100 = n % 100
  if (rem100 >= 11 && rem100 <= 13) return `${n}th`
  switch (n % 10) {
    case 1: return `${n}st`
    case 2: return `${n}nd`
    case 3: return `${n}rd`
    default: return `${n}th`
  }
}

export type DayPart = 'morning' | 'afternoon' | 'evening'

export function dayPart(time?: string): DayPart {
  if (!time) return 'morning'
  const h = Number(time.split(':')[0])
  if (h < 12) return 'morning'
  if (h < 17) return 'afternoon'
  return 'evening'
}
