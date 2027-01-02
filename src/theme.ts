import { createTheme } from '@mui/material/styles'
import type { Macro } from './db/db'

/** The app's brand green, used for the light theme, the splash screen (and the status bar while it shows), the icon, and the PWA launch screen. */
export const BRAND_GREEN = '#2e7d32'

/** Primary color per color scheme. Exported for drawing (e.g. SVG charts) that can't use the theme's CSS variables. */
export const primaryColors = { light: BRAND_GREEN, dark: '#66bb6a' } as const

/** A second chart color per color scheme (MUI orange 800 / 300), used for net calories. */
export const accentColors = { light: '#ef6c00', dark: '#ffb74d' } as const

/** Each macro's chart color per color scheme (MUI 700 / 300 shades), distinct from weight's green and net calories' orange. */
export const macroColors: Record<Macro, { light: string; dark: string }> = {
  proteinG: { light: '#1976d2', dark: '#64b5f6' }, // blue
  carbsG: { light: '#7b1fa2', dark: '#ba68c8' }, // purple
  fatG: { light: '#c2185b', dark: '#f06292' }, // pink
  fiberG: { light: '#00838f', dark: '#4dd0e1' }, // cyan
}

// Light/dark follow the device's prefers-color-scheme setting.
export const theme = createTheme({
  cssVariables: true,
  colorSchemes: {
    light: { palette: { primary: { main: primaryColors.light } } },
    dark: { palette: { primary: { main: primaryColors.dark } } },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        // Always leave room for a scrollbar where one takes up space (desktop browsers), so the centered page
        // doesn't shift sideways between pages that scroll and pages that don't.
        html: { scrollbarGutter: 'stable' },
        // Nothing in the app is meant to be copied, and a long press selecting text (or opening iOS's link menu)
        // covers the page, so only what's typed in a field can be selected.
        body: { userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' },
        'input, textarea': { userSelect: 'text', WebkitUserSelect: 'text' },
      },
    },
  },
})
