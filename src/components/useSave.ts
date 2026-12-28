import { useState } from 'react'
import { dbErrorMessage } from '../db/db'

/**
 * Runs a form's save, tracking whether it's in progress and, if it fails, a message to show. Forms clear
 * or leave only after `save` resolves true, so a failed save keeps everything the user entered.
 */
export function useSave() {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string>()

  async function save(action: () => Promise<unknown>): Promise<boolean> {
    setSaving(true)
    setError(undefined)
    try {
      await action()
      return true
    } catch (caught) {
      setError(`Couldn’t save. ${dbErrorMessage(caught)} What you entered is still here, so you can try again.`)
      return false
    } finally {
      setSaving(false)
    }
  }

  return { saving, error, save }
}
