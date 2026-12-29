import { createContext, useContext } from 'react'

export interface ErrorNoticeContextValue {
  /** Shows "Couldn't {what}." with the reason, e.g. `report('delete Latte', error)`. */
  report: (what: string, error: unknown) => void
}

export const ErrorNoticeContext = createContext<ErrorNoticeContextValue | null>(null)

export function useErrorNotice(): ErrorNoticeContextValue {
  const value = useContext(ErrorNoticeContext)
  if (!value) throw new Error('useErrorNotice must be used inside <ErrorNoticeProvider>')
  return value
}

/**
 * For actions without a form to show an error in (deletes, Undo, toggles): runs `action`, and if it fails,
 * reports "Couldn't {what}." Resolves to whether it worked, so follow-ups (like offering Undo) only happen then.
 */
export function useAttempt(): (what: string, action: () => Promise<unknown>) => Promise<boolean> {
  const { report } = useErrorNotice()
  return async (what, action) => {
    try {
      await action()
      return true
    } catch (error) {
      report(what, error)
      return false
    }
  }
}
