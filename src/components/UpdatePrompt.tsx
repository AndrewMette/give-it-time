import Button from '@mui/material/Button'
import Snackbar from '@mui/material/Snackbar'
import { useRegisterSW } from 'virtual:pwa-register/react'

/** How often to check for a new version while the app stays open (a home-screen app can stay open for days). */
const CHECK_INTERVAL_MS = 60 * 60 * 1000

/**
 * Offers a newer version once it has downloaded. Until the user reloads, the installed version keeps running
 * (with all of its files), so an update never breaks a page that's open; it also takes over when the app is next
 * started fresh.
 */
export default function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return
      setInterval(() => {
        if (navigator.onLine) void registration.update()
      }, CHECK_INTERVAL_MS)
    },
  })

  return (
    <Snackbar
      open={needRefresh}
      message="A new version of Give It Time is available."
      action={
        <>
          <Button color="inherit" size="small" onClick={() => setNeedRefresh(false)}>
            Later
          </Button>
          <Button color="inherit" size="small" onClick={() => void updateServiceWorker()}>
            Reload
          </Button>
        </>
      }
      // At the top, so it doesn't cover the bottom nav or an Undo message.
      anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      sx={{ top: { xs: 'calc(8px + env(safe-area-inset-top))', sm: 'calc(24px + env(safe-area-inset-top))' } }}
    />
  )
}
