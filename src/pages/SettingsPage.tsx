import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import Divider from '@mui/material/Divider'
import FormControl from '@mui/material/FormControl'
import FormControlLabel from '@mui/material/FormControlLabel'
import FormGroup from '@mui/material/FormGroup'
import FormHelperText from '@mui/material/FormHelperText'
import FormLabel from '@mui/material/FormLabel'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import AppSnackbar from '../components/AppSnackbar'
import DeleteAllDataDialog from '../components/DeleteAllDataDialog'
import ProfileSettings from '../components/profile/ProfileSettings'
import type { Macro } from '../db/db'
import { macroDefinitions } from '../foods/macros'
import { useSettings } from '../settings/SettingsContext'
import { distanceUnitLabels, weightUnitLabels, type DistanceUnit, type WeightUnit } from '../units'

export default function SettingsPage() {
  const { settings, updateSettings, deleteAllData } = useSettings()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [deletedNoticeOpen, setDeletedNoticeOpen] = useState(false)
  // Bumped after deleting all data so the profile form reloads (empty).
  const [profileKey, setProfileKey] = useState(0)

  function setMacroTracked(key: Macro, tracked: boolean) {
    const others = settings.untrackedMacros.filter((macro) => macro !== key)
    updateSettings({ untrackedMacros: tracked ? others : [...others, key] })
  }

  async function handleDeleteAll() {
    await deleteAllData()
    setConfirmOpen(false)
    setDeletedNoticeOpen(true)
    setProfileKey((key) => key + 1)
  }

  return (
    <Stack spacing={3}>
      <Typography variant="h5" component="h1">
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

      <FormControl>
        <FormLabel id="distance-unit-label">Distance and height units</FormLabel>
        <RadioGroup
          aria-labelledby="distance-unit-label"
          value={settings.distanceUnit}
          onChange={(_, value) => updateSettings({ distanceUnit: value as DistanceUnit })}
        >
          {(Object.keys(distanceUnitLabels) as DistanceUnit[]).map((unit) => (
            <FormControlLabel key={unit} value={unit} control={<Radio />} label={distanceUnitLabels[unit]} />
          ))}
        </RadioGroup>
      </FormControl>

      <FormControl component="fieldset">
        <FormLabel component="legend">Exercise</FormLabel>
        <FormGroup>
          <FormControlLabel
            label="Ask for added weight on walks and jogs"
            control={
              <Checkbox
                checked={settings.showAddedWeight}
                onChange={(event) => updateSettings({ showAddedWeight: event.target.checked })}
              />
            }
          />
        </FormGroup>
        <FormHelperText>For a weighted vest or pack, counted toward calories burned.</FormHelperText>
      </FormControl>

      <FormControl component="fieldset">
        <FormLabel component="legend">Macros to track</FormLabel>
        <FormGroup>
          {macroDefinitions.map(({ key, label }) => (
            <FormControlLabel
              key={key}
              label={label}
              control={
                <Checkbox
                  checked={!settings.untrackedMacros.includes(key)}
                  onChange={(event) => setMacroTracked(key, event.target.checked)}
                />
              }
            />
          ))}
        </FormGroup>
        <FormHelperText>Calories are always tracked. Hiding a macro keeps any values already entered.</FormHelperText>
      </FormControl>

      <Divider />
      <ProfileSettings key={profileKey} />

      <Divider />
      <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
        <Typography variant="h6" component="h2">
          Data
        </Typography>
        <Typography color="text.secondary">
          Your data is stored only on this device. Deleting it removes all weights, foods, recipes, your profile, and settings.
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
