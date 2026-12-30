import CssBaseline from '@mui/material/CssBaseline'
import { ThemeProvider } from '@mui/material/styles'
import { useCallback, useState } from 'react'
import { RouterProvider, type DataRouter } from 'react-router'
import SetupGate from './components/SetupGate'
import SplashScreen from './components/SplashScreen'
import UpdatePrompt from './components/UpdatePrompt'
import ErrorNoticeProvider from './errors/ErrorNoticeProvider'
import SettingsProvider from './settings/SettingsProvider'
import { theme } from './theme'

interface AppProps {
  router: DataRouter
  /** Show the launch splash screen. Tests turn it off. */
  showSplash?: boolean
  /** Require a first weight and the user's profile before the app can be used. Tests of other features turn it off. */
  requireSetup?: boolean
}

export default function App({ router, showSplash = true, requireSetup = true }: AppProps) {
  const [splashVisible, setSplashVisible] = useState(showSplash)
  const hideSplash = useCallback(() => setSplashVisible(false), [])

  return (
    <ThemeProvider theme={theme} noSsr>
      <CssBaseline enableColorScheme />
      <ErrorNoticeProvider>
        <SettingsProvider>
          {requireSetup ? (
            <SetupGate>
              <RouterProvider router={router} />
            </SetupGate>
          ) : (
            <RouterProvider router={router} />
          )}
        </SettingsProvider>
      </ErrorNoticeProvider>
      <UpdatePrompt />
      {/* Rendered over the app so settings and the first page load while the splash plays. */}
      {splashVisible && <SplashScreen onDone={hideSplash} />}
    </ThemeProvider>
  )
}
