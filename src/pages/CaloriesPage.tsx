import AddIcon from '@mui/icons-material/Add'
import DeleteIcon from '@mui/icons-material/Delete'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import IconButton from '@mui/material/IconButton'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemText from '@mui/material/ListItemText'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import AppSnackbar from '../components/AppSnackbar'
import { formatIsoDate, todayIso } from '../dates'
import type { FoodLogEntry } from '../db/db'
import { deleteFoodLogEntry, listFoodLogEntries, saveFoodLogEntry } from '../db/foodLog'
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
  // Read when the page opens; logging food navigates back here, which picks up a new day.
  const [today] = useState(todayIso)
  const [entries, setEntries] = useState<FoodLogEntry[] | null>(null)
  // Kept separate from `undoOpen` so the bar's message stays put while it animates closed.
  const [lastDeleted, setLastDeleted] = useState<FoodLogEntry | null>(null)
  const [undoOpen, setUndoOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    listFoodLogEntries(today).then((loaded) => {
      if (!cancelled) setEntries(loaded)
    })
    return () => {
      cancelled = true
    }
  }, [today])

  async function handleDelete(entry: FoodLogEntry) {
    await deleteFoodLogEntry(entry.id)
    setLastDeleted(entry)
    setUndoOpen(true)
    setEntries(await listFoodLogEntries(today))
  }

  async function handleUndo() {
    if (!lastDeleted) return
    await saveFoodLogEntry(lastDeleted)
    setEntries(await listFoodLogEntries(today))
  }

  const total = (entries ?? []).reduce(addNutrients, noNutrients)

  return (
    <Stack spacing={3}>
      <Stack spacing={0.5}>
        <Typography variant="h5" component="h1">
          Today
        </Typography>
        <Typography color="text.secondary">{formatIsoDate(today)}</Typography>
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

      <Button component={Link} to="/log-food" variant="contained" size="large" startIcon={<AddIcon />}>
        Log food
      </Button>

      {entries &&
        (entries.length === 0 ? (
          <Typography color="text.secondary">Nothing logged yet today.</Typography>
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
