import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useSettings } from '../../settings/SettingsContext'
import ImportDataButton from './ImportDataButton'

/** Offered on the startup screen, for someone bringing their data from another device instead of starting over. */
export default function SetupImport({ onImported }: { onImported: () => void }) {
  const { importData } = useSettings()

  return (
    <Stack spacing={0.5} sx={{ alignItems: 'center', textAlign: 'center' }}>
      <Typography variant="body2" color="text.secondary">
        Used Give It Time on another device?
      </Typography>
      <ImportDataButton
        variant="text"
        onBackup={async (backup) => {
          await importData(backup)
          onImported()
        }}
      >
        Import a backup
      </ImportDataButton>
    </Stack>
  )
}
