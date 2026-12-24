import Box from '@mui/material/Box'
import InputAdornment from '@mui/material/InputAdornment'
import TextField from '@mui/material/TextField'
import type { Macro } from '../../db/db'
import type { MacroDefinition } from '../../foods/macros'

export type MacroValues = Record<Macro, string>

interface MacroFieldsProps {
  /** The macros to show fields for (usually `trackedMacros(settings)`). */
  macros: MacroDefinition[]
  values: MacroValues
  onChange: (key: Macro, value: string) => void
}

/** Optional gram fields for each tracked macro, two per row. Blank means 0. */
export default function MacroFields({ macros, values, onChange }: MacroFieldsProps) {
  if (macros.length === 0) return null
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
      {macros.map(({ key, label }) => (
        <TextField
          key={key}
          label={label}
          type="number"
          value={values[key]}
          onChange={(event) => onChange(key, event.target.value)}
          placeholder="0"
          slotProps={{
            inputLabel: { shrink: true },
            htmlInput: { inputMode: 'decimal', min: 0, step: 'any' },
            input: { endAdornment: <InputAdornment position="end">g</InputAdornment> },
          }}
        />
      ))}
    </Box>
  )
}
