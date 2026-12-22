import FormControl from '@mui/material/FormControl'
import FormControlLabel from '@mui/material/FormControlLabel'
import FormLabel from '@mui/material/FormLabel'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useSettings } from '../settings/SettingsContext'
import { weightUnitLabels, type WeightUnit } from '../units'

export default function SettingsPage() {
  const { settings, updateSettings } = useSettings()

  return (
    <Stack spacing={2}>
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
    </Stack>
  )
}
