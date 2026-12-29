import Alert from '@mui/material/Alert'
import Snackbar, { type SnackbarCloseReason } from '@mui/material/Snackbar'
import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { dbErrorMessage } from '../db/db'
import { ErrorNoticeContext } from './ErrorNoticeContext'

/** Longer than AppSnackbar's, since an error usually takes more reading. */
const AUTO_HIDE_MS = 8000

/** Shows app-wide error messages in a bar above the bottom navigation, like `AppSnackbar`. */
export default function ErrorNoticeProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<{ key: number; message: string } | null>(null)
  const [open, setOpen] = useState(false)

  const report = useCallback((what: string, error: unknown) => {
    setNotice({ key: Date.now(), message: `Couldn’t ${what}. ${dbErrorMessage(error)}` })
    setOpen(true)
  }, [])
  const value = useMemo(() => ({ report }), [report])

  function handleClose(_: unknown, reason?: SnackbarCloseReason) {
    if (reason === 'clickaway') return
    setOpen(false)
  }

  return (
    <ErrorNoticeContext value={value}>
      {children}
      <Snackbar
        key={notice?.key}
        open={open}
        autoHideDuration={AUTO_HIDE_MS}
        onClose={handleClose}
        sx={{ bottom: { xs: 'calc(56px + 8px + env(safe-area-inset-bottom))', sm: 'calc(56px + 24px + env(safe-area-inset-bottom))' } }}
      >
        <Alert severity="error" variant="filled" onClose={() => setOpen(false)} sx={{ width: '100%' }}>
          {notice?.message}
        </Alert>
      </Snackbar>
    </ErrorNoticeContext>
  )
}
