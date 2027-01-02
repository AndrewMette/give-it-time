import AddIcon from '@mui/icons-material/Add'
import DeleteIcon from '@mui/icons-material/Delete'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import IconButton from '@mui/material/IconButton'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemButton from '@mui/material/ListItemButton'
import ListItemText from '@mui/material/ListItemText'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import AppSnackbar from '../components/AppSnackbar'
import DayPicker from '../components/DayPicker'
import LoadProblem from '../components/LoadProblem'
import { useLoad } from '../components/useLoad'
import type { FoodLogEntry, IsoDate } from '../db/db'
import { listExerciseLogEntries } from '../db/exerciseLog'
import { deleteFoodLogEntry, listFoodLogEntries, saveFoodLogEntry } from '../db/foodLog'
import { datedPath, editFoodPath, useLogDate } from '../logDate'
import { useAttempt } from '../errors/ErrorNoticeContext'
import { trackedMacros, type MacroDefinition } from '../foods/macros'
import { addNutrients, formatAmount, formatCalories, formatMacros, noNutrients } from '../foods/nutrition'
import { useSettings } from '../settings/SettingsContext'
import { useTour } from '../tour/TourContext'
import TourMessage from '../tour/TourMessage'

/** Amount (for saved foods) and calories, then the tracked macros on a second line. */
function describeEntry(entry: FoodLogEntry, macros: MacroDefinition[]) {
  const calories = formatCalories(entry.calories)
  const firstLine = entry.amount !== undefined && entry.unit ? `${formatAmount(entry.amount, entry.unit)} · ${calories}` : calories
  if (macros.length === 0) return firstLine
  return (
    <>
      {firstLine}
      <br />
      {formatMacros(entry, macros)}
    </>
  )
}

interface DayData {
  foods: FoodLogEntry[]
  /** Total calories burned by exercise, from the Activity page. */
  burned: number
}

async function loadDay(date: IsoDate): Promise<DayData> {
  const [foods, exercises] = await Promise.all([listFoodLogEntries(date), listExerciseLogEntries(date)])
  return { foods, burned: exercises.reduce((sum, entry) => sum + entry.caloriesBurned, 0) }
}

export default function JournalPage() {
  const macros = trackedMacros(useSettings().settings)
  const { date, isToday } = useLogDate()
  const attempt = useAttempt()
  const tour = useTour()
  const { data: current, error, failed, reload, retry } = useLoad(useCallback(() => loadDay(date), [date]))
  // Kept separate from `undoOpen` so the bar's message stays put while it animates closed.
  const [lastDeleted, setLastDeleted] = useState<FoodLogEntry | null>(null)
  const [undoOpen, setUndoOpen] = useState(false)

  async function handleDelete(entry: FoodLogEntry) {
    if (!(await attempt(`delete ${entry.name}`, () => deleteFoodLogEntry(entry.id)))) return
    setLastDeleted(entry)
    setUndoOpen(true)
    await reload()
  }

  async function handleUndo() {
    if (!lastDeleted) return
    if (!(await attempt(`restore ${lastDeleted.name}`, () => saveFoodLogEntry(lastDeleted)))) return
    await reload()
  }

  // Until the newly chosen day loads, `current` is undefined, so nothing shows rather than the previous day's entries.
  const entries = current?.foods ?? null
  const total = (entries ?? []).reduce(addNutrients, noNutrients)
  // Net from the rounded figures, so the numbers shown always add up.
  const eaten = Math.round(total.calories)
  const burned = Math.round(current?.burned ?? 0)

  return (
    <Stack spacing={3}>
      <Stack spacing={2}>
        <Typography variant="h5" component="h1">
          Journal
        </Typography>
        {tour.step === 'journal' && (
          <TourMessage>
            The Journal page is probably the busiest. It lets you track the food you eat (both items you&rsquo;ve entered
            in Pantry and one-off items), and shows the total calories you&rsquo;ve eaten today as well as your net
            calories. Tap the Patterns button for the last part of the tour.
          </TourMessage>
        )}
        <DayPicker path="/" />
      </Stack>

      {failed && <LoadProblem what="this day’s calories" error={error} onRetry={retry} />}

      {current && (
        <Card variant="outlined">
          <CardContent>
            <Typography variant="overline" color="text.secondary" component="h2">
              Net
            </Typography>
            <Typography variant="h4" component="p" aria-label="Net calories">
              {formatCalories(eaten - burned)}
            </Typography>
            <Typography color="text.secondary">
              <span aria-label="Calories eaten">{formatCalories(eaten)}</span> eaten −{' '}
              <span aria-label="Calories burned">{formatCalories(burned)}</span> exercise
            </Typography>
            {macros.length > 0 && (
              <Typography color="text.secondary" aria-label="Macros eaten">
                {formatMacros(total, macros)}
              </Typography>
            )}
          </CardContent>
        </Card>
      )}

      <Button component={Link} to={datedPath('/log-food', date)} variant="contained" size="large" startIcon={<AddIcon />}>
        Log food
      </Button>

      {entries &&
        (entries.length === 0 ? (
          <Typography color="text.secondary">{isToday ? 'Nothing logged yet today.' : 'Nothing logged for this day.'}</Typography>
        ) : (
          <List aria-label="Foods eaten" disablePadding>
            {entries.map((entry) => (
              <ListItem
                key={entry.id}
                divider
                disablePadding
                secondaryAction={
                  <IconButton edge="end" aria-label={`Delete ${entry.name}`} onClick={() => handleDelete(entry)}>
                    <DeleteIcon />
                  </IconButton>
                }
              >
                {/* Tapping an entry opens it for editing. */}
                <ListItemButton component={Link} to={editFoodPath(entry)} sx={{ px: 0 }}>
                  <ListItemText primary={entry.name} secondary={describeEntry(entry, macros)} />
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        ))}

      <AppSnackbar
        key={lastDeleted?.id}
        open={undoOpen}
        message={lastDeleted ? `Deleted ${lastDeleted.name}` : undefined}
        onClose={() => setUndoOpen(false)}
        onUndo={handleUndo}
      />
    </Stack>
  )
}
