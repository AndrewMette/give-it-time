import { useState } from 'react'

// Stands in for vite-plugin-pwa's `virtual:pwa-register/react`, which only exists in a Vite build.
let updateWaiting = false

/** Makes the next render act as though a new version has downloaded. */
export function setUpdateWaiting(waiting: boolean) {
  updateWaiting = waiting
}

export const updateServiceWorker = jest.fn(async () => {})

export function useRegisterSW() {
  return {
    needRefresh: useState(updateWaiting),
    offlineReady: useState(false),
    updateServiceWorker,
  }
}
