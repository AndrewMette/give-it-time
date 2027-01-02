import { useMemo, useState, type ReactNode } from 'react'
import { TourContext, type TourStep } from './TourContext'

/**
 * Each step's page, and the bottom nav button that ends it (which opens the next step's page). The last step has none:
 * nothing is disabled, and any nav button (or Finish tour) ends the tour.
 */
const steps: { step: TourStep; path: string; spotlight: string | null }[] = [
  { step: 'settings', path: '/settings', spotlight: '/pantry' },
  { step: 'pantry', path: '/pantry', spotlight: '/weight' },
  { step: 'weight', path: '/weight', spotlight: '/activity' },
  { step: 'activity', path: '/activity', spotlight: '/' },
  { step: 'journal', path: '/', spotlight: '/patterns' },
  { step: 'patterns', path: '/patterns', spotlight: null },
]

interface TourProviderProps {
  /** Opens a page; the provider sits outside the router (setup runs before it's shown). */
  navigate: (path: string) => void
  children: ReactNode
}

/** A new user's guided tour, kept in memory only: reopening the app ends it. */
export default function TourProvider({ navigate, children }: TourProviderProps) {
  const [step, setStep] = useState<TourStep | null>(null)

  const value = useMemo(
    () => ({
      step,
      spotlight: steps.find((entry) => entry.step === step)?.spotlight ?? null,
      start: () => {
        setStep(steps[0].step)
        navigate(steps[0].path)
      },
      finishStep: () => setStep((current) => steps[steps.findIndex((entry) => entry.step === current) + 1]?.step ?? null),
      skip: () => setStep(null),
    }),
    [step, navigate],
  )

  return <TourContext.Provider value={value}>{children}</TourContext.Provider>
}
