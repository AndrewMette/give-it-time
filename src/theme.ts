import { createTheme } from '@mui/material/styles'

// Light/dark follow the device's prefers-color-scheme setting.
export const theme = createTheme({
  cssVariables: true,
  colorSchemes: {
    light: { palette: { primary: { main: '#2e7d32' } } },
    dark: { palette: { primary: { main: '#66bb6a' } } },
  },
})
