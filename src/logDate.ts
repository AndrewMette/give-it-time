import { createContext, useContext, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { addDays, isIsoDate, todayIso } from './dates'
import type { FoodLogEntry, IsoDate } from './db/db'

/** A dated page's URL for a day; today has no `?date`, so the plain URL always means today. */
export function datedPath(path: string, date: IsoDate): string {
  return date === todayIso() ? path : `${path}?date=${date}`
}

/** Log food's URL for editing an entry (`?entry=`), on the entry's day. */
export function editFoodPath(entry: FoodLogEntry): string {
  const path = datedPath('/log-food', entry.date)
  return `${path}${path.includes('?') ? '&' : '?'}entry=${encodeURIComponent(entry.id)}`
}

/**
 * Today's date, re-rendering when it changes: at midnight, and when the app comes back to the
 * foreground (a sleeping phone doesn't run timers, so the midnight one may never fire).
 */
export function useToday(): IsoDate {
  const today = todayIso()
  const [, setRendered] = useState(today)
  useEffect(() => {
    const update = () => setRendered(todayIso())
    const [year, month, day] = addDays(today, 1).split('-').map(Number)
    const timer = setTimeout(update, new Date(year, month - 1, day).getTime() - Date.now())
    document.addEventListener('visibilitychange', update)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [today])
  return today
}

/** The day the current page was opened on; see `OpenedOnProvider`. */
export const OpenedOnContext = createContext<IsoDate | undefined>(undefined)

/**
 * The day being logged, from the `?date` search param. Defaults to the day the page was opened on
 * (today, unless it was left open past midnight), and falls back to that for anything that isn't a
 * past or present date, since nothing can be logged ahead of time.
 */
export function useLogDate(): { date: IsoDate; isToday: boolean } {
  const [searchParams] = useSearchParams()
  const today = useToday()
  const openedOn = useContext(OpenedOnContext) ?? today
  const requested = searchParams.get('date')
  const date = requested && isIsoDate(requested) && requested <= today ? requested : openedOn
  return { date, isToday: date === today }
}
