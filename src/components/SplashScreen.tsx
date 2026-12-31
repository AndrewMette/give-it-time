import Box from '@mui/material/Box'
import { useEffect, useRef, useState } from 'react'
import { BRAND_GREEN } from '../theme'
import {
  FONT_FAMILY,
  fitSplashText,
  HOLD_MS,
  LINE_HEIGHT,
  OVERLAY_FADE_MS,
  SPLASH_DURATION_MS,
  TEXT_FADE_MS,
  waitForFont,
  WORDS,
  type SplashTextLayout,
} from './splashLayout'


/** loading: waiting for the font · in: text fading in/held · out: text fading out · exit: overlay fading away */
type Phase = 'loading' | 'in' | 'out' | 'exit'

interface SplashScreenProps {
  /** Called once the splash has fully faded away. */
  onDone: () => void
}

/** Full-screen launch splash: "Give / It / Time" fades in, then out, then the overlay fades to reveal the app. */
export default function SplashScreen({ onDone }: SplashScreenProps) {
  const [phase, setPhase] = useState<Phase>('loading')
  const [layout, setLayout] = useState<SplashTextLayout | null>(null)
  const onDoneRef = useRef(onDone)

  useEffect(() => {
    onDoneRef.current = onDone
  })

  useEffect(() => {
    let cancelled = false
    const timers: ReturnType<typeof setTimeout>[] = []
    waitForFont().then(() => {
      if (cancelled) return
      setLayout(fitSplashText(window.innerWidth, window.innerHeight))
      setPhase('in')
      timers.push(setTimeout(() => setPhase('out'), TEXT_FADE_MS + HOLD_MS))
      timers.push(setTimeout(() => setPhase('exit'), TEXT_FADE_MS + HOLD_MS + TEXT_FADE_MS))
      timers.push(setTimeout(() => onDoneRef.current(), SPLASH_DURATION_MS))
    })
    return () => {
      cancelled = true
      timers.forEach(clearTimeout)
    }
  }, [])

  // index.html keeps the status bar green to match the splash; once it fades, the bar takes the page's color.
  useEffect(() => {
    if (phase === 'exit') document.getElementById('splash-theme-color')?.remove()
  }, [phase])
  useEffect(() => () => document.getElementById('splash-theme-color')?.remove(), [])

  useEffect(() => {
    const handleResize = () => setLayout(fitSplashText(window.innerWidth, window.innerHeight))
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  return (
    <Box
      data-testid="splash-screen"
      data-phase={phase}
      sx={{
        position: 'fixed',
        inset: 0,
        zIndex: (theme) => theme.zIndex.tooltip + 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        bgcolor: BRAND_GREEN,
        opacity: phase === 'exit' ? 0 : 1,
        transition: `opacity ${OVERLAY_FADE_MS}ms ease-out`,
        '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
      }}
    >
      <Box
        component="p"
        sx={{
          m: 0,
          fontFamily: `"${FONT_FAMILY}", cursive`,
          fontSize: layout?.fontSize,
          lineHeight: LINE_HEIGHT,
          color: 'common.white',
          textAlign: 'center',
          whiteSpace: 'nowrap',
          opacity: phase === 'in' ? 1 : 0,
          transition: `opacity ${TEXT_FADE_MS}ms ease-in-out`,
          '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
        }}
      >
        {WORDS.map((word, index) => (
          <Box
            component="span"
            key={word}
            sx={{ display: 'block', transform: `translateX(${layout?.lineOffsetsEm[index] ?? 0}em)` }}
          >
            {word}
          </Box>
        ))}
      </Box>
    </Box>
  )
}
