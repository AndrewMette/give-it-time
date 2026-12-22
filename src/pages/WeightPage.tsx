import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

export default function WeightPage() {
  return (
    <Stack spacing={2}>
      <Typography variant="h5" component="h2">
        Weight
      </Typography>
      <Typography color="text.secondary">Record your weight.</Typography>
    </Stack>
  )
}
