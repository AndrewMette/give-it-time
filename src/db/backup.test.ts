import { resetDb } from '../test/resetDb'
import { backupStores, exportBackup, importBackup, parseBackup, summarizeBackup, type Backup } from './backup'
import { DB_VERSION, getDb } from './db'
import { listExerciseLogEntries, saveExerciseLogEntry } from './exerciseLog'
import { listFoodLogEntries, saveFoodLogEntry } from './foodLog'
import { listFoods, saveFood } from './foods'
import { loadProfile, saveProfile } from './profile'
import { defaultSettings, loadSettings, saveSettings } from './settings'
import { listWeightEntries, saveWeightEntry } from './weightEntries'

beforeEach(resetDb)

async function seed() {
  await saveWeightEntry({ date: '2026-12-20', weightKg: 82 })
  await saveFood({ id: 'oil', kind: 'basic', name: 'Oil', servingAmount: 1, servingUnit: 'tbsp', calories: 120, proteinG: 0, carbsG: 0, fatG: 14, fiberG: 0 })
  await saveFoodLogEntry({ id: 'f1', date: '2026-12-20', name: 'Latte', loggedAt: 1, calories: 190, proteinG: 12, carbsG: 0, fatG: 0, fiberG: 0 })
  await saveExerciseLogEntry({ id: 'e1', date: '2026-12-20', activity: 'other', label: 'Tennis', minutes: 0, caloriesBurned: 410, loggedAt: 1 })
  await saveProfile({ heightCm: 180, birthDate: '1990-05-14', sex: 'male' })
  await saveSettings({ ...defaultSettings, weightUnit: 'kg' })
}

describe('backups', () => {
  it('cover every store in the database', async () => {
    const db = await getDb()
    expect([...backupStores].sort()).toEqual(Array.from(db.objectStoreNames).sort())
  })

  it('export everything, and importing replaces what is there with it', async () => {
    await seed()
    const backup = parseBackup(JSON.stringify(await exportBackup(new Date('2026-12-28T15:00:00Z'))))
    expect(backup).toMatchObject({ format: 'give-it-time-backup', dbVersion: DB_VERSION, exportedAt: '2026-12-28T15:00:00.000Z' })
    expect(summarizeBackup(backup)).toEqual({ weightEntries: 1, foods: 1, foodLog: 1, exerciseLog: 1, profile: 1, settings: 1 })

    // Different data on the device now: all of it goes, replaced by the backup's.
    await resetDb()
    await saveWeightEntry({ date: '2026-12-27', weightKg: 90 })
    await saveFoodLogEntry({ id: 'f2', date: '2026-12-27', name: 'Toast', loggedAt: 1, calories: 80, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 })
    await importBackup(backup)

    expect((await listWeightEntries()).map((entry) => entry.date)).toEqual(['2026-12-20'])
    expect((await listFoods()).map((food) => food.name)).toEqual(['Oil'])
    expect(await listFoodLogEntries('2026-12-27')).toEqual([])
    expect((await listFoodLogEntries('2026-12-20')).map((entry) => entry.name)).toEqual(['Latte'])
    expect((await listExerciseLogEntries('2026-12-20')).map((entry) => entry.label)).toEqual(['Tennis'])
    expect(await loadProfile()).toEqual({ heightCm: 180, birthDate: '1990-05-14', sex: 'male' })
    expect((await loadSettings()).weightUnit).toBe('kg')
  })

  it('import an empty backup as no data at all', async () => {
    const empty = parseBackup(JSON.stringify(await exportBackup()))
    await seed()
    await importBackup(empty)
    expect(await listWeightEntries()).toEqual([])
    expect(await loadProfile()).toBeUndefined()
    expect(await loadSettings()).toEqual(defaultSettings)
  })
})

describe('parseBackup', () => {
  const valid = (): Backup => ({
    format: 'give-it-time-backup',
    dbVersion: DB_VERSION,
    exportedAt: '2026-12-28T15:00:00.000Z',
    stores: { weightEntries: [], foods: [], foodLog: [], exerciseLog: [], profile: [], settings: [] },
  })

  it('treats a missing store as empty', () => {
    const { foods: _, ...stores } = valid().stores
    expect(parseBackup(JSON.stringify({ ...valid(), stores })).stores.foods).toEqual([])
  })

  it.each([
    ['not JSON', '{nope', 'This file isn’t a Give It Time backup.'],
    ['some other JSON', JSON.stringify({ hello: 'world' }), 'This file isn’t a Give It Time backup.'],
    ['from a newer app', JSON.stringify({ ...valid(), dbVersion: DB_VERSION + 1 }), 'This backup is from a newer version of the app. Update the app, then try again.'],
    ['with an unknown store', JSON.stringify({ ...valid(), stores: { ...valid().stores, other: [] } }), 'This backup is damaged and can’t be imported.'],
    [
      'with a weight missing its date',
      JSON.stringify({ ...valid(), stores: { ...valid().stores, weightEntries: [{ key: 'a', value: { id: 'a', weightKg: 80 } }] } }),
      'This backup is damaged and can’t be imported.',
    ],
    [
      'with a profile missing its key',
      JSON.stringify({ ...valid(), stores: { ...valid().stores, profile: [{ value: { heightCm: 180, birthDate: '1990-05-14', sex: 'male' } }] } }),
      'This backup is damaged and can’t be imported.',
    ],
  ])('rejects a file %s', (_, text, message) => {
    expect(() => parseBackup(text)).toThrow(message)
  })
})
