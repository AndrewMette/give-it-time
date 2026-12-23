import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

export default function NotFoundPage() {
  return (
    <Stack spacing={2}>
      <Typography variant="h5" component="h1">
        Page not found
      </Typography>
      <Typography color="text.secondary">There's nothing here.</Typography>
    </Stack>
  )
}
