import { backupFileName, type Backup } from '../../db/backup'
import { todayIso } from '../../dates'

/**
 * Saves a backup as a JSON file. On phones it opens the share sheet (Save to Files, Drive, email…), since
 * an app installed to an iPhone's home screen can't download files; elsewhere it downloads the file.
 * Resolves to how it went, so callers only confirm a download they know happened.
 */
export async function saveBackupFile(backup: Backup): Promise<'downloaded' | 'shared' | 'cancelled'> {
  const file = new File([JSON.stringify(backup, null, 2)], backupFileName(todayIso()), { type: 'application/json' })
  if (window.matchMedia?.('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      // Only the file: iOS shares a title or text as an item of its own, so Save to Files would add a text file.
      await navigator.share({ files: [file] })
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
      // Sharing isn't allowed here after all: download instead.
    }
  }
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  // Revoked later rather than right away, which can cancel the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return 'downloaded'
}
