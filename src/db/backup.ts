import type { StoreNames } from 'idb'
import { MAX_AGE_YEARS, MAX_HEIGHT_CM, MIN_HEIGHT_CM } from '../components/profile/profileValues'
import { addDays, isIsoDate, todayIso } from '../dates'
import { activities } from '../exercises/activities'
import { macroDefinitions } from '../foods/macros'
import { amountInFoodUnits, nutrientKeys } from '../foods/nutrition'
import type { UnitSystem } from '../units'
import { DB_VERSION, getDb, type Food, type GiveItTimeDB, type IsoDate, type Settings, type Sex, type PatternChart, type PatternLine, type PatternRange } from './db'
import { PROFILE_KEY } from './profile'
import { SETTINGS_KEY } from './settings'

type StoreName = StoreNames<GiveItTimeDB>

/** Every store, in the order they're listed in a backup. A new store must be added here (and to `validators`). */
export const backupStores = ['weightEntries', 'foods', 'foodLog', 'exerciseLog', 'profile', 'settings'] as const satisfies readonly StoreName[]

const BACKUP_FORMAT = 'give-it-time-backup'

/** A stored record with its key, so stores keyed outside the value (profile, settings) round-trip too. */
export interface BackupRecord {
  key: IDBValidKey
  value: unknown
}

/** Everything the app stores, as written to a backup file. */
export interface Backup {
  format: typeof BACKUP_FORMAT
  /** The `DB_VERSION` whose shape the records have. */
  dbVersion: number
  /** When the backup was made, as an ISO timestamp. */
  exportedAt: string
  stores: Record<(typeof backupStores)[number], BackupRecord[]>
}

/** A backup that can't be imported, with a message to show the user. */
export class BackupError extends Error {}

const damaged = () => new BackupError('This backup is damaged and can’t be imported.')

/** The `DB_VERSION` when export was added; no backup can be older. */
const FIRST_BACKUP_VERSION = 8

/** Reads every record from every store. */
export async function exportBackup(now = new Date()): Promise<Backup> {
  const db = await getDb()
  const transaction = db.transaction(backupStores, 'readonly')
  const entries = await Promise.all(
    backupStores.map(async (name) => {
      const store = transaction.objectStore(name)
      const [keys, values] = await Promise.all([store.getAllKeys(), store.getAll()])
      return [name, keys.map((key, index) => ({ key, value: values[index] }))] as const
    }),
  )
  await transaction.done
  return { format: BACKUP_FORMAT, dbVersion: DB_VERSION, exportedAt: now.toISOString(), stores: Object.fromEntries(entries) as Backup['stores'] }
}

