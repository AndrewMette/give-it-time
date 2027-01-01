import { openDB } from 'idb'
import { resetDb } from '../test/resetDb'
import { DB_NAME, DB_VERSION, dbErrorMessage, getDb, onDbBlocked } from './db'
import { listWeightEntries, saveWeightEntry } from './weightEntries'

beforeEach(resetDb)

describe('getDb', () => {
  it('tries again after a failed open instead of keeping the failure', async () => {
    // A newer version already on the device makes opening fail.
    ;(await openDB(DB_NAME, DB_VERSION + 1)).close()
    const error = await getDb().catch((caught: unknown) => caught)
    expect(dbErrorMessage(error)).toMatch(/updated in another tab/)

    await new Promise((resolve) => (indexedDB.deleteDatabase(DB_NAME).onsuccess = resolve))
    await saveWeightEntry({ date: '2026-12-20', weightKg: 80 })
    expect(await listWeightEntries()).toHaveLength(1)
  })

  it('closes its connection when a newer version opens elsewhere, so that upgrade isn’t stuck', async () => {
    await getDb()
    const newer = await openDB(DB_NAME, DB_VERSION + 1)
    newer.close()
    // This tab is now out of date: it says so rather than using a database it no longer understands.
    await expect(listWeightEntries()).rejects.toMatchObject({ name: 'VersionError' })
  })

  // Needs a version before the current one, so it only runs once DB_VERSION is past 1 (it was reset to 1).
  ;(DB_VERSION > 1 ? it : it.skip)('reports an upgrade waiting on an older connection, and finishes once it closes', async () => {
    const older = await openDB(DB_NAME, DB_VERSION - 1)
    const blocked = jest.fn()
    const stop = onDbBlocked(blocked)

    const opening = getDb()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(blocked).toHaveBeenCalled()
    older.close()
    await expect(opening).resolves.toBeDefined()
    stop()
  })
})
