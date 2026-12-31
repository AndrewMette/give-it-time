import { addDays } from '../dates'
import type { IsoDate } from '../db/db'

/** How far apart the x-axis dates are: a number of days, or months (on the 1st). */
export type TickStep = { days: number } | { months: number }

/** The 1st of the month `months` months after `isoDate`'s month (negative for earlier). */
function firstOfMonth(isoDate: IsoDate, months: number): IsoDate {
  const [year, month] = isoDate.split('-').map(Number)
  const total = year * 12 + (month - 1) + months
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}-01`
}

/**
 * The dates to label between `first` and `last` (inclusive), oldest first. Day steps count back from
 * `last`, so the latest day is always labeled; month steps fall on the 1st, counting back from the
 * latest 1st. If no step lands in the span, `last` is labeled alone.
 */
export function tickDates(first: IsoDate, last: IsoDate, step: TickStep): IsoDate[] {
  const ticks: IsoDate[] = []
  for (let i = 0; ; i++) {
    const date = 'days' in step ? addDays(last, -i * step.days) : firstOfMonth(last, -i * step.months)
    if (date < first) break
    ticks.unshift(date)
  }
  return ticks.length > 0 ? ticks : [last]
}
