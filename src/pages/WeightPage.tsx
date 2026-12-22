import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useEffect, useState } from 'react'
import WeightEntryForm from '../components/weight/WeightEntryForm'
import WeightHistoryList from '../components/weight/WeightHistoryList'
import type { IsoDate, WeightEntry } from '../db/db'
import { listWeightEntriesNewestFirst, saveWeightEntry } from '../db/weightEntries'
import { useSettings } from '../settings/SettingsContext'

export default function WeightPage() {
  const { settings } = useSettings()
  const [entries, setEntries] = useState<WeightEntry[] | null>(null)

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
    await saveWeightEntry({ id: crypto.randomUUID(), date, weightKg, createdAt: Date.now() })
    setEntries(await listWeightEntriesNewestFirst())
  }

  return (
    <Stack spacing={3}>
      <Typography variant="h5" component="h2">
        Weight
      </Typography>
      <WeightEntryForm weightUnit={settings.weightUnit} onSave={handleSave} />
      <Stack spacing={1}>
        <Typography variant="h6" component="h3">
          History
        </Typography>
        {entries && <WeightHistoryList entries={entries} weightUnit={settings.weightUnit} />}
      </Stack>
    </Stack>
  )
}
