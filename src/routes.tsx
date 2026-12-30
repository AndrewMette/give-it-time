import type { ReactElement } from 'react'
import type { RouteObject } from 'react-router'
import FitnessCenterIcon from '@mui/icons-material/FitnessCenter'
import LunchDiningIcon from '@mui/icons-material/LunchDining'
import MonitorWeightIcon from '@mui/icons-material/MonitorWeight'
import RestaurantIcon from '@mui/icons-material/Restaurant'
import SettingsIcon from '@mui/icons-material/Settings'
import ShowChartIcon from '@mui/icons-material/ShowChart'
import AppLayout from './components/AppLayout'
import CaloriesPage from './pages/CaloriesPage'
import ExercisesPage from './pages/ExercisesPage'
import FoodEditorPage from './pages/FoodEditorPage'
import FoodsPage from './pages/FoodsPage'
import LogFoodPage from './pages/LogFoodPage'
import NotFoundPage from './pages/NotFoundPage'
import RouteErrorPage from './pages/RouteErrorPage'
import SettingsPage from './pages/SettingsPage'
import WeightPage from './pages/WeightPage'

export interface NavItem {
  path: string
  label: string
  icon: ReactElement
  /** Other pages that belong to this tab, besides paths nested under `path`. */
  childPaths?: string[]
  /** A dated page (`?date`): switching between dated tabs keeps the day being viewed. */
  dated?: boolean
}

/** Top-level destinations shown in the bottom navigation, in display order. */
export const navItems: NavItem[] = [
  { path: '/', label: 'Calories', icon: <LunchDiningIcon />, childPaths: ['/log-food'], dated: true },
  { path: '/exercises', label: 'Exercises', icon: <FitnessCenterIcon />, dated: true },
  { path: '/weight', label: 'Weight', icon: <MonitorWeightIcon />, dated: true },
  { path: '/trends', label: 'Trends', icon: <ShowChartIcon /> },
  { path: '/foods', label: 'Foods', icon: <RestaurantIcon /> },
  { path: '/settings', label: 'Settings', icon: <SettingsIcon /> },
]

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <AppLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <CaloriesPage /> },
      { path: 'log-food', element: <LogFoodPage /> },
      { path: 'weight', element: <WeightPage /> },
      // Loaded on first visit: the charting library is large and only this page uses it.
      { path: 'trends', lazy: async () => ({ Component: (await import('./pages/TrendsPage')).default }) },
      { path: 'foods', element: <FoodsPage /> },
      { path: 'foods/new', element: <FoodEditorPage kind="basic" /> },
      { path: 'foods/new-recipe', element: <FoodEditorPage kind="recipe" /> },
      { path: 'foods/:foodId', element: <FoodEditorPage /> },
      { path: 'exercises', element: <ExercisesPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]
