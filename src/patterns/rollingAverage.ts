import { addDays } from '../dates'
import type { IsoDate } from '../db/db'

export interface DatedValue {
  date: IsoDate
  value: number
}

/**
 * For each calendar day from the first value to the last, the average of the values in the `windowDays`
 * days ending that day (days without a value aren't counted as 0). A day with no values in its window is left out.
 * `values` must be sorted by date with at most one per day.
 */
export function rollingAverage(values: DatedValue[], windowDays: number): DatedValue[] {
  const first = values.at(0)
  const last = values.at(-1)
  if (!first || !last) return []
  const byDate = new Map(values.map(({ date, value }) => [date, value]))
  const averages: DatedValue[] = []
  for (let date = first.date; date <= last.date; date = addDays(date, 1)) {
    let sum = 0
    let count = 0
    for (let back = 0; back < windowDays; back++) {
      const value = byDate.get(addDays(date, -back))
      if (value !== undefined) {
        sum += value
        count++
      }
    }
    if (count > 0) averages.push({ date, value: sum / count })
  }
  return averages
}
