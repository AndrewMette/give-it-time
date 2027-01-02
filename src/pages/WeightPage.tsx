import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import AppSnackbar from '../components/AppSnackbar'
import LoadProblem from '../components/LoadProblem'
import { useLoad } from '../components/useLoad'
import WeightEntryForm from '../components/weight/WeightEntryForm'
import WeightHistoryList from '../components/weight/WeightHistoryList'
import { formatIsoDate } from '../dates'
import type { IsoDate, WeightEntry } from '../db/db'
import { deleteWeightEntry, listWeightEntriesNewestFirst, saveWeightEntry } from '../db/weightEntries'
import { useAttempt } from '../errors/ErrorNoticeContext'
import { useSettings } from '../settings/SettingsContext'
import { useTour } from '../tour/TourContext'
import TourMessage from '../tour/TourMessage'
import { weightUnitFor } from '../units'

export default function WeightPage() {
  const { settings } = useSettings()
  const attempt = useAttempt()
  const tour = useTour()
  const { data: entries, error, failed, reload, retry } = useLoad(listWeightEntriesNewestFirst)
  // Kept separate from `undoOpen` so the bar's message stays put while it animates closed.
  const [lastDeleted, setLastDeleted] = useState<WeightEntry | null>(null)
  const [undoOpen, setUndoOpen] = useState(false)

  async function handleSave({ date, weightKg }: { date: IsoDate; weightKg: number }) {
    await saveWeightEntry({ date, weightKg })
    // Undoing an earlier delete for this date would overwrite the weight just saved.
    if (lastDeleted?.date === date) setUndoOpen(false)
    await reload()
  }

  async function handleDelete(entry: WeightEntry) {
    if (!(await attempt('delete that weight', () => deleteWeightEntry(entry.id)))) return
    setLastDeleted(entry)
    setUndoOpen(true)
    await reload()
  }

  async function handleUndo() {
    if (!lastDeleted) return
    if (!(await attempt('restore that weight', () => saveWeightEntry(lastDeleted)))) return
    await reload()
  }

  return (
    <Stack spacing={3}>
      {/* Grouped like the dated pages' title and day picker, so the date sits as close to the title. */}
      <Stack spacing={2}>
        <Typography variant="h5" component="h1">
          Weight
        </Typography>
        {tour.step === 'weight' && (
          <TourMessage>
            Enter your weight whenever you step on the scale. If you enter more than one for a day, the last one replaces
            the others. You already weighed in today, so tap the Activity button to continue.
          </TourMessage>
        )}
        <WeightEntryForm weightUnit={weightUnitFor(settings.unitSystem)} existingEntries={entries ?? []} onSave={handleSave} />
      </Stack>
      <Stack spacing={1}>
        <Typography variant="h6" component="h2">
          History
        </Typography>
        {failed && <LoadProblem what="your weights" error={error} onRetry={retry} />}
        {entries && <WeightHistoryList entries={entries} weightUnit={weightUnitFor(settings.unitSystem)} onDelete={handleDelete} />}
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
