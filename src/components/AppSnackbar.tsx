import Button from '@mui/material/Button'
import Snackbar, { type SnackbarCloseReason } from '@mui/material/Snackbar'

const AUTO_HIDE_MS = 5000

interface AppSnackbarProps {
  open: boolean
  message: string | undefined
  onClose: () => void
  /** When given, shows an "Undo" button that calls this. */
  onUndo?: () => void
}

/** A message bar that sits above the bottom navigation, optionally with an Undo action. */
export default function AppSnackbar({ open, message, onClose, onUndo }: AppSnackbarProps) {
  function handleClose(_: unknown, reason?: SnackbarCloseReason) {
    // Taps elsewhere (e.g. scrolling a list) shouldn't dismiss the chance to undo.
    if (reason === 'clickaway') return
    onClose()
  }

  return (
    <Snackbar
      open={open}
      autoHideDuration={AUTO_HIDE_MS}
      onClose={handleClose}
      message={message}
      action={
        onUndo && (
          <Button
            color="inherit"
            size="small"
            onClick={() => {
              onClose()
              onUndo()
            }}
          >
            Undo
          </Button>
        )
      }
      // Sit above the bottom navigation (56px) rather than covering it.
      sx={{ bottom: { xs: 'calc(56px + 8px + env(safe-area-inset-bottom))', sm: 'calc(56px + 24px + env(safe-area-inset-bottom))' } }}
    />
  )
}
