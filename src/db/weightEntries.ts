import { getDb, type IsoDate, type WeightEntry } from './db'

/** Saves the weight for a date, replacing any weight already recorded for that date. */
export async function saveWeightEntry(entry: Omit<WeightEntry, 'id'>): Promise<WeightEntry> {
  const saved: WeightEntry = { ...entry, id: entry.date }
  const db = await getDb()
  await db.put('weightEntries', saved)
  return saved
}

export async function hasWeightEntries(): Promise<boolean> {
  const db = await getDb()
  return (await db.count('weightEntries')) > 0
}

export async function deleteWeightEntry(id: string): Promise<void> {
  const db = await getDb()
  await db.delete('weightEntries', id)
}

/** Returns entries sorted oldest to newest, optionally limited to an inclusive date range. */
export async function listWeightEntries(from?: IsoDate, to?: IsoDate): Promise<WeightEntry[]> {
  const db = await getDb()
  const range =
    from && to ? IDBKeyRange.bound(from, to) : from ? IDBKeyRange.lowerBound(from) : to ? IDBKeyRange.upperBound(to) : undefined
  return db.getAllFromIndex('weightEntries', 'byDate', range)
}

/** Returns all entries, most recent date first. */
export async function listWeightEntriesNewestFirst(): Promise<WeightEntry[]> {
  return (await listWeightEntries()).reverse()
}
