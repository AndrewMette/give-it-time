import { resetDb } from '../test/resetDb'
import type { WeightEntry } from './db'
import { deleteWeightEntry, listWeightEntries, listWeightEntriesNewestFirst, saveWeightEntry } from './weightEntries'

beforeEach(resetDb)

function entry(id: string, date: string, weightKg = 80, createdAt = 0): WeightEntry {
  return { id, date, weightKg, createdAt }
}

describe('weight entries', () => {
  it('lists saved entries ordered by date', async () => {
    await saveWeightEntry(entry('b', '2026-12-20'))
    await saveWeightEntry(entry('a', '2026-12-18'))

    const entries = await listWeightEntries()

    expect(entries.map((e) => e.id)).toEqual(['a', 'b'])
  })

  it('filters by an inclusive date range', async () => {
    await saveWeightEntry(entry('1', '2026-12-01'))
    await saveWeightEntry(entry('2', '2026-12-10'))
    await saveWeightEntry(entry('3', '2026-12-20'))

    const entries = await listWeightEntries('2026-12-10', '2026-12-20')

    expect(entries.map((e) => e.id)).toEqual(['2', '3'])
  })

  it('lists newest first, breaking same-date ties by when they were recorded', async () => {
    await saveWeightEntry(entry('old', '2026-12-01', 80, 1))
    await saveWeightEntry(entry('same-day-later', '2026-12-20', 80, 3))
    await saveWeightEntry(entry('same-day-earlier', '2026-12-20', 80, 2))

    const entries = await listWeightEntriesNewestFirst()

    expect(entries.map((e) => e.id)).toEqual(['same-day-later', 'same-day-earlier', 'old'])
  })

  it('overwrites an entry saved with the same id and deletes by id', async () => {
    await saveWeightEntry(entry('x', '2026-12-22', 80))
    await saveWeightEntry(entry('x', '2026-12-22', 79))
    expect(await listWeightEntries()).toEqual([entry('x', '2026-12-22', 79)])

    await deleteWeightEntry('x')
    expect(await listWeightEntries()).toEqual([])
  })
})
