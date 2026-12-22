import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { WeightUnit } from '../units'

export const DB_NAME = 'give-it-time'
export const DB_VERSION = 2

/** An ISO calendar date, e.g. "2026-12-22". */
export type IsoDate = string

/** One weight per calendar date; saving another weight for the same date replaces it. */
export interface WeightEntry {
  /** Always equal to `date`, which makes the date the entry's unique key. */
  id: string
  date: IsoDate
  /** Always stored in kilograms; convert with `fromKg`/`toKg` using the user's weight unit. */
  weightKg: number
}

export interface Settings {
  weightUnit: WeightUnit
}

export interface GiveItTimeDB extends DBSchema {
  weightEntries: {
    key: string
    value: WeightEntry
    indexes: { byDate: IsoDate }
  }
  /** Holds a single record under SETTINGS_KEY. */
  settings: {
    key: string
    value: Settings
  }
}

let dbPromise: Promise<IDBPDatabase<GiveItTimeDB>> | undefined

/**
 * Opens (and upgrades, if needed) the app's IndexedDB database.
 * To change the schema, bump DB_VERSION and add a new `if (oldVersion < N)` block —
 * never edit an existing block, since users' devices have already run it.
 */
export function getDb(): Promise<IDBPDatabase<GiveItTimeDB>> {
  dbPromise ??= openDB<GiveItTimeDB>(DB_NAME, DB_VERSION, {
    upgrade(db, oldVersion) {
      if (oldVersion < 1) {
        const weights = db.createObjectStore('weightEntries', { keyPath: 'id' })
        weights.createIndex('byDate', 'date')
      }
      if (oldVersion < 2) {
        db.createObjectStore('settings')
      }
    },
  })
  return dbPromise
}

/** Closes and forgets the cached connection. Intended for tests. */
export async function closeDb(): Promise<void> {
  if (dbPromise) {
    ;(await dbPromise).close()
    dbPromise = undefined
  }
}
