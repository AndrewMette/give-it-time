import { useEffect, useState, type ReactNode } from 'react'
import { hasWeightEntries } from '../db/weightEntries'
import FirstWeightScreen from './FirstWeightScreen'

/**
 * On startup, requires the user to record their weight before using the app if none has been recorded.
 * Checked only once, at startup: deleting weights later doesn't lock the app until the next launch.
 */
export default function FirstWeightGate({ children }: { children: ReactNode }) {
  const [needsWeight, setNeedsWeight] = useState<boolean | null>(null)

  useEffect(() => {
    let cancelled = false
    hasWeightEntries().then((has) => {
      if (!cancelled) setNeedsWeight(!has)
    })
    return () => {
      cancelled = true
    }
  }, [])

  if (needsWeight === null) return null
  if (needsWeight) return <FirstWeightScreen onSaved={() => setNeedsWeight(false)} />
  return children
}
