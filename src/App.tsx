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
import TourProvider from './tour/TourProvider'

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
  // Replaces the page the app opened on, so Back doesn't return there from the tour's first page.
  const navigate = useCallback((path: string) => void router.navigate(path, { replace: true }), [router])

  return (
    <ThemeProvider theme={theme} noSsr>
      <CssBaseline enableColorScheme />
      <ErrorNoticeProvider>
        <SettingsProvider>
          <TourProvider navigate={navigate}>
            {requireSetup ? (
              <SetupGate>
                <RouterProvider router={router} />
              </SetupGate>
            ) : (
              <RouterProvider router={router} />
            )}
          </TourProvider>
        </SettingsProvider>
      </ErrorNoticeProvider>
      <UpdatePrompt />
      {/* Rendered over the app so settings and the first page load while the splash plays. */}
      {splashVisible && <SplashScreen onDone={hideSplash} />}
    </ThemeProvider>
  )
}