/** A backup's JSON file name, e.g. "give-it-time-backup-2026-12-28.json". */
export function backupFileName(date: string): string {
  return `${BACKUP_FORMAT}-${date}.json`
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const isPositive = (value: unknown) => isNumber(value) && value > 0
const isNonNegative = (value: unknown) => isNumber(value) && value >= 0
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== ''
const isDate = (value: unknown): value is IsoDate => typeof value === 'string' && isIsoDate(value)
/** An optional field: absent, or passing `check`. */
const optional = (value: unknown, check: (value: unknown) => boolean) => value === undefined || check(value)
const hasNutrients = (value: Record<string, unknown>) => nutrientKeys.every((key) => isNonNegative(value[key]))

// Every allowed value of the stored string unions, as records so the compiler flags a value added to the type but not here.
const unitSystems: Record<UnitSystem, true> = { imperial: true, metric: true }
const patternCharts: Record<PatternChart, true> = { weightAndCalories: true, macros: true }
const patternLines: Record<PatternLine, true> = { weight: true, netCalories: true, proteinG: true, carbsG: true, fatG: true, fiberG: true }
const patternRanges: Record<PatternRange, true> = { '1m': true, '3m': true, '6m': true, '1y': true }
const sexes: Record<Sex, true> = { female: true, male: true }
const macros = new Set<unknown>(macroDefinitions.map(({ key }) => key))
const oneOf = (allowed: Record<string, true>) => (value: unknown) => typeof value === 'string' && Object.hasOwn(allowed, value)

/** The checks each setting must pass. A setting that fails (or isn't known) is dropped, so it takes its default. */
const settingChecks: Record<keyof Settings, (value: unknown) => boolean> = {
  unitSystem: oneOf(unitSystems),
  untrackedMacros: (value) => Array.isArray(value) && value.every((macro) => macros.has(macro)),
  showAddedWeight: (value) => typeof value === 'boolean',
  patternChart: oneOf(patternCharts),
  hiddenPatternLines: (value) => Array.isArray(value) && value.every(oneOf(patternLines)),
  patternRange: oneOf(patternRanges),
  lastBackupAt: (value) => value === null || isPositive(value),
}

function isBasicFood(value: Record<string, unknown>) {
  return isPositive(value.servingAmount) && typeof value.servingUnit === 'string' && hasNutrients(value)
}

function isRecipe(value: Record<string, unknown>) {
  return (
    isPositive(value.servings) &&
    Array.isArray(value.ingredients) &&
    value.ingredients.every(
      (ingredient: unknown) =>
        isObject(ingredient) &&
        isText(ingredient.foodId) &&
        isPositive(ingredient.amount) &&
        // Backups from before units were recorded have none; `migrate` adds them.
        optional(ingredient.unit, (unit) => typeof unit === 'string'),
    )
  )
}

function isExercise(value: Record<string, unknown>) {
  const activity = activities.find(({ id }) => id === value.activity)
  if (!activity) return false
  // Minutes are needed to calculate calories; only "other" may have none.
  const custom = activity.kind === 'custom'
  if (custom ? !isText(value.label) || !isNonNegative(value.minutes) : !isPositive(value.minutes)) return false
  return (
    isNonNegative(value.caloriesBurned) &&
    isNumber(value.loggedAt) &&
    optional(value.variant, (variant) => typeof variant === 'string') &&
    optional(value.distanceKm, isPositive) &&
    optional(value.addedWeightKg, isPositive) &&
    optional(value.elevationGainM, isNonNegative) &&
    optional(value.climbingCalories, isNonNegative) &&
    optional(value.met, isPositive) &&
    optional(value.compendiumCode, (code) => typeof code === 'string') &&
    optional(value.weightKg, isPositive)
  )
}

function isProfile(value: Record<string, unknown>) {
  const today = todayIso()
  return (
    isNumber(value.heightCm) &&
    value.heightCm >= MIN_HEIGHT_CM &&
    value.heightCm <= MAX_HEIGHT_CM &&
    isDate(value.birthDate) &&
    value.birthDate <= today &&
    value.birthDate >= addDays(today, -Math.round(MAX_AGE_YEARS * 365.25)) &&
    oneOf(sexes)(value.sex)
  )
}

/**
 * Checks each store's records field by field, with the same limits the forms use, so nothing imported can
 * break a page or show up as NaN. Returns the record to import, or undefined if it's damaged.
 */
const validators: Record<(typeof backupStores)[number], (record: BackupRecord) => BackupRecord | undefined> = {
  weightEntries: (record) => {
    const { value } = record
    // The id is the date, which keeps one weight per day.
    return isObject(value) && isDate(value.date) && value.id === value.date && isPositive(value.weightKg) ? record : undefined
  },
  foods: (record) => {
    const { value } = record
    if (!isObject(value) || !isText(value.id) || !isText(value.name)) return undefined
    return (value.kind === 'basic' && isBasicFood(value)) || (value.kind === 'recipe' && isRecipe(value)) ? record : undefined
  },
  foodLog: (record) => {
    const { value } = record
    const valid =
      isObject(value) &&
      isText(value.id) &&
      isDate(value.date) &&
      isText(value.name) &&
      hasNutrients(value) &&
      isNumber(value.loggedAt) &&
      optional(value.foodId, isText) &&
      optional(value.amount, isPositive) &&
      optional(value.unit, (unit) => typeof unit === 'string')
    return valid ? record : undefined
  },
  exerciseLog: (record) => {
    const { value } = record
    return isObject(value) && isText(value.id) && isDate(value.date) && isExercise(value) ? record : undefined
  },
  profile: (record) => (record.key === PROFILE_KEY && isObject(record.value) && isProfile(record.value) ? record : undefined),
  settings: ({ key, value }) => {
    if (key !== SETTINGS_KEY || !isObject(value)) return undefined
    const kept = Object.entries(settingChecks).filter(([name, check]) => name in value && check(value[name]))
    return { key, value: Object.fromEntries(kept.map(([name]) => [name, value[name]])) }
  },
}

/**
 * Whether every recipe's ingredients are foods in the backup (the app never lets a food used by a recipe be deleted),
 * in a unit that converts to the food's (the app asks for new amounts before saving a food whose unit doesn't).
 */
function ingredientsValid(foods: BackupRecord[]): boolean {
  const byId = new Map(foods.map(({ value }) => [(value as Food).id, value as Food]))
  return foods.every(({ value }) => {
    const food = value as Food
    return (
      food.kind === 'basic' ||
      food.ingredients.every((ingredient) => {
        const ingredientFood = byId.get(ingredient.foodId)
        return ingredientFood !== undefined && typeof ingredient.unit === 'string' && amountInFoodUnits(ingredient, ingredientFood) !== undefined
      })
    )
  })
}

/**
 * Brings records from an older `dbVersion` up to the current shape, like `upgrade` in db.ts does for
 * stored data. When DB_VERSION is bumped with a change to existing records, add the same change here for older backups.
 */
function migrate(backup: Backup): Backup {
  let { foods } = backup.stores
  if (backup.dbVersion < 9) {
    // Recipe ingredients now record their unit; ones saved before then are in their food's unit.
    const units = new Map(foods.map(({ value }) => {
      const food = value as Food
      return [food.id, food.kind === 'basic' ? food.servingUnit : 'servings']
    }))
    foods = foods.map((record) => {
      const food = record.value as Food
      if (food.kind === 'basic') return record
      return { ...record, value: { ...food, ingredients: food.ingredients.map((ingredient) => ({ ...ingredient, unit: units.get(ingredient.foodId) ?? '' })) } }
    })
  }
  return { ...backup, dbVersion: DB_VERSION, stores: { ...backup.stores, foods } }
}

/** Parses and checks a backup file's text. Throws a BackupError with a message for the user if it can't be imported. */
export function parseBackup(text: string): Backup {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new BackupError('This file isn’t a Give It Time backup.')
  }
  if (!isObject(data) || data.format !== BACKUP_FORMAT || !isObject(data.stores)) {
    throw new BackupError('This file isn’t a Give It Time backup.')
  }
  if (
    typeof data.exportedAt !== 'string' ||
    Number.isNaN(Date.parse(data.exportedAt)) ||
    typeof data.dbVersion !== 'number' ||
    !Number.isInteger(data.dbVersion) ||
    data.dbVersion < FIRST_BACKUP_VERSION
  ) {
    throw damaged()
  }
  if (data.dbVersion > DB_VERSION) {
    throw new BackupError('This backup is from a newer version of the app. Update the app, then try again.')
  }
  const stores = data.stores
  if (Object.keys(stores).some((name) => !(backupStores as readonly string[]).includes(name))) {
    throw damaged()
  }
  const checked = Object.fromEntries(
    backupStores.map((name) => {
      const records: unknown = stores[name] ?? []
      if (!Array.isArray(records)) throw damaged()
      return [
        name,
        records.map((record: unknown) => {
          const checked = isObject(record) && 'key' in record ? validators[name](record as unknown as BackupRecord) : undefined
          if (!checked) throw damaged()
          return checked
        }),
      ]
    }),
  ) as Backup['stores']
  const backup = migrate({ format: BACKUP_FORMAT, dbVersion: data.dbVersion, exportedAt: data.exportedAt, stores: checked })
  if (!ingredientsValid(backup.stores.foods)) throw damaged()
  return backup
}

