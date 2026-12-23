import { createTheme } from '@mui/material/styles'

/** The app's brand green, used for the light theme, the splash screen, the icon, and the PWA theme color. */
export const BRAND_GREEN = '#2e7d32'

// Light/dark follow the device's prefers-color-scheme setting.
export const theme = createTheme({
  cssVariables: true,
  colorSchemes: {
    light: { palette: { primary: { main: BRAND_GREEN } } },
    dark: { palette: { primary: { main: '#66bb6a' } } },
  },
})
