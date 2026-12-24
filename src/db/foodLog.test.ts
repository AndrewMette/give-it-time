import { resetDb } from '../test/resetDb'
import type { FoodLogEntry } from './db'
import { deleteFoodLogEntry, listFoodLogEntries, saveFoodLogEntry } from './foodLog'

beforeEach(resetDb)

function entry(id: string, date: string, loggedAt: number): FoodLogEntry {
  return { id, date, name: id, loggedAt, calories: 100, proteinG: 1, carbsG: 2, fatG: 3, fiberG: 4 }
}

describe('foodLog', () => {
  it('lists one day of entries in the order they were logged', async () => {
    await saveFoodLogEntry(entry('lunch', '2026-12-23', 2000))
    await saveFoodLogEntry(entry('breakfast', '2026-12-23', 1000))
    await saveFoodLogEntry(entry('yesterday', '2026-12-22', 500))

    expect((await listFoodLogEntries('2026-12-23')).map((e) => e.id)).toEqual(['breakfast', 'lunch'])
    expect((await listFoodLogEntries('2026-12-22')).map((e) => e.id)).toEqual(['yesterday'])
  })

  it('deletes by id', async () => {
    await saveFoodLogEntry(entry('snack', '2026-12-23', 1000))
    await deleteFoodLogEntry('snack')
    expect(await listFoodLogEntries('2026-12-23')).toEqual([])
  })
})
