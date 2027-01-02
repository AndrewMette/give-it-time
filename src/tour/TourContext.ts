import { createContext, useContext } from 'react'

/**
 * The tour's steps, in order. Settings: pick the exercise and macro settings, then tap Pantry. Pantry: try adding
 * foods and recipes, then tap Weight. Weight: how weighing in works, then tap Activity. Activity: logging exercise
 * (Weight Lifting's MET, Other), then tap Journal. Journal: logging food and the day's totals, then tap Patterns.
 * Patterns: the charts and estimates; nothing is disabled, and any nav button or Finish tour ends the tour.
 */
export type TourStep = 'settings' | 'pantry' | 'weight' | 'activity' | 'journal' | 'patterns'

export interface TourContextValue {
  /** The step being shown, or null when there's no tour. */
  step: TourStep | null
  /**
   * The bottom nav button (its path) that ends the step; the others are dimmed and disabled meanwhile. Null on the last
   * step (and with no tour), when nothing is disabled.
   */
  spotlight: string | null
  /** Starts the tour for a new user, opening its first page. */
  start: () => void
  /** Ends the current step (the last one ends the tour). */
  finishStep: () => void
  /** Ends the tour: Skip tour on any step, or Finish tour on the last. */
  skip: () => void
}

export const TourContext = createContext<TourContextValue | null>(null)

export function useTour(): TourContextValue {
  const value = useContext(TourContext)
  if (!value) throw new Error('useTour must be used inside <TourProvider>')
  return value
}
