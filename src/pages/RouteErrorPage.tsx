import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useHref, useRouteError } from 'react-router'
import SetupLayout from '../components/SetupLayout'

/**
 * Whether a page's code couldn't be downloaded. After an update, a tab still running the previous version asks
 * for files the update replaced. Browsers word this differently: Chrome "Failed to fetch dynamically imported
 * module", Firefox "error loading dynamically imported module", Safari "Importing a module script failed".
 */
function isMissingCode(error: unknown): boolean {
  return error instanceof Error && /dynamically imported module|importing a module script failed/i.test(error.message)
}

/** Shown in place of the app when a page fails to load or crashes, rather than the router's bare error screen. */
export default function RouteErrorPage() {
  const error = useRouteError()
  const updated = isMissingCode(error)
  // Journal's full address, including where the app is hosted (e.g. /give-it-time/).
  const journalHref = useHref('/')

  return (
    <SetupLayout>
      <Stack spacing={3} role="alert">
        <Stack spacing={1}>
          <Typography variant="h5" component="h1">
            {updated ? 'Give It Time was updated' : 'Something went wrong'}
          </Typography>
          <Typography color="text.secondary">
            {updated ? 'Reload to finish updating.' : 'Reload to try again.'} Your data hasn’t been changed.
          </Typography>
        </Stack>
        <Stack spacing={1}>
          <Button variant="contained" size="large" onClick={() => window.location.reload()}>
            Reload
          </Button>
          {/* In case this page keeps failing, a way back to one that works. */}
          {!updated && (
            <Button size="large" onClick={() => window.location.assign(journalHref)}>
              Go to Journal
            </Button>
          )}
        </Stack>
      </Stack>
    </SetupLayout>
  )
}
