import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemText from '@mui/material/ListItemText'
import Typography from '@mui/material/Typography'
import type { WeightEntry } from '../../db/db'
import { formatIsoDate } from '../../dates'
import { formatWeight, type WeightUnit } from '../../units'

interface WeightHistoryListProps {
  /** Entries in the order they should be shown. */
  entries: WeightEntry[]
  weightUnit: WeightUnit
}

export default function WeightHistoryList({ entries, weightUnit }: WeightHistoryListProps) {
  if (entries.length === 0) {
    return <Typography color="text.secondary">No weights recorded yet.</Typography>
  }

  return (
    <List aria-label="Weight history" disablePadding>
      {entries.map((entry) => (
        <ListItem key={entry.id} divider disableGutters>
          <ListItemText primary={formatIsoDate(entry.date)} />
          <Typography sx={{ fontVariantNumeric: 'tabular-nums' }}>{formatWeight(entry.weightKg, weightUnit)}</Typography>
        </ListItem>
      ))}
    </List>
  )
}
