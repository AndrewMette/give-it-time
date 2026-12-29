import { macroDefinitions } from '../foods/macros'
import { getDb, type IsoDate, type Macro } from './db'

export interface DailyNetCalories {
  date: IsoDate
  eaten: number
  burned: number
  /** Eaten minus burned, each rounded first, as the Calories page shows it. */
  net: number
}

/**
 * Net calories for each day with food logged, oldest first. Days with only exercise are left out:
 * with nothing eaten logged, the day most likely just wasn't tracked.
 */
export async function listDailyNetCalories(): Promise<DailyNetCalories[]> {
  const db = await getDb()
  const [foods, exercises] = await Promise.all([db.getAll('foodLog'), db.getAll('exerciseLog')])
  const eaten = new Map<IsoDate, number>()
  for (const entry of foods) eaten.set(entry.date, (eaten.get(entry.date) ?? 0) + entry.calories)
  const burned = new Map<IsoDate, number>()
  for (const entry of exercises) burned.set(entry.date, (burned.get(entry.date) ?? 0) + entry.caloriesBurned)
  return [...eaten.keys()].sort().map((date) => {
    const dayEaten = Math.round(eaten.get(date) ?? 0)
    const dayBurned = Math.round(burned.get(date) ?? 0)
    return { date, eaten: dayEaten, burned: dayBurned, net: dayEaten - dayBurned }
  })
}

export interface DailyExercise {
  date: IsoDate
  burned: number
}

/** Calories burned by logged exercise for each day with any, oldest first, whether or not food was logged. */
export async function listDailyExercise(): Promise<DailyExercise[]> {
  const db = await getDb()
  const burned = new Map<IsoDate, number>()
  for (const entry of await db.getAll('exerciseLog')) burned.set(entry.date, (burned.get(entry.date) ?? 0) + entry.caloriesBurned)
  return [...burned.keys()].sort().map((date) => ({ date, burned: Math.round(burned.get(date) ?? 0) }))
}

export type DailyMacros = { date: IsoDate } & Record<Macro, number>

/** Grams of each macro eaten on each day with food logged, oldest first. */
export async function listDailyMacros(): Promise<DailyMacros[]> {
  const db = await getDb()
  const days = new Map<IsoDate, DailyMacros>()
  for (const entry of await db.getAll('foodLog')) {
    const day = days.get(entry.date) ?? { date: entry.date, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 }
    for (const { key } of macroDefinitions) day[key] += entry[key]
    days.set(entry.date, day)
  }
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date))
}
