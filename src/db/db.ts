import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { ActivityId } from '../exercises/activities'
import type { UnitSystem } from '../units'

export const DB_NAME = 'give-it-time'
export const DB_VERSION = 9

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

/** Sex, as used by calorie formulas (which only distinguish these two). Stored, so never rename one. */
export type Sex = 'female' | 'male'

/** Facts about the user that calorie and weight estimates need. Asked for at startup if missing. */
export interface Profile {
  /** Always stored in centimeters; entered and shown in feet and inches or centimeters, per the distance unit. */
  heightCm: number
  birthDate: IsoDate
  sex: Sex
}

export interface Settings {
  /** Units for every weight, distance, speed and height (see `weightUnitFor` and `distanceUnitFor`). */
  unitSystem: UnitSystem
  /**
   * Macros the user has turned off. Stored as the ones *not* tracked so that any macro added
   * in the future is tracked by default without migrating saved settings.
   */
  untrackedMacros: Macro[]
  /** Whether walking and jogging ask for weight carried (a weighted vest or pack). Off by default, as most people don't. */
  showAddedWeight: boolean
  /** The chart last shown on Patterns (the macro chart only shows while a macro is tracked). */
  patternChart: PatternChart
  /** Lines the user turned off on the Patterns charts (an untracked macro's line isn't offered at all). */
  hiddenPatternLines: PatternLine[]
  /** The time range last chosen on Patterns. */
  patternRange: PatternRange
  /**
   * When a backup was last exported from this device (or the one imported was made), in milliseconds since 1970;
   * null if never. Shown in Settings → Data.
   */
  lastBackupAt: number | null
}

/** A time range on the Patterns charts. Stored in settings, so never rename one. */
export type PatternRange = '1m' | '3m' | '6m' | '1y'

/** A chart on Patterns. Stored in settings, so never rename one. */
export type PatternChart = 'weightAndCalories' | 'macros'

/** A line on the Patterns charts: weight, net calories, or a macro. Stored in settings, so never rename one. */
export type PatternLine = 'weight' | 'netCalories' | Macro

/** Nutrition for one serving of a food. */
export interface Nutrients {
  calories: number
  /** Grams of protein. */
  proteinG: number
  /** Grams of carbohydrates. */
  carbsG: number
  /** Grams of fat. */
  fatG: number
  /** Grams of dietary fiber. */
  fiberG: number
}

/** The nutrients besides calories, which users can choose whether to track. */
export type Macro = Exclude<keyof Nutrients, 'calories'>

/** A single food with fixed nutrition per serving, e.g. "2% milk: 1 cup = 122 cal, 8.1 g protein, …". */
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
  /** How much of the ingredient, in `unit`. */
  amount: number
  /**
   * The unit the recipe measures it in: the food's serving unit when it was added ("" for the food itself), or
   * "servings" for a recipe. Kept when the food's unit changes to one it converts to (tbsp → tsp), so the recipe
   * still reads as written; nutrition converts it (see `amountInFoodUnits`).
   */
  unit: string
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

/**
 * Something the user ate. Its nutrients are the totals for the amount eaten, copied when it was logged,
 * so later edits to (or deletion of) the food don't change what was recorded.
 */
export interface FoodLogEntry extends Nutrients {
  id: string
  date: IsoDate
  name: string
  /** The saved food this came from; absent for a one-off item entered by hand. */
  foodId?: string
  /** How much was eaten, in `unit`s. Absent for a one-off item. */
  amount?: number
  /** e.g. "cup", "each" or "servings" (see `unitLabel`). Absent for a one-off item. */
  unit?: string
  /** Epoch milliseconds, used to list a day's entries in the order they were logged. */
  loggedAt: number
}

/**
 * An exercise the user did. The MET, weight and calories are copied when it's logged, so later changes
 * to weights or to the app's MET values don't change what was recorded.
 */
