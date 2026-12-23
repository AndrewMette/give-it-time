import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { WeightUnit } from '../units'

export const DB_NAME = 'give-it-time'
export const DB_VERSION = 4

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

/** Nutrition for one serving of a food. */
export interface Nutrients {
  calories: number
  /** Grams of protein. */
  proteinG: number
  /** Grams of dietary fiber. */
  fiberG: number
}

/** A single food with fixed nutrition per serving, e.g. "2% milk: 1 cup = 122 cal, 8.1 g protein, 0 g fiber". */
export interface BasicFood extends Nutrients {
  id: string
  kind: 'basic'
  name: string
  /** Size of one serving, in `servingUnit`s (e.g. 2 for "2 tbsp"). */
  servingAmount: number
  /** e.g. "cup" or "tbsp". Empty when the food itself is the unit, e.g. "1 Banana". */
  servingUnit: string
}

export interface Ingredient {
  foodId: string
  /** How much of the ingredient, in its serving unit (or in servings, for a recipe). */
  amount: number
}

/** A food made of other foods. Its nutrition is always calculated from its ingredients. */
export interface RecipeFood {
  id: string
  kind: 'recipe'
  name: string
  /** How many servings the whole recipe makes. */
  servings: number
  ingredients: Ingredient[]
}

export type Food = BasicFood | RecipeFood

export interface GiveItTimeDB extends DBSchema {
  weightEntries: {
    key: string
    value: WeightEntry
    indexes: { byDate: IsoDate }
  }
  foods: {
    key: string
    value: Food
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
    async upgrade(db, oldVersion, _newVersion, transaction) {
      if (oldVersion < 1) {
        const weights = db.createObjectStore('weightEntries', { keyPath: 'id' })
        weights.createIndex('byDate', 'date')
      }
      if (oldVersion < 2) {
        db.createObjectStore('settings')
      }
      if (oldVersion < 3) {
        db.createObjectStore('foods', { keyPath: 'id' })
      }
      if (oldVersion < 4) {
        // Protein and fiber were added to basic foods; foods saved before then start at 0.
        let cursor = await transaction.objectStore('foods').openCursor()
        while (cursor) {
          const food = cursor.value
          if (food.kind === 'basic') {
            await cursor.update({ ...food, proteinG: food.proteinG ?? 0, fiberG: food.fiberG ?? 0 })
          }
          cursor = await cursor.continue()
        }
      }
    },
  })
  return dbPromise
}

/** Permanently erases every record in every store (weights, foods, settings, …) in one transaction. */
export async function deleteAllData(): Promise<void> {
  const db = await getDb()
  const storeNames = Array.from(db.objectStoreNames)
  const transaction = db.transaction(storeNames, 'readwrite')
  await Promise.all([...storeNames.map((name) => transaction.objectStore(name).clear()), transaction.done])
}

/** Closes and forgets the cached connection. Intended for tests. */
export async function closeDb(): Promise<void> {
  if (dbPromise) {
    ;(await dbPromise).close()
    dbPromise = undefined
  }
}
