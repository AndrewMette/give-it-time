import { useCallback, useEffect, useState } from 'react'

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

  useEffect(() => {
    let cancelled = false
    load().then(
      (data) => {
        if (!cancelled) setState({ load, ok: true, data })
      },
      (error: unknown) => {
        if (!cancelled) setState({ load, ok: false, error })
      },
    )
    return () => {
      cancelled = true
    }
  }, [load, tries])

  const reload = useCallback(async () => {
    try {
      setState({ load, ok: true, data: await load() })
    } catch (error) {
      setState({ load, ok: false, error })
    }
  }, [load])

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
