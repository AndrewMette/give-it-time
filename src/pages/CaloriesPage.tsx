import AddIcon from '@mui/icons-material/Add'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import DeleteIcon from '@mui/icons-material/Delete'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import IconButton from '@mui/material/IconButton'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemText from '@mui/material/ListItemText'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import AppSnackbar from '../components/AppSnackbar'
import { addDays, formatIsoDate, isIsoDate, todayIso } from '../dates'
import type { FoodLogEntry, IsoDate } from '../db/db'
import { deleteFoodLogEntry, listFoodLogEntries, saveFoodLogEntry } from '../db/foodLog'
import { caloriesPath, logFoodPath, useLogDate } from '../foods/logDate'
import { trackedMacros, type MacroDefinition } from '../foods/macros'
import { addNutrients, formatAmount, formatCalories, formatMacros, noNutrients } from '../foods/nutrition'
import { useSettings } from '../settings/SettingsContext'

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

export default function CaloriesPage() {
  const macros = trackedMacros(useSettings().settings)
  const { date, isToday } = useLogDate()
  const navigate = useNavigate()
  const [entries, setEntries] = useState<FoodLogEntry[] | null>(null)
  // Kept separate from `undoOpen` so the bar's message stays put while it animates closed.
  const [lastDeleted, setLastDeleted] = useState<FoodLogEntry | null>(null)
  const [undoOpen, setUndoOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    listFoodLogEntries(date).then((loaded) => {
      if (!cancelled) setEntries(loaded)
    })
    return () => {
      cancelled = true
    }
  }, [date])

  async function handleDelete(entry: FoodLogEntry) {
    await deleteFoodLogEntry(entry.id)
    setLastDeleted(entry)
    setUndoOpen(true)
    setEntries(await listFoodLogEntries(date))
  }

  async function handleUndo() {
    if (!lastDeleted) return
    await saveFoodLogEntry(lastDeleted)
    setEntries(await listFoodLogEntries(date))
  }

  function goToDate(value: IsoDate) {
    // Replace rather than push, so Back leaves the page instead of stepping through every day visited.
    navigate(caloriesPath(value), { replace: true })
  }

  const total = (entries ?? []).reduce(addNutrients, noNutrients)

  return (
    <Stack spacing={3}>
      <Stack spacing={2}>
        <Typography variant="h5" component="h1">
          Calories
        </Typography>
        {/* Arrows are centred on the 56px field, not the field plus its helper text. */}
        <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start', '& > .MuiIconButton-root': { mt: 1 } }}>
          <IconButton aria-label="Previous day" onClick={() => goToDate(addDays(date, -1))}>
            <ChevronLeftIcon />
          </IconButton>
          <TextField
            label="Date"
            type="date"
            value={date}
            // Ignore cleared or future dates; food can only be logged for today or earlier.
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

      <Card variant="outlined">
        <CardContent>
          <Typography variant="overline" color="text.secondary" component="h2">
            Eaten
          </Typography>
          <Typography variant="h4" component="p" aria-label="Calories eaten">
            {formatCalories(total.calories)}
          </Typography>
          {macros.length > 0 && (
            <Typography color="text.secondary" aria-label="Macros eaten">
              {formatMacros(total, macros)}
            </Typography>
          )}
        </CardContent>
      </Card>

      <Button component={Link} to={logFoodPath(date)} variant="contained" size="large" startIcon={<AddIcon />}>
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
                disableGutters
                secondaryAction={
                  <IconButton edge="end" aria-label={`Delete ${entry.name}`} onClick={() => handleDelete(entry)}>
                    <DeleteIcon />
                  </IconButton>
                }
              >
                <ListItemText primary={entry.name} secondary={describeEntry(entry, macros)} />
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
