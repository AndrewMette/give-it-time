import { getDb, type IsoDate, type WeightEntry } from './db'

export async function saveWeightEntry(entry: WeightEntry): Promise<void> {
  const db = await getDb()
  await db.put('weightEntries', entry)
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
