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
