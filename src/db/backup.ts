import type { StoreNames } from 'idb'
import { isIsoDate } from '../dates'
import { DB_VERSION, getDb, type GiveItTimeDB } from './db'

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
const hasId = (value: Record<string, unknown>) => typeof value.id === 'string' && value.id !== ''
const hasDate = (value: Record<string, unknown>) => typeof value.date === 'string' && isIsoDate(value.date)

/**
 * A light check of each store's records: enough that the app's lists, indexes and single-record lookups
 * work, without re-validating every field a form would.
 */
const validators: Record<(typeof backupStores)[number], (record: BackupRecord) => boolean> = {
  weightEntries: ({ value }) => isObject(value) && hasId(value) && hasDate(value) && typeof value.weightKg === 'number' && value.weightKg > 0,
  foods: ({ value }) => isObject(value) && hasId(value) && typeof value.name === 'string' && (value.kind === 'basic' || value.kind === 'recipe'),
  foodLog: ({ value }) => isObject(value) && hasId(value) && hasDate(value) && typeof value.calories === 'number',
  exerciseLog: ({ value }) => isObject(value) && hasId(value) && hasDate(value) && typeof value.caloriesBurned === 'number',
  profile: ({ key, value }) => typeof key === 'string' && isObject(value) && typeof value.heightCm === 'number' && hasBirthDate(value),
  settings: ({ key, value }) => typeof key === 'string' && isObject(value),
}

function hasBirthDate(value: Record<string, unknown>) {
  return typeof value.birthDate === 'string' && isIsoDate(value.birthDate)
}

/**
 * Brings records from an older `dbVersion` up to the current shape, like `upgrade` in db.ts does for
 * stored data. Backups started at version 8, so there's nothing to do yet. When DB_VERSION is bumped
 * with a change to existing records, add the same change here for older backups.
 */
function migrate(backup: Backup): Backup {
  return backup
}

/** Parses and checks a backup file's text. Throws a BackupError with a message for the user if it can't be imported. */
export function parseBackup(text: string): Backup {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new BackupError('This file isn’t a Give It Time backup.')
  }
  if (!isObject(data) || data.format !== BACKUP_FORMAT || !isObject(data.stores) || typeof data.exportedAt !== 'string') {
    throw new BackupError('This file isn’t a Give It Time backup.')
  }
  if (typeof data.dbVersion !== 'number' || !Number.isInteger(data.dbVersion) || data.dbVersion < 1) {
    throw new BackupError('This backup is damaged and can’t be imported.')
  }
  if (data.dbVersion > DB_VERSION) {
    throw new BackupError('This backup is from a newer version of the app. Update the app, then try again.')
  }
  const stores = data.stores
  if (Object.keys(stores).some((name) => !(backupStores as readonly string[]).includes(name))) {
    throw new BackupError('This backup is damaged and can’t be imported.')
  }
  const checked = Object.fromEntries(
    backupStores.map((name) => {
      const records = stores[name] ?? []
      const valid =
        Array.isArray(records) &&
        records.every((record: unknown) => isObject(record) && 'key' in record && validators[name](record as unknown as BackupRecord))
      if (!valid) throw new BackupError('This backup is damaged and can’t be imported.')
      return [name, records as BackupRecord[]]
    }),
  ) as Backup['stores']
  return migrate({ format: BACKUP_FORMAT, dbVersion: data.dbVersion, exportedAt: data.exportedAt, stores: checked })
}

/** How many records of each kind a backup holds, for confirming an import. */
export function summarizeBackup(backup: Backup): Record<(typeof backupStores)[number], number> {
  return Object.fromEntries(backupStores.map((name) => [name, backup.stores[name].length])) as Record<(typeof backupStores)[number], number>
}

/** Replaces everything stored with a parsed backup's records, in one transaction: if anything fails, nothing changes. */
export async function importBackup(backup: Backup): Promise<void> {
  const db = await getDb()
  const transaction = db.transaction(backupStores, 'readwrite')
  const writes = backupStores.flatMap((name) => {
    const store = transaction.objectStore(name)
    // Stores keyed by a field of the value (`id`) take the value alone; the rest take the key alongside.
    const inline = store.keyPath !== null
    return [
      store.clear(),
      ...backup.stores[name].map(({ key, value }) => (inline ? store.put(value as never) : store.put(value as never, key as string))),
    ]
  })
  await Promise.all([...writes, transaction.done])
}
