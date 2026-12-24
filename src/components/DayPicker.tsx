import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import { useNavigate } from 'react-router'
import { addDays, formatIsoDate, isIsoDate, todayIso } from '../dates'
import type { IsoDate } from '../db/db'
import { datedPath, useLogDate } from '../logDate'

interface DayPickerProps {
  /** The page whose `?date` this controls, e.g. "/" or "/exercises". */
  path: string
}

/** Previous/next day arrows around a date field, for pages that log things by day (today or earlier). */
export default function DayPicker({ path }: DayPickerProps) {
  const { date, isToday } = useLogDate()
  const navigate = useNavigate()

  function goToDate(value: IsoDate) {
    // Replace rather than push, so Back leaves the page instead of stepping through every day visited.
    navigate(datedPath(path, value), { replace: true })
  }

  return (
    <Stack spacing={2}>
      {/* Arrows are centred on the 56px field, not the field plus its helper text. */}
      <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start', '& > .MuiIconButton-root': { mt: 1 } }}>
        <IconButton aria-label="Previous day" onClick={() => goToDate(addDays(date, -1))}>
          <ChevronLeftIcon />
        </IconButton>
        <TextField
          label="Date"
          type="date"
          value={date}
          // Ignore cleared or future dates; nothing can be logged ahead of time.
          onChange={(event) => isIsoDate(event.target.value) && event.target.value <= todayIso() && goToDate(event.target.value)}
          helperText={isToday ? 'Today' : formatIsoDate(date)}
          slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: todayIso() } }}
          sx={{ flex: 1 }}
        />
        <IconButton aria-label="Next day" onClick={() => goToDate(addDays(date, 1))} disabled={isToday}>
          <ChevronRightIcon />
        </IconButton>
      </Stack>
      {!isToday && (
        <Button onClick={() => goToDate(todayIso())} sx={{ alignSelf: 'center' }}>
          Back to today
        </Button>
      )}
    </Stack>
  )
}
