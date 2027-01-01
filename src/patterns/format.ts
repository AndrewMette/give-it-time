import type { IsoDate } from '../db/db'
import { fromKg, type WeightUnit } from '../units'

/** A Date at local midnight; `new Date('YYYY-MM-DD')` would be UTC midnight, a day early west of UTC. */
export function toLocalDate(isoDate: IsoDate): Date {
  const [year, month, day] = isoDate.split('-').map(Number)
  return new Date(year, month - 1, day)
}

// e.g. "03/23/26", short enough to keep a summary on one line on a phone.
const shortDateFormat = new Intl.DateTimeFormat(undefined, { month: '2-digit', day: '2-digit', year: '2-digit' })

/** e.g. "03/23/26" (the order follows the device locale). */
export function formatShortDate(isoDate: IsoDate): string {
  return shortDateFormat.format(toLocalDate(isoDate))
}

// e.g. "03/23", for a chart's summary, where the range (a year at most) makes the year clear.
const monthDayFormat = new Intl.DateTimeFormat(undefined, { month: '2-digit', day: '2-digit' })

/** e.g. "03/23" (the order follows the device locale). */
export function formatMonthDay(isoDate: IsoDate): string {
  return monthDayFormat.format(toLocalDate(isoDate))
}

/** e.g. "−4.2 lb" or "+1.0 kg". */
export function formatChange(changeKg: number, unit: WeightUnit): string {
  const rounded = Math.round(fromKg(changeKg, unit) * 10) / 10
  const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : '±'
  return `${sign}${Math.abs(rounded).toFixed(1)} ${unit}`
}
