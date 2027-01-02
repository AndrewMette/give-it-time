import { createContext, useContext } from 'react'

/** The tour's steps, in order. Settings: pick the exercise and macro settings, then tap Pantry. */
export type TourStep = 'settings'

export interface TourContextValue {
  /** The step being shown, or null when there's no tour. */
  step: TourStep | null
  /** Starts the tour for a new user, opening its first page. */
  start: () => void
  /** Ends the current step (the last one ends the tour). */
  finishStep: () => void
  /** Ends the tour early. */
  skip: () => void
}

export const TourContext = createContext<TourContextValue | null>(null)

export function useTour(): TourContextValue {
  const value = useContext(TourContext)
  if (!value) throw new Error('useTour must be used inside <TourProvider>')
  return value
}
