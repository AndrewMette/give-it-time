import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

export default function ExercisesPage() {
  return (
    <Stack spacing={2}>
      <Typography variant="h5" component="h2">
        Exercises
      </Typography>
      <Typography color="text.secondary">Manage your saved exercise routines.</Typography>
    </Stack>
  )
}