/** How many records of each kind a backup holds, for confirming an import. */
export function summarizeBackup(backup: Backup): Record<(typeof backupStores)[number], number> {
  return Object.fromEntries(backupStores.map((name) => [name, backup.stores[name].length])) as Record<(typeof backupStores)[number], number>
}

/** Replaces everything stored with a parsed backup's records, in one transaction: if anything fails, nothing changes. */
export async function importBackup(backup: Backup): Promise<void> {
  // What's on the device is then exactly what the backup holds, so that backup counts as the latest one.
  const lastBackupAt = Date.parse(backup.exportedAt)
  const settings = backup.stores.settings.length > 0 ? backup.stores.settings : [{ key: SETTINGS_KEY, value: {} }]
  const stores = { ...backup.stores, settings: settings.map(({ key, value }) => ({ key, value: { ...(value as object), lastBackupAt } })) }
  const db = await getDb()
  const transaction = db.transaction(backupStores, 'readwrite')
  const writes = backupStores.flatMap((name) => {
    const store = transaction.objectStore(name)
    // Stores keyed by a field of the value (`id`) take the value alone; the rest take the key alongside.
    const inline = store.keyPath !== null
    return [
      store.clear(),
      ...stores[name].map(({ key, value }) => (inline ? store.put(value as never) : store.put(value as never, key as string))),
    ]
  })
  await Promise.all([...writes, transaction.done])
}
