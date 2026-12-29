import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import { dbErrorMessage } from '../db/db'

interface LoadProblemProps {
  /** What couldn't be loaded, e.g. "your weights". */
  what: string
  error: unknown
  onRetry: () => void
}

/** Shown in place of a page's data when loading it failed, with a way to try again (or reload after an update elsewhere). */
export default function LoadProblem({ what, error, onRetry }: LoadProblemProps) {
  const outdated = error instanceof Error && error.name === 'VersionError'
  return (
    <Alert
      severity="error"
      action={
        <Button color="inherit" size="small" onClick={outdated ? () => window.location.reload() : onRetry}>
          {outdated ? 'Reload' : 'Try again'}
        </Button>
      }
    >
      Couldn’t load {what}. {dbErrorMessage(error)}
    </Alert>
  )
}
