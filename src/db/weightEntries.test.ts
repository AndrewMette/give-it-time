import { resetDb } from '../test/resetDb'
import { deleteWeightEntry, listWeightEntries, listWeightEntriesNewestFirst, saveWeightEntry, weightOnDate } from './weightEntries'

beforeEach(resetDb)

describe('weight entries', () => {
  it('lists saved entries ordered by date', async () => {
    await saveWeightEntry({ date: '2026-12-20', weightKg: 80 })
    await saveWeightEntry({ date: '2026-12-18', weightKg: 81 })

    const entries = await listWeightEntries()

    expect(entries.map((e) => e.date)).toEqual(['2026-12-18', '2026-12-20'])
  })

  it('lists newest first', async () => {
    await saveWeightEntry({ date: '2026-12-10', weightKg: 80 })
    await saveWeightEntry({ date: '2026-12-20', weightKg: 80 })
    await saveWeightEntry({ date: '2026-12-01', weightKg: 80 })

    const entries = await listWeightEntriesNewestFirst()

    expect(entries.map((e) => e.date)).toEqual(['2026-12-20', '2026-12-10', '2026-12-01'])
  })

  it('filters by an inclusive date range', async () => {
    await saveWeightEntry({ date: '2026-12-01', weightKg: 80 })
    await saveWeightEntry({ date: '2026-12-10', weightKg: 80 })
    await saveWeightEntry({ date: '2026-12-20', weightKg: 80 })

    const entries = await listWeightEntries('2026-12-10', '2026-12-20')

    expect(entries.map((e) => e.date)).toEqual(['2026-12-10', '2026-12-20'])
  })

  it('replaces the weight when a second one is saved for the same date', async () => {
    await saveWeightEntry({ date: '2026-12-22', weightKg: 80 })
    await saveWeightEntry({ date: '2026-12-22', weightKg: 79 })

    expect(await listWeightEntries()).toEqual([{ id: '2026-12-22', date: '2026-12-22', weightKg: 79 }])
  })

  it('deletes by id', async () => {
    const kept = await saveWeightEntry({ date: '2026-12-21', weightKg: 80 })
    const removed = await saveWeightEntry({ date: '2026-12-22', weightKg: 79 })

    await deleteWeightEntry(removed.id)

    expect(await listWeightEntries()).toEqual([kept])
  })
})

describe('weightOnDate', () => {
  it('uses the most recent weight on or before the date', async () => {
    await saveWeightEntry({ date: '2026-12-01', weightKg: 82 })
    await saveWeightEntry({ date: '2026-12-10', weightKg: 81 })
    await saveWeightEntry({ date: '2026-12-20', weightKg: 80 })

    expect((await weightOnDate('2026-12-10'))?.weightKg).toBe(81)
    expect((await weightOnDate('2026-12-15'))?.weightKg).toBe(81)
    expect((await weightOnDate('2026-12-24'))?.weightKg).toBe(80)
  })

  it('falls back to the earliest weight for days before the first weigh-in', async () => {
    await saveWeightEntry({ date: '2026-12-10', weightKg: 81 })
    await saveWeightEntry({ date: '2026-12-20', weightKg: 80 })
    expect((await weightOnDate('2026-11-01'))?.weightKg).toBe(81)
  })

  it('is undefined with no weights', async () => {
    expect(await weightOnDate('2026-12-24')).toBeUndefined()
  })
})
