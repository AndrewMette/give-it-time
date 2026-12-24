import { createTheme } from '@mui/material/styles'

/** The app's brand green, used for the light theme, the splash screen, the icon, and the PWA theme color. */
export const BRAND_GREEN = '#2e7d32'

/** Primary color per color scheme. Exported for drawing (e.g. SVG charts) that can't use the theme's CSS variables. */
export const primaryColors = { light: BRAND_GREEN, dark: '#66bb6a' } as const

// Light/dark follow the device's prefers-color-scheme setting.
export const theme = createTheme({
  cssVariables: true,
  colorSchemes: {
    light: { palette: { primary: { main: primaryColors.light } } },
    dark: { palette: { primary: { main: primaryColors.dark } } },
  },
})
