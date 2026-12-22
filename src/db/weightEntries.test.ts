import { IDBFactory } from 'fake-indexeddb'
import { closeDb } from './db'
import { deleteWeightEntry, listWeightEntries, saveWeightEntry } from './weightEntries'

beforeEach(async () => {
  await closeDb()
  globalThis.indexedDB = new IDBFactory()
})

describe('weight entries', () => {
  it('lists saved entries ordered by date', async () => {
    await saveWeightEntry({ id: 'b', date: '2026-12-20', weight: 180 })
    await saveWeightEntry({ id: 'a', date: '2026-12-18', weight: 181.5 })

    const entries = await listWeightEntries()

    expect(entries.map((e) => e.id)).toEqual(['a', 'b'])
  })

  it('filters by an inclusive date range', async () => {
    await saveWeightEntry({ id: '1', date: '2026-12-01', weight: 185 })
    await saveWeightEntry({ id: '2', date: '2026-12-10', weight: 183 })
    await saveWeightEntry({ id: '3', date: '2026-12-20', weight: 180 })

    const entries = await listWeightEntries('2026-12-10', '2026-12-20')

    expect(entries.map((e) => e.id)).toEqual(['2', '3'])
  })

  it('overwrites an entry saved with the same id and deletes by id', async () => {
    await saveWeightEntry({ id: 'x', date: '2026-12-22', weight: 180 })
    await saveWeightEntry({ id: 'x', date: '2026-12-22', weight: 179 })
    expect(await listWeightEntries()).toEqual([{ id: 'x', date: '2026-12-22', weight: 179 }])

    await deleteWeightEntry('x')
    expect(await listWeightEntries()).toEqual([])
  })
})
