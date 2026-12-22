import Button from '@mui/material/Button'
import Snackbar, { type SnackbarCloseReason } from '@mui/material/Snackbar'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useEffect, useState } from 'react'
import WeightEntryForm from '../components/weight/WeightEntryForm'
import WeightHistoryList from '../components/weight/WeightHistoryList'
import { formatIsoDate } from '../dates'
import type { IsoDate, WeightEntry } from '../db/db'
import { deleteWeightEntry, listWeightEntriesNewestFirst, saveWeightEntry } from '../db/weightEntries'
import { useSettings } from '../settings/SettingsContext'

const UNDO_DURATION_MS = 5000

export default function WeightPage() {
  const { settings } = useSettings()
  const [entries, setEntries] = useState<WeightEntry[] | null>(null)
  // Kept separate from `undoOpen` so the bar's message stays put while it animates closed.
  const [lastDeleted, setLastDeleted] = useState<WeightEntry | null>(null)
  const [undoOpen, setUndoOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    listWeightEntriesNewestFirst().then((loaded) => {
      if (!cancelled) setEntries(loaded)
    })
    return () => {
      cancelled = true
    }
  }, [])

  async function handleSave({ date, weightKg }: { date: IsoDate; weightKg: number }) {
    await saveWeightEntry({ date, weightKg })
    // Undoing an earlier delete for this date would overwrite the weight just saved.
    if (lastDeleted?.date === date) setUndoOpen(false)
    setEntries(await listWeightEntriesNewestFirst())
  }

  async function handleDelete(entry: WeightEntry) {
    await deleteWeightEntry(entry.id)
    setLastDeleted(entry)
    setUndoOpen(true)
    setEntries(await listWeightEntriesNewestFirst())
  }

  async function handleUndo() {
    setUndoOpen(false)
    if (!lastDeleted) return
    await saveWeightEntry(lastDeleted)
    setEntries(await listWeightEntriesNewestFirst())
  }

  function handleUndoClose(_: unknown, reason?: SnackbarCloseReason) {
    // Taps elsewhere (e.g. scrolling the list) shouldn't dismiss the chance to undo.
    if (reason === 'clickaway') return
    setUndoOpen(false)
  }

  return (
    <Stack spacing={3}>
      <Typography variant="h5" component="h2">
        Weight
      </Typography>
      <WeightEntryForm weightUnit={settings.weightUnit} existingEntries={entries ?? []} onSave={handleSave} />
      <Stack spacing={1}>
        <Typography variant="h6" component="h3">
          History
        </Typography>
        {entries && <WeightHistoryList entries={entries} weightUnit={settings.weightUnit} onDelete={handleDelete} />}
      </Stack>
      <Snackbar
        key={lastDeleted?.id}
        open={undoOpen}
        autoHideDuration={UNDO_DURATION_MS}
        onClose={handleUndoClose}
        message={lastDeleted && `Deleted weight for ${formatIsoDate(lastDeleted.date)}`}
        action={
          <Button color="inherit" size="small" onClick={handleUndo}>
            Undo
          </Button>
        }
        // Sit above the bottom navigation (56px) rather than covering it.
        sx={{ bottom: { xs: 'calc(56px + 8px + env(safe-area-inset-bottom))', sm: 'calc(56px + 24px + env(safe-area-inset-bottom))' } }}
      />
    </Stack>
  )
}
