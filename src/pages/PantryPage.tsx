import AddIcon from '@mui/icons-material/Add'
import DeleteIcon from '@mui/icons-material/Delete'
import SearchIcon from '@mui/icons-material/Search'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemButton from '@mui/material/ListItemButton'
import ListItemText from '@mui/material/ListItemText'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import AppSnackbar from '../components/AppSnackbar'
import LoadProblem from '../components/LoadProblem'
import type { Food } from '../db/db'
import { deleteFood, saveFood } from '../db/foods'
import {
  describeServing,
  formatCalories,
  formatMacros,
  indexFoods,
  nutrientsPerServing,
  recipesUsing,
  type FoodsById,
} from '../foods/nutrition'
import { trackedMacros, type MacroDefinition } from '../foods/macros'
import { useAttempt } from '../errors/ErrorNoticeContext'
import { useTour } from '../tour/TourContext'
import TourMessage from '../tour/TourMessage'
import { useSettings } from '../settings/SettingsContext'
import { useFoods } from '../foods/useFoods'

interface Notice {
  key: number
  message: string
  /** The deleted food, when the notice offers Undo. */
  restore?: Food
}

/** Serving and calories, then the tracked macros per serving on a second line. */
function describeFood(food: Food, foodsById: FoodsById, macros: MacroDefinition[]) {
  const nutrients = nutrientsPerServing(food, foodsById)
  const calories = formatCalories(nutrients.calories)
  const firstLine =
    food.kind === 'basic'
      ? `${describeServing(food)} · ${calories}`
      : food.servings === 1
        ? `Recipe · ${calories}`
        : `Recipe · ${food.servings} servings · ${calories} each`
  if (macros.length === 0) return firstLine
  return (
    <>
      {firstLine}
      <br />
      {formatMacros(nutrients, macros)}
    </>
  )
}

export default function PantryPage() {
  const attempt = useAttempt()
  const tour = useTour()
  const { foods, error, failed, reload, retry } = useFoods()
  const macros = trackedMacros(useSettings().settings)
  const [query, setQuery] = useState('')
  const [notice, setNotice] = useState<Notice | null>(null)
  const [noticeOpen, setNoticeOpen] = useState(false)

  const foodsById = useMemo(() => indexFoods(foods ?? []), [foods])

  if (failed) return <LoadProblem what="your foods" error={error} onRetry={retry} />
  if (!foods) return null

  const normalizedQuery = query.trim().toLowerCase()
  const visibleFoods = normalizedQuery ? foods.filter((food) => food.name.toLowerCase().includes(normalizedQuery)) : foods

  function showNotice(message: string, restore?: Food) {
    setNotice({ key: Date.now(), message, restore })
    setNoticeOpen(true)
  }

  async function handleDelete(food: Food) {
    const usedIn = recipesUsing(food.id, foods ?? [])
    if (usedIn.length > 0) {
      showNotice(`Can't delete ${food.name}. It's used in ${usedIn.map((recipe) => recipe.name).join(', ')}.`)
      return
    }
    if (!(await attempt(`delete ${food.name}`, () => deleteFood(food.id)))) return
    showNotice(`Deleted ${food.name}`, food)
    await reload()
  }

  async function handleUndo() {
    const restore = notice?.restore
    if (!restore) return
    if (!(await attempt(`restore ${restore.name}`, () => saveFood(restore)))) return
    await reload()
  }

  return (
    <Stack spacing={2}>
      <Typography variant="h5" component="h1">
        Pantry
      </Typography>
      {tour.step === 'pantry' && (
        <TourMessage>
          Here you can add foods you regularly eat and combine them into recipes. For example, &ldquo;Banana&rdquo;,
          &ldquo;Milk, 2%&rdquo; and &ldquo;Peanut Butter&rdquo; are foods, and a &ldquo;Smoothie&rdquo; that contains
          all of them is a recipe. Try it now if you want, then tap the Weight button.
        </TourMessage>
      )}
      <Stack direction="row" spacing={2}>
        <Button component={Link} to="/pantry/new" variant="contained" startIcon={<AddIcon />} sx={{ flex: 1 }}>
          Add food
        </Button>
        <Button component={Link} to="/pantry/new-recipe" variant="outlined" startIcon={<AddIcon />} sx={{ flex: 1 }}>
          Add recipe
        </Button>
      </Stack>

      {foods.length === 0 ? (
        <Typography color="textSecondary">
          No foods yet. Add foods like &ldquo;Banana&rdquo; or &ldquo;2% milk&rdquo;, then combine them into recipes.
        </Typography>
      ) : (
        <>
          <TextField
            type="search"
            placeholder="Search foods"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            size="small"
            slotProps={{
              htmlInput: { 'aria-label': 'Search foods' },
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon />
                  </InputAdornment>
                ),
              },
            }}
          />
          {visibleFoods.length === 0 ? (
            <Typography color="textSecondary">No foods match &ldquo;{query.trim()}&rdquo;.</Typography>
          ) : (
            <List aria-label="Foods" disablePadding>
              {visibleFoods.map((food) => (
                <ListItem
                  key={food.id}
                  divider
                  disablePadding
                  secondaryAction={
                    <IconButton edge="end" aria-label={`Delete ${food.name}`} onClick={() => handleDelete(food)}>
                      <DeleteIcon />
                    </IconButton>
                  }
                >
                  <ListItemButton component={Link} to={`/pantry/${food.id}`} sx={{ pl: 0 }}>
                    <ListItemText primary={food.name} secondary={describeFood(food, foodsById, macros)} />
                  </ListItemButton>
                </ListItem>
              ))}
            </List>
          )}
        </>
      )}

      <AppSnackbar
        key={notice?.key}
        open={noticeOpen}
        message={notice?.message}
        onClose={() => setNoticeOpen(false)}
        onUndo={notice?.restore && handleUndo}
      />
    </Stack>
  )
}
