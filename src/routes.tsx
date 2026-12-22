import type { ReactElement } from 'react'
import type { RouteObject } from 'react-router'
import FitnessCenterIcon from '@mui/icons-material/FitnessCenter'
import MonitorWeightIcon from '@mui/icons-material/MonitorWeight'
import RestaurantIcon from '@mui/icons-material/Restaurant'
import SettingsIcon from '@mui/icons-material/Settings'
import ShowChartIcon from '@mui/icons-material/ShowChart'
import TodayIcon from '@mui/icons-material/Today'
import AppLayout from './components/AppLayout'
import CaloriesPage from './pages/CaloriesPage'
import ExercisesPage from './pages/ExercisesPage'
import FoodEditorPage from './pages/FoodEditorPage'
import FoodsPage from './pages/FoodsPage'
import NotFoundPage from './pages/NotFoundPage'
import SettingsPage from './pages/SettingsPage'
import TrendsPage from './pages/TrendsPage'
import WeightPage from './pages/WeightPage'

export interface NavItem {
  path: string
  label: string
  icon: ReactElement
}

/** Top-level destinations shown in the bottom navigation, in display order. */
export const navItems: NavItem[] = [
  { path: '/', label: 'Today', icon: <TodayIcon /> },
  { path: '/weight', label: 'Weight', icon: <MonitorWeightIcon /> },
  { path: '/trends', label: 'Trends', icon: <ShowChartIcon /> },
  { path: '/foods', label: 'Foods', icon: <RestaurantIcon /> },
  { path: '/exercises', label: 'Exercises', icon: <FitnessCenterIcon /> },
  { path: '/settings', label: 'Settings', icon: <SettingsIcon /> },
]

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <CaloriesPage /> },
      { path: 'weight', element: <WeightPage /> },
      { path: 'trends', element: <TrendsPage /> },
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
