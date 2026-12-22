import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useEffect, useState } from 'react'
import AppSnackbar from '../components/AppSnackbar'
import WeightEntryForm from '../components/weight/WeightEntryForm'
import WeightHistoryList from '../components/weight/WeightHistoryList'
import { formatIsoDate } from '../dates'
import type { IsoDate, WeightEntry } from '../db/db'
import { deleteWeightEntry, listWeightEntriesNewestFirst, saveWeightEntry } from '../db/weightEntries'
import { useSettings } from '../settings/SettingsContext'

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
    if (!lastDeleted) return
    await saveWeightEntry(lastDeleted)
    setEntries(await listWeightEntriesNewestFirst())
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
      <AppSnackbar
        key={lastDeleted?.id}
        open={undoOpen}
        message={lastDeleted ? `Deleted weight for ${formatIsoDate(lastDeleted.date)}` : undefined}
        onClose={() => setUndoOpen(false)}
        onUndo={handleUndo}
      />
    </Stack>
  )
}
