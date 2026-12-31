/**
 * Asks the browser to keep this app's data even when the device runs low on space (it may otherwise clear it).
 * Browsers decide for themselves, usually without asking (Chrome grants it to installed apps), and may say yes on a
 * later launch after saying no, so this is asked on every launch until granted. Never throws: the app works either way.
 */
export async function requestPersistentStorage(): Promise<void> {
  try {
    if (!navigator.storage?.persist || (await navigator.storage.persisted())) return
    await navigator.storage.persist()
  } catch {
    // Not supported or not allowed here; the data is still saved, just not protected from being cleared.
  }
}
