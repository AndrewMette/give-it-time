import { IDBFactory } from 'fake-indexeddb'
import { closeDb } from '../db/db'

/** Gives the next test an empty IndexedDB. Use as `beforeEach(resetDb)`. */
export async function resetDb(): Promise<void> {
  await closeDb()
  globalThis.indexedDB = new IDBFactory()
}
