import DeleteIcon from '@mui/icons-material/Delete'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemText from '@mui/material/ListItemText'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import AppSnackbar from '../components/AppSnackbar'
import DayPicker from '../components/DayPicker'
import type { ExerciseLogEntry, IsoDate, WeightEntry } from '../db/db'
import { deleteExerciseLogEntry, listExerciseLogEntries, saveExerciseLogEntry } from '../db/exerciseLog'
import { weightOnDate } from '../db/weightEntries'
import { activities, exerciseCalories, findActivity, type ActivityId } from '../exercises/activities'
import { formatCalories } from '../foods/nutrition'
import { useLogDate } from '../logDate'
import { useSettings } from '../settings/SettingsContext'
import { formatWeight } from '../units'

interface DayData {
  date: IsoDate
  entries: ExerciseLogEntry[]
  /** The weight calculations use for this day; undefined if no weight is recorded at all. */
  weight: WeightEntry | undefined
}

async function loadDay(date: IsoDate): Promise<DayData> {
  const [entries, weight] = await Promise.all([listExerciseLogEntries(date), weightOnDate(date)])
  return { date, entries, weight }
}

function formatMinutes(minutes: number): string {
  return `${Math.round(minutes * 10) / 10} min`
}

export default function ExercisesPage() {
  const { date, isToday } = useLogDate()
  const { weightUnit } = useSettings().settings
  const [day, setDay] = useState<DayData | null>(null)
  const [activityId, setActivityId] = useState<ActivityId>(activities[0].id)
  const [minutes, setMinutes] = useState('')
  const [saving, setSaving] = useState(false)
  // Kept separate from `undoOpen` so the bar's message stays put while it animates closed.
  const [lastDeleted, setLastDeleted] = useState<ExerciseLogEntry | null>(null)
  const [undoOpen, setUndoOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    loadDay(date).then((loaded) => {
      if (!cancelled) setDay(loaded)
    })
    return () => {
      cancelled = true
    }
  }, [date])

  // Until the newly chosen day loads, show nothing rather than the previous day's entries.
  const current = day?.date === date ? day : null
  const activity = findActivity(activityId) ?? activities[0]
  const minutesValue = Number(minutes)
  const minutesValid = minutes.trim() !== '' && minutesValue > 0
  const weight = current?.weight
  const preview = weight && minutesValid ? exerciseCalories(activity.met, weight.weightKg, minutesValue) : undefined

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!weight || !minutesValid) return
    setSaving(true)
    try {
      await saveExerciseLogEntry({
        id: crypto.randomUUID(),
        date,
        activity: activity.id,
        minutes: minutesValue,
        met: activity.met,
        weightKg: weight.weightKg,
        caloriesBurned: exerciseCalories(activity.met, weight.weightKg, minutesValue),
        loggedAt: Date.now(),
      })
      setMinutes('')
      setDay(await loadDay(date))
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(entry: ExerciseLogEntry) {
    await deleteExerciseLogEntry(entry.id)
    setLastDeleted(entry)
    setUndoOpen(true)
    setDay(await loadDay(date))
  }

  async function handleUndo() {
    if (!lastDeleted) return
    await saveExerciseLogEntry(lastDeleted)
    setDay(await loadDay(date))
  }

  const entries = current?.entries ?? []
  const totalCalories = entries.reduce((sum, entry) => sum + entry.caloriesBurned, 0)
  const totalMinutes = entries.reduce((sum, entry) => sum + entry.minutes, 0)

  return (
    <Stack spacing={3}>
      <Stack spacing={2}>
        <Typography variant="h5" component="h1">
          Exercises
        </Typography>
        <DayPicker path="/exercises" />
      </Stack>

      <Card variant="outlined">
        <CardContent>
          <Typography variant="overline" color="text.secondary" component="h2">
            Burned
          </Typography>
          <Typography variant="h4" component="p" aria-label="Calories burned">
            {formatCalories(totalCalories)}
          </Typography>
          <Typography color="text.secondary" aria-label="Minutes exercised">
            {formatMinutes(totalMinutes)}
          </Typography>
        </CardContent>
      </Card>

      {current && (
        <Stack component="form" spacing={2} onSubmit={handleSubmit} noValidate>
          {!weight && (
            <Alert severity="warning">
              Calories burned depend on your weight. <Link to="/weight">Add your weight</Link> to log exercise.
            </Alert>
          )}
          <TextField
            select
            label="Exercise"
            value={activityId}
            onChange={(event) => setActivityId(event.target.value as ActivityId)}
          >
            {activities.map((option) => (
              <MenuItem key={option.id} value={option.id}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Minutes"
            type="number"
            value={minutes}
            onChange={(event) => setMinutes(event.target.value)}
            required
            helperText={
              preview !== undefined && weight
                ? `About ${formatCalories(preview)} burned at ${formatWeight(weight.weightKg, weightUnit)}`
                : ' '
            }
            slotProps={{
              htmlInput: { inputMode: 'numeric', min: 0, step: 'any' },
              input: { endAdornment: <InputAdornment position="end">min</InputAdornment> },
            }}
          />
          <Button type="submit" variant="contained" size="large" disabled={!weight || !minutesValid || saving}>
            Add exercise
          </Button>
        </Stack>
      )}

      {current &&
        (entries.length === 0 ? (
          <Typography color="text.secondary">
            {isToday ? 'No exercise logged yet today.' : 'No exercise logged for this day.'}
          </Typography>
        ) : (
          <List aria-label="Exercises done" disablePadding>
            {entries.map((entry) => {
              const label = findActivity(entry.activity)?.label ?? entry.activity
              return (
                <ListItem
                  key={entry.id}
                  divider
                  disableGutters
                  secondaryAction={
                    <IconButton edge="end" aria-label={`Delete ${label}`} onClick={() => handleDelete(entry)}>
                      <DeleteIcon />
                    </IconButton>
                  }
                >
                  <ListItemText
                    primary={label}
                    secondary={`${formatMinutes(entry.minutes)} · ${formatCalories(entry.caloriesBurned)}`}
                  />
                </ListItem>
              )
            })}
          </List>
        ))}

      <AppSnackbar
        key={lastDeleted?.id}
        open={undoOpen}
        message={lastDeleted ? `Deleted ${findActivity(lastDeleted.activity)?.label ?? 'exercise'}` : undefined}
        onClose={() => setUndoOpen(false)}
        onUndo={handleUndo}
      />
    </Stack>
  )
}
