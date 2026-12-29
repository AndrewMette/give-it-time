import { openDB } from 'idb'
import { DB_NAME, DB_VERSION } from '../db/db'

/**
 * Makes the app's database calls fail from now on, the way they would after a newer version of the app
 * opened the database in another tab: the app's connection closes, and reopening fails with a VersionError.
 */
export async function breakDb(): Promise<void> {
  ;(await openDB(DB_NAME, DB_VERSION + 1)).close()
}
