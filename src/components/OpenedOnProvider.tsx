import { useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { OpenedOnContext, useToday } from '../logDate'

/**
 * Remembers the day each page was opened on, which is the day a plain URL (no `?date`) logs to. A form
 * left open past midnight keeps logging to the day it was opened for, instead of quietly moving to the
 * next one. Every navigation (a new history entry) starts again from the current day.
 */
export default function OpenedOnProvider({ children }: { children: ReactNode }) {
  const { key } = useLocation()
  const today = useToday()
  const [opened, setOpened] = useState({ key, date: today })
  let date = opened.date
  if (opened.key !== key) {
    setOpened({ key, date: today })
    date = today
  }
  return <OpenedOnContext value={date}>{children}</OpenedOnContext>
}
