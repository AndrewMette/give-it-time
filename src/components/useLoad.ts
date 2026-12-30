import { useCallback, useEffect, useRef, useState } from 'react'

type Loaded<T> = { load: () => Promise<T> } & ({ ok: true; data: T } | { ok: false; error: unknown })

/**
 * Loads a page's data, keeping what went wrong if it fails so the page can show `LoadProblem` instead of
 * staying empty. Pass a memoized `load` (e.g. `useCallback(() => loadDay(date), [date])`): when it changes,
 * the data is loaded again, and until then `loaded` is false, so a page never shows the previous day's data.
 * `reload` refreshes after a change (like a delete); `retry` starts over after a failure.
 */
export function useLoad<T>(load: () => Promise<T>) {
  const [state, setState] = useState<Loaded<T>>()
  const [tries, setTries] = useState(0)
  // The `load` the page shows now, and which of its loads started last. Only that one's result is kept, so a
  // refresh that finishes after the user moved to another day (or after a newer refresh) can't overwrite it.
  const latest = useRef({ load, run: 0 })

  const start = useCallback((from: () => Promise<T>) => {
    const run = ++latest.current.run
    const isLatest = () => latest.current.load === from && latest.current.run === run
    return from().then(
      (data) => {
        if (isLatest()) setState({ load: from, ok: true, data })
      },
      (error: unknown) => {
        if (isLatest()) setState({ load: from, ok: false, error })
      },
    )
  }, [])

  useEffect(() => {
    const tracker = latest.current
    tracker.load = load
    void start(load)
    return () => {
      // Results of this `load` that arrive later are no longer wanted.
      tracker.run++
    }
  }, [load, tries, start])

  const reload = useCallback(async () => {
    // A refresh asked for by a page still showing an earlier day (e.g. a delete that finished after the day
    // changed) is skipped: the new day is already loading.
    if (latest.current.load !== load) return
    await start(load)
  }, [load, start])

  const retry = useCallback(() => {
    setState(undefined)
    setTries((count) => count + 1)
  }, [])

  const current = state?.load === load ? state : undefined
  return {
    /** The data once loaded (which may itself be undefined, e.g. no profile yet); check `loaded` first. */
    data: current?.ok ? current.data : undefined,
    loaded: current?.ok === true,
    /** Set when loading failed; show `<LoadProblem error={error} onRetry={retry} />`. */
    error: current && !current.ok ? current.error : undefined,
    failed: current?.ok === false,
    reload,
    retry,
  }
}
