import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useNavigate, useParams } from 'react-router'
import BasicFoodForm from '../components/foods/BasicFoodForm'
import RecipeForm from '../components/foods/RecipeForm'
import LoadProblem from '../components/LoadProblem'
import type { Food, RecipeFood } from '../db/db'
import { saveFood } from '../db/foods'
import { useFoods } from '../foods/useFoods'

interface FoodEditorPageProps {
  /** What to create when there's no `:foodId` in the URL. */
  kind?: Food['kind']
}

/** Creates a food or recipe, or edits the one named by the `:foodId` route param. */
export default function FoodEditorPage({ kind = 'basic' }: FoodEditorPageProps) {
  const { foodId } = useParams()
  const { foods, error, failed, retry } = useFoods()
  const navigate = useNavigate()

  if (failed) return <LoadProblem what="your foods" error={error} onRetry={retry} />
  if (!foods) return null

  const existing = foodId ? foods.find((food) => food.id === foodId) : undefined
  if (foodId && !existing) {
    return (
      <Typography variant="h5" component="h1">
        Food not found
      </Typography>
    )
  }

  const editorKind = existing?.kind ?? kind
  const title = `${existing ? 'Edit' : 'New'} ${editorKind === 'recipe' ? 'recipe' : 'food'}`

  async function handleSave(food: Food, adjustedRecipes: RecipeFood[]) {
    await saveFood(food, adjustedRecipes)
    navigate('/pantry')
  }

  return (
    <Stack spacing={3}>
      <Typography variant="h5" component="h1">
        {title}
      </Typography>
      {editorKind === 'recipe' ? (
        <RecipeForm recipe={existing?.kind === 'recipe' ? existing : undefined} foods={foods} onSave={handleSave} />
      ) : (
        <BasicFoodForm food={existing?.kind === 'basic' ? existing : undefined} foods={foods} onSave={handleSave} />
      )}
    </Stack>
  )
}
