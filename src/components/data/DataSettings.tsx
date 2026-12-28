import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { exportBackup, type Backup } from '../../db/backup'
import { useSettings } from '../../settings/SettingsContext'
import AppSnackbar from '../AppSnackbar'
import DeleteAllDataDialog from '../DeleteAllDataDialog'
import ImportDataButton from './ImportDataButton'
import ImportDataDialog from './ImportDataDialog'
import { saveBackupFile } from './saveBackupFile'

interface DataSettingsProps {
  /** Called after an import or delete, so forms showing stored data (e.g. the profile) can reload. */
  onDataReplaced: () => void
}

/** Settings → Data: export a backup, import one (replacing everything), or delete everything. */
export default function DataSettings({ onDataReplaced }: DataSettingsProps) {
  const { deleteAllData, importData } = useSettings()
  const [pendingImport, setPendingImport] = useState<Backup | null>(null)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)
  const [notice, setNotice] = useState<string>()
  const [noticeOpen, setNoticeOpen] = useState(false)

  function showNotice(message: string) {
    setNotice(message)
    setNoticeOpen(true)
  }

  async function handleExport() {
    if ((await saveBackupFile(await exportBackup())) === 'downloaded') showNotice('Backup downloaded')
  }

  async function handleImport(backup: Backup) {
    await importData(backup)
    setPendingImport(null)
    onDataReplaced()
    showNotice('Data imported')
  }

  async function handleDeleteAll() {
    await deleteAllData()
    setConfirmDeleteOpen(false)
    onDataReplaced()
    showNotice('All data deleted')
  }

  return (
    <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
      <Typography variant="h6" component="h2">
        Data
      </Typography>
      <Typography color="text.secondary">
        Your data is stored only on this device. Export a backup to keep it safe or move it to another device. Importing a
        backup replaces everything here.
      </Typography>
      <Stack direction="row" spacing={2} sx={{ alignItems: 'flex-start' }}>
        <Button variant="outlined" onClick={handleExport}>
          Export data
        </Button>
        <ImportDataButton onBackup={async (backup) => setPendingImport(backup)}>Import data</ImportDataButton>
      </Stack>
      <Typography color="text.secondary" sx={{ pt: 2 }}>
        Deleting removes all weights, foods, recipes, your profile, and settings.
      </Typography>
      <Button color="error" variant="outlined" onClick={() => setConfirmDeleteOpen(true)}>
        Delete all data
      </Button>

      <ImportDataDialog backup={pendingImport} onCancel={() => setPendingImport(null)} onConfirm={handleImport} />
      <DeleteAllDataDialog open={confirmDeleteOpen} onCancel={() => setConfirmDeleteOpen(false)} onConfirm={handleDeleteAll} />
      <AppSnackbar open={noticeOpen} message={notice} onClose={() => setNoticeOpen(false)} />
    </Stack>
  )
}
