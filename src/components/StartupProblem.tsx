import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { dbErrorMessage } from '../db/db'
import SetupLayout from './SetupLayout'

type StartupProblemProps =
  /** Opening the data failed: Try again, or Reload if a newer version of the app took over the database. */
  | { error: unknown; onRetry: () => void }
  /** Waiting for another tab with an older version to close before the database can be upgraded. */
  | { blocked: true }

/** Shown instead of the app when its data can't be opened, so startup never ends on a blank screen. */
export default function StartupProblem(props: StartupProblemProps) {
  let title: string
  let message: string
  let action: { label: string; onClick: () => void } | undefined
  if ('blocked' in props) {
    title = 'Finishing an update'
    message = 'Close Give It Time in your other tabs or windows. The app will open as soon as they’re closed.'
  } else if (props.error instanceof Error && props.error.name === 'VersionError') {
    title = 'Give It Time was updated'
    message = 'A newer version is open in another tab or window. Reload to use it.'
    action = { label: 'Reload', onClick: () => window.location.reload() }
  } else {
    title = 'Couldn’t open your data'
    message = `${dbErrorMessage(props.error)} Your data hasn’t been changed.`
    action = { label: 'Try again', onClick: props.onRetry }
  }

  return (
    <SetupLayout>
      <Stack spacing={3} role="alert">
        <Stack spacing={1}>
          <Typography variant="h5" component="h1">
            {title}
          </Typography>
          <Typography color="text.secondary">{message}</Typography>
        </Stack>
        {action && (
          <Button variant="contained" size="large" onClick={action.onClick}>
            {action.label}
          </Button>
        )}
      </Stack>
    </SetupLayout>
  )
}
