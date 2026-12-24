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
