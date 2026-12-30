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
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import AppSnackbar from '../components/AppSnackbar'
import DayPicker from '../components/DayPicker'
import LoadProblem from '../components/LoadProblem'
import type { ExerciseLogEntry, IsoDate, WeightEntry } from '../db/db'
import {
  deleteExerciseLogEntry,
  latestAddedWeightKg,
  listExerciseLogEntries,
  saveExerciseLogEntry,
} from '../db/exerciseLog'
import { weightOnDate } from '../db/weightEntries'
import {
  activities,
  climbingCalories,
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
import { useAttempt } from '../errors/ErrorNoticeContext'
import { useLoad } from '../components/useLoad'
import { useSave } from '../components/useSave'
import { useSettings } from '../settings/SettingsContext'
import {
  elevationUnit,
  formatDistance,
  formatElevation,
  formatSpeed,
  formatWeight,
  fromKg,
  toKg,
  toKm,
  toMeters,
  type DistanceUnit,
  type WeightUnit,
} from '../units'

interface DayData {
  entries: ExerciseLogEntry[]
  /** The weight calculations use for this day; undefined if no weight is recorded at all. */
  weight: WeightEntry | undefined
}

async function loadDay(date: IsoDate): Promise<DayData> {
  const [entries, weight] = await Promise.all([listExerciseLogEntries(date), weightOnDate(date)])
  return { entries, weight }
}

/** Above this share of body weight, carrying a load costs more than counting it as extra body weight estimates. */
const ADDED_WEIGHT_ACCURATE_UP_TO = 0.3

/** A weight carried, to at most one decimal place, e.g. "20 lb". */
function formatAddedWeight(kg: number, unit: WeightUnit): string {
  return `${Math.round(fromKg(kg, unit) * 10) / 10} ${unit}`
}

function formatMinutes(minutes: number): string {
  return `${Math.round(minutes * 10) / 10} min`
}

/** The list's main line: the user's own name for "other", else the activity. */
function entryTitle(entry: ExerciseLogEntry): string {
  return entry.label ?? findActivity(entry.activity)?.label ?? entry.activity
}

/** e.g. "Power Lifting · 45 min · 270 cal" or "30 min · 3.1 mi · 3.1 mph · 250 ft climb · 20 lb carried · 360 cal". */
function describeEntry(entry: ExerciseLogEntry, distanceUnit: DistanceUnit, weightUnit: WeightUnit): string {
  const activity = findActivity(entry.activity)
  const variant = activity && findVariant(activity, entry.variant)
  const speed = speedKmPerHour(entry.distanceKm, entry.minutes)
  return [
    variant?.label,
    entry.minutes > 0 && formatMinutes(entry.minutes),
    entry.distanceKm !== undefined && formatDistance(entry.distanceKm, distanceUnit),
    speed !== undefined && formatSpeed(speed, distanceUnit),
    entry.elevationGainM !== undefined && `${formatElevation(entry.elevationGainM, distanceUnit)} climb`,
    entry.addedWeightKg !== undefined && `${formatAddedWeight(entry.addedWeightKg, weightUnit)} carried`,
    formatCalories(entry.caloriesBurned),
  ]
    .filter(Boolean)
    .join(' · ')
}

export default function ExercisesPage() {
  const { date, isToday } = useLogDate()
  const attempt = useAttempt()
  const { weightUnit, distanceUnit, showAddedWeight } = useSettings().settings
  const { data: current, error: loadError, failed, reload, retry } = useLoad(useCallback(() => loadDay(date), [date]))
  const [activityId, setActivityId] = useState<ActivityId>(activities[0].id)
  const [variantId, setVariantId] = useState<string | undefined>(undefined)
  const [minutes, setMinutes] = useState('')
  const [distance, setDistance] = useState('')
  const [elevation, setElevation] = useState('')
  // Kept between entries and prefilled with the last weight used, since it's usually the same vest.
  const [addedWeight, setAddedWeight] = useState('')
  // "Other"
  const [label, setLabel] = useState('')
  const [calories, setCalories] = useState('')
  const { saving, error: saveError, save } = useSave()
  // Kept separate from `undoOpen` so the bar's message stays put while it animates closed.
  const [lastDeleted, setLastDeleted] = useState<ExerciseLogEntry | null>(null)
  const [undoOpen, setUndoOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    latestAddedWeightKg().then(
      (kg) => {
        if (!cancelled && kg !== undefined) setAddedWeight((current) => current || String(Math.round(fromKg(kg, weightUnit) * 10) / 10))
      },
      // Only a prefill: if it can't be read, the field just starts blank.
      () => {},
    )
    return () => {
      cancelled = true
    }
  }, [weightUnit])

  const activity = findActivity(activityId) ?? activities[0]
  const isCustom = activity.kind === 'custom'
  const variant = findVariant(activity, variantId) ?? (activity.kind === 'variants' ? defaultVariant(activity) : undefined)
  const minutesValue = Number(minutes)
  // Minutes are required to calculate calories; for "other" they're optional (blank or 0 = none).
  const minutesValid = minutes.trim() === '' ? isCustom : isCustom ? minutesValue >= 0 : minutesValue > 0
  // Distance is optional (blank = unknown), and only asked for distance-based activities.
  const distanceKm = activity.kind === 'speed' && distance.trim() !== '' ? toKm(Number(distance), distanceUnit) : undefined
  const distanceValid = distanceKm === undefined || distanceKm > 0
  // Elevation gain is optional too; 0 is allowed (a flat route).
  const elevationGainM =
    activity.kind === 'speed' && elevation.trim() !== '' ? toMeters(Number(elevation), distanceUnit) : undefined
  const elevationValid = elevationGainM === undefined || elevationGainM >= 0
  // Weight carried is optional (blank or 0 = none), and only offered when turned on in Settings.
  const asksAddedWeight = showAddedWeight && activity.kind === 'speed' && activity.carriesLoad
  const addedWeightValue = asksAddedWeight && addedWeight.trim() !== '' ? toKg(Number(addedWeight), weightUnit) : undefined
  const addedWeightValid = addedWeightValue === undefined || addedWeightValue >= 0
  const addedKg = addedWeightValue && addedWeightValue > 0 ? addedWeightValue : undefined
  const caloriesValid = calories.trim() !== '' && Number(calories) >= 0
  const speed = minutesValid ? speedKmPerHour(distanceKm, minutesValue) : undefined
  const metSource = isCustom ? undefined : metSourceFor(activity, { minutes: minutesValue, distanceKm, variantId: variant?.id })
  const weight = current?.weight
  const isValid = isCustom
    ? label.trim() !== '' && caloriesValid && minutesValid
    : weight !== undefined && minutesValid && distanceValid && elevationValid && addedWeightValid
  const climbing =
    activity.kind === 'speed' && elevationGainM !== undefined && weight
      ? climbingCalories(activity, weight.weightKg + (addedKg ?? 0), elevationGainM)
      : undefined
  const preview =
    metSource && weight && isValid
      ? exerciseCalories(metSource.met, weight.weightKg, minutesValue, addedKg) + (climbing ?? 0)
      : undefined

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
        ...(elevationGainM !== undefined && climbing !== undefined && { elevationGainM, climbingCalories: climbing }),
        ...(addedKg !== undefined && { addedWeightKg: addedKg }),
        met: metSource.met,
        compendiumCode: metSource.code,
        weightKg: weight.weightKg,
        caloriesBurned: exerciseCalories(metSource.met, weight.weightKg, minutesValue, addedKg) + (climbing ?? 0),
      }
    } else {
      entry = { ...base, label: label.trim(), caloriesBurned: Number(calories) }
    }
    if (!(await save(() => saveExerciseLogEntry(entry)))) return
    setMinutes('')
    setDistance('')
    setElevation('')
    setLabel('')
    setCalories('')
    await reload()
  }

  async function handleDelete(entry: ExerciseLogEntry) {
    if (!(await attempt('delete that exercise', () => deleteExerciseLogEntry(entry.id)))) return
    setLastDeleted(entry)
    setUndoOpen(true)
    await reload()
  }

  async function handleUndo() {
    if (!lastDeleted) return
    if (!(await attempt('restore that exercise', () => saveExerciseLogEntry(lastDeleted)))) return
    await reload()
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

      {failed && <LoadProblem what="this day’s exercises" error={loadError} onRetry={retry} />}

      {!failed && (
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
      )}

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
          {activity.kind === 'speed' && (
            <TextField
              label="Elevation gain"
              type="number"
              value={elevation}
              onChange={(event) => setElevation(event.target.value)}
              error={!elevationValid}
              helperText="Optional. Your total climb, from a watch or app, to account for hills."
              slotProps={{
                htmlInput: { inputMode: 'decimal', min: 0, step: 'any' },
                input: { endAdornment: <InputAdornment position="end">{elevationUnit(distanceUnit)}</InputAdornment> },
              }}
            />
          )}
          {asksAddedWeight && (
            <TextField
              label="Added weight"
              type="number"
              value={addedWeight}
              onChange={(event) => setAddedWeight(event.target.value)}
              error={!addedWeightValid}
              helperText={
                addedKg !== undefined && weight && addedKg > weight.weightKg * ADDED_WEIGHT_ACCURATE_UP_TO
                  ? 'Heavier than about 30% of your weight, so the estimate may be low.'
                  : 'Optional. A weighted vest or pack; leave blank if none.'
              }
              slotProps={{
                htmlInput: { inputMode: 'decimal', min: 0, step: 'any' },
                input: { endAdornment: <InputAdornment position="end">{weightUnit}</InputAdornment> },
              }}
            />
          )}
          {preview !== undefined && metSource && weight && (
            <Typography aria-label="Estimate">
              About <strong>{formatCalories(preview)}</strong> burned at {formatWeight(weight.weightKg, weightUnit)}
              {addedKg !== undefined && ` + ${formatAddedWeight(addedKg, weightUnit)} carried`}
              <Typography component="span" variant="body2" color="text.secondary" sx={{ display: 'block' }}>
                {metSource.met} MET · {metSource.description}
              </Typography>
              {climbing !== undefined && climbing > 0 && elevationGainM !== undefined && (
                <Typography component="span" variant="body2" color="text.secondary" sx={{ display: 'block' }}>
                  Includes {formatCalories(climbing)} for {formatElevation(elevationGainM, distanceUnit)} of climbing
                </Typography>
              )}
            </Typography>
          )}
          {saveError && <Alert severity="error">{saveError}</Alert>}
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
                    secondary={describeEntry(entry, distanceUnit, weightUnit)}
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