export interface ExerciseLogEntry {
  id: string
  date: IsoDate
  activity: ActivityId
  /** The activity-specific type (e.g. "powerLifting"), for activities that have them. */
  variant?: string
  /** The user's own name for an "other" exercise. */
  label?: string
  /** 0 when not given (only possible for "other"). */
  minutes: number
  /** For distance-based activities (walking, jogging, outdoor cycling), when given; used to work out speed. */
  distanceKm?: number
  /** Weight carried (e.g. a weighted vest) in kg, for walking and jogging, when given and more than 0. */
  addedWeightKg?: number
  /** Total elevation gain in meters for distance-based activities, when given. */
  elevationGainM?: number
  /** The part of `caloriesBurned` from climbing `elevationGainM` (see `climbingCalories`); present when it was given. */
  climbingCalories?: number
  /**
   * The MET used: the Compendium entry `compendiumCode`'s, or for an activity with `editableMet`, whatever the user
   * changed it to (the code still names the type it was suggested for). Absent for "other", whose calories the user enters.
   */
  met?: number
  /** Absent for "other", and on entries logged before codes were recorded. */
  compendiumCode?: string
  /** The weight used for the calculation: the most recent one on or before `date`. Absent for "other". */
  weightKg?: number
  /**
   * Calories burned by the exercise itself, beyond resting (see `exerciseCalories`) plus `climbingCalories`,
   * or as entered for "other".
   */
  caloriesBurned: number
  /** Epoch milliseconds, used to list a day's entries in the order they were logged. */
  loggedAt: number
}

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
  foodLog: {
    key: string
    value: FoodLogEntry
    indexes: { byDate: IsoDate }
  }
  exerciseLog: {
    key: string
    value: ExerciseLogEntry
    indexes: { byDate: IsoDate }
  }
  /** Holds a single record under PROFILE_KEY. */
  profile: {
    key: string
    value: Profile
  }
  /** Holds a single record under SETTINGS_KEY. */
  settings: {
    key: string
    value: Settings
  }
}

let dbPromise: Promise<IDBPDatabase<GiveItTimeDB>> | undefined
const blockedListeners = new Set<() => void>()

/**
 * Calls `listener` when opening the database is waiting on another tab or window that still has an older
 * version open. Returns a function that stops listening.
 */
export function onDbBlocked(listener: () => void): () => void {
  blockedListeners.add(listener)
  return () => blockedListeners.delete(listener)
}

/** A message for the user about a database error, e.g. from a failed save. */
export function dbErrorMessage(error: unknown): string {
  const name = error instanceof Error ? error.name : undefined
  if (name === 'VersionError') return 'Give It Time was updated in another tab or window. Reload the app to keep going.'
  if (name === 'QuotaExceededError') return 'This device is out of storage space.'
  return 'Something went wrong with the data stored on this device.'
}

/**
 * Opens (and upgrades, if needed) the app's IndexedDB database.
 * To change the schema, bump DB_VERSION and add a new `if (oldVersion < N)` block —
 * never edit an existing block, since users' devices have already run it.
 *
 * A failed open isn't kept, so the next call tries again. When a newer version of the app opens the database
 * in another tab, this connection closes so the upgrade isn't stuck waiting; later calls here then fail with
 * a VersionError (see `dbErrorMessage`) until the app is reloaded.
 */
export function getDb(): Promise<IDBPDatabase<GiveItTimeDB>> {
  if (dbPromise) return dbPromise
  const forget = () => {
    if (dbPromise === opening) dbPromise = undefined
  }
  const opening: Promise<IDBPDatabase<GiveItTimeDB>> = openDB<GiveItTimeDB>(DB_NAME, DB_VERSION, {
    blocked() {
      blockedListeners.forEach((listener) => listener())
    },
    blocking() {
      forget()
      void opening.then((db) => db.close())
    },
    terminated: forget,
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
      if (oldVersion < 5) {
        // Carbs and fat were added to basic foods; foods saved before then start at 0.
        let cursor = await transaction.objectStore('foods').openCursor()
        while (cursor) {
          const food = cursor.value
          if (food.kind === 'basic') {
            await cursor.update({ ...food, carbsG: food.carbsG ?? 0, fatG: food.fatG ?? 0 })
          }
          cursor = await cursor.continue()
        }
      }
      if (oldVersion < 6) {
        const foodLog = db.createObjectStore('foodLog', { keyPath: 'id' })
        foodLog.createIndex('byDate', 'date')
      }
      if (oldVersion < 7) {
        const exerciseLog = db.createObjectStore('exerciseLog', { keyPath: 'id' })
        exerciseLog.createIndex('byDate', 'date')
      }
      if (oldVersion < 8) {
        db.createObjectStore('profile')
      }
      if (oldVersion < 9 && db.objectStoreNames.contains('foods')) {
        // Recipe ingredients now record their unit; ones saved before then are in their food's unit.
        const store = transaction.objectStore('foods')
        const foods = await store.getAll()
        const units = new Map(foods.map((food) => [food.id, food.kind === 'basic' ? food.servingUnit : 'servings']))
        for (const food of foods) {
          if (food.kind === 'recipe') {
            await store.put({ ...food, ingredients: food.ingredients.map((ingredient) => ({ ...ingredient, unit: units.get(ingredient.foodId) ?? '' })) })
          }
        }
      }
    },
  })
  dbPromise = opening
  opening.catch(forget)
  return opening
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
