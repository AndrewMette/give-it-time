import Button from '@mui/material/Button'
import Divider from '@mui/material/Divider'
import FormControl from '@mui/material/FormControl'
import FormControlLabel from '@mui/material/FormControlLabel'
import FormLabel from '@mui/material/FormLabel'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import AppSnackbar from '../components/AppSnackbar'
import DeleteAllDataDialog from '../components/DeleteAllDataDialog'
import { useSettings } from '../settings/SettingsContext'
import { weightUnitLabels, type WeightUnit } from '../units'

export default function SettingsPage() {
  const { settings, updateSettings, deleteAllData } = useSettings()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [deletedNoticeOpen, setDeletedNoticeOpen] = useState(false)

  async function handleDeleteAll() {
    await deleteAllData()
    setConfirmOpen(false)
    setDeletedNoticeOpen(true)
  }

  return (
    <Stack spacing={3}>
      <Typography variant="h5" component="h2">
        Settings
      </Typography>
      <FormControl>
        <FormLabel id="weight-unit-label">Weight unit</FormLabel>
        <RadioGroup
          aria-labelledby="weight-unit-label"
          value={settings.weightUnit}
          onChange={(_, value) => updateSettings({ weightUnit: value as WeightUnit })}
        >
          {(Object.keys(weightUnitLabels) as WeightUnit[]).map((unit) => (
            <FormControlLabel key={unit} value={unit} control={<Radio />} label={weightUnitLabels[unit]} />
          ))}
        </RadioGroup>
      </FormControl>

      <Divider />
      <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
        <Typography variant="h6" component="h3">
          Data
        </Typography>
        <Typography color="text.secondary">
          Your data is stored only on this device. Deleting it removes all weights, foods, recipes, and settings.
        </Typography>
        <Button color="error" variant="outlined" onClick={() => setConfirmOpen(true)}>
          Delete all data
        </Button>
      </Stack>

      <DeleteAllDataDialog open={confirmOpen} onCancel={() => setConfirmOpen(false)} onConfirm={handleDeleteAll} />
      <AppSnackbar open={deletedNoticeOpen} message="All data deleted" onClose={() => setDeletedNoticeOpen(false)} />
    </Stack>
  )
}
