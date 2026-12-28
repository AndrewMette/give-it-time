import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import DialogTitle from '@mui/material/DialogTitle'
import { useState } from 'react'
import { formatIsoDate, toIsoDate } from '../../dates'
import { summarizeBackup, type Backup } from '../../db/backup'

interface ImportDataDialogProps {
  /** The backup to confirm; the dialog is open while there is one. */
  backup: Backup | null
  onCancel: () => void
  onConfirm: (backup: Backup) => Promise<void>
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

/** e.g. "42 weights, 12 foods and recipes, 300 foods logged, 20 exercises and your profile". */
function describeContents(backup: Backup): string {
  const counts = summarizeBackup(backup)
  const parts = [
    plural(counts.weightEntries, 'weight', 'weights'),
    plural(counts.foods, 'food or recipe', 'foods and recipes'),
    plural(counts.foodLog, 'food logged', 'foods logged'),
    plural(counts.exerciseLog, 'exercise', 'exercises'),
    ...(counts.profile > 0 ? ['your profile'] : []),
  ]
  return `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`
}

/** Confirms replacing everything on the device with a backup, saying what the backup holds. */
export default function ImportDataDialog({ backup, onCancel, onConfirm }: ImportDataDialogProps) {
  const [importing, setImporting] = useState(false)

  async function handleConfirm() {
    if (!backup) return
    setImporting(true)
    try {
      await onConfirm(backup)
    } finally {
      setImporting(false)
    }
  }

  return (
    <Dialog
      open={backup !== null}
      onClose={importing ? undefined : onCancel}
      aria-labelledby="import-data-title"
      aria-describedby="import-data-description"
    >
      <DialogTitle id="import-data-title">Replace all data?</DialogTitle>
      <DialogContent>
        {backup && (
          <DialogContentText id="import-data-description">
            The backup from {formatIsoDate(toIsoDate(new Date(backup.exportedAt)))} has {describeContents(backup)}. Importing
            it replaces everything on this device, including settings. What&apos;s here now can&apos;t be recovered unless
            you export it first.
          </DialogContentText>
        )}
      </DialogContent>
      <DialogActions>
        {/* Cancel gets focus so an accidental Enter doesn't replace everything. */}
        <Button onClick={onCancel} disabled={importing} autoFocus>
          Cancel
        </Button>
        <Button onClick={handleConfirm} disabled={importing} color="error" variant="contained">
          Replace data
        </Button>
      </DialogActions>
    </Dialog>
  )
}
