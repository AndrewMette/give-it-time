import DeleteIcon from '@mui/icons-material/Delete'
import IconButton from '@mui/material/IconButton'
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
  onDelete: (entry: WeightEntry) => void
}

export default function WeightHistoryList({ entries, weightUnit, onDelete }: WeightHistoryListProps) {
  if (entries.length === 0) {
    return <Typography color="text.secondary">No weights recorded yet.</Typography>
  }

  return (
    <List aria-label="Weight history" disablePadding>
      {entries.map((entry) => {
        const date = formatIsoDate(entry.date)
        return (
          <ListItem key={entry.id} divider disableGutters>
            <ListItemText primary={date} />
            <Typography sx={{ fontVariantNumeric: 'tabular-nums' }}>{formatWeight(entry.weightKg, weightUnit)}</Typography>
            <IconButton edge="end" aria-label={`Delete weight for ${date}`} onClick={() => onDelete(entry)} sx={{ ml: 1 }}>
              <DeleteIcon />
            </IconButton>
          </ListItem>
        )
      })}
    </List>
  )
}
