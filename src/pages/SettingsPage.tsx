import Alert from '@mui/material/Alert'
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
import { useRef, useState } from 'react'
import { version } from '../../package.json'
import DataSettings from '../components/data/DataSettings'
import ProfileSettings from '../components/profile/ProfileSettings'
import type { Macro } from '../db/db'
import { macroDefinitions } from '../foods/macros'
import { useSettings } from '../settings/SettingsContext'
import { useTour } from '../tour/TourContext'
import TourHighlight from '../tour/TourHighlight'
import { useScrollLock } from '../tour/useScrollLock'
import { unitSystemLabels, type UnitSystem } from '../units'

export default function SettingsPage() {
  const { settings, updateSettings } = useSettings()
  // Bumped after importing or deleting all data so the profile form reloads.
  const [profileKey, setProfileKey] = useState(0)
  const tour = useTour()
  // The tour's step here allows only the exercise and macro settings: nothing else can change, and no scrolling.
  const touring = tour.step === 'settings'
  const lastHighlight = useRef<HTMLDivElement>(null)
  useScrollLock(touring, lastHighlight)

  function setMacroTracked(key: Macro, tracked: boolean) {
    const others = settings.untrackedMacros.filter((macro) => macro !== key)
    updateSettings({ untrackedMacros: tracked ? others : [...others, key] })
  }

  return (
    <Stack spacing={3}>
      <Typography variant="h5" component="h1">
        Settings
      </Typography>
      {touring && (
        <Alert
          severity="info"
          action={
            <Button color="inherit" size="small" onClick={tour.skip}>
              Skip tour
            </Button>
          }
        >
          Indicate if you ever use a weighted vest or pack while you exercise, and any macros you want to track.
          Afterwards, tap the Pantry button.
        </Alert>
      )}
      <FormControl disabled={touring}>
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

      <TourHighlight active={touring}>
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
      </TourHighlight>

      <TourHighlight active={touring} ref={lastHighlight}>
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
      </TourHighlight>

      <Divider />
      <ProfileSettings key={profileKey} disabled={touring} />

      <Divider />
      <DataSettings onDataReplaced={() => setProfileKey((key) => key + 1)} disabled={touring} />

      <Typography variant="body2" color="text.secondary" align="center">
        Give It Time {version}
      </Typography>
    </Stack>
  )
}
