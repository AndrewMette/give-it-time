import { resetDb } from '../test/resetDb'
import { backupStores, exportBackup, importBackup, parseBackup, summarizeBackup, type Backup, type BackupRecord } from './backup'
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
  await saveSettings({ ...defaultSettings, unitSystem: 'metric' })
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
    expect(await loadSettings()).toMatchObject({ unitSystem: 'metric', lastBackupAt: Date.parse('2026-12-28T15:00:00Z') })
  })

  it('import an empty backup as no data at all', async () => {
    const empty = parseBackup(JSON.stringify(await exportBackup(new Date('2026-12-28T15:00:00Z'))))
    await seed()
    await importBackup(empty)
    expect(await listWeightEntries()).toEqual([])
    expect(await loadProfile()).toBeUndefined()
    // Default settings, apart from when that backup was made.
    expect(await loadSettings()).toEqual({ ...defaultSettings, lastBackupAt: Date.parse('2026-12-28T15:00:00Z') })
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
    ['with an export time that isn’t a date', JSON.stringify({ ...valid(), exportedAt: 'yesterday' }), 'This backup is damaged and can’t be imported.'],
    ['from before backups existed', JSON.stringify({ ...valid(), dbVersion: 7 }), 'This backup is damaged and can’t be imported.'],
  ])('rejects a file %s', (_, text, message) => {
    expect(() => parseBackup(text)).toThrow(message)
  })

  const oil = { id: 'oil', kind: 'basic', name: 'Oil', servingAmount: 1, servingUnit: 'tbsp', calories: 120, proteinG: 0, carbsG: 0, fatG: 14, fiberG: 0 }
  const latte = { id: 'f1', date: '2026-12-20', name: 'Latte', loggedAt: 1, calories: 190, proteinG: 12, carbsG: 0, fatG: 0, fiberG: 0 }
  const walk = { id: 'e1', date: '2026-12-20', activity: 'walking', minutes: 30, met: 3.5, weightKg: 80, caloriesBurned: 100, loggedAt: 1 }
  const tennis = { id: 'e2', date: '2026-12-20', activity: 'other', label: 'Tennis', minutes: 0, caloriesBurned: 410, loggedAt: 1 }
  const me = { heightCm: 180, birthDate: '1990-05-14', sex: 'male' }
  const withRecords = (stores: Partial<Record<keyof Backup['stores'], BackupRecord[]>>) =>
    JSON.stringify({ ...valid(), stores: { ...valid().stores, ...stores } })
  const records = (...values: Record<string, unknown>[]) => values.map((value) => ({ key: value.id as string, value }))

  it('gives ingredients in a backup from before units were recorded their food’s unit', () => {
    const dressing = { id: 'dressing', kind: 'recipe', name: 'Dressing', servings: 4, ingredients: [{ foodId: 'oil', amount: 2 }] }
    const bowl = { id: 'bowl', kind: 'recipe', name: 'Bowl', servings: 1, ingredients: [{ foodId: 'dressing', amount: 1 }] }
    const backup = parseBackup(JSON.stringify({ ...JSON.parse(withRecords({ foods: records(oil, dressing, bowl) })), dbVersion: 8 }))
    expect(backup.dbVersion).toBe(DB_VERSION)
    expect(backup.stores.foods.map(({ value }) => value)).toEqual([
      oil,
      { ...dressing, ingredients: [{ foodId: 'oil', amount: 2, unit: 'tbsp' }] },
      { ...bowl, ingredients: [{ foodId: 'dressing', amount: 1, unit: 'servings' }] },
    ])
  })

  it('accepts records that pass every check', () => {
    const backup = parseBackup(
      withRecords({
        weightEntries: records({ id: '2026-12-20', date: '2026-12-20', weightKg: 82 }),
        foods: records(oil, { id: 'dressing', kind: 'recipe', name: 'Dressing', servings: 4, ingredients: [{ foodId: 'oil', amount: 2, unit: 'tbsp' }] }),
        foodLog: records(latte, { ...latte, id: 'f2', foodId: 'oil', amount: 1, unit: 'tbsp' }),
        exerciseLog: records(walk, tennis),
        profile: [{ key: 'me', value: me }],
      }),
    )
    expect(summarizeBackup(backup)).toEqual({ weightEntries: 1, foods: 2, foodLog: 2, exerciseLog: 2, profile: 1, settings: 0 })
  })

  it.each([
    ['a weight whose id isn’t its date', { weightEntries: records({ id: 'w1', date: '2026-12-20', weightKg: 82 }) }],
    ['a weight of 0', { weightEntries: records({ id: '2026-12-20', date: '2026-12-20', weightKg: 0 }) }],
    ['a food missing a macro', { foods: records({ ...oil, fiberG: undefined }) }],
    ['a food with negative calories', { foods: records({ ...oil, calories: -5 }) }],
    ['a food with no name', { foods: records({ ...oil, name: ' ' }) }],
    ['a recipe without ingredients', { foods: records({ id: 'r', kind: 'recipe', name: 'Dressing', servings: 4 }) }],
    ['a recipe of 0 servings', { foods: records(oil, { id: 'r', kind: 'recipe', name: 'Dressing', servings: 0, ingredients: [] }) }],
    ['an ingredient in a unit that doesn’t convert to its food’s', { foods: records(oil, { id: 'r', kind: 'recipe', name: 'Dressing', servings: 4, ingredients: [{ foodId: 'oil', amount: 2, unit: 'g' }] }) }],
    ['an ingredient without a unit', { foods: records(oil, { id: 'r', kind: 'recipe', name: 'Dressing', servings: 4, ingredients: [{ foodId: 'oil', amount: 2 }] }) }],
    ['a recipe using a food that isn’t there', { foods: records({ id: 'r', kind: 'recipe', name: 'Dressing', servings: 4, ingredients: [{ foodId: 'oil', amount: 2, unit: 'tbsp' }] }) }],
    ['a logged food missing a macro', { foodLog: records({ ...latte, proteinG: undefined }) }],
    ['a logged food with a text amount', { foodLog: records({ ...latte, foodId: 'oil', amount: '1', unit: 'tbsp' }) }],
    ['an exercise the app doesn’t know', { exerciseLog: records({ ...walk, activity: 'rowing' }) }],
    ['a walk of 0 minutes', { exerciseLog: records({ ...walk, minutes: 0 }) }],
    ['an “other” exercise with no name', { exerciseLog: records({ ...tennis, label: undefined }) }],
    ['an exercise with no calories', { exerciseLog: records({ ...walk, caloriesBurned: undefined }) }],
    ['a profile with an impossible height', { profile: [{ key: 'me', value: { ...me, heightCm: 1800 } }] }],
    ['a profile born in the future', { profile: [{ key: 'me', value: { ...me, birthDate: '2999-01-01' } }] }],
    ['a profile missing its sex', { profile: [{ key: 'me', value: { ...me, sex: undefined } }] }],
    ['settings stored under another key', { settings: [{ key: 'other', value: {} }] }],
  ])('rejects a backup with %s', (_, stores) => {
    expect(() => parseBackup(withRecords(stores))).toThrow('This backup is damaged and can’t be imported.')
  })

  it('drops settings it doesn’t recognize, so those take their defaults', async () => {
    const backup = parseBackup(
      withRecords({ settings: [{ key: 'app', value: { unitSystem: 'metric', untrackedMacros: null, patternRange: 'all', hiddenTrendLines: [] } }] }),
    )
    expect(backup.stores.settings).toEqual([{ key: 'app', value: { unitSystem: 'metric' } }])
    await importBackup(backup)
    expect(await loadSettings()).toEqual({ ...defaultSettings, unitSystem: 'metric', lastBackupAt: Date.parse(valid().exportedAt) })
  })
})
