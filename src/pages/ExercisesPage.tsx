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
import {
  activities,
  defaultVariant,
  exerciseCalories,
  findActivity,
  findVariant,
  metSourceFor,
  speedKmPerHour,
  type ActivityId,
} from '../exercises/activities'
import { formatCalories } from '../foods/nutrition'
import { useLogDate } from '../logDate'
import { useSettings } from '../settings/SettingsContext'
import { formatDistance, formatSpeed, formatWeight, toKm, type DistanceUnit } from '../units'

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

/** The list's main line: the user's own name for "other", else the activity. */
function entryTitle(entry: ExerciseLogEntry): string {
  return entry.label ?? findActivity(entry.activity)?.label ?? entry.activity
}

/** e.g. "Power Lifting · 45 min · 270 cal" or "30 min · 3.1 mi · 6.2 mph · 330 cal". */
function describeEntry(entry: ExerciseLogEntry, distanceUnit: DistanceUnit): string {
  const activity = findActivity(entry.activity)
  const variant = activity && findVariant(activity, entry.variant)
  const speed = speedKmPerHour(entry.distanceKm, entry.minutes)
  return [
    variant?.label,
    entry.minutes > 0 && formatMinutes(entry.minutes),
    entry.distanceKm !== undefined && formatDistance(entry.distanceKm, distanceUnit),
    speed !== undefined && formatSpeed(speed, distanceUnit),
    formatCalories(entry.caloriesBurned),
  ]
    .filter(Boolean)
    .join(' · ')
}

