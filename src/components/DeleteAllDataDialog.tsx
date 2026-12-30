import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import DialogTitle from '@mui/material/DialogTitle'
import { useState } from 'react'

interface DeleteAllDataDialogProps {
  open: boolean
  onCancel: () => void
  onConfirm: () => Promise<void>
}

export default function DeleteAllDataDialog({ open, onCancel, onConfirm }: DeleteAllDataDialogProps) {
  const [deleting, setDeleting] = useState(false)

  async function handleConfirm() {
    setDeleting(true)
    try {
      await onConfirm()
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={deleting ? undefined : onCancel}
      aria-labelledby="delete-all-data-title"
      aria-describedby="delete-all-data-description"
    >
      <DialogTitle id="delete-all-data-title">Delete all data?</DialogTitle>
      <DialogContent>
        <DialogContentText id="delete-all-data-description">
          This permanently deletes all of your weights, foods, recipes, logged food, exercises, profile, and settings from
          this device. It can&apos;t be undone.
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        {/* Cancel gets focus so an accidental Enter doesn't erase everything. */}
        <Button onClick={onCancel} disabled={deleting} autoFocus>
          Cancel
        </Button>
        <Button onClick={handleConfirm} disabled={deleting} color="error" variant="contained">
          Delete everything
        </Button>
      </DialogActions>
    </Dialog>
  )
}
