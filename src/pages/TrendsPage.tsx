import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import { useColorScheme } from '@mui/material/styles'
import { LineChart } from '@mui/x-charts/LineChart'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { addDays, formatIsoDate, todayIso, toIsoDate } from '../dates'
import type { IsoDate, WeightEntry } from '../db/db'
import { listWeightEntries } from '../db/weightEntries'
import { useSettings } from '../settings/SettingsContext'
import { primaryColors } from '../theme'
import { formatWeight, fromKg } from '../units'

type Range = '1m' | '3m' | '6m' | '1y' | 'all'

const ranges: { value: Range; label: string; days?: number }[] = [
  { value: '1m', label: '1M', days: 30 },
  { value: '3m', label: '3M', days: 91 },
  { value: '6m', label: '6M', days: 182 },
  { value: '1y', label: '1Y', days: 365 },
  { value: 'all', label: 'All' },
]

/** A Date at local midnight; `new Date('YYYY-MM-DD')` would be UTC midnight, a day early west of UTC. */
function toLocalDate(isoDate: IsoDate): Date {
  const [year, month, day] = isoDate.split('-').map(Number)
  return new Date(year, month - 1, day)
}

// e.g. "10/4" (the order follows the device locale, e.g. "4/10" in the UK).
const tickFormat = new Intl.DateTimeFormat(undefined, { month: 'numeric', day: 'numeric' })

/** e.g. "−4.2 lb" or "+1.0 kg". */
function formatChange(changeKg: number, unit: Parameters<typeof formatWeight>[1]): string {
  const value = fromKg(changeKg, unit)
  const rounded = Math.round(value * 10) / 10
  const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : '±'
  return `${sign}${Math.abs(rounded).toFixed(1)} ${unit}`
}

export default function TrendsPage() {
  const { weightUnit } = useSettings().settings
  const { mode, systemMode } = useColorScheme()
  // The chart draws with SVG attributes, which can't use the theme's CSS variables, so pass the current scheme's color.
  const lineColor = primaryColors[(mode === 'system' ? systemMode : mode) ?? 'light']
  const [entries, setEntries] = useState<WeightEntry[] | null>(null)
  const [range, setRange] = useState<Range>('3m')

  useEffect(() => {
    let cancelled = false
    listWeightEntries().then((loaded) => {
      if (!cancelled) setEntries(loaded)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const days = ranges.find((option) => option.value === range)?.days
  const from = days === undefined ? undefined : addDays(todayIso(), -days)
  const visible = (entries ?? []).filter((entry) => from === undefined || entry.date >= from)
  const values = visible.map((entry) => fromKg(entry.weightKg, weightUnit))
  const first = visible.at(0)
  const last = visible.at(-1)
  // Pad the y-axis so the line doesn't hug the top and bottom edges.
  const padding = Math.max((Math.max(...values) - Math.min(...values)) * 0.15, 1)

  return (
    <Stack spacing={3}>
      <Typography variant="h5" component="h1">
        Trends
      </Typography>

      {entries && entries.length < 2 ? (
        <Typography color="text.secondary">
          Record at least two weights on the <Link to="/weight">Weight</Link> page to see a trend.
        </Typography>
      ) : (
        entries && (
          <Stack spacing={2}>
            <Typography variant="h6" component="h2">
              Weight
            </Typography>
            <ToggleButtonGroup
              aria-label="Time range"
              exclusive
              fullWidth
              size="small"
              value={range}
              onChange={(_, value: Range | null) => value && setRange(value)}
            >
              {ranges.map((option) => (
                <ToggleButton key={option.value} value={option.value} sx={{ textTransform: 'none' }}>
                  {option.label}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>

            {first && last ? (
              <>
                <Typography aria-label="Weight change">
                  <strong>{formatChange(last.weightKg - first.weightKg, weightUnit)}</strong>{' '}
                  <Typography component="span" color="text.secondary">
                    since {formatIsoDate(first.date)} · now {formatWeight(last.weightKg, weightUnit)}
                  </Typography>
                </Typography>
                <LineChart
                  height={468}
                  hideLegend
                  grid={{ horizontal: true }}
                  margin={{ left: 0, right: 8 }}
                  xAxis={[
                    {
                      data: visible.map((entry) => toLocalDate(entry.date)),
                      scaleType: 'time',
                      // Short dates on the axis; the full date in the tooltip.
                      valueFormatter: (date: Date, context) =>
                        context.location === 'tick' ? tickFormat.format(date) : formatIsoDate(toIsoDate(date)),
                    },
                  ]}
                  yAxis={[
                    {
                      min: Math.floor(Math.min(...values) - padding),
                      max: Math.ceil(Math.max(...values) + padding),
                      width: 44,
                    },
                  ]}
                  series={[
                    {
                      data: values,
                      label: 'Weight',
                      color: lineColor,
                      curve: 'linear',
                      // Points help with a few weigh-ins but clutter the line with many.
                      showMark: visible.length <= 31,
                      valueFormatter: (value) => (value === null ? '' : `${value.toFixed(1)} ${weightUnit}`),
                    },
                  ]}
                />
              </>
            ) : (
              <Typography color="text.secondary">No weights recorded in this time range.</Typography>
            )}
          </Stack>
        )
      )}
    </Stack>
  )
}