export default function ExercisesPage() {
  const { date, isToday } = useLogDate()
  const { weightUnit, distanceUnit } = useSettings().settings
  const [day, setDay] = useState<DayData | null>(null)
  const [activityId, setActivityId] = useState<ActivityId>(activities[0].id)
  const [variantId, setVariantId] = useState<string | undefined>(undefined)
  const [minutes, setMinutes] = useState('')
  const [distance, setDistance] = useState('')
  // "Other"
  const [label, setLabel] = useState('')
  const [calories, setCalories] = useState('')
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
  const isCustom = activity.kind === 'custom'
  const variant = findVariant(activity, variantId) ?? (activity.kind === 'variants' ? defaultVariant(activity) : undefined)
  const minutesValue = Number(minutes)
  // Minutes are required to calculate calories; for "other" they're optional (blank = 0).
  const minutesValid = minutes.trim() === '' ? isCustom : minutesValue > 0
  // Distance is optional (blank = unknown), and only asked for distance-based activities.
  const distanceKm = activity.kind === 'speed' && distance.trim() !== '' ? toKm(Number(distance), distanceUnit) : undefined
  const distanceValid = distanceKm === undefined || distanceKm > 0
  const caloriesValid = calories.trim() !== '' && Number(calories) >= 0
  const speed = minutesValid ? speedKmPerHour(distanceKm, minutesValue) : undefined
  const metSource = isCustom ? undefined : metSourceFor(activity, { minutes: minutesValue, distanceKm, variantId: variant?.id })
  const weight = current?.weight
  const isValid = isCustom
    ? label.trim() !== '' && caloriesValid && minutesValid
    : weight !== undefined && minutesValid && distanceValid
  const preview = metSource && weight && isValid ? exerciseCalories(metSource.met, weight.weightKg, minutesValue) : undefined

  function chooseActivity(id: ActivityId) {
    setActivityId(id)
    setVariantId(undefined)
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!isValid) return
    const base = { id: crypto.randomUUID(), date, activity: activity.id, minutes: minutesValue || 0, loggedAt: Date.now() }
    let entry: ExerciseLogEntry
    if (metSource && weight) {
      entry = {
        ...base,
        ...(variant && { variant: variant.id }),
        ...(distanceKm !== undefined && { distanceKm }),
        met: metSource.met,
        compendiumCode: metSource.code,
        weightKg: weight.weightKg,
        caloriesBurned: exerciseCalories(metSource.met, weight.weightKg, minutesValue),
      }
    } else {
      entry = { ...base, label: label.trim(), caloriesBurned: Number(calories) }
    }
    setSaving(true)
    try {
      await saveExerciseLogEntry(entry)
      setMinutes('')
      setDistance('')
      setLabel('')
      setCalories('')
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
          {!weight && !isCustom && (
            <Alert severity="warning">
              Calories burned depend on your weight. <Link to="/weight">Add your weight</Link> to log this
              exercise, or choose Other to enter calories yourself.
            </Alert>
          )}
          <TextField
            select
            label="Exercise"
            value={activityId}
            onChange={(event) => chooseActivity(event.target.value as ActivityId)}
          >
            {activities.map((option) => (
              <MenuItem key={option.id} value={option.id}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>
          {activity.kind === 'variants' && variant && (
            <TextField select label="Type" value={variant.id} onChange={(event) => setVariantId(event.target.value)}>
              {activity.variants.map((option) => (
                <MenuItem key={option.id} value={option.id}>
                  {option.label}
                </MenuItem>
              ))}
            </TextField>
          )}
          {isCustom && (
            <TextField
              label="Name"
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              required
              placeholder="e.g. Tennis"
              slotProps={{ inputLabel: { shrink: true } }}
            />
          )}
          {isCustom && (
            <TextField
              label="Calories burned"
              type="number"
              value={calories}
              onChange={(event) => setCalories(event.target.value)}
              required
              helperText="From a fitness tracker or another app, for example."
              slotProps={{ htmlInput: { inputMode: 'decimal', min: 0, step: 'any' } }}
            />
          )}
          <TextField
            label="Minutes"
            type="number"
            value={minutes}
            onChange={(event) => setMinutes(event.target.value)}
            required={!isCustom}
            helperText={isCustom ? 'Optional.' : undefined}
            slotProps={{
              htmlInput: { inputMode: 'numeric', min: 0, step: 'any' },
              input: { endAdornment: <InputAdornment position="end">min</InputAdornment> },
            }}
          />
          {activity.kind === 'speed' && (
            <TextField
              label="Distance"
              type="number"
              value={distance}
              onChange={(event) => setDistance(event.target.value)}
              error={!distanceValid}
              helperText={
                speed !== undefined
                  ? `${formatSpeed(speed, distanceUnit)} average`
                  : 'Optional. Adding it estimates your pace for a better calculation.'
              }
              slotProps={{
                htmlInput: { inputMode: 'decimal', min: 0, step: 'any' },
                input: { endAdornment: <InputAdornment position="end">{distanceUnit}</InputAdornment> },
              }}
            />
          )}
          {preview !== undefined && metSource && weight && (
            <Typography aria-label="Estimate">
              About <strong>{formatCalories(preview)}</strong> burned at {formatWeight(weight.weightKg, weightUnit)}
              <Typography component="span" variant="body2" color="text.secondary" sx={{ display: 'block' }}>
                {metSource.met} MET · {metSource.description}
              </Typography>
            </Typography>
          )}
          <Button type="submit" variant="contained" size="large" disabled={!isValid || saving}>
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
              const title = entryTitle(entry)
              return (
                <ListItem
                  key={entry.id}
                  divider
                  disableGutters
                  secondaryAction={
                    <IconButton edge="end" aria-label={`Delete ${title}`} onClick={() => handleDelete(entry)}>
                      <DeleteIcon />
                    </IconButton>
                  }
                >
                  <ListItemText
                    primary={title}
                    secondary={describeEntry(entry, distanceUnit)}
                  />
                </ListItem>
              )
            })}
          </List>
        ))}

      <AppSnackbar
        key={lastDeleted?.id}
        open={undoOpen}
        message={lastDeleted ? `Deleted ${entryTitle(lastDeleted)}` : undefined}
        onClose={() => setUndoOpen(false)}
        onUndo={handleUndo}
      />
    </Stack>
  )
}
