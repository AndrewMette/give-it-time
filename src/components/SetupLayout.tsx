import Container from '@mui/material/Container'
import type { ReactNode } from 'react'

/** Full-screen, vertically centered layout for the startup screen shown before the app (no bottom nav). */
export default function SetupLayout({ children }: { children: ReactNode }) {
  return (
    <Container
      component="main"
      maxWidth="sm"
      sx={{
        minHeight: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        pt: 'calc(16px + env(safe-area-inset-top))',
        pb: 'calc(16px + env(safe-area-inset-bottom))',
      }}
    >
      {children}
    </Container>
  )
}
