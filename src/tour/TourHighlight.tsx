import Box from '@mui/material/Box'
import type { ReactNode, Ref } from 'react'

/**
 * Circles part of a page for the tour, with a rounded outline. A true ellipse would have to cut through
 * full-width content on a phone, so the ends are rounded instead.
 */
export default function TourHighlight({ active, ref, children }: { active: boolean; ref?: Ref<HTMLDivElement>; children: ReactNode }) {
  if (!active) return children
  return (
    <Box ref={ref} data-tour-highlight sx={{ border: 2, borderColor: 'primary.main', borderRadius: '28px', px: 2.5, py: 1.5 }}>
      {children}
    </Box>
  )
}
