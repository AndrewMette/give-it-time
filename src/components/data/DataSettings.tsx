import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { daysBetween, toIsoDate } from '../../dates'
import { exportBackup, type Backup } from '../../db/backup'
import { useAttempt } from '../../errors/ErrorNoticeContext'
import { useToday } from '../../logDate'
import { useSettings } from '../../settings/SettingsContext'
import AppSnackbar from '../AppSnackbar'
import DeleteAllDataDialog from '../DeleteAllDataDialog'
import ImportDataButton from './ImportDataButton'
import ImportDataDialog from './ImportDataDialog'
import { saveBackupFile } from './saveBackupFile'

interface DataSettingsProps {
  /** Called after an import or delete, so forms showing stored data (e.g. the profile) can reload. */
  onDataReplaced: () => void
  /** Shows the section without allowing anything to be exported, imported or deleted. */
  disabled?: boolean
}

/** e.g. "Last backup: today", "Last backup: 23 days ago", or "No backups yet". */
function lastBackupText(lastBackupAt: number | null, today: string): string {
  if (lastBackupAt === null) return 'No backups yet'
  const days = daysBetween(toIsoDate(new Date(lastBackupAt)), today)
  if (days <= 0) return 'Last backup: today'
  return `Last backup: ${days === 1 ? 'yesterday' : `${days} days ago`}`
}

/** Settings → Data: export a backup, import one (replacing everything), or delete everything. */
export default function DataSettings({ onDataReplaced, disabled = false }: DataSettingsProps) {
  const { settings, updateSettings, deleteAllData, importData } = useSettings()
  const today = useToday()
  const attempt = useAttempt()
  const [pendingImport, setPendingImport] = useState<Backup | null>(null)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)
  const [notice, setNotice] = useState<string>()
  const [noticeOpen, setNoticeOpen] = useState(false)

  function showNotice(message: string) {
    setNotice(message)
    setNoticeOpen(true)
  }

  async function handleExport() {
    await attempt('export your data', async () => {
      const result = await saveBackupFile(await exportBackup())
      if (result === 'cancelled') return
      await updateSettings({ lastBackupAt: Date.now() })
      if (result === 'downloaded') showNotice('Backup downloaded')
    })
  }

  // On failure, the dialogs close and the error notice says why; importing is all-or-nothing, so nothing changed.
  async function handleImport(backup: Backup) {
    const imported = await attempt('import that backup', () => importData(backup))
    setPendingImport(null)
    if (!imported) return
    onDataReplaced()
    showNotice('Data imported')
  }

  async function handleDeleteAll() {
    const deleted = await attempt('delete your data', deleteAllData)
    setConfirmDeleteOpen(false)
    if (!deleted) return
    onDataReplaced()
    showNotice('All data deleted')
  }

  // Greyed like the disabled buttons while the section can't be used.
  const textColor = { color: disabled ? 'text.disabled' : 'text.secondary' }

  return (
    <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
      <Typography variant="h6" component="h2" sx={disabled ? { color: 'text.disabled' } : undefined}>
        Data
      </Typography>
      <Typography sx={textColor}>
        Your data is stored only on this device. Export a backup to keep it safe or move it to another device. Importing a
        backup replaces everything here.
      </Typography>
      <Stack direction="row" spacing={2} sx={{ alignItems: 'flex-start' }}>
        <Button variant="outlined" onClick={handleExport} disabled={disabled}>
          Export data
        </Button>
        <ImportDataButton onBackup={async (backup) => setPendingImport(backup)} disabled={disabled}>Import data</ImportDataButton>
      </Stack>
      <Typography variant="body2" sx={textColor}>
        {lastBackupText(settings.lastBackupAt, today)}
      </Typography>
      <Typography sx={{ ...textColor, pt: 2 }}>
        Deleting removes all weights, foods, recipes, logged food, exercises, your profile, and settings.
      </Typography>
      <Button color="error" variant="outlined" onClick={() => setConfirmDeleteOpen(true)} disabled={disabled}>
        Delete all data
      </Button>

      <ImportDataDialog backup={pendingImport} onCancel={() => setPendingImport(null)} onConfirm={handleImport} />
      <DeleteAllDataDialog open={confirmDeleteOpen} onCancel={() => setConfirmDeleteOpen(false)} onConfirm={handleDeleteAll} />
      <AppSnackbar open={noticeOpen} message={notice} onClose={() => setNoticeOpen(false)} />
    </Stack>
  )
}
