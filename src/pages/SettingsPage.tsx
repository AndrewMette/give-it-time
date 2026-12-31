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
import { version } from '../../package.json'
import DataSettings from '../components/data/DataSettings'
import ProfileSettings from '../components/profile/ProfileSettings'
import type { Macro } from '../db/db'
import { macroDefinitions } from '../foods/macros'
import { useSettings } from '../settings/SettingsContext'
import { unitSystemLabels, type UnitSystem } from '../units'

export default function SettingsPage() {
  const { settings, updateSettings } = useSettings()
  // Bumped after importing or deleting all data so the profile form reloads.
  const [profileKey, setProfileKey] = useState(0)

  function setMacroTracked(key: Macro, tracked: boolean) {
    const others = settings.untrackedMacros.filter((macro) => macro !== key)
    updateSettings({ untrackedMacros: tracked ? others : [...others, key] })
  }

  return (
    <Stack spacing={3}>
      <Typography variant="h5" component="h1">
        Settings
      </Typography>
      <FormControl>
        <FormLabel id="units-label">Units</FormLabel>
        <RadioGroup
          aria-labelledby="units-label"
          value={settings.unitSystem}
          onChange={(_, value) => updateSettings({ unitSystem: value as UnitSystem })}
        >
          {(Object.keys(unitSystemLabels) as UnitSystem[]).map((system) => (
            <FormControlLabel key={system} value={system} control={<Radio />} label={unitSystemLabels[system]} />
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
      <DataSettings onDataReplaced={() => setProfileKey((key) => key + 1)} />

      <Typography variant="body2" color="text.secondary" align="center">
        Give It Time {version}
      </Typography>
    </Stack>
  )
}
