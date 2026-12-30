import { getDb, type FoodLogEntry, type IsoDate } from './db'

export async function saveFoodLogEntry(entry: FoodLogEntry): Promise<void> {
  const db = await getDb()
  await db.put('foodLog', entry)
}

/** One entry, or undefined if there's no such entry (e.g. it was deleted). */
export async function getFoodLogEntry(id: string): Promise<FoodLogEntry | undefined> {
  const db = await getDb()
  return db.get('foodLog', id)
}

export async function deleteFoodLogEntry(id: string): Promise<void> {
  const db = await getDb()
  await db.delete('foodLog', id)
}

/** Returns the entries for one day, in the order they were logged. */
export async function listFoodLogEntries(date: IsoDate): Promise<FoodLogEntry[]> {
  const db = await getDb()
  const entries = await db.getAllFromIndex('foodLog', 'byDate', date)
  return entries.sort((a, b) => a.loggedAt - b.loggedAt)
}
