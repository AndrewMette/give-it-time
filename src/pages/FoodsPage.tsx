import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

export default function FoodsPage() {
  return (
    <Stack spacing={2}>
      <Typography variant="h5" component="h2">
        Foods
      </Typography>
      <Typography color="text.secondary">Manage your saved food definitions.</Typography>
    </Stack>
  )
}
