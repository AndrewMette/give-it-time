import { useLoad } from '../components/useLoad'
import { listFoods } from '../db/foods'

/**
 * Loads all foods (sorted by name). `foods` is undefined until loaded, or if loading failed: then show
 * `<LoadProblem what="your foods" error={error} onRetry={retry} />`.
 */
export function useFoods() {
  const { data: foods, error, failed, reload, retry } = useLoad(listFoods)
  return { foods, error, failed, reload, retry }
}
