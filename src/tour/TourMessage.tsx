import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import type { ReactNode } from 'react'
import { useTour } from './TourContext'

/** What a tour step asks the user to do, at the top of its page, with a way out of the tour. */
export default function TourMessage({ children }: { children: ReactNode }) {
  const tour = useTour()
  return (
    <Alert
      severity="info"
      action={
        <Button color="inherit" size="small" onClick={tour.skip}>
          Skip tour
        </Button>
      }
    >
      {children}
    </Alert>
  )
}
