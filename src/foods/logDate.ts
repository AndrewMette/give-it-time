import { useSearchParams } from 'react-router'
import { isIsoDate, todayIso } from '../dates'
import type { IsoDate } from '../db/db'

/** The Calories page for a day; today has no `?date`, so the plain URL always means today. */
export function caloriesPath(date: IsoDate): string {
  return date === todayIso() ? '/' : `/?date=${date}`
}

/** The Log food page for a day. */
export function logFoodPath(date: IsoDate): string {
  return date === todayIso() ? '/log-food' : `/log-food?date=${date}`
}

/**
 * The day being logged, from the `?date` search param. Defaults to today, and falls back to today
 * for anything that isn't a past or present date, since food can't be logged ahead of time.
 */
export function useLogDate(): { date: IsoDate; isToday: boolean } {
  const [searchParams] = useSearchParams()
  const today = todayIso()
  const requested = searchParams.get('date')
  const date = requested && isIsoDate(requested) && requested <= today ? requested : today
  return { date, isToday: date === today }
}
