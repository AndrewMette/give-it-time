import { act, render, screen } from '@testing-library/react'
import SplashScreen from './SplashScreen'
import { HOLD_MS, OVERLAY_FADE_MS, SPLASH_DURATION_MS, TEXT_FADE_MS } from './splashLayout'

beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

async function advance(ms: number) {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms)
  })
}

describe('SplashScreen', () => {
  it('shows each word on its own line', () => {
    render(<SplashScreen onDone={jest.fn()} />)
    const lines = screen.getByText('Give').parentElement!.children
    expect(Array.from(lines).map((line) => line.textContent)).toEqual(['Give', 'It', 'Time'])
  })

  it('fades the text in, then out, then fades away and reports it is done', async () => {
    const onDone = jest.fn()
    render(<SplashScreen onDone={onDone} />)
    const splash = screen.getByTestId('splash-screen')
    expect(splash).toHaveAttribute('data-phase', 'loading')

    await advance(0)
    expect(splash).toHaveAttribute('data-phase', 'in')

    await advance(TEXT_FADE_MS + HOLD_MS)
    expect(splash).toHaveAttribute('data-phase', 'out')

    await advance(TEXT_FADE_MS)
    expect(splash).toHaveAttribute('data-phase', 'exit')
    expect(onDone).not.toHaveBeenCalled()

    await advance(OVERLAY_FADE_MS)
    expect(onDone).toHaveBeenCalledTimes(1)
  })

  it('keeps the status bar green until it starts fading away', async () => {
    const green = document.createElement('meta')
    green.id = 'splash-theme-color'
    document.head.append(green)
    render(<SplashScreen onDone={jest.fn()} />)

    await advance(TEXT_FADE_MS + HOLD_MS)
    expect(document.getElementById('splash-theme-color')).toBeInTheDocument()

    await advance(TEXT_FADE_MS)
    expect(document.getElementById('splash-theme-color')).not.toBeInTheDocument()
  })

  it('does not call onDone after being unmounted', async () => {
    const onDone = jest.fn()
    const { unmount } = render(<SplashScreen onDone={onDone} />)
    await advance(0)
    unmount()

    await advance(SPLASH_DURATION_MS)
    expect(onDone).not.toHaveBeenCalled()
  })
})
