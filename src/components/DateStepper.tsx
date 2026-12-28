import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import { addDays, formatIsoDate, isIsoDate } from '../dates'
import type { IsoDate } from '../db/db'
import { useToday } from '../logDate'

interface DateStepperProps {
  value: IsoDate
  /** Only called with today or an earlier day. */
  onChange: (date: IsoDate) => void
  /** Shown under the day, e.g. a warning about what saving for that day will do. */
  note?: string
}

/** A date field between previous/next day arrows, for things recorded by day (today or earlier). */
export default function DateStepper({ value, onChange, note }: DateStepperProps) {
  const today = useToday()
  const isToday = value === today
  const day = isToday ? 'Today' : formatIsoDate(value)

  return (
    <Stack spacing={2}>
      {/* Arrows are centred on the 56px field, not the field plus its helper text. */}
      <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start', '& > .MuiIconButton-root': { mt: 1 } }}>
        <IconButton aria-label="Previous day" onClick={() => onChange(addDays(value, -1))}>
          <ChevronLeftIcon />
        </IconButton>
        <TextField
          label="Date"
          type="date"
          value={value}
          // Ignore cleared or future dates; nothing can be recorded ahead of time. (`max` alone isn't
          // enforced everywhere, and the field can be typed in.)
          onChange={(event) => isIsoDate(event.target.value) && event.target.value <= today && onChange(event.target.value)}
          helperText={
            note ? (
              <>
                <Box component="span" sx={{ display: 'block' }}>
                  {day}
                </Box>
                <Box component="span" sx={{ display: 'block' }}>
                  {note}
                </Box>
              </>
            ) : (
              day
            )
          }
          slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: today } }}
          sx={{ flex: 1 }}
        />
        <IconButton aria-label="Next day" onClick={() => onChange(addDays(value, 1))} disabled={value >= today}>
          <ChevronRightIcon />
        </IconButton>
      </Stack>
      {!isToday && (
        <Button onClick={() => onChange(today)} sx={{ alignSelf: 'center' }}>
          Back to today
        </Button>
      )}
    </Stack>
  )
}
