import CssBaseline from '@mui/material/CssBaseline'
import { ThemeProvider } from '@mui/material/styles'
import { useCallback, useState } from 'react'
import { RouterProvider, type DataRouter } from 'react-router'
import FirstWeightGate from './components/FirstWeightGate'
import SplashScreen from './components/SplashScreen'
import SettingsProvider from './settings/SettingsProvider'
import { theme } from './theme'

interface AppProps {
  router: DataRouter
  /** Show the launch splash screen. Tests turn it off. */
  showSplash?: boolean
  /** Require a first weight before the app can be used. Tests of other features turn it off. */
  requireFirstWeight?: boolean
}

export default function App({ router, showSplash = true, requireFirstWeight = true }: AppProps) {
  const [splashVisible, setSplashVisible] = useState(showSplash)
  const hideSplash = useCallback(() => setSplashVisible(false), [])

  return (
    <ThemeProvider theme={theme} noSsr>
      <CssBaseline enableColorScheme />
      <SettingsProvider>
        {requireFirstWeight ? (
          <FirstWeightGate>
            <RouterProvider router={router} />
          </FirstWeightGate>
        ) : (
          <RouterProvider router={router} />
        )}
      </SettingsProvider>
      {/* Rendered over the app so settings and the first page load while the splash plays. */}
      {splashVisible && <SplashScreen onDone={hideSplash} />}
    </ThemeProvider>
  )
}
