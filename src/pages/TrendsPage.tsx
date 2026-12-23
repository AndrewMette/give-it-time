import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

export default function TrendsPage() {
  return (
    <Stack spacing={2}>
      <Typography variant="h5" component="h1">
        Trends
      </Typography>
      <Typography color="text.secondary">See how your weight changes over time.</Typography>
    </Stack>
  )
}
