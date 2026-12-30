import { useNavigate } from 'react-router'
import type { IsoDate } from '../db/db'
import { datedPath, useLogDate } from '../logDate'
import DateStepper from './DateStepper'

interface DayPickerProps {
  /** The page whose `?date` this controls, e.g. "/" or "/exercises". */
  path: string
  /** Extra helper text under the date, e.g. that saving replaces an entry. */
  note?: string
}

/** A `DateStepper` for a dated page's `?date`. */
export default function DayPicker({ path, note }: DayPickerProps) {
  const { date } = useLogDate()
  const navigate = useNavigate()

  function goToDate(value: IsoDate) {
    // Replace rather than push, so Back leaves the page instead of stepping through every day visited.
    navigate(datedPath(path, value), { replace: true })
  }

  return <DateStepper value={date} onChange={goToDate} note={note} />
}
