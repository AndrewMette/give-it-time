import CssBaseline from '@mui/material/CssBaseline'
import { ThemeProvider } from '@mui/material/styles'
import { RouterProvider, type DataRouter } from 'react-router'
import SettingsProvider from './settings/SettingsProvider'
import { theme } from './theme'

interface AppProps {
  router: DataRouter
}

export default function App({ router }: AppProps) {
  return (
    <ThemeProvider theme={theme} noSsr>
      <CssBaseline enableColorScheme />
      <SettingsProvider>
        <RouterProvider router={router} />
      </SettingsProvider>
    </ThemeProvider>
  )
}
