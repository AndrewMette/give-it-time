import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

export default function CaloriesPage() {
  return (
    <Stack spacing={2}>
      <Typography variant="h5" component="h1">
        Today
      </Typography>
      <Typography color="text.secondary">Log the food you've eaten and the exercise you've done.</Typography>
    </Stack>
  )
}
