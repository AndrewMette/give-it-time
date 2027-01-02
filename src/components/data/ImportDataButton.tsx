import Button, { type ButtonProps } from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState, type ChangeEvent, type ReactNode } from 'react'
import { BackupError, parseBackup, type Backup } from '../../db/backup'

interface ImportDataButtonProps {
  /** Called with the chosen file's backup once it has been checked. */
  onBackup: (backup: Backup) => Promise<void>
  children: ReactNode
  variant?: ButtonProps['variant']
  disabled?: boolean
}

/** Picks a backup file and checks it, showing why underneath if it can't be imported. */
export default function ImportDataButton({ onBackup, children, variant = 'outlined', disabled = false }: ImportDataButtonProps) {
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    // Cleared so choosing the same file again (e.g. after fixing it) still counts as a change.
    event.target.value = ''
    if (!file) return
    setError(undefined)
    setBusy(true)
    try {
      await onBackup(parseBackup(await file.text()))
    } catch (caught) {
      setError(caught instanceof BackupError ? caught.message : 'Couldn’t import this backup. Nothing was changed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Stack spacing={0.5} sx={{ alignItems: 'inherit' }}>
      <Button component="label" variant={variant} disabled={disabled || busy}>
        {children}
        <input type="file" accept="application/json,.json" hidden disabled={disabled} onChange={handleFile} />
      </Button>
      {error && (
        <Typography role="alert" variant="body2" color="error">
          {error}
        </Typography>
      )}
    </Stack>
  )
}
