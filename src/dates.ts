import type { IsoDate } from './db/db'

/** Formats a Date as an IsoDate using the device's local timezone (not UTC, unlike toISOString). */
export function toIsoDate(date: Date): IsoDate {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** Today's date in the device's local timezone. */
export function todayIso(): IsoDate {
  return toIsoDate(new Date())
}

/** Whether a string is a real calendar date in IsoDate form, e.g. "2026-12-22" (but not "2026-02-30"). */
export function isIsoDate(value: string): value is IsoDate {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  return toIsoDate(new Date(year, month - 1, day)) === value
}

/** The date `days` days after `isoDate` (negative for earlier), counting calendar days in local time. */
export function addDays(isoDate: IsoDate, days: number): IsoDate {
  const [year, month, day] = isoDate.split('-').map(Number)
  return toIsoDate(new Date(year, month - 1, day + days))
}

const displayFormat = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})

/** Formats an IsoDate for display, e.g. "Tue, Dec 22, 2026" (exact format follows the device locale). */
export function formatIsoDate(isoDate: IsoDate): string {
  const [year, month, day] = isoDate.split('-').map(Number)
  // Build the date from local components; `new Date("2026-12-22")` would parse as UTC midnight
  // and show the previous day in timezones west of UTC.
  return displayFormat.format(new Date(year, month - 1, day))
}
