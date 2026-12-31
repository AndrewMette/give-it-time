import type { ReactElement } from 'react'
import type { RouteObject } from 'react-router'
import DirectionsWalkIcon from '@mui/icons-material/DirectionsWalk'
import MenuBookIcon from '@mui/icons-material/MenuBook'
import MonitorWeightIcon from '@mui/icons-material/MonitorWeight'
import RestaurantIcon from '@mui/icons-material/Restaurant'
import SettingsIcon from '@mui/icons-material/Settings'
import ShowChartIcon from '@mui/icons-material/ShowChart'
import AppLayout from './components/AppLayout'
import JournalPage from './pages/JournalPage'
import ActivityPage from './pages/ActivityPage'
import FoodEditorPage from './pages/FoodEditorPage'
import PantryPage from './pages/PantryPage'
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
  { path: '/', label: 'Journal', icon: <MenuBookIcon />, childPaths: ['/log-food'], dated: true },
  { path: '/activity', label: 'Activity', icon: <DirectionsWalkIcon />, dated: true },
  { path: '/weight', label: 'Weight', icon: <MonitorWeightIcon />, dated: true },
  { path: '/patterns', label: 'Patterns', icon: <ShowChartIcon /> },
  { path: '/pantry', label: 'Pantry', icon: <RestaurantIcon /> },
  { path: '/settings', label: 'Settings', icon: <SettingsIcon /> },
]

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <AppLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <JournalPage /> },
      { path: 'log-food', element: <LogFoodPage /> },
      { path: 'weight', element: <WeightPage /> },
      // Loaded on first visit: the charting library is large and only this page uses it.
      { path: 'patterns', lazy: async () => ({ Component: (await import('./pages/PatternsPage')).default }) },
      { path: 'pantry', element: <PantryPage /> },
      { path: 'pantry/new', element: <FoodEditorPage kind="basic" /> },
      { path: 'pantry/new-recipe', element: <FoodEditorPage kind="recipe" /> },
      { path: 'pantry/:foodId', element: <FoodEditorPage /> },
      { path: 'activity', element: <ActivityPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]
