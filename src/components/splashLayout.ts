/** Text, timing, and sizing for the launch splash screen. */

export const WORDS = ['Give', 'It', 'Time'] as const
export const FONT_FAMILY = 'Pacifico'
export const LINE_HEIGHT = 1.25
/** Matches the page gutter used elsewhere in the app. */
const SIDE_GUTTER_PX = 16

const FONT_TIMEOUT_MS = 1500
export const TEXT_FADE_MS = 700
export const HOLD_MS = 900
export const OVERLAY_FADE_MS = 300
/** Total time from the font being ready until `onDone` is called. */
export const SPLASH_DURATION_MS = TEXT_FADE_MS + HOLD_MS + TEXT_FADE_MS + OVERLAY_FADE_MS

/** Resolves once Pacifico is loaded, or after a timeout so a font problem never blocks the app. */
export function waitForFont(): Promise<void> {
  if (!document.fonts?.load) return Promise.resolve()
  const timeout = new Promise<void>((resolve) => setTimeout(resolve, FONT_TIMEOUT_MS))
  const loaded = document.fonts.load(`100px ${FONT_FAMILY}`).then(
    () => undefined,
    () => undefined,
  )
  return Promise.race([loaded, timeout])
}

export interface SplashTextLayout {
  /** Font size in px. */
  fontSize: number
  /**
   * Per-word horizontal shift, in em, that centers each word's visible ink. The browser centers text by
   * its advance width, but Pacifico's swashes overhang it, which would push words off-center.
   */
  lineOffsetsEm: number[]
}

/** A word's horizontal extent, in em, relative to the start of its advance box. */
interface WordInk {
  /** Advance width: what the browser lays out and centers. */
  advance: number
  /** Leftmost and rightmost painted pixels. */
  inkLeft: number
  inkRight: number
}

/**
 * Measured by rendering each word in the app page (Chrome, bundled @fontsource/pacifico) and scanning the
 * painted pixels. Canvas text metrics can't be used instead: they under-report Pacifico's swashes by ~4%,
 * enough to clip the last letter at the screen edge. Re-measure if the words or the font change.
 */
const WORD_INK: Record<(typeof WORDS)[number], WordInk> = {
  Give: { advance: 1.9031, inkLeft: 0.0583, inkRight: 2.0333 },
  It: { advance: 0.8906, inkLeft: -0.0167, inkRight: 1.025 },
  Time: { advance: 2.0551, inkLeft: 0.0333, inkRight: 2.1833 },
}

/**
 * Sizes the text so the widest word's ink exactly fills the screen width inside the gutters,
 * capped so all three lines still fit vertically (e.g. on a landscape or desktop screen).
 */
export function fitSplashText(viewportWidth: number, viewportHeight: number): SplashTextLayout {
  const inks = WORDS.map((word) => WORD_INK[word])
  const widestInkEm = Math.max(...inks.map((ink) => ink.inkRight - ink.inkLeft))
  const byWidth = (viewportWidth - 2 * SIDE_GUTTER_PX) / widestInkEm
  const byHeight = (viewportHeight * 0.85) / (WORDS.length * LINE_HEIGHT)
  // Move each word's ink center onto its advance box's center, which is what the browser centers.
  const lineOffsetsEm = inks.map((ink) => ink.advance / 2 - (ink.inkLeft + ink.inkRight) / 2)
  return { fontSize: Math.min(byWidth, byHeight), lineOffsetsEm }
}
