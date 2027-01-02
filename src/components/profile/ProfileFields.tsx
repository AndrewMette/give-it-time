import FormControl from '@mui/material/FormControl'
import FormHelperText from '@mui/material/FormHelperText'
import FormLabel from '@mui/material/FormLabel'
import InputAdornment from '@mui/material/InputAdornment'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import { todayIso } from '../../dates'
import type { Sex } from '../../db/db'
import type { DistanceUnit } from '../../units'
import { profileErrors, type ProfileValues } from './profileValues'

interface ProfileFieldsProps {
  values: ProfileValues
  /** Height is entered in feet and inches for 'mi', centimeters for 'km'. */
  unit: DistanceUnit
  onChange: (changes: Partial<ProfileValues>) => void
  disabled?: boolean
}

const sexLabels: Record<Sex, string> = { female: 'Female', male: 'Male' }

/** Height, date of birth and sex inputs, shared by the startup screen and Settings. */
export default function ProfileFields({ values, unit, onChange, disabled = false }: ProfileFieldsProps) {
  const errors = profileErrors(values, unit)
  const number = (label: string, key: 'feet' | 'inches' | 'cm', adornment: string) => (
    <TextField
      label={label}
      type="number"
      value={values[key]}
      onChange={(event) => onChange({ [key]: event.target.value })}
      disabled={disabled}
      error={Boolean(errors.height)}
      sx={{ flex: 1 }}
      slotProps={{
        htmlInput: { inputMode: key === 'cm' ? 'decimal' : 'numeric', min: 0, step: 'any' },
        input: { endAdornment: <InputAdornment position="end">{adornment}</InputAdornment> },
      }}
    />
  )

  return (
    <Stack spacing={3}>
      <FormControl error={Boolean(errors.height)} disabled={disabled}>
        <FormLabel sx={{ mb: 1 }}>Height</FormLabel>
        {unit === 'mi' ? (
          <Stack direction="row" spacing={2}>
            {number('Feet', 'feet', 'ft')}
            {number('Inches', 'inches', 'in')}
          </Stack>
        ) : (
          number('Centimeters', 'cm', 'cm')
        )}
        {errors.height && <FormHelperText sx={{ mx: 0 }}>{errors.height}</FormHelperText>}
      </FormControl>

      <TextField
        label="Date of birth"
        type="date"
        value={values.birthDate}
        onChange={(event) => onChange({ birthDate: event.target.value })}
        disabled={disabled}
        error={Boolean(errors.birthDate)}
        helperText={errors.birthDate}
        slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: todayIso() } }}
      />

      <FormControl disabled={disabled}>
        <FormLabel id="sex-label" sx={{ mb: 1 }}>
          Sex
        </FormLabel>
        <ToggleButtonGroup
          exclusive
          fullWidth
          color="primary"
          aria-labelledby="sex-label"
          disabled={disabled}
          value={values.sex || null}
          onChange={(_, sex: Sex | null) => sex && onChange({ sex })}
        >
          {(Object.keys(sexLabels) as Sex[]).map((sex) => (
            <ToggleButton key={sex} value={sex} sx={{ textTransform: 'none' }}>
              {sexLabels[sex]}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        <FormHelperText sx={{ mx: 0 }}>
          Calorie formulas use sex, with height, weight and age, to estimate what your body burns at rest.
        </FormHelperText>
      </FormControl>
    </Stack>
  )
}
