import { getDb, type ExerciseLogEntry, type IsoDate } from './db'

export async function saveExerciseLogEntry(entry: ExerciseLogEntry): Promise<void> {
  const db = await getDb()
  await db.put('exerciseLog', entry)
}

export async function deleteExerciseLogEntry(id: string): Promise<void> {
  const db = await getDb()
  await db.delete('exerciseLog', id)
}

/** Returns the entries for one day, in the order they were logged. */
export async function listExerciseLogEntries(date: IsoDate): Promise<ExerciseLogEntry[]> {
  const db = await getDb()
  const entries = await db.getAllFromIndex('exerciseLog', 'byDate', date)
  return entries.sort((a, b) => a.loggedAt - b.loggedAt)
}

/** The most recently logged exercise on any day, to start the form on that activity again. */
export async function latestExerciseLogEntry(): Promise<ExerciseLogEntry | undefined> {
  const db = await getDb()
  let latest: ExerciseLogEntry | undefined
  for (const entry of await db.getAll('exerciseLog')) {
    if (!latest || entry.loggedAt > latest.loggedAt) latest = entry
  }
  return latest
}

/** The weight carried on the most recently logged exercise that had one, to suggest it again. */
export async function latestAddedWeightKg(): Promise<number | undefined> {
  const db = await getDb()
  let latest: ExerciseLogEntry | undefined
  for (const entry of await db.getAll('exerciseLog')) {
    if (entry.addedWeightKg !== undefined && (!latest || entry.loggedAt > latest.loggedAt)) latest = entry
  }
  return latest?.addedWeightKg
}
