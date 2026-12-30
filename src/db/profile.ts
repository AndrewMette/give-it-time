import { getDb, type Profile } from './db'

export const PROFILE_KEY = 'me'

/** The user's profile, or undefined if they haven't entered it yet. */
export async function loadProfile(): Promise<Profile | undefined> {
  const db = await getDb()
  return db.get('profile', PROFILE_KEY)
}

export async function saveProfile(profile: Profile): Promise<void> {
  const db = await getDb()
  await db.put('profile', profile, PROFILE_KEY)
}
