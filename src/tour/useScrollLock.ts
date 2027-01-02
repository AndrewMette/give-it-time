import { useLayoutEffect, type RefObject } from 'react'

/**
 * Keeps the page from scrolling (including the bounce at its ends) while `active`. Only when `shown` (what the tour
 * points at) fits above the bottom nav, though: on a phone too short for it, locking would leave it out of reach.
 */
export function useScrollLock(active: boolean, shown: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    if (!active) return
    // Only the root, which scrolls the screen: hiding the body's overflow too would make it a scroll box of its own,
    // and the bottom nav (sticky) would stick to the bottom of the whole page instead of the screen.
    const root = document.documentElement
    const setLocked = (locked: boolean) => {
      root.style.overflow = locked ? 'hidden' : ''
      root.style.overscrollBehavior = locked ? 'none' : ''
    }
    const update = () => {
      const bottom = shown.current?.getBoundingClientRect().bottom ?? 0
      const navTop = document.querySelector('nav')?.getBoundingClientRect().top ?? window.innerHeight
      setLocked(bottom <= navTop)
    }
    window.scrollTo(0, 0)
    update()
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('resize', update)
      setLocked(false)
    }
  }, [active, shown])
}
