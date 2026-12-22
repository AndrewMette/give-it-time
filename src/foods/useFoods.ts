import { useCallback, useEffect, useState } from 'react'
import type { Food } from '../db/db'
import { listFoods } from '../db/foods'

/** Loads all foods (sorted by name). `foods` is null until loaded. */
export function useFoods() {
  const [foods, setFoods] = useState<Food[] | null>(null)

  useEffect(() => {
    let cancelled = false
    listFoods().then((loaded) => {
      if (!cancelled) setFoods(loaded)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const reload = useCallback(async () => {
    setFoods(await listFoods())
  }, [])

  return { foods, reload }
}
